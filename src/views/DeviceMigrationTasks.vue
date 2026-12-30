<template>
  <div class="migration-tasks-page">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div>
          <h3>真机数据迁移任务</h3>
          <p>将源容器中的云手机 Docker 数据批量迁移到同一平台的另一个容器，迁移结果以目标容器状态回传为准；同一时间只允许一个任务运行，任务内设备按顺序迁移。</p>
        </div>
        <div class="toolbar-actions">
          <el-select v-model="filterStatus" placeholder="全部状态" clearable style="width:120px" @change="fetchTasks(true)">
            <el-option label="待执行" value="pending" />
            <el-option label="进行中" value="running" />
            <el-option label="已暂停" value="paused" />
            <el-option label="已停止" value="stopped" />
            <el-option label="已完成" value="completed" />
          </el-select>
          <el-button type="primary" @click="openCreate"><el-icon><Plus /></el-icon>新建任务</el-button>
          <el-button @click="fetchTasks(true)"><el-icon><Refresh /></el-icon>刷新</el-button>
        </div>
      </div>
    </el-card>

    <el-card>
      <el-table :data="tasks" v-loading="loading" @sort-change="handleSortChange">
        <el-table-column prop="id" label="任务ID" min-width="220" show-overflow-tooltip sortable="custom" />
        <el-table-column prop="provider" label="平台" min-width="100" sortable="custom" />
        <el-table-column prop="sourceContainerNumber" label="源容器" min-width="110" sortable="custom" />
        <el-table-column prop="toContainerNumber" label="目标容器" min-width="110" sortable="custom" />
        <el-table-column prop="total" label="总数" min-width="80" sortable="custom" />
        <el-table-column prop="queued" label="待执行" min-width="85" sortable="custom"><template #default="{ row }"><span class="status-count count-queued">{{ row.queued || 0 }}</span></template></el-table-column>
        <el-table-column prop="inProgress" label="迁移中" min-width="85" sortable="custom"><template #default="{ row }"><span class="status-count count-progress">{{ row.inProgress || 0 }}</span></template></el-table-column>
        <el-table-column prop="completed" label="已完成" min-width="85" sortable="custom"><template #default="{ row }"><span class="status-count count-completed">{{ row.completed || 0 }}</span></template></el-table-column>
        <el-table-column prop="failed" label="失败" min-width="75" sortable="custom"><template #default="{ row }"><span class="status-count count-failed">{{ row.failed || 0 }}</span></template></el-table-column>
        <el-table-column prop="stopped" label="已停止" min-width="80" sortable="custom"><template #default="{ row }"><span class="status-count count-stopped">{{ row.stopped || 0 }}</span></template></el-table-column>
        <el-table-column label="进度" width="190">
          <template #default="{ row }">
            <div class="progress-cell">
              <el-progress :percentage="taskProgress(row)" :status="row.status === 'completed' ? 'success' : undefined" :stroke-width="8" />
              <span>{{ taskFinished(row) }}/{{ row.total || 0 }}</span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" min-width="95" sortable="custom">
          <template #default="{ row }"><el-tag :type="taskStatusType(row.status)">{{ taskStatusLabel(row.status) }}</el-tag></template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatTime(row.createdAt) }}</template></el-table-column>
        <el-table-column prop="completedAt" label="完成时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatTime(row.completedAt) }}</template></el-table-column>
        <el-table-column label="操作" width="250" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openDetail(row)">详情</el-button>
            <el-button v-if="row.status === 'pending' || row.status === 'paused' || (row.status === 'stopped' && row.queued > 0)" link type="success" @click="startTask(row)">启动</el-button>
            <el-button v-if="row.status === 'running'" link type="warning" @click="stopTask(row)">停止</el-button>
            <el-button v-if="row.status !== 'running'" link type="danger" @click="deleteTask(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @size-change="fetchTasks(true)" @current-change="fetchTasks(true)" />
      </div>
    </el-card>

    <el-dialog v-model="createVisible" title="新建真机数据迁移任务" width="min(880px, calc(100vw - 24px))" :close-on-click-modal="false">
      <el-steps :active="createStep" finish-status="success" align-center class="create-steps">
        <el-step title="选择云手机平台" />
        <el-step title="选择源容器" />
        <el-step title="选择源容器设备" />
        <el-step title="选择目标容器" />
      </el-steps>
      <el-form label-width="110px">
        <div v-show="createStep === 0">
          <el-form-item label="云手机平台" required>
            <el-select v-model="createForm.provider" placeholder="请选择云手机平台" style="width:100%" filterable @change="onPlatformChange">
              <el-option v-for="item in platformOptions" :key="item" :label="item" :value="item" />
            </el-select>
            <div class="form-tip">先选择云手机平台，后续只展示该平台下的容器。</div>
          </el-form-item>
        </div>
        <div v-show="createStep === 1">
          <el-form-item label="源容器" required>
            <el-select v-model="createForm.sourceContainerNumber" placeholder="请选择源容器" style="width:100%" filterable @change="onSourceChange">
              <el-option v-for="item in platformContainers" :key="item.containerNumber" :label="item.containerNumber" :value="item.containerNumber" />
            </el-select>
            <div v-if="!platformContainers.length" class="form-tip">该云手机平台下没有可用容器。</div>
          </el-form-item>
        </div>
        <div v-show="createStep === 2">
          <el-form-item label="源容器设备" required>
            <div v-if="devicesLoading" class="form-tip">正在加载设备…</div>
            <div v-else-if="!createForm.sourceContainerNumber" class="form-tip">请先选择源容器。</div>
            <template v-else>
            <div class="source-device-filter">
              <span>WS状态</span>
              <el-select v-model="sourceWsStatuses" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部" style="width:240px" @change="onSourceWsStatusChange">
                <el-option v-for="item in wsStatusFilterOptions" :key="item.value" :label="item.label" :value="item.value" />
              </el-select>
            </div>
            <div v-if="!sourceDevices.length" class="form-tip">该容器下没有符合筛选条件的设备。</div>
            <el-table v-else ref="sourceDeviceTable" :data="sourceDevices" max-height="320" @selection-change="selectedSourceDevices = $event">
              <el-table-column type="selection" width="46" />
              <el-table-column prop="serialNumber" label="序列号" min-width="170" />
              <el-table-column prop="wsNumber" label="WS号码" min-width="130" />
              <el-table-column label="设备状态" width="90"><template #default="{ row }">{{ row.deviceStatus === 'online' ? '已开机' : '已关机' }}</template></el-table-column>
              <el-table-column label="适配器" width="80"><template #default="{ row }">{{ row.agentStatus === 'online' ? '在线' : '离线' }}</template></el-table-column>
              <el-table-column label="WS状态" width="90"><template #default="{ row }">{{ wsStatusLabel(row.wsStatus) }}</template></el-table-column>
            </el-table>
            <div v-if="sourceDevices.length" class="form-tip">已选择 {{ selectedSourceDevices.length }} 台设备。</div>
            </template>
          </el-form-item>
        </div>
        <div v-show="createStep === 3">
          <el-form-item label="目标容器" required>
            <el-select v-model="createForm.toContainerNumber" placeholder="请选择目标容器" style="width:100%" filterable>
              <el-option v-for="item in targetContainers" :key="item.containerNumber" :label="item.containerNumber" :value="item.containerNumber" />
            </el-select>
            <div v-if="!targetContainers.length" class="form-tip">当前云手机平台下没有可迁移的目标容器（需设备类型一致，且不能是源容器）。</div>
            <div v-else class="form-tip">目标容器只展示当前平台下、设备类型一致且未选作源容器的容器。</div>
          </el-form-item>
          <div class="migration-step-summary">
            <div><span>云手机平台</span><strong>{{ createForm.provider || '-' }}</strong></div>
            <div><span>源容器</span><strong>{{ createForm.sourceContainerNumber || '-' }}</strong></div>
            <div><span>已选设备</span><strong>{{ selectedSourceDevices.length }} 台</strong></div>
            <div><span>目标容器</span><strong>{{ createForm.toContainerNumber || '-' }}</strong></div>
          </div>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button v-if="createStep > 0" @click="prevCreateStep">上一步</el-button>
        <el-button v-if="createStep < 3" type="primary" :disabled="!canNext" @click="nextCreateStep">下一步</el-button>
        <el-button v-else type="primary" :loading="createLoading" :disabled="!canCreate" @click="createTask">创建任务</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="detailVisible" title="迁移任务详情" width="min(1120px, calc(100vw - 24px))" @closed="stopDetailTimer">
      <div v-if="detailTask" class="detail-summary">
        <span>任务ID：{{ detailTask.id }}</span>
        <span>平台：{{ detailTask.provider || '-' }}</span>
        <span>源容器：{{ detailTask.sourceContainerNumber }}</span>
        <span>目标容器：{{ detailTask.toContainerNumber }}</span>
        <span>状态：{{ taskStatusLabel(detailTask.status) }}</span>
        <span>进度：{{ taskFinished(detailTask) }}/{{ detailTask.total }}</span>
      </div>
      <el-table :data="detailItems" v-loading="detailLoading" max-height="460" empty-text="暂无迁移明细">
        <el-table-column prop="deviceSerial" label="序列号" min-width="170" sortable />
        <el-table-column prop="currentContainerNumber" label="当前容器" min-width="110" sortable><template #default="{ row }">{{ row.currentContainerNumber || '-' }}</template></el-table-column>
        <el-table-column prop="deviceStatus" label="设备状态" min-width="90" sortable><template #default="{ row }">{{ row.deviceStatus === 'online' ? '已开机' : row.deviceStatus === 'offline' ? '已关机' : '-' }}</template></el-table-column>
        <el-table-column prop="agentStatus" label="适配器" min-width="80" sortable><template #default="{ row }">{{ row.agentStatus === 'online' ? '在线' : row.agentStatus === 'offline' ? '离线' : '-' }}</template></el-table-column>
        <el-table-column prop="status" label="迁移状态" min-width="100" sortable><template #default="{ row }"><el-tag :type="detailStatusType(row.status)">{{ detailStatusLabel(row.status) }}</el-tag></template></el-table-column>
        <el-table-column prop="messageId" label="命令ID" min-width="190" show-overflow-tooltip sortable />
        <el-table-column prop="sentAt" label="下发时间" min-width="170" sortable><template #default="{ row }">{{ formatTime(row.sentAt) }}</template></el-table-column>
        <el-table-column prop="completedAt" label="完成时间" min-width="170" sortable><template #default="{ row }">{{ formatTime(row.completedAt) }}</template></el-table-column>
        <el-table-column prop="errorCode" label="错误码" min-width="160" show-overflow-tooltip sortable><template #default="{ row }">{{ row.errorCode || '-' }}</template></el-table-column>
        <el-table-column prop="errorMessage" label="错误描述" min-width="200" show-overflow-tooltip sortable />
      </el-table>
      <template #footer><el-button @click="detailVisible = false">关闭</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh } from '@element-plus/icons-vue'
