<template>
  <div class="tasks-page">
    <el-card class="page-card"><div class="page-toolbar"><div><h3>真机注册任务</h3><p>从已选择的容器中分配环境有效的云手机。未注册设备可注册新号；仅 RentWS 支持登出、封禁（含待审核、审核中）或申诉满 24 小时的设备复用原 WS 号码</p></div><div class="toolbar-actions"><el-button @click="$router.push('/registration-tasks/test')">流程测试</el-button><el-button type="primary" @click="openCreateTask"><el-icon><Plus /></el-icon>新建任务</el-button><el-button @click="fetchTasks"><el-icon><Refresh /></el-icon>刷新</el-button></div></div></el-card>
    <el-card>
      <div class="batch-toolbar"><el-button type="danger" plain :disabled="!selectedTasks.length" @click="deleteSelectedTasks">批量删除</el-button><span v-if="selectedTasks.length" class="batch-hint">已选择 {{ selectedTasks.length }} 个任务</span></div>
      <el-table :data="tasks" v-loading="loading" @selection-change="selectedTasks = $event" @sort-change="handleSortChange">
        <el-table-column type="selection" width="48" />
        <el-table-column prop="id" label="任务ID" min-width="230" show-overflow-tooltip sortable="custom" />
        <el-table-column prop="platform" label="注册平台" min-width="110" sortable="custom"><template #default="{ row }">{{ platformTypeLabel(row.platform) }}</template></el-table-column>
        <el-table-column prop="platformConfigName" label="配置名称" min-width="140"><template #default="{ row }">{{ row.platformConfigName || '-' }}</template></el-table-column>
        <el-table-column prop="country" label="国家" min-width="90" sortable="custom"><template #default="{ row }">{{ row.country || '-' }}</template></el-table-column>
        <el-table-column prop="total" label="目标成功数" min-width="100" sortable="custom" />
        <el-table-column prop="queued" label="队列中" min-width="90" sortable="custom"><template #default="{ row }"><span class="status-count count-queued">{{ row.queued || 0 }}</span></template></el-table-column>
        <el-table-column prop="inProgress" label="进行中" min-width="90" sortable="custom"><template #default="{ row }"><span class="status-count count-progress">{{ row.inProgress || 0 }}</span></template></el-table-column>
        <el-table-column prop="completed" label="已完成" min-width="90" sortable="custom"><template #default="{ row }"><span class="status-count count-completed">{{ row.completed || 0 }}</span></template></el-table-column>
        <el-table-column prop="failed" label="失败" min-width="80" sortable="custom"><template #default="{ row }"><span class="status-count count-failed">{{ row.failed || 0 }}</span></template></el-table-column>
        <el-table-column label="进度" width="190"><template #default="{ row }"><div class="progress-cell"><el-progress :percentage="taskProgress(row)" :status="taskStatus(row) === 'completed' ? 'success' : undefined" :stroke-width="8" /><span>{{ taskFinished(row) }}/{{ row.total || 0 }}</span></div></template></el-table-column>
        <el-table-column prop="createdAt" label="创建时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatTime(row.createdAt) }}</template></el-table-column>
        <el-table-column prop="completedAt" label="完成时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatTime(row.completedAt || (taskStatus(row) === 'completed' ? row.updatedAt : '')) }}</template></el-table-column>
        <el-table-column prop="status" label="状态" min-width="100" sortable="custom"><template #default="{ row }"><el-tag :type="taskType(taskStatus(row))">{{ taskLabel(row) }}</el-tag></template></el-table-column>
        <el-table-column prop="errorMessage" label="错误描述" min-width="240" show-overflow-tooltip sortable="custom"><template #default="{ row }"><span v-if="row.errorMessage" class="task-error">{{ row.errorMessage }}</span><span v-else class="empty-error">-</span></template></el-table-column>
        <el-table-column prop="stepTimeoutMinutes" label="每步超时" min-width="105" sortable="custom">
          <template #default="{ row }">{{ row.stepTimeoutMinutes || 3 }} 分钟</template>
        </el-table-column>
        <el-table-column prop="maxConcurrent" label="最大并发" min-width="100" sortable="custom">
          <template #default="{ row }">{{ row.maxConcurrent || '按容器' }}</template>
        </el-table-column>
        <el-table-column prop="retryOnFailure" label="换号重试" min-width="100" sortable="custom">
          <template #default="{ row }">{{ row.taskType === 'account_recovery' ? '—' : row.retryOnFailure === false ? '关闭' : row.numberRetryUnlimited ? '不限' : '开启' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="360" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="$router.push(`/registration-tasks/${row.id}`)">查看详情</el-button><el-button v-if="taskStatus(row) !== 'completed'" link type="primary" @click="openEditRetry(row)">修改</el-button><el-button v-if="taskStatus(row) !== 'running' && taskStatus(row) !== 'completed'" link type="success" @click="setTaskStatus(row, 'running')">启动</el-button><el-button v-if="taskStatus(row) === 'running'" link type="warning" @click="setTaskStatus(row, 'stopped')">暂停</el-button><el-button v-if="taskStatus(row) === 'completed' || taskStatus(row) === 'stopped'" link type="danger" @click="deleteTask(row)">删除</el-button></template></el-table-column>
      </el-table>
      <div class="pager"><el-pagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @size-change="fetchTasks" @current-change="fetchTasks" /></div>
    </el-card>
    <el-dialog v-model="createVisible" title="新建注册任务" width="min(660px, calc(100vw - 24px))" :close-on-click-modal="false">
      <el-alert v-if="createLoading" title="正在加载容器、设备和注册平台…" type="info" :closable="false" show-icon />
      <el-steps :active="createStep" finish-status="success" align-center class="registration-steps">
        <el-step title="注册平台" />
        <el-step title="设备与数量" />
        <el-step title="执行设置" />
      </el-steps>
      <el-form class="registration-create-form" label-width="128px">
        <div v-show="createStep === 1">
        <el-form-item label="任务容器" required>
          <el-select v-model="selectedContainerNumber"
                     :disabled="createLoading" placeholder="请选择一个容器" @change="handleTaskContainersChange">
            <el-option v-for="item in containers" :key="item.containerNumber"
                       :label="containerOptionLabel(item.containerNumber)"
                       :value="item.containerNumber" />
          </el-select>
          <div class="form-tip">每个任务只能选择一个容器，多个任务可在不同容器同时执行。</div>
          <el-alert v-if="occupiedEffectiveContainers.length" class="container-occupancy-alert" type="warning" :closable="false" show-icon
            :title="`以下容器当前被占用：${occupiedContainersText(occupiedEffectiveContainers)}。注册任务创建后需等待容器释放才能启动。`" />
        </el-form-item>
        <el-form-item label="WS状态">
          <el-select v-model="taskWsStatuses" multiple collapse-tags collapse-tags-tooltip clearable style="width:240px"
                     :disabled="createLoading || !taskCandidateDevices.length"
                     placeholder="全部" @change="handleTaskWsStatusChange">
            <el-option v-for="item in taskWsStatusOptions" :key="item.value" :label="item.label" :value="item.value" />
          </el-select>
          <div class="form-tip">可同时勾选多个WS状态，仅展示当前条件下符合条件的设备。</div>
        </el-form-item>
        <el-form-item label="指定设备">
          <el-select v-model="selectedTaskDeviceIds" class="registration-device-select" multiple clearable filterable
                     :loading="taskDevicesLoading" :disabled="createLoading || !taskDevices.length"
                     placeholder="不指定时分配所选容器的可用设备">
            <el-option v-for="item in taskDevices" :key="item.id" :value="item.id"
                       :label="`${item.containerNumber} / ${item.serialNumber}（${wsStatusLabel(item.wsStatus)}）`" />
          </el-select>
           <div class="form-tip">仅可选择当前任务容器的设备；仅 RentWS 平台可选择登出、封禁（含待审核、审核中）或申诉满 24 小时设备进行老号二次注册，其他平台只能选择未注册设备。</div>
        </el-form-item>
        <el-form-item label="自动创建设备">
          <el-checkbox v-model="autoCreateEnabled" :disabled="createLoading" @change="handleAutoCreateChange">自动创建新设备</el-checkbox>
          <div class="form-tip">自动创建的新设备用于新号注册；每条明细轮到调度时单独创建 1 台，并自创建请求起按每步超时等待设备就绪，数量会同步计入目标成功数。</div>
        </el-form-item>
        <template v-if="autoCreateEnabled">
          <el-form-item label="创建设备数量" required>
            <el-input-number v-model="autoCreateCount" :disabled="createLoading" :min="1" :precision="0" controls-position="right" />
            <span class="field-unit">台</span>
            <div class="form-tip">当前容器剩余可创建 {{ autoCreateAvailableSlots }} 台；设备环境满足后自动加入任务。</div>
          </el-form-item>
        </template>
        <el-form-item label="目标成功数" class="registration-target" required>
          <el-input-number v-model="targetCount" class="registration-target-count"
                           :min="minTargetCount" :max="maxTargetCount" :precision="0" :controls="false"
                           :disabled="createLoading || !maxTargetCount" />
          <span class="field-unit">台</span>
          <div class="form-tip">{{ targetCountHint }}</div>
        </el-form-item>
        </div>
        <div v-show="createStep === 0">
        <el-form-item label="注册平台" required>
          <el-select v-model="taskPlatformCode" :loading="createLoading" :disabled="createLoading || !platformTypeOptions.length" @change="handlePlatformTypeChange">
            <el-option v-for="item in platformTypeOptions" :key="item.code" :label="item.label" :value="item.code" />
          </el-select>
           <div class="form-tip">仅 RentWS 平台支持选择登出、封禁（含待审核、审核中）设备进行老号二次注册；其他平台只能新号注册。</div>
        </el-form-item>
        <el-form-item label="配置名称" required>
          <el-select v-model="taskPlatformConfigId" :loading="createLoading" :disabled="createLoading || !platformConfigOptions.length" @change="refreshDDD">
            <el-option v-for="item in platformConfigOptions" :key="item.id" :label="item.name" :value="item.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="国家" :required="!isRecoverySelection">
          <el-input v-if="taskPlatform === 'rentws'" :model-value="rentWSCountry" :disabled="isRecoverySelection" readonly />
          <el-select v-else v-model="taskCountry" :loading="countryOptionsLoading" :disabled="isRecoverySelection || !countryOptions.length"
                     filterable :remote="false" placeholder="搜索或选择国家" @change="syncSelectedCountry">
            <el-option v-for="item in countryOptions" :key="item.id" :label="countryDisplayName(item)" :value="item.title || item.name" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="taskPlatform === '5sim' && selectedCountryOption && !isRecoverySelection" label="服务商">
          <el-select v-model="taskOperator" filterable :loading="countryOptionsLoading" :disabled="createLoading">
            <el-option label="任意服务商（any）" value="any" />
            <el-option v-for="operator in selectedCountryOperators" :key="operator.name"
                       :label="operatorOptionLabel(operator)" :value="operator.name" />
          </el-select>
          <div class="form-tip">默认由 5sim 自动分配；选择具体服务商后，后续请求号码会使用该服务商。</div>
        </el-form-item>
        </div>
        <div v-show="createStep === 2">
        <el-form-item label="每步超时" required>
          <el-input-number v-model="createStepTimeout" :min="1" :precision="0" controls-position="right" />
          <span class="field-unit">分钟</span>
          <div class="form-tip">请求注册平台 OTP 固定 3 分钟超时，不受此项影响。</div>
        </el-form-item>
        <el-form-item label="最大并发">
          <el-input-number v-model="createMaxConcurrent" :min="0" :precision="0" controls-position="right" />
          <div class="form-tip">0 表示不额外限制；每个容器的实际并发仍不超过该容器在线上限。</div>
        </el-form-item>
        <el-form-item label="换号重试">
          <el-switch v-model="createRetryOnFailure" :disabled="isRecoverySelection" />
          <div class="form-tip">适用于 RentWS 新号注册，老号找回使用原 WS 号码。</div>
        </el-form-item>
        <el-form-item label="完成后关机">
          <el-switch v-model="createShutdownAfterCompletion" :disabled="createLoading" />
          <div class="form-tip">任务完成或停止后，自动关闭本任务使用的设备。</div>
        </el-form-item>
        <el-form-item label="每台设备尝试次数">
          <el-input-number v-model="createNumberAttemptLimit" :disabled="isRecoverySelection || !createRetryOnFailure" :min="0" :precision="0" controls-position="right" />
          <span class="field-unit">次，包含首次注册</span>
          <div class="form-tip">0 表示不限次数，一直换号直到成功。</div>
        </el-form-item>
        </div>
        <div v-show="createStep === 0">
        <template v-if="dddSupported">
          <el-form-item label="优先区号">
            <div class="ddd-picker">
              <button type="button" class="ddd-trigger" :disabled="isRecoverySelection" @click="dddPickerOpen = !dddPickerOpen"><span>{{ taskDDD.length === dddOptions.length ? '全部区号 — 不限地区' : `已选择 ${taskDDD.length} 个区号` }}</span><span class="ddd-chevron">⌃</span></button>
              <div v-if="dddPickerOpen && !isRecoverySelection" class="ddd-panel" @click.stop>
                <div class="ddd-panel-toolbar"><el-input v-model="dddSearch" size="small" placeholder="区号" clearable /><el-button link type="primary" @click="taskDDD = [...dddOptions]">全选</el-button><el-button link @click="taskDDD = []">全不选</el-button></div>
                <div class="ddd-grid"><label v-for="item in filteredDDDOptions" :key="item" class="ddd-option"><input v-model="taskDDD" type="checkbox" :value="item" /> <span>{{ item }}</span></label></div>
              </div>
            </div>
          </el-form-item>
        </template>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="createVisible = false">取消</el-button>
        <el-button v-if="createStep > 0" @click="createStep -= 1">上一步</el-button>
        <el-button v-if="createStep < 2" type="primary" :disabled="createLoading" @click="nextCreateStep">下一步</el-button>
        <el-button v-if="createStep === 2" type="primary" :loading="createLoading" :disabled="createLoading || !targetCount || (autoCreateEnabled && !autoCreateCount) || !taskPlatform || !taskPlatformConfigId || (dddSupported && !taskDDD.length) || (taskPlatform !== 'rentws' && !selectedCountryId)" @click="createTask">创建任务</el-button>
      </template>
    </el-dialog>
    <el-dialog v-model="editRetryVisible" title="修改注册任务" width="min(520px, calc(100vw - 24px))">
      <el-steps :active="editStep" finish-status="success" align-center class="registration-steps">
        <el-step title="执行参数" />
        <el-step title="重试设置" />
      </el-steps>
      <el-form class="registration-create-form" label-width="128px">
        <div v-show="editStep === 0">
        <el-form-item label="每步超时" required>
          <el-input-number v-model="editStepTimeout" :min="1" :precision="0" controls-position="right" />
          <span class="field-unit">分钟</span>
          <div class="form-tip">新设置从下一次注册尝试起生效；请求注册平台 OTP 固定 3 分钟超时。</div>
        </el-form-item>
        <el-form-item label="最大并发">
          <el-input-number v-model="editMaxConcurrent" :min="0" :precision="0" controls-position="right" />
          <div class="form-tip">0 表示不额外限制；每个容器的实际并发仍不超过该容器在线上限。</div>
        </el-form-item>
        </div>
        <div v-show="editStep === 1">
        <el-form-item label="换号重试">
          <el-switch v-model="editRetryOnFailure" :disabled="!editSupportsRetry" />
          <div class="form-tip">保存后对后续失败生效，已安排的尝试会继续执行。</div>
        </el-form-item>
        <el-form-item label="每台设备尝试次数">
          <el-input-number v-model="editNumberAttemptLimit" :disabled="!editSupportsRetry || !editRetryOnFailure" :min="0" :precision="0" controls-position="right" />
          <span class="field-unit">次，包含首次注册</span>
          <div class="form-tip">0 表示不限次数，一直换号直到成功。</div>
        </el-form-item>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="editRetryVisible = false">取消</el-button>
        <el-button v-if="editStep > 0" @click="editStep -= 1">上一步</el-button>
        <el-button v-if="editStep < 1" type="primary" @click="nextEditStep">下一步</el-button>
        <el-button v-if="editStep === 1" type="primary" :loading="savingRetry" @click="saveRetry">保存</el-button>
      </template>
    </el-dialog>

  </div>
