<template>
  <div class="flow-page">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div><h3>注册流程测试</h3><p>按注册协议模拟云手机与本平台之间的完整交互流程</p></div>
        <div class="toolbar-actions"><el-button @click="$router.push('/registration-tasks')">返回注册任务</el-button><el-button @click="resetFlow">重置流程</el-button></div>
      </div>
    </el-card>

    <el-card class="page-card">
      <el-form :model="form" label-width="100px" inline>
        <el-form-item label="任务类型" required><el-select v-model="form.taskType" style="width:180px" @change="handleTaskTypeChange"><el-option label="新号注册" value="new_registration" /><el-option label="老号找回" value="account_recovery" /></el-select></el-form-item>
        <el-form-item label="云手机平台" required><el-select v-model="form.provider" placeholder="先选择云手机平台" style="width:180px" :loading="containersLoading" @change="handleProviderChange"><el-option v-for="item in cloudphoneProviders" :key="item" :label="item" :value="item" /></el-select></el-form-item>
        <el-form-item label="容器编号" required><el-select v-model="form.containerNumber" placeholder="选择容器" style="width:180px" :loading="containersLoading" :disabled="!form.provider" @change="handleContainerChange"><el-option v-for="item in filteredContainers" :key="item.containerNumber" :label="item.containerNumber" :value="item.containerNumber" /></el-select></el-form-item>
        <el-form-item label="注册平台"><el-select v-model="form.platform" style="width:180px"><el-option label="RentWS" value="rentws" /><el-option label="其他平台" value="other" /></el-select></el-form-item>
        <el-form-item label="云手机平台"><el-input :model-value="selectedContainer?.provider || ''" placeholder="选择容器后自动显示" style="width:220px" readonly /></el-form-item>
        <el-form-item label="设备序列号"><el-select v-model="form.serialNumber" placeholder="可选择未注册设备跳过创建" style="width:220px" :loading="devicesLoading" :disabled="!form.containerNumber || devicesLoading" @change="handleSerialChange" clearable><el-option v-for="item in unregisteredDevices" :key="item.serialNumber" :label="item.serialNumber" :value="item.serialNumber" /></el-select></el-form-item>
        <el-form-item label="平台返回号码"><el-input v-model="form.phoneNumber" placeholder="可手动填写；留空时点击按钮请求平台号码" style="width:220px" clearable /></el-form-item>
        <el-form-item label="验证码"><el-input v-model="form.otp" placeholder="可手动填写；留空时读取云手机请求" style="width:180px" clearable /></el-form-item>
      </el-form>
      <div v-if="selectedDevice" class="device-status-summary"><span>当前设备状态：<strong>{{ deviceStatusLabel(selectedDevice.deviceStatus) }}</strong></span><span>号码状态：<strong>{{ wsStatusLabel(selectedDevice.wsStatus) }}</strong></span></div>
      <el-alert v-if="selectedContainer && !selectedContainer.provider" title="当前容器没有配置 Provider，无法下发云手机协议，请先到设备管理补充。" type="error" :closable="false" show-icon />
      <el-alert v-else title="第一步只需要容器和 Provider。云手机创建完成并回传状态后，系统才会加载未注册设备序列号。" type="info" :closable="false" show-icon />
    </el-card>

    <el-card class="page-card flow-card">
      <el-steps :active="activeStep" finish-status="success" align-center><el-step v-for="item in steps" :key="item.key" :title="stepTitle(item)" :description="item.description" /></el-steps>
      <div class="flow-content">
        <div class="flow-icon"><el-icon><Monitor /></el-icon></div>
        <h3>{{ currentStep.title }}</h3>
        <p>{{ currentStep.detail }}</p>
        <div class="protocol-box"><span>当前状态</span><el-tag :type="activeStep === steps.length - 1 ? 'success' : 'primary'">{{ currentStep.status }}</el-tag><code>{{ currentSubject }}</code></div>
        <el-alert v-if="lastError" class="flow-error" title="注册流程错误" :description="lastError" type="error" :closable="false" show-icon />
        <div class="step-checks">
          <div class="step-check-title">继续前置条件</div>
          <div v-for="item in currentConditions" :key="item.label" class="step-check" :class="{ ready: item.ready }">
            <el-icon><CircleCheck v-if="item.ready" /><Warning v-else /></el-icon>
            <span>{{ item.label }}</span>
          </div>
          <div v-if="missingConditions.length" class="missing-hint">缺少：{{ missingConditions.join('、') }}</div>
        </div>
        <div class="step-timer">当前步骤耗时：{{ stepElapsedText }}</div>
        <el-button type="primary" :loading="starting" :disabled="!canProceed || starting || polling || stopped || activeStep >= steps.length - 1" @click="startOrRefresh">{{ stopped ? '测试已停止' : (polling ? '读取真实回传' : actionLabel) }}</el-button>
        <el-button v-if="taskId && !stopped && activeStep < steps.length - 1" type="danger" plain :loading="stopping" @click="stopTest">手动停止</el-button>
      </div>
      <el-divider />
      <div class="event-log"><div class="event-log-title">流程事件</div><el-timeline><el-timeline-item v-for="(item, index) in logs" :key="index" :type="index === logs.length - 1 ? 'primary' : 'success'" :timestamp="item.time">{{ item.text }}<code v-if="item.subject">{{ item.subject }}</code></el-timeline-item></el-timeline><el-empty v-if="!logs.length" description="点击开始真实测试，然后手动点击下一步测试" :image-size="60" /></div>
    </el-card>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CircleCheck, Monitor, Warning } from '@element-plus/icons-vue'
