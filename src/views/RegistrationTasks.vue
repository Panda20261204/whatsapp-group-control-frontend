<template>
  <div class="tasks-page">
    <el-card class="page-card"><div class="page-toolbar"><div><h3>注册任务</h3><p>根据现有容器自动创建并管理号码注册任务</p></div><div class="toolbar-actions"><el-button @click="$router.push('/registration-tasks/test')">流程测试</el-button><el-button type="primary" plain @click="openManualRegister">手动注册</el-button><el-button type="primary" @click="openCreateTask"><el-icon><Plus /></el-icon>新建任务</el-button><el-button @click="fetchTasks"><el-icon><Refresh /></el-icon>刷新</el-button></div></div></el-card>
    <el-card>
      <el-table :data="tasks" v-loading="loading">
        <el-table-column prop="id" label="任务ID" min-width="230" show-overflow-tooltip />
        <el-table-column prop="platform" label="注册平台" width="110" />
        <el-table-column prop="total" label="注册数量" width="100" />
        <el-table-column prop="queued" label="队列中" width="90" /><el-table-column prop="inProgress" label="进行中" width="90" /><el-table-column prop="completed" label="已完成" width="90" /><el-table-column prop="failed" label="失败" width="80" />
        <el-table-column label="进度" width="190"><template #default="{ row }"><div class="progress-cell"><el-progress :percentage="taskProgress(row)" :status="row.status === 'completed' ? 'success' : undefined" :stroke-width="8" /><span>{{ taskFinished(row) }}/{{ row.total || 0 }}</span></div></template></el-table-column>
        <el-table-column prop="status" label="状态" width="100"><template #default="{ row }"><el-tag :type="taskType(row.status)">{{ taskLabel(row.status) }}</el-tag></template></el-table-column>
        <el-table-column label="操作" width="260" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="openDetails(row)">注册详情</el-button><el-button v-if="row.status !== 'running' && row.status !== 'completed'" link type="success" @click="setTaskStatus(row, 'running')">启动</el-button><el-button v-if="row.status === 'running'" link type="warning" @click="setTaskStatus(row, 'stopped')">暂停</el-button></template></el-table-column>
      </el-table>
      <div class="pager"><el-pagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10, 20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @size-change="fetchTasks" @current-change="fetchTasks" /></div>
    </el-card>
    <el-dialog v-model="createVisible" title="新建注册任务" width="620px" :close-on-click-modal="false">
      <el-alert v-if="createLoading" title="正在加载平台注册配置和可用区号，请稍候…" type="info" :closable="false" show-icon />
      <el-form label-width="90px">
        <el-form-item label="注册平台" required><el-select v-model="taskPlatform" :loading="createLoading" :disabled="createLoading || platforms.length === 0" style="width:100%" @change="refreshDDD"><el-option v-for="item in platforms" :key="item.code" :label="item.name" :value="item.code" /></el-select></el-form-item>
        <el-form-item label="注册数量" required><el-input-number v-model="taskCount" :min="1" :max="100" controls-position="right" style="width:100%" /><div class="form-tip">系统会从现有容器中的未注册云手机自动选择对应数量。</div></el-form-item>
        <el-form-item label="任务设备"><span class="form-tip">系统会自动选择现有容器中的未注册云手机，无需手动选择设备。</span></el-form-item>
        <template v-if="dddSupported">
          <el-form-item label="优先区号（可选）" required>
            <div class="ddd-picker">
              <button type="button" class="ddd-trigger" @click="dddPickerOpen = !dddPickerOpen"><span>{{ taskDDD.length === dddOptions.length ? '全部区号 — 不限地区' : `已选择 ${taskDDD.length} 个区号` }}</span><span class="ddd-chevron">⌃</span></button>
              <div v-if="dddPickerOpen" class="ddd-panel" @click.stop>
                <div class="ddd-panel-toolbar"><el-input v-model="dddSearch" size="small" placeholder="区号" clearable /><el-button link type="primary" @click="taskDDD = [...dddOptions]">全选</el-button><el-button link @click="taskDDD = []">全不选</el-button></div>
                <div class="ddd-grid"><label v-for="item in filteredDDDOptions" :key="item" class="ddd-option"><input v-model="taskDDD" type="checkbox" :value="item" /> <span>{{ item }}</span></label></div>
              </div>
            </div>
          </el-form-item>
        </template>
      </el-form>
      <template #footer><el-button @click="createVisible = false">取消</el-button><el-button type="primary" :loading="createLoading" :disabled="createLoading || !taskPlatform || !taskCount || (dddSupported && taskDDD.length === 0)" @click="createTask">创建任务</el-button></template>
    </el-dialog>
    <el-dialog v-model="manualVisible" title="手动注册" width="560px" :close-on-click-modal="false">
      <el-alert title="请先选择手机平台，再选择该平台下要使用的容器。" type="info" :closable="false" show-icon class="manual-tip" />
      <el-form label-width="90px" class="manual-form">
        <el-form-item label="手机平台" required><el-select v-model="manualPlatform" :loading="manualLoading" placeholder="先选择手机平台" style="width:100%" @change="manualContainer = ''"><el-option v-for="item in manualPlatforms" :key="item.code" :label="item.name" :value="item.code" /></el-select></el-form-item>
        <el-form-item label="容器" required><el-select v-model="manualContainer" :disabled="!manualPlatform || manualLoading" placeholder="选择容器" style="width:100%"><el-option v-for="item in availableContainers" :key="item.containerNumber" :label="containerLabel(item)" :value="item.containerNumber" /></el-select></el-form-item>
      </el-form>
      <template #footer><el-button @click="manualVisible = false">取消</el-button><el-button type="primary" :loading="manualSaving" :disabled="!manualPlatform || !manualContainer" @click="createManualTask">开始注册</el-button></template>
    </el-dialog>
    <el-dialog v-model="detailVisible" title="注册任务详情" width="1220px" top="5vh" @close="closeDetails">
      <el-table :data="details" v-loading="detailLoading" class="detail-table" @row-click="selectDetail">
        <el-table-column prop="id" label="ID" width="220" show-overflow-tooltip />
        <el-table-column prop="deviceSerial" label="设备序列号" width="180" />
        <el-table-column prop="number" label="号码" width="150" />
        <el-table-column prop="currentStep" label="当前步骤" width="145" />
        <el-table-column prop="deviceStatus" label="设备状态" width="100" />
        <el-table-column prop="status" label="状态" width="100" />
        <el-table-column label="操作" width="110" fixed="right"><template #default="{ row }"><el-button link type="primary" @click.stop="selectDetail(row)">查看步骤</el-button></template></el-table-column>
      </el-table>
      <div v-if="selectedDetail" class="detail-progress">
        <div class="detail-progress-header"><div><strong>步骤进度</strong><span class="detail-device">{{ selectedDetail.deviceSerial || '设备待分配' }}</span></div><el-tag :type="detailStatusType(selectedDetail.status)">{{ detailStatusLabel(selectedDetail.status) }}</el-tag></div>
        <el-steps :active="detailActiveStep" :process-status="selectedDetail.status === 'failed' ? 'error' : 'process'" :finish-status="selectedDetail.status === 'completed' ? 'success' : 'process'" align-center class="detail-steps">
          <el-step v-for="(step, index) in detailSteps" :key="step.key" :title="step.title" :description="step.description" @click="detailStep = index" />
        </el-steps>
        <div class="detail-step-buttons"><button v-for="(step, index) in detailSteps" :key="step.key" type="button" :class="{ active: detailStep === index }" @click="detailStep = index">{{ index + 1 }}. {{ step.title }}</button></div>
        <div class="step-detail-panel"><div class="step-detail-title"><span>{{ detailSteps[detailStep].title }}</span><el-tag size="small" :type="detailStepType(detailStep)">{{ detailStepStatus(detailStep) }}</el-tag></div><p>{{ detailSteps[detailStep].detail }}</p><div class="detail-fields"><div><label>当前步骤</label><span>{{ selectedDetail.currentStep || '未开始' }}</span></div><div><label>设备序列号</label><span>{{ selectedDetail.deviceSerial || '未分配' }}</span></div><div><label>注册号码</label><span>{{ selectedDetail.number || '未获取' }}</span></div><div><label>OTP</label><span>{{ selectedDetail.otp || '未获取' }}</span></div><div><label>OTP时间</label><span>{{ selectedDetail.otpTime || '—' }}</span></div><div><label>设备状态</label><span>{{ selectedDetail.deviceStatus || '未知' }}</span></div><div><label>WS号码状态</label><span>{{ selectedDetail.wsStatus || '—' }}</span></div><div v-if="selectedDetail.errorMessage" class="error-field"><label>错误信息</label><span>{{ selectedDetail.errorMessage }}</span></div></div></div>
      </div>
      <el-empty v-else description="暂无注册明细" />
    </el-dialog>
  </div>
