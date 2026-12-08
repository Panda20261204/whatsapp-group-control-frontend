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
        <el-form-item label="注册平台"><el-select v-model="form.platform" style="width:180px"><el-option label="RentWS" value="rentws" /><el-option label="其他平台" value="other" /></el-select></el-form-item>
        <el-form-item label="容器编号"><el-select v-model="form.containerNumber" placeholder="选择容器" style="width:180px" :loading="containersLoading" @change="handleContainerChange"><el-option v-for="item in containers" :key="item.containerNumber" :label="`${item.containerNumber}${item.provider ? `（${item.provider}）` : ''}`" :value="item.containerNumber" /></el-select></el-form-item>
        <el-form-item label="设备序列号"><el-select v-model="form.serialNumber" placeholder="选择未注册设备" style="width:220px" :loading="devicesLoading" :disabled="!form.containerNumber || devicesLoading" clearable><el-option v-for="item in unregisteredDevices" :key="item.serialNumber" :label="item.serialNumber" :value="item.serialNumber" /></el-select></el-form-item>
        <el-form-item label="平台返回号码"><el-input v-model="form.phoneNumber" placeholder="启动测试后由平台注册平台返回" style="width:220px" readonly /></el-form-item>
      </el-form>
      <el-alert title="启动时无需填写设备序列号。系统会先关机并创建云手机，状态同步发现未注册设备后自动填充序列号；只有拿到序列号后才会下发注册命令。" type="warning" :closable="false" show-icon />
    </el-card>

    <el-card class="page-card flow-card">
      <el-steps :active="activeStep" finish-status="success" align-center><el-step v-for="item in steps" :key="item.key" :title="item.title" :description="item.description" /></el-steps>
      <div class="flow-content">
        <div class="flow-icon"><el-icon><Monitor /></el-icon></div>
        <h3>{{ currentStep.title }}</h3>
        <p>{{ currentStep.detail }}</p>
        <div class="protocol-box"><span>当前状态</span><el-tag :type="activeStep === steps.length - 1 ? 'success' : 'primary'">{{ currentStep.status }}</el-tag><code>{{ currentStep.subject }}</code></div>
        <el-button type="primary" :loading="starting" :disabled="activeStep >= steps.length - 1 || (taskId && polling)" @click="startOrRefresh">{{ taskId ? (polling ? '等待真实回传' : '刷新流程') : '开始真实测试' }}</el-button>
      </div>
      <el-divider />
      <div class="event-log"><div class="event-log-title">流程事件</div><el-timeline><el-timeline-item v-for="(item, index) in logs" :key="index" :type="index === logs.length - 1 ? 'primary' : 'success'" :timestamp="item.time">{{ item.text }}<code v-if="item.subject">{{ item.subject }}</code></el-timeline-item></el-timeline><el-empty v-if="!logs.length" description="点击模拟下一步开始测试" :image-size="60" /></div>
    </el-card>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Monitor } from '@element-plus/icons-vue'
import api from '@/api'