</template>
<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh } from '@element-plus/icons-vue'
import api from '@/api'
import { useListSort } from '@/composables/useListSort'
import { containerOccupancyLabel, occupiedContainersText } from '@/utils/containerOccupancy'
import { getErrorMessage } from '@/utils/errors'
import { canReuseRegistrationNumber } from '@/utils/registrationDevices'
const tasks = ref([]); const selectedTasks = ref([]); const loading = ref(false); const page = ref(1); const pageSize = ref(20); const total = ref(0); const details = ref([]); const detailVisible = ref(false); const detailLoading = ref(false); const selectedDetail = ref(null); const detailStep = ref(0); let detailTimer
const createVisible = ref(false); const createLoading = ref(false); const platforms = ref([]); const taskPlatformCode = ref(''); const taskPlatformConfigId = ref(''); const taskCountry = ref(''); const countryOptions = ref([]); const countryOptionsLoading = ref(false); const selectedCountryId = ref(null); const selectedCountryKey = ref(''); const containers = ref([]); const selectedContainerNumber = ref(''); const devicesByContainer = ref({}); const selectedTaskDeviceIds = ref([]); const taskWsStatuses = ref([]); const taskDevicesLoading = ref(false); const dddOptions = ref([11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99]); const taskDDD = ref([...dddOptions.value]); const dddSupported = ref(false); const dddPickerOpen = ref(false); const dddSearch = ref('')
const taskOperator = ref('any')
const platformTypeLabels = { rentws: 'RentWS', smsman: 'SMS-Man', onlinesim: 'Onlinesim', smsbus: 'SMS-Bus', '5sim': '5sim' }
const platformTypeLabel = code => platformTypeLabels[String(code || '').toLowerCase()] || code || '-'
const selectedPlatformConfig = computed(() => platforms.value.find(item => item.id === taskPlatformConfigId.value) || null)
const taskPlatform = computed(() => taskPlatformCode.value)
const platformTypeOptions = computed(() => {
  const seen = new Map()
  for (const item of platforms.value) {
    if (!seen.has(item.code)) seen.set(item.code, platformTypeLabel(item.code))
  }
  return [...seen.entries()].map(([code, label]) => ({ code, label }))
})
const platformConfigOptions = computed(() => platforms.value.filter(item => item.code === taskPlatformCode.value))
const isRecoveryPlatform = computed(() => taskPlatform.value === 'rentws')
const defaultNumberAttemptLimit = 5
const createNumberAttemptLimit = ref(defaultNumberAttemptLimit)
const autoCreateEnabled = ref(false)
const autoCreateCount = ref(1)
const createRetryOnFailure = ref(true)
const createShutdownAfterCompletion = ref(true)
const createMaxConcurrent = ref(0)
const createStep = ref(0)
const createStepTimeout = ref(3)
const editRetryVisible = ref(false)
const editRetryOnFailure = ref(true)
const editNumberAttemptLimit = ref(defaultNumberAttemptLimit)
const editStepTimeout = ref(3)
const editMaxConcurrent = ref(0)
const editStep = ref(0)
const editSupportsRetry = ref(true)
const editingTaskId = ref('')
const savingRetry = ref(false)
const effectiveTaskContainers = computed(() => selectedContainerNumber.value
  ? containers.value.filter(container => container.containerNumber === selectedContainerNumber.value)
  : [])
