<template>
  <div class="screen-page">
    <CloudPhoneScreenWindow v-if="device" :model-value="true" :device="device" @update:model-value="closeWindow" />
    <div v-else class="screen-missing">缺少设备信息</div>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CloudPhoneScreenWindow from '@/components/CloudPhoneScreenWindow.vue'

const route = useRoute()
const router = useRouter()
const device = computed(() => {
  const id = String(route.params.id || '')
  if (!id) return null
  return { id, serialNumber: String(route.query.serial || '') }
})

watch(device, value => {
  document.title = value?.serialNumber ? `手机画面 · ${value.serialNumber}` : '手机画面'
}, { immediate: true })

function closeWindow() {
  window.close()
  window.setTimeout(() => {
    if (!window.closed) router.replace('/devices')
  }, 120)
}
</script>

<style scoped>
.screen-page { min-height: 100vh; background: #111827; }
.screen-missing { padding: 48px 16px; color: #9ca3af; text-align: center; }
</style>
