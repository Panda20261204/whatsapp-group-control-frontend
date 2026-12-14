<template>
  <div>
    <p class="quota-help">单账号搭档上限统计任务名单里的不同搭档，历史配对也计入，同一搭档只计一次。额度天数从该账号首次匹配起算。单配对重复次数按这对账号首次配对起每满 24 小时换段。第 31 天起沿用第 30 天额度，0 表示不限。</p>
    <el-table :data="modelValue" row-key="day" border height="320">
      <el-table-column prop="day" label="天数" width="85">
        <template #default="{ row }">第 {{ row.day }} 天</template>
      </el-table-column>
      <el-table-column label="单账号搭档上限" min-width="170">
        <template #default="{ row, $index }">
          <el-input-number :model-value="row.maxPairsPerAccount" :min="0" :max="9999" :precision="0"
            :value-on-clear="0" :aria-label="`第 ${row.day} 天单账号搭档上限`"
            @update:model-value="updateQuota($index, 'maxPairsPerAccount', $event)" />
        </template>
      </el-table-column>
      <el-table-column label="单配对每日重复上限" min-width="180">
        <template #default="{ row, $index }">
          <el-input-number :model-value="row.maxRepeatPairs" :min="0" :max="9999" :precision="0"
            :value-on-clear="0" :aria-label="`第 ${row.day} 天单配对每日重复上限`"
            @update:model-value="updateQuota($index, 'maxRepeatPairs', $event)" />
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup>
const props = defineProps({ modelValue: { type: Array, required: true } })
const emit = defineEmits(['update:modelValue'])

const updateQuota = (index, field, value) => {
  const schedule = [...props.modelValue]
  schedule[index] = { ...schedule[index], [field]: value ?? 0 }
  emit('update:modelValue', schedule)
}
</script>

<style scoped>
.quota-help {
  color: var(--el-text-color-secondary);
  margin: 0 0 10px;
}
</style>