import api from '@/api'
import { useListSort } from '@/composables/useListSort'
import { getErrorMessage } from '@/utils/errors'

const loading = ref(false); const createLoading = ref(false); const devicesLoading = ref(false); const detailLoading = ref(false)
const tasks = ref([]); const total = ref(0); const page = ref(1); const pageSize = ref(20); const filterStatus = ref('')
const containers = ref([]); const sourceDevices = ref([]); const selectedSourceDevices = ref([]); const sourceWsStatuses = ref([]); const sourceDeviceTable = ref(null)
const createVisible = ref(false); const createStep = ref(0); const createForm = reactive({ provider: '', sourceContainerNumber: '', toContainerNumber: '' })
const detailVisible = ref(false); const detailTask = ref(null); const detailItems = ref([]); const selectedTaskId = ref('')
let refreshTimer; let detailTimer; let sourceDeviceRequest = 0

const fetchTasks = async (showLoading = false) => {
  if (showLoading) loading.value = true
  try {
    const res = await api.get('/migration/tasks', { params: { page: page.value, page_size: pageSize.value, status: filterStatus.value, ...sortParams() } })
    tasks.value = res.data.data || []
    total.value = res.data.total || 0
  } catch (e) {
    if (showLoading) ElMessage.error(e.message || '获取真机数据迁移任务失败')
  } finally {
    if (showLoading) loading.value = false
  }
}

