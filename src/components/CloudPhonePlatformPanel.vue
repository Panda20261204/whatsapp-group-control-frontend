<template>
  <div class="platform-panel">
    <el-card class="page-card">
      <template #header><b>平台 {{ index + 1 }} · 发布命令</b></template>
      <el-form label-width="86px">
        <el-form-item label="Provider"><el-input v-model="provider" placeholder="例如 rentws" /></el-form-item>
        <el-form-item label="容器"><el-select v-model="container" placeholder="请选择容器" filterable style="width:100%"><el-option v-for="item in containers" :key="item.containerNumber" :label="item.containerNumber" :value="item.containerNumber" /></el-select></el-form-item>
        <el-form-item label="接口"><el-select v-model="command" style="width:100%" @change="applyCommandTemplate"><el-option v-for="item in commands" :key="item.value" :label="item.label" :value="item.value" /></el-select></el-form-item>
        <el-form-item v-for="field in commandFields" :key="field.key" :label="field.label">
          <el-select v-if="field.key === 'serialNumber'" v-model="commandForm[field.key]" filterable clearable :loading="deviceLoading" style="width:100%" placeholder="请选择设备序列号"><el-option v-for="device in deviceOptions" :key="device.serialNumber" :label="device.serialNumber" :value="device.serialNumber" /></el-select>
          <el-select v-else-if="field.type === 'select'" v-model="commandForm[field.key]" style="width:100%"><el-option v-for="option in field.options" :key="option.value" :label="option.label" :value="option.value" /></el-select>
          <el-input-number v-else-if="field.type === 'number'" v-model="commandForm[field.key]" :min="1" controls-position="right" style="width:100%" />
          <el-date-picker v-else-if="field.type === 'datetime'" v-model="commandForm[field.key]" type="datetime" value-format="YYYY-MM-DDTHH:mm:ss[Z]" style="width:100%" />
          <el-input v-else v-model="commandForm[field.key]" :placeholder="field.placeholder || ''" />
        </el-form-item>
        <el-form-item label="Subject"><el-input :model-value="commandSubject" readonly /></el-form-item>
        <el-form-item label="Payload"><el-input :model-value="commandPayload" type="textarea" :rows="8" readonly /></el-form-item>
        <el-button type="primary" :loading="sending" @click="sendCommand">发布命令</el-button>
      </el-form>
    </el-card>

    <el-card class="page-card">
      <template #header><b>平台 {{ index + 1 }} · 发布事件</b></template>
      <el-form label-width="86px">
        <el-form-item label="事件类型"><el-select v-model="eventType" style="width:100%"><el-option v-for="item in events" :key="item.value" :label="item.label" :value="item.value" /></el-select></el-form-item>
        <el-form-item label="容器"><el-select v-model="container" placeholder="请选择容器" filterable style="width:100%"><el-option v-for="item in containers" :key="item.containerNumber" :label="item.containerNumber" :value="item.containerNumber" /></el-select></el-form-item>
        <el-form-item v-for="field in eventFields" :key="field.key" :label="field.label">
          <el-select v-if="field.key === 'serialNumber'" v-model="eventForm[field.key]" filterable clearable :loading="deviceLoading" style="width:100%" placeholder="请选择设备序列号"><el-option v-for="device in deviceOptions" :key="device.serialNumber" :label="device.serialNumber" :value="device.serialNumber" /></el-select>
          <el-select v-else-if="field.type === 'select'" v-model="eventForm[field.key]" style="width:100%"><el-option v-for="option in field.options" :key="option.value" :label="option.label" :value="option.value" /></el-select>
          <el-input-number v-else-if="field.type === 'number'" v-model="eventForm[field.key]" :min="0" controls-position="right" style="width:100%" />
          <el-input v-else v-model="eventForm[field.key]" :placeholder="field.placeholder || ''" />
        </el-form-item>
        <el-form-item label="Subject"><el-input :model-value="eventSubject" readonly /></el-form-item>
        <el-form-item label="Payload"><el-input :model-value="eventPayload" type="textarea" :rows="8" readonly /></el-form-item>
        <el-button type="warning" :loading="publishing" @click="publishEvent">发布事件</el-button>
      </el-form>
    </el-card>

    <el-card class="page-card">
      <template #header><b>平台 {{ index + 1 }} · 订阅消息</b></template>
      <p class="hint">仅订阅当前 Provider 的 Subject，收到的消息会自动显示。</p>
      <el-form label-width="86px">
        <el-form-item label="容器"><el-select v-model="subscriptionContainer" placeholder="请选择容器" filterable style="width:100%"><el-option v-for="item in containers" :key="item.containerNumber" :label="item.containerNumber" :value="item.containerNumber" /></el-select></el-form-item>
        <el-form-item label="范围"><span class="subscription-scope">当前 Provider / 容器的命令和事件</span></el-form-item>
        <el-form-item label="Subject"><el-input v-model="subscriptionSubject" :disabled="Boolean(subscriptionId)" /></el-form-item>
        <el-button v-if="!subscriptionId" type="primary" :loading="subscribing" @click="subscribe">开始订阅</el-button>
        <el-button v-else type="danger" :loading="unsubscribing" @click="unsubscribe">取消订阅</el-button>
        <el-button :disabled="!subscriptionMessages.length" @click="subscriptionMessages = []">清空消息</el-button>
        <el-tag v-if="subscriptionId" type="success" class="subscription-state">订阅中</el-tag>
      </el-form>
      <el-empty v-if="!subscriptionMessages.length" description="暂无订阅消息" :image-size="50" />
      <div v-else class="subscription-messages"><div v-for="(message, messageIndex) in subscriptionMessages" :key="`${message.receivedAt}-${messageIndex}`" class="subscription-message"><div class="message-meta"><span>{{ message.subject }}</span><small>{{ message.receivedAt }}</small></div><pre>{{ JSON.stringify(message.payload, null, 2) }}</pre></div></div>
    </el-card>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import api from '@/api'

