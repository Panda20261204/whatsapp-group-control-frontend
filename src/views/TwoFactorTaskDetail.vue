<template>
  <div class="two-factor-detail-page">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div>
          <h3>两步认证任务详情</h3>
          <p>任务ID：{{ taskId }}</p>
        </div>
        <div class="toolbar-actions">
          <el-button @click="$router.push('/two-factor-tasks')"><el-icon><Back /></el-icon>返回列表</el-button>
          <el-button @click="fetchData(true)"><el-icon><Refresh /></el-icon>刷新</el-button>
        </div>
      </div>
    </el-card>

    <el-card v-if="task" class="summary-card">
      <div class="summary-head">
        <el-tag :type="taskStatusType(task.status)">{{ taskStatusLabel(task.status) }}</el-tag>
        <span>平台：{{ task.provider || '-' }}</span>
        <span>容器：{{ (task.containerNumbers || []).join('、') || '-' }}</span>
        <span>等待超时：{{ task.timeoutMinutes || 3 }} 分钟</span>
        <span>创建时间：{{ formatTime(task.createdAt) }}</span>
        <span>完成时间：{{ formatTime(task.completedAt) }}</span>
      </div>
      <div class="summary-progress">
        <el-progress :percentage="taskProgress" :status="task.status === 'completed' ? 'success' : undefined" :stroke-width="10" />
        <span>{{ taskFinished }}/{{ task.total || 0 }}</span>
      </div>
      <div class="summary-stats">
        <div class="summary-stat queued"><strong>{{ task.queued || 0 }}</strong><span>排队中</span></div>
        <div class="summary-stat progress"><strong>{{ task.inProgress || 0 }}</strong><span>进行中</span></div>
        <div class="summary-stat completed"><strong>{{ task.completed || 0 }}</strong><span>已完成</span></div>
        <div class="summary-stat failed"><strong>{{ task.failed || 0 }}</strong><span>失败</span></div>
      </div>
      <el-alert v-if="task.errorMessage" :title="task.errorMessage" type="error" :closable="false" show-icon />
    </el-card>

    <el-card>
      <template #header>
        <div class="table-title"><span>设备明细</span><span>共 {{ total }} 条</span></div>
      </template>
      <el-table :data="details" v-loading="loading" empty-text="暂无明细" @sort-change="handleSortChange">
        <el-table-column prop="deviceSerial" label="设备序列号" min-width="155" sortable="custom" />
        <el-table-column prop="containerNumber" label="容器" min-width="100" sortable="custom" />
        <el-table-column prop="wsNumber" label="WS号码" min-width="150" sortable="custom"><template #default="{ row }">{{ row.wsNumber || '-' }}</template></el-table-column>
        <el-table-column prop="wsStatus" label="WS状态" min-width="95" sortable="custom"><template #default="{ row }">{{ wsStatusLabel(row.wsStatus) }}</template></el-table-column>
        <el-table-column prop="deviceStatus" label="设备状态" min-width="95" sortable="custom"><template #default="{ row }">{{ deviceStatusLabel(row.deviceStatus) }}</template></el-table-column>
        <el-table-column prop="currentStep" label="当前步骤" min-width="125" sortable="custom" />
        <el-table-column prop="status" label="状态" min-width="95" sortable="custom"><template #default="{ row }"><el-tag :type="detailStatusType(row.status)">{{ detailStatusLabel(row.status) }}</el-tag></template></el-table-column>
        <el-table-column prop="password" label="下发密码" min-width="130" sortable="custom"><template #default="{ row }"><span class="password-text">{{ row.password || '-' }}</span></template></el-table-column>
        <el-table-column prop="deadlineAt" label="倒计时" min-width="95" sortable="custom"><template #default="{ row }"><span :class="{ expired: countdownSeconds(row) === 0 && row.status === 'in_progress' }">{{ countdownText(row) }}</span></template></el-table-column>
        <el-table-column prop="errorMessage" label="错误描述" min-width="220" show-overflow-tooltip sortable="custom"><template #default="{ row }"><span v-if="row.errorMessage" class="task-error">{{ row.errorMessage }}</span><span v-else>-</span></template></el-table-column>
        <el-table-column label="操作" width="170" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :disabled="!canOpenScreen(row)"
                       :title="canOpenScreen(row) ? '查看手机画面' : '设备开机后才能查看手机画面'"
                       @click="openScreen(row)">查看画面</el-button>
            <el-button v-if="row.status === 'failed'" link type="warning" :loading="retryingId === row.id" @click="retryDetail(row)">重试</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[20, 50, 100, 200]" :total="total"
                       layout="total, sizes, prev, pager, next, jumper" @size-change="fetchData(true)" @current-change="fetchData(true)" />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import api from '@/api'
