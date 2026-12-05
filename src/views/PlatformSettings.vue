<template>
  <div class="platform-page">
    <el-card class="page-card">
      <div class="page-heading"><div><h3>平台配置</h3><p>统一管理号码注册平台，后续可扩展其他平台对接</p></div><el-button type="primary" @click="load"><el-icon><Refresh /></el-icon>刷新</el-button></div>
    </el-card>
    <el-card v-for="item in platforms" :key="item.code" class="platform-card" v-loading="loading">
      <template #header><div class="card-header"><div><b>{{ item.name }}</b><span class="code">{{ item.code }}</span></div><el-switch v-model="item.enabled" active-text="启用" /></div></template>
      <el-form label-width="100px" class="platform-form">
        <el-form-item label="平台地址"><el-input v-model="item.baseUrl" placeholder="https://..." /></el-form-item>
        <el-form-item label="API Key"><el-input v-model="item.apiKey" type="text" show-password placeholder="留空则保持原密钥不变" /><div class="hint">当前密钥：{{ item.apiKeyMasked || '未配置' }}</div></el-form-item>
        <el-form-item><el-button type="primary" :loading="saving" @click="save(item)">保存配置</el-button></el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import api from '@/api'

const platforms = ref([]); const loading = ref(false); const saving = ref(false)
const load = async () => { loading.value = true; try { const res = await api.get('/system/registration-platforms'); platforms.value = (res.data || []).map(item => ({ ...item, apiKey: '' })) } catch (e) { ElMessage.error(e.message || '获取平台配置失败') } finally { loading.value = false } }
const save = async item => { saving.value = true; try { const res = await api.put(`/system/registration-platforms/${item.code}`, { name: item.name, enabled: item.enabled, baseUrl: item.baseUrl, apiKey: item.apiKey }); const updated = (res.data || [])[0]; if (updated) Object.assign(item, { ...updated, apiKey: '' }); ElMessage.success('平台配置已保存') } catch (e) { ElMessage.error(e.message || '保存平台配置失败') } finally { saving.value = false } }
onMounted(load)
</script>

<style scoped>
.platform-page { min-height: 100%; }.page-card { margin-bottom: 16px; }.page-heading { display:flex; justify-content:space-between; align-items:center; }.page-heading h3 { margin:0 0 6px; font-size:18px; }.page-heading p { margin:0; color:var(--muted,#9aa2af); font-size:13px; }.platform-card { margin-bottom:16px; max-width:900px; }.card-header { display:flex; justify-content:space-between; align-items:center; }.code { margin-left:10px; color:#9aa2af; font-size:12px; }.platform-form { max-width:700px; }.hint { color:#9aa2af; font-size:12px; line-height:1.6; }.ddd-form { margin-top:18px; }.ddd-form :deep(.el-checkbox) { width:72px; margin-right:8px; }
</style>
