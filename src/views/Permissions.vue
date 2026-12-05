<template><div class="page-shell"><div class="page-heading"><div><p class="eyebrow">SYSTEM MANAGEMENT</p><h2>权限管理</h2><span>查看系统操作权限和授权边界</span></div><el-button type="primary" @click="load"><el-icon><Refresh /></el-icon>刷新</el-button></div><el-card class="table-card"><el-table v-loading="loading" :data="permissions" stripe><el-table-column prop="name" label="权限名称" min-width="220"/><el-table-column prop="code" label="权限标识" min-width="260"><template #default="{ row }"><el-tag effect="plain">{{ row.code }}</el-tag></template></el-table-column><el-table-column label="说明"><template #default>系统 RBAC 权限</template></el-table-column></el-table></el-card></div></template>
<script setup>
import { ref, onMounted } from 'vue'; import { ElMessage } from 'element-plus'; import { Refresh } from '@element-plus/icons-vue'; import { user } from '@/api'
const permissions=ref([]),loading=ref(false); const load=async()=>{loading.value=true;try{const res=await user.permissions();if(res.code===0)permissions.value=res.data||[]}catch{ElMessage.error('获取权限失败')}finally{loading.value=false}};onMounted(load)
</script>
<style scoped>
.page-heading{display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:22px}.eyebrow{margin:0 0 8px;color:#2878ff;font-size:10px;letter-spacing:1.8px;font-weight:700}.page-heading h2{margin:0;color:#17233c;font-size:24px}.page-heading span{display:block;margin-top:7px;color:#9aa6b9;font-size:13px}.table-card{padding:4px}.table-card :deep(.el-table th){background:#f8faff;color:#8190a8;font-size:12px}
</style>
