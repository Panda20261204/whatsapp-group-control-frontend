<template>
  <div class="platform-page">
    <el-card class="page-card">
      <div class="page-heading"><div><h3>{{ pageTitle }}配置</h3><p>同一个平台可以维护多个账号配置</p></div><div class="page-actions"><el-button type="primary" @click="addPlatform"><el-icon><Plus /></el-icon>新增配置</el-button><el-button @click="load"><el-icon><Refresh /></el-icon>刷新</el-button></div></div>
    </el-card>
    <el-card v-for="item in platforms" :key="item._key" class="platform-card" v-loading="loading">
      <template #header><div class="card-header"><div><b>{{ item.name || item.code }}</b><span class="code">{{ item.code }}</span><el-tag v-if="!item.id" size="small" type="success" class="new-tag">新建</el-tag></div><el-switch v-model="item.enabled" active-text="启用" /></div></template>
      <el-form label-width="100px" class="platform-form">
        <el-form-item label="配置名称" required><el-input v-model="item.name" placeholder="例如：RentWS 账号 2" /></el-form-item>
        <el-form-item v-if="item.balanceSupported" label="账户余额">
          <span class="balance-value" v-if="!item.balanceLoading && item.balance !== null && item.balance !== undefined">{{ item.balance }}{{ item.balanceCurrency ? ` ${item.balanceCurrency}` : '' }}</span>
          <span class="hint" v-else-if="item.balanceLoading">正在获取余额...</span>
          <span class="hint" v-else>暂未获取</span>
          <el-button link type="primary" :loading="item.balanceLoading" :disabled="!item.enabled" @click="loadBalance(item)">刷新余额</el-button>
        </el-form-item>
        <el-form-item label="平台地址"><el-input v-model="item.baseUrl" placeholder="https://..." /><div v-if="item.code === 'onlinesim'" class="hint">填写 https://onlinesim.io，系统会自动拼接 /api 接口路径。</div><div v-if="item.code === 'smsbus'" class="hint">填写 https://sms-bus.com，系统会自动拼接 /api/control 接口路径。</div><div v-if="item.code === '5sim'" class="hint">填写 https://5sim.net，系统会自动拼接 /v1 接口路径。</div></el-form-item>
        <el-form-item label="API Key"><el-input v-model="item.apiKey" type="text" placeholder="请输入 API Key" /><div class="hint">当前密钥明文显示，保存后立即生效。</div></el-form-item>
        <el-form-item v-if="item.code === 'smsman'" label="服务"><el-input model-value="WhatsApp" disabled /><div class="hint">服务固定使用 WhatsApp，系统通过 SMS-Man 服务列表自动获取对应 application_id。</div></el-form-item>
        <el-form-item v-if="item.code === 'onlinesim'" label="服务"><el-input model-value="WhatsApp" disabled /><div class="hint">服务固定使用 WhatsApp，国家在真机注册任务或流程测试中选择，用于接收短信验证码。</div></el-form-item>
        <el-form-item v-if="item.code === 'smsbus'" label="服务"><el-input model-value="WhatsApp" disabled /><div class="hint">服务固定使用 WhatsApp（project_id=5）；国家在真机注册任务或流程测试中选择。</div></el-form-item>
        <el-form-item v-if="item.code === '5sim'" label="服务"><el-input model-value="WhatsApp" disabled /><div class="hint">服务固定使用 WhatsApp（product=whatsapp），运营商由 5sim 自动选择（any）；国家在真机注册任务或流程测试中选择。</div></el-form-item>
        <el-form-item><el-button type="primary" :loading="savingItem === item" @click="save(item)">保存配置</el-button><el-button v-if="item.id" type="danger" plain :disabled="platforms.length <= 1" @click="removePlatform(item)">删除配置</el-button><el-button v-if="item.id && item.code === 'rentws'" @click="openRentals(item)">查看历史租赁</el-button></el-form-item>
      </el-form>
    </el-card>
  </div>
  <el-dialog v-model="rentalsVisible" :title="`${rentalsPlatform?.name || '平台'}历史租赁`" width="900px">
    <el-table :data="rentals" v-loading="rentalsLoading" border @sort-change="handleRentalSortChange">
      <el-table-column prop="rentalId" label="租赁 ID" min-width="220" show-overflow-tooltip sortable="custom" />
      <el-table-column prop="number" label="号码" min-width="160" sortable="custom" />
      <el-table-column prop="expiresAt" label="到期时间" min-width="180" sortable="custom"><template #default="{ row }">{{ formatDateTime(row.expiresAt) }}</template></el-table-column>
      <el-table-column prop="price" label="租赁价格" min-width="120" sortable="custom"><template #default="{ row }">{{ row.price ?? '-' }}</template></el-table-column>
      <el-table-column prop="autoRenew" label="自动续租" min-width="110" sortable="custom"><template #default="{ row }">{{ row.autoRenew ? '已开启' : '未开启' }}</template></el-table-column>
      <template #empty><el-empty description="暂无历史租赁" /></template>
    </el-table>
    <div class="rentals-pager"><el-pagination v-model:current-page="rentalsPage" v-model:page-size="rentalsLimit" :total="rentalsTotal" :page-sizes="[10, 20, 50, 100]" layout="total, sizes, prev, pager, next, jumper" @size-change="loadRentals" @current-change="loadRentals" /></div>
  </el-dialog>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useListSort } from '@/composables/useListSort'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh } from '@element-plus/icons-vue'
