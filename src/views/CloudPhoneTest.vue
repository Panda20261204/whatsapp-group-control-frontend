<template>
  <div class="test-page">
    <el-card class="page-card">
      <div class="heading">
        <div><h3>云手机接口测试</h3><p>左右两栏分别测试两个云手机平台的命令、事件和订阅。</p></div>
        <el-button :loading="loadingStatus" @click="loadStatus"><el-icon><Refresh /></el-icon>刷新连接状态</el-button>
      </div>
      <el-alert :type="status.connected ? 'success' : 'warning'" :title="status.connected ? '云手机 NATS 已连接' : '云手机 NATS 未连接'" show-icon>
        <template #default>地址：{{ status.url || '未配置' }}</template>
      </el-alert>
    </el-card>
    <el-row :gutter="16" class="platform-grid">
      <el-col v-for="platform in platforms" :key="platform.key" :xs="24" :lg="12">
        <CloudPhonePlatformPanel :index="platform.index" :initial-provider="platform.provider" :containers="containers" />
      </el-col>
    </el-row>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import api from '@/api'
import CloudPhonePlatformPanel from '@/components/CloudPhonePlatformPanel.vue'

const status = ref({ connected: false, url: '', provider: '' })
const containers = ref([])
const loadingStatus = ref(false)
const platforms = reactive([{ key: 'platform-1', index: 0, provider: 'rentws' }, { key: 'platform-2', index: 1, provider: 'other-platform' }])
const loadStatus = async () => { loadingStatus.value = true; try { const res = await api.get('/cloudphone/test/status'); Object.assign(status.value, res.data || {}); if (status.value.provider) platforms[0].provider = status.value.provider } catch (e) { ElMessage.error(e.message || '获取连接状态失败') } finally { loadingStatus.value = false } }
const loadContainers = async () => { try { const res = await api.get('/containers/list'); containers.value = res.data || [] } catch (e) { ElMessage.error(e.message || '获取容器失败') } }
onMounted(() => { loadStatus(); loadContainers() })
</script>

<style scoped>
.test-page { min-height: 100%; }.page-card { margin-bottom: 16px; }.heading { display:flex; justify-content:space-between; align-items:center; margin-bottom:16px; }.heading h3 { margin:0 0 6px; font-size:18px; }.heading p { margin:0; color:var(--muted,#9aa2af); font-size:13px; }.platform-grid { align-items: flex-start; }
</style>
