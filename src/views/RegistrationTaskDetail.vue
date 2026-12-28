<template>
  <div class="task-detail-page">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div><el-button link @click="backToTaskList">返回真机注册任务</el-button><h3>真机注册任务详情</h3><p>查看任务整体进度及每台云手机的注册步骤</p></div>
        <el-button @click="fetchData(true)"><el-icon><Refresh /></el-icon>刷新</el-button>
      </div>
    </el-card>
    <el-card class="summary-card" v-if="task">
      <div class="summary-grid"><div><label>任务编号</label><span>{{ task.id }}</span></div><div><label>注册类型</label><span>{{ taskKindLabel(task.taskType) }}</span></div><div><label>注册平台</label><span>{{ platformTypeLabel(task.platform) }}</span></div><div v-if="task.platformConfigName"><label>配置名称</label><span>{{ task.platformConfigName }}</span></div><div v-if="task.operator"><label>服务商</label><span>{{ task.operator === 'any' ? '任意服务商' : task.operator }}</span></div><div><label>完成后关机</label><span>{{ task.shutdownAfterCompletion ? '是' : '否' }}</span></div><div><label>容器编号</label><span>{{ task.containerNumbers?.length ? task.containerNumbers.join('、') : task.containerNumber || '自动分配' }}</span></div><div v-if="task.autoCreateCount"><label>自动创建</label><span>{{ task.autoCreateContainer || '-' }} / {{ task.autoCreateCount }} 台</span></div><div><label>任务状态</label><el-tag :type="taskType(task.status)">{{ taskLabel(task.status) }}</el-tag></div><div><label>完成进度</label><span>{{ finished }}/{{ task.total || 0 }}</span></div></div>
    </el-card>
    <el-card class="filter-card">
      <el-form :inline="true" class="filters" @submit.prevent="search">
        <el-form-item label="设备序列号"><el-input v-model="filters.deviceSerial" class="filter-device" clearable placeholder="搜索设备序列号" /></el-form-item>
        <el-form-item label="注册号码"><el-input v-model="filters.number" class="filter-number" clearable placeholder="搜索注册号码" /></el-form-item>
        <el-form-item label="验证码"><el-input v-model="filters.otp" class="filter-otp" clearable placeholder="搜索验证码" /></el-form-item>
        <el-form-item label="状态">
          <el-select v-model="filters.status" class="filter-status" clearable placeholder="全部状态">
            <el-option label="排队中" value="queued" /><el-option label="进行中" value="in_progress" /><el-option label="已完成" value="completed" /><el-option label="失败" value="failed" />
          </el-select>
        </el-form-item>
        <el-form-item><el-button type="primary" @click="search">查询</el-button><el-button @click="reset">重置</el-button></el-form-item>
      </el-form>
    </el-card>
    <el-card>
      <div class="section-title"><strong>设备注册明细</strong><span>共 {{ total }} 组</span></div>
      <el-table :data="deviceGroups" row-key="key" :expand-row-keys="expandedKeys"
                v-loading="loading" stripe @expand-change="updateExpandedGroups" @sort-change="handleSortChange">
        <el-table-column type="expand" width="48">
          <template #default="{ row }">
            <div class="attempt-history">
              <div class="attempt-toolbar">共 {{ attemptTotal(row) }} 条尝试<span v-if="attemptTotal(row) > attemptPageSize">，每次加载 {{ attemptPageSize }} 条</span></div>
              <el-table :data="attemptsFor(row)" row-key="id" size="small" v-loading="attemptLoading[row.key] || false" @sort-change="payload => handleAttemptSort(row, payload)">
                <el-table-column type="index" label="尝试" width="66" :index="index => (attemptPage(row) - 1) * attemptPageSize + index + 1" />
                <el-table-column prop="number" label="注册号码" min-width="145" show-overflow-tooltip sortable="custom" />
                <el-table-column prop="otp" label="验证码" min-width="100" sortable="custom"><template #default="{ row: attempt }">{{ attempt.otp || '-' }}</template></el-table-column>
                <el-table-column prop="currentStep" label="步骤" min-width="135" sortable="custom" />
                <el-table-column prop="status" label="结果" min-width="92" sortable="custom">
                  <template #default="{ row: attempt }"><el-tag :type="detailType(attempt.status)" size="small">{{ detailLabel(attempt.status) }}</el-tag></template>
                </el-table-column>
                <el-table-column prop="refundStatus" label="退款状态" min-width="108" sortable="custom">
                  <template #default="{ row: attempt }">{{ refundStatusLabel(attempt.refundStatus) }}</template>
                </el-table-column>
                <el-table-column prop="errorMessage" label="错误信息" min-width="220" show-overflow-tooltip sortable="custom" />
                <el-table-column prop="updatedAt" label="最近更新" min-width="158" sortable="custom">
                  <template #default="{ row: attempt }">{{ formatDetailTime(attempt.updatedAt) }}</template>
                </el-table-column>
                <el-table-column label="操作" width="100">
                  <template #default="{ row: attempt }"><el-button link type="primary" @click="openSteps(attempt)">查看步骤</el-button></template>
                </el-table-column>
              </el-table>
              <div class="attempt-pager" v-if="attemptTotal(row) > attemptPageSize">
                <el-pagination small background layout="prev, pager, next" :total="attemptTotal(row)" :page-size="attemptPageSize" :current-page="attemptPage(row)" @current-change="page => loadAttempts(row, page, attemptSorts[row.key] || {})" />
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column type="index" label="序号" width="62" :index="index => (page - 1) * pageSize + index + 1" />
        <el-table-column prop="deviceSerial" label="设备序列号" min-width="170" show-overflow-tooltip sortable="custom">
          <template #default="{ row }">{{ row.latest.deviceSerial || '待分配' }}</template>
        </el-table-column>
        <el-table-column v-if="task?.containerNumbers?.length > 1" prop="latest.containerNumber" label="容器编号" width="96" sortable="custom" />
        <el-table-column prop="latest.taskType" label="注册类型" min-width="105" sortable="custom">
          <template #default="{ row }">{{ taskKindLabel(row.latest.taskType || task?.taskType) }}</template>
        </el-table-column>
        <el-table-column prop="attemptCount" label="尝试数" min-width="80" sortable="custom" />
        <el-table-column prop="failedAttempts" label="失败数" min-width="80" sortable="custom" />
        <el-table-column prop="retryCount" label="换号次数" min-width="88" sortable="custom">
          <template #default="{ row }">{{ (row.latest.numberRetryCount || 0) + (row.latest.otpRetries || 0) }}</template>
        </el-table-column>
        <el-table-column prop="latest.currentStep" label="当前步骤" min-width="136" sortable="custom" />
        <el-table-column prop="latestFailure.errorMessage" label="失败原因" min-width="260" show-overflow-tooltip>
          <template #default="{ row }">
            <span v-if="row.latestFailure?.errorMessage" class="failure-reason">{{ row.latestFailure.errorMessage }}</span>
            <span v-else>—</span>
          </template>
        </el-table-column>
        <el-table-column prop="latest.otp" label="验证码" min-width="100" sortable="custom">
          <template #default="{ row }">{{ row.latest.otp || '-' }}</template>
        </el-table-column>
        <el-table-column prop="latest.deviceStatus" label="设备状态" min-width="95" sortable="custom">
          <template #default="{ row }">{{ deviceStatusLabel(row.latest.deviceStatus) }}</template>
        </el-table-column>
        <el-table-column prop="latest.wsStatus" label="号码状态" min-width="95" sortable="custom">
          <template #default="{ row }">{{ wsStatusLabel(row.latest.wsStatus) }}</template>
        </el-table-column>
        <el-table-column prop="latest.status" label="任务状态" min-width="98" sortable="custom">
          <template #default="{ row }"><el-tag :type="detailType(row.latest.status)">{{ detailLabel(row.latest.status) }}</el-tag></template>
        </el-table-column>
        <el-table-column label="操作" width="126" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" :disabled="!canOpenScreen(row)"
                       :title="canOpenScreen(row) ? '查看手机画面' : '设备开机后才能查看手机画面'"
                       @click="openScreen(row)">查看画面</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager"><el-pagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10,20,50,100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @size-change="fetchData(true)" @current-change="fetchData(true)" /></div>
    </el-card>
    <el-dialog v-model="stepsVisible" title="注册步骤详情" width="1000px" top="6vh">
      <template v-if="selected">
        <div class="device-title"><span>设备：{{ selected.deviceSerial || '待分配' }}　注册类型：{{ taskKindLabel(selected.taskType || task?.taskType) }}</span><el-tag :type="detailType(selected.status)">{{ detailLabel(selected.status) }}</el-tag></div>
        <div class="flow-board">
          <div class="flow-grid">
            <template v-for="(step, index) in steps" :key="step.key">
              <button class="flow-node" :class="[`flow-${flowNodeState(index)}`, { selected: viewedStep === index }]" type="button" @click="selectStep(index)">
                <span class="flow-dot"><el-icon><component :is="step.icon" /></el-icon><em>{{ index + 1 }}</em></span>
                <strong>{{ step.title }}</strong>
                <small>{{ step.description }}</small>
                <small class="step-countdown">{{ stepCountdown(index) }}</small>
              </button>
              <span v-if="index < steps.length - 1" class="flow-connector" :class="{ active: index < activeStep, vertical: index === 2 }" />
            </template>
          </div>
        </div>
        <el-alert v-if="selected.errorMessage" class="detail-error" title="注册失败原因" :description="selected.errorMessage" type="error" :closable="false" show-icon />
        <div class="step-panel"><h4>{{ steps[viewedStep]?.title || '准备云手机' }}</h4><p>{{ steps[viewedStep]?.detail }}</p><div class="field-grid"><div><label>当前步骤</label><span>{{ selected.currentStep || '未开始' }}</span></div><div><label>步骤倒计时</label><span>{{ stepCountdown(viewedStep) }}</span></div><div v-if="selected.numberRetryCount || selected.otpRetries"><label>换号重试</label><span>第 {{ selected.numberRetryCount || selected.otpRetries }} 次</span></div><div><label>注册号码</label><span>{{ selected.number || '未获取' }}</span></div><div><label>验证码</label><span>{{ selected.otp || '未获取' }}</span></div><div><label>设备状态</label><span>{{ deviceStatusLabel(selected.deviceStatus) }}</span></div><div><label>号码状态</label><span>{{ wsStatusLabel(selected.wsStatus) }}</span></div></div></div>
      </template>
    </el-dialog>
  </div>
