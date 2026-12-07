<template>
  <div class="login-container">
    <div class="login-decoration">
      <div class="decoration-grid"></div>
      <div class="login-brand"><span class="brand-mark">G</span><strong>GeekWS</strong></div>
      <div class="hero-copy"><p class="eyebrow">WHATSAPP CONTROL CENTER</p><h2>让每一次连接<br><em>都更有价值</em></h2><p class="hero-desc">统一管理账号、消息与群组任务，实时掌握你的 WhatsApp 运营工作台。</p></div>
      <div class="decoration-orb orb-one"></div><div class="decoration-orb orb-two"></div>
    </div>
    <div class="login-box">
      <div class="login-header">
        <p class="welcome">WELCOME BACK</p><h1>登录工作台</h1><p>请输入账号密码继续使用</p>
      </div>
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        @submit.prevent="handleLogin"
      >
        <el-form-item prop="username">
          <el-input
            v-model="form.username"
            placeholder="请输入用户名"
            prefix-icon="User"
            size="large"
          />
        </el-form-item>
        <el-form-item prop="password">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            placeholder="请输入密码"
            prefix-icon="Lock"
            size="large"
            @keyup.enter="handleLogin"
          />
        </el-form-item>
        <div v-if="turnstileSiteKey" ref="turnstileRef" class="turnstile-container"></div>
        <el-form-item class="remember-item">
          <el-checkbox v-model="rememberLogin">记住账号密码</el-checkbox>
        </el-form-item>
        <el-form-item>
          <el-button
            type="primary"
            size="large"
            :loading="loading"
            @click="handleLogin"
            style="width: 100%"
          >
            登 录
          </el-button>
        </el-form-item>
      </el-form>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const authStore = useAuthStore()
const formRef = ref()
const loading = ref(false)
const turnstileRef = ref(null)
const turnstileToken = ref('')
const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY || ''
let turnstileWidgetId = null
let turnstileScript
let rememberedCredentials = {}
try {
  rememberedCredentials = JSON.parse(localStorage.getItem('remembered-login') || 'null') || {}
} catch {
  localStorage.removeItem('remembered-login')
}
const rememberLogin = ref(localStorage.getItem('remember-login') === 'true')

const form = reactive({
  username: rememberedCredentials.username || '',
  password: rememberedCredentials.password || ''
})

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

const loadTurnstile = () => new Promise((resolve, reject) => {
  if (!turnstileSiteKey) return resolve(null)
  if (window.turnstile) return resolve(window.turnstile)
  const existing = document.querySelector('script[data-cloudflare-turnstile]')
  if (existing) {
    existing.addEventListener('load', () => resolve(window.turnstile), { once: true })
    existing.addEventListener('error', reject, { once: true })
    return
  }
  turnstileScript = document.createElement('script')
  turnstileScript.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
  turnstileScript.async = true
  turnstileScript.defer = true
  turnstileScript.dataset.cloudflareTurnstile = 'true'
  turnstileScript.onload = () => resolve(window.turnstile)
  turnstileScript.onerror = reject
  document.head.appendChild(turnstileScript)
})

const renderTurnstile = async () => {
  if (!turnstileSiteKey || !turnstileRef.value) return
  try {
    const turnstile = await loadTurnstile()
    if (!turnstile || turnstileWidgetId !== null) return
    turnstileWidgetId = turnstile.render(turnstileRef.value, {
      sitekey: turnstileSiteKey,
      theme: 'light',
      size: 'flexible',
      callback: token => { turnstileToken.value = token },
      'expired-callback': () => { turnstileToken.value = '' },
      'error-callback': () => { turnstileToken.value = '' }
    })
  } catch {
    ElMessage.warning('Cloudflare 验证加载失败，请刷新页面重试')
  }
}

const resetTurnstile = () => {
  turnstileToken.value = ''
  if (window.turnstile && turnstileWidgetId !== null) window.turnstile.reset(turnstileWidgetId)
}

onMounted(renderTurnstile)
onBeforeUnmount(() => {
  if (window.turnstile && turnstileWidgetId !== null) window.turnstile.remove(turnstileWidgetId)
  turnstileWidgetId = null
})

