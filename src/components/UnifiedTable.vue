<template>
  <div class="unified-table">
    <div v-if="showToolbar" class="table-toolbar">
      <slot name="toolbar" />
      <TableColumnSettings v-if="columnSettings" v-model:columns="columnsState"
        :storage-key="`table-columns:${props.cacheKey || route.name || route.path}`"
        @change="persistState" @reset="resetColumns" />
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
import TableColumnSettings from '@/components/TableColumnSettings.vue'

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
    if (Number.isInteger(cached.currentPage) && cached.currentPage > 0) emit('update:currentPage', cached.currentPage)
    if (Number.isInteger(cached.pageSize) && cached.pageSize > 0) emit('update:pageSize', cached.pageSize)
    emit('restore-state', cached.state || {})
  } catch {
    localStorage.removeItem(storageKey.value)
  }
}
const resetColumns = () => {
  columnsState.value = defaultColumns.value.map(column => ({ ...column }))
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
