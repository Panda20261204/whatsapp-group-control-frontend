<template>
  <div class="two-factor-page">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div>
          <h3>两步认证-真机</h3>
          <p>选择第三方平台、容器和 WS 状态为正常或禁言且未设置两步认证密码的云手机，开机并等待适配器在线后下发 8 位两步认证密码。</p>
        </div>
        <div class="toolbar-actions">
          <el-button type="primary" @click="openCreateTask"><el-icon><Plus /></el-icon>新建任务</el-button>
          <el-button @click="fetchTasks(true)"><el-icon><Refresh /></el-icon>刷新</el-button>
        </div>
      </div>
    </el-card>

    <el-card>
      <el-table :data="tasks" v-loading="loading">
        <el-table-column prop="id" label="任务ID" min-width="225" show-overflow-tooltip />
        <el-table-column prop="provider" label="第三方平台" width="120"><template #default="{ row }">{{ row.provider || '-' }}</template></el-table-column>
        <el-table-column label="容器" min-width="150" show-overflow-tooltip><template #default="{ row }">{{ (row.containerNumbers || []).join('、') || '-' }}</template></el-table-column>
        <el-table-column prop="total" label="设备数" width="85" />
        <el-table-column label="排队中" width="85"><template #default="{ row }"><span class="status-count count-queued">{{ row.queued || 0 }}</span></template></el-table-column>
        <el-table-column label="进行中" width="85"><template #default="{ row }"><span class="status-count count-progress">{{ row.inProgress || 0 }}</span></template></el-table-column>
        <el-table-column label="已完成" width="85"><template #default="{ row }"><span class="status-count count-completed">{{ row.completed || 0 }}</span></template></el-table-column>
        <el-table-column label="失败" width="75"><template #default="{ row }"><span class="status-count count-failed">{{ row.failed || 0 }}</span></template></el-table-column>
        <el-table-column label="进度" width="190">
          <template #default="{ row }">
            <div class="progress-cell">
              <el-progress :percentage="taskProgress(row)" :status="row.status === 'completed' ? 'success' : undefined" :stroke-width="8" />
              <span>{{ taskFinished(row) }}/{{ row.total || 0 }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column label="等待超时" width="100"><template #default="{ row }">{{ row.timeoutMinutes || 3 }} 分钟</template></el-table-column>
        <el-table-column label="创建时间" width="170"><template #default="{ row }">{{ formatTime(row.createdAt) }}</template></el-table-column>
        <el-table-column label="状态" width="100"><template #default="{ row }"><el-tag :type="taskStatusType(row.status)">{{ taskStatusLabel(row.status) }}</el-tag></template></el-table-column>
        <el-table-column label="操作" width="220" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">查看详情</el-button>
            <el-button v-if="row.status !== 'running' && row.status !== 'completed'" link type="success" @click="setTaskStatus(row, 'running')">启动</el-button>
            <el-button v-if="row.status === 'running'" link type="warning" @click="setTaskStatus(row, 'stopped')">暂停</el-button>
            <el-button v-if="canDeleteTask(row)" link type="danger" @click="deleteTask(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="total"
                       layout="total, sizes, prev, pager, next, jumper" @size-change="fetchTasks()" @current-change="fetchTasks()" />
      </div>
    </el-card>

    <el-dialog v-model="createVisible" title="新建两步认证任务" width="min(660px, calc(100vw - 24px))" :close-on-click-modal="false">
      <el-form class="two-factor-form" label-width="110px">
        <el-form-item label="第三方平台" required>
          <el-select v-model="createForm.provider" :disabled="createLoading" placeholder="请选择第三方平台" @change="handleProviderChange">
            <el-option v-for="item in providers" :key="item" :label="item" :value="item" />
          </el-select>
        </el-form-item>
        <el-form-item label="容器" required>
          <el-select v-model="createForm.containerNumbers" multiple collapse-tags collapse-tags-tooltip clearable
                     :disabled="createLoading || !createForm.provider" placeholder="请选择容器" @change="handleContainersChange">
            <el-option v-for="item in providerContainers" :key="item.containerNumber"
                       :label="containerOptionLabel(item)" :value="item.containerNumber" />
          </el-select>
          <div class="form-tip">仅显示所选第三方平台的容器；占用中的容器需等待释放后才能启动任务。</div>
          <el-alert v-if="occupiedSelectedContainers.length" class="container-occupancy-alert" type="warning" :closable="false" show-icon
                    :title="`以下容器当前被占用：${occupiedContainersText(occupiedSelectedContainers)}。`" />
        </el-form-item>
        <el-form-item label="设备">
          <el-select v-model="createForm.deviceIds" class="device-select" multiple clearable filterable
                     :loading="devicesLoading" :disabled="createLoading || !createForm.containerNumbers.length || !eligibleDevices.length"
                     placeholder="不选默认全部可用设备">
            <el-option v-for="item in eligibleDevices" :key="item.id" :value="item.id"
                       :label="`${item.containerNumber} / ${item.serialNumber}（${item.wsNumber}）`" />
          </el-select>
          <div class="form-tip">仅显示已绑定 WS 号码、WS 状态为正常或禁言且未设置两步认证密码的设备；不选默认全部。</div>
        </el-form-item>
        <el-form-item label="处理数量">
          <div class="count-summary">
            <strong>{{ targetCount }}</strong> 台
            <span v-if="createForm.containerNumbers.length && !createForm.deviceIds.length">未选择设备，默认处理全部 {{ eligibleDevices.length }} 台</span>
            <span v-else-if="createForm.deviceIds.length">已选择 {{ createForm.deviceIds.length }} 台</span>
            <span v-else>请先选择容器</span>
          </div>
        </el-form-item>
        <el-form-item label="等待结果超时" required>
          <el-input-number v-model="createForm.timeoutMinutes" :min="1" :precision="0" :disabled="createLoading" controls-position="right" />
          <span class="field-unit">分钟</span>
          <div class="form-tip">每台设备等待两步认证结果的最长时间，默认 3 分钟。</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="createSubmitting" :disabled="createSubmitting || createLoading || !targetCount" @click="createTask">创建任务</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="两步认证任务详情" width="min(1180px, calc(100vw - 24px))" @closed="stopDetailPolling">
      <div v-if="detailTask" class="detail-summary">
        <el-tag :type="taskStatusType(detailTask.status)">{{ taskStatusLabel(detailTask.status) }}</el-tag>
        <span>平台：{{ detailTask.provider || '-' }}</span>
        <span>容器：{{ (detailTask.containerNumbers || []).join('、') || '-' }}</span>
        <span>设备：{{ detailTask.total || 0 }} 台</span>
        <span>等待超时：{{ detailTask.timeoutMinutes || 3 }} 分钟</span>
      </div>
      <el-table :data="details" v-loading="detailLoading" empty-text="暂无明细">
        <el-table-column prop="deviceSerial" label="设备序列号" min-width="155" />
        <el-table-column prop="containerNumber" label="容器" width="100" />
        <el-table-column prop="wsNumber" label="WS号码" min-width="150"><template #default="{ row }">{{ row.wsNumber || '-' }}</template></el-table-column>
        <el-table-column label="设备状态" width="95"><template #default="{ row }">{{ deviceStatusLabel(row.deviceStatus) }}</template></el-table-column>
        <el-table-column prop="currentStep" label="当前步骤" width="125" />
        <el-table-column label="状态" width="95"><template #default="{ row }"><el-tag :type="detailStatusType(row.status)">{{ detailStatusLabel(row.status) }}</el-tag></template></el-table-column>
        <el-table-column prop="password" label="下发密码" width="130"><template #default="{ row }"><span class="password-text">{{ row.password || '-' }}</span></template></el-table-column>
        <el-table-column label="倒计时" width="95"><template #default="{ row }"><span :class="{ expired: countdownSeconds(row) === 0 && row.status === 'in_progress' }">{{ countdownText(row) }}</span></template></el-table-column>
        <el-table-column label="错误描述" min-width="220" show-overflow-tooltip><template #default="{ row }"><span v-if="row.errorMessage" class="task-error">{{ row.errorMessage }}</span><span v-else>-</span></template></el-table-column>
        <el-table-column label="操作" width="100" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :disabled="!canOpenScreen(row)"
                       :title="canOpenScreen(row) ? '查看手机画面' : '设备开机后才能查看手机画面'"
                       @click="openScreen(row)">查看画面</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="detailPage" v-model:page-size="detailPageSize" :page-sizes="[20, 50, 100, 200]" :total="detailTotal"
                       layout="total, sizes, prev, pager, next, jumper" @size-change="fetchDetails()" @current-change="fetchDetails()" />
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useRouter } from 'vue-router'
import api from '@/api'
import { containerOccupancyLabel, occupiedContainersText } from '@/utils/containerOccupancy'
import { getErrorMessage } from '@/utils/errors'
import { moveScreenWindowToOtherDisplay, requestScreenDetails } from '@/utils/screenWindow'

