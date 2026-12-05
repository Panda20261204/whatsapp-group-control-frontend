<template>
  <div class="page-shell">
    <div class="page-heading"><div><p class="eyebrow">SYSTEM MANAGEMENT</p><h2>角色管理</h2><span>配置角色信息和数据访问权限</span></div><el-button type="primary" @click="load"><el-icon><Refresh /></el-icon>刷新</el-button></div>
    <el-card class="table-card"><el-table v-loading="loading" :data="roles" stripe><el-table-column prop="name" label="角色名称" min-width="150"/><el-table-column prop="code" label="角色标识" width="160"><template #default="{ row }"><el-tag effect="plain">{{ row.code }}</el-tag></template></el-table-column><el-table-column prop="description" label="说明" min-width="240"/><el-table-column label="权限数量" width="120"><template #default="{ row }">{{ row.permissions?.includes('*') ? '全部' : row.permissions?.length || 0 }}</template></el-table-column><el-table-column label="状态" width="100"><template #default="{ row }"><el-tag type="success">启用</el-tag></template></el-table-column></el-table></el-card>
  </div>
</template>
<script setup>
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import { user } from '@/api'
const roles = ref([]), loading = ref(false)
const load = async () => { loading.value = true; try { const res = await user.roles(); if (res.code === 0) roles.value = res.data || [] } catch { ElMessage.error('获取角色失败') } finally { loading.value = false } }
onMounted(load)
</script>
<style scoped>
.page-heading{display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:22px}.eyebrow{margin:0 0 8px;color:#2878ff;font-size:10px;letter-spacing:1.8px;font-weight:700}.page-heading h2{margin:0;color:#17233c;font-size:24px}.page-heading span{display:block;margin-top:7px;color:#9aa6b9;font-size:13px}.table-card{padding:4px}.table-card :deep(.el-table th){background:#f8faff;color:#8190a8;font-size:12px}.table-card :deep(.el-table td){height:58px}
</style>
