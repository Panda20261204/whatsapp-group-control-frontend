<template>
  <div class="devices-page">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div>
          <h3>云手机管理</h3>
          <p>管理现有容器中的云手机及其运行状态</p>
        </div>
        <div class="toolbar-actions">
          <el-button @click="refreshCurrent"><el-icon><Refresh /></el-icon>刷新</el-button>
        </div>
      </div>
    </el-card>

    <el-card class="page-tabs">
      <div class="management-split">
        <aside class="group-panel">
          <div class="group-panel-title"><span>容器编号</span><el-button link type="primary" @click="openAddContainer"><el-icon><Plus /></el-icon>新增</el-button></div>
          <button class="group-item" :class="{ active: !deviceFilters.containerNumber }" @click="selectContainer('')"><span><el-icon><Folder /></el-icon>全部容器</span><b>{{ containerGroups.length }}</b></button>
          <button v-for="item in containerGroups" :key="item.name" class="group-item" :class="{ active: deviceFilters.containerNumber === item.name }" @click="selectContainer(item.name)">
            <span class="group-item-main"><el-icon><Folder /></el-icon><span><strong>{{ item.name }}</strong><small v-if="item.onlineLimit > 0" class="container-capacity">在线 {{ item.onlineCount }}/{{ item.onlineLimit }} · 剩余 {{ item.availableSlots }}</small></span></span>
            <span class="group-item-side"><b>{{ item.count }}</b><el-button link size="small" title="创建设备" aria-label="创建设备" :disabled="item.availableSlots <= 0" @click.stop="openCreateDevices(item)"><el-icon><Plus /></el-icon></el-button><el-button link size="small" title="编辑容器" aria-label="编辑容器" @click.stop="openEditContainer(item)"><el-icon><Edit /></el-icon></el-button></span>
          </button>
        </aside>
        <main class="management-main">
          <div class="filters">
            <el-input v-model="deviceFilters.serialNumber" placeholder="搜索序列号" clearable />
            <el-input v-model="deviceFilters.wsNumber" placeholder="搜索 WS 号码" clearable />
            <el-select v-model="deviceFilters.wsStatus" placeholder="WS状态" clearable>
              <el-option label="未注册" value="unregistered" /><el-option label="正常" value="normal" /><el-option label="封禁" value="banned" /><el-option label="禁言" value="muted" />
            </el-select>
            <el-select v-model="deviceFilters.deviceStatus" placeholder="设备状态" clearable>
              <el-option label="已开机" value="online" /><el-option label="已关机" value="offline" />
            </el-select>
            <el-select v-model="deviceFilters.webStatus" placeholder="网页状态" clearable>
              <el-option label="已关联" value="linked" /><el-option label="未关联" value="unlinked" />
            </el-select>
            <el-button type="primary" @click="fetchDevices">查询</el-button>
            <el-button type="danger" :disabled="!bannedSelectedDevices.length || !deviceFilters.containerNumber" @click="deleteBannedDevices">批量删除封禁</el-button>
          </div>
          <el-table :data="devices" v-loading="loading" @selection-change="selectedDevices = $event">
            <el-table-column type="selection" width="48" />
            <el-table-column prop="serialNumber" label="序列号" min-width="180" />
            <el-table-column prop="containerNumber" label="容器编号" min-width="130" />
            <el-table-column label="代理分组" min-width="140"><template #default="{ row }"><span>{{ containerByNumber(row.containerNumber)?.proxyGroups?.[0] || '-' }}</span></template></el-table-column>
            <el-table-column prop="wsNumber" label="WS号码" min-width="150"><template #default="{row}">{{ row.wsNumber || '-' }}</template></el-table-column>
            <el-table-column prop="wsStatus" label="WS状态" width="100"><template #default="{ row }"><el-tag :type="row.wsStatus === 'banned' ? 'danger' : row.wsStatus === 'muted' ? 'warning' : row.wsStatus === 'unregistered' ? 'info' : 'success'">{{ row.wsStatus === 'banned' ? '封禁' : row.wsStatus === 'muted' ? '禁言' : row.wsStatus === 'unregistered' ? '未注册' : '正常' }}</el-tag></template></el-table-column>
            <el-table-column prop="deviceStatus" label="设备状态" width="110"><template #default="{ row }"><el-tag :type="row.deviceStatus === 'online' ? 'success' : 'info'">{{ row.deviceStatus === 'online' ? '已开机' : '已关机' }}</el-tag></template></el-table-column>
            <el-table-column prop="webStatus" label="网页状态" width="100"><template #default="{ row }"><el-tag :type="row.webStatus === 'linked' ? 'success' : 'info'">{{ row.webStatus === 'linked' ? '已关联' : '未关联' }}</el-tag></template></el-table-column>
            <el-table-column label="操作" width="220" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="togglePower(row)">{{ row.deviceStatus === 'online' ? '关机' : '开机' }}</el-button><el-button link type="success" :disabled="!canSendMessage(row)" @click="openMessage(row)">发消息</el-button></template></el-table-column>
          </el-table>
          <div class="pager"><el-pagination v-model:current-page="devicePage" v-model:page-size="devicePageSize" :total="deviceTotal" layout="total, prev, pager, next" @current-change="fetchDevices" /></div>
        </main>
      </div>
    </el-card>

    <el-dialog v-model="addVisible" title="新增容器" width="520px">
      <el-form :model="addForm" label-width="90px">
        <el-form-item label="设备类型" required><el-select v-model="addForm.deviceType" style="width:100%"><el-option label="安卓（容器编号从 1001 开始）" value="android" /><el-option label="iOS（容器编号从 2001 开始）" value="ios" /></el-select></el-form-item>
        <el-form-item label="Provider" required><el-input v-model="addForm.provider" placeholder="请输入云手机平台 Provider" /></el-form-item>
        <el-form-item label="代理分组" required><el-select v-model="addForm.proxyGroup" placeholder="请选择代理分组" style="width:100%"><el-option v-for="item in proxyGroups" :key="item.name" :label="`${item.name}（${item.count}个）`" :value="item.name" /></el-select></el-form-item>
      </el-form>
      <template #footer><el-button @click="addVisible = false">取消</el-button><el-button type="primary" :loading="addLoading" @click="addContainer">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="createDeviceVisible" title="创建设备" width="440px">
      <el-form label-width="100px">
        <el-form-item label="容器编号"><span>{{ createDeviceForm.containerNumber || '-' }}</span></el-form-item>
        <el-form-item label="剩余容量"><span>{{ createDeviceForm.availableSlots }}</span></el-form-item>
        <el-form-item label="创建数量" required><el-input-number v-model="createDeviceForm.count" :min="1" :max="Math.max(1, createDeviceForm.availableSlots)" :disabled="createDeviceForm.availableSlots <= 0" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="createDeviceVisible = false">取消</el-button><el-button type="primary" :loading="createDeviceLoading" :disabled="createDeviceForm.availableSlots <= 0" @click="createDevices">创建</el-button></template>
    </el-dialog>

    <el-dialog v-model="editVisible" title="编辑容器" width="520px">
      <el-form :model="editForm" label-width="90px">
        <el-form-item label="容器编号"><span>{{ editingContainer?.containerNumber || '-' }}</span></el-form-item>
        <el-form-item label="Provider" required><el-input v-model="editForm.provider" placeholder="请输入云手机平台 Provider" /></el-form-item>
        <el-form-item label="代理分组">
          <el-select v-model="editForm.proxyGroup" placeholder="请选择代理分组" style="width:100%">
            <el-option v-for="item in proxyGroups" :key="item.name" :label="`${item.name}（${item.count}个）`" :value="item.name" />
          </el-select>
          <div class="form-tip">保存后，容器内账号会在该代理分组内按代理使用次数平均分配。</div>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="editVisible = false">取消</el-button><el-button type="primary" :loading="editLoading" @click="updateContainer">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="messageVisible" title="向云手机发消息" width="520px">
      <el-form :model="messageForm" label-width="90px">
        <el-form-item label="设备序列号"><span>{{ messageDevice?.serialNumber || '-' }}</span></el-form-item>
        <el-form-item label="发送号码"><span>{{ messageDevice?.wsNumber || '-' }}</span></el-form-item>
        <el-form-item label="接收号码" required><el-input v-model="messageForm.receiverNumber" placeholder="请输入 WhatsApp 接收号码" /></el-form-item>
        <el-form-item label="消息内容" required><el-input v-model="messageForm.content" type="textarea" :rows="4" placeholder="请输入文本消息" /></el-form-item>
        <div v-if="messageLoading" class="receipt-countdown">消息已下发，等待云手机异步回执：{{ messageReceiptCountdown }} 秒</div>
      </el-form>
      <template #footer><el-button :disabled="messageLoading" @click="messageVisible = false">取消</el-button><el-button type="primary" :loading="messageLoading" @click="sendMessage">发送</el-button></template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="注册详情" width="1100px"><el-table :data="details" v-loading="detailLoading"><el-table-column prop="id" label="ID" width="220" show-overflow-tooltip /><el-table-column prop="deviceSerial" label="设备序列号" width="180" /><el-table-column prop="number" label="号码" width="150" /><el-table-column prop="otp" label="OTP" width="100" /><el-table-column prop="otpTime" label="OTP时间" width="170" /><el-table-column prop="currentStep" label="当前步骤" width="110" /><el-table-column prop="errorMessage" label="错误描述" min-width="180" /><el-table-column prop="status" label="状态" width="100"><template #default="{ row }"><el-tag>{{ detailLabel(row.status) }}</el-tag></template></el-table-column></el-table></el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Edit, Folder, Plus, Refresh } from '@element-plus/icons-vue'
