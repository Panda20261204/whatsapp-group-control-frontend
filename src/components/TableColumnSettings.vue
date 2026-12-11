<template>
  <div v-if="tables.length" class="table-column-settings" :style="buttonStyle">
    <el-popover v-model:visible="visible" placement="bottom-end" :width="360" trigger="click">
      <template #reference>
        <el-button class="table-column-settings__button" size="small" plain>
          <el-icon><Setting /></el-icon>
          列设置
        </el-button>
      </template>

      <div class="table-column-settings__panel">
        <div class="table-column-settings__title">表格列设置</div>
        <el-select v-if="tables.length > 1" v-model="selectedTableKey" class="table-column-settings__select" size="small">
          <el-option v-for="table in tables" :key="table.key" :label="table.label" :value="table.key" />
        </el-select>
        <div class="table-column-settings__tip">拖动调整顺序，取消勾选可隐藏字段</div>

        <div class="table-column-settings__list">
          <div
            v-for="column in selectedTable?.columns || []"
            :key="column.key"
            class="table-column-settings__item"
            :class="{ 'is-dragging': draggingKey === column.key }"
            draggable="true"
            @dragstart="startDrag($event, column.key)"
            @dragover.prevent="allowDrop"
            @drop.prevent="dropColumn($event, column.key)"
            @dragend="draggingKey = ''"
          >
            <el-icon class="table-column-settings__drag"><Rank /></el-icon>
            <el-checkbox
              :model-value="column.visible"
              :disabled="column.required"
              @mousedown.stop
              @click.stop
              @change="toggleColumn(column.key, $event)"
            >
              {{ column.label || '未命名字段' }}
            </el-checkbox>
          </div>
        </div>

        <div class="table-column-settings__footer">
          <span>设置自动保存在当前浏览器</span>
          <el-button size="small" @click="restoreDefaults">恢复默认</el-button>
        </div>
      </div>
    </el-popover>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Rank, Setting } from '@element-plus/icons-vue'

const route = useRoute()
const tables = ref([])
const selectedTableKey = ref('')
const visible = ref(false)
const draggingKey = ref('')
const observer = ref(null)
const buttonStyle = ref({ top: '98px', right: '38px' })
const defaultColumnsCache = new Map()
const appliedSignatures = new Map()
const appliedElements = new Map()
let scanTimer = 0
let pendingReleaseTimer = 0
let applying = false

const releasePending = () => {
  window.clearTimeout(pendingReleaseTimer)
  pendingReleaseTimer = 0
  document.body.classList.remove('table-columns-pending')
}

const userKey = computed(() => {
  try {
    const user = JSON.parse(localStorage.getItem('userInfo') || '{}')
    return user.id || user.username || 'anonymous'
  } catch {
    return 'anonymous'
  }
})

const selectedTable = computed(() => tables.value.find(table => table.key === selectedTableKey.value) || tables.value[0])

const updateButtonPosition = () => {
  const rect = selectedTable.value?.element?.getBoundingClientRect?.()
  if (!rect || rect.width === 0) return
  buttonStyle.value = {
    // 放在表头上方，不能覆盖 Element Plus 的 fixed="right" 操作列。
    top: `${Math.max(48, rect.top - 42)}px`,
    right: `${Math.max(12, window.innerWidth - rect.right + 12)}px`
  }
}

const storageKey = (table) => `table-columns:${userKey.value}:${table.key}`

const readSaved = (table, defaults, legacyKey = '') => {
  try {
    const savedText = localStorage.getItem(storageKey(table)) || (legacyKey ? localStorage.getItem(`table-columns:${userKey.value}:${legacyKey}`) : '')
    const saved = JSON.parse(savedText || 'null')
    if (!saved || !Array.isArray(saved.order)) return defaults
    const byKey = new Map(defaults.map(column => [column.key, column]))
    const order = saved.order.filter(key => byKey.has(key))
    defaults.forEach(column => {
      if (!order.includes(column.key)) order.push(column.key)
    })
    return order.map(key => ({
      ...byKey.get(key),
      visible: byKey.get(key).required ? true : (saved.hidden?.includes(key) ? false : byKey.get(key).visible !== false)
    }))
  } catch {
    return defaults
  }
}

