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
            <el-form-item label="平台"><el-input v-model="commandProvider" placeholder="例如 rentws" /></el-form-item>
            <el-form-item label="接口">
              <el-select v-model="command" style="width:100%" @change="applyCommandTemplate">
                <el-option v-for="item in commands" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </el-form-item>
            <el-form-item v-for="field in commandFields" :key="field.key" :label="field.label">
              <el-select v-if="field.type === 'select'" v-model="commandForm[field.key]" style="width:100%">
                <el-option v-for="option in field.options" :key="option.value" :label="option.label" :value="option.value" />
              </el-select>
              <el-date-picker v-else-if="field.type === 'datetime'" v-model="commandForm[field.key]" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss[Z]" style="width:100%" />
              <el-input v-else v-model="commandForm[field.key]" :placeholder="field.placeholder || ''" />
            </el-form-item>
            <el-form-item label="Subject"><el-input :model-value="commandSubject" readonly /></el-form-item>
            <el-form-item label="Payload"><el-input :model-value="commandPayload" type="textarea" :rows="13" readonly /></el-form-item>
            <el-form-item><el-button type="primary" :loading="sending" @click="sendCommand">发布命令</el-button></el-form-item>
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
            <el-form-item label="平台"><el-input v-model="eventProvider" placeholder="例如 rentws" /></el-form-item>
            <el-form-item v-for="field in eventFields" :key="field.key" :label="field.label">
              <el-select v-if="field.type === 'select'" v-model="eventForm[field.key]" style="width:100%">
                <el-option v-for="option in field.options" :key="option.value" :label="option.label" :value="option.value" />
              </el-select>
              <el-input v-else v-model="eventForm[field.key]" :placeholder="field.placeholder || ''" />
            </el-form-item>
            <el-form-item label="Subject"><el-input :model-value="eventSubject" readonly /></el-form-item>
            <el-form-item label="Payload"><el-input :model-value="eventPayload" type="textarea" :rows="16" readonly /></el-form-item>
            <el-form-item><el-button type="warning" :loading="publishing" @click="publishEvent">发布事件</el-button></el-form-item>
          </el-form>
        </el-card>
        <el-card v-if="lastResult" class="page-card result-card">
          <template #header><b>最近结果</b></template>
          <pre>{{ JSON.stringify(lastResult, null, 2) }}</pre>
        </el-card>
        <el-card class="page-card">
          <template #header><b>订阅消息测试</b></template>
          <p class="hint">订阅云手机 NATS 消息，支持 <code>*</code> 和 <code>&gt;</code> 通配符。收到的消息会自动显示在下方。</p>
          <div v-for="(subscription, index) in subscriptions" :key="subscription.key" class="subscription-panel">
            <div class="subscription-title">平台 {{ index + 1 }} 订阅</div>
            <el-form label-width="86px">
              <el-form-item label="容器"><el-select v-model="subscription.container" placeholder="请选择容器" filterable style="width:100%" @change="applySubscriptionSubject(subscription)"><el-option v-for="item in containers" :key="item.containerNumber" :label="item.containerNumber" :value="item.containerNumber" /></el-select></el-form-item>
              <el-form-item label="平台"><el-input v-model="subscription.provider" placeholder="例如 rentws" @input="applySubscriptionSubject(subscription)" /></el-form-item>
              <el-form-item label="订阅类型">
                <el-radio-group v-model="subscription.kind" @change="applySubscriptionSubject(subscription)">
                  <el-radio-button label="event">事件回传</el-radio-button>
                  <el-radio-button label="command">命令消息</el-radio-button>
                </el-radio-group>
              </el-form-item>
              <el-form-item label="Subject"><el-input v-model="subscription.subject" :disabled="Boolean(subscription.id)" /></el-form-item>
              <el-form-item>
                <el-button v-if="!subscription.id" type="primary" :loading="subscription.loading" @click="subscribe(subscription)">开始订阅</el-button>
                <el-button v-else type="danger" :loading="subscription.unsubscribing" @click="unsubscribe(subscription)">取消订阅</el-button>
                <el-button :disabled="!subscription.messages.length" @click="subscription.messages = []">清空消息</el-button>
                <el-tag v-if="subscription.id" type="success" class="subscription-state">订阅中</el-tag>
              </el-form-item>
            </el-form>
            <el-empty v-if="!subscription.messages.length" description="暂无订阅消息" :image-size="60" />
            <div v-else class="subscription-messages">
              <div v-for="(message, messageIndex) in subscription.messages" :key="`${message.receivedAt}-${messageIndex}`" class="subscription-message">
                <div class="message-meta"><span>{{ message.subject }}</span><small>{{ message.receivedAt }}</small></div>
                <pre>{{ JSON.stringify(message.payload, null, 2) }}</pre>
              </div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import api from '@/api'