import api from '@/api'

const loading = ref(false); const detailLoading = ref(false)
const devices = ref([]); const selectedDevices = ref([]); const deviceTotal = ref(0); const devicePage = ref(1); const devicePageSize = ref(20); const containers = ref([]); const proxyGroups = ref([])
const details = ref([]); const detailVisible = ref(false); const addVisible = ref(false); const addLoading = ref(false); const createDeviceVisible = ref(false); const createDeviceLoading = ref(false); const editVisible = ref(false); const editLoading = ref(false); const editingContainer = ref(null)
const messageVisible = ref(false); const messageLoading = ref(false); const messageReceiptCountdown = ref(0); const messageDevice = ref(null); const messageForm = reactive({ receiverNumber: '', content: '' })
const deviceFilters = reactive({ serialNumber: '', containerNumber: '', wsNumber: '', wsStatus: '', deviceStatus: '', webStatus: '' })
const addForm = reactive({ deviceType: 'android', provider: '', proxyGroup: '' })
const createDeviceForm = reactive({ containerNumber: '', availableSlots: 0, count: 1 })
const editForm = reactive({ provider: '', proxyGroup: '' })
const containerGroups = computed(() => { const groups = new Map(containers.value.map(item => [item.containerNumber, { name: item.containerNumber, provider: item.provider || '', count: 0, proxyGroups: item.proxyGroups || [], onlineCount: item.onlineCount || 0, onlineLimit: item.onlineLimit || 0, availableSlots: item.availableSlots || 0 }])); devices.value.forEach(item => { if (item.containerNumber) { const group = groups.get(item.containerNumber) || { name: item.containerNumber, provider: item.provider || '', count: 0, proxyGroups: [], onlineCount: 0, onlineLimit: 0, availableSlots: 0 }; group.count += 1; groups.set(item.containerNumber, group) } }); return [...groups.values()] })
const containerByNumber = number => containers.value.find(item => item.containerNumber === number) || containerGroups.value.find(item => item.name === number)
const bannedSelectedDevices = computed(() => selectedDevices.value.filter(item => item.wsStatus === 'banned'))

