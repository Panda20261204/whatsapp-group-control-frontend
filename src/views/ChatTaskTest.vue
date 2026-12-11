<template>
  <div class="flow-page">
    <el-card class="page-card">
      <div class="heading">
        <div><h3>{{ isNurtureTest ? '真机养号流程测试' : '真机互聊流程测试' }}</h3><p>不创建任务，直接使用云手机真实发送双方消息。</p></div>
        <div class="actions"><el-button @click="$router.push(isNurtureTest ? '/nurture/device' : '/chat/device')">返回{{ isNurtureTest ? '真机养号' : '真机互聊' }}任务</el-button><el-button @click="reset">重置流程</el-button></div>
      </div>
    </el-card>
    <el-card class="page-card">
      <el-form :model="form" inline label-width="90px" class="flow-form">
        <el-form-item label="发送方分组"><el-select v-model="form.senderGroup" placeholder="选择网页管理账号分组" @change="loadSenderAccounts"><el-option v-for="item in accountGroups" :key="item.name" :label="`${item.name}（${item.onlineCount || 0}个在线）`" :value="item.name" /></el-select></el-form-item>
        <el-form-item label="发送方账号"><el-select v-model="form.senderAccount" placeholder="选择在线账号" :disabled="!form.senderGroup"><el-option v-for="item in senderAccounts" :key="item.account" :label="item.account" :value="item.account" /></el-select></el-form-item>
        <el-form-item label="接收方平台"><el-select v-model="form.provider" placeholder="选择平台" @change="loadReceiverDevices"><el-option v-for="item in providers" :key="item" :label="item" :value="item" /></el-select></el-form-item>
        <el-form-item label="接收方容器"><el-select v-model="form.container" placeholder="选择容器" :disabled="!form.provider" @change="loadReceiverDevices"><el-option v-for="item in filteredContainers" :key="item.containerNumber" :label="item.containerNumber" :value="item.containerNumber" /></el-select></el-form-item>
        <el-form-item label="接收方设备"><el-select v-model="form.receiverId" placeholder="选择在线设备" :disabled="!form.container"><el-option v-for="item in readyReceiverDevices" :key="item.id" :label="`${item.wsNumber}（${item.serialNumber}）`" :value="item.id" /></el-select></el-form-item>
      </el-form>
      <el-alert v-if="!senderAccounts.length || !readyReceiverDevices.length" title="发送方需要网页管理在线账号，接收方需要环境有效、设备在线且 WS 状态正常。" type="warning" :closable="false" show-icon />
    </el-card>
    <el-card class="page-card flow-card">
      <el-steps :active="activeStep" finish-status="success" align-center>
        <el-step title="选择账号和设备" description="发送方选网页账号，接收方选云手机设备" />
        <el-step title="发送方消息" description="发送方真实发送" />
        <el-step title="接收方消息" description="接收方真实发送" />
        <el-step title="完成" description="查看异步回执" />
      </el-steps>
      <div class="content">
        <el-alert v-if="error" :title="error" type="error" :closable="false" show-icon />
        <el-input v-model="form.content" type="textarea" :rows="3" placeholder="测试消息内容" />
        <div class="buttons">
          <el-button type="primary" :disabled="!canSend || activeStep !== 0" :loading="sending" @click="sendMessage('sender')">执行发送方消息</el-button>
          <el-button type="primary" :disabled="!canSend || activeStep !== 1" :loading="sending" @click="sendMessage('receiver')">执行接收方消息</el-button>
          <el-button v-if="lastMessageId" @click="queryReceipt">查询异步回执</el-button>
        </div>
        <el-timeline v-if="logs.length"><el-timeline-item v-for="item in logs" :key="item.time" :timestamp="item.time">{{ item.text }}</el-timeline-item></el-timeline>
        <el-empty v-else description="选择双方设备后，按步骤手动执行" />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import api from '@/api'

