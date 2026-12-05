<script setup>
import { computed } from 'vue'
import { Document } from '@element-plus/icons-vue'

const props = defineProps({ icon: Object, color: { type: String, default: '#64748b' } })
const icon = computed(() => props.icon || Document)
</script>

<template>
  <span class="menu-flat-icon" :style="{ backgroundColor: color }" aria-hidden="true">
    <el-icon><component :is="icon" /></el-icon>
  </span>
</template>

<style scoped>
.menu-flat-icon { display:inline-grid; place-items:center; width:25px; height:25px; flex-shrink:0; margin-right:9px; border-radius:7px; color:#fff; font-size:15px; vertical-align:middle; }
.menu-flat-icon .el-icon { width:1em; margin:0; font-size:inherit; }
</style>
