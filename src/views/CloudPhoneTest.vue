<template>
  <div class="test-page">
    <el-card class="page-card">
      <div class="heading">
        <div><h3>云手机接口测试</h3><p>测试独立云手机 NATS 的命令下发和事件回传</p></div>
        <el-button :loading="loadingStatus" @click="loadStatus"><el-icon><Refresh /></el-icon>刷新连接状态</el-button>
      </div>
      <el-alert :type="status.connected ? 'success' : 'warning'" :title="status.connected ? '云手机 NATS 已连接' : '云手机 NATS 未连接'" show-icon>
        <template #default>容器：{{ containerNumber || '未选择' }}　地址：{{ status.url || '未配置' }}</template>
      </el-alert>
    </el-card>

    <el-row :gutter="16">
      <el-col :span="14">
        <el-card class="page-card">
          <template #header><b>命令接口测试</b></template>
          <el-form label-width="100px">
            <el-form-item label="容器"><el-select v-model="containerNumber" placeholder="请选择容器" filterable style="width:100%"><el-option v-for="item in containers" :key="item.containerNumber" :label="item.containerNumber" :value="item.containerNumber" /></el-select></el-form-item>
            <el-form-item label="接口">
              <el-select v-model="command" style="width:100%" @change="applyCommandTemplate">
                <el-option v-for="item in commands" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
            <el-form-item v-if="needsDevice" label="设备序列号"><el-input v-model="serialNumber" placeholder="云手机唯一序列号" /></el-form-item>
            <el-form-item label="Subject"><el-input v-model="commandSubject" /></el-form-item>
            <el-form-item label="Payload"><el-input v-model="commandPayload" type="textarea" :rows="13" /></el-form-item>
            <el-form-item><el-button type="primary" :loading="sending" @click="sendCommand">发送命令并等待响应</el-button></el-form-item>
          </el-form>
        </el-card>
      </el-col>
      <el-col :span="10">
        <el-card class="page-card">
          <template #header><b>事件回传模拟</b></template>
          <p class="hint">用于模拟云手机向本系统回传的设备状态、注册结果和消息结果。</p>
          <el-form label-width="86px">
            <el-form-item label="事件类型">
              <el-select v-model="eventType" style="width:100%" @change="applyEventTemplate">
                <el-option v-for="item in events" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
            <el-form-item label="容器"><el-select v-model="containerNumber" placeholder="请选择容器" filterable style="width:100%"><el-option v-for="item in containers" :key="item.containerNumber" :label="item.containerNumber" :value="item.containerNumber" /></el-select></el-form-item>
            <el-form-item label="Subject"><el-input v-model="eventSubject" readonly /></el-form-item>
            <el-form-item label="Payload"><el-input v-model="eventPayload" type="textarea" :rows="16" /></el-form-item>
            <el-form-item><el-button type="warning" :loading="publishing" @click="publishEvent">发布事件</el-button></el-form-item>
          </el-form>
        </el-card>
        <el-card v-if="lastResult" class="page-card result-card">
          <template #header><b>最近响应</b></template>
          <pre>{{ JSON.stringify(lastResult, null, 2) }}</pre>
        </el-card>
        <el-card class="page-card">
          <template #header><b>订阅消息测试</b></template>
          <p class="hint">订阅云手机 NATS 消息，支持 <code>*</code> 和 <code>&gt;</code> 通配符。收到的消息会自动显示在下方。</p>
          <el-form label-width="86px">
            <el-form-item label="容器"><el-select v-model="subscriptionContainer" placeholder="请选择容器" filterable style="width:100%"><el-option v-for="item in containers" :key="item.containerNumber" :label="item.containerNumber" :value="item.containerNumber" /></el-select></el-form-item>
            <el-form-item label="订阅类型">
              <el-radio-group v-model="subscriptionKind" @change="applySubscriptionSubject">
                <el-radio-button label="event">事件回传</el-radio-button>
                <el-radio-button label="command">命令消息</el-radio-button>
              </el-radio-group>
            </el-form-item>
            <el-form-item label="Subject"><el-input v-model="subscriptionSubject" :disabled="subscribed" /></el-form-item>
            <el-form-item>
              <el-button v-if="!subscribed" type="primary" :loading="subscribing" @click="subscribe">开始订阅</el-button>
              <el-button v-else type="danger" :loading="unsubscribing" @click="unsubscribe">取消订阅</el-button>
              <el-button :disabled="!subscriptionMessages.length" @click="subscriptionMessages = []">清空消息</el-button>
              <el-tag v-if="subscribed" type="success" class="subscription-state">订阅中</el-tag>
            </el-form-item>
          </el-form>
          <el-empty v-if="!subscriptionMessages.length" description="暂无订阅消息" :image-size="60" />
          <div v-else class="subscription-messages">
            <div v-for="(message, index) in subscriptionMessages" :key="`${message.receivedAt}-${index}`" class="subscription-message">
              <div class="message-meta"><span>{{ message.subject }}</span><small>{{ message.receivedAt }}</small></div>
              <pre>{{ JSON.stringify(message.payload, null, 2) }}</pre>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import api from '@/api'