const containers = ref([])
const accountGroups = ref([])
const senderAccounts = ref([])
const route = useRoute()
const isNurtureTest = computed(() => route.path.includes('/nurture/'))
const devices = ref([])
const activeStep = ref(0)
const sending = ref(false)
const error = ref('')
const lastMessageId = ref('')
const logs = ref([])
const form = reactive({ provider: '', container: '', senderGroup: '', senderAccount: '', receiverId: '', content: '你好，这是一次真机互聊测试。' })
const providers = computed(() => [...new Set(containers.value.map(x => String(x.provider || '').trim()).filter(Boolean))])
const filteredContainers = computed(() => containers.value.filter(x => x.provider === form.provider))
const readyReceiverDevices = computed(() => devices.value.filter(x => x.environmentStatus === 'valid' && x.deviceStatus === 'online' && ['normal', 'registered'].includes(x.wsStatus) && x.wsNumber))
const canSend = computed(() => Boolean(form.senderAccount && form.receiverId && form.content.trim()))
const loadAccountGroups = async () => { const res = await api.get('/whatsapp/accounts/groups'); accountGroups.value = res.data || [] }
const loadSenderAccounts = async () => {
  form.senderAccount = ''
  senderAccounts.value = []
  if (!form.senderGroup) return
  const res = await api.get('/whatsapp/accounts/list', { params: { group: form.senderGroup, page: 1, page_size: 1000 } })
  const list = Array.isArray(res.data) ? res.data : (res.data?.data || [])
  senderAccounts.value = list.filter(item => ['online', 'normal'].includes(item.status) && item.account)
}
const loadContainers = async () => {
  try {
    const res = await api.get('/containers/list')
    const list = Array.isArray(res.data) ? res.data : []
    containers.value = list
    // 容器配额事件尚未同步时，用设备状态中的 Provider/容器编号兜底，避免测试页没有任何选择项。
    if (!list.length || !list.some(item => String(item.provider || '').trim())) {
      const deviceRes = await api.get('/devices/list', { params: { page: 1, page_size: 100 } })
      const fallback = deviceRes.data?.data || []
      const unique = new Map()
      fallback.forEach(device => {
        const provider = String(device.provider || '').trim()
        const containerNumber = String(device.containerNumber || '').trim()
        if (provider && containerNumber) unique.set(`${provider}:${containerNumber}`, { provider, containerNumber, onlineCount: 0, onlineLimit: 0, availableSlots: 0 })
      })
      containers.value = [...unique.values()]
    }
  } catch (e) {
    error.value = e.message || '加载云手机容器失败'
  }
}
const loadReceiverDevices = async () => { form.receiverId = ''; devices.value = []; if (!form.container) return; const res = await api.get('/devices/list', { params: { containerNumber: form.container, provider: form.provider, page: 1, page_size: 100 }}); devices.value = res.data?.data || [] }
const sendMessage = async role => {
  sending.value = true; error.value = ''
  try {
    const receiver = devices.value.find(x => x.id === form.receiverId)?.wsNumber
    const res = role === 'sender'
      ? await api.post('/whatsapp/messages/send', { account: form.senderAccount, to: receiver, content: form.content, type: 'text' })
      : await api.post(`/devices/${form.receiverId}/message`, { receiverNumber: form.senderAccount, content: form.content })
    lastMessageId.value = res.data?.messageId || ''
    activeStep.value = role === 'sender' ? 1 : 2
    logs.value.push({ time: new Date().toLocaleTimeString(), text: `${role === 'sender' ? '网页账号发送方' : '云手机接收方'}已发布消息${role === 'sender' ? '' : '，等待云手机异步回执'}` })
    ElMessage.success('消息已发布')
  } catch (e) { error.value = e.message || '消息发送失败' } finally { sending.value = false }
}
const queryReceipt = async () => { if (!lastMessageId.value) return; const res = await api.get(`/devices/messages/${lastMessageId.value}/status`); const receipt = res.data || {}; logs.value.push({ time: new Date().toLocaleTimeString(), text: `异步回执：${receipt.status || '未收到'}` }); if (receipt.status === 'sent') activeStep.value = Math.max(activeStep.value, 3) }
const reset = () => { Object.assign(form, { provider: '', container: '', senderGroup: '', senderAccount: '', receiverId: '', content: '你好，这是一次真机互聊测试。' }); senderAccounts.value = []; devices.value = []; activeStep.value = 0; lastMessageId.value = ''; logs.value = []; error.value = '' }
onMounted(() => Promise.all([loadContainers(), loadAccountGroups()]).catch(e => { error.value = e.message || '加载测试数据失败' }))
</script>

<style scoped>
.page-card{margin-bottom:16px}.heading{display:flex;justify-content:space-between;align-items:center}.heading h3{margin:0 0 6px}.heading p{margin:0;color:#8b95a5;font-size:13px}.actions{display:flex;gap:8px}.flow-card{min-height:480px}.flow-form .el-select{width:220px}.flow-form .el-form-item:nth-child(3) .el-select,.flow-form .el-form-item:nth-child(4) .el-select{width:280px}.content{max-width:820px;margin:48px auto 0}.buttons{display:flex;justify-content:center;gap:12px;margin:24px 0}.el-alert{margin:12px 0}@media(max-width:900px){.flow-form .el-form-item,.flow-form .el-select,.flow-form .el-form-item:nth-child(3) .el-select,.flow-form .el-form-item:nth-child(4) .el-select{width:100%}}
</style>