const router = useRouter()

const tasks = ref([])
const loading = ref(false)
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)
const now = ref(Date.now())
let refreshTimer
let nowTimer
let detailTimer

const containers = ref([])
const providers = computed(() => [...new Set(containers.value.map(item => String(item.provider || '').trim()).filter(Boolean))].sort())
const createVisible = ref(false)
const createLoading = ref(false)
const createSubmitting = ref(false)
const createForm = ref({ provider: '', containerNumbers: [], deviceIds: [], timeoutMinutes: 3 })
const providerContainers = computed(() => containers.value
  .filter(item => String(item.provider || '').trim() === createForm.value.provider)
  .sort((a, b) => a.containerNumber.localeCompare(b.containerNumber, undefined, { numeric: true })))
const occupiedSelectedContainers = computed(() => providerContainers.value
  .filter(item => createForm.value.containerNumbers.includes(item.containerNumber) && item.occupant))
const eligibleDevices = ref([])
const devicesLoading = ref(false)
const targetCount = computed(() => createForm.value.deviceIds.length || eligibleDevices.value.length)

const details = ref([])
const detailVisible = ref(false)
const detailLoading = ref(false)
const detailTask = ref(null)
const detailPage = ref(1)
const detailPageSize = ref(100)
const detailTotal = ref(0)