const status = ref({ connected: false, provider: 'default', url: '' })
const containers = ref([])
const loadingStatus = ref(false)
const sending = ref(false)
const publishing = ref(false)
const subscribing = ref(false)
const unsubscribing = ref(false)
const lastResult = ref(null)
const containerNumber = ref('')
const serialNumber = ref('')
const command = ref('device.power.set')
const commandPayload = ref('')
const commandSubject = computed(() => command.value === 'message.send'
  ? `cloudphone.v1.cmd.${containerNumber.value || '<containerNumber>'}.message.send`
  : `cloudphone.v1.cmd.${containerNumber.value || '<containerNumber>'}.device.${command.value}`)
const needsDevice = computed(() => command.value !== 'message.send')
const commands = [
  { label: '设备开关机 power.set', value: 'device.power.set' },
  { label: '刷新设备 refresh', value: 'device.refresh' },
  { label: '设备截图 screenshot', value: 'device.screenshot' },
  { label: '开始注册 register.start', value: 'device.register.start' },
  { label: '停止注册 register.stop', value: 'device.register.stop' },
  { label: '推送 OTP otp.push', value: 'device.otp.push' },
  { label: '下发 WS 关联验证码 ws.link.code', value: 'device.ws.link.code' },
  { label: '发送消息 message.send', value: 'message.send' },
]
const eventType = ref('task.completed')
const eventSubject = computed(() => `cloudphone.v1.event.${containerNumber.value || '<containerNumber>'}.${eventType.value}`)
const eventPayload = ref('')
const events = [
  { label: '设备状态批量回传', value: 'device.status.batch' },
  { label: '网页关联状态回传', value: 'device.web-status' },
  { label: '容器配额回传', value: 'container.capacity' },
  { label: '注册任务已接收', value: 'task.accepted' },
  { label: '注册任务进度', value: 'task.progress' },
  { label: '注册任务成功', value: 'task.completed' },
  { label: '注册任务失败', value: 'task.failed' },
  { label: '消息已接收', value: 'message.accepted' },
  { label: '消息发送成功', value: 'message.sent' },
  { label: '消息发送失败', value: 'message.failed' },
]
const subscriptionContainer = ref('')
const subscriptionKind = ref('event')
const subscriptionSubject = ref('')
const subscriptionId = ref('')
const subscribed = computed(() => Boolean(subscriptionId.value))
const subscriptionMessages = ref([])
let subscriptionTimer