import { useListSort } from '@/composables/useListSort'
import { getErrorMessage } from '@/utils/errors'
import { moveScreenWindowToOtherDisplay, requestScreenDetails } from '@/utils/screenWindow'

const route = useRoute()
const router = useRouter()
const taskId = computed(() => String(route.params.id || ''))
const task = ref(null)
const details = ref([])
const loading = ref(false)
const page = ref(1)
const pageSize = ref(100)
const total = ref(0)
const now = ref(Date.now())
const retryingId = ref('')
let refreshTimer
let nowTimer

const normalizeStatus = value => String(value || '').trim().toLowerCase()
const wsStatusLabel = status => ({ unregistered: '未注册', registering: '注册中', birthday_select: '选择生日', parental_link: '家长关联', normal: '正常', registered: '正常', logout: '登出', logged_out: '登出', banned: '封禁', pending_review: '待审核', in_review: '审核中', muted: '禁言', appealing: '申诉中', abnormal: '异常' }[status] || status || '-')
const deviceStatusLabel = status => ({ online: '在线', offline: '离线', starting: '开机中', stopping: '关机中' }[normalizeStatus(status)] || status || '-')
const taskStatusLabel = status => ({ running: '进行中', stopped: '已暂停', completed: '已完成' }[status] || status || '未知')
const taskStatusType = status => status === 'running' ? 'success' : status === 'completed' ? 'info' : 'warning'
const detailStatusLabel = status => ({ queued: '排队中', in_progress: '进行中', completed: '成功', failed: '失败' }[status] || status || '未知')
const detailStatusType = status => status === 'completed' ? 'success' : status === 'failed' ? 'danger' : status === 'in_progress' ? 'warning' : 'info'
const formatTime = value => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '-'
const taskFinished = computed(() => Number(task.value?.completed || 0) + Number(task.value?.failed || 0))
const taskProgress = computed(() => {
  const totalCount = Number(task.value?.total || 0)
  return totalCount > 0 ? Math.min(100, Math.round(taskFinished.value / totalCount * 100)) : 0
})

const fetchData = async (showLoading = false) => {
  if (!taskId.value) return
  if (showLoading) loading.value = true
  try {
    const res = await api.get(`/two-factor/tasks/${taskId.value}/details`, {
      params: { page: page.value, page_size: pageSize.value, ...sortParams() }
    })
    task.value = res.data?.task || task.value
    details.value = res.data?.data || []
    total.value = res.data?.total || 0
  } catch (error) {
    if (showLoading) ElMessage.error(getErrorMessage(error, '获取两步认证任务详情失败'))
  } finally {
    if (showLoading) loading.value = false
  }
}

const { handleSortChange, sortParams } = useListSort(fetchData)

const retryDetail = async row => {
  if (retryingId.value) return
  retryingId.value = row.id
  try {
    await api.post(`/two-factor/tasks/${taskId.value}/details/${row.id}/retry`)
    ElMessage.success('已重新加入队列')
    await fetchData(true)
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '重试两步认证设备失败'))
  } finally {
    retryingId.value = ''
  }
}

