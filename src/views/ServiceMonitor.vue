<template>
  <div class="monitor-page">
    <div class="page-heading">
      <div><h2>服务监控</h2><p>查看基础服务、服务器资源和最近执行错误</p></div>
      <el-button type="primary" :loading="loading" @click="load"><el-icon><Refresh /></el-icon>刷新</el-button>
    </div>

    <el-row :gutter="16" class="service-row">
      <el-col v-for="item in serviceCards" :key="item.key" :span="12">
        <el-card class="service-card" shadow="never">
          <div class="service-title"><span class="service-dot" :class="item.value?.status"></span><strong>{{ item.label }}</strong><el-tag :type="item.value?.status === 'online' ? 'success' : 'danger'">{{ item.value?.status === 'online' ? '正常' : '异常' }}</el-tag></div>
          <div class="service-meta">延迟：{{ item.value?.latencyMs ?? '-' }} ms</div>
          <div v-if="item.value?.error" class="service-error">{{ item.value.error }}</div>
        </el-card>
      </el-col>
    </el-row>

    <el-card shadow="never" class="section-card">
      <template #header><div class="section-title">服务器资源</div></template>
      <el-row :gutter="16">
        <el-col :span="6" v-for="item in hardwareCards" :key="item.label">
          <div class="metric"><span>{{ item.label }}</span><strong>{{ item.value }}</strong><el-progress v-if="item.percent !== undefined" :percentage="Math.round(item.percent)" :color="progressColor(item.percent)" :show-text="false" /></div>
        </el-col>
      </el-row>
      <div class="runtime-grid">
        <div class="runtime-panel"><div class="runtime-heading"><strong>CPU 使用率</strong><span>{{ formatPercent(hardware.cpuUsagePercent) }}</span></div><el-progress :percentage="Math.round(hardware.cpuUsagePercent || 0)" :color="progressColor(hardware.cpuUsagePercent || 0)" /></div>
        <div class="runtime-panel"><div class="runtime-heading"><strong>磁盘读写速率</strong><span>读 {{ formatRate(hardware.diskIO?.readBytesPerSecond) }} / 写 {{ formatRate(hardware.diskIO?.writeBytesPerSecond) }}</span></div><div class="disk-details"><span v-for="disk in (hardware.diskIO?.devices || [])" :key="disk.device">{{ disk.device }}：读 {{ formatRate(disk.readBytesPerSecond) }}，写 {{ formatRate(disk.writeBytesPerSecond) }}</span></div></div>
      </div>
    </el-card>

    <el-card shadow="never" class="section-card"><template #header><div class="section-title">进程占用排行</div></template><el-table :data="hardware.processes || []" stripe empty-text="暂无进程数据"><el-table-column prop="pid" label="PID" min-width="100" /><el-table-column prop="name" label="进程" min-width="220" show-overflow-tooltip /><el-table-column label="CPU" width="160"><template #default="{row}">{{ formatPercent(row.cpuPercent) }}</template></el-table-column><el-table-column label="内存" width="160"><template #default="{row}">{{ formatBytes(row.memoryBytes) }}</template></el-table-column></el-table></el-card>

    <el-card shadow="never" class="section-card errors-card">
      <template #header><div class="section-title">最近执行错误 <el-tag size="small" type="danger">{{ errors.length }}</el-tag><el-button class="test-button" size="small" type="warning" plain :loading="testing" @click="testMongoError">测试 Mongo 错误监控</el-button></div></template>
      <el-table :data="errors" stripe empty-text="暂无错误记录">
        <el-table-column prop="time" label="时间" min-width="180"><template #default="{row}">{{ formatTime(row.time) }}</template></el-table-column>
        <el-table-column prop="level" label="类型" min-width="110"><template #default="{row}"><el-tag size="small" :type="row.level === 'db_error' ? 'danger' : 'warning'">{{ row.level === 'db_error' ? 'MongoDB' : '应用错误' }}</el-tag></template></el-table-column>
        <el-table-column prop="operation" label="执行语句/操作" min-width="260" show-overflow-tooltip />
        <el-table-column prop="message" label="错误位置" min-width="260" show-overflow-tooltip />
        <el-table-column prop="error" label="错误信息" min-width="320" show-overflow-tooltip />
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import api from '@/api'