</template>
<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Cellphone, CircleCheck, Key, Monitor, Refresh, Setting, Upload } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import api from '@/api'
import { useListSort } from '@/composables/useListSort'
import { moveScreenWindowToOtherDisplay, requestScreenDetails } from '@/utils/screenWindow'
const route = useRoute(); const router = useRouter(); const task = ref(null); const deviceGroups = ref([]); const expandedKeys = ref([]); const total = ref(0); const page = ref(1); const pageSize = ref(20); const loading = ref(false); const selected = ref(null); const stepsVisible = ref(false); const viewedStep = ref(0); let timer, countdownTimer
const emptyFilters = () => ({ deviceSerial: '', number: '', otp: '', status: '' })
const filters = reactive(emptyFilters())
const appliedFilters = reactive(emptyFilters())
const countdownNow = ref(Date.now())
const serverClockOffset = ref(0)
const attemptItems = reactive({})
const attemptTotals = reactive({})
const attemptPages = reactive({})
const attemptSorts = reactive({})
const attemptLoading = reactive({})
const attemptRequestTokens = {}
const attemptPageSize = 20
const steps = [{ key: 'prepare', title: '准备云手机', description: '确认设备和在线容量', icon: Monitor, detail: '确认设备符合条件；需要开机且容量已满时才释放一个在线名额。' }, { key: 'number', title: '请求平台号码', description: '请求注册号码', icon: Cellphone, detail: '向任务配置的注册平台请求可用号码，并保存租用信息。' }, { key: 'register', title: '下发注册', description: '云手机开始注册', icon: Upload, detail: '设备确认开机后，下发注册指令并等待云手机进入注册流程。' }, { key: 'otp-request', title: '请求 OTP', description: '请求验证码', icon: Key, detail: '云手机发起 OTP 请求，本平台持续向注册平台查询验证码，固定等待 3 分钟。' }, { key: 'otp-push', title: '推送 OTP', description: '下发验证码', icon: Setting, detail: '获取 OTP 后向云手机下发验证码，并等待注册结果。' }, { key: 'result', title: '注册结果', description: '等待云手机回传', icon: CircleCheck, detail: '只有注册成功才计入目标数量。开启换号重试时，已有租赁的注册失败后会在原设备上调用平台换号接口。' }]
const finished = computed(() => Number(task.value?.completed || 0))
const stepIndexForText = (currentStep, status, errorMessage = '') => { const text = String(`${currentStep || ''} ${errorMessage || ''}`).replace(/\s+/g, ''); if (String(currentStep || '').includes('平台换号')) return 1; if (text.includes('等待云手机请求OTP')) return 2; if (text.includes('查询平台OTP') || text.includes('请求OTP') || text.includes('请求验证码') || text.includes('OTP_TIMEOUT') || text.includes('未获取到OTP')) return 3; if (text.includes('推送OTP') || text.includes('下发验证码')) return 4; if (text.includes('注册失败') || text.includes('等待注册结果') || text.includes('注册完成')) return 5; if (text.includes('等待未注册云手机') || text.includes('等待适配器在线') || text.includes('等待在线容量') || text.includes('检查在线容量') || text.includes('等待关机回传') || text.includes('准备') || text.includes('设备开机') || text.includes('设备准备完成')) return 0; if (text.includes('租号') || text.includes('平台号码') || text.includes('注册号码')) return 1; if (text.includes('等待下发注册') || text.includes('下发注册') || text.includes('云手机开始注册') || text.includes('等待云手机请求OTP') || text.includes('重新登录')) return 2; if (text.includes('结果') || text.includes('注册结果')) return 5; return status === 'failed' ? 5 : 0 }
const activeStep = computed(() => { const d = selected.value; if (!d) return 0; if (d.status === 'completed') return steps.length; return stepIndexForText(d.currentStep, d.status, d.errorMessage) })
const flowNodeState = index => { if (selected.value?.status === 'failed' && index === activeStep.value) return 'error'; if (index < activeStep.value || selected.value?.status === 'completed') return 'done'; if (index === activeStep.value) return 'active'; return 'pending' }
const formatCountdown = seconds => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
const stepCountdown = index => {
  const state = flowNodeState(index)
  if (state === 'done') return '已完成'
  if (state === 'error') return '已失败'
  if (state === 'active' && selected.value?.currentStep === '等待在线容量') return '等待在线名额'
  if (state === 'active' && task.value?.status === 'stopped' && selected.value?.status === 'in_progress') return '已暂停'
  const deadline = Date.parse(selected.value?.stepDeadlineAt)
  if (state === 'active' && Number.isFinite(deadline)) {
    return formatCountdown(Math.max(0, Math.ceil((deadline - countdownNow.value - serverClockOffset.value) / 1000)))
  }
  const configuredTimeout = (selected.value?.stepTimeoutMinutes || task.value?.stepTimeoutMinutes || 3) * 60
  const stepTimeout = steps[index]?.key === 'otp-request' ? 180 : configuredTimeout
  return `待开始 · ${formatCountdown(stepTimeout)}`
}
let requestVersion = 0
const attemptDeviceSerial = row => String(row?.latest?.deviceSerial || '').trim()
const isUnassignedAttemptGroup = row => !attemptDeviceSerial(row)
const attemptsFor = row => {
  if (!row) return []
  if (attemptItems[row.key]) return attemptItems[row.key]
  if (isUnassignedAttemptGroup(row) && row.latest) return [row.latest]
  return []
}
const attemptTotal = row => {
  if (!row) return 0
  if (attemptTotals[row.key] !== undefined) return attemptTotals[row.key]
  return Number(row.attemptCount || 0)
}
const attemptPage = row => attemptPages[row?.key] || 1
const clearAttemptHistory = () => {
  for (const bucket of [attemptItems, attemptTotals, attemptPages, attemptSorts, attemptLoading]) {
    Object.keys(bucket).forEach(key => delete bucket[key])
  }
  Object.keys(attemptRequestTokens).forEach(key => delete attemptRequestTokens[key])
}
const loadAttempts = async (row, requestedPage = 1, sort = {}, quiet = false) => {
  if (!row) return
  const key = row.key
  const serial = attemptDeviceSerial(row)
  if (!serial) {
    attemptItems[key] = row.latest ? [row.latest] : []
    attemptTotals[key] = row.latest ? 1 : 0
    attemptPages[key] = 1
    return
  }
  const token = (attemptRequestTokens[key] || 0) + 1
  attemptRequestTokens[key] = token
  attemptPages[key] = requestedPage
  attemptSorts[key] = sort || {}
  attemptLoading[key] = true
  try {
    const params = {
      ...appliedFilters,
      deviceSerial: serial,
      page: requestedPage,
      page_size: attemptPageSize
    }
    if (sort?.field && sort?.order) {
      params.sort_field = sort.field
      params.sort_order = sort.order
    }
    const res = await api.get(`/registration/tasks/${route.params.id}/details`, { params })
    if (attemptRequestTokens[key] !== token) return
    attemptItems[key] = res.data.data || []
    attemptTotals[key] = res.data.total || 0
  } catch (error) {
    if (!quiet && attemptRequestTokens[key] === token) ElMessage.error(error.message || '获取尝试记录失败')
  } finally {
    if (attemptRequestTokens[key] === token) attemptLoading[key] = false
  }
}
const handleAttemptSort = (row, { prop, order }) => {
  const sort = prop && order ? { field: prop, order: order === 'ascending' ? 'asc' : 'desc' } : {}
  loadAttempts(row, 1, sort)
}
const refreshExpandedAttempts = () => {
  if (!expandedKeys.value.length) return
  const expanded = new Set(expandedKeys.value)
  for (const group of deviceGroups.value) {
    if (!expanded.has(group.key) || isUnassignedAttemptGroup(group) || attemptLoading[group.key]) continue
    loadAttempts(group, attemptPage(group), attemptSorts[group.key] || {}, true)
  }
}
const updateExpandedGroups = (row, expanded) => {
  const pageKeys = new Set(deviceGroups.value.map(group => group.key))
  const wasExpanded = row ? expandedKeys.value.includes(row.key) : false
  const isExpanded = row ? expanded.some(group => group.key === row.key) : false
  expandedKeys.value = [...expandedKeys.value.filter(key => !pageKeys.has(key)), ...expanded.map(group => group.key)]
  if (row && !wasExpanded && isExpanded) {
    loadAttempts(row, attemptPage(row), attemptSorts[row.key] || {})
  }
}
const fetchData = async (showLoading = false) => {
  if (!showLoading && loading.value) return
  const request = ++requestVersion
  if (showLoading) loading.value = true
  try {
    const taskID = route.params.id
    const detailRes = await api.get(`/registration/tasks/${taskID}/details`, {
      params: { ...appliedFilters, page: page.value, page_size: pageSize.value, group_by: 'device_serial', ...sortParams() }
    })
    if (request !== requestVersion) return
    task.value = detailRes.data.task || { id: taskID }
    const serverNow = Date.parse(detailRes.data.serverTime)
    if (Number.isFinite(serverNow)) serverClockOffset.value = serverNow - Date.now()
    deviceGroups.value = detailRes.data.data || []
    total.value = detailRes.data.total || 0
    if (selected.value) {
      const updated = Object.values(attemptItems).flat().find(attempt => attempt.id === selected.value.id)
      if (updated) selected.value = updated
    }
    refreshExpandedAttempts()
  } catch (error) {
    if (showLoading && request === requestVersion) ElMessage.error(error.message || '获取任务详情失败')
  } finally {
    if (request === requestVersion) loading.value = false
  }
}
const { handleSortChange, sortParams } = useListSort(fetchData)
const search = () => {
  Object.assign(appliedFilters, filters)
  page.value = 1
  expandedKeys.value = []
  clearAttemptHistory()
  fetchData(true)
}
const reset = () => {
  Object.assign(filters, emptyFilters())
  Object.assign(appliedFilters, emptyFilters())
  page.value = 1
  expandedKeys.value = []
  clearAttemptHistory()
  fetchData(true)
}
const refundStatusLabel = status => ({ pending: '待平台确认', requested: '已受理', expired: '未确认', skipped: '已跳过' }[status] || '—')
const formatDetailTime = value => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—'
const normalizeRuntimeStatus = status => String(status || '').trim().toLowerCase()
const screenWindows = new Map()
const canOpenScreen = row => {
  const device = row?.latest
  const deviceID = String(device?.deviceId || '')
  return Boolean(deviceID && deviceID !== '000000000000000000000000' && normalizeRuntimeStatus(device?.deviceStatus) === 'online')
}
const openScreen = row => {
  if (!canOpenScreen(row)) return
  const device = row.latest
  const deviceID = String(device.deviceId)
  const existing = screenWindows.get(deviceID)
  if (existing && !existing.closed) {
    existing.focus()
    return
  }
  screenWindows.delete(deviceID)
  const href = router.resolve({ name: 'DeviceScreen', params: { id: deviceID }, query: { serial: device.deviceSerial || '' } }).href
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
// Failed registrations must open on the result node.  Do not leave the
// dialog on the previously selected/default preparation node when the row has
// already reached a terminal failure state.
const openSteps = row => { selected.value = row; viewedStep.value = row?.status === 'failed' ? steps.length - 1 : detailStepIndex(row); stepsVisible.value = true }
const selectStep = index => { viewedStep.value = index }
const detailStepIndex = detail => { if (!detail) return 0; if (detail.status === 'completed') return 5; return stepIndexForText(detail.currentStep, detail.status, detail.errorMessage) }
const platformTypeLabels = { rentws: 'RentWS', smsman: 'SMS-Man', onlinesim: 'Onlinesim', smsbus: 'SMS-Bus', '5sim': '5sim' }; const platformTypeLabel = code => platformTypeLabels[String(code || '').toLowerCase()] || code || '未配置'; const taskLabel = s => ({ running: '进行中', stopped: '已停止', completed: '已完成', failed: '失败' }[s] || s || '未知'); const taskKindLabel = s => ({ account_recovery: '老号找回', mixed: '新号注册及老号找回' }[s] || '新号注册'); const taskType = s => s === 'completed' ? 'success' : s === 'failed' ? 'danger' : s === 'running' ? 'primary' : 'warning'; const detailLabel = s => ({ queued: '排队中', in_progress: '进行中', completed: '已完成', failed: '失败' }[s] || s || '未知'); const detailType = s => s === 'completed' ? 'success' : s === 'failed' ? 'danger' : s === 'in_progress' ? 'primary' : 'info'
const deviceStatusLabel = s => ({ online: '已开机', offline: '已关机', starting: '开机中', stopping: '关机中' }[s] || s || '未分配')
const wsStatusLabel = s => ({ unregistered: '未注册', registering: '注册中', birthday_select: '选择生日', parental_link: '家长关联', normal: '正常', registered: '正常', logout: '登出', logged_out: '登出', banned: '封禁', pending_review: '待审核', in_review: '审核中', muted: '禁言', appealing: '申诉中', abnormal: '异常' }[s] || s || '未同步')
const backToTaskList = () => router.push({ name: 'RegistrationTasks' })
onMounted(async () => { await fetchData(true); timer = window.setInterval(() => fetchData(false), 5000); countdownTimer = window.setInterval(() => { countdownNow.value = Date.now() }, 1000) }); onBeforeUnmount(() => { clearInterval(timer); clearInterval(countdownTimer) })
</script>
<style scoped>.task-detail-page{min-height:100%}.page-card,.summary-card,.filter-card{margin-bottom:16px}.page-toolbar{display:flex;align-items:center;justify-content:space-between}.page-toolbar h3{margin:7px 0 5px;font-size:18px}.page-toolbar p{margin:0;color:var(--muted,#909399);font-size:13px}.summary-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:20px}.summary-grid>div{display:flex;flex-direction:column;gap:7px;min-width:0}.summary-grid label,.field-grid label{color:var(--el-text-color-secondary,#909399);font-size:12px}.summary-grid span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.filters{margin-bottom:4px}.filters .filter-device{width:190px}.filters .filter-number{width:170px}.filters .filter-otp{width:135px}.filters .filter-status{width:135px}.section-title{display:flex;justify-content:space-between;margin-bottom:14px}.section-title span{color:var(--el-text-color-secondary,#909399);font-size:13px}.pager{display:flex;justify-content:flex-end;margin-top:18px}.device-title{display:flex;justify-content:space-between;margin-bottom:24px;color:var(--el-text-color-primary,#303133);font-weight:600}.step-panel{margin-top:26px;padding:18px;border:1px solid var(--el-border-color-lighter,#ebeef5);border-radius:10px;background:var(--el-fill-color-light,#f8f9fb)}.step-panel h4{margin:0 0 8px}.step-panel p{margin:0 0 18px;color:var(--el-text-color-secondary,#909399);font-size:13px}.field-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.field-grid>div{display:flex;flex-direction:column;gap:5px}.field-grid span{word-break:break-all}.field-grid .error{grid-column:1/-1}.error span{color:var(--el-color-danger,#f56c6c)}@media(max-width:900px){.summary-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}@media(max-width:600px){.summary-grid,.field-grid{grid-template-columns:1fr}}</style>
<style scoped>.flow-board{position:relative;margin:8px 0 4px;padding:22px 14px 12px;border:1px solid var(--el-border-color-lighter,#ebeef5);border-radius:16px;background:radial-gradient(circle at 1px 1px,var(--el-border-color,#dcdfe6) 1px,transparent 1px),var(--el-fill-color-light,#f8f9fb);background-size:24px 24px;overflow-x:auto}.flow-grid{display:grid;grid-template-columns:repeat(6,minmax(118px,1fr));align-items:start;min-width:760px}.flow-node{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:7px;border:0;background:transparent;padding:0 5px;color:var(--el-text-color-primary,#303133);cursor:pointer}.flow-node strong{font-size:13px;white-space:nowrap}.flow-node small{color:var(--el-text-color-secondary,#909399);font-size:11px;white-space:nowrap}.flow-dot{display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:#64748b;color:#fff;box-shadow:0 0 0 7px rgba(100,116,139,.12);transition:transform .25s,background .25s,box-shadow .25s}.flow-dot span{font-size:15px;font-weight:700}.flow-node.flow-done .flow-dot{background:#2563eb;box-shadow:0 0 0 7px rgba(37,99,235,.14)}.flow-node.flow-active .flow-dot{background:#16a34a;box-shadow:0 0 0 7px rgba(22,163,74,.18);animation:flow-pulse 1.5s ease-in-out infinite}.flow-node.flow-error .flow-dot{background:#ef4444;box-shadow:0 0 0 7px rgba(239,68,68,.18);animation:flow-pulse 1.5s ease-in-out infinite}.flow-node.selected .flow-dot{transform:scale(1.1)}.flow-node.selected strong{color:var(--el-color-primary,#409eff)}.flow-connector{height:3px;margin:21px -8px 0;background:repeating-linear-gradient(90deg,#94a3b8 0 8px,transparent 8px 15px);opacity:.75}.flow-connector.active{background:repeating-linear-gradient(90deg,#2563eb 0 8px,transparent 8px 15px);background-size:30px 3px;animation:flow-run .8s linear infinite}@keyframes flow-pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.08);opacity:.82}}@keyframes flow-run{to{background-position:30px 0}}</style>
<style scoped>.flow-grid{grid-template-columns:repeat(5,minmax(118px,1fr));grid-template-rows:auto auto;column-gap:0;row-gap:38px;min-width:760px;position:relative}.flow-grid button.flow-node:nth-of-type(1){grid-column:1;grid-row:1}.flow-grid button.flow-node:nth-of-type(2){grid-column:3;grid-row:1}.flow-grid button.flow-node:nth-of-type(3){grid-column:5;grid-row:1}.flow-grid button.flow-node:nth-of-type(4){grid-column:5;grid-row:2}.flow-grid button.flow-node:nth-of-type(5){grid-column:3;grid-row:2}.flow-grid button.flow-node:nth-of-type(6){grid-column:1;grid-row:2}.flow-grid span.flow-connector:nth-of-type(1){grid-column:2;grid-row:1}.flow-grid span.flow-connector:nth-of-type(2){grid-column:4;grid-row:1}.flow-grid span.flow-connector:nth-of-type(3){grid-column:4;grid-row:2;transform:scaleX(-1)}.flow-grid span.flow-connector:nth-of-type(4){grid-column:2;grid-row:2;transform:scaleX(-1)}.flow-grid span.flow-connector.vertical{grid-column:5;grid-row:1 / span 2;width:3px;height:auto;align-self:stretch;justify-self:center;margin:43px 0 43px;background:repeating-linear-gradient(180deg,#94a3b8 0 8px,transparent 8px 15px)}.flow-grid span.flow-connector.vertical.active{background:repeating-linear-gradient(180deg,#2563eb 0 8px,transparent 8px 15px);background-size:3px 30px;animation:flow-run-vertical .8s linear infinite}@keyframes flow-run-vertical{to{background-position:0 30px}}</style>
<style scoped>.flow-dot{position:relative}.flow-dot .el-icon{font-size:21px}.flow-dot em{position:absolute;top:-9px;right:-9px;display:grid;place-items:center;width:18px;height:18px;border:2px solid var(--el-bg-color,#fff);border-radius:50%;background:#475569;color:#fff;font-size:9px;font-weight:700;font-style:normal;line-height:1;box-shadow:0 2px 5px rgba(15,23,42,.18)}.flow-node:hover .flow-dot{transform:translateY(-3px) scale(1.08)}.flow-node:hover strong{color:var(--el-color-primary,#409eff)}.flow-node.flow-done .flow-dot em{background:#1d4ed8}.flow-node.flow-active .flow-dot em{background:#15803d}.flow-node.flow-error .flow-dot em{background:#dc2626}</style>

<style scoped>
.step-countdown { font-variant-numeric: tabular-nums; font-weight: 650; }
.attempt-history { padding: 8px 16px 12px 52px; }
.attempt-toolbar { margin-bottom: 8px; color: var(--el-text-color-secondary, #909399); font-size: 12px; }
.attempt-pager { display: flex; justify-content: flex-end; margin-top: 10px; }
.failure-reason { color: var(--el-color-danger, #f56c6c); }
</style>