const saveTable = (table) => {
  localStorage.setItem(storageKey(table), JSON.stringify({
    order: table.columns.map(column => column.key),
    hidden: table.columns.filter(column => !column.visible).map(column => column.key)
  }))
}

const getLabel = (header) => header.querySelector('.cell')?.textContent?.trim() || header.textContent?.trim() || `字段${header.cellIndex + 1}`

const getHeaders = (tableElement) => {
  const wrapperHeaders = [...tableElement.querySelectorAll('.el-table__header-wrapper thead tr:first-child > th')]
  if (wrapperHeaders.length) return wrapperHeaders
  return [...tableElement.querySelectorAll('.el-table__fixed-header-wrapper thead tr:first-child > th')]
}

// 列设置只对真正带分页的数据表开放；详情弹窗、配置表格等非分页表格不显示。
const hasPagination = (tableElement) => {
  let container = tableElement.parentElement
  for (let level = 0; container && container !== document.body && level < 8; level += 1) {
    if (container.querySelector('.app-pagination')) return true
    container = container.parentElement
  }
  return false
}

const scanTables = () => {
  if (!document.body) return
  const signatureIndexes = new Map()
  const next = [...document.querySelectorAll('.el-table')]
    .filter(table => table.querySelector('.el-table__header-wrapper th, .el-table__fixed-header-wrapper th'))
    .filter(hasPagination)
    .map((element, index) => {
      const headers = getHeaders(element)
      const labels = headers.map(getLabel)
      const pageKey = route.path || 'page'
      const tableSignature = labels.join('¦') || `table-${index}`
      const signatureIndex = signatureIndexes.get(tableSignature) || 0
      signatureIndexes.set(tableSignature, signatureIndex + 1)
      const key = `${pageKey}:table:${tableSignature}:${signatureIndex}`
      const legacyKey = `${pageKey}:table-${index}`
      const labelIndexes = new Map()
      const currentDefaults = headers.map((header, headerIndex) => {
        const label = labels[headerIndex] || '字段'
        const occurrence = labelIndexes.get(label) || 0
        labelIndexes.set(label, occurrence + 1)
        const isOperation = label === '操作'
        return {
        // Element Plus 的 el-table_*_column_* 会随着组件重新挂载变化，不能作为持久化键。
        // 页面路径 + 标题稳定，className 仅用于当前 DOM 的隐藏和排序。
        key: `${label}:${occurrence}`,
        label: header.classList.contains('el-table-column--selection') ? '选择' : label,
        // 操作列必须始终存在并保持在最右侧，否则隐藏/拖动其他字段后
        // Element Plus 的 fixed="right" 克隆表会失去正确的列位置。
        required: isOperation || header.classList.contains('el-table-column--selection') || header.classList.contains('el-table-column--expand'),
        visible: true,
        className: [...header.classList].find(name => name.startsWith('el-table_') && name.includes('_column_'))
        }
      })
      if (!defaultColumnsCache.has(key)) defaultColumnsCache.set(key, currentDefaults)
      const initialDefaults = defaultColumnsCache.get(key)
      const knownKeys = new Set(initialDefaults.map(column => column.key))
      const defaults = [
        ...initialDefaults.map(column => {
          const current = currentDefaults.find(item => item.key === column.key)
          return current ? { ...column, label: current.label, className: current.className, required: current.required } : column
        }),
        ...currentDefaults.filter(column => !knownKeys.has(column.key))
      ]
      const table = { key, label: labels.filter(Boolean).slice(0, 3).join(' / ') || `表格${index + 1}`, element, columns: readSaved({ key }, defaults, legacyKey) }
      // 数据刷新只会改变单元格内容，不需要再次改写表格 DOM。
      // 只有列顺序或显示状态变化时才应用，避免 Element Plus 重新计算行高和列宽。
      // 顺序也必须参与签名，否则恢复默认或拖拽后只改变顺序时不会重新应用。
      const signature = table.columns.map((column, columnIndex) => `${column.key}:${column.visible ? 1 : 0}:${columnIndex}`).join('|')
      // 路由切换后 Element Plus 会重新创建表格 DOM；即使配置签名没变，也必须重新应用到新节点。
      if (appliedSignatures.get(key) !== signature || appliedElements.get(key) !== element) {
        applyTableSettled(table)
        appliedSignatures.set(key, signature)
        appliedElements.set(key, element)
      }
      return table
    })

  tables.value = next
  if (!selectedTableKey.value || !next.some(table => table.key === selectedTableKey.value)) selectedTableKey.value = next[0]?.key || ''
  if (next.length || document.querySelector('.el-table')) {
    nextTick(() => {
      updateButtonPosition()
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(releasePending)
      })
    })
  } else {
    // 数据接口较慢时，保留遮罩状态，避免表格稍后出现后先显示默认列。
    window.clearTimeout(pendingReleaseTimer)
    pendingReleaseTimer = window.setTimeout(releasePending, 800)
  }
}