const occupiedEffectiveContainers = computed(() => effectiveTaskContainers.value.filter(container => container.occupant))
const taskCandidateDevices = computed(() =>
  effectiveTaskContainers.value
    .flatMap(({ containerNumber }) => devicesByContainer.value[containerNumber] || [])
    .filter(device => isRegistrationCandidate(device)))
const taskWsStatusOptions = [
  { label: '未注册', value: 'unregistered' },
  { label: '注册中', value: 'registering' },
  { label: '选择生日', value: 'birthday_select' },
  { label: '家长关联', value: 'parental_link' },
  { label: '正常', value: 'normal' },
  { label: '登出', value: 'logout' },
  { label: '封禁', value: 'banned' },
  { label: '待审核', value: 'pending_review' },
  { label: '审核中', value: 'in_review' },
  { label: '禁言', value: 'muted' },
  { label: '申诉中', value: 'appealing' },
  { label: '异常', value: 'abnormal' }
]
const taskDevices = computed(() => taskCandidateDevices.value.filter(device => {
  if (!taskWsStatuses.value.length) return true
  const status = String(device.wsStatus || '').trim().toLowerCase() || 'unknown'
  return taskWsStatuses.value.includes(status)
}))
const selectedTaskDevices = computed(() => taskDevices.value.filter(device => selectedTaskDeviceIds.value.includes(device.id)))