const fetchDevices = async () => { loading.value = true; try { const res = await api.get('/devices/list', { params: { ...deviceFilters, page: devicePage.value, page_size: devicePageSize.value } }); devices.value = res.data.data || []; deviceTotal.value = res.data.total || 0 } catch (e) { ElMessage.error(e.message || '获取设备失败') } finally { loading.value = false } }
const fetchContainers = async () => { try { const res = await api.get('/containers/list'); containers.value = res.data || [] } catch (e) { ElMessage.error(e.message || '获取容器失败') } }
const fetchProxyGroups = async () => { try { const res = await api.get('/proxies/groups'); proxyGroups.value = res.data || [] } catch (e) { ElMessage.error(e.message || '获取代理分组失败') } }
const refreshCurrent = () => fetchDevices()
const selectContainer = value => { deviceFilters.containerNumber = value; devicePage.value = 1; fetchDevices() }
const openAddContainer = async () => { addForm.deviceType = 'android'; addForm.provider = ''; addForm.proxyGroup = ''; await fetchProxyGroups(); addVisible.value = true }
const addContainer = async () => { if (!addForm.deviceType || !addForm.provider.trim() || !addForm.proxyGroup) { ElMessage.warning('请填写 Provider 并选择设备类型和代理分组'); return } addLoading.value = true; try { const res = await api.post('/containers/add', { ...addForm, provider: addForm.provider.trim() }); ElMessage.success(`容器已新增，编号 ${res.data?.containerNumber || ''}`); addVisible.value = false; await fetchContainers() } catch (e) { ElMessage.error(e.message || '新增容器失败') } finally { addLoading.value = false } }
const openCreateDevices = item => { createDeviceForm.containerNumber = item.containerNumber || item.name; createDeviceForm.availableSlots = Number(item.availableSlots || 0); createDeviceForm.count = createDeviceForm.availableSlots > 0 ? 1 : 0; createDeviceVisible.value = true }
const createDevices = async () => { const count = Number(createDeviceForm.count); if (!createDeviceForm.containerNumber || count < 1 || count > createDeviceForm.availableSlots) { ElMessage.warning(`创建数量必须在 1-${createDeviceForm.availableSlots} 之间`); return } createDeviceLoading.value = true; try { const res = await api.post(`/containers/${encodeURIComponent(createDeviceForm.containerNumber)}/devices`, { count }); ElMessage.success(`已提交创建设备请求（${res.data?.count || count} 台）`); createDeviceVisible.value = false; await fetchContainers(); await fetchDevices() } catch (e) { ElMessage.error(e.message || '创建设备失败') } finally { createDeviceLoading.value = false } }
const openEditContainer = async item => { const number = item.containerNumber || item.name; editingContainer.value = { ...item, containerNumber: number }; editForm.provider = item.provider || ''; editForm.proxyGroup = item.proxyGroups?.[0] || containerByNumber(number)?.proxyGroups?.[0] || ''; await fetchProxyGroups(); editVisible.value = true }
const updateContainer = async () => { if (!editingContainer.value?.containerNumber || !editForm.provider.trim() || !editForm.proxyGroup) { ElMessage.warning('请填写 Provider 并选择代理分组'); return } editLoading.value = true; try { const number = editingContainer.value.containerNumber; const res = await api.put(`/containers/${encodeURIComponent(number)}`, { provider: editForm.provider.trim(), proxyGroups: [editForm.proxyGroup] }); ElMessage.success(`容器 ${number} 已更新，已重新分配 ${res.data?.assigned || 0} 个账号代理`); editVisible.value = false; await fetchContainers(); await fetchDevices() } catch (e) { ElMessage.error(e.message || '更新容器失败') } finally { editLoading.value = false } }
const togglePower = async row => { try { await api.put(`/devices/${row.id}/power`, null, { params: { status: row.deviceStatus === 'online' ? 'offline' : 'online' } }); ElMessage.success('设备命令已发布'); fetchDevices() } catch (e) { ElMessage.error(e.message || '发布设备命令失败') } }
const canSendMessage = row => Boolean(row.wsNumber && row.deviceStatus === 'online')
const openMessage = row => { messageDevice.value = row; messageForm.receiverNumber = ''; messageForm.content = ''; messageVisible.value = true }
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const waitForMessageReceipt = async messageId => { for (let i = 0; i < 120; i += 1) { messageReceiptCountdown.value = Math.max(0, 60 - Math.floor(i / 2)); try { const res = await api.get(`/devices/messages/${encodeURIComponent(messageId)}/status`); const receipt = res.data || {}; if (receipt.status === 'sent' || receipt.status === 'failed') return receipt } catch (e) { if (e?.response?.status !== 404) throw e } await sleep(500) } messageReceiptCountdown.value = 0; return { status: 'timeout' } }
const sendMessage = async () => { if (!messageDevice.value || !messageForm.receiverNumber.trim() || !messageForm.content.trim()) { ElMessage.warning('请输入接收号码和消息内容'); return } messageLoading.value = true; messageReceiptCountdown.value = 60; try { const res = await api.post(`/devices/${messageDevice.value.id}/message`, { receiverNumber: messageForm.receiverNumber.trim(), content: messageForm.content.trim() }); const messageId = res.data?.messageId; if (!messageId) throw new Error('未获取到消息 ID'); const receipt = await waitForMessageReceipt(messageId); messageVisible.value = false; if (receipt.status === 'sent') await ElMessageBox.alert('云手机已确认消息发送成功。', '消息发送结果', { type: 'success', confirmButtonText: '确定' }); else if (receipt.status === 'failed') await ElMessageBox.alert(receipt.errorMessage || receipt.errorCode || '云手机发送失败', '消息发送结果', { type: 'error', confirmButtonText: '确定' }); else await ElMessageBox.alert('消息已下发，但 60 秒内未收到云手机回执，请稍后查看设备状态。', '消息发送结果', { type: 'warning', confirmButtonText: '确定' }) } catch (e) { ElMessage.error(e.message || '消息下发失败') } finally { messageLoading.value = false; messageReceiptCountdown.value = 0 } }
const deleteBannedDevices = async () => { if (!deviceFilters.containerNumber || !bannedSelectedDevices.value.length) { ElMessage.warning('请先选择容器和封禁设备'); return } try { await ElMessageBox.confirm(`确定向云手机下发删除选中的 ${bannedSelectedDevices.value.length} 台封禁云手机命令吗？`, '批量删除封禁设备', { type: 'warning', confirmButtonText: '下发删除', cancelButtonText: '取消' }); await api.post(`/containers/${encodeURIComponent(deviceFilters.containerNumber)}/devices/batch-delete`, { serialNumbers: bannedSelectedDevices.value.map(item => item.serialNumber) }); ElMessage.success('删除命令已发布，等待云手机确认后清理设备'); selectedDevices.value = []; await fetchDevices() } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '批量删除封禁设备失败') } }
const detailLabel = status => ({ queued: '队列中', in_progress: '进行中', completed: '已完成', failed: '失败' }[status] || status)
onMounted(async () => { await Promise.all([refreshCurrent(), fetchContainers(), fetchProxyGroups()]) })
</script>

