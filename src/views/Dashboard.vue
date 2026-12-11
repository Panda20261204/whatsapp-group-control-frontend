<template>
  <div class="dashboard">
    <!-- 工具栏 -->
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
      <span style="font-size:16px;font-weight:600;">总览</span>
      <el-button type="primary" plain :loading="exporting" @click="handleExportAccounts">
        <el-icon>
          <Download />
        </el-icon> 导出所有账号
      </el-button>
    </div>

    <!-- 统计卡片 -->
    <el-row :gutter="20">
      <el-col :span="6" v-for="stat in stats" :key="stat.title">
        <el-card shadow="hover" class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" :style="{ background: stat.color }">
              <el-icon :size="28">
                <component :is="stat.icon" />
              </el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stat.value }}</div>
              <div class="stat-title">{{ stat.title }}</div>
            </div>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" style="margin-top:20px">
      <el-col :span="16">
        <el-card class="dashboard-card registration-chart-card">
          <div class="card-heading"><div><h3>注册成功统计</h3><p>按国家、号段查看真机注册成功数量</p></div><el-select v-model="selectedRegistrationCountry" clearable placeholder="全部国家" style="width:140px"><el-option v-for="country in registrationCountries" :key="country" :label="country" :value="country" /></el-select></div>
          <div class="chart-total">成功注册总数 <strong>{{ registrationSuccessTotal }}</strong></div>
          <div v-if="filteredRegistrationStats.length" class="bar-chart">
            <div v-for="item in filteredRegistrationStats" :key="`${item.country}-${item.ddd}`" class="bar-item"><div class="bar-label"><span>{{ item.country }} · {{ item.ddd }}号段</span><strong>{{ item.count }}</strong></div><div class="bar-track"><div class="bar-fill" :style="{ width: `${barWidth(item.count)}%` }"></div></div></div>
          </div>
          <el-empty v-else description="暂无注册成功数据" :image-size="70" />
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card class="dashboard-card">
          <div class="card-heading"><div><h3>云手机统计</h3><p>设备与号码当前状态</p></div><el-icon class="card-icon cloud-icon"><Platform /></el-icon></div>
          <div class="metric-grid"><div><strong>{{ cloudPhoneStats.containers }}</strong><span>容器</span></div><div><strong>{{ cloudPhoneStats.devices }}</strong><span>设备</span></div><div><strong>{{ cloudPhoneStats.poweredOn }}</strong><span>已开机</span></div><div><strong>{{ cloudPhoneStats.agentOnline }}</strong><span>适配器在线</span></div><div><strong>{{ cloudPhoneStats.numbers }}</strong><span>WS号码</span></div><div><strong>{{ cloudPhoneStats.validNumbers }}</strong><span>有效号码</span></div></div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" style="margin-top:20px">
      <el-col :span="24">
        <el-card class="dashboard-card device-chat-card">
          <div class="card-heading"><div><h3>真机互聊统计</h3><p>当前真机互聊任务执行概况</p></div><el-tag :type="deviceChatStats.status === 'running' ? 'success' : 'info'">{{ deviceChatStatusLabel }}</el-tag></div>
          <div class="chat-metrics"><div><span>任务数</span><strong>{{ deviceChatStats.tasks }}</strong></div><div><span>参与号码</span><strong>{{ deviceChatStats.participants }}</strong></div><div><span>互聊配对</span><strong>{{ deviceChatStats.pairs }}</strong></div><div><span>发送消息</span><strong>{{ deviceChatStats.messages }}</strong></div><div><span>进行中会话</span><strong>{{ deviceChatStats.activeSessions }}</strong></div></div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 最近消息 -->
    <el-row :gutter="20" style="margin-top: 20px">
      <el-col :span="24">
        <el-card style="margin-bottom:20px">
          <!-- 协议服状态 -->
          <div style="display:flex;align-items:center;gap:10px;"
            v-if="protocolStatus && protocolStatus.last_heartbeat && protocolStatus.last_heartbeat !== '0001-01-01T00:00:00Z'">
            <span>协议服状态：</span>
            <el-tag :type="protocolStatus.is_alive ? 'success' : 'danger'" size="large" effect="dark">
              {{ protocolStatus.is_alive ? '🟢 正常运行' : '🔴 异常/失联' }}
            </el-tag>
            <span v-if="protocolStatus.is_alive" style="color:#999;font-size:13px;">
              内存占用: {{ protocolStatus.memory_rss_mb?.toFixed(1) || 0 }} MB
            </span>
            <span v-else style="color:#f56c6c;font-size:13px;">
              {{ protocolStatus.elapsed_seconds > 0 ? `已失联 ${Math.floor(protocolStatus.elapsed_seconds)} 秒` : '' }}
            </span>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { ElMessage } from 'element-plus'
