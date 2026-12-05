<template>
  <div class="devices-page">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div>
          <h3>云手机管理</h3>
          <p>选择云手机设备并创建 WhatsApp 号码注册任务</p>
        </div>
        <div class="toolbar-actions">
          <el-button v-if="activeTab === 'devices'" type="success" plain :disabled="selectedDevices.length === 0" @click="openCreateTask">
            <el-icon><VideoPlay /></el-icon> 创建注册任务
          </el-button>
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
            <span class="group-item-main"><el-icon><Folder /></el-icon>{{ item.name }}</span>
            <span class="group-item-side"><b>{{ item.count }}</b><el-button link size="small" title="编辑容器" aria-label="编辑容器" @click.stop="openEditContainer(item)"><el-icon><Edit /></el-icon></el-button></span>
          </button>
        </aside>
        <main class="management-main">
          <div class="filters">
            <el-input v-model="deviceFilters.serialNumber" placeholder="搜索序列号" clearable />
            <el-input v-model="deviceFilters.wsNumber" placeholder="搜索 WS 号码" clearable />
            <el-select v-model="deviceFilters.registrationStatus" placeholder="注册状态" clearable>
              <el-option label="已注册" value="registered" /><el-option label="未注册" value="unregistered" />
            </el-select>
            <el-select v-model="deviceFilters.deviceStatus" placeholder="设备状态" clearable>
              <el-option label="已开机" value="online" /><el-option label="已关机" value="offline" />
            </el-select>
            <el-select v-model="deviceFilters.webStatus" placeholder="网页状态" clearable>
              <el-option label="已关联" value="linked" /><el-option label="未关联" value="unlinked" />
            </el-select>
            <el-button type="primary" @click="fetchDevices">查询</el-button>
          </div>
          <el-table :data="devices" v-loading="loading" @selection-change="selectedDevices = $event">
            <el-table-column type="selection" width="52" />
            <el-table-column prop="serialNumber" label="序列号" min-width="180" />
            <el-table-column prop="containerNumber" label="容器编号" min-width="130" />
            <el-table-column label="代理分组" min-width="140"><template #default="{ row }"><span>{{ containerByNumber(row.containerNumber)?.proxyGroups?.[0] || '-' }}</span></template></el-table-column>
            <el-table-column prop="wsNumber" label="WS号码" min-width="150"><template #default="{row}">{{ row.wsNumber || '-' }}</template></el-table-column>
            <el-table-column prop="registrationStatus" label="注册状态" width="110"><template #default="{ row }"><el-tag :type="row.registrationStatus === 'registered' ? 'success' : 'info'">{{ row.registrationStatus === 'registered' ? '已注册' : '未注册' }}</el-tag></template></el-table-column>
            <el-table-column prop="deviceStatus" label="设备状态" width="110"><template #default="{ row }"><el-tag :type="row.deviceStatus === 'online' ? 'success' : 'info'">{{ row.deviceStatus === 'online' ? '已开机' : '已关机' }}</el-tag></template></el-table-column>
            <el-table-column prop="webStatus" label="网页状态" width="100"><template #default="{ row }"><el-tag :type="row.webStatus === 'linked' ? 'success' : 'info'">{{ row.webStatus === 'linked' ? '已关联' : '未关联' }}</el-tag></template></el-table-column>
            <el-table-column label="操作" width="250" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="togglePower(row)">{{ row.deviceStatus === 'online' ? '关机' : '开机' }}</el-button><el-button link type="warning" :disabled="row.registrationStatus !== 'registered' || row.webStatus === 'linked'" @click="webLink(row)">关联 WS</el-button><el-button link type="danger" @click="deleteDevice(row)">删除</el-button></template></el-table-column>
          </el-table>
          <div class="pager"><el-pagination v-model:current-page="devicePage" v-model:page-size="devicePageSize" :total="deviceTotal" layout="total, prev, pager, next" @current-change="fetchDevices" /></div>
        </main>
      </div>
    </el-card>

    <el-dialog v-model="addVisible" title="新增容器" width="520px">
      <el-form :model="addForm" label-width="90px">
        <el-form-item label="设备类型" required><el-select v-model="addForm.deviceType" style="width:100%"><el-option label="安卓（容器编号从 1001 开始）" value="android" /><el-option label="iOS（容器编号从 2001 开始）" value="ios" /></el-select></el-form-item>
        <el-form-item label="代理分组" required><el-select v-model="addForm.proxyGroup" placeholder="请选择代理分组" style="width:100%"><el-option v-for="item in proxyGroups" :key="item.name" :label="`${item.name}（${item.count}个）`" :value="item.name" /></el-select></el-form-item>
      </el-form>
      <template #footer><el-button @click="addVisible = false">取消</el-button><el-button type="primary" :loading="addLoading" @click="addContainer">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="editVisible" title="编辑容器" width="520px">
      <el-form :model="editForm" label-width="90px">
        <el-form-item label="容器编号"><span>{{ editingContainer?.containerNumber || '-' }}</span></el-form-item>
        <el-form-item label="代理分组">
          <el-select v-model="editForm.proxyGroup" placeholder="请选择代理分组" style="width:100%">
            <el-option v-for="item in proxyGroups" :key="item.name" :label="`${item.name}（${item.count}个）`" :value="item.name" />
          </el-select>
          <div class="form-tip">保存后，容器内账号会在该代理分组内按代理使用次数平均分配。</div>
        </el-form-item>
      </el-form>
      <template #footer><el-button @click="editVisible = false">取消</el-button><el-button type="primary" :loading="editLoading" @click="updateContainer">保存</el-button></template>
    </el-dialog>

    <el-dialog v-model="taskVisible" title="创建注册任务" width="620px">
      <el-form label-width="80px" class="ddd-form">
        <el-form-item label="注册平台"><el-select v-model="taskPlatform" style="width:100%" @change="refreshDDD"><el-option v-for="item in platforms" :key="item.code" :label="item.name" :value="item.code" /></el-select></el-form-item>
        <template v-if="dddSupported">
        <el-form-item label="DDD 区号">
          <el-checkbox-group v-model="taskDDD">
            <el-checkbox v-for="item in dddOptions" :key="item" :label="item">{{ item }}</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
        <el-button link type="primary" @click="taskDDD = [...dddOptions]">全选</el-button>
        <el-button link @click="taskDDD = []">清空</el-button>
        </template>
      </el-form>
      <template #footer><el-button @click="taskVisible = false">取消</el-button><el-button type="primary" :disabled="dddSupported && taskDDD.length === 0" @click="createTask">创建任务</el-button></template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="注册详情" width="1100px"><el-table :data="details" v-loading="detailLoading"><el-table-column prop="id" label="ID" width="220" show-overflow-tooltip /><el-table-column prop="deviceSerial" label="设备序列号" width="180" /><el-table-column prop="number" label="号码" width="150" /><el-table-column prop="otp" label="OTP" width="100" /><el-table-column prop="otpTime" label="OTP时间" width="170" /><el-table-column prop="currentStep" label="当前步骤" width="110" /><el-table-column prop="errorMessage" label="错误描述" min-width="180" /><el-table-column prop="status" label="状态" width="100"><template #default="{ row }"><el-tag>{{ detailLabel(row.status) }}</el-tag></template></el-table-column></el-table></el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Edit, Folder, Plus, Refresh, VideoPlay } from '@element-plus/icons-vue'
