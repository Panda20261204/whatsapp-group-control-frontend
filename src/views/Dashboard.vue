<template>
  <div class="dashboard">
    <!-- 工具栏 -->
    <div class="dashboard-toolbar">
      <div><span class="eyebrow">CLOUD PHONE CENTER</span><h2>云手机统计</h2><p>实时查看容器、设备、适配器与 WS 号码状态</p></div>
      <el-button type="primary" :loading="dashboardLoading" @click="fetchData"><el-icon><Refresh /></el-icon>刷新统计</el-button>
    </div>

    <!-- 统计卡片 -->
    <el-row :gutter="20">
      <el-col :span="6" v-for="stat in cloudSummaryCards" :key="stat.title">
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
      <el-col :span="24">
        <el-card class="dashboard-card">
          <div class="card-heading"><div><h3>云手机容量</h3><p>在线容量与可用配额</p></div><el-icon class="card-icon cloud-icon"><Platform /></el-icon></div>
          <div class="capacity-grid">
            <div class="capacity-highlight"><strong>{{ cloudPhoneStats.onlineCapacity }}/{{ cloudPhoneStats.capacityLimit }}</strong><span>在线容量</span><el-progress :percentage="capacityPercent" :show-text="false" status="success" /></div>
            <div class="capacity-highlight available-capacity"><strong>{{ availableCapacityUsed }}/{{ availableCapacityTotal }}</strong><span>已用容量 / 总容量</span><el-progress :percentage="availableCapacityPercent" :show-text="false" status="success" /></div>
          </div>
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

    <el-row :gutter="20" style="margin-top:20px">
      <el-col :span="24">
        <el-card class="dashboard-card registration-chart-card">
          <div class="card-heading"><div><h3>注册成功统计</h3><p>按国家、号段查看真机注册成功数量</p></div><div class="chart-actions"><el-tag type="success" effect="plain">动态排名</el-tag><el-select v-model="selectedRegistrationCountry" clearable placeholder="全部国家" style="width:140px"><el-option v-for="country in registrationCountries" :key="country" :label="country" :value="country" /></el-select></div></div>
          <div class="chart-total">成功注册总数 <strong>{{ registrationSuccessTotal }}</strong></div>
          <div v-if="filteredRegistrationStats.length" class="bar-chart">
            <div v-for="(item, index) in registrationChartItems" :key="`${item.country}-${item.ddd || 'all'}`" class="bar-item"><div class="bar-label"><span><i>{{ index + 1 }}</i>{{ item.country }}<template v-if="item.ddd"> · {{ item.ddd }}号段</template></span><strong>{{ item.count }}</strong></div><div class="bar-track"><div class="bar-fill" :style="{ width: `${barWidth(item.count)}%`, transitionDelay: `${index * 35}ms` }"></div></div></div>
          </div>
          <el-empty v-else description="暂无注册成功数据" :image-size="70" />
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
import { DataLine, Platform, Refresh, SwitchButton, Warning } from '@element-plus/icons-vue'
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
const registrationStats = ref([])
const registrationSuccessTotal = ref(0)
const selectedRegistrationCountry = ref('')
const cloudPhoneStats = ref({ containers: 0, devices: 0, poweredOn: 0, poweredOff: 0, agentOnline: 0, agentOffline: 0, numbers: 0, validNumbers: 0, unregistered: 0, registering: 0, birthdaySelect: 0, parentalLink: 0, banned: 0, pendingReview: 0, inReview: 0, muted: 0, loggedOut: 0, abnormal: 0, onlineCapacity: 0, capacityLimit: 0, availableSlots: 0 })
const deviceChatStats = ref({ tasks: 0, participants: 0, pairs: 0, messages: 0, activeSessions: 0, status: '未创建' })
const dashboardLoading = ref(false)
const cloudSummaryCards = computed(() => [
  { title: '容器总数', value: cloudPhoneStats.value.containers, icon: Platform, color: 'linear-gradient(135deg,#5b8ff9,#396afc)' },
  { title: '设备总数', value: cloudPhoneStats.value.devices, icon: DataLine, color: 'linear-gradient(135deg,#36cfc9,#13a8a8)' },
  { title: '已开机', value: cloudPhoneStats.value.poweredOn, icon: SwitchButton, color: 'linear-gradient(135deg,#67c23a,#3da35d)' },
  { title: '适配器在线', value: cloudPhoneStats.value.agentOnline, icon: DataLine, color: 'linear-gradient(135deg,#8b7cf6,#6956d8)' },
  { title: 'WS号码', value: cloudPhoneStats.value.numbers, icon: DataLine, color: 'linear-gradient(135deg,#f6bd16,#e69b00)' },
  { title: '未注册号码', value: cloudPhoneStats.value.unregistered, icon: SwitchButton, color: 'linear-gradient(135deg,#909399,#626a73)' },
  { title: '注册中号码', value: cloudPhoneStats.value.registering, icon: SwitchButton, color: 'linear-gradient(135deg,#409eff,#2b7cd3)' },
  { title: '选择生日号码', value: cloudPhoneStats.value.birthdaySelect, icon: SwitchButton, color: 'linear-gradient(135deg,#60a5fa,#3b82f6)' },
  { title: '家长关联号码', value: cloudPhoneStats.value.parentalLink, icon: DataLine, color: 'linear-gradient(135deg,#38bdf8,#0284c7)' },
  { title: '有效号码', value: cloudPhoneStats.value.validNumbers, icon: DataLine, color: 'linear-gradient(135deg,#20c997,#0ca678)' },
  { title: '登出号码', value: cloudPhoneStats.value.loggedOut, icon: SwitchButton, color: 'linear-gradient(135deg,#94a3b8,#64748b)' },
  { title: '封禁号码', value: cloudPhoneStats.value.banned, icon: Warning, color: 'linear-gradient(135deg,#f56c6c,#d9363e)' },
  { title: '待审核号码', value: cloudPhoneStats.value.pendingReview, icon: Warning, color: 'linear-gradient(135deg,#f97316,#ea580c)' },
  { title: '审核中号码', value: cloudPhoneStats.value.inReview, icon: Warning, color: 'linear-gradient(135deg,#f43f5e,#be123c)' },
  { title: '禁言号码', value: cloudPhoneStats.value.muted, icon: Warning, color: 'linear-gradient(135deg,#f59e0b,#d97706)' },
  { title: '异常号码', value: cloudPhoneStats.value.abnormal, icon: Warning, color: 'linear-gradient(135deg,#fb7185,#e11d48)' }
])
const registrationCountries = computed(() => [...new Set(registrationStats.value.map(item => item.country).filter(Boolean))])
const filteredRegistrationStats = computed(() => selectedRegistrationCountry.value ? registrationStats.value.filter(item => item.country === selectedRegistrationCountry.value) : registrationStats.value)
const registrationChartItems = computed(() => {
  if (selectedRegistrationCountry.value) return [...filteredRegistrationStats.value].sort((a, b) => Number(b.count || 0) - Number(a.count || 0)).slice(0, 10)
  const grouped = new Map()
  filteredRegistrationStats.value.forEach(item => grouped.set(item.country, (grouped.get(item.country) || 0) + Number(item.count || 0)))
  return [...grouped.entries()].map(([country, count]) => ({ country, count })).sort((a, b) => b.count - a.count).slice(0, 10)
})
const maxRegistrationCount = computed(() => Math.max(1, ...registrationChartItems.value.map(item => Number(item.count || 0))))
const barWidth = count => Math.max(4, Math.round(Number(count || 0) / maxRegistrationCount.value * 100))
const capacityPercent = computed(() => cloudPhoneStats.value.capacityLimit ? Math.min(100, Math.round(cloudPhoneStats.value.onlineCapacity / cloudPhoneStats.value.capacityLimit * 100)) : 0)
const availableCapacityUsed = computed(() => Number(cloudPhoneStats.value.devices || 0))
const availableCapacityTotal = computed(() => availableCapacityUsed.value + Number(cloudPhoneStats.value.availableSlots || 0))
const availableCapacityPercent = computed(() => availableCapacityTotal.value ? Math.min(100, Math.round(availableCapacityUsed.value / availableCapacityTotal.value * 100)) : 0)
const deviceChatStatusLabel = computed(() => ({ running: '运行中', paused: '已暂停', stopped: '已停止', pending: '待启动', completed: '已完成' }[deviceChatStats.value.status] || deviceChatStats.value.status || '未创建'))
let intervalId = null
let intervalProtocol = null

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
  dashboardLoading.value = true
  try {
    // 1. 获取统计数据
    const statsRes = await api.get('/dashboard/stats')
    if (statsRes.code === 0) {
      registrationStats.value = statsRes.data.registrationSuccessStats || []
      registrationSuccessTotal.value = statsRes.data.registrationSuccessTotal || 0
      cloudPhoneStats.value = { ...cloudPhoneStats.value, ...(statsRes.data.cloudPhone || {}) }
      deviceChatStats.value = { ...deviceChatStats.value, ...(statsRes.data.deviceChat || {}) }
    }

  } catch (error) {
    console.error('获取仪表盘数据失败:', error)
  } finally {
    dashboardLoading.value = false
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
  border: 0;
  overflow: hidden;
  animation: rise-in .45s ease both;
  transition: transform .25s ease, box-shadow .25s ease;
}
.stat-card:hover { transform: translateY(-4px); box-shadow: 0 12px 28px rgba(48,80,140,.14); }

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