import { Download, DataLine, Platform, Warning, SwitchButton } from '@element-plus/icons-vue'
import dayjs from 'dayjs'
import api from '@/api'

const protocolStatus = ref({ is_alive: false })

const fetchProtocolStatus = async () => {
  try {
    const res = await api.get('/system/protocol-status')
    if (res.code === 0) {
      protocolStatus.value = res.data
    }
  } catch (e) { }
}



// ============ 统计卡片 ============
const stats = ref([
  { title: '总账号', value: 0, icon: DataLine, color: '#409eff' },
  { title: '在线账号', value: 0, icon: DataLine, color: '#67c23a' },
  { title: '离线账号', value: 0, icon: SwitchButton, color: '#909399' },
  { title: '封禁账号', value: 0, icon: Warning, color: '#f56c6c' }
])

const recentMessages = ref([])
const registrationStats = ref([])
const registrationSuccessTotal = ref(0)
const selectedRegistrationCountry = ref('')
const cloudPhoneStats = ref({ containers: 0, devices: 0, poweredOn: 0, agentOnline: 0, numbers: 0, validNumbers: 0 })
const deviceChatStats = ref({ tasks: 0, participants: 0, pairs: 0, messages: 0, activeSessions: 0, status: '未创建' })
const registrationCountries = computed(() => [...new Set(registrationStats.value.map(item => item.country).filter(Boolean))])
const filteredRegistrationStats = computed(() => selectedRegistrationCountry.value ? registrationStats.value.filter(item => item.country === selectedRegistrationCountry.value) : registrationStats.value)
const maxRegistrationCount = computed(() => Math.max(1, ...filteredRegistrationStats.value.map(item => Number(item.count || 0))))
const barWidth = count => Math.max(4, Math.round(Number(count || 0) / maxRegistrationCount.value * 100))
const deviceChatStatusLabel = computed(() => ({ running: '运行中', paused: '已暂停', stopped: '已停止', pending: '待启动', completed: '已完成' }[deviceChatStats.value.status] || deviceChatStats.value.status || '未创建'))
let intervalId = null
let intervalProtocol = null

// ============ 导出 ============
const exporting = ref(false)

const handleExportAccounts = async () => {
  exporting.value = true
  try {
    const res = await api.post('/whatsapp/accounts/export')
    if (res.code === 0) {
      const { content, filename, count } = res.data

      // Blob 下载（同源虚拟文件，download 属性必生效）
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename || 'accounts.txt'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      ElMessage.success(`已导出 ${count} 个账号`)
    } else {
      ElMessage.error(res.message || '导出失败')
    }
  } catch (error) {
    ElMessage.error('导出失败: ' + (error.message || ''))
  } finally {
    exporting.value = false
  }
}

// ============ 状态映射 ============
const getStatusType = (status) => {
  const map = {
    sent: '',
    delivered: 'success',
    read: 'success',
    failed: 'danger',
    received: 'info'
  }
  return map[status] || ''
}

