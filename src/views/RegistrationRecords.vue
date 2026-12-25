<template>
  <div class="records-page">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div><h3>注册记录-真机</h3><p>独立查看所有真机注册任务的注册明细，不修改任务状态。</p></div>
        <el-button @click="fetchRecords"><el-icon><Refresh /></el-icon>刷新</el-button>
      </div>
    </el-card>
    <div class="stats-action">
      <el-button type="success" plain @click="showSuccessStats = true">
        注册成功统计
        <el-tag type="success" size="small">成功 {{ successTotal }}</el-tag>
      </el-button>
    </div>
    <el-dialog v-model="showSuccessStats" title="注册成功统计" width="560px">
      <el-table :data="successStats" size="small" stripe>
        <el-table-column prop="country" label="国家" min-width="140" />
        <el-table-column prop="ddd" label="号段" min-width="120" />
        <el-table-column prop="count" label="注册成功数量" min-width="160" />
      </el-table>
      <el-empty v-if="!successStats.length" description="暂无注册成功统计" :image-size="60" />
    </el-dialog>
    <el-card>
      <el-form :inline="true" class="filters" @submit.prevent="fetchRecords">
        <el-form-item label="设备序列号"><el-input v-model="filters.deviceSerial" class="filter-device" clearable placeholder="搜索设备序列号" /></el-form-item>
        <el-form-item label="注册号码"><el-input v-model="filters.number" class="filter-number" clearable placeholder="搜索注册号码" /></el-form-item>
        <el-form-item label="国家"><el-select v-model="filters.country" class="filter-country" clearable placeholder="全部国家"><el-option label="巴西" value="巴西" /></el-select></el-form-item>
        <el-form-item label="区号"><el-input v-model="filters.ddd" class="filter-ddd" clearable placeholder="如 11" /></el-form-item>
        <el-form-item label="验证码"><el-input v-model="filters.otp" class="filter-otp" clearable placeholder="搜索验证码" /></el-form-item>
        <el-form-item label="状态"><el-select v-model="filters.status" clearable placeholder="全部状态"><el-option label="排队中" value="queued" /><el-option label="进行中" value="in_progress" /><el-option label="已完成" value="completed" /><el-option label="失败" value="failed" /></el-select></el-form-item>
        <el-form-item><el-button type="primary" @click="search">查询</el-button><el-button @click="reset">重置</el-button></el-form-item>
      </el-form>
      <el-table :data="records" v-loading="loading" stripe @sort-change="handleSortChange">
        <el-table-column prop="taskId" label="任务ID" min-width="220" show-overflow-tooltip sortable="custom" />
        <el-table-column prop="taskType" label="注册类型" min-width="110"><template #default="{ row }">{{ taskTypeLabel(row.taskType) }}</template></el-table-column>
        <el-table-column prop="platform" label="注册平台" min-width="110" />
        <el-table-column prop="containerNumber" label="容器" min-width="105" show-overflow-tooltip>
          <template #default="{ row }">{{ row.containerNumber || "-" }}</template>
        </el-table-column>
        <el-table-column prop="deviceSerial" label="设备序列号" min-width="180" sortable="custom" />
        <el-table-column prop="number" label="注册号码" min-width="145" sortable="custom" />
        <el-table-column prop="currentStep" label="当前步骤" min-width="150" sortable="custom" />
        <el-table-column prop="status" label="状态" min-width="100" sortable="custom"><template #default="{ row }"><el-tag :type="statusType(row.status)">{{ statusLabel(row.status) }}</el-tag></template></el-table-column>
        <el-table-column prop="errorMessage" label="错误描述" min-width="220" show-overflow-tooltip sortable="custom" />
        <el-table-column prop="refundStatus" label="退款状态" min-width="110" sortable="custom"><template #default="{ row }"><el-tag v-if="row.refundStatus" :type="refundStatusType(row.refundStatus)">{{ refundStatusLabel(row.refundStatus) }}</el-tag><span v-else>-</span></template></el-table-column>
        <el-table-column prop="country" label="国家" min-width="90"><template #default="{ row }">{{ row.country || '-' }}</template></el-table-column>
        <el-table-column prop="ddd" label="区号" min-width="80"><template #default="{ row }">{{ row.ddd || '-' }}</template></el-table-column>
        <el-table-column prop="otp" label="验证码" min-width="100" sortable="custom" />
        <el-table-column label="创建时间" min-width="170"><template #default="{ row }">{{ formatTime(row.createdAt) }}</template></el-table-column>
        <el-table-column label="更新时间" min-width="170"><template #default="{ row }">{{ formatTime(row.updatedAt) }}</template></el-table-column>
      </el-table>
      <div class="pager"><el-pagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10,20,50,100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @size-change="fetchRecords" @current-change="fetchRecords" /></div>
    </el-card>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import api from '@/api'
import { useListSort } from '@/composables/useListSort'

const records = ref([]); const total = ref(0); const successStats = ref([]); const successTotal = ref(0); const showSuccessStats = ref(false); const page = ref(1); const pageSize = ref(20); const loading = ref(false)
const filters = reactive({ deviceSerial: '', number: '', country: '', ddd: '', otp: '', status: '' })
const fetchRecords = async () => { loading.value = true; try { const res = await api.get('/registration/records', { params: { ...filters, page: page.value, page_size: pageSize.value, ...sortParams() } }); records.value = res.data?.data || []; total.value = res.data?.total || 0; successStats.value = res.data?.successStats || []; successTotal.value = res.data?.successTotal || 0 } catch (e) { ElMessage.error(e.message || '获取注册记录失败') } finally { loading.value = false } }
const { handleSortChange, sortParams } = useListSort(fetchRecords)
const search = () => { page.value = 1; fetchRecords() }
const reset = () => { Object.assign(filters, { deviceSerial: '', number: '', country: '', ddd: '', otp: '', status: '' }); search() }
const taskTypeLabel = value => ({ new_registration: '新号注册', account_recovery: '老号找回' }[value] || value || '-')
const statusLabel = value => ({ queued: '排队中', in_progress: '进行中', completed: '已完成', failed: '失败' }[value] || value || '未知')
const statusType = value => ({ completed: 'success', failed: 'danger', in_progress: 'primary', queued: 'info' }[value] || 'info')
const refundStatusLabel = value => ({ pending: '退款中', requested: '已退款', success: '已退款', skipped: '已跳过', expired: '已过期' }[value] || value || '-')
const refundStatusType = value => ({ pending: 'warning', requested: 'success', success: 'success', skipped: 'info', expired: 'danger' }[value] || 'info')
const formatTime = value => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '-'
onMounted(fetchRecords)
</script>

<style scoped>.records-page{min-height:100%}.page-card{margin-bottom:16px}.stats-action{margin-bottom:16px}.page-toolbar{display:flex;align-items:center;justify-content:space-between}.page-toolbar h3{margin:0 0 6px;font-size:18px}.page-toolbar p{margin:0;color:var(--muted,#9aa2af);font-size:13px}.filters{margin-bottom:4px}.filters .filter-device{width:190px}.filters .filter-number{width:170px}.filters .filter-country{width:125px}.filters .filter-ddd{width:110px}.filters .filter-otp{width:135px}.filters :deep(.el-select){width:135px}.pager{display:flex;justify-content:flex-end;margin-top:18px}</style>
