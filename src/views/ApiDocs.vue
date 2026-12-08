<template>
  <div class="docs-page">
    <el-card class="docs-header">
      <div class="page-heading">
        <div><p class="eyebrow">API DOCUMENTATION</p><h2>接口文档</h2><span>读取后台 docs 目录中的最新 Markdown 文档</span></div>
        <el-button :loading="loadingList" @click="loadDocs"><el-icon><Refresh /></el-icon>刷新目录</el-button>
      </div>
    </el-card>

    <div class="docs-layout" v-loading="loadingList">
      <el-card class="docs-index">
        <template #header><b>文档目录</b></template>
        <el-menu :default-active="selectedName" @select="selectDoc">
          <el-menu-item v-for="doc in docs" :key="doc.name" :index="doc.name">
            <el-icon><Document /></el-icon><span>{{ doc.title }}</span>
          </el-menu-item>
        </el-menu>
        <el-empty v-if="!docs.length && !loadingList" description="暂无文档" />
      </el-card>

      <el-card class="doc-content" v-loading="loadingDoc">
        <template #header><div class="content-title"><b>{{ currentDoc?.title || '请选择文档' }}</b><span v-if="currentDoc">{{ currentDoc.name }}</span></div></template>
        <div v-if="headings.length" class="toc"><span class="toc-label">本文目录</span><a v-for="item in headings" :key="item.id" :class="`level-${item.level}`" :href="`#${item.id}`">{{ item.text }}</a></div>
        <article v-if="content" class="markdown-source">
          <template v-for="block in blocks" :key="block.key">
            <h1 v-if="block.type === 'h1'" :id="block.id">{{ block.text }}</h1>
            <h2 v-else-if="block.type === 'h2'" :id="block.id">{{ block.text }}</h2>
            <h3 v-else-if="block.type === 'h3'" :id="block.id">{{ block.text }}</h3>
            <pre v-else>{{ block.text }}</pre>
          </template>
        </article>
        <el-empty v-else description="请选择左侧文档" />
      </el-card>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Document, Refresh } from '@element-plus/icons-vue'
import api from '@/api'

const docs = ref([])
const selectedName = ref('')
const content = ref('')
const loadingList = ref(false)
const loadingDoc = ref(false)
const currentDoc = computed(() => docs.value.find(item => item.name === selectedName.value))
const slug = text => `doc-${text.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-|-$/g, '')}`
const headings = computed(() => [...content.value.matchAll(/^(#{1,3})\s+(.+)$/gm)].map((match, index) => ({ level: match[1].length, text: match[2].trim(), id: `${slug(match[2])}-${index}` })))
const blocks = computed(() => {
  let headingIndex = 0
  return content.value.split(/^(?=#{1,3}\s)/m).filter(Boolean).map((part, index) => {
    const match = part.match(/^(#{1,3})\s+(.+?)(?:\n|$)/)
    if (!match) return { key: `text-${index}`, type: 'text', text: part.trim() }
    const item = headings.value[headingIndex++]
    return { key: `heading-${index}`, type: `h${match[1].length}`, text: match[2].trim(), id: item?.id, body: part.slice(match[0].length).trim() }
  }).flatMap(block => block.type === 'text' ? [block] : [{ ...block, type: block.type }, ...(block.body ? [{ key: `${block.key}-body`, type: 'text', text: block.body }] : [])])
})
const loadDoc = async name => { loadingDoc.value = true; try { const res = await api.get(`/system/docs/${encodeURIComponent(name)}`); content.value = res.data?.content || '' } catch (e) { ElMessage.error(e.message || '读取文档失败') } finally { loadingDoc.value = false } }
const selectDoc = name => { selectedName.value = name; loadDoc(name) }
const loadDocs = async () => { loadingList.value = true; try { const res = await api.get('/system/docs'); docs.value = res.data || []; if (!selectedName.value && docs.value.length) selectDoc(docs.value[0].name) } catch (e) { ElMessage.error(e.message || '读取文档目录失败') } finally { loadingList.value = false } }
onMounted(loadDocs)
</script>

<style scoped>
.docs-page { min-height:100%; }.docs-header { margin-bottom:16px; }.page-heading { display:flex; justify-content:space-between; align-items:center; }.page-heading h2 { margin:2px 0 6px; }.page-heading span { color:var(--muted,#8b93a3); font-size:13px; }.eyebrow { margin:0; color:#4f6ff2; font-size:10px; letter-spacing:2px; font-weight:700; }.docs-layout { display:grid; grid-template-columns:280px minmax(0,1fr); gap:16px; align-items:start; }.docs-index { position:sticky; top:16px; }.docs-index :deep(.el-menu) { border-right:0; }.docs-index :deep(.el-menu-item) { height:auto; min-height:44px; line-height:1.35; white-space:normal; padding:10px 12px !important; }.content-title { display:flex; align-items:center; gap:12px; }.content-title span { color:var(--muted,#8b93a3); font-size:12px; }.toc { display:flex; flex-direction:column; gap:5px; padding:12px 16px; margin-bottom:16px; background:var(--soft,#f7f8fb); border-radius:8px; }.toc-label { font-weight:600; margin-bottom:3px; }.toc a { color:var(--primary,#4f6ff2); text-decoration:none; font-size:13px; }.toc .level-2 { padding-left:16px; }.toc .level-3 { padding-left:32px; }.markdown-source h1,.markdown-source h2,.markdown-source h3 { color:var(--text,#20242c); scroll-margin-top:20px; }.markdown-source h1 { font-size:24px; }.markdown-source h2 { font-size:19px; border-bottom:1px solid var(--border,#ebeef5); padding-bottom:8px; }.markdown-source h3 { font-size:16px; }.markdown-source pre { white-space:pre-wrap; word-break:break-word; font:13px/1.7 ui-monospace,SFMono-Regular,Menlo,monospace; color:var(--text,#3d4450); margin:8px 0 18px; }.markdown-source pre + pre { margin-top:-8px; } @media (max-width: 900px) { .docs-layout { grid-template-columns:1fr; }.docs-index { position:static; } }
</style>