const props = defineProps({ index: { type: Number, required: true }, containers: { type: Array, default: () => [] }, initialProvider: { type: String, default: 'rentws' } })
const provider = ref(props.initialProvider)
const container = ref('')
const command = ref('device.power.set')
const eventType = ref('task.completed')
const sending = ref(false)
const publishing = ref(false)
const subscriptionContainer = ref('')
const subscriptionSubject = ref('')
const subscriptionId = ref('')
const subscribing = ref(false)
const unsubscribing = ref(false)
const subscriptionMessages = ref([])
const deviceOptions = ref([])
const deviceLoading = ref(false)
let subscriptionTimer

const selectOptions = { status: [{ label: '在线', value: 'online' }, { label: '离线', value: 'offline' }], wsStatus: [{ label: '未注册', value: 'unregistered' }, { label: '注册中', value: 'registering' }, { label: '选择生日', value: 'birthday_select' }, { label: '家长关联', value: 'parental_link' }, { label: '正常', value: 'normal' }, { label: '登出', value: 'logout' }, { label: '封禁', value: 'banned' }, { label: '待审核', value: 'pending_review' }, { label: '审核中', value: 'in_review' }, { label: '禁言', value: 'muted' }, { label: '申诉中', value: 'appealing' }, { label: '异常', value: 'abnormal' }], environmentStatus: [{ label: '未开始', value: 'not_started' }, { label: '检测中', value: 'checking' }, { label: '有效', value: 'valid' }, { label: '无效', value: 'invalid' }], messageType: [{ label: '文本', value: 'text' }] }
const commandForm = reactive({ serialNumber: '', serialNumbers: '', numbers: '', status: 'online', count: 1, taskId: '', detailId: '', phoneNumber: '', whatsappNumber: '', country: 'BR', iso: '', app: 'whatsapp', otp: '123456', verificationCode: 'ABCD-EFGH', expiresAt: '', senderNumber: '', receiverNumber: '', content: '', messageType: 'text', port: '10001' })
const commandFieldMap = {
  'device.power.set': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }, { key: 'status', label: '目标状态', type: 'select', options: selectOptions.status }],
  'device.refresh': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }],
  'device.screenshot': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }],
  'device.create': [{ key: 'count', label: '创建数量', type: 'number', placeholder: '正整数' }],
  'device.delete': [{ key: 'serialNumbers', label: '设备序列号', placeholder: '多个序列号用逗号分隔' }],
  'device.appeal': [{ key: 'serialNumbers', label: '设备序列号', placeholder: '多个序列号用逗号分隔' }],
  'container.ip.switch': [{ key: 'port', label: '端口' }],
  'device.contacts.sync': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'numbers', label: '号码列表', placeholder: '多个号码用逗号或换行分隔' }],
  'device.whatsapp.start': [{ key: 'serialNumber', label: '设备序列号' }],
  'device.register.start': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }, { key: 'phoneNumber', label: '注册号码' }, { key: 'country', label: '国家' }, { key: 'iso', label: '国家区号', placeholder: '例如 55' }, { key: 'app', label: '应用' }],
  'device.register.stop': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }], 'device.otp.push': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }, { key: 'phoneNumber', label: '注册号码' }, { key: 'otp', label: 'OTP' }], 'device.login.start': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'whatsappNumber', label: 'WhatsApp号码' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }],
  'device.ws.link.code': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }, { key: 'phoneNumber', label: 'WS 号码' }, { key: 'verificationCode', label: '关联验证码' }, { key: 'expiresAt', label: '过期时间', type: 'datetime' }], 'message.send': [{ key: 'serialNumber', label: '设备序列号', placeholder: '可为空' }, { key: 'senderNumber', label: '发送方号码' }, { key: 'receiverNumber', label: '接收方号码' }, { key: 'content', label: '消息内容' }, { key: 'messageType', label: '消息类型', type: 'select', options: selectOptions.messageType }]
}
const commands = [{ label: '设备开关机 power.set', value: 'device.power.set' }, { label: '刷新设备 refresh', value: 'device.refresh' }, { label: '设备截图 screenshot', value: 'device.screenshot' }, { label: '创建设备 create', value: 'device.create' }, { label: '删除设备 delete', value: 'device.delete' }, { label: '设备申诉 appeal', value: 'device.appeal' }, { label: '切换 IP container.ip.switch', value: 'container.ip.switch' }, { label: '同步通讯录 contacts.sync', value: 'device.contacts.sync' }, { label: '启动 WhatsApp whatsapp.start', value: 'device.whatsapp.start' }, { label: '开始注册 register.start', value: 'device.register.start' }, { label: '停止注册 register.stop', value: 'device.register.stop' }, { label: '重新登录 login.start', value: 'device.login.start' }, { label: '推送 OTP otp.push', value: 'device.otp.push' }, { label: '下发 WS 关联验证码 ws.link.code', value: 'device.ws.link.code' }, { label: '发送消息 message.send', value: 'message.send' }]
const commandFields = computed(() => commandFieldMap[command.value] || [])
const commandSubject = computed(() => {
  const prefix = `cloudphone.v1.${provider.value || '<provider>'}.cmd.${container.value || '<containerNumber>'}`
  if (command.value === 'message.send') return `${prefix}.message.send`
  return `${prefix}.${command.value.startsWith('device.') || command.value.startsWith('container.') ? command.value : `device.${command.value}`}`
})
const normalizeList = value => String(value || '').split(/[,\n]/).map(item => item.trim()).filter(Boolean)
const commandPayload = computed(() => { const payload = commandFields.value.reduce((result, field) => { const value = ['serialNumbers', 'numbers'].includes(field.key) ? normalizeList(commandForm[field.key]) : commandForm[field.key]; if (value !== '' && value !== undefined && value !== null && !(Array.isArray(value) && !value.length)) result[field.key] = value; return result }, {}); return JSON.stringify({ messageId: 'msg-test-' + Date.now(), requestId: 'req-test-' + Date.now(), type: command.value, version: 1, timestamp: new Date().toISOString(), payload }, null, 2) })
const applyCommandTemplate = () => { if (command.value === 'device.ws.link.code' && !commandForm.expiresAt) commandForm.expiresAt = new Date(Date.now() + 120000).toISOString() }

