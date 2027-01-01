<template>
  <div>
    <p class="quota-help">按周配置每日上限：同一对账号从首次配对起，第 1 周（0～7 天）使用第 1 周配置，之后每 7 天进入下一周，第 5 周起沿用第 4 周配置。计数从首次配对起每 24 小时按天重置，每天不超过当周上限。仅统计进入第二轮及以后的会话（无论成功或失败），第一轮即失败的会话计入失败次数。0 表示不限。</p>
    <div class="quota-grid" role="group" aria-label="单配对每周单日上限">
      <label v-for="(limit, index) in modelValue" :key="index" class="quota-day">
        <span>第 {{ index + 1 }} 周 · 每日上限</span>
        <el-input-number :model-value="limit" :min="0" :max="9999" :precision="0"
          :controls="false" :value-on-clear="0" :aria-label="`第 ${index + 1} 周每日单配对重复上限`"
          @update:model-value="updateLimit(index, $event)" />
      </label>
    </div>
  </div>
</template>

<script setup>
const props = defineProps({ modelValue: { type: Array, required: true } })
const emit = defineEmits(['update:modelValue'])

const updateLimit = (index, value) => {
  const limits = [...props.modelValue]
  limits[index] = value ?? 0
  emit('update:modelValue', limits)
}
</script>

<style scoped>
.quota-help {
  color: var(--el-text-color-secondary);
  margin: 0 0 10px;
  line-height: 20px;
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
