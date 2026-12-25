<template>
  <div class="chat-templates">
    <el-card class="page-card">
      <div class="page-heading">
        <div>
          <h3>互聊模板</h3>
          <p>按语言查看真机互聊和真机养号随机使用的发送-回复文案。</p>
        </div>
        <el-button @click="fetchTemplates" :loading="loading">刷新</el-button>
      </div>
    </el-card>
    <el-card>
      <div class="template-toolbar">
        <el-radio-group v-model="language" @change="fetchTemplates">
          <el-radio-button value="zh">中文</el-radio-button>
          <el-radio-button value="en">English</el-radio-button>
          <el-radio-button value="pt">Português</el-radio-button>
        </el-radio-group>
        <span class="template-total">共 {{ templates.length }} 对</span>
      </div>
      <el-table :data="templates" v-loading="loading" border height="calc(100vh - 250px)">
        <el-table-column prop="index" label="序号" min-width="90" align="center" />
        <el-table-column prop="send" label="发送文案" min-width="420" show-overflow-tooltip />
        <el-table-column prop="reply" label="回复文案" min-width="420" show-overflow-tooltip />
      </el-table>
    </el-card>
  </div>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import api from '@/api'

const language = ref('zh')
const templates = ref([])
const loading = ref(false)

const fetchTemplates = async () => {
  loading.value = true
  try {
    const res = await api.get('/message-pools', { params: { language: language.value, limit: 1000 } })
    templates.value = res.data?.data || []
  } catch (e) {
    templates.value = []
    ElMessage.error(e.message || '获取互聊模板失败')
  } finally {
    loading.value = false
  }
}

onMounted(fetchTemplates)
</script>

<style scoped>
.chat-templates { min-height: 100%; }
.page-card { margin-bottom: 16px; }
.page-heading { display: flex; align-items: center; justify-content: space-between; gap: 16px; }
.page-heading h3 { margin: 0 0 6px; font-size: 18px; }
.page-heading p { margin: 0; color: var(--muted, #9aa2af); font-size: 13px; }
.template-toolbar { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.template-total { color: var(--muted, #909399); font-size: 13px; }
@media (max-width: 700px) {
  .page-heading, .template-toolbar { align-items: flex-start; flex-direction: column; }
}
</style>
