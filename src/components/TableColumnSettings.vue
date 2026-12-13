<template>
  <el-dropdown trigger="click" placement="bottom-end">
    <el-button plain size="small"><el-icon><Setting /></el-icon>列设置</el-button>
    <template #dropdown>
      <el-dropdown-menu class="table-column-settings-menu">
        <el-dropdown-item disabled>拖动调整列顺序，勾选控制显示</el-dropdown-item>
        <el-dropdown-item v-for="column in columns" :key="column.key" @click.stop>
          <div class="table-column-settings-item" draggable="true" @dragstart="startDrag(column.key)"
            @dragover.prevent @drop="drop(column.key)">
            <el-checkbox v-model="column.visible" :disabled="isRequired(column)" @click.stop @change="persist" />
            <span>{{ column.label }}</span>
            <el-icon class="table-column-settings-drag"><Rank /></el-icon>
          </div>
        </el-dropdown-item>
        <el-dropdown-item divided @click="reset">恢复默认列</el-dropdown-item>
      </el-dropdown-menu>
    </template>
  </el-dropdown>
</template>

<script setup>
import { onMounted, watch } from 'vue'
import { Rank, Setting } from '@element-plus/icons-vue'

const props = defineProps({
  columns: { type: Array, required: true },
  storageKey: { type: String, required: true },
  requiredKeys: { type: Array, default: () => [] },
})
const emit = defineEmits(['update:columns', 'change', 'reset'])
const defaults = props.columns.map(column => ({ ...column }))
let draggingKey = ''

const isRequired = column => props.requiredKeys.includes(column.key)
const persist = () => {
  localStorage.setItem(props.storageKey, JSON.stringify(props.columns.map(({ key, visible }) => ({ key, visible }))))
  emit('change', props.columns)
}
const restore = () => {
  try {
    const cached = JSON.parse(localStorage.getItem(props.storageKey) || 'null')
    if (!Array.isArray(cached)) return
    const byKey = new Map(props.columns.map(column => [column.key, column]))
    const restored = cached.map(item => byKey.get(item.key)
      ? { ...byKey.get(item.key), visible: item.visible !== false } : null).filter(Boolean)
    const cachedKeys = new Set(cached.map(item => item.key))
    restored.push(...props.columns.filter(column => !cachedKeys.has(column.key)).map(column => ({ ...column })))
    emit('update:columns', restored)
  } catch {
    localStorage.removeItem(props.storageKey)
  }
}
const startDrag = key => { draggingKey = key }
const drop = targetKey => {
  if (!draggingKey || draggingKey === targetKey) return
  const next = props.columns.map(column => ({ ...column }))
  const from = next.findIndex(column => column.key === draggingKey)
  const to = next.findIndex(column => column.key === targetKey)
  if (from < 0 || to < 0) return
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  draggingKey = ''
  emit('update:columns', next)
  persist()
}
const reset = () => {
  emit('update:columns', defaults.map(column => ({ ...column })))
  localStorage.removeItem(props.storageKey)
  emit('reset')
}

watch(() => props.columns, persist, { deep: true })
onMounted(restore)
</script>

<style scoped>
.table-column-settings-menu { min-width: 220px; }
.table-column-settings-item { display: flex; align-items: center; gap: 8px; width: 100%; cursor: grab; }
.table-column-settings-item .el-checkbox { margin-right: 2px; }
.table-column-settings-drag { margin-left: auto; color: #9aa6b9; }
</style>
