<template>
  <div class="device-stats-page">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div>
          <h3>云手机状态统计</h3>
          <p>按国家和注册日期汇总各 WS 状态数量</p>
        </div>
        <div class="toolbar-actions">
          <el-button @click="goBack"><el-icon><ArrowLeft /></el-icon>返回云手机管理</el-button>
          <el-button type="primary" @click="fetchStats()"><el-icon><Refresh /></el-icon>刷新</el-button>
        </div>
      </div>
    </el-card>

    <el-card v-loading="loading" shadow="never">
      <template #header>
        <div class="stats-header"><span>WS 状态分布</span><small>共 {{ stats.total }} 台 · 全部容器</small></div>
      </template>

      <div class="stats-summary">
        <span class="stats-summary-total">总数 {{ stats.total }}</span>
        <span v-for="status in wsStatStatuses" :key="status" class="status-chip" :class="`is-${status}`">
          {{ wsStatusLabel(status) }} <b>{{ overallStatusCounts[status] || 0 }}</b>
        </span>
      </div>

      <div class="stats-grid">
        <section class="stats-section">
          <div class="stats-section-title">按国家统计</div>
          <el-table :data="stats.byCountry" border stripe size="small" max-height="420" empty-text="暂无数据">
            <el-table-column prop="label" label="国家" min-width="140" fixed />
            <el-table-column prop="total" label="总数" min-width="80" align="center" />
            <el-table-column v-for="status in wsStatStatuses" :key="status" :label="wsStatusLabel(status)" min-width="74" align="center">
              <template #default="{ row }">
                <span class="device-stat-count" :class="[`is-${status}`, { 'is-zero': !row.statusCounts?.[status] }]">{{ row.statusCounts?.[status] || 0 }}</span>
              </template>
            </el-table-column>
          </el-table>
        </section>
        <section class="stats-section">
          <div class="stats-section-title">按注册日期统计</div>
          <el-table :data="stats.byRegistrationDate" border stripe size="small" max-height="420" empty-text="暂无数据">
            <el-table-column prop="label" label="注册日期" min-width="120" fixed />
            <el-table-column prop="total" label="总数" min-width="80" align="center" />
            <el-table-column v-for="status in wsStatStatuses" :key="status" :label="wsStatusLabel(status)" min-width="74" align="center">
              <template #default="{ row }">
                <span class="device-stat-count" :class="[`is-${status}`, { 'is-zero': !row.statusCounts?.[status] }]">{{ row.statusCounts?.[status] || 0 }}</span>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowLeft, Refresh } from '@element-plus/icons-vue'
import api from '@/api'

const router = useRouter()
const loading = ref(false)
const stats = ref({ total: 0, byCountry: [], byRegistrationDate: [] })
const wsStatStatuses = ['unregistered', 'registering', 'birthday_select', 'parental_link', 'normal', 'logout', 'banned', 'pending_review', 'in_review', 'muted', 'appealing', 'abnormal']
const wsStatusLabel = status => ({ unregistered: '未注册', registering: '注册中', birthday_select: '选择生日', parental_link: '家长关联', normal: '正常', registered: '正常', logout: '登出', banned: '封禁', pending_review: '待审核', in_review: '审核中', muted: '禁言', appealing: '申诉中', abnormal: '异常' }[status] || status || '-')
const overallStatusCounts = computed(() => {
  const counts = {}
  for (const status of wsStatStatuses) counts[status] = 0
  for (const group of stats.value.byRegistrationDate || []) {
    for (const [status, count] of Object.entries(group.statusCounts || {})) {
      counts[status] = (counts[status] || 0) + Number(count)
    }
  }
  return counts
})
let refreshTimer

const fetchStats = async (silent = false) => {
  if (!silent) loading.value = true
  try {
    const res = await api.get('/devices/stats')
    stats.value = res.data || { total: 0, byCountry: [], byRegistrationDate: [] }
  } catch (e) {
    if (!silent) ElMessage.error(e.message || '获取云手机统计失败')
  } finally {
    if (!silent) loading.value = false
  }
}
const goBack = () => router.push({ name: 'Devices' })

