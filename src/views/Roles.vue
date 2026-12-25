<template>
  <div class="page-shell">
    <div class="page-heading">
      <div><p class="eyebrow">SYSTEM MANAGEMENT</p><h2>角色管理</h2><span>配置角色信息和数据访问权限</span></div>
      <el-button type="primary" @click="load"><el-icon><Refresh /></el-icon>刷新</el-button>
    </div>
    <el-card class="table-card">
      <el-table v-loading="loading" :data="roles" stripe>
        <el-table-column prop="name" label="角色名称" min-width="150" />
        <el-table-column prop="code" label="角色标识" min-width="160"><template #default="{ row }"><el-tag effect="plain">{{ row.code }}</el-tag></template></el-table-column>
        <el-table-column prop="description" label="说明" min-width="240" />
        <el-table-column label="菜单数量" width="110"><template #default="{ row }">{{ row.menuIds?.includes('*') ? '全部' : row.menuIds?.length || 0 }}</template></el-table-column>
        <el-table-column label="权限数量" width="110"><template #default="{ row }">{{ row.permissions?.includes('*') ? '全部' : row.permissions?.length || 0 }}</template></el-table-column>
        <el-table-column label="状态" width="100"><template #default><el-tag type="success">启用</el-tag></template></el-table-column>
        <el-table-column label="操作" width="100"><template #default="{ row }"><el-button v-if="row.code !== 'admin'" link type="primary" @click="openEdit(row)">配置</el-button><el-tag v-else type="info">全部权限</el-tag></template></el-table-column>
      </el-table>
    </el-card>
  </div>
  <el-dialog v-model="editVisible" title="配置角色菜单和权限" width="760px">
    <el-form label-position="top">
      <el-form-item label="角色"><span>{{ editingRole?.name }}（{{ editingRole?.code }}）</span></el-form-item>
      <el-form-item label="菜单"><el-tree ref="menuTreeRef" :data="menus" node-key="id" show-checkbox default-expand-all :props="{ label: 'title', children: 'children' }" empty-text="暂无菜单" /></el-form-item>
      <el-form-item label="权限"><el-checkbox-group v-model="editForm.permissions" class="permission-list"><el-checkbox v-for="item in permissions" :key="item.code" :value="item.code">{{ item.name }}（{{ item.code }}）</el-checkbox></el-checkbox-group></el-form-item>
    </el-form>
    <template #footer><el-button @click="editVisible=false">取消</el-button><el-button type="primary" :loading="saving" @click="saveEdit">保存</el-button></template>
  </el-dialog>
</template>
<script setup>
import { ref, onMounted, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh } from '@element-plus/icons-vue'
import { user } from '@/api'

const roles = ref([]), menus = ref([]), permissions = ref([]), loading = ref(false), saving = ref(false), editVisible = ref(false), editingRole = ref(null), menuTreeRef = ref(null)
const editForm = ref({ permissions: [], menuIds: [] })
const load = async () => { loading.value = true; try { const [roleRes, menuRes, permissionRes] = await Promise.all([user.roles(), user.menus(), user.permissions()]); if (roleRes.code === 0) roles.value = roleRes.data || []; if (menuRes.code === 0) menus.value = menuRes.data || []; if (permissionRes.code === 0) permissions.value = permissionRes.data || [] } catch { ElMessage.error('获取角色配置失败') } finally { loading.value = false } }
const openEdit = async row => { editingRole.value = row; editForm.value = { permissions: [...(row.permissions || [])], menuIds: [...(row.menuIds || [])] }; editVisible.value = true; await nextTick(); menuTreeRef.value?.setCheckedKeys(editForm.value.menuIds) }
const saveEdit = async () => { if (!editingRole.value) return; saving.value = true; try { editForm.value.menuIds = menuTreeRef.value?.getCheckedKeys(true) || []; const res = await user.updateRole(editingRole.value.id, { name: editingRole.value.name, description: editingRole.value.description, permissions: editForm.value.permissions, menuIds: editForm.value.menuIds, status: editingRole.value.status }); if (res.code !== 0) throw new Error(res.message || '保存失败'); ElMessage.success('角色配置已保存'); editVisible.value = false; await load() } catch (error) { ElMessage.error(error.message || '保存角色配置失败') } finally { saving.value = false } }
onMounted(load)
</script>
<style scoped>
.page-heading{display:flex;align-items:flex-end;justify-content:space-between;margin-bottom:22px}.eyebrow{margin:0 0 8px;color:#2878ff;font-size:10px;letter-spacing:1.8px;font-weight:700}.page-heading h2{margin:0;color:#17233c;font-size:24px}.page-heading span{display:block;margin-top:7px;color:#9aa6b9;font-size:13px}.table-card{padding:4px}.table-card :deep(.el-table th){background:#f8faff;color:#8190a8;font-size:12px}.table-card :deep(.el-table td){height:58px}.permission-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 20px}
</style>