const applyTable = (table) => {
  if (!table?.element) return
  applying = true
  const columns = table.columns
  const classToColumn = new Map(columns.filter(column => column.className).map(column => [column.className, column]))
  // 操作列始终放在主表最后；固定列的 DOM 结构由 Element Plus 管理，
  // 不要把它按用户字段顺序重排，否则 fixed="right" 会被破坏。
  const operationColumns = columns.filter(column => column.label === '操作')
  const orderedClassNames = columns
    .filter(column => column.label !== '操作')
    .concat(operationColumns)
    .map(column => column.className)
    .filter(Boolean)

  // Element Plus 会同时渲染主表、固定列和表体节点，直接按列 class
  // 统一处理，避免只隐藏表头或只隐藏当前可见区域。
  columns.forEach(column => {
    if (!column.className) return
    table.element.querySelectorAll(`.${column.className}`).forEach(cell => {
      cell.style.display = column.visible ? '' : 'none'
    })
  })

  const allTables = table.element.querySelectorAll('table')
  allTables.forEach(innerTable => {
    innerTable.querySelectorAll('colgroup').forEach(group => {
      const cols = [...group.children]
      const ordered = orderedClassNames
        .map(className => cols.find(col => col.classList.contains(className) || col.getAttribute('name') === className))
        .filter(Boolean)
      if (ordered.length > 1) ordered.forEach(col => group.appendChild(col))
    })
    innerTable.querySelectorAll('tr').forEach(row => {
      const cells = [...row.children]
      const mapped = cells.map(cell => ({ cell, column: [...cell.classList].map(className => classToColumn.get(className)).find(Boolean) }))
      mapped.forEach(({ cell, column }) => {
        if (column) cell.style.display = column.visible ? '' : 'none'
      })
      const isFixedClone = innerTable.closest('.el-table__fixed-right, .el-table__fixed-left')
      if (!isFixedClone && mapped.some(item => item.column) && mapped.length > 1) {
        const ordered = orderedClassNames
          .map(className => mapped.find(item => item.column?.className === className)?.cell)
          .filter(Boolean)
        const rest = mapped.filter(item => !item.column).map(item => item.cell)
        ordered.concat(rest).forEach(cell => row.appendChild(cell))
      }
    })
  })
}

// Element Plus 会在渲染后再次执行列宽布局，连续两帧补应用，避免配置被覆盖。
const applyTableSettled = (table) => {
  applying = true
  applyTable(table)
  window.requestAnimationFrame(() => {
    if (!document.body.contains(table.element)) {
      applying = false
      return
    }
    applyTable(table)
    window.requestAnimationFrame(() => {
      if (document.body.contains(table.element)) applyTable(table)
      applying = false
    })
  })
}

const updateSelected = (columns) => {
  const table = selectedTable.value
  if (!table) return
  table.columns = columns
  saveTable(table)
  applyTableSettled(table)
}

