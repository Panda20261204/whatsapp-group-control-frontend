<template>
  <el-config-provider :locale="zhCn">
    <router-view />
  </el-config-provider>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { ElConfigProvider } from 'element-plus'
import { ElMessageBox } from 'element-plus'
import zhCn from 'element-plus/es/locale/lang/zh-cn'

const BUILD_ID = import.meta.env.VITE_BUILD_ID || 'local'
const promptedBuild = ref('')
const updatePromptOpen = ref(false)
let updateTimer

const checkForUpdate = async () => {
  if (updatePromptOpen.value) return
  try {
    const response = await fetch(`/build-info.json?check=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' }
    })
    if (!response.ok) return
    const data = await response.json()
    const buildId = String(data?.buildId || '').trim()
    if (!buildId || buildId === BUILD_ID || promptedBuild.value === buildId) return

    promptedBuild.value = buildId
    updatePromptOpen.value = true
    ElMessageBox.confirm(
      '系统检测到新的更新内容，刷新后加载最新资源。',
      '发现系统更新',
      {
        confirmButtonText: '立即刷新',
        cancelButtonText: '稍后再说',
        type: 'info'
      }
    ).then(() => window.location.reload()).catch(() => {
      updatePromptOpen.value = false
    })
  } catch {
    // 更新检查失败不影响当前页面使用，下一次轮询继续检查。
  }
}

onMounted(() => {
  checkForUpdate()
  // 发布后尽快提示新版本，同时保留进入页面立即检查。
  updateTimer = window.setInterval(checkForUpdate, 5000)
  document.addEventListener('visibilitychange', checkForUpdate)
})

onBeforeUnmount(() => {
  window.clearInterval(updateTimer)
  document.removeEventListener('visibilitychange', checkForUpdate)
})
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}
html,
body,
#app {
  height: 100%;
  font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
  color: #17233c;
  background: #f5f6f8;
}

html.gray-mode { filter: grayscale(1); }
html.color-weak-mode { filter: saturate(.78) hue-rotate(12deg); }
html.gray-mode.color-weak-mode { filter: grayscale(1) saturate(.78); }

:root {
  --brand: #5b7cfa;
  --brand-dark: #1e3155;
  --ink: #202535;
  --muted: #9298a5;
  --line: #e8eaf0;
  --surface: #ffffff;
  --page: #f5f6f8;
}

::selection { background: rgba(40, 120, 255, .18); }
.el-card { border: 1px solid var(--line) !important; border-radius: 16px !important; box-shadow: 0 5px 18px rgba(29, 43, 73, .04) !important; }
.el-button--primary { --el-button-bg-color: var(--brand); --el-button-border-color: var(--brand); --el-button-hover-bg-color: #6d89fb; --el-button-hover-border-color: #6d89fb; border-radius:9px; }
.el-button { border-radius:9px; transition:transform .2s ease, box-shadow .2s ease, background-color .2s ease; }
.el-button:not(.is-disabled):hover { transform:translateY(-1px) scale(1.04); box-shadow:0 6px 14px rgba(91,124,250,.14); animation:jelly-hover .55s ease both; }
.el-button:not(.is-disabled):active { transform:translateY(0) scale(.98); animation:jelly-press .28s ease both; }
.el-button .el-icon { transition:color .2s ease, transform .2s ease; }
.el-button:not(.is-disabled):hover .el-icon { transform:scale(1.12) rotate(-3deg); }
.el-button--primary .el-icon { color:#dbe5ff; }
.el-button--success .el-icon { color:#d9ffd9; }
.el-button--warning .el-icon { color:#fff0c2; }
.el-button--danger .el-icon { color:#ffe0e0; }
.el-button--info .el-icon { color:#e1e7f0; }
.el-button.is-link .el-icon { color:currentColor; }
.el-input__wrapper, .el-select__wrapper { box-shadow: 0 0 0 1px #dfe6f1 inset !important; border-radius: 9px; }
.el-input__wrapper.is-focus, .el-select__wrapper.is-focused { box-shadow: 0 0 0 1px var(--brand) inset, 0 0 0 3px rgba(40, 120, 255, .10) !important; }
.el-card__header { padding:18px 22px !important; color:var(--ink); font-size:15px; font-weight:650; border-bottom-color:var(--line) !important; }
.el-card__body { padding:22px !important; }
.el-table { --el-table-header-bg-color:#f7f9fc; --el-table-row-hover-bg-color:#f5f8ff; --el-table-border-color:var(--line); color:var(--ink); }
.el-table th.el-table__cell { color:#6d7d98; font-weight:600; font-size:12px; }
.el-table td.el-table__cell { font-size:13px; }
.el-table--border .el-table__inner-wrapper::after, .el-table--border::after { background-color:var(--line); }
.el-dialog { border-radius:16px !important; overflow:hidden; }
.el-dialog__header { padding:20px 24px 16px !important; margin-right:0 !important; border-bottom:1px solid var(--line); }
.el-dialog__body { padding:22px 24px !important; }
.el-dialog__footer { padding:14px 24px 20px !important; border-top:1px solid var(--line); }
.el-pagination { justify-content:flex-end; margin-top:18px; }
.el-tag { border-radius:6px; }
.el-empty { padding:36px 0; }
.el-form-item__label { font-weight:600; color:#4f5563; }
.el-dialog { padding:24px !important; }
.el-dialog__header { padding:0 0 18px !important; border-bottom:0; }
.el-dialog__body { padding:12px 0 0 !important; }
.el-dialog__footer { padding:18px 0 0 !important; border-top:0; }
.el-dialog { animation:dialog-pop .22s ease-out; }
.el-overlay { backdrop-filter:blur(2px); }
.el-loading-mask { background:rgba(255,255,255,.76) !important; backdrop-filter:blur(2px); }
.el-loading-spinner .circular { animation:loading-spin 1.1s linear infinite; }
.el-loading-spinner .el-loading-text { color:var(--brand); font-weight:600; letter-spacing:.5px; }
.settings-drawer .el-drawer__header { margin:0; padding:24px 26px; border-bottom:1px solid var(--line); }
.settings-drawer .el-drawer__body { padding:24px 26px; }
.settings-drawer .el-drawer__footer { padding:16px 26px 22px; border-top:1px solid var(--line); }
.dark body, .dark #app { background:#16181d; color:#e5e7eb; }
.dark .sidebar, .dark .header, .dark .el-card, .dark .settings-drawer .el-drawer { background:#202329; color:#e5e7eb; }
.dark .main-content { background:#16181d; }
.dark .header-title h2, .dark .logo b { color:#e5e7eb; }
.dark .menu .el-sub-menu__title, .dark .menu .el-menu-item { color:#c7ccd6; }
.dark { --line:#353a45; --surface:#202329; --page:#16181d; --ink:#e5e7eb; --muted:#9aa3b2; }
.dark .el-input__wrapper, .dark .el-select__wrapper, .dark .el-textarea__inner { background:#252a32; box-shadow:0 0 0 1px #3a414d inset !important; color:#e5e7eb; }
.dark .el-input__inner, .dark .el-textarea__inner, .dark .el-select__placeholder, .dark .el-select__selected-item { color:#e5e7eb; }
.dark .el-card, .dark .el-dialog, .dark .el-message-box, .dark .el-popover, .dark .el-dropdown-menu { background:#202329; color:#e5e7eb; border-color:#353a45; }
.dark .el-card__header, .dark .el-dialog__header, .dark .el-dialog__footer { color:#e5e7eb; border-color:#353a45 !important; }
.dark .el-table, .dark .el-table__expanded-cell, .dark .el-table tr, .dark .el-table th.el-table__cell { background:#202329; color:#e5e7eb; }
.dark .el-table th.el-table__cell { background:#292e37; color:#aeb7c6; }
.dark .el-table td.el-table__cell, .dark .el-table th.el-table__cell.is-leaf { border-color:#353a45; }
.dark .el-table--enable-row-hover .el-table__body tr:hover > td.el-table__cell { background:#2a303a; }
.dark .el-form-item__label, .dark .breadcrumb strong, .dark .username { color:#e5e7eb; }
.dark .header-right > .el-button { background:#252a32; border-color:#3a414d; color:#d5dbe5; }
.dark .el-dropdown-menu__item { color:#d5dbe5; }
.dark .el-dropdown-menu__item:hover { background:#2a303a; color:#fff; }
.dark .el-overlay { background-color:rgba(0,0,0,.68); }
.dark .el-loading-mask { background:rgba(22,24,29,.8) !important; }
.dark .el-loading-spinner .el-loading-text { color:#a9bbff; }
.dark .settings-drawer.el-drawer { background:#202329 !important; color:#e5e7eb; }
.dark .settings-drawer .el-drawer__header, .dark .settings-drawer .el-drawer__body, .dark .settings-drawer .el-drawer__footer { background:#202329; color:#e5e7eb; border-color:#353a45; }
.dark .settings-drawer .settings-card { background:#202329 !important; border-color:#353a45 !important; color:#e5e7eb; }
.dark .settings-drawer .theme-options button { background:#252a32 !important; border-color:#3a414d !important; color:#c7ccd6; }
.dark .settings-drawer .theme-options button.active { background:#303b63 !important; color:#b7c5ff; }
.dark .page-heading h2, .dark .page-heading span, .dark .table-card { color:#e5e7eb; }
.dark .layout-container { background:#16181d !important; }
.dark .layout-container > .el-container { background:#16181d !important; }
.dark .layout-container .sidebar { background:#202329 !important; border-right-color:#353a45 !important; }
.dark .layout-container .header { background:#16181d !important; border-bottom-color:#353a45 !important; }
@keyframes dialog-pop { from { opacity:0; transform:translateY(10px) scale(.98); } to { opacity:1; transform:translateY(0) scale(1); } }
@keyframes loading-spin { to { transform:rotate(360deg); } }
@keyframes jelly-hover { 0% { transform:translateY(-1px) scale(1); } 35% { transform:translateY(-1px) scale(1.06,.97); } 65% { transform:translateY(-1px) scale(1.015,1.02); } 100% { transform:translateY(-1px) scale(1.04); } }
@keyframes jelly-press { 0% { transform:scale(1); } 45% { transform:scale(.94,1.06); } 100% { transform:scale(.98); } }
.menu :is(.el-menu-item, .el-sub-menu__title) { transform-origin:center left; }
.menu :is(.el-menu-item:hover, .el-sub-menu__title:hover) { animation:menu-jelly .48s ease both; }
.menu .el-menu-item.is-active { animation:menu-active .7s ease both; }
@keyframes menu-jelly { 0%,100% { transform:translateX(3px) scale(1); } 40% { transform:translateX(3px) scale(1.018,.97); } 70% { transform:translateX(3px) scale(.992,1.015); } }
@keyframes menu-active { 0% { transform:scale(.98); } 55% { transform:scale(1.012,.985); } 100% { transform:scale(1); } }
.dark .layout-container .main-content { background:#16181d !important; color:#e5e7eb; }
.dark .layout-container .logo b { color:#7ea4ff !important; }
.dark .layout-container .header-title h2, .dark .layout-container .breadcrumb strong { color:#e5e7eb !important; }
.dark .layout-container .menu :is(.el-sub-menu__title, .el-menu-item) { color:#c7ccd6 !important; }
.dark .layout-container .menu :is(.el-sub-menu__title:hover, .el-menu-item:hover) { background:#2a303a !important; color:#fff !important; }
.dark .layout-container .menu { background:transparent !important; }
.dark .layout-container .menu .el-sub-menu__title { background:transparent !important; }
.dark .layout-container .menu .el-sub-menu__title:hover,
.dark .layout-container .menu .el-sub-menu.is-opened > .el-sub-menu__title { background:#292e37 !important; color:#f1f5ff !important; }
.dark .layout-container .menu .el-sub-menu__icon-arrow { color:#9aa3b2 !important; }
.dark .layout-container .menu .el-sub-menu .el-menu { background:transparent !important; }
.dark .layout-container .menu .el-sub-menu .el-menu-item { color:#aeb7c6 !important; }
.dark .layout-container .menu .el-sub-menu .el-menu-item:hover { background:#292e37 !important; color:#f1f5ff !important; }
.dark .layout-container .menu .el-menu-item.is-active { background:#303b63 !important; color:#b7c5ff !important; box-shadow:0 5px 14px rgba(40,70,150,.25) !important; }
.layout-container.menu-position-left.menu-collapsed .menu.el-menu--collapse .menu-flat-icon,
.layout-container.menu-position-left.menu-collapsed .menu.el-menu--collapse .el-sub-menu__title .menu-flat-icon { display:inline-grid !important; visibility:visible !important; position:relative !important; width:25px !important; height:25px !important; min-width:25px !important; flex:0 0 25px !important; margin:0 !important; padding:0 !important; overflow:visible !important; opacity:1 !important; }
.layout-container.menu-position-left.menu-collapsed .menu.el-menu--collapse .menu-flat-icon .el-icon { display:inline-flex !important; visibility:visible !important; width:1em !important; height:1em !important; }
.layout-container.menu-position-left.menu-collapsed .menu.el-menu--collapse > .el-menu-item,
.layout-container.menu-position-left.menu-collapsed .menu.el-menu--collapse > .el-sub-menu > .el-sub-menu__title { display:flex !important; align-items:center; justify-content:center; }
.layout-container.menu-position-top .menu > .el-sub-menu > .el-sub-menu__title .el-sub-menu__icon-arrow { display:inline-flex !important; visibility:visible !important; opacity:1 !important; position:absolute !important; top:50%; right:9px; width:14px; height:14px; margin-top:-7px; align-items:center; justify-content:center; color:currentColor !important; }
.layout-container.menu-position-top .menu > .el-sub-menu.is-opened > .el-sub-menu__title .el-sub-menu__icon-arrow { transform:rotateZ(180deg) !important; }
.dark .layout-container .menu .el-menu-item.is-active .menu-flat-icon,
.dark .layout-container .menu .el-sub-menu.is-opened > .el-sub-menu__title .menu-flat-icon { filter:saturate(1.15) brightness(1.08); }
.dark .layout-container .menu-wrapper { scrollbar-color:#3a414d transparent; }
.dark .layout-container .menu-wrapper::-webkit-scrollbar-thumb { background:#3a414d; }
.dark .layout-container .sidebar-foot { color:#9aa3b2; }
.dark .layout-container .sidebar-foot small { color:#737e90; }
.dark .el-menu--popup { background:#202329 !important; border:1px solid #353a45 !important; box-shadow:0 10px 28px rgba(0,0,0,.35) !important; }
.dark .el-menu--popup .el-menu-item { color:#c7ccd6 !important; }
.dark .el-menu--popup .el-menu-item:hover,
.dark .el-menu--popup .el-menu-item.is-active { background:#303b63 !important; color:#f1f5ff !important; }
.el-menu--popup { animation:menu-popup-in .22s ease-out both; transform-origin:top left; }
.el-menu--popup .el-menu-item, .el-menu--popup .el-sub-menu__title { transition:padding-left .22s ease, background-color .22s ease, color .22s ease; }
.el-menu--popup .el-menu-item:hover, .el-menu--popup .el-sub-menu__title:hover { padding-left:26px !important; }
@keyframes menu-popup-in { from { opacity:0; transform:translateX(-8px) scale(.97); } to { opacity:1; transform:translateX(0) scale(1); } }
.dark .dashboard .dashboard-toolbar h2,
.dark .dashboard .card-heading h3,
.dark .dashboard .stat-value,
.dark .dashboard .chart-total strong,
.dark .dashboard .bar-label strong,
.dark .dashboard .capacity-highlight strong,
.dark .dashboard .chat-metrics strong { color:#f1f5ff !important; }
.dark .dashboard .dashboard-toolbar p,
.dark .dashboard .card-heading p,
.dark .dashboard .stat-title,
.dark .dashboard .chart-total,
.dark .dashboard .bar-label,
.dark .dashboard .capacity-highlight span,
.dark .dashboard .chat-metrics span { color:#aeb7c6 !important; }

/* 菜单布局切换 */
.menu-position-top { flex-direction:column; }
.menu-position-top .sidebar { position:relative; inset:auto; width:100% !important; height:92px; flex:0 0 92px; padding:12px 20px 8px; border-right:0; border-bottom:1px solid var(--line); }
.menu-position-top .logo { display:flex; padding:0 8px 8px; }
.menu-position-top .menu-wrapper { overflow-x:auto; overflow-y:hidden; }
.menu-position-top .menu { display:flex; min-width:max-content; }
.menu-position-top .menu > .el-sub-menu { flex:0 0 auto; }
.menu-position-top .menu > .el-sub-menu > .el-menu { position:absolute; z-index:20; }
.menu-position-top .side-user { display:none; }
.menu-position-top > .el-container { width:100%; height:calc(100vh - 92px); }
.dark .menu-position-top .sidebar { border-bottom-color:#353a45; }
.dark .dashboard .dashboard-card,
.dark .dashboard .stat-card { background:#202329 !important; border-color:#353a45 !important; box-shadow:0 8px 24px rgba(0,0,0,.18) !important; }
.dark .dashboard .bar-track { background:#353a45 !important; }
.dark .dashboard .bar-label i { background:#303b63 !important; color:#b7c5ff !important; }
.dark .dashboard .capacity-highlight { background:linear-gradient(135deg,#26324a,#203936) !important; }
.dark .dashboard .chat-metrics div { background:#292e37 !important; }

/* 云手机管理深色主题补齐：页面局部样式不能覆盖为浅色 */
.dark .devices-page .page-card,
.dark .devices-page .page-tabs { background:#202329 !important; border-color:#353a45 !important; color:#e5e7eb !important; }
.dark .devices-page .page-toolbar h3,
.dark .devices-page .page-toolbar p,
.dark .devices-page .group-panel-title,
.dark .devices-page .match-header,
.dark .devices-page .match-stats { color:#e5e7eb !important; }
.dark .devices-page .group-panel { background:#1a1d23 !important; border-color:#353a45 !important; }
.dark .devices-page .group-panel-title,
.dark .devices-page .provider-group,
.dark .devices-page .container-item { background:#202329 !important; border-color:#353a45 !important; color:#e5e7eb !important; }
.dark .devices-page .provider-title { background:#292e37 !important; color:#d5dbe5 !important; }
.dark .devices-page .provider-title b { background:#353a45 !important; color:#d5dbe5 !important; }
.dark .devices-page .all-containers-item { background:linear-gradient(135deg,#273453,#202a43) !important; border-color:#4d68a7 !important; color:#e5e7eb !important; }
.dark .devices-page .container-item:hover { background:#2a303a !important; }
.dark .devices-page .container-item.active { background:#303b63 !important; border-color:#6f8fe8 !important; color:#f1f5ff !important; }
.dark .devices-page .container-capacity,
.dark .devices-page .container-capacity b { color:#aeb7c6 !important; }
.dark .devices-page .filters .el-input__inner,
.dark .devices-page .filters .el-select__selected-item,
.dark .devices-page .filters .el-select__placeholder { color:#e5e7eb !important; }
.dark .devices-page .el-table__fixed,
.dark .devices-page .el-table__fixed-right,
.dark .devices-page .el-table__fixed::before,
.dark .devices-page .el-table__fixed-right::before { background:#202329 !important; }
.devices-page .el-table--enable-row-hover .el-table__body tr:hover > td.el-table__cell,
.devices-page .el-table--enable-row-hover .el-table__fixed-body-wrapper tr:hover > td.el-table__cell,
.devices-page .el-table--enable-row-hover .el-table__fixed-right tr:hover > td.el-table__cell { background:#dce7f5 !important; }
.dark .devices-page .el-table--enable-row-hover .el-table__body tr:hover > td.el-table__cell,
.dark .devices-page .el-table--enable-row-hover .el-table__fixed-body-wrapper tr:hover > td.el-table__cell,
.dark .devices-page .el-table--enable-row-hover .el-table__fixed-right tr:hover > td.el-table__cell { background:#2a303a !important; }
.dark .devices-page .el-table .cell { color:#e5e7eb; }
.dark .devices-page .el-table th .cell { color:#c7ccd6; }

/* 其他页面中仍保留的内联浅色辅助样式，在深色主题下统一提升对比度 */
.dark [style*="color:#999"],
.dark [style*="color: #999"],
.dark [style*="color:#666"],
.dark [style*="color: #666"],
.dark [style*="color:#606266"],
.dark [style*="color: #606266"] { color:#aeb7c6 !important; }
.dark [style*="color:#333"],
.dark [style*="color: #333"] { color:#e5e7eb !important; }
.dark [style*="background:#f5f7fa"],
.dark [style*="background: #f5f7fa"],
.dark [style*="background:#f7f9fc"],
.dark [style*="background: #f7f9fc"] { background:#292e37 !important; border-color:#353a45 !important; }
.dark .chat [style*="background:#fff"],
.dark .chat [style*="background: #fff"],
.dark .nurture [style*="background:#fff"],
.dark .nurture [style*="background: #fff"] { background:#202329 !important; border-color:#353a45 !important; }
.dark .layout-container .tabs-bar { background:#16181d !important; border-color:#353a45 !important; }
.dark .layout-container .page-tab { color:#9aa3b2 !important; }
.dark .layout-container .page-tab.active,
.dark .layout-container .page-tab:hover { background:#202329 !important; border-color:#353a45 !important; color:#b7c5ff !important; }
.dark .settings-card,
.dark .theme-options button { background:#202329 !important; border-color:#353a45 !important; color:#e5e7eb !important; }
.dark .theme-options button.active { background:#303b63 !important; color:#b7c5ff !important; }
.dark .daily-participant-accounts { background:#202329 !important; border-color:#353a45 !important; color:#e5e7eb !important; }
.dark .daily-participant-bubble { background:#292e37 !important; border-color:#353a45 !important; color:#e5e7eb !important; }
.dark .dashboard .capacity-row strong,
.dark .dashboard .stat-value,
.dark .dashboard .card-heading h3,
.dark .dashboard .bar-label strong { color:#f1f5ff !important; }
.dark .dashboard .capacity-row,
.dark .dashboard .stat-title,
.dark .dashboard .card-heading p,
.dark .dashboard .bar-label { color:#aeb7c6 !important; }
.dark .dashboard .chat-metrics div { background:#292e37 !important; color:#e5e7eb !important; }
.dark .dashboard .chat-metrics span { color:#aeb7c6 !important; }
</style>