const countdownSeconds = row => {
  if (row.status !== 'in_progress' || !row.deadlineAt) return null
  return Math.max(0, Math.ceil((new Date(row.deadlineAt).getTime() - now.value) / 1000))
}
const countdownText = row => {
  const seconds = countdownSeconds(row)
  if (seconds == null) return '-'
  if (seconds <= 0) return '已超时'
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(seconds % 60).padStart(2, '0')}`
}

const screenWindows = new Map()
const canOpenScreen = row => {
  const deviceID = String(row?.deviceId || '')
  return Boolean(deviceID && deviceID !== '000000000000000000000000' && normalizeStatus(row?.deviceStatus) === 'online')
}
const openScreen = row => {
  if (!canOpenScreen(row)) return
  const deviceID = String(row.deviceId)
  const existing = screenWindows.get(deviceID)
  if (existing && !existing.closed) {
    existing.focus()
    return
  }
  screenWindows.delete(deviceID)
  const href = router.resolve({ name: 'DeviceScreen', params: { id: deviceID }, query: { serial: row.deviceSerial || '' } }).href
  const features = 'popup=yes,width=600,height=900,resizable=yes,scrollbars=yes,location=no,toolbar=no,menubar=no,status=no'
  const screenDetails = requestScreenDetails()
  const opened = window.open(href, `geekws-screen-${deviceID}`, features)
  if (!opened) {
    ElMessage.warning('浏览器阻止了画面窗口，请允许本站弹出窗口后重试')
    return
  }
  screenWindows.set(deviceID, opened)
  opened.focus()
  moveScreenWindowToOtherDisplay(opened, screenDetails)
}

onMounted(async () => {
  await fetchData(true)
  refreshTimer = window.setInterval(() => fetchData(), 2000)
  nowTimer = window.setInterval(() => { now.value = Date.now() }, 1000)
})

onBeforeUnmount(() => {
  if (refreshTimer) window.clearInterval(refreshTimer)
  if (nowTimer) window.clearInterval(nowTimer)
})
</script>

<style scoped>
.two-factor-detail-page { min-height: 100%; }
.page-card { margin-bottom: 16px; }
.page-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.toolbar-actions { display: flex; gap: 10px; flex-shrink: 0; }
.page-toolbar h3 { margin: 0 0 6px; font-size: 18px; }
.page-toolbar p { margin: 0; color: var(--muted, #9aa2af); font-size: 13px; }
.summary-card { margin-bottom: 16px; }
.summary-head { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 18px; color: var(--el-text-color-secondary); font-size: 13px; }
.summary-progress { display: flex; align-items: center; gap: 12px; margin-top: 16px; }
.summary-progress :deep(.el-progress) { flex: 1; }
.summary-progress > span { min-width: 54px; color: var(--el-text-color-secondary); font-size: 12px; text-align: right; }
.summary-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: 16px; }
.summary-stat { display: flex; align-items: baseline; gap: 7px; padding: 10px 12px; border-radius: 8px; background: #f8f9fb; }
.summary-stat strong { font-size: 20px; }
.summary-stat span { color: var(--el-text-color-secondary); font-size: 12px; }
.summary-stat.queued strong { color: #409eff; }
.summary-stat.progress strong { color: #e6a23c; }
.summary-stat.completed strong { color: #67c23a; }
.summary-stat.failed strong { color: #f56c6c; }
.summary-card :deep(.el-alert) { margin-top: 14px; }
.table-title { display: flex; justify-content: space-between; align-items: center; }
.table-title span:last-child { color: var(--el-text-color-secondary); font-size: 13px; }
.pager { display: flex; justify-content: flex-end; margin-top: 16px; }
.password-text { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: .5px; }
.task-error { color: var(--el-color-danger, #f56c6c); }
.expired { color: var(--el-color-danger, #f56c6c); font-weight: 600; }
@media (max-width: 700px) {
  .page-toolbar { align-items: flex-start; flex-direction: column; }
  .summary-stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
