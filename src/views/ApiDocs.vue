<template>
  <div class="docs-page">
    <el-card class="docs-header">
      <div class="page-heading">
        <div><p class="eyebrow">API DOCUMENTATION</p><h2>{{ shared ? '共享接口文档' : '接口文档' }}</h2><span>{{ shared ? '此文档通过限时公开链接访问' : '读取后台 docs 目录中的最新 Markdown 文档' }}</span></div>
        <div v-if="!shared" class="header-actions"><el-button :loading="loadingList" @click="loadDocs"><el-icon><Refresh /></el-icon>刷新目录</el-button><el-button type="primary" :disabled="!currentDoc" @click="shareVisible = true">分享文档</el-button></div>
      </div>
    </el-card>

    <div class="docs-layout" :class="{ 'shared-layout': shared, 'with-toc': headings.length }" v-loading="loadingList">
      <el-card v-if="!shared" class="docs-index">
        <template #header><b>文档目录</b></template>
        <el-menu :default-active="selectedName" @select="selectDoc">
          <el-menu-item v-for="doc in docs" :key="doc.name" :index="doc.name">
            <el-icon><Document /></el-icon><span>{{ doc.title }}</span>
          </el-menu-item>
        </el-menu>
        <el-empty v-if="!docs.length && !loadingList" description="暂无文档" />
      </el-card>

      <el-card class="doc-content" v-loading="loadingDoc">
        <template #header><div class="content-title"><b>{{ currentDoc?.title || sharedTitle || '请选择文档' }}</b><span v-if="currentDoc">{{ currentDoc.name }}</span><span v-else-if="sharedName">{{ sharedName }}</span></div></template>
        <article v-if="content" class="markdown-body" v-html="markdownHtml" @click="handleMarkdownClick"></article>
        <el-empty v-else description="请选择左侧文档" />
      </el-card>

      <el-card v-if="headings.length" class="docs-toc">
        <template #header><b>本文目录</b></template>
        <nav class="toc" aria-label="本文目录">
          <a v-for="item in headings" :key="item.id" :class="`level-${item.level}`" :href="`#${item.id}`" @click.prevent="scrollToHeading(item.id)">{{ item.text }}</a>
        </nav>
      </el-card>
    </div>
    <el-dialog v-model="shareVisible" title="分享接口文档" width="460px"><el-form label-width="90px"><el-form-item label="有效期"><el-input-number v-model="shareDays" :min="1" :max="365" /><span class="days-suffix">天</span></el-form-item></el-form><div v-if="shareUrl" class="share-result"><el-input v-model="shareUrl" readonly /><el-button type="primary" @click="copyShareUrl">复制链接</el-button><p>链接将在 {{ shareExpiresAt }} 失效</p></div><template #footer><el-button @click="shareVisible = false">关闭</el-button><el-button type="primary" :loading="sharing" @click="createShare">生成链接</el-button></template></el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Document, Refresh } from '@element-plus/icons-vue'
import api from '@/api'
import { copyToClipboard } from '@/utils/clipboard'

