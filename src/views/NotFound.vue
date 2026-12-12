<template>
  <main class="not-found-page">
    <div class="not-found-card">
      <div class="not-found-code">404</div>
      <h1>页面不存在</h1>
      <p>你访问的页面可能已被移除、改名，或暂时不可用。</p>
      <el-button type="primary" @click="router.push('/dashboard')">返回仪表盘</el-button>
    </div>
  </main>
</template>

<script setup>
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<style scoped>
.not-found-page { min-height:100vh; display:grid; place-items:center; padding:32px; background:var(--page, #f5f6f8); }
.not-found-card { width:min(520px, 100%); padding:56px 40px; text-align:center; background:var(--surface, #fff); border:1px solid var(--line, #e6eaf0); border-radius:20px; box-shadow:0 18px 50px rgba(48,68,110,.12); }
.not-found-code { color:var(--primary, #4f6ff2); font-size:88px; line-height:1; font-weight:800; letter-spacing:4px; }
h1 { margin:20px 0 10px; color:var(--ink, #202535); font-size:24px; }
p { margin:0 auto 28px; color:#8993a5; font-size:14px; line-height:1.8; }
:global(.dark) .not-found-page { background:#16181d; }
:global(.dark) .not-found-card { background:#202329; border-color:#353a45; box-shadow:0 18px 50px rgba(0,0,0,.24); }
:global(.dark) h1 { color:#eef2f8; }
</style>