const { handleSortChange, sortParams } = useListSort(fetchTasks)

const fetchContainers = async () => {
  try {
    const res = await api.get('/containers/list')
    containers.value = res.data || []
  } catch (e) {
    ElMessage.error(e.message || '获取容器失败')
  }
}

const platformOptions = computed(() => {
  const providers = new Set()
  containers.value.forEach(item => {
    const provider = String(item.provider || '').trim()
    if (provider) providers.add(provider)
  })
  return [...providers].sort((left, right) => left.localeCompare(right, undefined, { numeric: true }))
})
const platformContainers = computed(() => {
  if (!createForm.provider) return []
  return containers.value.filter(item => String(item.provider || '').trim() === createForm.provider)
})
const sourceContainer = computed(() => containers.value.find(item => item.containerNumber === createForm.sourceContainerNumber))
const targetContainers = computed(() => {
  const source = sourceContainer.value
  if (!source) return []
  return platformContainers.value.filter(item => {
    if (item.containerNumber === source.containerNumber) return false
    if (source.deviceType && item.deviceType && item.deviceType !== source.deviceType) return false
    return true
  })
})
const canNext = computed(() => {
  if (createStep.value === 0) return Boolean(createForm.provider)
  if (createStep.value === 1) return Boolean(createForm.sourceContainerNumber) && !devicesLoading.value
  if (createStep.value === 2) return selectedSourceDevices.value.length > 0
  return false
})
const canCreate = computed(() => Boolean(
  createForm.provider &&
  createForm.sourceContainerNumber &&
  createForm.toContainerNumber &&
  selectedSourceDevices.value.length &&
  targetContainers.value.some(item => item.containerNumber === createForm.toContainerNumber),
))