const docs = ref([])
const selectedName = ref('')
const content = ref('')
const loadingList = ref(false)
const loadingDoc = ref(false)
const route = useRoute()
const shared = computed(() => Boolean(route.params.token))
const sharedName = ref('')
const sharedTitle = ref('')
const shareVisible = ref(false); const shareDays = ref(7); const shareUrl = ref(''); const shareExpiresAt = ref(''); const sharing = ref(false)
const currentDoc = computed(() => docs.value.find(item => item.name === selectedName.value))
const slug = text => `doc-${text.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-').replace(/^-|-$/g, '')}`
const headings = computed(() => [...content.value.matchAll(/^(#{1,6})\s+(.+)$/gm)].map((match, index) => ({ level: match[1].length, text: match[2].trim(), id: `${slug(match[2])}-${index}` })))
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const inlineMarkdown = value => escapeHtml(value).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
const tableCells = line => line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(cell => inlineMarkdown(cell.trim()))
const markdownHtml = computed(() => {
  const lines = content.value.replace(/\r/g, '').split('\n'); const output = []; let paragraph = []; let headingIndex = 0
  const flush = () => { if (paragraph.length) { output.push(`<p>${paragraph.map(inlineMarkdown).join('<br>')}</p>`); paragraph = [] } }
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    if (/^```/.test(line.trim())) { flush(); const language = line.trim().slice(3).trim(); const code = []; index += 1; while (index < lines.length && !/^```/.test(lines[index].trim())) { code.push(lines[index]); index += 1 } output.push(`<div class="code-block"><div class="code-language"><span>${escapeHtml(language || 'text')}</span><button type="button" class="copy-code-button" data-copy-code>复制</button></div><pre><code>${escapeHtml(code.join('\n'))}</code></pre></div>`); continue }
    const heading = line.match(/^(#{1,6})\s+(.+)$/)
    if (heading) { flush(); const item = headings.value[headingIndex++]; output.push(`<h${heading[1].length} id="${item?.id || ''}">${inlineMarkdown(heading[2].trim())}</h${heading[1].length}>`); continue }
    if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) { flush(); output.push('<hr>'); continue }
    if (line.includes('|') && index + 1 < lines.length && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)+\|?\s*$/.test(lines[index + 1])) { flush(); const header = tableCells(line); index += 2; const rows = []; while (index < lines.length && lines[index].includes('|') && lines[index].trim()) { rows.push(tableCells(lines[index])); index += 1 } index -= 1; output.push(`<div class="table-wrap"><table><thead><tr>${header.map(cell => `<th>${cell}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${header.map((_, cellIndex) => `<td>${row[cellIndex] || ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue }
    const list = line.match(/^\s*[-*+]\s+(.+)$/)
    if (list) { flush(); const items = [list[1]]; while (index + 1 < lines.length && /^\s*[-*+]\s+/.test(lines[index + 1])) { index += 1; items.push(lines[index].replace(/^\s*[-*+]\s+/, '')) } output.push(`<ul>${items.map(item => `<li>${inlineMarkdown(item)}</li>`).join('')}</ul>`); continue }
    if (/^>\s?/.test(line)) { flush(); output.push(`<blockquote>${inlineMarkdown(line.replace(/^>\s?/, ''))}</blockquote>`); continue }
    if (!line.trim()) { flush(); continue }
    paragraph.push(line)
  }
  flush(); return output.join('')
})
const loadDoc = async name => { loadingDoc.value = true; try { const res = await api.get(`/system/docs/${encodeURIComponent(name)}`); content.value = res.data?.content || '' } catch (e) { ElMessage.error(e.message || '读取文档失败') } finally { loadingDoc.value = false } }
const selectDoc = name => { selectedName.value = name; loadDoc(name) }
const scrollToHeading = id => { const target = document.getElementById(id); if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
const handleMarkdownClick = event => { const button = event.target.closest?.('[data-copy-code]'); if (!button) return; const code = button.closest('.code-block')?.querySelector('pre code')?.textContent || ''; copyToClipboard(code) }
const createShare = async () => { if (!currentDoc.value) return; sharing.value = true; try { const res = await api.post('/system/docs/share', { name: currentDoc.value.name, days: shareDays.value }); shareUrl.value = `${window.location.origin}/docs/share/${res.data.token}`; shareExpiresAt.value = new Date(res.data.expiresAt).toLocaleString(); ElMessage.success('分享链接已生成') } catch (e) { ElMessage.error(e.message || '生成分享链接失败') } finally { sharing.value = false } }
const copyShareUrl = async () => { try { await navigator.clipboard.writeText(shareUrl.value); ElMessage.success('链接已复制') } catch { ElMessage.warning('复制失败，请手动复制') } }
const loadSharedDoc = async () => { loadingDoc.value = true; try { const res = await api.get(`/system/docs/shared/${encodeURIComponent(route.params.token)}`); sharedName.value = res.data?.name || ''; sharedTitle.value = sharedName.value.replace(/\.md$/i, ''); content.value = res.data?.content || '' } catch (e) { ElMessage.error(e.message || '分享链接无效或已过期') } finally { loadingDoc.value = false } }
const loadDocs = async () => { loadingList.value = true; try { const res = await api.get('/system/docs'); docs.value = res.data || []; if (!selectedName.value && docs.value.length) selectDoc(docs.value[0].name) } catch (e) { ElMessage.error(e.message || '读取文档目录失败') } finally { loadingList.value = false } }
onMounted(() => shared.value ? loadSharedDoc() : loadDocs())
</script>

<style scoped>
.docs-page { min-height:100%; }.docs-header { margin-bottom:16px; }.page-heading { display:flex; justify-content:space-between; align-items:center; }.header-actions { display:flex; gap:10px; }.page-heading h2 { margin:2px 0 6px; }.page-heading span { color:var(--muted,#8b93a3); font-size:13px; }.eyebrow { margin:0; color:#4f6ff2; font-size:10px; letter-spacing:2px; font-weight:700; }.docs-layout { display:grid; grid-template-columns:280px minmax(0,1fr); gap:16px; align-items:start; }.docs-layout.with-toc { grid-template-columns:280px minmax(0,1fr) 220px; }.docs-layout.shared-layout { grid-template-columns:minmax(0,1fr); }.docs-layout.shared-layout.with-toc { grid-template-columns:minmax(0,1fr) 220px; }.docs-index,.doc-content,.docs-toc { position:sticky; top:16px; max-height:calc(100vh - 32px); overflow-y:auto; }.docs-toc :deep(.el-card__body) { padding:12px 16px 16px; }.docs-index :deep(.el-menu) { border-right:0; }.docs-index :deep(.el-menu-item) { height:auto; min-height:44px; line-height:1.35; white-space:normal; padding:10px 12px !important; }.content-title { display:flex; align-items:center; gap:12px; }.content-title span { color:var(--muted,#8b93a3); font-size:12px; }.toc { display:flex; flex-direction:column; gap:5px; }.toc a { color:var(--primary,#4f6ff2); text-decoration:none; font-size:13px; line-height:1.35; overflow-wrap:anywhere; }.toc .level-2 { padding-left:14px; }.toc .level-3 { padding-left:28px; }.toc .level-4 { padding-left:42px; }.toc .level-5 { padding-left:56px; }.toc .level-6 { padding-left:70px; }.days-suffix { margin-left:8px; }.share-result { display:flex; gap:8px; flex-wrap:wrap; }.share-result .el-input { flex:1; min-width:260px; }.share-result p { width:100%; margin:0; color:#8b93a3; font-size:12px; }.markdown-body { color:#24292f; font-size:14px; line-height:1.6; }.markdown-body :deep(h1),.markdown-body :deep(h2),.markdown-body :deep(h3),.markdown-body :deep(h4),.markdown-body :deep(h5),.markdown-body :deep(h6) { color:#1f2328; scroll-margin-top:20px; margin-top:24px; margin-bottom:16px; font-weight:600; line-height:1.25; }.markdown-body :deep(h1) { font-size:25px; padding-bottom:9px; border-bottom:1px solid #d0d7de; }.markdown-body :deep(h2) { font-size:20px; padding-bottom:7px; border-bottom:1px solid #d8dee4; }.markdown-body :deep(h3) { font-size:16px; }.markdown-body :deep(h4) { font-size:14px; }.markdown-body :deep(h5) { font-size:13px; }.markdown-body :deep(h6) { font-size:12px; }.markdown-body :deep(p) { margin:0 0 16px; }.markdown-body :deep(a) { color:#0969da; text-decoration:none; }.markdown-body :deep(a:hover) { text-decoration:underline; }.markdown-body :deep(code) { padding:2px 5px; border-radius:6px; background:#eff1f3; font:12px ui-monospace,SFMono-Regular,Menlo,monospace; }.markdown-body :deep(.code-block) { margin:16px 0; border:1px solid #d0d7de; border-radius:6px; overflow:hidden; background:#f6f8fa; }.markdown-body :deep(.code-language) { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:6px 12px; color:#57606a; border-bottom:1px solid #d0d7de; font-size:12px; }
.markdown-body :deep(.copy-code-button) { border:0; padding:0; background:transparent; color:#0969da; cursor:pointer; font-size:12px; }
.markdown-body :deep(.copy-code-button:hover) { text-decoration:underline; }.markdown-body :deep(pre) { margin:0; padding:14px 16px; overflow:auto; white-space:pre; background:#f6f8fa; }.markdown-body :deep(pre code) { padding:0; background:none; font-size:12px; line-height:1.55; }.markdown-body :deep(.table-wrap) { overflow-x:auto; margin:16px 0; }.markdown-body :deep(table) { width:100%; border-spacing:0; border-collapse:collapse; }.markdown-body :deep(th),.markdown-body :deep(td) { padding:6px 13px; border:1px solid #d0d7de; text-align:left; vertical-align:top; }.markdown-body :deep(th) { background:#f6f8fa; font-weight:600; }.markdown-body :deep(tr:nth-child(even)) { background:#f6f8fa; }.markdown-body :deep(ul) { padding-left:2em; margin:0 0 16px; }.markdown-body :deep(blockquote) { padding:0 1em; margin:0 0 16px; color:#57606a; border-left:4px solid #d0d7de; }.markdown-body :deep(hr) { height:1px; margin:24px 0; border:0; background:#d8dee4; } @media (max-width: 1400px) { .docs-layout { grid-template-columns:240px minmax(0,1fr); }.docs-layout.with-toc { grid-template-columns:240px minmax(0,1fr) 200px; }.docs-layout.shared-layout { grid-template-columns:minmax(0,1fr); }.docs-layout.shared-layout.with-toc { grid-template-columns:minmax(0,1fr) 200px; } } @media (max-width: 1200px) { .docs-layout.with-toc { grid-template-columns:240px minmax(0,1fr); }.docs-layout.shared-layout.with-toc { grid-template-columns:minmax(0,1fr); }.docs-toc { display:none; } } @media (max-width: 900px) { .docs-layout,.docs-layout.with-toc,.docs-layout.shared-layout,.docs-layout.shared-layout.with-toc { grid-template-columns:1fr; }.docs-index,.doc-content,.docs-toc { position:static; max-height:none; overflow:visible; }.docs-toc { display:none; } }
</style>