import api from '@/api'
import { useRoute, useRouter } from 'vue-router'

const route = useRoute(); const router = useRouter(); const activeTab = ref('devices'); const loading = ref(false); const taskLoading = ref(false); const detailLoading = ref(false)
const devices = ref([]); const selectedDevices = ref([]); const deviceTotal = ref(0); const devicePage = ref(1); const devicePageSize = ref(20); const containers = ref([]); const proxyGroups = ref([])
const tasks = ref([]); const taskTotal = ref(0); const taskPage = ref(1); const taskPageSize = ref(20)
const details = ref([]); const detailVisible = ref(false); const taskVisible = ref(false); const currentTask = ref(null); const addVisible = ref(false); const addLoading = ref(false); const editVisible = ref(false); const editLoading = ref(false); const editingContainer = ref(null)
const dddOptions = ref([]); const taskDDD = ref([]); const dddSupported = ref(false); const platforms = ref([]); const taskPlatform = ref('')
const deviceFilters = reactive({ serialNumber: '', containerNumber: '', wsNumber: '', registrationStatus: '', deviceStatus: '', webStatus: '' })
const addForm = reactive({ deviceType: 'android', proxyGroup: '' })
const editForm = reactive({ proxyGroup: '' })
const containerGroups = computed(() => { const groups = new Map(containers.value.map(item => [item.containerNumber, { name: item.containerNumber, count: 0, proxyGroups: item.proxyGroups || [] }])); devices.value.forEach(item => { if (item.containerNumber) { const group = groups.get(item.containerNumber) || { name: item.containerNumber, count: 0, proxyGroups: [] }; group.count += 1; groups.set(item.containerNumber, group) } }); return [...groups.values()] })
const containerByNumber = number => containers.value.find(item => item.containerNumber === number) || containerGroups.value.find(item => item.name === number)