import api from '@/api'

const form = reactive({ taskType: 'new_registration', platform: 'rentws', provider: '', containerNumber: '', serialNumber: '', phoneNumber: '', otp: '' })
// 升级缓存版本，避免旧版流程状态（尤其是失效 taskId）阻塞真实测试。
const flowCacheKey = 'registration-flow-test-cache-v2'
const containers = ref([])
const unregisteredDevices = ref([])
const containersLoading = ref(false)
const devicesLoading = ref(false)
const activeStep = ref(0)
const logs = ref([])
const lastError = ref('')
const taskId = ref('')
const starting = ref(false)
const polling = ref(false)
const stopping = ref(false)
const stopped = ref(false)
const stepElapsedSeconds = ref(0)
let pollTimer
let stepTimer
let stepStartedAt = 0
const steps = [
  { key: 'prepare', title: '准备云手机', description: '关机并确认设备', status: '准备中', detail: '本平台先关闭容器内在线设备，然后确认已有未注册云手机可用于本次任务。', subject: 'cloudphone.v1.provider.cmd.container.device.power.set' },
  { key: 'request-number', title: '请求平台号码', description: '本平台请求注册平台', status: '待请求', detail: '状态同步发现未注册云手机后，本平台请求注册平台号码。', subject: 'registration.platform.rent' },
  { key: 'register', title: '下发注册', description: '云手机开始注册', status: '待下发', detail: '设备开机后，本平台向指定容器下发 device.register.start。', subject: 'cloudphone.v1.provider.cmd.container.device.register.start' },
  { key: 'otp-request', title: '请求验证码', description: '云手机请求验证码', status: '待请求', detail: '云手机注册过程中向本平台请求验证码，平台持续 90 秒获取验证码。', subject: 'cloudphone.v1.provider.req.container.otp.get' },
  { key: 'otp-push', title: '推送验证码', description: '平台下发验证码', status: '待推送', detail: '本平台从注册平台获取验证码，并向云手机下发 device.otp.push。', subject: 'cloudphone.v1.provider.cmd.container.device.otp.push' },
  { key: 'result', title: '注册结果', description: '云手机回传结果', status: '待回传', detail: '云手机回传 task.completed 或 task.failed，本平台更新注册明细。', subject: 'cloudphone.v1.provider.event.container.task.completed' }
]
const currentStep = computed(() => steps[activeStep.value])
const stepTitle = item => form.taskType === 'account_recovery' && item.key === 'register' ? '重新登录' : item.title
const inputReadyStep = computed(() => {
  if (!form.provider || !form.containerNumber) return 0
  if (!form.serialNumber) return 0
  if (form.taskType === 'account_recovery') return 2
  if (!form.phoneNumber) return 1
  if (!form.otp) return 2
  return 4
})
const actionLabel = computed(() => {
  if (activeStep.value >= steps.length - 1) return '流程已结束'
  if (activeStep.value === 0) return taskId.value ? '刷新未注册设备' : '执行准备云手机'
  if (activeStep.value === 1) return '执行请求平台号码'
  if (activeStep.value === 2) return form.taskType === 'account_recovery' ? '执行重新登录' : '执行下发注册'
  if (activeStep.value === 3) return '读取验证码请求回传'
  if (activeStep.value === 4) return '读取验证码推送回传'
  return '读取注册结果'
})
const selectedContainer = computed(() => containers.value.find(item => item.containerNumber === form.containerNumber) || null)
const selectedDevice = computed(() => unregisteredDevices.value.find(item => item.serialNumber === form.serialNumber) || null)
const deviceStatusLabel = status => ({ online: '已开机', offline: '已关机', starting: '开机中', stopping: '关机中' }[status] || status || '未知')
const wsStatusLabel = status => ({ unregistered: '未注册', normal: '正常', registered: '正常', banned: '封禁', muted: '禁言', logout: '登出', logged_out: '登出' }[status] || status || '未同步')
const cloudphoneProviders = computed(() => [...new Set(containers.value.map(item => String(item.provider || '').trim()).filter(Boolean))])
const filteredContainers = computed(() => containers.value.filter(item => item.provider === form.provider))
const currentSubject = computed(() => currentStep.value.subject
  .replace('device.register.start', form.taskType === 'account_recovery' ? 'device.login.start' : 'device.register.start')
  .replaceAll('provider', selectedContainer.value?.provider || '<provider>')
  .replaceAll('container', form.containerNumber || '<containerNumber>'))
