<template>
  <div>
    <p class="quota-help">单账号搭档上限统计任务名单里的不同搭档，同一搭档只计一次。额度天数从该账号首次匹配起算，第 31 天起沿用第 30 天额度。0 表示不限。</p>
    <div class="quota-grid" role="group" aria-label="单账号搭档上限">
      <label v-for="(row, index) in modelValue" :key="row.day" class="quota-day">
        <span>第 {{ row.day }} 天</span>
        <el-input-number :model-value="row.maxPairsPerAccount" :min="0" :max="9999" :precision="0"
          :controls="false" :value-on-clear="0" :aria-label="`第 ${row.day} 天单账号搭档上限`"
          @update:model-value="updateQuota(index, $event)" />
      </label>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({ modelValue: { type: Array, required: true } })
const emit = defineEmits(['update:modelValue'])

const updateQuota = (index, value) => {
  const schedule = [...props.modelValue]
  schedule[index] = { ...schedule[index], maxPairsPerAccount: value ?? 0 }
  emit('update:modelValue', schedule)
}
</script>

<style scoped>
.quota-help {
  color: var(--el-text-color-secondary);
  margin: 0 0 10px;
}

.quota-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 100px), 1fr));
  gap: 8px;
}

.quota-day {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 8px;
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  color: var(--el-text-color-regular);
  font-size: 13px;
  line-height: 20px;
  text-align: center;
}

.quota-day .el-input-number {
  width: 100%;
}
</style>
