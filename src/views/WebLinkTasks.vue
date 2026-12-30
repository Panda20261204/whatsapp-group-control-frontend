<template>
  <div class="web-link-tasks-page">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div>
          <h3>网页关联任务</h3>
          <p>从所选容器中选择满足二维码关联条件的设备，优先使用已指定及在线设备，按设定数量和最大并发自动开关机并下发二维码登录，等待云手机扫码完成网页关联。</p>
        </div>
        <div class="toolbar-actions">
          <el-button type="primary" @click="openCreateTask"><el-icon><Plus /></el-icon>新建任务</el-button>
          <el-button @click="fetchTasks(true)"><el-icon><Refresh /></el-icon>刷新</el-button>
        </div>
      </div>
    </el-card>

    <el-card>
      <el-table :data="tasks" v-loading="loading" @sort-change="handleSortChange">
        <el-table-column prop="id" label="任务ID" min-width="225" show-overflow-tooltip sortable="custom" />
        <el-table-column prop="containerNumber" label="容器" min-width="160" sortable="custom" />
        <el-table-column prop="total" label="数量" min-width="80" sortable="custom" />
        <el-table-column prop="maxConcurrent" label="最大并发" min-width="95" sortable="custom" />
        <el-table-column prop="queued" label="排队中" min-width="85" sortable="custom"><template #default="{ row }"><span class="status-count count-queued">{{ row.queued || 0 }}</span></template></el-table-column>
        <el-table-column prop="inProgress" label="进行中" min-width="85" sortable="custom"><template #default="{ row }"><span class="status-count count-progress">{{ row.inProgress || 0 }}</span></template></el-table-column>
        <el-table-column prop="completed" label="已完成" min-width="85" sortable="custom"><template #default="{ row }"><span class="status-count count-completed">{{ row.completed || 0 }}</span></template></el-table-column>
        <el-table-column prop="failed" label="失败" min-width="75" sortable="custom"><template #default="{ row }"><span class="status-count count-failed">{{ row.failed || 0 }}</span></template></el-table-column>
        <el-table-column label="进度" width="190">
          <template #default="{ row }">
            <div class="progress-cell">
              <el-progress :percentage="taskProgress(row)" :status="row.status === 'completed' ? 'success' : undefined" :stroke-width="8" />
              <span>{{ taskFinished(row) }}/{{ row.total || 0 }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatTime(row.createdAt) }}</template></el-table-column>
        <el-table-column prop="status" label="状态" min-width="100" sortable="custom"><template #default="{ row }"><el-tag :type="taskStatusType(row.status)">{{ taskStatusLabel(row.status) }}</el-tag></template></el-table-column>
        <el-table-column label="操作" width="230" fixed="right">
          <template #default="{ row }">
            <div class="row-actions">
              <el-button link type="primary" @click="$router.push(`/web-link-tasks/${row.id}`)">查看详情</el-button>
              <el-button v-if="row.status !== 'running' && row.status !== 'completed'" link type="success" @click="setTaskStatus(row, 'running')">启动</el-button>
              <el-button v-if="row.status === 'running'" link type="warning" @click="setTaskStatus(row, 'stopped')">暂停</el-button>
              <el-button v-if="canDeleteTask(row)" link type="danger" @click="deleteTask(row)">删除</el-button>
            </div>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="total"
                       layout="total, sizes, prev, pager, next, jumper" @size-change="fetchTasks()" @current-change="fetchTasks()" />
      </div>
    </el-card>

    <el-dialog v-model="createVisible" title="新建网页关联任务" width="min(660px, calc(100vw - 24px))" :close-on-click-modal="false">
      <el-form class="web-link-form" label-width="125px">
        <el-form-item label="容器" required>
          <el-select v-model="createForm.containerNumber" :loading="createLoading" :disabled="createLoading" placeholder="请选择容器" @change="handleContainerChange">
            <el-option v-for="item in sortedContainers" :key="item.containerNumber" :label="containerOptionLabel(item)" :value="item.containerNumber" />
          </el-select>
          <div class="form-tip">最大在线数限制：{{ containerOnlineLimit }} 台，最大并发不能超过该限制。</div>
          <el-alert v-if="selectedContainer?.occupant" class="container-occupancy-alert" type="warning" :closable="false" show-icon
                    :title="`当前容器已被${containerOccupancyLabel(selectedContainer)}占用，任务创建后需等待容器释放才能启动。`" />
        </el-form-item>
        <el-form-item :label="`设备（匹配 ${matchedCount} 台）`">
          <el-select v-model="createForm.deviceIds" multiple clearable filterable
                     :loading="devicesLoading" :disabled="createLoading || devicesLoading || !createForm.containerNumber || !eligibleDevices.length"
                     placeholder="不选默认全部匹配设备" @change="handleDevicesChange">
            <el-option v-for="item in eligibleDevices" :key="item.id" :value="item.id" :label="deviceOptionLabel(item)" />
          </el-select>
          <div class="form-tip">仅显示环境检测有效、WS 状态正常、网页未关联且已绑定 WS 号码的设备；已选设备优先，未指定时按在线、适配器在线顺序优先分配。</div>
        </el-form-item>
        <el-form-item label="设定数量" required>
          <el-input-number v-model="createForm.count" :min="quantityMin" :max="matchedCount" :precision="0"
                           :disabled="createLoading || !matchedCount" controls-position="right" />
          <span class="field-unit">台</span>
          <div class="form-tip">默认使用匹配数量 {{ matchedCount }} 台；数量不能小于已选设备数量，也不能大于匹配数量。未选满时按设备优先顺序依次补充。</div>
        </el-form-item>
        <el-form-item label="最大并发" required>
          <el-input-number v-model="createForm.maxConcurrent" :min="1" :max="containerOnlineLimit" :precision="0"
                           :disabled="createLoading || !createForm.containerNumber" controls-position="right" />
          <div class="form-tip">不能超过容器最大在线数限制（{{ containerOnlineLimit }} 台）。</div>
        </el-form-item>
        <el-form-item label="完成后关机">
          <el-switch v-model="createForm.shutdownAfterCompletion" :disabled="createLoading" />
          <div class="form-tip">任务完成或暂停后，自动关闭本任务使用的设备。</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button type="primary" :loading="createSubmitting" :disabled="createSubmitting || createLoading || !matchedCount" @click="createTask">创建任务</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import api from '@/api'
