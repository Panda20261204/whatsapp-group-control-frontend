<script setup>
import { computed } from 'vue'
import { Document } from '@element-plus/icons-vue'

const props = defineProps({ icon: Object, color: { type: String, default: '#64748b' } })
const icon = computed(() => props.icon || Document)
</script>

<template>
  <el-icon class="menu-flat-icon" :style="{ backgroundColor: color }" aria-hidden="true">
    <component :is="icon" />
  </el-icon>
</template>

<style scoped>
.menu-flat-icon { display:inline-flex; align-items:center; justify-content:center; width:25px; height:25px; flex:0 0 25px; margin-right:9px; border-radius:7px; color:#fff; font-size:15px; vertical-align:middle; }
.menu-flat-icon svg { display:block; }
</style>
