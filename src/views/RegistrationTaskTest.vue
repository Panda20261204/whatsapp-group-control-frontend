<template>
  <div class="flow-page">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div><h3>注册流程测试</h3><p>按注册协议模拟云手机与本平台之间的完整交互流程</p></div>
        <div class="toolbar-actions"><el-button @click="$router.push('/registration-tasks')">返回注册任务</el-button><el-button @click="resetFlow">重置流程</el-button></div>
      </div>
    </el-card>

    <el-card class="page-card">
      <el-form :model="form" label-width="100px" inline>
        <el-form-item label="注册平台"><el-select v-model="form.platform" style="width:180px"><el-option label="RentWS" value="rentws" /><el-option label="其他平台" value="other" /></el-select></el-form-item>
        <el-form-item label="容器编号"><el-input v-model="form.containerNumber" placeholder="例如 1001" style="width:180px" /></el-form-item>
        <el-form-item label="设备序列号"><el-input v-model="form.serialNumber" placeholder="例如 ABC123456" style="width:220px" /></el-form-item>
        <el-form-item label="注册号码"><el-input v-model="form.phoneNumber" placeholder="例如 5511999999999" style="width:220px" /></el-form-item>
      </el-form>
      <el-alert title="本页面只模拟流程和协议状态，不会创建真实注册任务，也不会向云手机发送命令。" type="info" :closable="false" show-icon />
    </el-card>

    <el-card class="page-card flow-card">
      <el-steps :active="activeStep" finish-status="success" align-center><el-step v-for="item in steps" :key="item.key" :title="item.title" :description="item.description" /></el-steps>
      <div class="flow-content">
        <div class="flow-icon"><el-icon><Monitor /></el-icon></div>
        <h3>{{ currentStep.title }}</h3>
        <p>{{ currentStep.detail }}</p>
        <div class="protocol-box"><span>当前状态</span><el-tag :type="activeStep === steps.length - 1 ? 'success' : 'primary'">{{ currentStep.status }}</el-tag><code>{{ currentStep.subject }}</code></div>
        <el-button type="primary" :disabled="activeStep >= steps.length - 1" @click="nextStep">{{ activeStep >= steps.length - 1 ? '流程已完成' : '模拟下一步' }}</el-button>
      </div>
      <el-divider />
      <div class="event-log"><div class="event-log-title">流程事件</div><el-timeline><el-timeline-item v-for="(item, index) in logs" :key="index" :type="index === logs.length - 1 ? 'primary' : 'success'" :timestamp="item.time">{{ item.text }}<code v-if="item.subject">{{ item.subject }}</code></el-timeline-item></el-timeline><el-empty v-if="!logs.length" description="点击模拟下一步开始测试" :image-size="60" /></div>
    </el-card>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { Monitor } from '@element-plus/icons-vue'

const form = reactive({ platform: 'rentws', containerNumber: '1001', serialNumber: 'ABC123456', phoneNumber: '5511999999999' })
const activeStep = ref(0)
const logs = ref([])
const steps = [
  { key: 'prepare', title: '准备号码', description: '平台提供号码', status: '已准备', detail: '本平台准备可注册号码，并将号码分配给现有容器中的云手机。', subject: 'registration.task.prepare' },
  { key: 'register', title: '下发注册', description: '云手机开始注册', status: '待下发', detail: '本平台向指定容器下发 device.register.start，携带注册号码。', subject: 'cloudphone.v1.provider.cmd.container.device.register.start' },
  { key: 'otp-request', title: '请求 OTP', description: '云手机请求验证码', status: '待请求', detail: '云手机注册过程中向本平台请求 OTP，超过 2 分钟未获取则失败。', subject: 'cloudphone.v1.provider.req.container.otp.get' },
  { key: 'otp-push', title: '推送 OTP', description: '平台下发验证码', status: '待推送', detail: '本平台从注册平台获取 OTP，并向云手机下发 device.otp.push。', subject: 'cloudphone.v1.provider.cmd.container.device.otp.push' },
  { key: 'result', title: '注册结果', description: '云手机回传结果', status: '待回传', detail: '云手机回传 task.completed 或 task.failed，本平台更新注册明细。', subject: 'cloudphone.v1.provider.event.container.task.completed' }
]
const currentStep = computed(() => steps[activeStep.value])
const nextStep = () => { if (activeStep.value >= steps.length - 1) return; const next = steps[activeStep.value + 1]; logs.value.push({ time: new Date().toLocaleTimeString(), text: `${next.title}：${next.detail}`, subject: next.subject }); activeStep.value += 1 }
const resetFlow = () => { activeStep.value = 0; logs.value = [] }
</script>

<style scoped>
.flow-page{min-height:100%}.page-card{margin-bottom:16px}.page-toolbar{display:flex;align-items:center;justify-content:space-between;gap:20px}.page-toolbar h3{margin:0 0 6px;font-size:18px}.page-toolbar p{margin:0;color:var(--muted,#9aa2af);font-size:13px}.toolbar-actions{display:flex;gap:10px}.flow-card{min-height:520px}.flow-content{text-align:center;padding:42px 20px 28px}.flow-icon{display:flex;align-items:center;justify-content:center;width:52px;height:52px;margin:0 auto 14px;border-radius:16px;background:#eaf2ff;color:#3478f6;font-size:26px}.flow-content h3{margin:0 0 8px}.flow-content p{margin:0 auto 20px;max-width:680px;color:var(--muted,#8b95a5)}.protocol-box{display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;margin:0 auto 24px;color:var(--muted,#8b95a5);font-size:13px}.protocol-box code,.event-log code{display:block;margin-top:6px;padding:6px 9px;border-radius:6px;background:var(--el-fill-color-light,#f5f7fa);color:var(--el-text-color-regular,#606266);font-size:12px}.event-log{max-width:860px;margin:auto}.event-log-title{margin-bottom:16px;font-weight:600}.event-log .el-timeline{padding-left:8px}.event-log code{white-space:normal;word-break:break-all}.el-alert{margin-top:4px}@media(max-width:800px){.page-toolbar{align-items:flex-start;flex-direction:column}.toolbar-actions{width:100%}.flow-card :deep(.el-step__description){display:none}}
</style>