import { useListSort } from '@/composables/useListSort'
import { containerOccupancyLabel } from '@/utils/containerOccupancy'
import { getErrorMessage } from '@/utils/errors'

const tasks = ref([])
const loading = ref(false)
const page = ref(1)
const pageSize = ref(20)
const total = ref(0)
let refreshTimer

const containers = ref([])
const createVisible = ref(false)
const createLoading = ref(false)
const createSubmitting = ref(false)
const devicesLoading = ref(false)
const eligibleDevices = ref([])
const createForm = ref({
  containerNumber: '',
  deviceIds: [],
  count: 0,
  maxConcurrent: 1,
  shutdownAfterCompletion: true,
})

const normalizeStatus = value => String(value || '').trim().toLowerCase()
const sortedContainers = computed(() => [...containers.value].sort((a, b) =>
  String(a.containerNumber || '').localeCompare(String(b.containerNumber || ''), undefined, { numeric: true })))
const selectedContainer = computed(() => containers.value.find(item => item.containerNumber === createForm.value.containerNumber) || null)
const containerOnlineLimit = computed(() => Math.max(1, Number(selectedContainer.value?.onlineLimit) || 1))
const matchedCount = computed(() => eligibleDevices.value.length)
const selectedCount = computed(() => createForm.value.deviceIds.length)
const quantityMin = computed(() => selectedCount.value || 1)

const isEligibleDevice = device => Boolean(String(device.wsNumber || '').trim()) &&
  normalizeStatus(device.environmentStatus) === 'valid' &&
  ['normal', 'registered'].includes(normalizeStatus(device.wsStatus)) &&
  normalizeStatus(device.webStatus) !== 'linked'

