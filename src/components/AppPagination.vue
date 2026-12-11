<template>
  <nav v-if="total > 0 || showPager" class="app-pagination" :class="{ 'is-small': small }" aria-label="分页">
    <span v-if="has('total')" class="app-pagination__total">共 {{ total }} 条</span>

    <label v-if="has('sizes')" class="app-pagination__sizes">
      <span class="sr-only">每页条数</span>
      <select :value="pageSize" @change="changeSize">
        <option v-for="size in normalizedPageSizes" :key="size" :value="size">{{ size }} 条/页</option>
      </select>
    </label>

    <button v-if="has('prev')" class="app-pagination__button" type="button" :disabled="currentPage <= 1" @click="go(currentPage - 1)">上一页</button>
    <template v-if="has('pager')">
      <button
        v-for="(item, index) in pageItems"
        :key="`${item}-${index}`"
        class="app-pagination__page"
        :class="{ 'is-active': item === currentPage, 'is-more': item === '…' }"
        type="button"
        :disabled="item === '…'"
        @click="typeof item === 'number' && go(item)"
      >{{ item }}</button>
    </template>
    <button v-if="has('next')" class="app-pagination__button" type="button" :disabled="currentPage >= pageCount" @click="go(currentPage + 1)">下一页</button>

    <label v-if="has('jumper')" class="app-pagination__jumper">
      <span>前往</span>
      <input v-model="jumpPage" type="number" min="1" :max="pageCount" @keyup.enter="jump" @blur="jump" />
      <span>页</span>
    </label>
  </nav>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  currentPage: { type: Number, default: 1 },
  pageSize: { type: Number, default: 10 },
  pageSizes: { type: Array, default: () => [10, 20, 50, 100] },
  total: { type: Number, default: 0 },
  layout: { type: String, default: 'total, sizes, prev, pager, next, jumper' },
  small: Boolean
})

const emit = defineEmits(['update:currentPage', 'update:pageSize', 'size-change', 'current-change'])
const jumpPage = ref(String(props.currentPage))

const normalizedPageSizes = computed(() => {
  const sizes = props.pageSizes.map(Number).filter(size => Number.isFinite(size) && size > 0)
  return sizes.length ? [...new Set(sizes)] : [10, 20, 50, 100]
})
const pageCount = computed(() => Math.max(1, Math.ceil(Math.max(0, props.total) / Math.max(1, props.pageSize))))
const showPager = computed(() => props.total > 0)
const tokens = computed(() => props.layout.split(',').map(item => item.trim()))

const has = token => tokens.value.includes(token)
const pageItems = computed(() => {
  const count = pageCount.value
  const current = props.currentPage
  if (count <= 7) return Array.from({ length: count }, (_, index) => index + 1)
  if (current <= 4) return [1, 2, 3, 4, 5, '…', count]
  if (current >= count - 3) return [1, '…', count - 4, count - 3, count - 2, count - 1, count]
  return [1, '…', current - 1, current, current + 1, '…', count]
})

watch(() => props.currentPage, value => { jumpPage.value = String(value) })
watch([() => props.currentPage, pageCount], ([page, count]) => {
  if (page > count) go(count)
})

function go(page) {
  const next = Math.min(pageCount.value, Math.max(1, Number(page) || 1))
  if (next === props.currentPage) return
  emit('update:currentPage', next)
  emit('current-change', next)
}

function changeSize(event) {
  const size = Number(event.target.value)
  emit('update:pageSize', size)
  emit('size-change', size)
  if (props.currentPage !== 1) {
    emit('update:currentPage', 1)
    emit('current-change', 1)
  }
}

function jump() {
  go(jumpPage.value)
  jumpPage.value = String(Math.min(pageCount.value, Math.max(1, Number(jumpPage.value) || 1)))
}
</script>

<style scoped>
.app-pagination { display:flex; align-items:center; justify-content:flex-end; gap:8px; margin-top:18px; color:#69758a; font-size:13px; flex-wrap:wrap; }
.app-pagination__total { margin-right:4px; white-space:nowrap; }
.app-pagination__sizes select, .app-pagination__jumper input { height:30px; border:1px solid #dcdfe6; border-radius:6px; background:#fff; color:#606266; padding:0 9px; outline:none; }
.app-pagination__sizes select:focus, .app-pagination__jumper input:focus { border-color:#409eff; }
.app-pagination__button, .app-pagination__page { min-width:30px; height:30px; padding:0 8px; border:0; border-radius:6px; background:transparent; color:#606266; cursor:pointer; }
.app-pagination__button:hover:not(:disabled), .app-pagination__page:hover:not(:disabled) { color:#409eff; }
.app-pagination__button:disabled { color:#c0c4cc; cursor:not-allowed; }
.app-pagination__page.is-active { background:#409eff; color:#fff; }
.app-pagination__page.is-more { cursor:default; }
.app-pagination__jumper { display:flex; align-items:center; gap:5px; white-space:nowrap; }
.app-pagination__jumper input { width:54px; text-align:center; padding:0 4px; }
.is-small { font-size:12px; }
.is-small .app-pagination__button, .is-small .app-pagination__page, .is-small .app-pagination__sizes select, .is-small .app-pagination__jumper input { height:24px; min-width:24px; }
.sr-only { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0,0,0,0); white-space:nowrap; border:0; }
:global(.dark) .app-pagination__sizes select, :global(.dark) .app-pagination__jumper input { background:#252a32; border-color:#3a414d; color:#e5e7eb; }
:global(.dark) .app-pagination__button, :global(.dark) .app-pagination__page { color:#c7ccd6; }
</style>