.dashboard-toolbar { display:flex; justify-content:space-between; align-items:center; margin-bottom:20px; padding:4px 2px; }
.dashboard-toolbar h2 { margin:3px 0 4px; font-size:24px; color:#1f2d3d; }
.dashboard-toolbar p { margin:0; color:#909399; font-size:13px; }
.eyebrow { color:#5b8ff9; font-size:10px; letter-spacing:2px; font-weight:700; }
.dashboard-card { border-radius: 14px; min-height: 190px; border:0; box-shadow:0 6px 22px rgba(31,45,61,.06); transition:transform .25s ease, box-shadow .25s ease; }
.dashboard-card:hover { transform:translateY(-2px); box-shadow:0 12px 30px rgba(31,45,61,.1); }
.card-heading { display:flex; align-items:flex-start; justify-content:space-between; gap:16px; margin-bottom:18px; }
.card-heading h3 { margin:0 0 5px; font-size:16px; color:#303133; }
.card-heading p { margin:0; color:#909399; font-size:12px; }
.card-icon { font-size:28px; color:#409eff; }
.chart-actions { display:flex; align-items:center; gap:10px; }
.chart-total { color:#909399; font-size:13px; margin-bottom:16px; }
.chart-total strong { color:#303133; font-size:24px; margin-left:8px; }
.bar-chart { display:flex; flex-direction:column; gap:13px; max-height:245px; overflow:auto; padding-right:4px; }
.bar-label { display:flex; justify-content:space-between; margin-bottom:5px; color:#606266; font-size:13px; }
.bar-label strong { color:#303133; }
.bar-label i { display:inline-flex; width:22px; height:22px; align-items:center; justify-content:center; margin-right:8px; border-radius:50%; background:#edf3ff; color:#5b8ff9; font-style:normal; font-size:11px; }
.bar-track { height:10px; border-radius:6px; background:#edf2f7; overflow:hidden; }
.bar-fill { height:100%; min-width:4px; border-radius:6px; background:linear-gradient(90deg,#5b8ff9,#36cfc9); transition:width .25s ease; }
.capacity-highlight { padding:14px 16px; border-radius:10px; background:linear-gradient(135deg,#f0f6ff,#f4fffb); }
.capacity-highlight strong { display:block; font-size:28px; color:#303133; }
.capacity-highlight span { display:block; margin:4px 0 12px; color:#909399; font-size:12px; }
.capacity-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px; }
.capacity-row { display:flex; justify-content:space-between; margin-top:17px; color:#909399; font-size:13px; }
.capacity-row strong { color:#303133; font-size:18px; }
.chat-metrics span { color:#909399; font-size:12px; }
.chat-metrics { display:grid; grid-template-columns:repeat(5,1fr); gap:16px; }
.chat-metrics div { padding:14px 18px; border-radius:10px; background:#f7f9fc; display:flex; flex-direction:column; gap:7px; }
.chat-metrics strong { font-size:24px; color:#303133; }
@media (max-width: 900px) { .metric-grid { grid-template-columns:repeat(2,1fr); }.chat-metrics { grid-template-columns:repeat(2,1fr); } }
@keyframes rise-in { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:translateY(0); } }
@media (max-width: 650px) { .capacity-grid { grid-template-columns:1fr; } }
</style>