const loading = ref(false); const testing = ref(false)
const data = ref({ services: {}, hardware: {}, errors: [] })
let timer
const errors = computed(() => [...(data.value.errors || [])].reverse())
const serviceCards = computed(() => [{ key: 'mongo', label: 'MongoDB', value: data.value.services?.mongo }, { key: 'redis', label: 'Redis', value: data.value.services?.redis }])
const hardware = computed(() => data.value.hardware || {})
const formatBytes = (value) => { if (!value) return '-'; const units = ['B', 'KB', 'MB', 'GB', 'TB']; let n = Number(value); let i = 0; while (n >= 1024 && i < units.length - 1) { n /= 1024; i++ } return `${n.toFixed(i ? 1 : 0)} ${units[i]}` }
const formatRate = (value) => `${formatBytes(value)}/s`
const formatPercent = (value) => `${Number(value || 0).toFixed(2)}%`
const hardwareCards = computed(() => [{ label: 'CPU 核心', value: hardware.value.cpuCores || '-' }, { label: '系统负载（1 分钟）', value: hardware.value.load1 || '-' }, { label: '内存', value: `${formatBytes(hardware.value.memoryUsedBytes)} / ${formatBytes(hardware.value.memoryTotalBytes)}`, percent: hardware.value.memoryUsagePercent }, { label: '磁盘', value: `${formatBytes(hardware.value.diskUsedBytes)} / ${formatBytes(hardware.value.diskTotalBytes)}`, percent: hardware.value.diskUsagePercent }])
const progressColor = (value) => value >= 90 ? '#f56c6c' : value >= 75 ? '#e6a23c' : '#67c23a'
const formatTime = (value) => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '-'
const load = async () => { loading.value = true; try { data.value = (await api.get('/system/monitor/status')).data || data.value } catch (e) { ElMessage.error(e.message || '获取服务监控失败') } finally { loading.value = false } }
const testMongoError = async () => { testing.value = true; try { await api.post('/system/monitor/test-mongo-error'); await load(); ElMessage.success('测试错误已记录，请查看下方 MongoDB 错误') } catch (e) { ElMessage.error(e.message || '测试 Mongo 错误失败') } finally { testing.value = false } }
onMounted(() => { load(); timer = window.setInterval(load, 15000) })
onBeforeUnmount(() => window.clearInterval(timer))
</script>

<style scoped>
.monitor-page { min-height:100%; }.page-heading { display:flex; justify-content:space-between; align-items:center; margin:4px 0 18px; }.page-heading h2 { margin:0 0 6px; color:var(--ink,#202535); }.page-heading p { margin:0; color:var(--muted,#9298a5); font-size:13px; }.service-row { margin-bottom:16px; }.service-card,.section-card { border-radius:14px; border:1px solid var(--line,#e7ebf2); }.service-title,.section-title { display:flex; align-items:center; gap:10px; }.service-title .el-tag { margin-left:auto; }.test-button { margin-left:auto; }.service-dot { width:9px; height:9px; border-radius:50%; background:#f56c6c; }.service-dot.online { background:#67c23a; box-shadow:0 0 0 4px rgba(103,194,58,.14); }.service-meta { color:var(--muted,#9298a5); font-size:13px; margin-top:14px; }.service-error { color:#f56c6c; font-size:12px; margin-top:8px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }.section-card { margin-bottom:16px; }.metric { padding:8px 4px; }.metric span { display:block; color:var(--muted,#9298a5); font-size:12px; margin-bottom:8px; }.metric strong { display:block; color:var(--ink,#202535); font-size:18px; margin-bottom:8px; }.runtime-grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:16px; }.runtime-panel { padding:14px; border:1px solid var(--line,#e7ebf2); border-radius:10px; }.runtime-heading { display:flex; justify-content:space-between; gap:12px; margin-bottom:10px; }.runtime-heading span,.disk-details { color:var(--muted,#9298a5); font-size:12px; }.disk-details { display:flex; flex-direction:column; gap:7px; }.errors-card :deep(.el-card__body) { padding-top:4px; }
@media (max-width:800px) { .service-row .el-col,.metric { width:100%; max-width:100%; flex:0 0 100%; margin-bottom:10px; } .page-heading { align-items:flex-start; gap:12px; } }
</style>
