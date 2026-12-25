<template>
  <div class="device-chat-records">
    <el-card class="page-card">
      <div class="page-toolbar">
        <div>
          <h3>{{ isPairs ? '搭档记录-真机' : '聊天记录-真机' }}</h3>
          <p>{{ isPairs ? '查看真机账号的互聊搭档及消息统计' : '查看云手机确认发送成功的真机互聊消息' }}</p>
        </div>
        <el-button @click="fetchRecords"><el-icon><Refresh /></el-icon>刷新</el-button>
      </div>
    </el-card>

    <el-card class="filter-card" shadow="never">
      <el-form inline @submit.prevent>
        <el-form-item label="账号">
          <el-input v-model="account" clearable placeholder="账号A或账号B" @keyup.enter="search" />
        </el-form-item>
        <el-button type="primary" :icon="Search" @click="search">查询</el-button>
        <el-button :icon="RefreshRight" @click="reset">重置</el-button>
      </el-form>
    </el-card>

    <el-card shadow="never">
      <template #header>
        <div class="table-title"><span>{{ isPairs ? '真机搭档记录' : '真机聊天记录' }}</span><span>共 {{ total }} 条</span></div>
      </template>
      <el-table :data="rows" border stripe v-loading="loading" empty-text="暂无记录" @sort-change="handleSortChange">
        <template v-if="isPairs">
          <el-table-column prop="accountA" label="账号A" min-width="140" sortable="custom" />
          <el-table-column prop="accountB" label="账号B" min-width="140" sortable="custom" />
          <el-table-column prop="firstSender" label="首次发起聊天的账号" min-width="170" sortable="custom" />
          <el-table-column prop="aToBMessageCount" label="A→B消息数" min-width="110" align="center" sortable="custom" />
          <el-table-column prop="bToAMessageCount" label="B→A消息数" min-width="110" align="center" sortable="custom" />
          <el-table-column prop="firstChatAt" label="首次聊天时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatDate(row.firstChatAt) }}</template></el-table-column>
          <el-table-column prop="pairSuccessAt" label="建立搭档时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatDate(row.pairSuccessAt) }}</template></el-table-column>
          <el-table-column prop="aLastSendAt" label="A最后发送时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatDate(row.aLastSendAt) }}</template></el-table-column>
          <el-table-column prop="bLastSendAt" label="B最后发送时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatDate(row.bLastSendAt) }}</template></el-table-column>
          <el-table-column prop="lastChatAt" label="最后聊天时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatDate(row.lastChatAt) }}</template></el-table-column>
          <el-table-column prop="createdAt" label="创建时间" min-width="170" sortable="custom"><template #default="{ row }">{{ formatDate(row.createdAt) }}</template></el-table-column>
        </template>
        <template v-else>
          <el-table-column prop="senderAccount" label="发送方账号" min-width="170" sortable="custom" />
          <el-table-column prop="receiverAccount" label="接收方账号" min-width="170" sortable="custom" />
          <el-table-column prop="content" label="消息内容" min-width="280" show-overflow-tooltip sortable="custom" />
          <el-table-column prop="sentSuccessAt" label="发送成功时间" min-width="180" sortable="custom"><template #default="{ row }">{{ formatDate(row.sentSuccessAt) }}</template></el-table-column>
        </template>
      </el-table>
      <div class="pager">
        <el-pagination v-model:current-page="page" v-model:page-size="pageSize" :page-sizes="[20, 50, 100]" :total="total" layout="total, sizes, prev, pager, next, jumper" @size-change="fetchRecords" @current-change="fetchRecords" />
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import dayjs from 'dayjs'
import { RefreshRight, Search } from '@element-plus/icons-vue'
import api from '@/api'
import { useListSort } from '@/composables/useListSort'

const route = useRoute()
const isPairs = computed(() => route.meta.recordType === 'pairs')
const account = ref('')
const rows = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(20)
const loading = ref(false)

const formatDate = value => {
  if (!value || String(value).startsWith('0001-01-01')) return '-'
  const date = dayjs(value)
  return date.isValid() ? date.format('YYYY-MM-DD HH:mm:ss') : '-'
}
const fetchRecords = async () => {
  loading.value = true
  try {
    const path = isPairs.value ? '/device-chat/pairs' : '/device-chat/messages'
    const res = await api.get(path, { params: { account: account.value, page: page.value, page_size: pageSize.value, ...sortParams() } })
    rows.value = res.data?.data || []
    total.value = Number(res.data?.total || 0)
  } finally {
    loading.value = false
  }
}
const { handleSortChange, sortParams } = useListSort(fetchRecords)
const search = () => { page.value = 1; fetchRecords() }
const reset = () => { account.value = ''; search() }
watch(isPairs, () => { page.value = 1; rows.value = []; fetchRecords() }, { immediate: true })
</script>

<style scoped>
.device-chat-records { min-height: 100%; }
.page-card { margin-bottom: 16px; }
.page-toolbar { display: flex; align-items: center; justify-content: space-between; }
.page-toolbar h3 { margin: 0 0 6px; font-size: 18px; }
.page-toolbar p { margin: 0; color: var(--muted, #9aa2af); font-size: 13px; }
.filter-card { margin-bottom: 16px; }
.table-title { display: flex; justify-content: space-between; align-items: center; }
.table-title span:last-child { color: var(--el-text-color-secondary); font-size: 13px; }
.pager { display: flex; justify-content: flex-end; margin-top: 16px; }
</style>