const eventForm = reactive({ serialNumber: '', serialNumbers: '', whatsappNumber: '', wsStatus: 'unregistered', environmentStatus: 'not_started', deviceStatus: 'online', agentStatus: 'online', lastSeenAt: '', taskId: '', detailId: '', progress: 50, errorCode: 'TEST_FAILED', errorMessage: '测试失败', webStatus: 'linked', messageId: 'msg-test-001', requestId: 'req-test-001', senderNumber: '', receiverNumber: '', content: '测试消息', onlineCount: 1, onlineLimit: 5, availableSlots: 4, port: '10001', memoryUsagePercent: 35.5, diskFreeGB: 42.5, status: 'success' })
const events = [{ label: '设备发现', value: 'device.discovered' }, { label: '设备更新', value: 'device.updated' }, { label: '设备状态批量回传', value: 'device.status.batch' }, { label: '网页关联状态回传', value: 'device.web-status' }, { label: '设备删除完成', value: 'device.deleted' }, { label: '容器配额回传', value: 'container.capacity' }, { label: '同步通讯录结果', value: 'device.contacts.sync.result' }, { label: '注册任务已接收', value: 'task.accepted' }, { label: '注册任务进度', value: 'task.progress' }, { label: '注册任务成功', value: 'task.completed' }, { label: '注册任务失败', value: 'task.failed' }, { label: '消息已接收', value: 'message.accepted' }, { label: '消息发送成功', value: 'message.sent' }, { label: '消息发送失败', value: 'message.failed' }]
const deviceEventFields = [{ key: 'serialNumber', label: '设备序列号' }, { key: 'whatsappNumber', label: 'WhatsApp号码', placeholder: '已注册设备填写' }, { key: 'wsStatus', label: 'WS状态', type: 'select', options: selectOptions.wsStatus }, { key: 'environmentStatus', label: '环境检测', type: 'select', options: selectOptions.environmentStatus }, { key: 'wsRegisteredAt', label: 'WS注册时间', type: 'datetime' }, { key: 'mutedAt', label: '禁言时间', type: 'datetime' }, { key: 'bannedAt', label: '封禁时间', type: 'datetime' }, { key: 'logoutAt', label: '登出时间', type: 'datetime' }, { key: 'appealAt', label: '申诉时间', type: 'datetime' }, { key: 'deviceStatus', label: '设备状态', type: 'select', options: selectOptions.status }, { key: 'agentStatus', label: '代理状态', type: 'select', options: selectOptions.status }, { key: 'lastSeenAt', label: '最后在线时间', type: 'datetime' }]
const eventFieldMap = { 'device.discovered': deviceEventFields, 'device.updated': deviceEventFields, 'device.status.batch': deviceEventFields, 'device.web-status': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'webStatus', label: '网页状态', type: 'select', options: [{ label: '已关联', value: 'linked' }, { label: '未关联', value: 'unlinked' }] }], 'device.deleted': [{ key: 'serialNumbers', label: '设备序列号', placeholder: '多个序列号用逗号分隔' }], 'container.capacity': [{ key: 'onlineCount', label: '在线数量', type: 'number' }, { key: 'onlineLimit', label: '在线上限', type: 'number' }, { key: 'availableSlots', label: '可用配额', type: 'number' }, { key: 'port', label: '端口' }, { key: 'memoryUsagePercent', label: '内存占用百分比' }, { key: 'diskFreeGB', label: '硬盘剩余空间（GB）' }], 'device.contacts.sync.result': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'requestId', label: '请求 ID' }, { key: 'status', label: '结果状态', type: 'select', options: [{ label: '成功', value: 'success' }, { label: '失败', value: 'failed' }] }, { key: 'errorCode', label: '错误码' }, { key: 'errorMessage', label: '错误描述' }], 'task.accepted': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }], 'task.progress': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }, { key: 'progress', label: '进度', type: 'number' }], 'task.completed': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }], 'task.failed': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'taskId', label: '任务 ID' }, { key: 'detailId', label: '明细 ID' }, { key: 'errorCode', label: '错误码' }, { key: 'errorMessage', label: '错误描述' }], 'message.accepted': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'messageId', label: '消息 ID' }, { key: 'requestId', label: '请求 ID' }], 'message.sent': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'messageId', label: '消息 ID' }, { key: 'requestId', label: '请求 ID' }, { key: 'senderNumber', label: '发送方号码' }, { key: 'receiverNumber', label: '接收方号码' }, { key: 'content', label: '消息内容' }], 'message.failed': [{ key: 'serialNumber', label: '设备序列号' }, { key: 'messageId', label: '消息 ID' }, { key: 'requestId', label: '请求 ID' }, { key: 'errorCode', label: '错误码' }, { key: 'errorMessage', label: '错误描述' }] }
const eventFields = computed(() => eventFieldMap[eventType.value] || [])
const eventSubject = computed(() => `cloudphone.v1.${provider.value || '<provider>'}.event.${container.value || '<containerNumber>'}.${eventType.value}`)
const eventPayload = computed(() => { const payload = eventFields.value.reduce((result, field) => { const value = field.key === 'serialNumbers' ? normalizeList(eventForm[field.key]) : eventForm[field.key]; if (value !== '' && value !== undefined && value !== null && !(Array.isArray(value) && !value.length)) result[field.key] = value; return result }, {}); const body = eventType.value === 'device.status.batch' ? { reportedAt: new Date().toISOString(), devices: [payload] } : payload; return JSON.stringify({ eventId: 'event-test-' + Date.now(), type: eventType.value, version: 1, timestamp: new Date().toISOString(), payload: body }, null, 2) })