const getStatusLabel = (status) => {
  const map = {
    sent: '已发送',
    delivered: '已送达',
    read: '已读',
    failed: '失败',
    received: '已接收'
  }
  return map[status] || status
}

// ============ 数据获取 ============
const fetchData = async () => {
  try {
    // 1. 获取统计数据
    const statsRes = await api.get('/dashboard/stats')
    if (statsRes.code === 0) {
      stats.value[0].value = statsRes.data.total || 0
      stats.value[1].value = statsRes.data.online || 0
      stats.value[2].value = statsRes.data.offline || 0
      stats.value[3].value = statsRes.data.banned || 0
      registrationStats.value = statsRes.data.registrationSuccessStats || []
      registrationSuccessTotal.value = statsRes.data.registrationSuccessTotal || 0
      cloudPhoneStats.value = { ...cloudPhoneStats.value, ...(statsRes.data.cloudPhone || {}) }
      deviceChatStats.value = { ...deviceChatStats.value, ...(statsRes.data.deviceChat || {}) }
    }

    // 2. 获取最近消息
    const msgRes = await api.get('/whatsapp/messages/get', {
      params: { page: 1, page_size: 10 }
    })
    if (msgRes.code === 0) {
      let msgs = msgRes.data
      if (msgs && msgs.data && Array.isArray(msgs.data)) {
        msgs = msgs.data
      }
      recentMessages.value = msgs || []
    }
  } catch (error) {
    console.error('获取数据失败:', error)
  }
}

// ============ 生命周期 ============
onMounted(() => {
  fetchData()
  intervalId = setInterval(fetchData, 30000)

  fetchProtocolStatus()
  intervalProtocol = setInterval(fetchProtocolStatus, 10000)
})

onBeforeUnmount(() => {
  if (intervalId) {
    clearInterval(intervalId)
    intervalId = null
  }
  if (intervalProtocol) {
    clearInterval(intervalProtocol)
    intervalId = null
  }
})
</script>

<style scoped>
.stat-card {
  border-radius: 12px;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-icon {
  width: 56px;
  height: 56px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  flex-shrink: 0;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  color: #333;
  line-height: 1.2;
}

.stat-title {
  color: #999;
  font-size: 14px;
  margin-top: 4px;
}

.dashboard-card { border-radius: 12px; min-height: 190px; }
.card-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; margin-bottom:18px; }
.card-heading h3 { margin:0 0 5px; font-size:16px; color:#303133; }
.card-heading p { margin:0; color:#909399; font-size:12px; }
.card-icon { font-size:28px; color:#409eff; }
.chart-total { color:#909399; font-size:13px; margin-bottom:16px; }
.chart-total strong { color:#303133; font-size:24px; margin-left:8px; }
.bar-chart { display:flex; flex-direction:column; gap:13px; max-height:245px; overflow:auto; padding-right:4px; }
.bar-label { display:flex; justify-content:space-between; margin-bottom:5px; color:#606266; font-size:13px; }
.bar-label strong { color:#303133; }
.bar-track { height:10px; border-radius:6px; background:#edf2f7; overflow:hidden; }
.bar-fill { height:100%; min-width:4px; border-radius:6px; background:linear-gradient(90deg,#5b8ff9,#36cfc9); transition:width .25s ease; }
.metric-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:18px 10px; }
.metric-grid div { display:flex; flex-direction:column; gap:4px; }
.metric-grid strong { font-size:24px; line-height:1; color:#303133; }
.metric-grid span, .chat-metrics span { color:#909399; font-size:12px; }
.chat-metrics { display:grid; grid-template-columns:repeat(5,1fr); gap:16px; }
.chat-metrics div { padding:14px 18px; border-radius:10px; background:#f7f9fc; display:flex; flex-direction:column; gap:7px; }
.chat-metrics strong { font-size:24px; color:#303133; }
@media (max-width: 900px) { .metric-grid { grid-template-columns:repeat(2,1fr); }.chat-metrics { grid-template-columns:repeat(2,1fr); } }
</style>