const containerOptionLabel = item => `${item.containerNumber}（在线 ${item.onlineCount || 0}/${item.onlineLimit || 0}，${containerOccupancyLabel(item)}）`
const deviceStatusLabel = status => ({ online: '在线', offline: '离线', starting: '开机中', stopping: '关机中' }[normalizeStatus(status)] || status || '-')
const deviceOptionLabel = item => `${item.serialNumber}（${item.wsNumber}，${deviceStatusLabel(item.deviceStatus)}）`
const formatTime = value => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '-'

const loadEligibleDevices = async containerNumber => {
  eligibleDevices.value = []
  if (!containerNumber) return
  devicesLoading.value = true
  try {
    const pageSize = 1000
    const loaded = []
    for (let currentPage = 1; ; currentPage++) {
      const res = await api.get('/devices/list', { params: { containerNumber, page: currentPage, page_size: pageSize } })
      const devices = res.data?.data || []
      loaded.push(...devices.filter(isEligibleDevice))
      if (devices.length < pageSize || currentPage * pageSize >= res.data?.total) break
    }
    eligibleDevices.value = loaded.sort((a, b) => {
      const priority = device => (normalizeStatus(device.deviceStatus) === 'online' ? 2 : 0) +
        (normalizeStatus(device.agentStatus) === 'online' ? 1 : 0)
      const diff = priority(b) - priority(a)
      if (diff) return diff
      return String(a.serialNumber || '').localeCompare(String(b.serialNumber || ''), undefined, { numeric: true })
    })
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '加载匹配设备失败'))
  } finally {
    devicesLoading.value = false
  }
}

const handleContainerChange = async () => {
  createForm.value.deviceIds = []
  createForm.value.count = 0
  createForm.value.maxConcurrent = 1
  await loadEligibleDevices(createForm.value.containerNumber)
  createForm.value.count = eligibleDevices.value.length
  createForm.value.maxConcurrent = Math.min(1, containerOnlineLimit.value)
}

const handleDevicesChange = () => {
  if (createForm.value.count < selectedCount.value) createForm.value.count = selectedCount.value
  if (createForm.value.count > matchedCount.value) createForm.value.count = matchedCount.value
}

const openCreateTask = async () => {
  createLoading.value = true
  createVisible.value = true
  createForm.value = { containerNumber: '', deviceIds: [], count: 0, maxConcurrent: 1, shutdownAfterCompletion: true }
  eligibleDevices.value = []
  try {
    const res = await api.get('/containers/list')
    containers.value = res.data || []
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '加载容器失败'))
  } finally {
    createLoading.value = false
  }
}

const createTask = async () => {
  if (createSubmitting.value) return
  if (!createForm.value.containerNumber) { ElMessage.warning('请选择容器'); return }
  if (!matchedCount.value) { ElMessage.warning('所选容器中没有满足二维码关联条件的设备'); return }
  if (!createForm.value.count || createForm.value.count > matchedCount.value) {
    ElMessage.warning('数量不能大于匹配数量')
    return
  }
  if (createForm.value.count < selectedCount.value) {
    ElMessage.warning('数量不能小于已选择设备数量')
    return
  }
  if (!createForm.value.maxConcurrent || createForm.value.maxConcurrent > containerOnlineLimit.value) {
    ElMessage.warning(`最大并发不能超过容器最大在线数限制（${containerOnlineLimit.value}）`)
    return
  }
  createSubmitting.value = true
  try {
    const res = await api.post('/web-link/tasks', {
      containerNumber: createForm.value.containerNumber,
      deviceIds: createForm.value.deviceIds,
      count: createForm.value.count,
      maxConcurrent: createForm.value.maxConcurrent,
      shutdownAfterCompletion: createForm.value.shutdownAfterCompletion,
    })
    ElMessage.success(`网页关联任务已创建，共 ${res.data?.total || createForm.value.count} 台设备，请启动任务`)
    createVisible.value = false
    await fetchTasks(true)
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '创建网页关联任务失败'))
  } finally {
    createSubmitting.value = false
  }
}