const normalizeStatus = value => String(value || '').trim().toLowerCase()
const deviceStatusLabel = status => ({ online: '在线', offline: '离线', starting: '开机中', stopping: '关机中' }[normalizeStatus(status)] || status || '-')
const isEligibleDevice = device => Boolean(String(device.wsNumber || '').trim()) &&
  ['normal', 'muted'].includes(normalizeStatus(device.wsStatus)) &&
  !String(device.twoFactorPassword || '').trim()

const containerOptionLabel = item => `${item.containerNumber}（${containerOccupancyLabel(item)}，在线 ${item.onlineCount || 0}/${item.onlineLimit || 0}）`

const loadContainers = async () => {
  const res = await api.get('/containers/list')
  containers.value = res.data || []
}

const loadEligibleDevices = async () => {
  eligibleDevices.value = []
  createForm.value.deviceIds = []
  if (!createForm.value.containerNumbers.length) return
  devicesLoading.value = true
  try {
    const pageSize = 1000
    const loaded = []
    for (const containerNumber of createForm.value.containerNumbers) {
      for (let page = 1; ; page++) {
        const res = await api.get('/devices/list', { params: { containerNumber, page, page_size: pageSize } })
        const devices = res.data?.data || []
        loaded.push(...devices.filter(isEligibleDevice))
        if (devices.length < pageSize || page * pageSize >= res.data?.total) break
      }
    }
    eligibleDevices.value = loaded.sort((a, b) => {
      const left = `${a.containerNumber}/${a.serialNumber}`
      const right = `${b.containerNumber}/${b.serialNumber}`
      return left.localeCompare(right, undefined, { numeric: true })
    })
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '加载设备失败'))
  } finally {
    devicesLoading.value = false
  }
}

