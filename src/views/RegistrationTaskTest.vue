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
        <el-form-item label="容器编号"><el-input v-model="form.containerNumber" placeholder="例如 1001" style="width:180px" /></el-form-item>
        <el-form-item label="设备序列号"><el-input v-model="form.serialNumber" placeholder="可选，不填则由云手机回传" style="width:220px" /></el-form-item>
        <el-form-item label="平台返回号码"><el-input v-model="form.phoneNumber" placeholder="启动测试后由平台注册平台返回" style="width:220px" readonly /></el-form-item>
      </el-form>
      <el-alert title="本页面会创建真实注册任务，真实请求平台注册平台并通过 NATS 向云手机下发注册命令。设备序列号可留空，系统会从容器中自动选择未注册设备。" type="warning" :closable="false" show-icon />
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
import { computed, onUnmounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Monitor } from '@element-plus/icons-vue'

const form = reactive({ platform: 'rentws', containerNumber: '1001', serialNumber: '', phoneNumber: '' })
const activeStep = ref(0)
const logs = ref([])
const taskId = ref('')
const starting = ref(false)
const polling = ref(false)
let pollTimer
const steps = [
  { key: 'request-number', title: '请求平台号码', description: '本平台请求注册平台', status: '待请求', detail: '本平台先根据注册任务配置，向平台注册平台请求可用号码；RentWS 会在此步骤完成租号。', subject: 'registration.platform.rent' },
  { key: 'register', title: '下发注册', description: '云手机开始注册', status: '待下发', detail: '本平台向指定容器下发 device.register.start，携带注册号码。', subject: 'cloudphone.v1.provider.cmd.container.device.register.start' },
  { key: 'otp-request', title: '请求 OTP', description: '云手机请求验证码', status: '待请求', detail: '云手机注册过程中向本平台请求 OTP，超过 2 分钟未获取则失败。', subject: 'cloudphone.v1.provider.req.container.otp.get' },
  { key: 'otp-push', title: '推送 OTP', description: '平台下发验证码', status: '待推送', detail: '本平台从注册平台获取 OTP，并向云手机下发 device.otp.push。', subject: 'cloudphone.v1.provider.cmd.container.device.otp.push' },
  { key: 'result', title: '注册结果', description: '云手机回传结果', status: '待回传', detail: '云手机回传 task.completed 或 task.failed，本平台更新注册明细。', subject: 'cloudphone.v1.provider.event.container.task.completed' }
]
const currentStep = computed(() => steps[activeStep.value])
const syncDetail = detail => {
  if (!detail) return
  form.phoneNumber = detail.number || ''
  const stepText = detail.currentStep || ''
  if (detail.status === 'completed' || stepText.includes('完成')) activeStep.value = steps.length - 1
  else if (detail.status === 'failed' || stepText.includes('失败')) activeStep.value = Math.min(steps.length - 1, 4)
  else if (stepText.includes('租号')) activeStep.value = 0
  else if (stepText.includes('等待云手机')) activeStep.value = 1
  else if (stepText.includes('推送OTP')) activeStep.value = 3
  else if (stepText.includes('等待注册结果')) activeStep.value = 4
  logs.value = [{ time: new Date().toLocaleTimeString(), text: `${currentStep.value.title}：${stepText || detail.status}`, subject: currentStep.value.subject }]
}
const pollDetails = async () => { if (!taskId.value) return; polling.value = true; try { const res = await fetch(`/api/registration/tasks/${taskId.value}/details?page=1&page_size=1`, { headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` } }); const body = await res.json(); const detail = body.data?.data?.[0]; syncDetail(detail); if (detail && ['completed', 'failed'].includes(detail.status)) { polling.value = false; return } } catch (e) { ElMessage.error(e.message || '读取真实注册进度失败') } polling.value = false }
const startOrRefresh = async () => {
  if (taskId.value) { await pollDetails(); return }
  if (!form.containerNumber.trim()) { ElMessage.warning('请输入容器编号'); return }
  starting.value = true
  try {
    const query = { containerNumber: form.containerNumber.trim(), registrationStatus: 'unregistered', page: 1, page_size: 100 }
    if (form.serialNumber.trim()) query.serialNumber = form.serialNumber.trim()
    const devicesRes = await fetch(`/api/devices/list?${new URLSearchParams(query)}`, { headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` } })
    const devicesBody = await devicesRes.json(); const device = devicesBody.data?.data?.[0]
    if (!device) throw new Error('容器中没有可用于注册的未注册云手机')
    form.serialNumber = device.serialNumber || ''
    const createRes = await fetch('/api/registration/tasks', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token') || ''}` }, body: JSON.stringify({ deviceIds: [device.id], platform: form.platform, count: 1, ddd: [] }) })
    const createBody = await createRes.json(); if (!createRes.ok || !createBody.data?.id) throw new Error(createBody.message || '创建真实注册任务失败')
    taskId.value = createBody.data.id
    const runRes = await fetch(`/api/registration/tasks/${taskId.value}/status?status=running`, { method: 'PUT', headers: { Authorization: `Bearer ${localStorage.getItem('token') || ''}` } })
    if (!runRes.ok) { const runBody = await runRes.json(); throw new Error(runBody.message || '启动真实注册任务失败') }
    logs.value.push({ time: new Date().toLocaleTimeString(), text: '已创建并启动真实注册任务，正在向平台注册平台请求号码', subject: steps[0].subject })
    await pollDetails()
  } catch (e) { ElMessage.error(e.message || '启动真实注册测试失败') } finally { starting.value = false }
}
const resetFlow = () => { if (pollTimer) clearInterval(pollTimer); taskId.value = ''; polling.value = false; activeStep.value = 0; logs.value = []; form.phoneNumber = ''; form.serialNumber = '' }
pollTimer = setInterval(() => { if (taskId.value && !polling.value) pollDetails() }, 3000)
onUnmounted(() => { if (pollTimer) clearInterval(pollTimer) })
</script>

<style scoped>
.flow-page{min-height:100%}.page-card{margin-bottom:16px}.page-toolbar{display:flex;align-items:center;justify-content:space-between;gap:20px}.page-toolbar h3{margin:0 0 6px;font-size:18px}.page-toolbar p{margin:0;color:var(--muted,#9aa2af);font-size:13px}.toolbar-actions{display:flex;gap:10px}.flow-card{min-height:520px}.flow-content{text-align:center;padding:42px 20px 28px}.flow-icon{display:flex;align-items:center;justify-content:center;width:52px;height:52px;margin:0 auto 14px;border-radius:16px;background:#eaf2ff;color:#3478f6;font-size:26px}.flow-content h3{margin:0 0 8px}.flow-content p{margin:0 auto 20px;max-width:680px;color:var(--muted,#8b95a5)}.protocol-box{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;margin:0 auto 24px;color:var(--muted,#8b95a5);font-size:13px}.protocol-box code,.event-log code{display:block;margin-top:6px;padding:6px 9px;border-radius:6px;background:var(--el-fill-color-light,#f5f7fa);color:var(--el-text-color-regular,#606266);font-size:12px}.event-log{max-width:860px;margin:auto}.event-log-title{margin-bottom:16px;font-weight:600}.event-log .el-timeline{padding-left:8px}.event-log code{white-space:normal;word-break:break-all}.el-alert{margin-top:4px}@media(max-width:800px){.page-toolbar{align-items:flex-start;flex-direction:column}.toolbar-actions{width:100%}.flow-card :deep(.el-step__description){display:none}}
</style>
