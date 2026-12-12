<script setup>
import { watch } from 'vue'
import { useSettingsStore } from '@/stores/settings'

defineProps({ modelValue: Boolean })
const emit = defineEmits(['update:modelValue'])
const settings = useSettingsStore()
const colors = [
  { value: '#5b7cfa', name: '海湾蓝' }, { value: '#1d3155', name: '深海' },
  { value: '#7135d2', name: '紫罗兰' }, { value: '#e72f91', name: '玫红' },
  { value: '#f5222d', name: '赤红' }, { value: '#fa541c', name: '日暮' },
  { value: '#18b9b9', name: '明青' }, { value: '#35c517', name: '极光绿' },
]

watch(() => settings.$state, () => settings.apply(), { deep: true, immediate: true })
</script>

<template>
  <el-drawer :model-value="modelValue" size="430px" class="settings-drawer" @close="emit('update:modelValue', false)">
    <template #header>
      <div class="settings-title"><span><el-icon><MagicStick /></el-icon></span><div><h2>系统配置</h2><p>打造适合你的工作空间</p></div></div>
    </template>
    <div class="settings-body">
      <section class="settings-card">
        <div class="setting-heading"><span><el-icon><Sunny /></el-icon></span><div><h3>整体风格</h3><p>跟随你的视觉习惯</p></div></div>
        <div class="theme-options">
          <button v-for="item in [{label:'浅色',value:'light',icon:'Sunny'},{label:'深色',value:'dark',icon:'Moon'},{label:'跟随系统',value:'auto',icon:'Monitor'}]" :key="item.value" :class="{active:settings.theme===item.value}" @click="settings.theme=item.value"><el-icon><component :is="item.icon" /></el-icon><b>{{ item.label }}</b><small v-if="settings.theme===item.value"><el-icon><Check /></el-icon></small></button>
        </div>
      </section>
      <section class="settings-card">
        <div class="setting-heading"><span><el-icon><Brush /></el-icon></span><div><h3>主题颜色</h3><p>{{ colors.find(item => item.value === settings.primary)?.name }}</p></div></div>
        <div class="color-list"><button v-for="color in colors" :key="color.value" :title="color.name" :class="{active:settings.primary===color.value}" :style="{background:color.value}" @click="settings.primary=color.value"><el-icon v-if="settings.primary===color.value"><Check /></el-icon></button><el-color-picker v-model="settings.primary" :show-alpha="false" color-format="hex" title="自定义主题色" /></div>
      </section>
      <section class="settings-card compact">
        <div class="setting-heading"><span><el-icon><View /></el-icon></span><div><h3>界面显示</h3><p>控制页面辅助元素</p></div></div>
        <div class="switch-grid">
          <label><span><b>灰色模式</b><small>全站去色显示</small></span><el-switch v-model="settings.gray" /></label>
          <label><span><b>色弱模式</b><small>降低颜色饱和度</small></span><el-switch v-model="settings.colorWeak" /></label>
          <label><span><b>品牌标识</b><small>显示侧栏品牌</small></span><el-switch v-model="settings.showLogo" /></label>
        </div>
      </section>
      <section class="settings-card compact">
        <div class="setting-heading"><span><el-icon><Menu /></el-icon></span><div><h3>菜单布局</h3><p>选择菜单显示位置</p></div></div>
        <div class="layout-options">
          <button v-for="item in [{label:'左侧菜单',value:'left',icon:'DArrowLeft'},{label:'顶部菜单',value:'top',icon:'DArrowUp'},{label:'右侧菜单',value:'right',icon:'DArrowRight'}]" :key="item.value" :class="{active:settings.menuPosition===item.value}" @click="settings.menuPosition=item.value"><el-icon><component :is="item.icon" /></el-icon><b>{{ item.label }}</b><small v-if="settings.menuPosition===item.value"><el-icon><Check /></el-icon></small></button>
        </div>
      </section>
    </div>
    <template #footer><div class="settings-footer"><span><el-icon><InfoFilled /></el-icon>设置会自动保存</span><el-button @click="settings.reset"><el-icon><RefreshLeft /></el-icon>恢复默认</el-button></div></template>
  </el-drawer>
</template>

<style scoped>
.settings-title { display:flex; align-items:center; gap:12px; }
.settings-title > span, .setting-heading > span { display:grid; place-items:center; width:38px; height:38px; border-radius:11px; background:#eef1ff; color:var(--primary); font-size:19px; }
.settings-title h2 { margin:0; font-size:20px; }.settings-title p, .setting-heading p { margin:4px 0 0; color:#969ca8; font-size:12px; }
.settings-body { display:flex; flex-direction:column; gap:16px; }.settings-card { padding:18px; border:1px solid #e8eaf0; border-radius:16px; }.setting-heading { display:flex; gap:11px; align-items:center; margin-bottom:17px; }.setting-heading h3 { margin:0; font-size:15px; }.theme-options { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }.theme-options button { position:relative; display:flex; flex-direction:column; align-items:center; gap:7px; padding:13px 6px; border:1px solid #e5e7ed; border-radius:10px; background:#fff; color:#687083; cursor:pointer; }.theme-options button.active { color:var(--primary); border-color:var(--primary); background:#f4f6ff; }.theme-options small { position:absolute; right:7px; top:6px; }.color-list { display:flex; flex-wrap:wrap; gap:13px; }.color-list button { width:30px; height:30px; border:0; border-radius:8px; color:#fff; display:grid; place-items:center; cursor:pointer; }.color-list button.active { box-shadow:0 0 0 3px #fff,0 0 0 5px currentColor; }.switch-grid { display:grid; grid-template-columns:1fr 1fr; gap:8px 18px; }.switch-grid label { display:flex; align-items:center; justify-content:space-between; padding:10px 0; }.switch-grid b, .switch-grid small { display:block; }.switch-grid b { font-size:13px; }.switch-grid small { margin-top:3px; color:#969ca8; font-size:11px; }.settings-footer { display:flex; align-items:center; justify-content:space-between; color:#969ca8; font-size:12px; }.settings-footer span { display:flex; align-items:center; gap:5px; }
.layout-options { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }.layout-options button { position:relative; display:flex; flex-direction:column; align-items:center; gap:7px; padding:12px 5px; border:1px solid #e5e7ed; border-radius:10px; background:#fff; color:#687083; cursor:pointer; }.layout-options button.active { color:var(--primary); border-color:var(--primary); background:#f4f6ff; }.layout-options small { position:absolute; right:7px; top:6px; }
:global(.dark) .settings-title h2, :global(.dark) .setting-heading h3 { color:#e5e7eb; }
:global(.dark) .settings-title p, :global(.dark) .setting-heading p, :global(.dark) .switch-grid small { color:#9aa3b2; }
:global(.dark) .settings-title > span, :global(.dark) .setting-heading > span { background:#2b3454; }
:global(.dark) .settings-card { border-color:#353a45; background:#202329; color:#e5e7eb; }
:global(.dark) .theme-options button { background:#252a32; border-color:#3a414d; color:#c7ccd6; }
:global(.dark) .theme-options button.active { background:#303b63; color:#b7c5ff; border-color:var(--primary); }
:global(.dark) .color-list button.active { box-shadow:0 0 0 3px #202329,0 0 0 5px currentColor; }
:global(.dark) .layout-options button { background:#252a32; border-color:#3a414d; color:#c7ccd6; }
:global(.dark) .layout-options button.active { background:#303b63; color:#b7c5ff; border-color:var(--primary); }
</style>