const form = reactive({ platform: 'rentws', containerNumber: '', serialNumber: '', phoneNumber: '' })
const containers = ref([])
const unregisteredDevices = ref([])
const containersLoading = ref(false)
const devicesLoading = ref(false)
const activeStep = ref(0)
const logs = ref([])
const taskId = ref('')
const starting = ref(false)
const polling = ref(false)
let pollTimer
const steps = [
  { key: 'prepare', title: '准备云手机', description: '关机并创建设备', status: '准备中', detail: '本平台先关闭容器内在线设备，并根据剩余容量创建本次所需云手机。', subject: 'cloudphone.v1.provider.cmd.container.device.create' },
  { key: 'request-number', title: '请求平台号码', description: '本平台请求注册平台', status: '待请求', detail: '状态同步发现未注册云手机后，本平台请求注册平台号码。', subject: 'registration.platform.rent' },
  { key: 'register', title: '下发注册', description: '云手机开始注册', status: '待下发', detail: '设备开机后，本平台向指定容器下发 device.register.start。', subject: 'cloudphone.v1.provider.cmd.container.device.register.start' },
  { key: 'otp-request', title: '请求 OTP', description: '云手机请求验证码', status: '待请求', detail: '云手机注册过程中向本平台请求 OTP，平台持续 90 秒获取验证码。', subject: 'cloudphone.v1.provider.req.container.otp.get' },
  { key: 'otp-push', title: '推送 OTP', description: '平台下发验证码', status: '待推送', detail: '本平台从注册平台获取 OTP，并向云手机下发 device.otp.push。', subject: 'cloudphone.v1.provider.cmd.container.device.otp.push' },
  { key: 'result', title: '注册结果', description: '云手机回传结果', status: '待回传', detail: '云手机回传 task.completed 或 task.failed，本平台更新注册明细。', subject: 'cloudphone.v1.provider.event.container.task.completed' }
]
const currentStep = computed(() => steps[activeStep.value])
const fetchContainers = async () => {
  containersLoading.value = true
  try {
    const res = await api.get('/containers/list')
    containers.value = res.data || []
    if (!form.containerNumber && containers.value.length) {
      form.containerNumber = containers.value[0].containerNumber
      await fetchUnregisteredDevices()
    }
  } catch (e) { ElMessage.error(e.message || '获取容器失败') } finally { containersLoading.value = false }
}
const fetchUnregisteredDevices = async () => {
  if (!form.containerNumber) { unregisteredDevices.value = []; form.serialNumber = ''; return }
  devicesLoading.value = true
  try {
    const res = await api.get('/devices/list', { params: { containerNumber: form.containerNumber, wsStatus: 'unregistered', page: 1, page_size: 100 } })
    unregisteredDevices.value = res.data?.data || []
    if (form.serialNumber && !unregisteredDevices.value.some(item => item.serialNumber === form.serialNumber)) form.serialNumber = ''
  } catch (e) { ElMessage.error(e.message || '获取未注册设备失败') } finally { devicesLoading.value = false }
}
const handleContainerChange = async () => { form.serialNumber = ''; await fetchUnregisteredDevices() }
const syncDetail = detail => {
  if (!detail) return
  form.phoneNumber = detail.number || ''
  if (detail.deviceSerial) form.serialNumber = detail.deviceSerial
  const stepText = detail.currentStep || ''
  if (detail.status === 'completed' || stepText.includes('完成')) activeStep.value = steps.length - 1
  else if (detail.status === 'failed' || stepText.includes('失败')) activeStep.value = Math.min(steps.length - 1, 5)
  else if (stepText.includes('准备') || stepText.includes('设备开机')) activeStep.value = 0
  else if (stepText.includes('租号')) activeStep.value = 1
  else if (stepText.includes('等待云手机') || stepText.includes('未注册云手机')) activeStep.value = 2
  else if (stepText.includes('推送OTP')) activeStep.value = 4
  else if (stepText.includes('等待注册结果')) activeStep.value = 5
  logs.value = [{ time: new Date().toLocaleTimeString(), text: `${currentStep.value.title}：${stepText || detail.status}`, subject: currentStep.value.subject }]
}
const pollDetails = async () => { if (!taskId.value) return; polling.value = true; try { const body = await api.get(`/registration/tasks/${taskId.value}/details`, { params: { page: 1, page_size: 1 } }); const detail = body.data?.data?.[0]; syncDetail(detail); if (detail && ['completed', 'failed'].includes(detail.status)) return } catch (e) { ElMessage.error(e.message || '读取真实注册进度失败') } finally { polling.value = false } }
const startOrRefresh = async () => {
  if (taskId.value) { await pollDetails(); return }
  if (!form.containerNumber) { ElMessage.warning('请选择容器'); return }
  if (!form.serialNumber) { ElMessage.warning('请选择未注册设备序列号'); return }
  starting.value = true
  try {
    const createBody = await api.post('/registration/tasks', { containerNumber: form.containerNumber, serialNumber: form.serialNumber, platform: form.platform, count: 1, ddd: [] }); if (!createBody.data?.id) throw new Error('创建真实注册任务失败')
    taskId.value = createBody.data.id
    await api.put(`/registration/tasks/${taskId.value}/status`, null, { params: { status: 'running' } })
    logs.value.push({ time: new Date().toLocaleTimeString(), text: '已创建并启动真实注册任务，正在准备容器并等待新云手机状态', subject: steps[0].subject })
    await pollDetails()
  } catch (e) { ElMessage.error(e.message || '启动真实注册测试失败') } finally { starting.value = false }
}
const resetFlow = () => { if (pollTimer) clearInterval(pollTimer); taskId.value = ''; polling.value = false; activeStep.value = 0; logs.value = []; form.phoneNumber = ''; form.serialNumber = '' }
pollTimer = setInterval(() => { if (taskId.value && !polling.value) pollDetails() }, 3000)
onMounted(fetchContainers)
onUnmounted(() => { if (pollTimer) clearInterval(pollTimer) })
</script>

<style scoped>
.flow-page{min-height:100%}.page-card{margin-bottom:16px}.page-toolbar{display:flex;align-items:center;justify-content:space-between;gap:20px}.page-toolbar h3{margin:0 0 6px;font-size:18px}.page-toolbar p{margin:0;color:var(--muted,#9aa2af);font-size:13px}.toolbar-actions{display:flex;gap:10px}.flow-card{min-height:520px}.flow-content{text-align:center;padding:42px 20px 28px}.flow-icon{display:flex;align-items:center;justify-content:center;width:52px;height:52px;margin:0 auto 14px;border-radius:16px;background:#eaf2ff;color:#3478f6;font-size:26px}.flow-content h3{margin:0 0 8px}.flow-content p{margin:0 auto 20px;max-width:680px;color:var(--muted,#8b95a5)}.protocol-box{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;margin:0 auto 24px;color:var(--muted,#8b95a5);font-size:13px}.protocol-box code,.event-log code{display:block;margin-top:6px;padding:6px 9px;border-radius:6px;background:var(--el-fill-color-light,#f5f7fa);color:var(--el-text-color-regular,#606266);font-size:12px}.event-log{max-width:860px;margin:auto}.event-log-title{margin-bottom:16px;font-weight:600}.event-log .el-timeline{padding-left:8px}.event-log code{white-space:normal;word-break:break-all}.el-alert{margin-top:4px}@media(max-width:800px){.page-toolbar{align-items:flex-start;flex-direction:column}.toolbar-actions{width:100%}.flow-card :deep(.el-step__description){display:none}}
</style>