const formatTime = value => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '-'
const taskFinished = row => Number(row.completed || 0) + Number(row.failed || 0)
const taskProgress = row => {
  const totalCount = Number(row.total || 0)
  return totalCount > 0 ? Math.min(100, Math.round(taskFinished(row) / totalCount * 100)) : 0
}
const taskStatusLabel = status => ({ pending: '待执行', running: '进行中', paused: '已暂停', stopped: '已停止', completed: '已完成' }[status] || status || '未知')
const taskStatusType = status => ({ pending: 'info', running: 'success', paused: 'warning', stopped: 'warning', completed: 'info' }[status] || 'info')
const detailStatusLabel = status => ({ queued: '待执行', in_progress: '迁移中', completed: '已完成', failed: '失败', stopped: '已停止' }[status] || status || '未知')
const detailStatusType = status => ({ queued: 'info', in_progress: 'primary', completed: 'success', failed: 'danger', stopped: 'warning' }[status] || 'info')
const wsStatusLabel = status => ({ unregistered: '未注册', registering: '注册中', birthday_select: '选择生日', parental_link: '家长关联', normal: '正常', registered: '正常', logout: '登出', logged_out: '登出', banned: '封禁', pending_review: '待审核', in_review: '审核中', muted: '禁言', appealing: '申诉中', abnormal: '异常' }[status] || status || '未知')
const wsStatusFilterOptions = [{ label: '未注册', value: 'unregistered' }, { label: '注册中', value: 'registering' }, { label: '选择生日', value: 'birthday_select' }, { label: '家长关联', value: 'parental_link' }, { label: '正常', value: 'normal' }, { label: '登出', value: 'logout' }, { label: '封禁', value: 'banned' }, { label: '待审核', value: 'pending_review' }, { label: '审核中', value: 'in_review' }, { label: '禁言', value: 'muted' }, { label: '申诉中', value: 'appealing' }, { label: '异常', value: 'abnormal' }]

