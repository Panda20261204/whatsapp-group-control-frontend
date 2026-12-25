<template>
  <div class="broadcast">
    <div class="toolbar">
      <el-button type="primary" @click="showCreateDialog = true">
        <el-icon>
          <Plus />
        </el-icon> 创建群发任务
      </el-button>
      <el-button @click="fetchTasks">
        <el-icon>
          <Refresh />
        </el-icon> 刷新
      </el-button>
      <el-select v-model="filterStatus" placeholder="全部状态" clearable @change="fetchTasks"
        style="width:120px;margin-left:10px">
        <el-option label="全部" value="" />
        <el-option label="待执行" value="pending" />
        <el-option label="执行中" value="running" />
        <el-option label="已完成" value="completed" />
        <el-option label="已暂停" value="paused" />
        <el-option label="失败" value="failed" />
      </el-select>
    </div>

    <el-table :data="tasks" v-loading="loading" border @sort-change="handleTaskSortChange">
      <el-table-column prop="name" label="任务名称" min-width="140" sortable="custom" />
      <el-table-column prop="accountGroup" label="账号分组" min-width="150" sortable="custom">
        <template #default="{ row }">
          <el-tag v-for="g in (row.accountGroup || '').split(',')" :key="g" size="small" type="primary"
            style="margin: 2px;">
            {{ g }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="targetGroup" label="目标分组" min-width="110" sortable="custom" />
      <el-table-column prop="messageType" label="类型" min-width="70" sortable="custom">
        <template #default="{ row }">
          <el-tag :type="row.messageType === 'text' ? 'info' : 'warning'" size="small">
            {{ row.messageType === 'text' ? '文本' : '链接' }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="totalTargets" label="总数" min-width="60" sortable="custom" />
      <!-- ✅ 新增：发送进度（已发送 / 总数） -->
      <el-table-column label="发送进度" width="150">
        <template #default="{ row }">
          <div style="display:flex;align-items:center;gap:6px;">
            <el-progress :percentage="getOverallProgress(row)" color="#e6a23c" :stroke-width="6" style="flex:1" />
            <span style="font-size:11px;color:#999;white-space:nowrap;">
              {{ getOverallSentCount(row) }}/{{ row.totalTargets }}
            </span>
          </div>
        </template>
      </el-table-column>
      <!-- 发送进度：sent + delivered + read / total -->
      <el-table-column label="发送成功率" width="140">
        <template #default="{ row }">
          <div style="display:flex;align-items:center;gap:6px;">
            <el-progress :percentage="getSendProgress(row)" color="#409eff" :stroke-width="6" style="flex:1" />
            <span style="font-size:11px;color:#999;white-space:nowrap;">
              {{ getSentCount(row) }}/{{ row.totalTargets }}
            </span>
          </div>
        </template>
      </el-table-column>

      <!-- 完成进度：(delivered + read) / total -->
      <el-table-column label="送达率" width="140">
        <template #default="{ row }">
          <div style="display:flex;align-items:center;gap:6px;">
            <el-progress :percentage="getCompleteProgress(row)" :color="getCompleteColor(row)" :stroke-width="6"
              style="flex:1" />
            <span style="font-size:11px;color:#999;white-space:nowrap;">
              {{ getCompletedCount(row) }}/{{ row.totalTargets }}
            </span>
          </div>
        </template>
      </el-table-column>

      <el-table-column prop="status" label="状态" min-width="80" sortable="custom">
        <template #default="{ row }">
          <el-tag :type="getStatusType(row.status)" size="small">
            {{ getStatusLabel(row.status) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="createdAt" label="创建时间" min-width="150" sortable="custom">
        <template #default="{ row }">
          {{ formatTime(row.createdAt) }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="260" fixed="right">
        <template #default="{ row }">
          <el-button size="small" type="primary" @click="showTaskDetail(row)">
            详情
          </el-button>
          <el-button v-if="row.status === 'pending' || row.status === 'paused'" size="small" type="success"
            @click="handleStart(row)">
            执行
          </el-button>
          <el-button v-if="row.status === 'running'" size="small" type="warning" @click="handlePause(row)">
            暂停
          </el-button>
          <el-button size="small" type="danger" @click="handleDelete(row)">
            删除
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <div style="margin-top:20px;display:flex;justify-content:flex-end">
      <el-pagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[10, 20, 50]" :total="total"
        layout="total, sizes, prev, pager, next, jumper" @size-change="fetchTasks" @current-change="fetchTasks" />
    </div>

    <!-- 创建任务对话框 -->
    <el-dialog v-model="showCreateDialog" title="创建群发任务" width="650px" :close-on-click-modal="false">
      <el-form :model="createForm" label-width="140px">
        <el-form-item label="任务名称" required>
          <el-input v-model="createForm.name" placeholder="请输入任务名称" />
        </el-form-item>
        <el-form-item label="账号分组" required>
          <el-select v-model="createForm.accountGroups" multiple placeholder="选择账号分组（可多选）" style="width:100%">
            <el-option v-for="item in accountGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
              :value="item.name" />
          </el-select>
        </el-form-item>
        <el-form-item label="目标分组" required>
          <el-select v-model="createForm.targetGroup" placeholder="选择目标分组" style="width:100%">
            <el-option v-for="item in targetGroups" :key="item.name" :label="item.name + ' (' + item.count + '个)'"
              :value="item.name" />
          </el-select>
        </el-form-item>
        <el-form-item label="单账号发送数量">
          <el-input-number v-model="createForm.perAccountLimit" :min="1" style="width:100%" />
        </el-form-item>
        <el-form-item label="并发数量">
          <el-input-number v-model="createForm.concurrencyLimit" :min="1" :max="10" style="width:100%" />
        </el-form-item>
        <el-form-item label="轮次间隔">
          <el-input-number v-model="createForm.roundInterval" :min="1" :max="3600" style="width:100%" />
          <span style="margin-left:8px;color:#999;">秒</span>
        </el-form-item>
        <el-form-item label="消息类型" required>
          <el-radio-group v-model="createForm.messageType">
            <el-radio-button value="text">文本</el-radio-button>
            <el-radio-button value="link">链接</el-radio-button>
          </el-radio-group>
        </el-form-item>
        <el-form-item v-if="createForm.messageType === 'text'" label="消息内容" required>
          <el-input v-model="createForm.messageContent" type="textarea" :rows="3" placeholder="请输入消息内容" />
        </el-form-item>
        <template v-if="createForm.messageType === 'link'">
          <!-- ✅ 新增：快捷模板选择 -->
          <el-form-item label="快捷模板">
            <el-select v-model="selectedTemplate" placeholder="选择常用链接模板" clearable @change="applyTemplate"
              style="width: 100%;">
              <el-option v-for="tpl in templates" :key="tpl.id" :label="tpl.name" :value="tpl.id" />
            </el-select>
          </el-form-item>

          <el-form-item label="链接标题">
            <el-input v-model="createForm.linkTitle" placeholder="请输入链接标题（可选）" />
          </el-form-item>
          <el-form-item label="链接描述" required>
            <el-input v-model="createForm.linkBody" type="textarea" :rows="2" placeholder="请输入链接描述" />
          </el-form-item>
          <el-form-item label="链接地址" required>
            <el-input v-model="createForm.linkUrl" placeholder="请输入链接URL" />
          </el-form-item>
          <el-form-item label="图片URL">
            <el-input v-model="createForm.linkImage" placeholder="请输入图片URL（可选）" />
          </el-form-item>
          <el-form-item label="按钮文字">
            <el-input v-model="createForm.linkButton" placeholder="请输入按钮文字（可选，默认：查看详情）" />
          </el-form-item>
        </template>
      </el-form>
      <template #footer>
        <el-button @click="showCreateDialog = false">取消</el-button>
        <el-button type="primary" @click="handleCreate" :loading="creating">创建</el-button>
      </template>
    </el-dialog>

    <!-- 任务详情对话框 -->
    <el-dialog v-model="showDetailDialog" title="任务详情" width="900px">
      <div v-if="detailTask">
        <el-descriptions :column="3" border>
          <el-descriptions-item label="任务名称">{{ detailTask.name }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="getStatusType(detailTask.status)" size="small">
              {{ getStatusLabel(detailTask.status) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="消息类型">
            {{ detailTask.messageType === 'text' ? '文本' : '链接' }}
          </el-descriptions-item>
          <el-descriptions-item label="账号分组">{{ detailTask.accountGroup }}</el-descriptions-item>
          <el-descriptions-item label="目标分组">{{ detailTask.targetGroup }}</el-descriptions-item>
          <el-descriptions-item label="并发数">{{ detailTask.concurrencyLimit }}</el-descriptions-item>
          <el-descriptions-item label="轮次间隔">{{ detailTask.roundInterval || 100 }}秒</el-descriptions-item>
          <el-descriptions-item label="总数">{{ detailTask.totalTargets }}</el-descriptions-item>
          <el-descriptions-item label="已发送">{{ detailTask.sentCount }}</el-descriptions-item>
          <el-descriptions-item label="已送达">{{ detailTask.deliveredCount }}</el-descriptions-item>
          <el-descriptions-item label="已读">{{ detailTask.readCount }}</el-descriptions-item>
          <el-descriptions-item label="失败">{{ detailTask.failedCount }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ formatTime(detailTask.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="发送成功率">
            <el-progress :percentage="getSendProgress(detailTask)" :stroke-width="8" style="width:120px" />
          </el-descriptions-item>
          <el-descriptions-item label="送达率">
            <el-progress :percentage="getCompleteProgress(detailTask)" :color="getCompleteColor(detailTask)"
              :stroke-width="8" style="width:120px" />
          </el-descriptions-item>
        </el-descriptions>

        <div style="margin-top:20px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
            <span style="font-weight:bold;">子任务列表</span>
            <div style="display:flex;gap:8px;align-items:center;">
              <!-- ✅ 账号搜索框 -->
              <el-input v-model="subSearchAccount" placeholder="搜索账号" clearable size="small" style="width:160px"
                @input="fetchSubTasks" />
              <el-select v-model="subFilterStatus" placeholder="全部状态" clearable @change="fetchSubTasks"
                style="width:120px">
                <el-option label="全部" value="" />
                <el-option label="待执行" value="pending" />
                <el-option label="已发送" value="sent" />
                <el-option label="已送达" value="delivered" />
                <el-option label="已读" value="read" />
                <el-option label="失败" value="failed" />
              </el-select>
            </div>
          </div>
          <el-table :data="subTasks" v-loading="subLoading" border size="small" @sort-change="handleSubTaskSortChange">
            <el-table-column prop="account" label="账号" min-width="130" sortable="custom" />
            <el-table-column prop="targetPhone" label="目标号码" min-width="130" sortable="custom" />
            <el-table-column prop="targetName" label="目标名称" min-width="100" sortable="custom" />
            <el-table-column prop="status" label="状态" min-width="90" sortable="custom">
              <template #default="{ row }">
                <el-tag :type="getSubStatusType(row.status)" size="small">
                  {{ getSubStatusLabel(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="errorMsg" label="错误信息" min-width="150" show-overflow-tooltip sortable="custom" />
            <el-table-column prop="sentAt" label="发送时间" min-width="150" sortable="custom">
              <template #default="{ row }">
                {{ formatTime(row.sentAt) }}
              </template>
            </el-table-column>
          </el-table>
          <div style="margin-top:10px;display:flex;justify-content:flex-end">
            <el-pagination v-model:current-page="subPage" v-model:page-size="subPageSize" :page-sizes="[10, 20, 50]"
              :total="subTotal" layout="total, sizes, prev, pager, next" small @size-change="fetchSubTasks"
              @current-change="fetchSubTasks" />
          </div>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh } from '@element-plus/icons-vue'
import broadcast from '@/api/broadcast'
import api from '@/api'
import { useListSort } from '@/composables/useListSort'
import dayjs from 'dayjs'

// ✅ 新增：计算总发送进度（包含已发送、已送达、已读）
const getOverallSentCount = (row) => {
  if (!row) return 0
  // 注意：后端通常 delivered 和 read 是在 sent 之后的状态，所以取这几个的最大值/总和
  // 根据您的原有代码逻辑，sentCount 记录了尝试发送成功的总数
  return (row.sentCount || 0) + (row.deliveredCount || 0) + (row.readCount || 0)
}

const getOverallProgress = (row) => {
  if (!row || row.totalTargets === 0) return 0
  const processed = getOverallSentCount(row)
  const percentage = Math.round((processed / row.totalTargets) * 100)
  return Math.min(percentage, 100) // 防止超过 100%
}

// ✅ 新增：模板相关变量
const templates = ref([])
const selectedTemplate = ref('')

// ✅ 新增：获取模板列表
const fetchTemplates = async () => {
  try {
    const res = await api.get('/message-templates')
    if (res.code === 0) templates.value = res.data
  } catch (e) { }
}

// ✅ 新增：应用模板
const applyTemplate = (id) => {
  if (!id) return
  const tpl = templates.value.find(t => t.id === id)
  if (tpl) {
    createForm.linkTitle = tpl.title
    createForm.linkBody = tpl.body
    createForm.linkUrl = tpl.url
    createForm.linkImage = tpl.image
    createForm.linkButton = tpl.button
    // 如果您的后端支持 linkFooter，也可以加上
    // createForm.linkFooter = tpl.footer 
    ElMessage.success('已应用链接模板')
  }
}

const tasks = ref([])
const loading = ref(false)
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const filterStatus = ref('')

const accountGroups = ref([])
const targetGroups = ref([])

const showCreateDialog = ref(false)
const creating = ref(false)

const createForm = reactive({
  name: '',
  accountGroup: [],
  targetGroup: '',
  perAccountLimit: 10,
  roundInterval: 1,
  concurrencyLimit: 2,
  messageType: 'text',
  messageContent: '',
  linkTitle: '',
  linkBody: '',
  linkUrl: '',
  linkImage: '',
  linkButton: '查看详情'
})

const showDetailDialog = ref(false)
const detailTask = ref(null)
const subTasks = ref([])
const subLoading = ref(false)
const subTotal = ref(0)
const subPage = ref(1)
const subPageSize = ref(20)
const subFilterStatus = ref('')
const subSearchAccount = ref('')

const getStatusType = (status) => {
  const map = {
    pending: 'info',
    running: 'warning',
    completed: 'success',
    paused: 'warning',
    failed: 'danger'
  }
  return map[status] || 'info'
}

const getStatusLabel = (status) => {
  const map = {
    pending: '待执行',
    running: '执行中',
    completed: '已完成',
    paused: '已暂停',
    failed: '失败'
  }
  return map[status] || status
}

// 发送进度 = sentCount / totalTargets
const getSendProgress = (row) => {
  if (!row || row.totalTargets === 0) return 0
  return Math.round(((row.sentCount + row.deliveredCount) / row.totalTargets) * 100)
}

const getSentCount = (row) => {
  if (!row) return 0
  return row.sentCount || 0
}

// 送达比例 = (deliveredCount + readCount) / totalTargets
const getCompleteProgress = (row) => {
  if (!row || row.totalTargets === 0) return 0
  const completed = (row.deliveredCount || 0)
  return Math.round((completed / row.totalTargets) * 100)
}

const getCompletedCount = (row) => {
  if (!row) return 0
  return (row.deliveredCount || 0)
}

const getCompleteColor = (row) => {
  const p = getCompleteProgress(row)
  if (p === 100) return '#67c23a'
  if (p > 50) return '#409eff'
  return '#e6a23c'
}

const getSubStatusType = (status) => {
  const map = {
    pending: 'info',
    sent: 'warning',
    delivered: 'success',
    read: 'success',
    failed: 'danger'
  }
  return map[status] || 'info'
}

const getSubStatusLabel = (status) => {
  const map = {
    pending: '待执行',
    sent: '已发送',
    delivered: '已送达',
    read: '已读',
    failed: '失败'
  }
  return map[status] || status
}

const formatTime = (time) => {
  return time ? dayjs(time).format('YYYY-MM-DD HH:mm:ss') : '-'
}

const fetchAccountGroups = async () => {
  try {
    const res = await api.get('/whatsapp/accounts/groups')
    if (res.code === 0) {
      accountGroups.value = res.data || []
    }
  } catch (error) {
    // ignore
  }
}

const fetchTargetGroups = async () => {
  try {
    const res = await api.get('/target/accounts/groups')
    if (res.code === 0) {
      targetGroups.value = res.data || []
    }
  } catch (error) {
    // ignore
  }
}

const fetchTasks = async () => {
  loading.value = true
  try {
    const params = { page: page.value, page_size: pageSize.value, ...taskSortParams() }
    if (filterStatus.value) params.status = filterStatus.value
    const res = await broadcast.getTasks({ params })
    if (res.code === 0) {
      tasks.value = res.data.data || []
      total.value = res.data.total || 0
    }
  } catch (error) {
    ElMessage.error('获取任务列表失败')
  } finally {
    loading.value = false
  }
}

const { handleSortChange: handleTaskSortChange, sortParams: taskSortParams } = useListSort(fetchTasks)

const handleCreate = async () => {
  // 1. 必填项校验
  if (!createForm.name) {
    ElMessage.warning('请输入任务名称')
    return
  }
  if (!createForm.accountGroups || createForm.accountGroups.length === 0) {
    ElMessage.warning('请选择账号分组')
    return
  }
  if (!createForm.targetGroup) {
    ElMessage.warning('请选择目标分组')
    return
  }
  if (createForm.messageType === 'text' && !createForm.messageContent) {
    ElMessage.warning('请输入消息内容')
    return
  }
  if (createForm.messageType === 'link' && !createForm.linkUrl) {
    ElMessage.warning('请输入链接地址')
    return
  }

  creating.value = true
  try {
    // 2. 组装参数，将数组 join 成字符串传给后端
    const payload = {
      ...createForm,
      accountGroup: createForm.accountGroups.join(',')
    }

    // 3. 调用接口创建任务
    const res = await broadcast.createTask(payload)
    if (res.code === 0) {
      ElMessage.success(`任务创建成功，已分配 ${res.data.sub_task_count} 个子任务`)
      showCreateDialog.value = false

      // 4. 重置表单
      createForm.name = ''
      createForm.accountGroups = [] // ✅ 重置为数组
      createForm.targetGroup = ''
      createForm.messageContent = ''
      createForm.linkTitle = ''
      createForm.linkBody = ''
      createForm.linkUrl = ''
      createForm.linkImage = ''
      createForm.linkButton = '查看详情'
      selectedTemplate.value = '' // 清空快捷模板选择

      // 5. 刷新任务列表
      fetchTasks()
    }
  } catch (error) {
    ElMessage.error('创建失败: ' + (error.message || ''))
  } finally {
    creating.value = false
  }
}

const showTaskDetail = async (row) => {
  showDetailDialog.value = true
  detailTask.value = row
  subPage.value = 1
  await fetchSubTasks()
}

const fetchSubTasks = async () => {
  console.log('fetchSubTasks 开始执行')
  if (!detailTask.value) {
    console.log('detailTask.value 为空')
    return
  }
  subLoading.value = true
  try {
    console.log('开始请求:', detailTask.value.id, subPage.value, subPageSize.value)
    const params = {
      page: subPage.value,
      page_size: subPageSize.value,
      ...subTaskSortParams()
    }
    if (subFilterStatus.value) params.status = subFilterStatus.value
    if (subSearchAccount.value) params.account = subSearchAccount.value

    const res = await broadcast.getSubTasks(detailTask.value.id, params)
    console.log('请求结果:', res)
    if (res.code === 0) {
      subTasks.value = res.data.data || []
      subTotal.value = res.data.total || 0
    }
  } catch (error) {
    console.error('获取子任务失败:', error)
    ElMessage.error('获取子任务失败')
  } finally {
    subLoading.value = false
  }
}

const { handleSortChange: handleSubTaskSortChange, sortParams: subTaskSortParams } = useListSort(fetchSubTasks)

const handleStart = async (row) => {
  try {
    await ElMessageBox.confirm(`确定要执行任务 "${row.name}" 吗？`, '提示', { type: 'info' })
    const res = await broadcast.startTask(row.id)
    if (res.code === 0) {
      ElMessage.success('任务已启动')
      fetchTasks()
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('启动失败')
    }
  }
}

const handlePause = async (row) => {
  try {
    await ElMessageBox.confirm(`确定要暂停任务 "${row.name}" 吗？`, '提示', { type: 'warning' })
    const res = await broadcast.pauseTask(row.id)
    if (res.code === 0) {
      ElMessage.success('任务已暂停')
      fetchTasks()
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('暂停失败')
    }
  }
}

const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(`确定要删除任务 "${row.name}" 吗？`, '提示', { type: 'warning' })
    const res = await broadcast.deleteTask(row.id)
    if (res.code === 0) {
      ElMessage.success('删除成功')
      fetchTasks()
    }
  } catch (error) {
    if (error !== 'cancel') {
      ElMessage.error('删除失败')
    }
  }
}

onMounted(() => {
  fetchAccountGroups()
  fetchTargetGroups()
  fetchTemplates() // ✅ 新增：加载模板
  fetchTasks()
})
</script>

<style scoped>
.toolbar {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
  flex-wrap: wrap;
  gap: 8px;
}
</style>
