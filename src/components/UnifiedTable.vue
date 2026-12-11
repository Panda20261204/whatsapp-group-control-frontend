<template>
  <div class="unified-table">
    <div v-if="showToolbar" class="table-toolbar">
      <slot name="toolbar" />
      <el-dropdown v-if="columnSettings" trigger="click" placement="bottom-end">
        <el-button plain size="small"><el-icon><Setting /></el-icon>列设置</el-button>
        <template #dropdown>
          <el-dropdown-menu class="column-menu">
            <el-dropdown-item disabled>拖动调整列顺序，勾选控制显示</el-dropdown-item>
            <el-dropdown-item v-for="column in columnsState" :key="column.key" @click.stop>
              <div class="column-menu-item" draggable="true" @dragstart="startColumnDrag(column.key)"
                @dragover.prevent @drop="dropColumn(column.key)">
                <el-checkbox v-model="column.visible" @click.stop @change="persistState" />
                <span>{{ column.label }}</span>
                <el-icon class="drag-handle"><Rank /></el-icon>
              </div>
            </el-dropdown-item>
            <el-dropdown-item divided @click="resetColumns">恢复默认列</el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>

    <el-table ref="tableRef" :data="data" :row-key="rowKey" :border="border" :stripe="stripe"
      :height="height" :max-height="maxHeight" :size="size" v-loading="loading"
      @selection-change="$emit('selection-change', $event)" @sort-change="$emit('sort-change', $event)">
      <el-table-column v-for="column in visibleColumns" :key="column.key" :type="column.type"
        :prop="column.prop" :label="column.label" :width="column.width" :min-width="column.minWidth"
        :align="column.align" :fixed="column.fixed" :sortable="column.sortable || false"
        :show-overflow-tooltip="column.showOverflowTooltip !== false">
        <template #default="scope">
          <slot name="cell" :column="column" v-bind="scope">
            <slot :name="`column-${column.key}`" v-bind="scope">
              {{ column.prop ? (scope.row[column.prop] ?? '-') : '' }}
            </slot>
          </slot>
        </template>
      </el-table-column>
      <slot name="append-columns" />
    </el-table>

    <div v-if="pagination" class="pager">
      <el-pagination v-model:current-page="currentPageModel" v-model:page-size="pageSizeModel"
        :page-sizes="pageSizes" :total="total" :layout="paginationLayout" :background="paginationBackground"
        :hide-on-single-page="hideOnSinglePage" @size-change="handlePageSizeChange"
        @current-change="handleCurrentPageChange" />
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Rank, Setting } from '@element-plus/icons-vue'

const props = defineProps({
  data: { type: Array, default: () => [] },
  columns: { type: Array, default: () => [] },
  loading: Boolean,
  border: { type: Boolean, default: true },
  stripe: Boolean,
  height: [String, Number],
  maxHeight: [String, Number],
  size: String,
  rowKey: [String, Function],
  columnSettings: { type: Boolean, default: true },
  showToolbar: { type: Boolean, default: true },
  pagination: { type: Boolean, default: true },
  total: { type: Number, default: 0 },
  currentPage: { type: Number, default: 1 },
  pageSize: { type: Number, default: 20 },
  pageSizes: { type: Array, default: () => [10, 20, 50, 100] },
  paginationLayout: { type: String, default: 'total, sizes, prev, pager, next, jumper' },
  paginationBackground: Boolean,
  hideOnSinglePage: Boolean,
  cacheKey: { type: String, default: '' },
  cacheState: { type: Object, default: () => ({}) },
})

const emit = defineEmits([
  'update:currentPage', 'update:pageSize', 'page-change', 'size-change',
  'selection-change', 'sort-change', 'restore-state', 'reset-state'
])
const route = useRoute()
const tableRef = ref()
const draggingColumnKey = ref('')
const defaultColumns = computed(() => props.columns.map(column => ({ visible: true, ...column })))
const columnsState = ref([])
const currentPageModel = computed({
  get: () => props.currentPage,
  set: value => emit('update:currentPage', value),
})
const pageSizeModel = computed({
  get: () => props.pageSize,
  set: value => emit('update:pageSize', value),
})
const visibleColumns = computed(() => columnsState.value.filter(column => column.visible !== false))
const storageKey = computed(() => `unified-table:${props.cacheKey || route.name || route.path}`)

const persistState = () => {
  localStorage.setItem(storageKey.value, JSON.stringify({
    columns: columnsState.value.map(({ key, visible }) => ({ key, visible })),
    currentPage: props.currentPage,
    pageSize: props.pageSize,
    state: props.cacheState,
  }))
}
const restoreState = () => {
  columnsState.value = defaultColumns.value.map(column => ({ ...column }))
  try {
    const cached = JSON.parse(localStorage.getItem(storageKey.value) || 'null')
    if (!cached) return
    const byKey = new Map(columnsState.value.map(column => [column.key, column]))
    if (Array.isArray(cached.columns)) {
      columnsState.value = cached.columns.map(item => ({ ...byKey.get(item.key), visible: item.visible !== false }))
        .filter(column => column.key).concat(columnsState.value.filter(column => !cached.columns.some(item => item.key === column.key)))
    }
    if (Number.isInteger(cached.currentPage) && cached.currentPage > 0) emit('update:currentPage', cached.currentPage)
    if (Number.isInteger(cached.pageSize) && cached.pageSize > 0) emit('update:pageSize', cached.pageSize)
    emit('restore-state', cached.state || {})
  } catch {
    localStorage.removeItem(storageKey.value)
  }
}
const startColumnDrag = key => { draggingColumnKey.value = key }
const dropColumn = targetKey => {
  if (!draggingColumnKey.value || draggingColumnKey.value === targetKey) return
  const next = [...columnsState.value]
  const from = next.findIndex(column => column.key === draggingColumnKey.value)
  const to = next.findIndex(column => column.key === targetKey)
  if (from < 0 || to < 0) return
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  columnsState.value = next
  draggingColumnKey.value = ''
  persistState()
}
const resetColumns = () => {
  columnsState.value = defaultColumns.value.map(column => ({ ...column }))
  localStorage.removeItem(storageKey.value)
  emit('reset-state')
  persistState()
}
const handlePageSizeChange = value => {
  emit('update:currentPage', 1)
  emit('size-change', value)
  persistState()
}
const handleCurrentPageChange = value => {
  emit('page-change', value)
  persistState()
}

watch(() => props.columns, () => {
  const current = new Map(columnsState.value.map(column => [column.key, column]))
  columnsState.value = defaultColumns.value.map(column => ({ ...column, visible: current.get(column.key)?.visible ?? column.visible }))
}, { deep: true })
watch([() => props.currentPage, () => props.pageSize, () => props.cacheState], persistState, { deep: true })
onMounted(restoreState)
</script>

<style scoped>
.table-toolbar { display:flex; align-items:center; justify-content:flex-end; min-height:32px; margin:12px 0 8px; gap:10px; }
.column-menu { min-width:220px; }
.column-menu-item { display:flex; align-items:center; gap:8px; width:100%; cursor:grab; }
.column-menu-item .el-checkbox { margin-right:2px; }
.drag-handle { margin-left:auto; color:#9aa6b9; }
.pager { display:flex; justify-content:flex-end; margin-top:18px; }
</style>