const openCreate = async () => {
  createForm.provider = ''
  createForm.sourceContainerNumber = ''
  createForm.toContainerNumber = ''
  createStep.value = 0
  sourceWsStatuses.value = []
  sourceDeviceRequest += 1
  devicesLoading.value = false
  sourceDevices.value = []
  selectedSourceDevices.value = []
  createVisible.value = true
  await fetchContainers()
}

const onPlatformChange = () => {
  createForm.sourceContainerNumber = ''
  createForm.toContainerNumber = ''
  sourceWsStatuses.value = []
  sourceDeviceRequest += 1
  devicesLoading.value = false
  sourceDevices.value = []
  selectedSourceDevices.value = []
}

const clearSourceSelection = () => {
  selectedSourceDevices.value = []
  sourceDeviceTable.value?.clearSelection()
}

const loadSourceDevices = async () => {
  const requestID = ++sourceDeviceRequest
  clearSourceSelection()
  sourceDevices.value = []
  if (!createForm.sourceContainerNumber) {
    devicesLoading.value = false
    return
  }
  devicesLoading.value = true
  try {
    const res = await api.get('/devices/list', {
      params: { containerNumber: createForm.sourceContainerNumber, wsStatus: sourceWsStatuses.value.join(','), page: 1, page_size: 500 },
    })
    if (requestID !== sourceDeviceRequest) return
    sourceDevices.value = res.data.data || []
    await nextTick()
    sourceDeviceTable.value?.clearSelection()
  } catch (e) {
    if (requestID !== sourceDeviceRequest) return
    ElMessage.error(e.message || '获取源容器设备失败')
  } finally {
    if (requestID === sourceDeviceRequest) devicesLoading.value = false
  }
}

const onSourceChange = async () => {
  createForm.toContainerNumber = ''
  sourceWsStatuses.value = []
  await loadSourceDevices()
}

const onSourceWsStatusChange = async () => {
  await loadSourceDevices()
}

const prevCreateStep = () => {
  if (createStep.value > 0) createStep.value -= 1
}

const nextCreateStep = () => {
  if (canNext.value && createStep.value < 3) createStep.value += 1
}

const createTask = async () => {
  if (!canCreate.value) { ElMessage.warning('请完成云手机平台、源容器、设备和目标容器的选择'); return }
  createLoading.value = true
  try {
    await api.post('/migration/tasks', {
      provider: createForm.provider,
      sourceContainerNumber: createForm.sourceContainerNumber,
      toContainerNumber: createForm.toContainerNumber,
      deviceIds: selectedSourceDevices.value.map(device => device.id),
    })
    ElMessage.success('迁移任务已创建，请点击启动执行')
    createVisible.value = false
    await fetchTasks(true)
  } catch (e) {
    ElMessage.error(getErrorMessage(e, '创建迁移任务失败'))
  } finally {
    createLoading.value = false
  }
}

const startTask = async row => {
  try {
    await api.post(`/migration/tasks/${encodeURIComponent(row.id)}/start`)
    ElMessage.success('迁移任务已启动')
    await fetchTasks(true)
  } catch (e) {
    ElMessage.error(getErrorMessage(e, '启动迁移任务失败'))
  }
}

const stopTask = async row => {
  try {
    await ElMessageBox.confirm('停止后，任务内未完成的明细都会标记为已停止，相关设备可重新用于新的迁移任务。确定停止该任务吗？', '停止迁移任务', { type: 'warning', confirmButtonText: '停止', cancelButtonText: '取消' })
    await api.post(`/migration/tasks/${encodeURIComponent(row.id)}/stop`)
    ElMessage.success('迁移任务已停止')
    await fetchTasks(true)
  } catch (e) {
    if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '停止迁移任务失败')
  }
}

