<template>
  <div class="page-shell">
    <div class="page-heading">
      <div><p class="eyebrow">系统管理</p><h2>参数配置</h2><span>配置系统级第三方服务参数</span></div>
      <el-button type="primary" :loading="saving" @click="save">保存配置</el-button>
    </div>
    <el-card class="parameter-card">
      <template #header><div class="card-title"><span>Telegram Bot</span><el-tag :type="form.enabled ? 'success' : 'info'">{{ form.enabled ? '已启用' : '已停用' }}</el-tag></div></template>
      <el-form label-width="120px" style="max-width:680px">
        <el-form-item label="启用推送"><el-switch v-model="form.enabled" active-text="开启" inactive-text="关闭" /></el-form-item>
        <el-form-item label="Bot Token"><el-input v-model="form.token" type="password" show-password clearable placeholder="留空表示保持原 Token"><template #append><span v-if="form.hasToken">已配置</span><span v-else>未配置</span></template></el-input><div class="tip">Token 仅用于后端调用 Telegram Bot API，不会在列表中明文展示。</div></el-form-item>
        <el-form-item label="Chat ID"><el-input v-model="form.chatId" placeholder="填写接收统计消息的 Chat ID" /></el-form-item>
        <el-alert title="真机状态统计按整点推送；每天 0 点推送前一天最后一份统计。" type="info" :closable="false" show-icon />
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import api from '@/api'

const saving = ref(false)
const form = reactive({ enabled: false, token: '', chatId: '', hasToken: false })
const load = async () => {
  try { Object.assign(form, (await api.get('/system/parameters/telegram-bot')).data || {}) } catch (e) { ElMessage.error(e.message || '获取参数配置失败') }
}
const save = async () => {
  saving.value = true
  try { Object.assign(form, (await api.put('/system/parameters/telegram-bot', { enabled: form.enabled, token: form.token, chatId: form.chatId })).data || {}); form.token = ''; ElMessage.success('Telegram Bot 参数已保存') } catch (e) { ElMessage.error(e.message || '保存参数配置失败') } finally { saving.value = false }
}
onMounted(load)
</script>

<style scoped>
.parameter-card { max-width: 900px; }
.card-title { display:flex; align-items:center; justify-content:space-between; font-weight:600; }
.tip { margin-top:6px; color:var(--muted,#909399); font-size:12px; }
</style>