const fetchDevices = async () => { loading.value = true; try { const res = await api.get('/devices/list', { params: { ...deviceFilters, page: devicePage.value, page_size: devicePageSize.value } }); devices.value = res.data.data || []; deviceTotal.value = res.data.total || 0 } catch (e) { ElMessage.error(e.message || '获取设备失败') } finally { loading.value = false } }
const fetchContainers = async () => { try { const res = await api.get('/containers/list'); containers.value = res.data || [] } catch (e) { ElMessage.error(e.message || '获取容器失败') } }
const fetchProxyGroups = async () => { try { const res = await api.get('/proxies/groups'); proxyGroups.value = res.data || [] } catch (e) { ElMessage.error(e.message || '获取代理分组失败') } }
const fetchTasks = async () => { taskLoading.value = true; try { const res = await api.get('/registration/tasks', { params: { page: taskPage.value, page_size: taskPageSize.value } }); tasks.value = res.data.data || []; taskTotal.value = res.data.total || 0 } catch (e) { ElMessage.error(e.message || '获取任务失败') } finally { taskLoading.value = false } }
const refreshCurrent = () => fetchDevices()
const selectContainer = value => { deviceFilters.containerNumber = value; devicePage.value = 1; fetchDevices() }
const openAddContainer = async () => { addForm.deviceType = 'android'; addForm.proxyGroup = ''; await fetchProxyGroups(); addVisible.value = true }
const addContainer = async () => { if (!addForm.deviceType || !addForm.proxyGroup) { ElMessage.warning('请选择设备类型和代理分组'); return } addLoading.value = true; try { const res = await api.post('/containers/add', addForm); ElMessage.success(`容器已新增，编号 ${res.data?.containerNumber || ''}`); addVisible.value = false; await fetchContainers() } catch (e) { ElMessage.error(e.message || '新增容器失败') } finally { addLoading.value = false } }
const openEditContainer = async item => { const number = item.containerNumber || item.name; editingContainer.value = { ...item, containerNumber: number }; editForm.proxyGroup = item.proxyGroups?.[0] || containerByNumber(number)?.proxyGroups?.[0] || ''; await fetchProxyGroups(); editVisible.value = true }
const updateContainer = async () => { if (!editingContainer.value?.containerNumber || !editForm.proxyGroup) { ElMessage.warning('请选择代理分组'); return } editLoading.value = true; try { const number = editingContainer.value.containerNumber; const res = await api.put(`/containers/${encodeURIComponent(number)}`, { proxyGroups: [editForm.proxyGroup] }); ElMessage.success(`容器 ${number} 已更新，已重新分配 ${res.data?.assigned || 0} 个账号代理`); editVisible.value = false; await fetchContainers(); await fetchDevices() } catch (e) { ElMessage.error(e.message || '更新容器失败') } finally { editLoading.value = false } }
const togglePower = async row => { try { await api.put(`/devices/${row.id}/power`, null, { params: { status: row.deviceStatus === 'online' ? 'offline' : 'online' } }); ElMessage.success('设备状态已更新'); fetchDevices() } catch (e) { ElMessage.error(e.message || '更新设备状态失败') } }
const webLink = async row => { try { await api.post(`/devices/${row.id}/web-link`); ElMessage.success('WS 关联验证码已下发'); await fetchDevices() } catch (e) { ElMessage.error(e.message || 'WS 关联失败') } }
const deleteDevice = async row => { try { await ElMessageBox.confirm(`确定删除云手机 ${row.serialNumber} 吗？删除后不可恢复。`, '删除云手机', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }); await api.delete(`/devices/${row.id}`); ElMessage.success('云手机已删除'); await fetchDevices(); await fetchContainers() } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '删除云手机失败') } }
const refreshDDD = async () => { const platform = platforms.value.find(item => item.code === taskPlatform.value); dddSupported.value = !!platform?.dddSupported; if (!dddSupported.value) { dddOptions.value = []; taskDDD.value = []; return } try { const res = await api.get(`/system/registration-platforms/${taskPlatform.value}/ddd`); dddOptions.value = res.data || []; taskDDD.value = [...dddOptions.value] } catch (e) { dddOptions.value = []; taskDDD.value = []; ElMessage.error(e.message || '获取可用 DDD 失败') } }
const openCreateTask = async () => { try { const res = await api.get('/system/registration-platforms'); platforms.value = (res.data || []).filter(item => item.enabled); taskPlatform.value = platforms.value[0]?.code || ''; await refreshDDD(); taskVisible.value = true } catch (e) { ElMessage.error(e.message || '获取平台注册配置失败') } }
const createTask = async () => { try { await ElMessageBox.confirm(`确定为选中的 ${selectedDevices.value.length} 台设备创建注册任务吗？`, '创建注册任务'); await api.post('/registration/tasks', { deviceIds: selectedDevices.value.map(item => item.id), platform: taskPlatform.value, ddd: dddSupported.value ? taskDDD.value : [] }); ElMessage.success('注册任务创建成功'); taskVisible.value = false; router.push('/registration-tasks') } catch (e) { if (e !== 'cancel') ElMessage.error(e.message || '创建任务失败') } }
const setTaskStatus = async (row, status) => { try { await api.put(`/registration/tasks/${row.id}/status`, null, { params: { status } }); ElMessage.success(status === 'running' ? '任务已启动' : '任务已暂停'); fetchTasks() } catch (e) { ElMessage.error(e.message || '更新任务状态失败') } }
const openDetails = async row => { currentTask.value = row; detailVisible.value = true; detailLoading.value = true; try { const res = await api.get(`/registration/tasks/${row.id}/details`); details.value = res.data.data || [] } catch (e) { ElMessage.error(e.message || '获取注册详情失败') } finally { detailLoading.value = false } }
const taskLabel = status => ({ running: '进行中', stopped: '已停止', completed: '已完成' }[status] || status); const taskType = status => status === 'running' ? 'success' : status === 'completed' ? 'info' : 'warning'; const detailLabel = status => ({ queued: '队列中', in_progress: '进行中', completed: '已完成', failed: '失败' }[status] || status)
onMounted(async () => { await Promise.all([refreshCurrent(), fetchContainers(), fetchProxyGroups()]); if (route.query.createTask === '1') await openCreateTask() })
</script>