const openCreateTask = async () => {
  createLoading.value = true
  createVisible.value = true
  createForm.value = { provider: '', containerNumbers: [], deviceIds: [], timeoutMinutes: 3 }
  eligibleDevices.value = []
  try {
    await loadContainers()
    if (providers.value.length) createForm.value.provider = providers.value[0]
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '加载容器失败'))
  } finally {
    createLoading.value = false
  }
}

const handleProviderChange = () => {
  createForm.value.containerNumbers = []
  createForm.value.deviceIds = []
  eligibleDevices.value = []
}

const handleContainersChange = async () => {
  await loadEligibleDevices()
}

const createTask = async () => {
  if (createSubmitting.value) return
  if (!createForm.value.provider) { ElMessage.warning('请选择第三方平台'); return }
  if (!createForm.value.containerNumbers.length) { ElMessage.warning('请选择容器'); return }
  if (!targetCount.value) { ElMessage.warning('所选容器中没有可用设备'); return }
  if (!Number.isInteger(createForm.value.timeoutMinutes) || createForm.value.timeoutMinutes < 1) {
    ElMessage.warning('等待结果超时时间必须为正整数分钟')
    return
  }
  createSubmitting.value = true
  try {
    const res = await api.post('/two-factor/tasks', {
      provider: createForm.value.provider,
      containerNumbers: createForm.value.containerNumbers,
      deviceIds: createForm.value.deviceIds,
      timeoutMinutes: createForm.value.timeoutMinutes
    })
    ElMessage.success(`两步认证任务已创建，共 ${res.data?.total || targetCount.value} 台设备`)
    createVisible.value = false
    await fetchTasks(true)
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '创建两步认证任务失败'))
  } finally {
    createSubmitting.value = false
  }
}

const fetchTasks = async (showLoading = false) => {
  if (showLoading) loading.value = true
  try {
    const res = await api.get('/two-factor/tasks', { params: { page: page.value, page_size: pageSize.value } })
    tasks.value = res.data?.data || []
    total.value = res.data?.total || 0
  } catch (error) {
    if (showLoading) ElMessage.error(getErrorMessage(error, '获取两步认证任务失败'))
  } finally {
    if (showLoading) loading.value = false
  }
}

const setTaskStatus = async (row, status) => {
  try {
    await api.put(`/two-factor/tasks/${row.id}/status`, null, { params: { status } })
    ElMessage.success(status === 'running' ? '任务已启动' : '任务已暂停')
    await fetchTasks()
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '更新任务状态失败'))
  }
}

const canDeleteTask = row => row.status === 'completed' || (row.status === 'stopped' && !Number(row.inProgress || 0))
const deleteTask = async row => {
  try {
    await ElMessageBox.confirm('删除后任务及其设备明细不可恢复，是否继续？', '确认删除两步认证任务', {
      type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'
    })
    await api.delete(`/two-factor/tasks/${row.id}`)
    ElMessage.success('两步认证任务已删除')
    await fetchTasks(true)
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(getErrorMessage(error, '删除两步认证任务失败'))
  }
}

const fetchDetails = async (showLoading = false) => {
  if (!detailTask.value?.id) return
  if (showLoading) detailLoading.value = true
  try {
    const res = await api.get(`/two-factor/tasks/${detailTask.value.id}/details`, {
      params: { page: detailPage.value, page_size: detailPageSize.value }
    })
    detailTask.value = res.data?.task || detailTask.value
    details.value = res.data?.data || []
    detailTotal.value = res.data?.total || 0
  } catch (error) {
    if (showLoading) ElMessage.error(getErrorMessage(error, '获取两步认证明细失败'))
  } finally {
    if (showLoading) detailLoading.value = false
  }
}

const openDetail = async row => {
  detailTask.value = row
  detailPage.value = 1
  detailVisible.value = true
  await fetchDetails(true)
  stopDetailPolling()
  detailTimer = window.setInterval(() => {
    if (detailVisible.value) fetchDetails()
  }, 2000)
}

const stopDetailPolling = () => {
  if (detailTimer) { window.clearInterval(detailTimer); detailTimer = null }
}