import api from '@/api'

const props = defineProps({ platformCode: { type: String, default: 'rentws' } })
const platformCode = computed(() => props.platformCode)
const pageTitle = computed(() => ({ smsman: 'SMS-Man', onlinesim: 'Onlinesim', smsbus: 'SMS-Bus', '5sim': '5sim' }[platformCode.value] || 'RentWS'))
const platforms = ref([])
const loading = ref(false)
const savingItem = ref(null)
const rentalsVisible = ref(false)
const rentalsLoading = ref(false)
const rentals = ref([])
const rentalsTotal = ref(0)
const rentalsPage = ref(1)
const rentalsLimit = ref(20)
const rentalsPlatform = ref(null)
let newPlatformSeq = 0
const formatBalanceCents = value => value === undefined || value === null ? null : (Number(value) / 100).toFixed(2)
const normalizeBalance = data => { const root = data?.data && typeof data.data === 'object' ? data.data : data || {}; const cents = root.balanceCents ?? root.data?.balanceCents; if (cents !== undefined && cents !== null) return { value: formatBalanceCents(cents), currency: '元' }; const value = root.balance ?? root.amount ?? root.credits ?? root.data?.balance; return { value: value === undefined || value === null ? null : value, currency: root.currency || root.unit || root.data?.currency || '' } }
const decoratePlatform = item => ({ ...item, _key: item.id || `new-${++newPlatformSeq}`, balance: item.code === 'rentws' ? formatBalanceCents(item.balanceCents) : item.balance, balanceCurrency: item.code === 'rentws' ? (item.balanceCents === undefined || item.balanceCents === null ? '' : '元') : '', balanceLoading: false })
const applyPlatforms = items => { platforms.value = (items || []).filter(item => item.code === platformCode.value).map(decoratePlatform); platforms.value.filter(item => item.balanceSupported && item.enabled && item.id).forEach(loadBalance) }
const loadBalance = async item => { if (!item.id) return; item.balanceLoading = true; try { const res = await api.get(`/system/registration-platforms/${item.code}/balance`, { params: { configId: item.id } }); const balance = normalizeBalance(res.data); if (balance.value !== null) { item.balance = balance.value; item.balanceCurrency = balance.currency } } catch (e) { ElMessage.error(e.message || '获取平台余额失败') } finally { item.balanceLoading = false } }
const load = async () => { loading.value = true; try { const res = await api.get('/system/registration-platforms'); applyPlatforms(res.data || []) } catch (e) { ElMessage.error(e.message || '获取平台配置失败') } finally { loading.value = false } }
const addPlatform = () => {
  const template = platforms.value[0]
  platforms.value.push({
    _key: `new-${++newPlatformSeq}`,
    id: '',
    code: platformCode.value,
    name: `${pageTitle.value} ${platforms.value.length + 1}`,
    enabled: true,
    baseUrl: template?.baseUrl || '',
    apiKey: '',
    countryId: template?.countryId || 0,
    applicationId: template?.applicationId || 0,
    balanceSupported: template?.balanceSupported ?? true,
    balance: null,
    balanceCurrency: '',
    balanceLoading: false,
  })
}
const save = async item => {
  savingItem.value = item
  try {
    const payload = { name: item.name, enabled: item.enabled, baseUrl: item.baseUrl, apiKey: item.apiKey, countryId: item.countryId, applicationId: item.applicationId }
    const res = item.id
      ? await api.put(`/system/registration-platforms/${item.id}`, payload)
      : await api.post('/system/registration-platforms', { ...payload, code: item.code })
    applyPlatforms(res.data || [])
    ElMessage.success('平台配置已保存')
  } catch (e) {
    ElMessage.error(e.message || '保存平台配置失败')
  } finally {
    savingItem.value = null
  }
}
const removePlatform = async item => {
  try {
    await ElMessageBox.confirm(`确定删除平台配置「${item.name || item.code}」吗？`, '删除平台配置', { type: 'warning', confirmButtonText: '删除', cancelButtonText: '取消' })
    const res = await api.delete(`/system/registration-platforms/${item.id}`)
    applyPlatforms(res.data || [])
    ElMessage.success('平台配置已删除')
  } catch (e) {
    if (e !== 'cancel' && e !== 'close') ElMessage.error(e.message || '删除平台配置失败')
  }
}
const formatDateTime = value => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '-'
const openRentals = item => { rentalsPlatform.value = item; rentalsPage.value = 1; rentalsVisible.value = true; loadRentals() }
const loadRentals = async () => { if (!rentalsPlatform.value) return; rentalsLoading.value = true; try { const res = await api.get(`/system/registration-platforms/${rentalsPlatform.value.code}/rentals`, { params: { configId: rentalsPlatform.value.id, page: rentalsPage.value, limit: rentalsLimit.value, ...rentalSortParams() } }); const data = res.data || {}; rentals.value = data.data || []; rentalsTotal.value = Number(data.total || rentals.value.length) } catch (e) { ElMessage.error(e.message || '获取历史租赁失败') } finally { rentalsLoading.value = false } }
const { handleSortChange: handleRentalSortChange, sortParams: rentalSortParams } = useListSort(loadRentals)
onMounted(load)
</script>

<style scoped>
.platform-page { min-height: 100%; }.page-card { margin-bottom: 16px; }.page-heading { display:flex; justify-content:space-between; align-items:center; gap:16px; }.page-actions { display:flex; gap:10px; }.page-heading h3 { margin:0 0 6px; font-size:18px; }.page-heading p { margin:0; color:var(--muted,#9aa2af); font-size:13px; }.platform-card { margin-bottom:16px; max-width:900px; }.card-header { display:flex; justify-content:space-between; align-items:center; }.code { margin-left:10px; color:#9aa2af; font-size:12px; }.new-tag { margin-left:8px; }.platform-form { max-width:700px; }.hint { color:#9aa2af; font-size:12px; line-height:1.6; }.balance-value { margin-right:14px; color:#303133; font-size:18px; font-weight:600; }.rentals-pager { display:flex; justify-content:flex-end; margin-top:18px; }.ddd-form { margin-top:18px; }.ddd-form :deep(.el-checkbox) { width:72px; margin-right:8px; }
</style>