onMounted(async () => {
  await fetchStats()
  refreshTimer = window.setInterval(() => fetchStats(true), 15000)
})
onBeforeUnmount(() => {
  if (refreshTimer) window.clearInterval(refreshTimer)
})
</script>

<style scoped>
.device-stats-page { min-height:100%; }
.page-card { margin-bottom:16px; }
.page-toolbar { display:flex; align-items:center; justify-content:space-between; gap:20px; }
.page-toolbar h3 { margin:0 0 6px; font-size:18px; }
.page-toolbar p { margin:0; color:var(--muted,#9aa2af); font-size:13px; }
.toolbar-actions { display:flex; gap:10px; }
.stats-header { display:flex; align-items:baseline; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.stats-header small { color:var(--muted,#9aa2af); font-size:12px; font-weight:400; }
.stats-summary { display:flex; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:16px; padding:12px 14px; border:1px solid #e5eaf3; border-radius:10px; background:#f7f9fc; }
.stats-summary-total { margin-right:4px; color:#303133; font-size:13px; font-weight:600; }
.status-chip { display:inline-flex; align-items:center; gap:5px; padding:4px 9px; border:1px solid #e4e9f2; border-radius:999px; background:#fff; color:#606266; font-size:12px; line-height:1.2; }
.status-chip b { font-variant-numeric:tabular-nums; }
.stats-grid { display:grid; grid-template-columns:1fr; gap:18px; }
.stats-section { min-width:0; }
.stats-section-title { margin-bottom:8px; color:#4d5b74; font-size:13px; font-weight:600; }
.device-stat-count { color:#606266; font-variant-numeric:tabular-nums; font-weight:600; }
.device-stat-count.is-unregistered { color:#909399; }
.device-stat-count.is-registering { color:#409eff; }
.device-stat-count.is-birthday_select { color:#d97706; }
.device-stat-count.is-parental_link { color:#0ea5e9; }
.device-stat-count.is-normal { color:#67c23a; }
.device-stat-count.is-logout,
.device-stat-count.is-muted { color:#e6a23c; }
.device-stat-count.is-banned,
.device-stat-count.is-pending_review,
.device-stat-count.is-in_review,
.device-stat-count.is-abnormal { color:#f56c6c; }
.device-stat-count.is-appealing { color:#7c3aed; }
.device-stat-count.is-zero { color:#c0c4cc !important; font-weight:400; }
.status-chip.is-normal b { color:#67c23a; }
.status-chip.is-registering b { color:#409eff; }
.status-chip.is-birthday_select b { color:#d97706; }
.status-chip.is-parental_link b { color:#0ea5e9; }
.status-chip.is-banned b,
.status-chip.is-pending_review b,
.status-chip.is-in_review b,
.status-chip.is-abnormal b { color:#f56c6c; }
.status-chip.is-logout b,
.status-chip.is-muted b { color:#e6a23c; }
.status-chip.is-appealing b { color:#7c3aed; }
@media(min-width:1900px){ .stats-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media(max-width:900px){ .page-toolbar { align-items:flex-start; flex-direction:column; } .toolbar-actions { flex-wrap:wrap; } }
:global(.dark) .stats-header small { color:#9aa2af; }
:global(.dark) .stats-summary { border-color:#353a45; background:#242933; }
:global(.dark) .stats-summary-total { color:#e5e7eb; }
:global(.dark) .status-chip { border-color:#3b414d; background:#2b313b; color:#c7ccd6; }
:global(.dark) .stats-section-title { color:#c7ccd6; }
:global(.dark) .device-stat-count { color:#c7ccd6; }
:global(.dark) .device-stat-count.is-zero { color:#5b6472 !important; }
</style>