const taskFinished = row => Number(row.completed || 0) + Number(row.failed || 0)
const taskProgress = row => {
  const totalCount = Number(row.total || 0)
  return totalCount > 0 ? Math.min(100, Math.round(taskFinished(row) / totalCount * 100)) : 0
}
const taskStatusLabel = status => ({ running: '进行中', stopped: '已暂停', completed: '已完成' }[status] || status || '未知')
const taskStatusType = status => status === 'running' ? 'success' : status === 'completed' ? 'info' : 'warning'
const detailStatusLabel = status => ({ queued: '排队中', in_progress: '进行中', completed: '成功', failed: '失败' }[status] || status || '未知')
const detailStatusType = status => status === 'completed' ? 'success' : status === 'failed' ? 'danger' : status === 'in_progress' ? 'warning' : 'info'
const formatTime = value => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '-'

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
  await fetchTasks(true)
  refreshTimer = window.setInterval(() => fetchTasks(), 5000)
  nowTimer = window.setInterval(() => { now.value = Date.now() }, 1000)
})

onBeforeUnmount(() => {
  if (refreshTimer) window.clearInterval(refreshTimer)
  if (nowTimer) window.clearInterval(nowTimer)
  stopDetailPolling()
})
</script>

<style scoped>
.two-factor-page { min-height: 100%; }
.page-card { margin-bottom: 16px; }
.page-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.toolbar-actions { display: flex; gap: 10px; flex-shrink: 0; }
.page-toolbar h3 { margin: 0 0 6px; font-size: 18px; }
.page-toolbar p { margin: 0; color: var(--muted, #9aa2af); font-size: 13px; }
.progress-cell { display: flex; align-items: center; gap: 8px; }
.progress-cell :deep(.el-progress) { flex: 1; }
.progress-cell > span { min-width: 38px; color: var(--muted, #8b95a5); font-size: 12px; }
.pager { margin-top: 16px; display: flex; justify-content: flex-end; }
.form-tip { flex-basis: 100%; margin-top: 4px; color: var(--muted, #8b95a5); font-size: 13px; line-height: 1.5; }
.field-unit { margin-left: 8px; color: var(--el-text-color-secondary); }
.two-factor-form :deep(.el-form-item) { margin-bottom: 16px; }
.two-factor-form :deep(.el-form-item__label) { white-space: nowrap; }
.two-factor-form :deep(.el-select) { width: 100%; }
.device-select :deep(.el-select__selection) { min-width: 0; max-height: 120px; overflow-y: auto; align-content: flex-start; }
.device-select :deep(.el-select__selected-item) { max-width: 100%; }
.count-summary { display: flex; align-items: baseline; gap: 8px; color: var(--el-text-color-secondary); font-size: 13px; }
.count-summary strong { color: var(--el-text-color-primary); font-size: 20px; }
.container-occupancy-alert { margin-top: 8px; }
.detail-summary { display: flex; align-items: center; flex-wrap: wrap; gap: 10px 18px; margin-bottom: 14px; color: var(--el-text-color-secondary); font-size: 13px; }
.password-text { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; letter-spacing: .5px; }
.task-error { color: var(--el-color-danger, #f56c6c); }
.expired { color: var(--el-color-danger, #f56c6c); font-weight: 600; }
.status-count { display: inline-flex; align-items: center; justify-content: center; min-width: 32px; padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 600; line-height: 20px; }
.count-queued { color: #409eff; background: #ecf5ff; }
.count-progress { color: #e6a23c; background: #fdf6ec; }
.count-completed { color: #67c23a; background: #f0f9eb; }
.count-failed { color: #f56c6c; background: #fef0f0; }
.count-stopped { color: #909399; background: #f4f4f5; }
@media (max-width: 650px) {
  .page-toolbar { align-items: flex-start; flex-direction: column; }
  .two-factor-form :deep(.el-form-item) { display: block; }
  .two-factor-form :deep(.el-form-item__label) { display: block; width: auto !important; text-align: left; }
}
</style>