const status = ref({ connected: false, url: '' })
const containers = ref([])
const loadingStatus = ref(false)
const sending = ref(false)
const publishing = ref(false)
const subscribing = ref(false)
const unsubscribing = ref(false)
const lastResult = ref(null)
const containerNumber = ref('')
const commandProvider = ref('rentws')
const eventProvider = ref('rentws')
const command = ref('device.power.set')
const commandForm = reactive({ serialNumber: '', status: 'online', taskId: '', detailId: '', phoneNumber: '', country: 'BR', app: 'whatsapp', otp: '123456', verificationCode: 'ABCD-EFGH', expiresAt: '', senderNumber: '', receiverNumber: '', content: '', messageType: 'text' })
const commandSubject = computed(() => command.value === 'message.send'
  ? `cloudphone.v1.${commandProvider.value.trim() || '<provider>'}.cmd.${containerNumber.value || '<containerNumber>'}.message.send`
  : `cloudphone.v1.${commandProvider.value.trim() || '<provider>'}.cmd.${containerNumber.value || '<containerNumber>'}.device.${command.value}`)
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
const selectOptions = {
  status: [{ label: '在线', value: 'online' }, { label: '离线', value: 'offline' }],
  messageType: [{ label: '文本', value: 'text' }],
}
const commandFieldMap = {
  'device.power.set': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }, { key: 'status', label: '目标状态', type: 'select', options: selectOptions.status }],
  'device.refresh': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }],
  'device.screenshot': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }],
  'device.register.start': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }, { key: 'phoneNumber', label: '注册号码' }, { key: 'country', label: '国家' }, { key: 'app', label: '应用' }],
  'device.register.stop': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }],
  'device.otp.push': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }, { key: 'phoneNumber', label: '注册号码' }, { key: 'otp', label: 'OTP' }],
  'device.ws.link.code': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }, { key: 'phoneNumber', label: 'WS 号码' }, { key: 'verificationCode', label: '关联验证码' }, { key: 'expiresAt', label: '过期时间', type: 'datetime' }],
  'message.send': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }, { key: 'senderNumber', label: '发送方号码' }, { key: 'receiverNumber', label: '接收方号码' }, { key: 'content', label: '消息内容' }, { key: 'messageType', label: '消息类型', type: 'select', options: selectOptions.messageType }],
}
const commandFields = computed(() => commandFieldMap[command.value] || [])
const eventType = ref('task.completed')
const eventSubject = computed(() => `cloudphone.v1.${eventProvider.value.trim() || '<provider>'}.event.${containerNumber.value || '<containerNumber>'}.${eventType.value}`)
const eventForm = reactive({ serialNumber: '', deviceStatus: 'online', agentStatus: 'online', taskId: '', detailId: '', status: 'running', progress: 50, errorCode: 'TEST_FAILED', errorMessage: '测试失败', webStatus: 'linked', messageId: 'msg-test-001', requestId: 'req-test-001', senderNumber: '', receiverNumber: '', content: '测试消息', onlineCount: 1, onlineLimit: 5, availableSlots: 4 })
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
const eventFieldMap = {
  'device.status.batch': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'deviceStatus', label: '设备状态', type: 'select', options: selectOptions.status }, { key: 'agentStatus', label: '代理状态', type: 'select', options: selectOptions.status }],
  'device.web-status': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'webStatus', label: '网页状态', type: 'select', options: [{ label: '已关联', value: 'linked' }, { label: '未关联', value: 'unlinked' }] }],
  'container.capacity': [{ key: 'onlineCount', label: '在线数量' }, { key: 'onlineLimit', label: '在线上限' }, { key: 'availableSlots', label: '可用配额' }],
  'task.accepted': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }],
  'task.progress': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }, { key: 'progress', label: '进度' }],
  'task.completed': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }],
  'task.failed': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }, { key: 'errorCode', label: '错误码' }, { key: 'errorMessage', label: '错误描述' }],
  'message.accepted': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'messageId', label: '消息 ID' }, { key: 'requestId', label: '请求 ID' }],
  'message.sent': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'messageId', label: '消息 ID' }, { key: 'requestId', label: '请求 ID' }, { key: 'senderNumber', label: '发送方号码' }, { key: 'receiverNumber', label: '接收方号码' }, { key: 'content', label: '消息内容' }],
  'message.failed': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'messageId', label: '消息 ID' }, { key: 'requestId', label: '请求 ID' }, { key: 'errorCode', label: '错误码' }, { key: 'errorMessage', label: '错误描述' }],
}
const eventFields = computed(() => eventFieldMap[eventType.value] || [])
const subscriptions = reactive([
  { key: 'platform-1', provider: 'rentws', container: '', kind: 'event', subject: '', id: '', messages: [], loading: false, unsubscribing: false },
  { key: 'platform-2', provider: 'other-platform', container: '', kind: 'event', subject: '', id: '', messages: [], loading: false, unsubscribing: false },
])
let subscriptionTimer