const templates = {
  'device.power.set': { type: 'device.power.set', version: 1, payload: { serialNumber: '', status: 'online' } },
  'device.refresh': { type: 'device.refresh', version: 1, payload: { serialNumber: '' } },
  'device.screenshot': { type: 'device.screenshot', version: 1, payload: { serialNumber: '' } },
  'device.register.start': { type: 'device.register.start', version: 1, payload: { serialNumber: '', taskId: '', detailId: '', phoneNumber: '', country: 'BR', app: 'whatsapp' } },
  'device.register.stop': { type: 'device.register.stop', version: 1, payload: { serialNumber: '', taskId: '', detailId: '' } },
  'device.otp.push': { type: 'device.otp.push', version: 1, payload: { serialNumber: '', taskId: '', detailId: '', phoneNumber: '', otp: '123456' } },
  'device.ws.link.code': { type: 'device.ws.link.code', version: 1, payload: { serialNumber: '', phoneNumber: '', verificationCode: 'ABCD-EFGH', expiresAt: new Date(Date.now() + 120000).toISOString() } },
  'message.send': { type: 'message.send', version: 1, payload: { senderNumber: '', receiverNumber: '', content: '', messageType: 'text', serialNumber: '' } },
}

const applyCommandTemplate = () => { commandPayload.value = JSON.stringify(templates[command.value], null, 2) }
const applySubscriptionSubject = () => {
  const container = subscriptionContainer.value || '<containerNumber>'
  subscriptionSubject.value = `cloudphone.v1.${subscriptionKind.value === 'event' ? 'event' : 'cmd'}.${container}.>`
}
const applyEventTemplate = () => {
  const common = { version: 1, containerNumber: containerNumber.value, timestamp: new Date().toISOString(), payload: {} }
  const payloads = {
    'device.status.batch': { reportedAt: new Date().toISOString(), devices: [{ deviceId: serialNumber.value, serialNumber: serialNumber.value, containerNumber: 'container-001', deviceStatus: 'online', agentStatus: 'online' }] },
    'device.web-status': { deviceId: serialNumber.value, serialNumber: serialNumber.value, webStatus: 'linked' },
    'container.capacity': { containerNumber: 'container-001', onlineCount: 1, onlineLimit: 5, availableSlots: 4 },
    'task.accepted': { taskId: '', detailId: '', deviceId: serialNumber.value, status: 'accepted' },
    'task.progress': { taskId: '', detailId: '', deviceId: serialNumber.value, status: 'running', progress: 50 },
    'task.completed': { taskId: '', detailId: '', deviceId: serialNumber.value, status: 'completed' },
    'task.failed': { taskId: '', detailId: '', deviceId: serialNumber.value, status: 'failed', errorCode: 'TEST_FAILED', errorMessage: '测试失败' },
    'message.accepted': { messageId: 'msg-test-001', requestId: 'req-test-001', status: 'queued' },
    'message.sent': { messageId: 'msg-test-001', requestId: 'req-test-001', senderNumber: '', receiverNumber: '', content: '测试消息', status: 'sent' },
    'message.failed': { messageId: 'msg-test-001', requestId: 'req-test-001', senderNumber: '', receiverNumber: '', content: '测试消息', status: 'failed', errorCode: 'TEST_FAILED', errorMessage: '测试失败' },
  }
  eventPayload.value = JSON.stringify({ ...common, type: eventType.value, payload: payloads[eventType.value] }, null, 2)
}
const loadStatus = async () => { loadingStatus.value = true; try { const res = await api.get('/cloudphone/test/status'); Object.assign(status.value, res.data || {}) } catch (e) { ElMessage.error(e.message || '获取连接状态失败') } finally { loadingStatus.value = false } }
const loadContainers = async () => { try { const res = await api.get('/containers/list'); containers.value = res.data || []; if (!containerNumber.value && containers.value.length) containerNumber.value = containers.value[0].containerNumber; if (!subscriptionContainer.value && containers.value.length) subscriptionContainer.value = containers.value[0].containerNumber; applySubscriptionSubject() } catch (e) { ElMessage.error(e.message || '获取容器失败') } }
const parse = (value) => { try { return JSON.parse(value || '{}') } catch { ElMessage.error('Payload 不是有效 JSON'); return null } }
const sendCommand = async () => { const payload = parse(commandPayload.value); if (!payload) return; if (needsDevice.value && !serialNumber.value) { ElMessage.warning('请输入设备序列号'); return } sending.value = true; try { const res = await api.post('/cloudphone/test/command', { subject: commandSubject.value, payload }); lastResult.value = res.data; ElMessage.success('命令已发送') } catch (e) { lastResult.value = e; ElMessage.error(e.message || '命令发送失败') } finally { sending.value = false } }
const publishEvent = async () => { const payload = parse(eventPayload.value); if (!payload) return; publishing.value = true; try { const res = await api.post('/cloudphone/test/event', { subject: eventSubject.value, payload }); lastResult.value = res.data; ElMessage.success('事件已发布') } catch (e) { lastResult.value = e; ElMessage.error(e.message || '事件发布失败') } finally { publishing.value = false } }
const pollSubscriptionMessages = async () => {
  if (!subscriptionId.value) return
  try {
    const res = await api.get(`/cloudphone/test/subscribe/${subscriptionId.value}/messages`)
    const messages = res.data?.messages || []
    if (messages.length) subscriptionMessages.value = [...subscriptionMessages.value, ...messages].slice(-100)
  } catch (e) {
    if (subscriptionId.value) ElMessage.error(e.message || '读取订阅消息失败')
  }
}
const subscribe = async () => {
  if (!subscriptionSubject.value.trim()) { ElMessage.warning('请输入订阅 Subject'); return }
  subscribing.value = true
  try {
    const res = await api.post('/cloudphone/test/subscribe', { subject: subscriptionSubject.value.trim() })
    subscriptionId.value = res.data?.subscriptionId || ''
    subscriptionMessages.value = []
    subscriptionTimer = window.setInterval(pollSubscriptionMessages, 1000)
    ElMessage.success('订阅已建立')
  } catch (e) { ElMessage.error(e.message || '订阅失败') } finally { subscribing.value = false }
}
const unsubscribe = async () => {
  if (!subscriptionId.value) return
  unsubscribing.value = true
  const id = subscriptionId.value
  try {
    await api.delete(`/cloudphone/test/subscribe/${id}`)
    subscriptionId.value = ''
    if (subscriptionTimer) window.clearInterval(subscriptionTimer)
    subscriptionTimer = undefined
    ElMessage.success('订阅已取消')
  } catch (e) { ElMessage.error(e.message || '取消订阅失败') } finally { unsubscribing.value = false }
}
onMounted(() => { applyCommandTemplate(); applyEventTemplate(); applySubscriptionSubject(); loadStatus(); loadContainers() })
onBeforeUnmount(() => { if (subscriptionTimer) window.clearInterval(subscriptionTimer); if (subscriptionId.value) api.delete(`/cloudphone/test/subscribe/${subscriptionId.value}`).catch(() => {}) })
</script>

<style scoped>
.test-page { min-height: 100%; }.page-card { margin-bottom: 16px; }.heading { display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; }.heading h3 { margin:0 0 6px; font-size:18px; }.heading p,.hint { margin:0 0 12px; color:var(--muted,#9aa2af); font-size:13px; }.result-card pre { max-height:360px; overflow:auto; margin:0; padding:12px; background:#111827; color:#d1fae5; border-radius:8px; font-size:12px; white-space:pre-wrap; }.subscription-state { margin-left: 12px; }.subscription-messages { max-height: 420px; overflow:auto; }.subscription-message { padding: 10px 12px; margin-top: 8px; border: 1px solid var(--border-color,#e5e7eb); border-radius: 8px; }.message-meta { display:flex; justify-content:space-between; gap:12px; font-size:12px; color:var(--text-color,#374151); }.message-meta small { color:var(--muted,#9aa2af); }.subscription-message pre { margin:8px 0 0; white-space:pre-wrap; font-size:12px; }
</style>