const openEditRetry = row => {
  editStep.value = 0
  editingTaskId.value = row.id
  editRetryOnFailure.value = row.retryOnFailure !== false
  editNumberAttemptLimit.value = row.numberRetryUnlimited ? 0 : (row.numberRetryLimit || defaultNumberAttemptLimit)
  editStepTimeout.value = row.stepTimeoutMinutes || 3
  editMaxConcurrent.value = row.maxConcurrent || 0
  editSupportsRetry.value = row.taskType !== 'account_recovery'
  editRetryVisible.value = true
}

const saveRetry = async () => {
  if (!editingTaskId.value || savingRetry.value) return
  if (!Number.isInteger(editStepTimeout.value) || editStepTimeout.value < 1) {
    ElMessage.warning('每步超时必须为正整数分钟')
    return
  }
  if (!Number.isInteger(editMaxConcurrent.value) || editMaxConcurrent.value < 0) {
    ElMessage.warning('最大并发必须为非负整数')
    return
  }
  if (editSupportsRetry.value && editRetryOnFailure.value && (!Number.isInteger(editNumberAttemptLimit.value) || editNumberAttemptLimit.value < 0)) {
    ElMessage.warning('每台设备尝试次数必须为非负整数')
    return
  }
  savingRetry.value = true
  try {
    const options = { stepTimeoutMinutes: editStepTimeout.value, maxConcurrent: editMaxConcurrent.value }
    if (editSupportsRetry.value) {
      options.retryOnFailure = editRetryOnFailure.value
      if (editRetryOnFailure.value) options.numberRetryLimit = editNumberAttemptLimit.value
    }
    await api.put(`/registration/tasks/${editingTaskId.value}`, options)
    editRetryVisible.value = false
    ElMessage.success('注册任务配置已保存')
    await fetchTasks(true)
  } catch (error) {
    ElMessage.error(error.message || '保存注册任务配置失败')
  } finally {
    savingRetry.value = false
  }
}
const candidatesForContainer = containerNumber => {
  const devices = devicesByContainer.value[containerNumber] || []
  return {
    registration: devices.filter(device => String(device.wsStatus || '').trim().toLowerCase() === 'unregistered'),
    recovery: isRecoveryPlatform.value ? devices.filter(device => canReuseRegistrationNumber(device)) : []
  }
}
const containerOptionLabel = containerNumber => {
  const { registration, recovery } = candidatesForContainer(containerNumber)
  const total = registration.length + recovery.length
  const breakdown = registration.length && recovery.length ? `，新号 ${registration.length} / 找回 ${recovery.length}` : ''
  const container = containers.value.find(item => item.containerNumber === containerNumber)
  return `${containerNumber}（${containerOccupancyLabel(container)}，可选 ${total} 台${breakdown}）`
}
const registrationDevices = computed(() => selectedTaskDevices.value.length
  ? selectedTaskDevices.value
  : taskDevices.value.filter(device => isRegistrationCandidate(device)))
const autoCreateTargetCount = computed(() => autoCreateEnabled.value ? Math.max(0, Number(autoCreateCount.value) || 0) : 0)
const autoCreateAvailableSlots = computed(() => {
  const container = containers.value.find(item => item.containerNumber === selectedContainerNumber.value)
  return Math.max(0, Number(container?.availableSlots) || 0)
})
const maxTargetCount = computed(() => registrationDevices.value.length + autoCreateTargetCount.value)
const minTargetCount = computed(() => {
  const autoCount = autoCreateTargetCount.value
  if (selectedTaskDevices.value.length) return selectedTaskDevices.value.length + autoCount
  if (autoCount > 0) return autoCount
  return maxTargetCount.value > 0 ? 1 : 0
})
const targetCountEdited = ref(false)
const targetCountInput = ref(0)
const targetCount = computed({
  get() {
    if (!targetCountEdited.value) return maxTargetCount.value
    const value = Number(targetCountInput.value)
    if (!Number.isFinite(value)) return minTargetCount.value
    return Math.min(maxTargetCount.value, Math.max(minTargetCount.value, Math.trunc(value)))
  },
  set(value) {
    targetCountEdited.value = true
    const numeric = Number(value)
    targetCountInput.value = Number.isFinite(numeric)
      ? Math.min(maxTargetCount.value, Math.max(minTargetCount.value, Math.trunc(numeric)))
      : minTargetCount.value
  }
})
const targetDeviceCount = computed(() => Math.max(0, Math.min(registrationDevices.value.length, targetCount.value - autoCreateTargetCount.value)))
const effectiveRegistrationDevices = computed(() => selectedTaskDevices.value.length
  ? selectedTaskDevices.value
  : registrationDevices.value.slice(0, targetDeviceCount.value))