const commandPayload = computed(() => JSON.stringify({ type: command.value, version: 1, payload: commandFields.value.reduce((payload, field) => { const value = commandForm[field.key]; if (value !== '' && value !== undefined && value !== null) payload[field.key] = value; return payload }, {}) }, null, 2))
const applyCommandTemplate = () => { if (command.value === 'device.ws.link.code' && !commandForm.expiresAt) commandForm.expiresAt = new Date(Date.now() + 120000).toISOString() }
const applyEventTemplate = () => {}
const applySubscriptionSubject = subscription => {
  const container = subscription.container || '<containerNumber>'
  subscription.subject = `cloudphone.v1.${subscription.provider.trim() || '<provider>'}.${subscription.kind === 'event' ? 'event' : 'cmd'}.${container}.>`
}
const eventPayload = computed(() => {
  const payload = eventFields.value.reduce((result, field) => { const value = eventForm[field.key]; if (value !== '' && value !== undefined && value !== null) result[field.key] = value; return result }, {})
  if (eventType.value === 'device.status.batch') return JSON.stringify({ type: eventType.value, version: 1, timestamp: new Date().toISOString(), payload: { reportedAt: new Date().toISOString(), devices: [payload] } }, null, 2)
  return JSON.stringify({ type: eventType.value, version: 1, timestamp: new Date().toISOString(), payload }, null, 2)
})
const loadStatus = async () => { loadingStatus.value = true; try { const res = await api.get('/cloudphone/test/status'); Object.assign(status.value, res.data || {}) } catch (e) { ElMessage.error(e.message || '获取连接状态失败') } finally { loadingStatus.value = false } }
const loadContainers = async () => { try { const res = await api.get('/containers/list'); containers.value = res.data || []; if (!containerNumber.value && containers.value.length) containerNumber.value = containers.value[0].containerNumber; subscriptions.forEach(subscription => { if (!subscription.container && containers.value.length) subscription.container = containers.value[0].containerNumber; applySubscriptionSubject(subscription) }) } catch (e) { ElMessage.error(e.message || '获取容器失败') } }
const parse = value => JSON.parse(value)
const sendCommand = async () => { sending.value = true; try { const res = await api.post('/cloudphone/test/command', { subject: commandSubject.value, payload: parse(commandPayload.value) }); lastResult.value = res.data; ElMessage.success('命令已发布') } catch (e) { lastResult.value = e; ElMessage.error(e.message || '命令发布失败') } finally { sending.value = false } }
const publishEvent = async () => { publishing.value = true; try { const res = await api.post('/cloudphone/test/event', { subject: eventSubject.value, payload: parse(eventPayload.value) }); lastResult.value = res.data; ElMessage.success('事件已发布') } catch (e) { lastResult.value = e; ElMessage.error(e.message || '事件发布失败') } finally { publishing.value = false } }
const pollSubscriptionMessages = async subscription => {
  if (!subscription.id) return
  try {
    const res = await api.get(`/cloudphone/test/subscribe/${subscription.id}/messages`)
    const messages = res.data?.messages || []
    if (messages.length) subscription.messages = [...subscription.messages, ...messages].slice(-100)
  } catch (e) {
    if (subscription.id) ElMessage.error(e.message || '读取订阅消息失败')
  }
}
const subscribe = async subscription => {
  if (!subscription.subject.trim()) { ElMessage.warning('请输入订阅 Subject'); return }
  subscription.loading = true
  try {
    const res = await api.post('/cloudphone/test/subscribe', { subject: subscription.subject.trim() })
    subscription.id = res.data?.subscriptionId || ''
    subscription.messages = []
    ElMessage.success('订阅已建立')
  } catch (e) { ElMessage.error(e.message || '订阅失败') } finally { subscription.loading = false }
}
const unsubscribe = async subscription => {
  if (!subscription.id) return
  subscription.unsubscribing = true
  const id = subscription.id
  try {
    await api.delete(`/cloudphone/test/subscribe/${id}`)
    subscription.id = ''
    ElMessage.success('订阅已取消')
  } catch (e) { ElMessage.error(e.message || '取消订阅失败') } finally { subscription.unsubscribing = false }
}
onMounted(() => { applyCommandTemplate(); applyEventTemplate(); subscriptions.forEach(applySubscriptionSubject); loadStatus(); loadContainers(); subscriptionTimer = window.setInterval(() => subscriptions.forEach(pollSubscriptionMessages), 1000) })
onBeforeUnmount(() => { if (subscriptionTimer) window.clearInterval(subscriptionTimer); subscriptions.filter(subscription => subscription.id).forEach(subscription => api.delete(`/cloudphone/test/subscribe/${subscription.id}`).catch(() => {})) })
</script>

<style scoped>
.test-page { min-height: 100%; }.page-card { margin-bottom: 16px; }.heading { display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; }.heading h3 { margin:0 0 6px; font-size:18px; }.heading p,.hint { margin:0 0 12px; color:var(--muted,#9aa2af); font-size:13px; }.result-card pre { max-height:360px; overflow:auto; margin:0; padding:12px; background:#111827; color:#d1fae5; border-radius:8px; font-size:12px; white-space:pre-wrap; }.subscription-panel { padding: 12px; margin-bottom: 14px; border: 1px solid var(--border-color,#e5e7eb); border-radius: 10px; }.subscription-title { margin-bottom: 12px; font-weight: 600; }.subscription-state { margin-left: 12px; }.subscription-messages { max-height: 420px; overflow:auto; }.subscription-message { padding: 10px 12px; margin-top: 8px; border: 1px solid var(--border-color,#e5e7eb); border-radius: 8px; }.message-meta { display:flex; justify-content:space-between; gap:12px; font-size:12px; color:var(--text-color,#374151); }.message-meta small { color:var(--muted,#9aa2af); }.subscription-message pre { margin:8px 0 0; white-space:pre-wrap; font-size:12px; }
</style>
