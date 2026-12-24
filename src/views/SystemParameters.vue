<template>
  <div class="parameter-page">
    <div class="parameter-intro"><p>第三方服务</p><span>配置云手机投屏、真机数据迁移和统计推送参数</span></div>
    <el-card class="parameter-card">
      <template #header><div class="card-title"><div><strong>Telegram Bot</strong><span>真机状态统计推送</span></div><div class="card-actions"><el-tag :type="form.enabled ? 'success' : 'info'">{{ form.enabled ? '已启用' : '已停用' }}</el-tag><el-button size="small" :loading="pushing" @click="pushStats">立即推送</el-button><el-button size="small" type="primary" :loading="saving" @click="save">保存配置</el-button></div></div></template>
      <el-form class="parameter-form" label-width="110px">
        <el-form-item label="启用推送"><el-switch v-model="form.enabled" active-text="开启" inactive-text="关闭" /></el-form-item>
        <el-form-item label="Bot Token"><el-input v-model="form.token" type="password" show-password clearable placeholder="留空表示保持原 Token"><template #append><span v-if="form.hasToken">已配置</span><span v-else>未配置</span></template></el-input><div class="tip">Token 仅用于后端调用 Telegram Bot API，不会在列表中明文展示。</div></el-form-item>
        <el-form-item label="Chat ID"><el-input v-model="form.chatId" placeholder="填写接收统计消息的 Chat ID" /></el-form-item>
        <el-alert title="真机状态统计按整点推送；每天 0 点推送前一天最后一份统计。" type="info" :closable="false" show-icon />
      </el-form>
    </el-card>
    <el-card class="parameter-card">
      <template #header>
        <div class="card-title">
          <div><strong>云手机投屏</strong></div>
          <el-button size="small" type="primary" :loading="screenSaving" :disabled="screenLoading || !screenLoaded" @click="saveScreen">保存配置</el-button>
        </div>
      </template>
      <el-form v-loading="screenLoading" class="parameter-form" label-width="160px" @submit.prevent="saveScreen">
        <el-form-item label="STUN 地址">
          <el-input v-model.trim="screenForm.stunUrl" placeholder="stun:stun.example.com:3478" clearable />
          <div class="tip">可选。跨网络投屏时填写手机和浏览器均可访问的 STUN 地址。</div>
        </el-form-item>
      </el-form>
    </el-card>
    <el-card class="parameter-card">
      <template #header>
        <div class="card-title">
          <div><strong>真机数据迁移</strong></div>
          <el-button size="small" type="primary" :loading="migrationSaving" :disabled="migrationLoading || !migrationLoaded" @click="saveMigration">保存配置</el-button>
        </div>
      </template>
      <el-form v-loading="migrationLoading" class="parameter-form" label-width="160px" @submit.prevent="saveMigration">
        <el-form-item label="迁移超时时间">
          <el-input-number v-model="migrationForm.timeoutMinutes" :min="1" :precision="0" controls-position="right" />
          <span class="unit-text">分钟</span>
          <div class="tip">迁移命令下发后超过该时间未返回结果，将标记为迁移超时失败。默认 5 分钟。</div>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import api from '@/api'

const saving = ref(false); const pushing = ref(false)
const form = reactive({ enabled: false, token: '', chatId: '', hasToken: false })
const load = async () => {
  try { Object.assign(form, (await api.get('/system/parameters/telegram-bot')).data || {}) } catch (e) { ElMessage.error(e.message || '获取参数配置失败') }
}
const save = async () => {
  saving.value = true
  try { Object.assign(form, (await api.put('/system/parameters/telegram-bot', { enabled: form.enabled, token: form.token, chatId: form.chatId })).data || {}); form.token = ''; ElMessage.success('Telegram Bot 参数已保存') } catch (e) { ElMessage.error(e.message || '保存参数配置失败') } finally { saving.value = false }
}
const pushStats = async () => {
  pushing.value = true
  try { await api.post('/system/parameters/telegram-bot/push'); ElMessage.success('真机统计已推送') } catch (e) { ElMessage.error(e.message || '推送真机统计失败') } finally { pushing.value = false }
}
const screenEndpoint = '/system/parameters/cloudphone-screenlink'
const screenLoading = ref(false)
const screenLoaded = ref(false)
const screenSaving = ref(false)
const screenForm = reactive({ stunUrl: '' })
const migrationEndpoint = '/system/parameters/device-migration'
const migrationLoading = ref(false)
const migrationLoaded = ref(false)
const migrationSaving = ref(false)
const migrationForm = reactive({ timeoutMinutes: 5 })