const recoveryCount = computed(() => effectiveRegistrationDevices.value.filter(device => canReuseRegistrationNumber(device)).length)
const newRegistrationCount = computed(() => targetCount.value - recoveryCount.value)
const isRecoverySelection = computed(() => recoveryCount.value > 0 && newRegistrationCount.value === 0)
const taskCountSummary = computed(() => [
  newRegistrationCount.value ? `新号注册 ${newRegistrationCount.value} 台` : '',
  recoveryCount.value ? `老号找回 ${recoveryCount.value} 台` : ''
].filter(Boolean).join('，'))
const targetCountHint = computed(() => {
  if (!maxTargetCount.value) return '当前范围内没有可自动分配的设备，且未设置自动创建数量。'
  const parts = []
  if (targetDeviceCount.value) {
    parts.push(selectedTaskDevices.value.length ? `已指定 ${targetDeviceCount.value} 台` : `从符合条件的设备中分配 ${targetDeviceCount.value} 台`)
  }
  if (autoCreateTargetCount.value) parts.push(`自动创建 ${autoCreateTargetCount.value} 台`)
  parts.push(`当前条件下最多 ${maxTargetCount.value} 台`)
  return `${parts.join('，')}，${taskCountSummary.value}。`
})
const filteredDDDOptions = computed(() => dddOptions.value.filter(item => String(item).includes(dddSearch.value.trim())))
let refreshTimer
const fetchTasks = async (showLoading = false) => { if (showLoading) loading.value = true; try { const res = await api.get('/registration/tasks', { params: { page: page.value, page_size: pageSize.value, ...sortParams() } }); tasks.value = res.data.data || []; total.value = res.data.total || 0 } catch (e) { if (showLoading) ElMessage.error(e.message || '获取任务失败') } finally { if (showLoading) loading.value = false } }
const { handleSortChange, sortParams } = useListSort(fetchTasks)
const setTaskStatus = async (row, status) => { if (status === 'running' && taskStatus(row) === 'completed') { ElMessage.warning('已完成的任务不能重新启动'); return }; try { await api.put(`/registration/tasks/${row.id}/status`, null, { params: { status } }); ElMessage.success(status === 'running' ? '任务已启动' : '任务已暂停'); fetchTasks() } catch (e) { ElMessage.error(getErrorMessage(e, '更新任务状态失败')) } }
const deleteTask = async row => { try { await ElMessageBox.confirm('删除后任务及其注册明细不可恢复，是否继续？', '确认删除注册任务', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' }); await api.delete(`/registration/tasks/${row.id}`); ElMessage.success('注册任务已删除'); await fetchTasks() } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '删除注册任务失败') } }
const deleteSelectedTasks = async () => {
  const deletable = selectedTasks.value.filter(row => ['completed', 'stopped'].includes(taskStatus(row)))
  const skipped = selectedTasks.value.length - deletable.length
  if (!deletable.length) { ElMessage.warning('选中的任务没有可删除的任务'); return }
  await ElMessageBox.confirm(`将删除 ${deletable.length} 个可删除任务${skipped ? `，跳过 ${skipped} 个未完成任务` : ''}。删除后不可恢复，是否继续？`, '确认批量删除', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
  const results = await Promise.allSettled(deletable.map(row => api.delete(`/registration/tasks/${row.id}`)))
  const failed = results.filter(result => result.status === 'rejected').length
  selectedTasks.value = []
  await fetchTasks()
  if (failed) ElMessage.warning(`${deletable.length - failed} 个任务已删除，${failed} 个删除失败`)
  else ElMessage.success(`${deletable.length} 个任务已删除`)
}
const detailSteps = [
  { key: 'prepare', title: '准备云手机', description: '确认设备和在线容量', detail: '确认设备符合条件；需要开机且容量已满时才释放一个在线名额。' },
  { key: 'number', title: '请求平台号码', description: '本平台请求注册平台', detail: '向任务配置的注册平台请求可用号码，并保存租用信息。' },
  { key: 'register', title: '下发注册', description: '云手机开始注册', detail: '设备确认开机后，下发 device.register.start，等待云手机进入注册流程。' },
  { key: 'otp-request', title: '请求 OTP', description: '云手机请求验证码', detail: '云手机发起 OTP 请求，本平台持续向注册平台查询验证码，等待上限固定为 3 分钟。' },
  { key: 'otp-push', title: '推送 OTP', description: '平台下发验证码', detail: '获取 OTP 后向云手机下发 device.otp.push，并等待注册结果。' },
  { key: 'result', title: '注册结果', description: '云手机回传结果', detail: '只有注册成功才计入目标数量。开启换号重试时，已有租赁的注册失败后会在原设备上调用平台换号接口。' }
]
const detailActiveStep = computed(() => detailStepIndex(selectedDetail.value))
const stepIndexForText = (currentStep, status) => { const text = String(currentStep || '').replace(/\s+/g, ''); if (status === 'failed' || text.includes('注册失败') || text.includes('等待注册结果') || text.includes('注册完成')) return 5; if (text.includes('等待未注册云手机') || text.includes('等待适配器在线') || text.includes('准备') || text.includes('设备开机') || text.includes('设备准备完成')) return 0; if (text.includes('平台换号') || text.includes('租号') || text.includes('平台号码') || text.includes('注册号码')) return 1; if (text.includes('等待下发注册') || text.includes('下发注册') || text.includes('云手机开始注册') || text.includes('等待云手机请求OTP') || text.includes('重新登录')) return 2; if (text.includes('请求OTP') || text.includes('请求验证码')) return 3; if (text.includes('推送OTP') || text.includes('下发验证码')) return 4; if (text.includes('结果') || text.includes('注册结果')) return 5; return 0 }
const detailStepIndex = detail => { if (!detail) return 0; if (detail.status === 'completed') return 5; return stepIndexForText(detail.currentStep, detail.status) }
const detailStepStatus = index => { const current = detailActiveStep.value; const status = selectedDetail.value?.status; if (status === 'completed' || index < current) return '已完成'; if (status === 'failed' && index === current) return '失败'; if (index === current) return '进行中'; return '待执行' }
const detailStepType = index => detailStepStatus(index) === '已完成' ? 'success' : detailStepStatus(index) === '失败' ? 'danger' : detailStepStatus(index) === '进行中' ? 'primary' : 'info'
const detailStatusLabel = status => ({ queued: '排队中', in_progress: '进行中', completed: '已完成', failed: '失败' }[status] || status || '未知')
const detailStatusType = status => status === 'completed' ? 'success' : status === 'failed' ? 'danger' : status === 'in_progress' ? 'primary' : 'info'
const selectDetail = row => { selectedDetail.value = row; detailStep.value = detailStepIndex(row) }
const fetchDetails = async (showLoading = false) => { if (!detailVisible.value || !selectedDetail.value?.taskId) return; if (showLoading) detailLoading.value = true; try { const res = await api.get(`/registration/tasks/${selectedDetail.value.taskId}/details`); details.value = res.data.data || []; const previousId = selectedDetail.value.id; const current = details.value.find(item => item.id === previousId) || details.value[0]; if (current) { selectedDetail.value = current; if (current.id !== previousId) detailStep.value = detailStepIndex(current) } } catch (e) { if (showLoading) ElMessage.error(e.message || '获取注册详情失败') } finally { if (showLoading) detailLoading.value = false } }
const openDetails = async row => { detailVisible.value = true; detailLoading.value = true; try { const res = await api.get(`/registration/tasks/${row.id}/details`); details.value = res.data.data || []; selectDetail(details.value[0]) } catch (e) { ElMessage.error(e.message || '获取注册详情失败') } finally { detailLoading.value = false } if (detailTimer) clearInterval(detailTimer); detailTimer = window.setInterval(() => fetchDetails(false), 3000) }
const closeDetails = () => { if (detailTimer) { clearInterval(detailTimer); detailTimer = null } selectedDetail.value = null; detailStep.value = 0 }
const countryDisplayName = item => {
  const fallback = item?.title || item?.name || '-'
  let name = fallback
  if (item?.code) {
    try { name = new Intl.DisplayNames(['zh-CN'], { type: 'region' }).of(item.code.toUpperCase()) || fallback } catch { name = fallback }
  }
  const callingCode = String(item?.callingCode || '').replace(/^\+/, '').trim()
  return callingCode ? `${name}+${callingCode}` : name
}
const selectedCountryOption = computed(() => countryOptions.value.find(option => (option.title || option.name) === taskCountry.value) || null)
const selectedCountryOperators = computed(() => selectedCountryOption.value?.operators || [])
const formatOperatorPrice = value => {
  const price = Number(value)
  return Number.isFinite(price) && price > 0 ? `$${price.toFixed(2)}` : '价格未知'
}
const operatorOptionLabel = operator => `${operator.name}（库存 ${operator.available ?? 0}，${formatOperatorPrice(operator.price)}）`
const syncSelectedCountry = value => { const item = countryOptions.value.find(option => (option.title || option.name) === value); selectedCountryId.value = taskPlatform.value !== 'rentws' ? (item?.id ?? null) : null; selectedCountryKey.value = taskPlatform.value !== 'rentws' ? (item?.countryKey || '') : ''; taskOperator.value = 'any' }
const rentWSCountry = '巴西'
const handlePlatformTypeChange = async () => {
  taskPlatformConfigId.value = platformConfigOptions.value[0]?.id || ''
  await refreshDDD()
}
const refreshDDD = async () => {
  const platformCode = taskPlatform.value
  const platformConfigId = taskPlatformConfigId.value
  const platform = selectedPlatformConfig.value
  dddSupported.value = platformCode === 'rentws' || !!platform?.dddSupported
  taskDDD.value = dddSupported.value ? [...dddOptions.value] : []
  if (!dddSupported.value) dddPickerOpen.value = false
  selectedCountryId.value = null
  selectedCountryKey.value = ''
  taskCountry.value = ''
  taskOperator.value = 'any'
  taskWsStatuses.value = []
  const eligibleIDs = new Set(taskDevices.value.map(device => device.id))
  selectedTaskDeviceIds.value = selectedTaskDeviceIds.value.filter(id => eligibleIDs.has(id))
  countryOptions.value = []
  countryOptionsLoading.value = false
  if (platformCode === 'rentws') return
  countryOptionsLoading.value = true
  try {
    const res = await api.get(`/system/registration-platforms/${platformCode}/options`, { params: { configId: platformConfigId } })
    if (platformConfigId !== taskPlatformConfigId.value || platformCode !== taskPlatform.value) return
    countryOptions.value = res.data || []
    if (countryOptions.value.length === 1) {
      taskCountry.value = countryOptions.value[0].title || countryOptions.value[0].name || ''
      syncSelectedCountry(taskCountry.value)
    }
  } catch (error) {
    if (platformConfigId === taskPlatformConfigId.value && platformCode === taskPlatform.value) ElMessage.error(error.message || '获取平台注册国家列表失败')
  } finally {
    if (platformConfigId === taskPlatformConfigId.value && platformCode === taskPlatform.value) countryOptionsLoading.value = false
  }
}
function isRegistrationLoadCandidate(device) {
  const status = String(device.wsStatus || '').trim().toLowerCase()
  return String(device.environmentStatus || '').trim().toLowerCase() === 'valid' &&
    (status === 'unregistered' || canReuseRegistrationNumber(device))
}
function isRegistrationCandidate(device) {
  if (!isRegistrationLoadCandidate(device)) return false
  const status = String(device.wsStatus || '').trim().toLowerCase()
  return status === 'unregistered' || isRecoveryPlatform.value
}
const fetchContainerCandidates = async containerNumber => {
  const pageSize = 1000
  const candidates = new Map()
  for (let page = 1; ; page++) {
    const res = await api.get('/devices/list', { params: { containerNumber, page, page_size: pageSize } })
    const devices = res.data?.data || []
    for (const device of devices) {
      if (isRegistrationLoadCandidate(device)) candidates.set(device.id, device)
    }
    if (devices.length < pageSize || page * pageSize >= res.data?.total) break
  }
  return [...candidates.values()]
}

const loadTaskDevices = async () => {
  taskDevicesLoading.value = true
  try {
    const results = await Promise.allSettled(containers.value.map(async ({ containerNumber }) =>
      [containerNumber, await fetchContainerCandidates(containerNumber)]))
    devicesByContainer.value = Object.fromEntries(results
      .filter(result => result.status === 'fulfilled')
      .map(result => result.value))
    if (results.some(result => result.status === 'rejected')) {
      ElMessage.error('部分容器的可选设备加载失败')
    }
  } finally {
    taskDevicesLoading.value = false
  }
}

const wsStatusLabel = status => ({ unregistered: '未注册', registering: '注册中', birthday_select: '选择生日', parental_link: '家长关联', normal: '正常', registered: '正常', logout: '登出', logged_out: '登出', banned: '封禁', pending_review: '待审核', in_review: '审核中', muted: '禁言', appealing: '申诉中', abnormal: '异常' }[status] || status || '未知')
const handleTaskContainersChange = () => {
  taskWsStatuses.value = []
  const eligibleIDs = new Set(taskDevices.value.map(device => device.id))
  selectedTaskDeviceIds.value = selectedTaskDeviceIds.value.filter(id => eligibleIDs.has(id))
}
const handleTaskWsStatusChange = () => {
  const eligibleIDs = new Set(taskDevices.value.map(device => device.id))
  selectedTaskDeviceIds.value = selectedTaskDeviceIds.value.filter(id => eligibleIDs.has(id))
}
const handleAutoCreateChange = enabled => {
  if (!enabled) return
  if (!Number.isInteger(autoCreateCount.value) || autoCreateCount.value < 1) autoCreateCount.value = 1
}
const openCreateTask = async () => { createStep.value = 0; createStepTimeout.value = 3; createMaxConcurrent.value = 0; createRetryOnFailure.value = true; createShutdownAfterCompletion.value = true; createNumberAttemptLimit.value = defaultNumberAttemptLimit; autoCreateEnabled.value = false; autoCreateCount.value = 1; targetCountEdited.value = false; targetCountInput.value = 0; taskOperator.value = 'any'; createVisible.value = true; createLoading.value = true; platforms.value = []; taskPlatformCode.value = ''; taskPlatformConfigId.value = ''; taskCountry.value = ''; countryOptions.value = []; selectedCountryId.value = null; selectedCountryKey.value = ''; selectedContainerNumber.value = ''; devicesByContainer.value = {}; selectedTaskDeviceIds.value = []; taskWsStatuses.value = []; taskDDD.value = [...dddOptions.value]; dddSupported.value = false; dddPickerOpen.value = false; dddSearch.value = ''; try { const [platformRes, containerRes] = await Promise.all([api.get('/system/registration-platforms'), api.get('/containers/list')]); platforms.value = (platformRes.data || []).filter(item => item.enabled && item.id); containers.value = containerRes.data || []; const first = platforms.value[0]; taskPlatformCode.value = first?.code || ''; taskPlatformConfigId.value = platforms.value.find(item => item.code === taskPlatformCode.value)?.id || ''; if (taskPlatformConfigId.value) await refreshDDD(); await loadTaskDevices() } catch (e) { ElMessage.error(e.message || '获取平台注册配置失败') } finally { createLoading.value = false } }
const nextCreateStep = () => {
  if (createLoading.value) return
  if (createStep.value === 0) {
    if (!taskPlatform.value) { ElMessage.warning('请选择注册平台'); return }
    if (!taskPlatformConfigId.value) { ElMessage.warning('请选择配置名称'); return }
    if (taskPlatform.value !== 'rentws' && !taskCountry.value) { ElMessage.warning('请选择国家'); return }
    if (dddSupported.value && !taskDDD.value.length) { ElMessage.warning('请选择至少一个优先区号'); return }
  }
  if (createStep.value === 1) {
    if (!selectedContainerNumber.value) { ElMessage.warning('请选择任务容器'); return }
    if (autoCreateEnabled.value) {
      if (!Number.isInteger(autoCreateCount.value) || autoCreateCount.value < 1) { ElMessage.warning('自动创建设备数量必须为正整数'); return }
      if (autoCreateCount.value > autoCreateAvailableSlots.value) { ElMessage.warning(`容器剩余设备容量不足，最多可创建 ${autoCreateAvailableSlots.value} 台`); return }
    }
    if (!targetCount.value) { ElMessage.warning('请先选择设备或设置自动创建数量'); return }
  }
  dddPickerOpen.value = false
  if (createStep.value < 2) createStep.value += 1
}
const nextEditStep = () => {
  if (!Number.isInteger(editStepTimeout.value) || editStepTimeout.value < 1) { ElMessage.warning('每步超时必须为正整数分钟'); return }
  if (!Number.isInteger(editMaxConcurrent.value) || editMaxConcurrent.value < 0) { ElMessage.warning('最大并发必须为非负整数'); return }
  if (editStep.value < 1) editStep.value += 1
}
const createTask = async () => {
  if (!selectedContainerNumber.value) {
    ElMessage.warning('请选择任务容器')
    return
  }
  if (!isRecoverySelection.value && createRetryOnFailure.value && (!Number.isInteger(createNumberAttemptLimit.value) || createNumberAttemptLimit.value < 0)) {
    ElMessage.warning('每台设备尝试次数必须为非负整数')
    return
  }
  if (!Number.isInteger(createStepTimeout.value) || createStepTimeout.value < 1) {
    ElMessage.warning('每步超时必须为正整数分钟')
    return
  }
  if (!Number.isInteger(createMaxConcurrent.value) || createMaxConcurrent.value < 0) {
    ElMessage.warning('最大并发必须为非负整数')
    return
  }
  if (!isRecoverySelection.value && taskPlatform.value !== 'rentws' && !taskCountry.value) {
    ElMessage.warning('请选择国家')
    return
  }
  if (autoCreateEnabled.value) {
    if (!Number.isInteger(autoCreateCount.value) || autoCreateCount.value < 1) {
      ElMessage.warning('自动创建设备数量必须为正整数')
      return
    }
    if (autoCreateCount.value > autoCreateAvailableSlots.value) {
      ElMessage.warning(`容器剩余设备容量不足，最多可创建 ${autoCreateAvailableSlots.value} 台`)
      return
    }
  }
  const selectedDevices = effectiveRegistrationDevices.value
  const count = targetCount.value
  if (!count) {
    ElMessage.warning('当前范围内没有可用设备')
    return
  }
  try {
    const autoCreateSummary = autoCreateTargetCount.value ? `（含自动创建 ${autoCreateTargetCount.value} 台）` : ''
    const occupiedHint = occupiedEffectiveContainers.value.length
      ? `\n\n注意：以下容器当前被占用：${occupiedContainersText(occupiedEffectiveContainers.value)}。任务创建后需等待容器释放才能启动。`
      : ''
    await ElMessageBox.confirm(`${taskCountSummary.value}${autoCreateSummary}。${occupiedHint}确定创建任务吗？`, '新建注册任务')
    const payload = {
      count,
      shutdownAfterCompletion: createShutdownAfterCompletion.value,
      maxConcurrent: createMaxConcurrent.value,
      stepTimeoutMinutes: createStepTimeout.value,
      deviceIds: selectedDevices.map(device => device.id),
      containerNumber: selectedContainerNumber.value,
      platform: taskPlatform.value,
      platformConfigId: taskPlatformConfigId.value
    }
    if (autoCreateEnabled.value) {
      payload.autoCreateContainer = selectedContainerNumber.value
      payload.autoCreateCount = autoCreateCount.value
    }
    if (isRecoverySelection.value) {
      payload.taskType = 'account_recovery'
    } else {
      payload.taskType = recoveryCount.value ? 'mixed' : 'new_registration'
      payload.retryOnFailure = createRetryOnFailure.value
      if (createRetryOnFailure.value) payload.numberRetryLimit = createNumberAttemptLimit.value
      payload.country = taskPlatform.value === 'rentws' ? rentWSCountry : taskCountry.value
      payload.countryKey = taskPlatform.value === 'rentws' ? '' : selectedCountryKey.value
      if (taskPlatform.value === '5sim') payload.operator = taskOperator.value || 'any'
      payload.ddd = dddSupported.value ? taskDDD.value : (selectedCountryId.value ? [selectedCountryId.value] : [])
    }
    await api.post('/registration/tasks', payload)
    ElMessage.success('注册任务创建成功')
    createVisible.value = false
    await fetchTasks(true)
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') ElMessage.error(getErrorMessage(error, '创建任务失败'))
  }
}
const taskFinished = row => Number(row.completed || 0)
const taskProgress = row => { const totalCount = Number(row.total || 0); return totalCount > 0 ? Math.min(100, Math.round(taskFinished(row) / totalCount * 100)) : 0 }
const taskStatus = row => row.status || ((Number(row.total || 0) > 0 && taskFinished(row) >= Number(row.total || 0)) ? 'completed' : 'stopped')
const taskLabel = row => {
  const status = taskStatus(row)
  if (status === 'stopped' && (row?.containerAbnormalPaused || row?.providerOfflinePaused)) return '已暂停'
  return ({ running: '进行中', stopped: '已停止', completed: '已完成' }[status] || status || '未知')
}; const taskType = status => status === 'running' ? 'success' : status === 'completed' ? 'info' : 'warning'
const formatTime = value => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '-'
onMounted(async () => { await fetchTasks(true); refreshTimer = window.setInterval(() => fetchTasks(false), 5000) })
onBeforeUnmount(() => { if (refreshTimer) window.clearInterval(refreshTimer); if (detailTimer) window.clearInterval(detailTimer) })
</script>
<style scoped>.tasks-page{min-height:100%}.page-card{margin-bottom:16px}.page-toolbar{display:flex;align-items:center;justify-content:space-between}.toolbar-actions{display:flex;gap:10px}.page-toolbar h3{margin:0 0 6px;font-size:18px}.page-toolbar p{margin:0;color:var(--muted,#9aa2af);font-size:13px}.progress-cell{display:flex;align-items:center;gap:8px}.progress-cell :deep(.el-progress){flex:1}.progress-cell>span{min-width:38px;color:var(--muted,#8b95a5);font-size:12px}.task-error{color:var(--el-color-danger,#f56c6c)}.empty-error{color:var(--muted,#9aa2af)}.form-tip{color:var(--muted,#8b95a5);font-size:13px}.ddd-picker{width:100%}.ddd-trigger{width:100%;height:40px;display:flex;align-items:center;justify-content:space-between;border:1px solid #c8c8c8;border-radius:18px;background:var(--el-bg-color,#fff);padding:0 14px;color:var(--el-text-color-primary,#303133);cursor:pointer;font-size:14px}.ddd-trigger:hover{border-color:#409eff}.ddd-chevron{color:#909399;font-size:18px;line-height:1}.ddd-panel{width:100%;box-sizing:border-box;margin-top:4px;padding:8px;border:1px solid #c8c8c8;border-radius:8px;background:var(--el-bg-color,#fff);box-shadow:0 4px 14px rgba(0,0,0,.12)}.ddd-panel-toolbar{display:flex;align-items:center;gap:6px;padding-bottom:7px;border-bottom:1px solid var(--el-border-color,#dcdfe6)}.ddd-panel-toolbar .el-input{flex:1}.ddd-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;margin-top:7px;max-height:230px;overflow-y:auto}.ddd-option{display:flex;align-items:center;gap:7px;min-height:34px;padding:0 9px;border:1px solid #dcdcdc;border-radius:12px;background:#f1f1f1;color:var(--el-text-color-primary,#303133);cursor:pointer}.ddd-option:hover{background:#e8f1ff}.ddd-option input{width:15px;height:15px;accent-color:#202020}.detail-progress{margin-top:20px;padding-top:18px;border-top:1px solid var(--el-border-color-lighter,#ebeef5)}.detail-progress-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px}.detail-device{margin-left:14px;color:var(--el-text-color-secondary,#909399);font-size:13px}.detail-steps{margin:0 10px 18px}.detail-steps :deep(.el-step){cursor:pointer}.detail-step-buttons{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 14px}.detail-step-buttons button{border:1px solid var(--el-border-color,#dcdfe6);border-radius:6px;background:var(--el-fill-color-blank,#fff);padding:7px 10px;color:var(--el-text-color-regular,#606266);cursor:pointer}.detail-step-buttons button.active{border-color:var(--el-color-primary,#409eff);background:var(--el-color-primary-light-9,#ecf5ff);color:var(--el-color-primary,#409eff)}.step-detail-panel{padding:16px;border:1px solid var(--el-border-color-lighter,#ebeef5);border-radius:10px;background:var(--el-fill-color-light,#f8f9fb)}.step-detail-title{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:600}.step-detail-panel p{margin:9px 0 14px;color:var(--el-text-color-secondary,#909399);font-size:13px}.detail-fields{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.detail-fields>div{display:flex;flex-direction:column;gap:4px;min-width:0}.detail-fields label{color:var(--el-text-color-secondary,#909399);font-size:12px}.detail-fields span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--el-text-color-primary,#303133);font-size:13px}.detail-fields .error-field{grid-column:1/-1}.detail-fields .error-field span{white-space:normal;color:var(--el-color-danger,#f56c6c)}@media(max-width:900px){.detail-fields{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:700px){.ddd-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.detail-steps :deep(.el-step__description){display:none}.detail-fields{grid-template-columns:1fr}}</style>

<style scoped>
.field-unit { margin-left: 8px; color: var(--el-text-color-secondary); }
.registration-steps { margin-bottom: 18px; }
.registration-steps :deep(.el-step__title) { font-size: 13px; }
.registration-create-form :deep(.el-form-item) { margin-bottom: 16px; }
.registration-create-form :deep(.el-form-item__label) { white-space: nowrap; }
.registration-create-form :deep(.el-select) { width: 100%; }
.registration-create-form :deep(.form-tip) { flex-basis: 100%; margin-top: 4px; line-height: 1.5; }
.registration-target-count { width: 112px; }
.ddd-trigger:disabled { cursor: not-allowed; opacity: .6; }
.registration-device-select :deep(.el-select__selection) {
  min-width: 0;
  max-height: 120px;
  overflow-y: auto;
  align-content: flex-start;
}
.registration-device-select :deep(.el-select__selected-item) { max-width: 100%; }
.registration-target {
  padding: 10px 10px 9px 0;
  border-radius: 8px;
  background: var(--el-fill-color-light);
}
.status-count { display: inline-flex; align-items: center; justify-content: center; min-width: 32px; padding: 2px 9px; border-radius: 999px; font-size: 12px; font-weight: 600; line-height: 20px; }
.count-queued { color: #409eff; background: #ecf5ff; }
.count-progress { color: #e6a23c; background: #fdf6ec; }
.count-completed { color: #67c23a; background: #f0f9eb; }
.count-failed { color: #f56c6c; background: #fef0f0; }
.count-stopped { color: #909399; background: #f4f4f5; }
.container-occupancy-alert { margin-top: 8px; }
@media (max-width: 520px) {
  .registration-create-form :deep(.el-form-item) { display: block; }
  .registration-create-form :deep(.el-form-item__label) { display: block; width: auto !important; text-align: left; }
  .registration-target { padding: 6px 10px 9px; }
}
</style>