<style scoped>
.devices-page { min-height:100%; }.page-card { margin-bottom:16px; }.page-toolbar { display:flex; align-items:center; justify-content:space-between; gap:20px; }.page-toolbar h3 { margin:0 0 6px; font-size:18px; }.page-toolbar p { margin:0; color:var(--muted,#9aa2af); font-size:13px; }.toolbar-actions { display:flex; gap:10px; }.page-tabs { margin-top:12px; }.management-split { display:flex; min-height:520px; }.group-panel { width:220px; flex:0 0 220px; border-right:1px solid var(--line,#e8ebf0); padding-right:14px; }.group-panel-title { display:flex; align-items:center; justify-content:space-between; padding:4px 8px 12px; font-weight:600; color:var(--ink,#303133); }.group-item { width:100%; border:0; background:transparent; display:flex; justify-content:space-between; align-items:center; padding:10px 12px; border-radius:8px; color:var(--ink,#303133); cursor:pointer; text-align:left; }.group-item-main { display:flex; align-items:center; gap:8px; min-width:0; }.group-item-side { display:flex; align-items:center; gap:4px; }.group-item-side .el-button { padding:2px; }.group-item b { color:var(--muted,#687083); font-size:12px; }.group-item:hover,.group-item.active { background:var(--primary-light,#ecf5ff); color:#409eff; }.management-main { flex:1; min-width:0; padding-left:18px; }.filters { display:flex; flex-wrap:wrap; gap:10px; margin-bottom:18px; }.filters .el-input { width:180px; }.filters .el-select { width:150px; }.pager { display:flex; justify-content:flex-end; margin-top:18px; }.form-tip { margin-top:6px; color:var(--muted,#9aa2af); font-size:12px; }:global(.dark) .group-panel { border-right-color:#353a45; }:global(.dark) .group-item { color:#e5e7eb; }:global(.dark) .group-item b { color:#aeb7c6; }:global(.dark) .group-item:hover { background:#2a303a; color:#ffffff; }:global(.dark) .group-item.active { background:#dbe8ff; color:#245dcc; }:global(.dark) .group-panel-title { color:#f3f4f6; }@media(max-width:900px){.page-toolbar{align-items:flex-start;flex-direction:column}.toolbar-actions{width:100%;flex-wrap:wrap}.filters .el-input,.filters .el-select{width:100%}.management-split{display:block}.group-panel{width:auto;border-right:0;border-bottom:1px solid var(--line,#e8ebf0);padding:0 0 12px;margin-bottom:16px}.management-main{padding-left:0}}
</style>