</template>
<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh } from '@element-plus/icons-vue'
import api from '@/api'
const tasks = ref([]); const loading = ref(false); const page = ref(1); const pageSize = ref(20); const total = ref(0); const details = ref([]); const detailVisible = ref(false); const detailLoading = ref(false); const selectedDetail = ref(null); const detailStep = ref(0); let detailTimer
const createVisible = ref(false); const createLoading = ref(false); const platforms = ref([]); const taskPlatform = ref(''); const taskCount = ref(1); const manualVisible = ref(false); const manualLoading = ref(false); const manualSaving = ref(false); const manualPlatforms = ref([]); const manualContainers = ref([]); const manualPlatform = ref(''); const manualContainer = ref(''); const dddOptions = ref([11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99]); const taskDDD = ref([...dddOptions.value]); const dddSupported = ref(false); const dddPickerOpen = ref(false); const dddSearch = ref('')
const filteredDDDOptions = computed(() => dddOptions.value.filter(item => String(item).includes(dddSearch.value.trim())))
const availableContainers = computed(() => manualContainers.value.filter(item => Number(item.availableSlots ?? 1) > 0))
const containerLabel = item => `${item.containerNumber}（剩余 ${item.availableSlots ?? 0} 台）`
let refreshTimer
const fetchTasks = async (showLoading = false) => { if (showLoading) loading.value = true; try { const res = await api.get('/registration/tasks', { params: { page: page.value, page_size: pageSize.value } }); tasks.value = res.data.data || []; total.value = res.data.total || 0 } catch (e) { if (showLoading) ElMessage.error(e.message || '获取任务失败') } finally { if (showLoading) loading.value = false } }
const setTaskStatus = async (row, status) => { try { await api.put(`/registration/tasks/${row.id}/status`, null, { params: { status } }); ElMessage.success(status === 'running' ? '任务已启动' : '任务已暂停'); fetchTasks() } catch (e) { ElMessage.error(e.message || '更新任务状态失败') } }
const detailSteps = [
  { key: 'prepare', title: '准备云手机', description: '关机并创建设备', detail: '查询容器内在线设备并逐台关机，随后根据容量创建或确认本次注册设备。' },
  { key: 'number', title: '请求平台号码', description: '本平台请求注册平台', detail: '向任务配置的注册平台请求可用号码，并保存租用信息。' },
  { key: 'register', title: '下发注册', description: '云手机开始注册', detail: '设备确认开机后，下发 device.register.start，等待云手机进入注册流程。' },
  { key: 'otp-request', title: '请求 OTP', description: '云手机请求验证码', detail: '云手机发起 OTP 请求，本平台持续向注册平台查询验证码，最长 90 秒。' },
  { key: 'otp-push', title: '推送 OTP', description: '平台下发验证码', detail: '获取 OTP 后向云手机下发 device.otp.push，并等待注册结果。' },
  { key: 'result', title: '注册结果', description: '云手机回传结果', detail: '处理 task.completed 或 task.failed；成功后自动下发关机并等待设备离线回传。' }
]
const detailActiveStep = computed(() => detailStepIndex(selectedDetail.value))
const detailStepIndex = detail => { if (!detail) return 0; if (detail.status === 'completed') return 5; const text = detail.currentStep || ''; if (text.includes('失败')) return 5; if (text.includes('准备') || text.includes('开机')) return 0; if (text.includes('租号')) return 1; if (text.includes('下发注册') || text.includes('等待云手机')) return 2; if (text.includes('推送OTP')) return 4; if (text.includes('等待注册结果')) return 5; return 0 }
const detailStepStatus = index => { const current = detailActiveStep.value; const status = selectedDetail.value?.status; if (status === 'completed' || index < current) return '已完成'; if (status === 'failed' && index === current) return '失败'; if (index === current) return '进行中'; return '待执行' }
const detailStepType = index => detailStepStatus(index) === '已完成' ? 'success' : detailStepStatus(index) === '失败' ? 'danger' : detailStepStatus(index) === '进行中' ? 'primary' : 'info'
const detailStatusLabel = status => ({ queued: '排队中', in_progress: '进行中', completed: '已完成', failed: '失败' }[status] || status || '未知')
const detailStatusType = status => status === 'completed' ? 'success' : status === 'failed' ? 'danger' : status === 'in_progress' ? 'primary' : 'info'
const selectDetail = row => { selectedDetail.value = row; detailStep.value = detailStepIndex(row) }
const fetchDetails = async (showLoading = false) => { if (!detailVisible.value || !selectedDetail.value?.taskId) return; if (showLoading) detailLoading.value = true; try { const res = await api.get(`/registration/tasks/${selectedDetail.value.taskId}/details`); details.value = res.data.data || []; const previousId = selectedDetail.value.id; const current = details.value.find(item => item.id === previousId) || details.value[0]; if (current) { selectedDetail.value = current; if (current.id !== previousId) detailStep.value = detailStepIndex(current) } } catch (e) { if (showLoading) ElMessage.error(e.message || '获取注册详情失败') } finally { if (showLoading) detailLoading.value = false } }
const openDetails = async row => { detailVisible.value = true; detailLoading.value = true; try { const res = await api.get(`/registration/tasks/${row.id}/details`); details.value = res.data.data || []; selectDetail(details.value[0]) } catch (e) { ElMessage.error(e.message || '获取注册详情失败') } finally { detailLoading.value = false } if (detailTimer) clearInterval(detailTimer); detailTimer = window.setInterval(() => fetchDetails(false), 3000) }
const closeDetails = () => { if (detailTimer) { clearInterval(detailTimer); detailTimer = null } selectedDetail.value = null; detailStep.value = 0 }
const refreshDDD = () => { const platform = platforms.value.find(item => item.code === taskPlatform.value); dddSupported.value = taskPlatform.value === 'rentws' || !!platform?.dddSupported; if (!dddSupported.value) { taskDDD.value = []; dddPickerOpen.value = false; return }; taskDDD.value = [...dddOptions.value] }
const openCreateTask = async () => { createVisible.value = true; createLoading.value = true; platforms.value = []; taskPlatform.value = ''; taskCount.value = 1; taskDDD.value = [...dddOptions.value]; dddSupported.value = false; dddPickerOpen.value = false; dddSearch.value = ''; try { const res = await api.get('/system/registration-platforms'); platforms.value = (res.data || []).filter(item => item.enabled); taskPlatform.value = platforms.value[0]?.code || ''; if (taskPlatform.value) refreshDDD() } catch (e) { ElMessage.error(e.message || '获取平台注册配置失败') } finally { createLoading.value = false } }
const openManualRegister = async () => { manualVisible.value = true; manualLoading.value = true; manualPlatform.value = ''; manualContainer.value = ''; try { const [platformRes, containerRes] = await Promise.all([api.get('/system/registration-platforms'), api.get('/containers/list')]); manualPlatforms.value = (platformRes.data || []).filter(item => item.enabled); manualContainers.value = containerRes.data || [] } catch (e) { ElMessage.error(e.message || '获取手动注册配置失败') } finally { manualLoading.value = false } }
const createManualTask = async () => { manualSaving.value = true; try { await api.post('/registration/tasks', { count: 1, platform: manualPlatform.value, containerNumber: manualContainer.value, ddd: [] }); ElMessage.success('手动注册任务已创建'); manualVisible.value = false; await fetchTasks(true) } catch (e) { ElMessage.error(e.message || '创建手动注册任务失败') } finally { manualSaving.value = false } }
const createTask = async () => { try { await ElMessageBox.confirm(`系统将自动选择 ${taskCount.value} 台现有容器中的未注册云手机，确定创建注册任务吗？`, '新建注册任务'); await api.post('/registration/tasks', { count: taskCount.value, platform: taskPlatform.value, ddd: dddSupported.value ? taskDDD.value : [] }); ElMessage.success('注册任务创建成功'); createVisible.value = false; await fetchTasks(true) } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '创建任务失败') } }
const taskFinished = row => Number(row.completed || 0) + Number(row.failed || 0)
const taskProgress = row => { const totalCount = Number(row.total || 0); return totalCount > 0 ? Math.min(100, Math.round(taskFinished(row) / totalCount * 100)) : 0 }
const taskLabel = status => ({ running: '进行中', stopped: '已停止', completed: '已完成' }[status] || status); const taskType = status => status === 'running' ? 'success' : status === 'completed' ? 'info' : 'warning'
onMounted(async () => { await fetchTasks(true); refreshTimer = window.setInterval(() => fetchTasks(false), 5000) })
onBeforeUnmount(() => { if (refreshTimer) window.clearInterval(refreshTimer); if (detailTimer) window.clearInterval(detailTimer) })
</script>
<style scoped>.tasks-page{min-height:100%}.page-card{margin-bottom:16px}.page-toolbar{display:flex;align-items:center;justify-content:space-between}.toolbar-actions{display:flex;gap:10px}.page-toolbar h3{margin:0 0 6px;font-size:18px}.page-toolbar p{margin:0;color:var(--muted,#9aa2af);font-size:13px}.progress-cell{display:flex;align-items:center;gap:8px}.progress-cell :deep(.el-progress){flex:1}.progress-cell>span{min-width:38px;color:var(--muted,#8b95a5);font-size:12px}.form-tip{color:var(--muted,#8b95a5);font-size:13px}.ddd-picker{width:100%}.ddd-trigger{width:100%;height:40px;display:flex;align-items:center;justify-content:space-between;border:1px solid #c8c8c8;border-radius:18px;background:var(--el-bg-color,#fff);padding:0 14px;color:var(--el-text-color-primary,#303133);cursor:pointer;font-size:14px}.ddd-trigger:hover{border-color:#409eff}.ddd-chevron{color:#909399;font-size:18px;line-height:1}.ddd-panel{width:100%;box-sizing:border-box;margin-top:4px;padding:8px;border:1px solid #c8c8c8;border-radius:8px;background:var(--el-bg-color,#fff);box-shadow:0 4px 14px rgba(0,0,0,.12)}.ddd-panel-toolbar{display:flex;align-items:center;gap:6px;padding-bottom:7px;border-bottom:1px solid var(--el-border-color,#dcdfe6)}.ddd-panel-toolbar .el-input{flex:1}.ddd-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;margin-top:7px;max-height:230px;overflow-y:auto}.ddd-option{display:flex;align-items:center;gap:7px;min-height:34px;padding:0 9px;border:1px solid #dcdcdc;border-radius:12px;background:#f1f1f1;color:var(--el-text-color-primary,#303133);cursor:pointer}.ddd-option:hover{background:#e8f1ff}.ddd-option input{width:15px;height:15px;accent-color:#202020}.detail-progress{margin-top:20px;padding-top:18px;border-top:1px solid var(--el-border-color-lighter,#ebeef5)}.detail-progress-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px}.detail-device{margin-left:14px;color:var(--el-text-color-secondary,#909399);font-size:13px}.detail-steps{margin:0 10px 18px}.detail-steps :deep(.el-step){cursor:pointer}.detail-step-buttons{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 14px}.detail-step-buttons button{border:1px solid var(--el-border-color,#dcdfe6);border-radius:6px;background:var(--el-fill-color-blank,#fff);padding:7px 10px;color:var(--el-text-color-regular,#606266);cursor:pointer}.detail-step-buttons button.active{border-color:var(--el-color-primary,#409eff);background:var(--el-color-primary-light-9,#ecf5ff);color:var(--el-color-primary,#409eff)}.step-detail-panel{padding:16px;border:1px solid var(--el-border-color-lighter,#ebeef5);border-radius:10px;background:var(--el-fill-color-light,#f8f9fb)}.step-detail-title{display:flex;align-items:center;gap:10px;font-size:15px;font-weight:600}.step-detail-panel p{margin:9px 0 14px;color:var(--el-text-color-secondary,#909399);font-size:13px}.detail-fields{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.detail-fields>div{display:flex;flex-direction:column;gap:4px;min-width:0}.detail-fields label{color:var(--el-text-color-secondary,#909399);font-size:12px}.detail-fields span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--el-text-color-primary,#303133);font-size:13px}.detail-fields .error-field{grid-column:1/-1}.detail-fields .error-field span{white-space:normal;color:var(--el-color-danger,#f56c6c)}@media(max-width:900px){.detail-fields{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:700px){.ddd-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.detail-steps :deep(.el-step__description){display:none}.detail-fields{grid-template-columns:1fr}}</style>