<style scoped>
.devices-page { min-height:100%; }.page-card { margin-bottom:16px; }.page-toolbar { display:flex; align-items:center; justify-content:space-between; gap:20px; }.page-toolbar h3 { margin:0 0 6px; font-size:18px; }.page-toolbar p { margin:0; color:var(--muted,#9aa2af); font-size:13px; }.toolbar-actions { display:flex; gap:10px; }.page-tabs { margin-top:12px; }.management-split { display:flex; min-height:520px; }.group-panel { width:220px; flex:0 0 220px; border-right:1px solid var(--line,#e8ebf0); padding-right:14px; }.group-panel-title { display:flex; align-items:center; justify-content:space-between; padding:4px 8px 12px; font-weight:600; color:var(--ink,#303133); }.group-item { width:100%; border:0; background:transparent; display:flex; justify-content:space-between; align-items:center; padding:10px 12px; border-radius:8px; color:var(--ink,#303133); cursor:pointer; text-align:left; }.group-item-main { display:flex; align-items:center; gap:8px; min-width:0; }.group-item-main strong { display:block; }.container-capacity { display:block; margin-top:3px; color:var(--muted,#687083); font-size:11px; font-weight:400; white-space:nowrap; }.receipt-countdown { margin: 4px 0 0 90px; color: var(--primary,#409eff); font-size: 13px; }.group-item-side { display:flex; align-items:center; gap:4px; }.group-item-side .el-button { padding:2px; }.group-item b { color:var(--muted,#687083); font-size:12px; }.group-item:hover,.group-item.active { background:var(--primary-light,#ecf5ff); color:#409eff; }.management-main { flex:1; min-width:0; padding-left:18px; }.filters { display:flex; flex-wrap:wrap; gap:10px; margin-bottom:18px; }.filters .el-input { width:180px; }.filters .el-select { width:150px; }.pager { display:flex; justify-content:flex-end; margin-top:18px; }.form-tip { margin-top:6px; color:var(--muted,#9aa2af); font-size:12px; }:global(.dark) .group-panel { border-right-color:#353a45; }:global(.dark) .group-item { color:#e5e7eb; }:global(.dark) .group-item b { color:#aeb7c6; }:global(.dark) .group-item:hover { background:#2a303a; color:#ffffff; }:global(.dark) .group-item.active { background:#dbe8ff; color:#245dcc; }:global(.dark) .group-item.active .container-capacity { color:#4b6fb8; }:global(.dark) .group-panel-title { color:#f3f4f6; }@media(max-width:900px){.page-toolbar{align-items:flex-start;flex-direction:column}.toolbar-actions{width:100%;flex-wrap:wrap}.filters .el-input,.filters .el-select{width:100%}.management-split{display:block}.group-panel{width:auto;border-right:0;border-bottom:1px solid var(--line,#e8ebf0);padding:0 0 12px;margin-bottom:16px}.management-main{padding-left:0}}
</style>