const currentConditions = computed(() => {
  const hasContainer = Boolean(form.containerNumber)
  const hasProvider = Boolean(selectedContainer.value?.provider?.trim())
  const hasNumber = Boolean(form.phoneNumber)
  const hasOTP = Boolean(form.otp)
  const hasDeviceOnline = selectedDevice.value?.deviceStatus === 'online'
  const containerConditions = [
    { label: '已选择容器', ready: hasContainer },
    { label: '容器已配置 Provider', ready: hasProvider }
  ]
  const deviceCondition = { label: form.taskType === 'account_recovery' ? '已选择登出设备序列号' : '已回传未注册设备序列号', ready: Boolean(form.serialNumber) }
  const onlineCondition = { label: '设备已开机', ready: hasDeviceOnline }
  if (form.taskType === 'account_recovery') return [...containerConditions, deviceCondition, onlineCondition]
  if (activeStep.value === 0) return containerConditions
  if (activeStep.value === 1) return [...containerConditions, deviceCondition, onlineCondition]
  if (activeStep.value === 2) return [...containerConditions, deviceCondition, onlineCondition, { label: '已取得平台注册号码', ready: hasNumber }]
  if (activeStep.value === 3) return [...containerConditions, deviceCondition, onlineCondition, { label: '已取得平台注册号码', ready: hasNumber }]
  if (activeStep.value === 4) return [...containerConditions, { label: '云手机已请求验证码', ready: true }, deviceCondition, onlineCondition, { label: '已取得平台注册号码', ready: hasNumber }, { label: '已取得验证码', ready: hasOTP }]
  return [...containerConditions, deviceCondition, onlineCondition]
})
const missingConditions = computed(() => currentConditions.value.filter(item => !item.ready).map(item => item.label))
const canProceed = computed(() => missingConditions.value.length === 0)
const stepElapsedText = computed(() => { const value = stepElapsedSeconds.value; const hours = Math.floor(value / 3600); const minutes = Math.floor((value % 3600) / 60); const seconds = value % 60; return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}` })
const resetStepTimer = () => { stepStartedAt = Date.now(); stepElapsedSeconds.value = 0 }
const startStepTimer = (startedAt = 0) => { if (stepTimer) clearInterval(stepTimer); stepStartedAt = Number(startedAt) > 0 ? Number(startedAt) : Date.now(); stepElapsedSeconds.value = Math.max(0, Math.floor((Date.now() - stepStartedAt) / 1000)); stepTimer = setInterval(() => { if (stepStartedAt) stepElapsedSeconds.value = Math.floor((Date.now() - stepStartedAt) / 1000) }, 1000) }
const fetchContainers = async (silent = false) => {
  containersLoading.value = true
  try {
    const res = await api.get('/containers/list')
    containers.value = res.data || []
  } catch (e) { if (!silent) ElMessage.error(e.message || '获取容器失败') } finally { containersLoading.value = false }
}
const fetchUnregisteredDevices = async (silent = false) => {
  if (!form.containerNumber) { unregisteredDevices.value = []; form.serialNumber = ''; return }
  devicesLoading.value = true
  try {
    const res = await api.get('/devices/list', { params: { containerNumber: form.containerNumber, wsStatus: form.taskType === 'account_recovery' ? 'logout' : 'unregistered', page: 1, page_size: 100 } })
    unregisteredDevices.value = res.data?.data || []
    if (form.serialNumber && !unregisteredDevices.value.some(item => item.serialNumber === form.serialNumber)) form.serialNumber = ''
  } catch (e) { if (!silent) ElMessage.error(e.message || '获取未注册设备失败') } finally { devicesLoading.value = false }
}
const handleProviderChange = () => { form.containerNumber = ''; form.serialNumber = ''; unregisteredDevices.value = []; activeStep.value = 0 }
const handleContainerChange = async () => { form.serialNumber = ''; activeStep.value = 0; await fetchUnregisteredDevices() }
const handleTaskTypeChange = async () => { form.serialNumber = ''; form.phoneNumber = ''; form.otp = ''; activeStep.value = form.taskType === 'account_recovery' ? 2 : 0; await fetchUnregisteredDevices() }
const handleSerialChange = value => { if (value && selectedContainer.value?.provider) activeStep.value = form.taskType === 'account_recovery' ? 2 : 1 }
const syncDetail = detail => {
  if (!detail) return
  form.phoneNumber = detail.number || ''
  form.otp = detail.otp || form.otp
  lastError.value = detail.errorMessage || ''
  if (detail.deviceSerial) form.serialNumber = detail.deviceSerial
  const stepText = detail.currentStep || ''
  if (detail.status === 'completed' || stepText.includes('完成')) activeStep.value = steps.length - 1
  else if (detail.status === 'failed' || stepText.includes('失败')) activeStep.value = Math.min(steps.length - 1, 5)
  else if (stepText.includes('准备') || stepText.includes('设备开机')) activeStep.value = 0
  else if (stepText.includes('租号')) activeStep.value = 1
  else if (stepText.includes('等待下发注册')) activeStep.value = 2
  else if (stepText.includes('等待云手机') || stepText.includes('未注册云手机')) activeStep.value = 3
  else if (stepText.includes('推送OTP')) activeStep.value = 4
  else if (stepText.includes('等待注册结果')) activeStep.value = 5
  else if (stepText.includes('重新登录')) activeStep.value = 2
  logs.value = [{ time: new Date().toLocaleTimeString(), text: `${currentStep.value.title}：${stepText || detail.status}`, subject: currentSubject.value }]
}
const pollDetails = async () => { if (!taskId.value) return; polling.value = true; try { const body = await api.get(`/registration/tasks/${taskId.value}/details`, { params: { page: 1, page_size: 1 } }); const detail = body.data?.data?.[0]; syncDetail(detail); if (detail && ['completed', 'failed'].includes(detail.status)) return } catch (e) { lastError.value = e.message || '读取真实注册进度失败'; ElMessage.error(lastError.value) } finally { polling.value = false } }
const startOrRefresh = async () => {
  // 流程测试页面由用户手动读取并进入下一步，不自动跳转步骤。
  if (!canProceed.value) {
    ElMessage.warning(`当前步骤无法继续：缺少${missingConditions.value.join('、')}`)
    return
  }
  if (taskId.value) {
    if (stopped.value) return
    if (activeStep.value === 0) {
      await fetchUnregisteredDevices()
      ElMessage.info('已刷新未注册设备，请选择设备序列号后继续')
    } else if (activeStep.value === 1) {
      starting.value = true
      try {
        const rentBody = await api.post(`/registration/tasks/${taskId.value}/rent`, { serialNumber: form.serialNumber })
        const detail = rentBody.data?.detail
        form.phoneNumber = detail?.number || ''
        if (!form.phoneNumber) throw new Error('注册平台没有返回号码')
        activeStep.value = 2
        logs.value.push({ time: new Date().toLocaleTimeString(), text: `已手动执行请求平台号码，获得 ${form.phoneNumber}`, subject: currentSubject.value })
      } catch (e) {
        if (Number(e?.code) === 404 || Number(e?.response?.status) === 404) {
          taskId.value = ''
          logs.value.push({ time: new Date().toLocaleTimeString(), text: '缓存任务已失效，已清理任务状态，请再次点击执行请求平台号码', subject: currentSubject.value })
          ElMessage.warning('缓存任务已失效，请再次点击执行请求平台号码')
        } else ElMessage.error(e.message || '请求平台号码失败')
      } finally { starting.value = false }
    } else if (activeStep.value === 2) {
      starting.value = true
      try {
        if (form.taskType === 'account_recovery') {
          await api.post(`/registration/tasks/${taskId.value}/relogin`)
          activeStep.value = 5
          logs.value.push({ time: new Date().toLocaleTimeString(), text: '已手动执行重新登录，等待云手机回传结果', subject: currentSubject.value })
        } else {
          await api.post(`/registration/tasks/${taskId.value}/register`)
          activeStep.value = 3
          logs.value.push({ time: new Date().toLocaleTimeString(), text: '已手动执行下发注册，等待云手机请求验证码', subject: currentSubject.value })
        }
      } catch (e) { lastError.value = e.message || '下发注册失败'; ElMessage.error(lastError.value) } finally { starting.value = false }
    } else if (activeStep.value === 3) {
      if (form.otp) {
        activeStep.value = 4
        logs.value.push({ time: new Date().toLocaleTimeString(), text: `已使用手动填写的验证码 ${form.otp}，跳过请求验证码`, subject: currentSubject.value })
      } else {
        await pollDetails()
      }
    } else if (activeStep.value === 4) {
      if (!form.otp) { ElMessage.warning('请先填写验证码或读取云手机验证码请求'); return }
      starting.value = true
      try {
        await api.post(`/registration/tasks/${taskId.value}/otp`, { otp: form.otp })
        activeStep.value = 5
        logs.value.push({ time: new Date().toLocaleTimeString(), text: '已手动执行推送验证码，等待云手机回传注册结果', subject: currentSubject.value })
      } catch (e) { lastError.value = e.message || '推送验证码失败'; ElMessage.error(lastError.value) } finally { starting.value = false }
    } else {
      await pollDetails()
    }
    return
  }
  starting.value = true
  try {
    const preferredSerialNumber = activeStep.value >= 1 ? form.serialNumber : ''
    const createBody = await api.post('/registration/tasks', { taskType: form.taskType, containerNumber: form.containerNumber, serialNumber: preferredSerialNumber, platform: form.platform, count: 1, ddd: [] }); if (!createBody.data?.id) throw new Error('创建真实注册任务失败')
    taskId.value = createBody.data.id
    stopped.value = false
    startStepTimer()
    if (form.taskType === 'account_recovery') {
      await api.post(`/registration/tasks/${taskId.value}/relogin`)
      activeStep.value = 5
      logs.value.push({ time: new Date().toLocaleTimeString(), text: '已手动执行重新登录，等待云手机回传结果', subject: currentSubject.value })
    } else if (activeStep.value === 0) {
      await api.post(`/registration/tasks/${taskId.value}/prepare`)
      await fetchUnregisteredDevices()
      if (form.serialNumber) activeStep.value = 1
      logs.value.push({ time: new Date().toLocaleTimeString(), text: '已手动执行准备云手机：完成关机检查并确认已有未注册设备', subject: currentSubject.value })
    } else if (activeStep.value >= 1) {
      // 第二步由测试人员手动执行：真实请求注册平台号码，不启动后续步骤。
      const rentBody = await api.post(`/registration/tasks/${taskId.value}/rent`, { serialNumber: form.serialNumber })
      const detail = rentBody.data?.detail
      form.phoneNumber = detail?.number || ''
      if (!form.phoneNumber) throw new Error('注册平台没有返回号码')
      activeStep.value = 2
      logs.value.push({ time: new Date().toLocaleTimeString(), text: `已手动执行请求平台号码，获得 ${form.phoneNumber}`, subject: currentSubject.value })
    } else {
      await api.put(`/registration/tasks/${taskId.value}/status`, null, { params: { status: 'running' } })
      logs.value.push({ time: new Date().toLocaleTimeString(), text: '已创建并启动真实注册任务，正在准备容器并等待新云手机状态', subject: currentSubject.value })
      await pollDetails()
    }
  } catch (e) { lastError.value = e.message || '启动真实注册测试失败'; ElMessage.error(lastError.value) } finally { starting.value = false }
}
const stopTest = async () => {
  if (!taskId.value || stopping.value || stopped.value) return
  stopping.value = true
  try {
    await api.put(`/registration/tasks/${taskId.value}/status`, null, { params: { status: 'stopped' } })
    stopped.value = true
    logs.value.push({ time: new Date().toLocaleTimeString(), text: '已手动停止注册测试，后台不再继续推进后续步骤', subject: currentSubject.value })
    ElMessage.success('注册测试已停止')
  } catch (e) { ElMessage.error(e.message || '停止注册测试失败') } finally { stopping.value = false }
}
const persistFlow = () => {
  localStorage.setItem(flowCacheKey, JSON.stringify({ form: { ...form }, taskId: taskId.value, activeStep: activeStep.value, logs: logs.value, stopped: stopped.value, stepStartedAt }))
}
const restoreFlow = () => {
  try {
    const cached = JSON.parse(localStorage.getItem(flowCacheKey) || 'null')
    if (!cached) return
    Object.assign(form, cached.form || {})
    taskId.value = cached.taskId || ''
    activeStep.value = Number.isInteger(cached.activeStep) ? Math.min(cached.activeStep, steps.length - 1) : 0
    logs.value = Array.isArray(cached.logs) ? cached.logs : []
    stopped.value = Boolean(cached.stopped)
    if (taskId.value) startStepTimer(cached.stepStartedAt)
  } catch (_) {
    localStorage.removeItem(flowCacheKey)
  }
}
const resetFlow = async () => {
  try {
    await ElMessageBox.confirm('重置将清除本页面缓存、任务进度和已填写参数，是否继续？', '确认重置流程', { type: 'warning', confirmButtonText: '继续重置', cancelButtonText: '取消' })
    await ElMessageBox.confirm('这是第二次确认：确定要清除注册流程测试缓存吗？', '再次确认', { type: 'warning', confirmButtonText: '确认清除', cancelButtonText: '取消' })
  } catch (_) { return }
  if (pollTimer) clearInterval(pollTimer)
  if (stepTimer) clearInterval(stepTimer)
  taskId.value = ''; polling.value = false; stopped.value = false; lastError.value = ''; stepStartedAt = 0; stepElapsedSeconds.value = 0; activeStep.value = 0; logs.value = []
  form.taskType = 'new_registration'; form.phoneNumber = ''; form.serialNumber = ''; form.otp = ''
  localStorage.removeItem(flowCacheKey)
  ElMessage.success('流程缓存已清除')
}
onMounted(async () => {
  restoreFlow()
  await fetchContainers()
  if (form.containerNumber) await fetchUnregisteredDevices()
  // 静默刷新只同步容器和设备状态，不自动推进当前手动流程步骤。
  pollTimer = setInterval(async () => {
    if (starting.value || polling.value || stopped.value) return
    await fetchContainers(true)
    await fetchUnregisteredDevices(true)
  }, 5000)
})
watch([form, taskId, activeStep, logs, stopped], persistFlow, { deep: true })
watch(activeStep, () => { if (taskId.value && !stopped.value) { resetStepTimer(); persistFlow() } })
watch(() => [form.provider, form.containerNumber, form.serialNumber, form.phoneNumber, form.otp], () => {
  if (starting.value || polling.value || stopped.value) return
  // 清空前置参数时自动回退到对应步骤；注册结果页保留最终结果，不因输入框仍有值回退。
  if (!form.containerNumber || !form.provider) {
    activeStep.value = 0
    return
  }
  if (!form.serialNumber) {
    activeStep.value = Math.min(activeStep.value, 0)
    return
  }
  if (!form.phoneNumber) {
    activeStep.value = Math.min(activeStep.value, 1)
    return
  }
  if (!form.otp && activeStep.value >= 4 && activeStep.value < steps.length - 1) {
    activeStep.value = 3
    return
  }
  if (activeStep.value < steps.length - 1 && inputReadyStep.value > activeStep.value) activeStep.value = inputReadyStep.value
})
onUnmounted(() => { if (pollTimer) clearInterval(pollTimer); if (stepTimer) clearInterval(stepTimer) })
</script>

<style scoped>
.flow-page{min-height:100%}.page-card{margin-bottom:16px}.page-toolbar{display:flex;align-items:center;justify-content:space-between;gap:20px}.page-toolbar h3{margin:0 0 6px;font-size:18px}.page-toolbar p{margin:0;color:var(--muted,#9aa2af);font-size:13px}.toolbar-actions{display:flex;gap:10px}.flow-card{min-height:520px}.flow-content{text-align:center;padding:42px 20px 28px}.flow-icon{display:flex;align-items:center;justify-content:center;width:52px;height:52px;margin:0 auto 14px;border-radius:16px;background:#eaf2ff;color:#3478f6;font-size:26px}.flow-content h3{margin:0 0 8px}.flow-content p{margin:0 auto 20px;max-width:680px;color:var(--muted,#8b95a5)}.protocol-box{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;margin:0 auto 24px;color:var(--muted,#8b95a5);font-size:13px}.protocol-box code,.event-log code{display:block;margin-top:6px;padding:6px 9px;border-radius:6px;background:var(--el-fill-color-light,#f5f7fa);color:var(--el-text-color-regular,#606266);font-size:12px}.event-log{max-width:860px;margin:auto}.event-log-title{margin-bottom:16px;font-weight:600}.event-log .el-timeline{padding-left:8px}.event-log code{white-space:normal;word-break:break-all}.el-alert{margin-top:4px}@media(max-width:800px){.page-toolbar{align-items:flex-start;flex-direction:column}.toolbar-actions{width:100%}.flow-card :deep(.el-step__description){display:none}}
.step-checks{max-width:560px;margin:0 auto 18px;padding:12px 16px;border:1px solid var(--el-border-color-lighter,#ebeef5);border-radius:10px;text-align:left;background:var(--el-fill-color-blank,#fff)}.step-check-title{margin-bottom:8px;font-size:13px;font-weight:600;color:var(--el-text-color-primary,#303133)}.step-check{display:flex;align-items:center;gap:7px;margin:6px 0;color:var(--el-color-warning,#e6a23c);font-size:13px}.step-check.ready{color:var(--el-color-success,#67c23a)}.step-check .el-icon{font-size:15px}.missing-hint{margin-top:9px;color:var(--el-color-danger,#f56c6c);font-size:12px}
.step-timer{display:inline-flex;align-items:center;margin:0 12px;color:var(--el-text-color-secondary,#909399);font-size:13px;font-variant-numeric:tabular-nums}
.device-status-summary{display:flex;gap:24px;margin:10px 0;color:var(--el-text-color-secondary,#909399);font-size:13px}.device-status-summary strong{color:var(--el-text-color-primary,#303133);font-weight:500}
</style>