const handleLogin = async () => {
  const valid = await formRef.value?.validate().catch(() => false)
  if (!valid) return
  if (turnstileSiteKey && !turnstileToken.value) {
    ElMessage.warning('请先完成 Cloudflare 安全验证')
    return
  }

  loading.value = true
  try {
    const result = await authStore.login(form.username, form.password, turnstileToken.value)
    if (result.success) {
      if (rememberLogin.value) {
        localStorage.setItem('remember-login', 'true')
        localStorage.setItem('remembered-login', JSON.stringify({
          username: form.username,
          password: form.password
        }))
      } else {
        localStorage.removeItem('remember-login')
        localStorage.removeItem('remembered-login')
      }
      ElMessage.success('登录成功')
      router.push('/')
    } else {
      resetTurnstile()
      ElMessage.error(result.message || '登录失败')
    }
  } catch (error) {
    resetTurnstile()
    ElMessage.error(error?.message || error?.response?.data?.message || '登录失败，请重试')
  } finally {
    loading.value = false
  }
}
</script>

<style scoped>
.login-container {
  width:100%;
  min-width:0;
  display: flex;
  align-items: stretch;
  min-height: 100vh;
  height:100dvh;
  overflow:hidden;
  background:#f3f6fb;
}
.login-decoration { position:relative; flex:0 1 53.2%; min-width:0; overflow:hidden; padding:35px 7%; color:#fff; background:#10213f; }
.decoration-grid { position:absolute; inset:0; opacity:.16; background-image:linear-gradient(rgba(255,255,255,.14) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.14) 1px,transparent 1px); background-size:44px 44px; mask-image:linear-gradient(135deg,black,transparent 72%); }
.login-brand,.hero-copy { position:relative; z-index:1; }
.login-brand { display:flex; align-items:center; gap:11px; font-size:18px; }
.brand-mark { display:grid; place-items:center; width:35px; height:35px; border-radius:10px; background:#2878ff; font-weight:800; }
.hero-copy { margin-top:27vh; max-width:430px; }
.eyebrow,.welcome { color:#69a5ff; font-size:10px; font-weight:700; letter-spacing:2px; }
.hero-copy h2 { margin:18px 0; font-size:43px; line-height:1.18; letter-spacing:-1px; }
.hero-copy h2 em { color:#69a5ff; font-style:normal; }
.hero-desc { max-width:360px; color:#9caecc; font-size:14px; line-height:1.9; }
.decoration-orb { position:absolute; border:1px solid rgba(105,165,255,.25); border-radius:50%; }
.orb-one { width:420px; height:420px; right:-160px; bottom:-90px; box-shadow:0 0 0 35px rgba(105,165,255,.035),0 0 0 70px rgba(105,165,255,.025); }
.orb-two { width:90px; height:90px; right:22%; top:18%; background:rgba(40,120,255,.12); box-shadow:0 0 45px rgba(40,120,255,.4); }
.login-box {
  flex:1 1 auto; width:auto; max-width:none; min-width:380px; padding:0 40px; display:flex; flex-direction:column; justify-content:center;
  background:#fff;
}
.login-box > .login-header,
.login-box > form { width:100%; max-width:300px; margin-left:auto; margin-right:auto; }
.login-header {
  margin-bottom:30px;
}
.login-header h1 {
  font-size:30px; color:#17233c; margin:10px 0;
}
.login-header p {
  color:#9aa6b9;
  font-size: 14px;
}
.login-header .welcome { color:#2878ff; font-size:10px; font-weight:700; letter-spacing:2px; }
.login-box :deep(.el-form-item) { margin-bottom:21px; }
.turnstile-container { width:100%; min-height:65px; margin:-4px 0 14px; overflow:hidden; }
.login-box :deep(.remember-item) { margin-top:-8px; margin-bottom:12px; }
.login-box :deep(.remember-item .el-form-item__content) { line-height:20px; }
.login-box :deep(.el-button) { height:46px; border-radius:9px; margin-top:8px; font-weight:600; }
@media (max-width:760px) {
  .login-decoration { display:none; }
  .login-box { flex:1 1 auto; width:100%; max-width:none; min-width:0; padding:0 28px; }
}
</style>