const toggleColumn = (key, value) => {
  const table = selectedTable.value
  if (!table) return
  updateSelected(table.columns.map(column => column.key === key ? { ...column, visible: value } : column))
}

const startDrag = (event, key) => {
  draggingKey.value = key
  if (event?.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', key)
  }
}

const allowDrop = (event) => {
  if (event?.dataTransfer) event.dataTransfer.dropEffect = 'move'
}

const dropColumn = (event, targetKey) => {
  const table = selectedTable.value
  const sourceKey = event?.dataTransfer?.getData('text/plain') || draggingKey.value
  if (!table || !sourceKey || sourceKey === targetKey) return
  const columns = [...table.columns]
  const from = columns.findIndex(column => column.key === sourceKey)
  const to = columns.findIndex(column => column.key === targetKey)
  if (from < 0 || to < 0) return
  const [moved] = columns.splice(from, 1)
  columns.splice(to, 0, moved)
  draggingKey.value = ''
  updateSelected(columns)
}

const restoreDefaults = () => {
  const table = selectedTable.value
  if (!table) return
  localStorage.removeItem(storageKey(table))
  appliedSignatures.delete(table.key)
  appliedElements.delete(table.key)
  scanTables()
}

const scheduleScan = () => {
  window.clearTimeout(scanTimer)
  scanTimer = window.setTimeout(scanTables, 180)
}

watch(() => route.fullPath, () => {
  // 路由切换时立即丢弃旧页面的表格模型，避免旧配置短暂显示在新页面上。
  tables.value = []
  selectedTableKey.value = ''
  document.body.classList.add('table-columns-pending')
  scheduleScan()
})
watch(() => selectedTableKey.value, () => {
  scheduleScan()
  nextTick(updateButtonPosition)
})

onMounted(() => {
  document.body.classList.add('table-columns-pending')
  scheduleScan()
  observer.value = new MutationObserver(() => {
    if (!applying) scheduleScan()
  })
  observer.value.observe(document.body, { childList: true, subtree: true })
  window.addEventListener('resize', updateButtonPosition)
})

onBeforeUnmount(() => {
  window.clearTimeout(scanTimer)
  window.clearTimeout(pendingReleaseTimer)
  observer.value?.disconnect()
  window.removeEventListener('resize', updateButtonPosition)
  document.body.classList.remove('table-columns-pending')
})
</script>

<style scoped>
.table-column-settings { position:fixed; z-index:1000; transition:none; }
:global(body.table-columns-pending .el-table) { visibility: hidden; }
.table-column-settings__button { border-color:#dfe4ee; background:#fff; color:#596273; box-shadow:0 2px 8px rgba(31,42,68,.06); }
.table-column-settings__button .el-icon { margin-right:5px; }
.table-column-settings__panel { color:#303641; }
.table-column-settings__title { font-weight:650; font-size:14px; margin-bottom:10px; }
.table-column-settings__select { width:100%; margin-bottom:10px; }
.table-column-settings__tip { color:#929aaa; font-size:12px; margin-bottom:8px; }
.table-column-settings__list { max-height:330px; overflow:auto; border:1px solid #edf0f5; border-radius:6px; padding:4px 8px; }
.table-column-settings__item { display:flex; align-items:center; min-height:34px; cursor:grab; border-bottom:1px dashed #f0f2f5; user-select:none; }
.table-column-settings__item.is-dragging { opacity:.55; background:#f3f7ff; }
.table-column-settings__item:last-child { border-bottom:0; }
.table-column-settings__drag { color:#aeb6c4; margin-right:7px; }
.table-column-settings__item :deep(.el-checkbox) { flex:1; margin-right:0; }
.table-column-settings__footer { display:flex; align-items:center; justify-content:space-between; margin-top:12px; color:#98a0ad; font-size:11px; }
:global(.dark) .table-column-settings__button { background:#242830; border-color:#3b4350; color:#d7dce5; }
:global(.dark) .table-column-settings__panel { color:#e5e8ee; }
:global(.dark) .table-column-settings__list { border-color:#3b4350; }
</style>