async function loadScreen() {
  screenLoading.value = true
  try {
    Object.assign(screenForm, (await api.get(screenEndpoint)).data)
    screenLoaded.value = true
  } catch (error) {
    ElMessage.error(error.message || '获取云手机投屏参数失败')
  } finally {
    screenLoading.value = false
  }
}

async function saveScreen() {
  if (!screenLoaded.value || screenSaving.value) return
  screenSaving.value = true
  try {
    Object.assign(screenForm, (await api.put(screenEndpoint, { stunUrl: screenForm.stunUrl })).data)
    ElMessage.success('云手机投屏参数已保存')
  } catch (error) {
    ElMessage.error(error.message || '保存云手机投屏参数失败')
  } finally {
    screenSaving.value = false
  }
}

async function loadMigration() {
  migrationLoading.value = true
  try {
    Object.assign(migrationForm, (await api.get(migrationEndpoint)).data)
    migrationLoaded.value = true
  } catch (error) {
    ElMessage.error(error.message || '获取真机数据迁移参数失败')
  } finally {
    migrationLoading.value = false
  }
}

async function saveMigration() {
  if (!migrationLoaded.value || migrationSaving.value) return
  if (!Number.isInteger(migrationForm.timeoutMinutes) || migrationForm.timeoutMinutes < 1) {
    ElMessage.warning('真机数据迁移超时时间必须为大于 0 的整数分钟')
    return
  }
  migrationSaving.value = true
  try {
    Object.assign(migrationForm, (await api.put(migrationEndpoint, { timeoutMinutes: migrationForm.timeoutMinutes })).data)
    ElMessage.success('真机数据迁移参数已保存')
  } catch (error) {
    ElMessage.error(error.message || '保存真机数据迁移参数失败')
  } finally {
    migrationSaving.value = false
  }
}

onMounted(() => {
  void load()
  void loadScreen()
  void loadMigration()
})
</script>

<style scoped>
.parameter-page { min-height:100%; }
.parameter-intro { display:flex; align-items:center; justify-content:space-between; margin:4px 0 14px; }
.parameter-intro p { margin:0 0 4px; color:var(--ink,#202535); font-size:18px; font-weight:650; }
.parameter-intro span { color:var(--muted,#9298a5); font-size:13px; }
.parameter-card { width:100%; }
.parameter-card + .parameter-card { margin-top:16px; }
.card-title { display:flex; align-items:center; justify-content:space-between; gap:16px; }
.card-title > div:first-child { display:flex; flex-direction:column; gap:4px; }
.card-title strong { color:var(--ink,#202535); font-size:16px; }
.card-title span { color:var(--muted,#9298a5); font-size:12px; font-weight:400; }
.card-actions { display:flex; align-items:center; gap:10px; }
.parameter-form { max-width:760px; padding:6px 18px 10px; }
.tip { margin-top:6px; color:var(--muted,#909399); font-size:12px; }
.unit-text { margin-left:8px; color:var(--muted,#909399); }
@media (max-width:700px) { .card-title, .parameter-intro { align-items:flex-start; flex-direction:column; }.card-actions { width:100%; flex-wrap:wrap; }.parameter-form { padding:0; }.parameter-form :deep(.el-form-item__label) { width:90px !important; } }
</style>