const fetchTasks = async (showLoading = false) => {
  if (showLoading) loading.value = true
  try {
    const res = await api.get('/web-link/tasks', { params: { page: page.value, page_size: pageSize.value, ...sortParams() } })
    tasks.value = res.data?.data || []
    total.value = res.data?.total || 0
  } catch (error) {
    if (showLoading) ElMessage.error(getErrorMessage(error, '获取网页关联任务失败'))
  } finally {
    if (showLoading) loading.value = false
  }
}

const { handleSortChange, sortParams } = useListSort(fetchTasks)

const setTaskStatus = async (row, status) => {
  try {
    await api.put(`/web-link/tasks/${row.id}/status`, null, { params: { status } })
    ElMessage.success(status === 'running' ? '任务已启动' : '任务已暂停')
    await fetchTasks()
  } catch (error) {
    ElMessage.error(getErrorMessage(error, '更新任务状态失败'))
  }
}

const canDeleteTask = row => row.status === 'completed' || (row.status === 'stopped' && !Number(row.inProgress || 0))
const deleteTask = async row => {
  try {
    await ElMessageBox.confirm('删除后任务及其设备明细不可恢复，是否继续？', '确认删除网页关联任务', {
      type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消'
    })
    await api.delete(`/web-link/tasks/${row.id}`)
    ElMessage.success('网页关联任务已删除')
    await fetchTasks(true)
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(getErrorMessage(error, '删除网页关联任务失败'))
  }
}

const taskFinished = row => Number(row.completed || 0) + Number(row.failed || 0)
const taskProgress = row => {
  const totalCount = Number(row.total || 0)
  return totalCount > 0 ? Math.min(100, Math.round(taskFinished(row) / totalCount * 100)) : 0
}
const taskStatusLabel = status => ({ running: '进行中', stopped: '已暂停', completed: '已完成' }[status] || status || '未知')
const taskStatusType = status => status === 'running' ? 'success' : status === 'completed' ? 'info' : 'warning'

onMounted(async () => {
  await fetchTasks(true)
  refreshTimer = window.setInterval(() => fetchTasks(), 5000)
})

onBeforeUnmount(() => {
  if (refreshTimer) window.clearInterval(refreshTimer)
})
</script>

<style scoped>
.web-link-tasks-page { min-height: 100%; }
.page-card { margin-bottom: 16px; }
.page-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.toolbar-actions { display: flex; gap: 10px; flex-shrink: 0; }
.page-toolbar h3 { margin: 0 0 6px; font-size: 18px; }
.page-toolbar p { margin: 0; color: var(--muted, #9aa2af); font-size: 13px; }
.progress-cell { display: flex; align-items: center; gap: 8px; }
.progress-cell :deep(.el-progress) { flex: 1; }
.progress-cell > span { min-width: 45px; color: var(--muted, #8b95a5); font-size: 12px; text-align: right; }
.status-count { display: inline-flex; align-items: center; justify-content: center; min-width: 32px; padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 600; line-height: 20px; }
.count-queued { color: #409eff; background: #ecf5ff; }
.count-progress { color: #e6a23c; background: #fdf6ec; }
.count-completed { color: #67c23a; background: #f0f9eb; }
.count-failed { color: #f56c6c; background: #fef0f0; }
.row-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; }
.pager { display: flex; justify-content: flex-end; margin-top: 16px; }
.web-link-form :deep(.el-form-item) { margin-bottom: 16px; }
.web-link-form :deep(.el-form-item__label) { white-space: nowrap; }
.web-link-form :deep(.el-select) { width: 100%; }
.form-tip { width: 100%; margin-top: 4px; color: var(--muted, #8b95a5); font-size: 13px; line-height: 1.5; }
.field-unit { margin-left: 8px; color: var(--muted, #8b95a5); font-size: 13px; }
.container-occupancy-alert { margin-top: 8px; }
@media (max-width: 900px) {
  .page-toolbar { align-items: flex-start; flex-direction: column; }
  .web-link-form :deep(.el-form-item) { display: block; }
  .web-link-form :deep(.el-form-item__label) { display: block; width: auto !important; text-align: left; }
}
</style>