const deleteTask = async row => {
  try {
    await ElMessageBox.confirm('删除后任务及迁移明细不可恢复，是否继续？', '删除迁移任务', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
    await api.delete(`/migration/tasks/${encodeURIComponent(row.id)}`)
    ElMessage.success('迁移任务已删除')
    await fetchTasks(true)
  } catch (e) {
    if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '删除迁移任务失败')
  }
}

const fetchDetail = async (showLoading = false) => {
  if (!selectedTaskId.value) return
  if (showLoading) detailLoading.value = true
  try {
    const res = await api.get(`/migration/tasks/${encodeURIComponent(selectedTaskId.value)}`)
    detailTask.value = res.data.task || null
    detailItems.value = res.data.details || []
  } catch (e) {
    if (showLoading) ElMessage.error(e.message || '获取迁移任务详情失败')
  } finally {
    if (showLoading) detailLoading.value = false
  }
}

const stopDetailTimer = () => {
  if (detailTimer) {
    window.clearInterval(detailTimer)
    detailTimer = undefined
  }
}

const openDetail = async row => {
  selectedTaskId.value = row.id
  detailTask.value = row
  detailItems.value = []
  detailVisible.value = true
  stopDetailTimer()
  await fetchDetail(true)
  if (!detailVisible.value) return
  detailTimer = window.setInterval(() => fetchDetail(false), 3000)
}

onMounted(async () => {
  await Promise.all([fetchTasks(true), fetchContainers()])
  refreshTimer = window.setInterval(() => fetchTasks(false), 5000)
})

onBeforeUnmount(() => {
  if (refreshTimer) window.clearInterval(refreshTimer)
  stopDetailTimer()
})
</script>

<style scoped>
.migration-tasks-page { min-height: 100%; }
.page-card { margin-bottom: 16px; }
.page-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 20px; flex-wrap: wrap; }
.page-toolbar h3 { margin: 0 0 6px; font-size: 18px; }
.page-toolbar p { margin: 0; color: #909399; font-size: 13px; }
.toolbar-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.progress-cell { display: flex; align-items: center; gap: 8px; }
.progress-cell .el-progress { flex: 1; min-width: 80px; }
.progress-cell span { min-width: 42px; text-align: right; color: #909399; font-size: 12px; }
.pager { display: flex; justify-content: flex-end; margin-top: 18px; }
.form-tip { margin-top: 6px; color: #909399; font-size: 12px; }
.source-device-filter { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; color: #606266; font-size: 13px; }
.detail-summary { display: flex; flex-wrap: wrap; gap: 16px; margin-bottom: 12px; color: #606266; font-size: 13px; }
.create-steps { margin-bottom: 22px; }
.create-steps :deep(.el-step__title) { font-size: 13px; }
.migration-step-summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin: 4px 0 0 110px; }
.migration-step-summary > div { display: flex; flex-direction: column; gap: 3px; min-width: 0; padding: 8px 10px; border: 1px solid #ebeef5; border-radius: 8px; background: #f8f9fb; }
.migration-step-summary span { color: #909399; font-size: 12px; }
.migration-step-summary strong { color: #303133; font-size: 13px; overflow-wrap: anywhere; }
.status-count { display: inline-flex; align-items: center; justify-content: center; min-width: 32px; padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 600; line-height: 20px; }
.count-queued { color: #409eff; background: #ecf5ff; }
.count-progress { color: #e6a23c; background: #fdf6ec; }
.count-completed { color: #67c23a; background: #f0f9eb; }
.count-failed { color: #f56c6c; background: #fef0f0; }
.count-stopped { color: #909399; background: #f4f4f5; }
@media (max-width: 700px) {
  .migration-step-summary { grid-template-columns: repeat(2, minmax(0, 1fr)); margin-left: 0; }
}
</style>