const fetchDeviceOptions = async () => { deviceOptions.value = []; commandForm.serialNumber = ''; eventForm.serialNumber = ''; if (!container.value) return; deviceLoading.value = true; try { const res = await api.get('/devices/list', { params: { containerNumber: container.value, page: 1, page_size: 1000 } }); deviceOptions.value = res.data?.data || [] } catch (e) { ElMessage.error(e.message || '获取容器设备失败') } finally { deviceLoading.value = false } }

// 订阅当前 Provider 和容器下的全部方向，发布命令或事件都能在测试页收到。
const applySubscriptionSubject = () => { subscriptionSubject.value = `cloudphone.v1.${provider.value || '<provider>'}.*.${subscriptionContainer.value || '<containerNumber>'}.>` }
const sendCommand = async () => { sending.value = true; try { await api.post('/cloudphone/test/command', { subject: commandSubject.value, payload: JSON.parse(commandPayload.value) }); ElMessage.success('命令已发布') } catch (e) { ElMessage.error(e.message || '命令发布失败') } finally { sending.value = false } }
const publishEvent = async () => { publishing.value = true; try { await api.post('/cloudphone/test/event', { subject: eventSubject.value, payload: JSON.parse(eventPayload.value) }); ElMessage.success('事件已发布') } catch (e) { ElMessage.error(e.message || '事件发布失败') } finally { publishing.value = false } }
const poll = async () => { if (!subscriptionId.value) return; try { const res = await api.get(`/cloudphone/test/subscribe/${subscriptionId.value}/messages`); const messages = res.data?.messages || []; if (messages.length) subscriptionMessages.value = [...subscriptionMessages.value, ...messages].slice(-100) } catch (e) { if (subscriptionId.value) ElMessage.error(e.message || '读取订阅消息失败') } }
const subscribe = async () => { if (!subscriptionSubject.value.trim()) return; subscribing.value = true; try { const res = await api.post('/cloudphone/test/subscribe', { subject: subscriptionSubject.value.trim() }); subscriptionId.value = res.data?.subscriptionId || ''; subscriptionMessages.value = []; ElMessage.success('订阅已建立') } catch (e) { ElMessage.error(e.message || '订阅失败') } finally { subscribing.value = false } }
const unsubscribe = async () => { if (!subscriptionId.value) return; unsubscribing.value = true; const id = subscriptionId.value; try { await api.delete(`/cloudphone/test/subscribe/${id}`); subscriptionId.value = ''; ElMessage.success('订阅已取消') } catch (e) { ElMessage.error(e.message || '取消订阅失败') } finally { unsubscribing.value = false } }
watch([provider, subscriptionContainer], applySubscriptionSubject)
watch(container, fetchDeviceOptions)
watch(() => props.containers, items => { if (items.length && !container.value) container.value = items[0].containerNumber; if (items.length && !subscriptionContainer.value) subscriptionContainer.value = items[0].containerNumber }, { immediate: true })
onMounted(() => { applyCommandTemplate(); applySubscriptionSubject(); subscriptionTimer = window.setInterval(poll, 1000) })
onBeforeUnmount(() => { if (subscriptionTimer) window.clearInterval(subscriptionTimer); if (subscriptionId.value) api.delete(`/cloudphone/test/subscribe/${subscriptionId.value}`).catch(() => {}) })
</script>

<style scoped>
.page-card { margin-bottom: 16px; }.hint { margin: 0 0 12px; color: var(--muted,#9aa2af); font-size: 13px; }.subscription-scope { color: var(--muted,#9aa2af); font-size: 13px; }.subscription-state { margin-left: 12px; }.subscription-messages { max-height: 300px; overflow: auto; }.subscription-message { padding: 8px 10px; margin-top: 8px; border: 1px solid var(--border-color,#e5e7eb); border-radius: 8px; }.message-meta { display:flex; justify-content:space-between; gap:12px; font-size:12px; }.message-meta small { color:var(--muted,#9aa2af); }.subscription-message pre { margin:8px 0 0; white-space:pre-wrap; font-size:12px; }
</style>
