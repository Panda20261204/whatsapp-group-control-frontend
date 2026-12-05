<template>
  <div class="tasks-page">
    <el-card class="page-card"><div class="page-toolbar"><div><h3>注册任务</h3><p>根据现有容器自动创建并管理号码注册任务</p></div><div class="toolbar-actions"><el-button type="primary" @click="openCreateTask"><el-icon><Plus /></el-icon>新建任务</el-button><el-button @click="fetchTasks"><el-icon><Refresh /></el-icon>刷新</el-button></div></div></el-card>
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
      <div class="pager"><el-pagination v-model:current-page="page" v-model:page-size="pageSize" :total="total" layout="total, prev, pager, next" @current-change="fetchTasks" /></div>
    </el-card>
    <el-dialog v-model="createVisible" title="新建注册任务" width="620px" :close-on-click-modal="false">
      <el-alert v-if="createLoading" title="正在加载平台注册配置和可用区号，请稍候…" type="info" :closable="false" show-icon />
      <el-form label-width="90px">
        <el-form-item label="注册平台" required><el-select v-model="taskPlatform" :loading="createLoading" :disabled="createLoading || platforms.length === 0" style="width:100%" @change="refreshDDD"><el-option v-for="item in platforms" :key="item.code" :label="item.name" :value="item.code" /></el-select></el-form-item>
        <el-form-item label="任务设备"><span class="form-tip">系统会自动选择现有容器中的未注册云手机，无需手动选择设备。</span></el-form-item>
        <template v-if="dddSupported">
          <el-form-item label="DDD 区号" required>
            <el-checkbox-group v-model="taskDDD"><el-checkbox v-for="item in dddOptions" :key="item" :label="item">{{ item }}</el-checkbox></el-checkbox-group>
          </el-form-item>
          <div class="ddd-actions"><el-button link type="primary" @click="taskDDD = [...dddOptions]">全选</el-button><el-button link @click="taskDDD = []">清空</el-button></div>
        </template>
      </el-form>
      <template #footer><el-button @click="createVisible = false">取消</el-button><el-button type="primary" :loading="createLoading" :disabled="createLoading || !taskPlatform || (dddSupported && taskDDD.length === 0)" @click="createTask">创建任务</el-button></template>
    </el-dialog>
    <el-dialog v-model="detailVisible" title="注册详情" width="1100px"><el-table :data="details" v-loading="detailLoading"><el-table-column prop="id" label="ID" width="220" show-overflow-tooltip /><el-table-column prop="deviceSerial" label="设备序列号" width="180" /><el-table-column prop="number" label="号码" width="150" /><el-table-column prop="otp" label="OTP" width="100" /><el-table-column prop="otpTime" label="OTP时间" width="170" /><el-table-column prop="currentStep" label="当前步骤" width="110" /><el-table-column prop="errorMessage" label="错误描述" min-width="180" /><el-table-column prop="status" label="状态" width="100" /></el-table></el-dialog>
  </div>
</template>
<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh } from '@element-plus/icons-vue'
import api from '@/api'
const tasks = ref([]); const loading = ref(false); const page = ref(1); const pageSize = ref(20); const total = ref(0); const details = ref([]); const detailVisible = ref(false); const detailLoading = ref(false)
const createVisible = ref(false); const createLoading = ref(false); const platforms = ref([]); const taskPlatform = ref(''); const dddOptions = ref([]); const taskDDD = ref([]); const dddSupported = ref(false)
let refreshTimer
const fetchTasks = async (showLoading = false) => { if (showLoading) loading.value = true; try { const res = await api.get('/registration/tasks', { params: { page: page.value, page_size: pageSize.value } }); tasks.value = res.data.data || []; total.value = res.data.total || 0 } catch (e) { if (showLoading) ElMessage.error(e.message || '获取任务失败') } finally { if (showLoading) loading.value = false } }
const setTaskStatus = async (row, status) => { try { await api.put(`/registration/tasks/${row.id}/status`, null, { params: { status } }); ElMessage.success(status === 'running' ? '任务已启动' : '任务已暂停'); fetchTasks() } catch (e) { ElMessage.error(e.message || '更新任务状态失败') } }
const openDetails = async row => { detailVisible.value = true; detailLoading.value = true; try { const res = await api.get(`/registration/tasks/${row.id}/details`); details.value = res.data.data || [] } catch (e) { ElMessage.error(e.message || '获取注册详情失败') } finally { detailLoading.value = false } }
const refreshDDD = async () => { const platform = platforms.value.find(item => item.code === taskPlatform.value); dddSupported.value = !!platform?.dddSupported; if (!dddSupported.value) { dddOptions.value = []; taskDDD.value = []; return } try { const res = await api.get(`/system/registration-platforms/${taskPlatform.value}/ddd`); dddOptions.value = res.data || []; taskDDD.value = [...dddOptions.value] } catch (e) { dddOptions.value = []; taskDDD.value = []; ElMessage.error(e.message || '获取可用 DDD 失败') } }
const openCreateTask = async () => { createVisible.value = true; createLoading.value = true; platforms.value = []; taskPlatform.value = ''; dddOptions.value = []; taskDDD.value = []; dddSupported.value = false; try { const res = await api.get('/system/registration-platforms'); platforms.value = (res.data || []).filter(item => item.enabled); taskPlatform.value = platforms.value[0]?.code || ''; if (taskPlatform.value) await refreshDDD() } catch (e) { ElMessage.error(e.message || '获取平台注册配置失败') } finally { createLoading.value = false } }
const createTask = async () => { try { await ElMessageBox.confirm('系统将自动选择现有容器中的未注册云手机，确定创建注册任务吗？', '新建注册任务'); await api.post('/registration/tasks', { platform: taskPlatform.value, ddd: dddSupported.value ? taskDDD.value : [] }); ElMessage.success('注册任务创建成功'); createVisible.value = false; await fetchTasks(true) } catch (e) { if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '创建任务失败') } }
const taskFinished = row => Number(row.completed || 0) + Number(row.failed || 0)
const taskProgress = row => { const totalCount = Number(row.total || 0); return totalCount > 0 ? Math.min(100, Math.round(taskFinished(row) / totalCount * 100)) : 0 }
const taskLabel = status => ({ running: '进行中', stopped: '已停止', completed: '已完成' }[status] || status); const taskType = status => status === 'running' ? 'success' : status === 'completed' ? 'info' : 'warning'
onMounted(async () => { await fetchTasks(true); refreshTimer = window.setInterval(() => fetchTasks(false), 5000) })
onBeforeUnmount(() => { if (refreshTimer) window.clearInterval(refreshTimer) })
</script>
<style scoped>.tasks-page{min-height:100%}.page-card{margin-bottom:16px}.page-toolbar{display:flex;align-items:center;justify-content:space-between}.toolbar-actions{display:flex;gap:10px}.page-toolbar h3{margin:0 0 6px;font-size:18px}.page-toolbar p{margin:0;color:var(--muted,#9aa2af);font-size:13px}.progress-cell{display:flex;align-items:center;gap:8px}.progress-cell :deep(.el-progress){flex:1}.progress-cell>span{min-width:38px;color:var(--muted,#8b95a5);font-size:12px}.form-tip{color:var(--muted,#8b95a5);font-size:13px}.ddd-actions{margin:-8px 0 0 90px}.pager{display:flex;justify-content:flex-end;margin-top:18px}</style>
