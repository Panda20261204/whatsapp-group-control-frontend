<template>
  <el-container class="layout-container" :class="[`menu-position-${settings.menuPosition}`, { 'menu-collapsed': isLeftLayout && settings.menuCollapsed }]">
    <el-aside :width="sidebarWidth" class="sidebar" :class="{ 'is-collapsed': isLeftLayout && settings.menuCollapsed }">
      <div v-if="settings.showLogo" class="logo">
        <span class="brand-icon"><img src="/linknums.svg" alt="GeekWS" /></span>
        <b>GeekWS<small>管理后台</small></b>
      </div>
      <div v-if="isLeftLayout" class="sidebar-tools">
        <el-button text circle :title="settings.menuCollapsed ? '展开菜单' : '折叠菜单'" @click="settings.menuCollapsed = !settings.menuCollapsed"><el-icon><component :is="settings.menuCollapsed ? Expand : Fold" /></el-icon></el-button>
      </div>
      <div class="menu-wrapper">
        <el-menu router :collapse="isLeftLayout && settings.menuCollapsed" :collapse-transition="false" :mode="settings.menuPosition === 'top' ? 'horizontal' : 'vertical'" :default-active="$route.path" :default-openeds="openedGroups" class="menu" background-color="transparent" text-color="#687083" active-text-color="#4f6ff2">

          <el-sub-menu v-for="group in menuGroups" :key="group.key" :index="'group-' + group.key">
            <template #title>
              <MenuIcon :icon="group.icon" :color="group.color" />
              <span>{{ group.title }}</span>
            </template>
            <template v-for="item in group.items" :key="item.path || item.key">
              <el-menu-item v-if="!item.children" :index="'/' + item.path">
                <MenuIcon :icon="item.meta.icon" :color="item.meta.menuColor || group.color" />
                <span>{{ item.meta.title }}</span>
              </el-menu-item>
              <el-sub-menu v-else class="nested-menu-item" :index="'submenu-' + item.key">
                <template #title><MenuIcon :icon="item.icon" :color="item.color || group.color" /><span>{{ item.title }}</span></template>
                <el-menu-item v-for="child in item.children" class="nested-menu-child" :key="child.path" :index="'/' + child.path"><MenuIcon :icon="child.meta.icon" :color="child.meta.menuColor || group.color" /><span>{{ child.meta.title }}</span></el-menu-item>
              </el-sub-menu>
            </template>
          </el-sub-menu>

        </el-menu>
      </div>
    </el-aside>

    <el-container>
      <el-header class="header">
        <div class="header-left header-title">
          <h2>{{ currentTitle }}</h2>
          <p>轻松掌控团队与权限</p>
        </div>
        <div class="header-right">
          <el-button circle title="复制当前页面截图" :loading="screenshotLoading" @click="copyPageScreenshot"><el-icon><Picture /></el-icon></el-button>
          <el-button circle title="全屏" @click="fullscreen"><el-icon><FullScreen /></el-icon></el-button>
          <el-dropdown @command="handleCommand">
            <span class="user-info">
              <el-avatar :size="34" class="avatar" :icon="UserFilled" />
              <span class="username">{{ username }}</span>
              <el-icon>
                <ArrowDown />
              </el-icon>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">
                  <el-icon>
                    <User />
                  </el-icon> 个人信息
                </el-dropdown-item>
                <el-dropdown-item divided command="logout">
                  <el-icon>
                    <SwitchButton />
                  </el-icon> 退出登录
                </el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <div class="tabs-bar">
        <div class="tabs-scroll">
          <button v-for="tab in tabs" :key="tab.path" class="page-tab" :class="{ active: tab.path === route.fullPath }" type="button" @click="router.push(tab.path)">
            <el-icon v-if="tab.icon"><component :is="tab.icon" /></el-icon><span>{{ tab.title }}</span><el-icon v-if="tabs.length > 1" class="tab-close" title="关闭" @click.stop="closeTab(tab.path)"><Close /></el-icon>
          </button>
        </div>
        <el-dropdown class="tabs-actions" @command="handleTabCommand">
          <el-button text title="标签页操作"><el-icon><MoreFilled /></el-icon></el-button>
          <template #dropdown><el-dropdown-menu><el-dropdown-item command="refresh">刷新当前页</el-dropdown-item><el-dropdown-item command="other">关闭其他标签</el-dropdown-item><el-dropdown-item command="all">关闭全部标签</el-dropdown-item></el-dropdown-menu></template>
        </el-dropdown>
      </div>

      <el-main class="main-content">
        <router-view v-slot="{ Component }">
          <keep-alive :include="cachedNames">
            <component v-if="Component" :is="Component" :key="route.fullPath" />
          </keep-alive>
        </router-view>
      </el-main>
    </el-container>
  </el-container>
  <button class="settings-fab" :style="{ top: `${settingsFabTop}px` }" title="系统设置" @pointerdown="startSettingsDrag" @click="openSettings"><el-icon><Setting /></el-icon></button>
  <SystemSettings v-model="settingsVisible" />
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { UserFilled, ArrowDown, User, SwitchButton, DataLine, Iphone, Connection, Setting, FullScreen, Monitor, Close, MoreFilled, Expand, Fold, Document, Picture } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'
import MenuIcon from '@/components/MenuIcon.vue'
import SystemSettings from '@/components/SystemSettings.vue'
import { useSettingsStore } from '@/stores/settings'
import { copyElementScreenshot } from '@/utils/screenshot'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const settings = useSettingsStore()
const settingsVisible = ref(false)
const screenshotLoading = ref(false)

const copyPageScreenshot = async () => {
  if (screenshotLoading.value) return
  screenshotLoading.value = true
  let restoreMainContent
  try {
    const mainContent = document.querySelector('.main-content')
    if (!mainContent) throw new Error('未找到内容区')
    const previous = {
      height: mainContent.style.height,
      overflowY: mainContent.style.overflowY,
      flex: mainContent.style.flex,
      scrollTop: mainContent.scrollTop,
    }
    mainContent.style.height = `${mainContent.scrollHeight}px`
    mainContent.style.overflowY = 'visible'
    mainContent.style.flex = '0 0 auto'
    mainContent.scrollTop = 0
    restoreMainContent = () => {
      mainContent.style.height = previous.height
      mainContent.style.overflowY = previous.overflowY
      mainContent.style.flex = previous.flex
      mainContent.scrollTop = previous.scrollTop
    }
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const result = await copyElementScreenshot(mainContent, '页面截图')
    if (result.copied) ElMessage.success('当前页面截图已复制到剪贴板')
    else ElMessage.warning('当前浏览器不支持直接复制图片，已改为下载截图')
  } catch (e) {
    ElMessage.error(e.message || '复制页面截图失败')
  } finally {
    if (restoreMainContent) restoreMainContent()
    screenshotLoading.value = false
  }
}

const isLeftLayout = computed(() => settings.menuPosition === 'left')
const sidebarWidth = computed(() => isLeftLayout.value && settings.menuCollapsed ? '64px' : '244px')
const settingsFabTop = ref(Math.max(96, Math.min(window.innerHeight - 88, Number(localStorage.getItem('settings-fab-top') || Math.round(window.innerHeight * 0.72)))))
let settingsDragging = false
let settingsMoved = false
let settingsDragOffset = 0
let settingsMoveHandler
const moveSettingsFab = event => {
  if (!settingsDragging) return
  if (!settingsMoved) return
  settingsFabTop.value = Math.max(72, Math.min(window.innerHeight - 72, event.clientY - settingsDragOffset))
}
const stopSettingsDrag = () => {
  if (!settingsDragging) return
  settingsDragging = false
  if (settingsMoved) localStorage.setItem('settings-fab-top', String(settingsFabTop.value))
  if (settingsMoveHandler) window.removeEventListener('pointermove', settingsMoveHandler)
  settingsMoveHandler = null
  window.removeEventListener('pointerup', stopSettingsDrag)
}
const startSettingsDrag = event => {
  settingsDragging = true
  settingsMoved = false
  settingsDragOffset = event.clientY - settingsFabTop.value
  const startY = event.clientY
  settingsMoveHandler = moveEvent => { if (Math.abs(moveEvent.clientY - startY) > 4) settingsMoved = true; moveSettingsFab(moveEvent) }
  window.addEventListener('pointermove', settingsMoveHandler)
  window.addEventListener('pointerup', stopSettingsDrag, { once: true })
}
const openSettings = () => { if (!settingsMoved) settingsVisible.value = true; settingsMoved = false }
onBeforeUnmount(() => { if (settingsMoveHandler) window.removeEventListener('pointermove', settingsMoveHandler); window.removeEventListener('pointerup', stopSettingsDrag) })

const currentTitle = computed(() => route.meta?.title || '管理后台')
const username = computed(() => authStore.userInfo?.username || 'Admin')
const tabs = ref([])
const cachedNames = computed(() => tabs.value.map(tab => tab.name).filter(Boolean))

const addTab = currentRoute => {
  if (!currentRoute.name || currentRoute.meta?.hidden && !currentRoute.meta?.title) return
  const path = currentRoute.fullPath
  if (!tabs.value.some(tab => tab.path === path)) tabs.value.push({ path, name: currentRoute.name, title: currentRoute.meta?.title || '未命名页面', icon: currentRoute.meta?.icon })
}
watch(() => route.fullPath, () => addTab(route), { immediate: true })
const closeTab = path => {
  if (tabs.value.length <= 1) return
  const index = tabs.value.findIndex(tab => tab.path === path)
  tabs.value = tabs.value.filter(tab => tab.path !== path)
  if (path === route.fullPath) router.push(tabs.value[Math.max(0, index - 1)]?.path || '/dashboard')
}
const handleTabCommand = command => {
  if (command === 'refresh') {
    window.location.reload()
  } else if (command === 'other') {
    tabs.value = tabs.value.filter(tab => tab.path === route.fullPath)
  } else if (command === 'all') {
    tabs.value = [{ path: '/dashboard', name: 'Dashboard', title: '仪表盘', icon: DataLine }]
    router.push('/dashboard')
  }
}

// ✅ 获取当前用户的角色 (默认给 3 操作员)
const userRole = computed(() => authStore.userInfo?.role || 3)

// ✅ 核心：动态过滤菜单
const menuList = computed(() => {
  // 1. 从路由配置里拿到 Layout 下的所有子路由
  const rootRoute = router.options.routes.find(r => r.path === '/')
  if (!rootRoute || !rootRoute.children) return []

  // 2. 过滤出当前角色有权访问的菜单
  return rootRoute.children.filter(child => {
    if (child.meta?.hidden) return false // 如果设置了隐藏
    if (!child.meta || !child.meta.roles) return true // 没设角色的默认显示
    return child.meta.roles.includes(userRole.value) // 校验角色
  })
})

const menuGroups = computed(() => {
  const groups = [
    { key: 'workspace', title: '工作台', icon: DataLine, color: '#64748b' },
    {
      key: 'web',
      title: '网页管理',
      icon: Iphone,
      color: '#0f766e',
      order: ['accounts', 'targets', 'proxies', 'check-whatsapp', 'contacts', 'avatar-materials', 'pairing-code', 'messages', 'chat/web', 'nurture/web', 'broadcast', 'groups', 'group-chat', 'ws-groups', 'auto-reply', 'message-history', 'message-templates', 'chat-templates'],
    },
    {
      key: 'cloudphone',
      title: '云手机',
      icon: Monitor,
      color: '#2563eb',
      order: ['devices', 'web-link-tasks', 'cloudphone-test', 'chat/device-tasks', 'nurture/device', 'two-factor-tasks', 'migration-tasks', 'device-chat/pairs', 'device-chat/messages'],
    },
    { key: 'registration', title: '注册', icon: Document, color: '#7c3aed' },
    { key: 'system', title: '系统管理', icon: Setting, color: '#a65d06' },
  ]
  return groups
    .map(group => {
      const routes = menuList.value.filter(item => item.meta?.group === group.key && !item.meta?.menuParent)
      if (group.order) {
        routes.sort((a, b) => {
          const ai = group.order.indexOf(a.path)
          const bi = group.order.indexOf(b.path)
          return (ai < 0 ? Number.MAX_SAFE_INTEGER : ai) - (bi < 0 ? Number.MAX_SAFE_INTEGER : bi)
        })
      }
      const children = menuList.value.filter(item => item.meta?.group === group.key && item.meta?.menuParent)
      const submenus = []
      if (children.length) {
        const byParent = new Map()
        children.forEach(item => {
          const parent = item.meta.menuParent
          if (!byParent.has(parent)) byParent.set(parent, [])
          byParent.get(parent).push(item)
        })
        byParent.forEach((items, key) => {
          submenus.push({
            key,
            title: key === 'platform-maintenance' ? '租号平台维护' : key,
            icon: Connection,
            color: '#0891b2',
            children: items,
          })
        })
      }
      return { ...group, items: [...routes, ...submenus] }
    })
    .filter(group => group.items.length)
})

const openedGroups = computed(() => {
  const activeItem = menuList.value.find(item => item.path === route.path.replace(/^\//, ''))
  const activeGroup = activeItem?.meta?.group
  const opened = activeGroup ? [`group-${activeGroup}`] : ['group-workspace']
  if (activeItem?.meta?.menuParent) opened.push(`submenu-${activeItem.meta.menuParent}`)
  return opened
})

const fullscreen = () => document.documentElement.requestFullscreen?.()

const handleCommand = async (command) => {
  if (command === 'logout') {
    authStore.logout()
    ElMessage.success('已退出')
    router.push('/login')
  } else if (command === 'profile') {
    ElMessage.info('个人信息功能开发中')
  }
}
</script>

<style scoped>
/* 您的样式保持不变 */
.layout-container {
  height: 100vh;
  background: var(--page);
}

.sidebar {
  background: #10213f;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.brand {
  height: 82px;
  padding: 0 24px;
  display: flex;
  align-items: center;
  color: #fff;
  gap: 12px;
  border-bottom: 1px solid rgba(255,255,255,.08);
  flex-shrink: 0;
}
.brand-mark { width:36px; height:36px; display:grid; place-items:center; border-radius:11px; background:linear-gradient(135deg,#4d9bff,#2878ff); color:#fff; font-size:21px; font-weight:800; box-shadow:0 7px 16px rgba(40,120,255,.28); }
.brand strong, .brand small { display:block; }
.brand strong { font-size:17px; letter-spacing:.2px; }
.brand small { margin-top:3px; color:#7f91b1; font-size:10px; letter-spacing:.3px; }
.workspace-label { padding:26px 24px 10px; color:#647896; font-size:11px; letter-spacing:1.5px; text-transform:uppercase; }

.menu-wrapper {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
}

.menu-wrapper::-webkit-scrollbar {
  width: 4px;
}

.menu-wrapper::-webkit-scrollbar-thumb {
  background: #4a5a6a;
  border-radius: 2px;
}

.menu-wrapper::-webkit-scrollbar-track {
  background: transparent;
}

.menu {
  border-right: none;
  min-height: 100%;
}
.menu :deep(.el-sub-menu__title) { height:46px; margin:4px 12px; padding:0 12px !important; border-radius:9px; font-size:13px; }
.menu :deep(.el-sub-menu__title:hover), .menu :deep(.el-sub-menu.is-opened > .el-sub-menu__title) { background:rgba(255,255,255,.07); color:#fff !important; }
.menu :deep(.el-sub-menu .el-menu) { background:transparent; }
.menu :deep(.el-sub-menu .el-menu-item) { min-width:0; padding-left:48px !important; color:#8798b3; }
.menu :deep(.el-menu-item) { height:46px; margin:4px 12px; border-radius:9px; font-size:13px; }
.menu :deep(.el-menu-item:hover) { background:rgba(255,255,255,.07); }
.menu :deep(.el-menu-item.is-active) { background:#2878ff; box-shadow:0 7px 15px rgba(40,120,255,.22); }
.menu :deep(.el-icon) { margin-right:10px; font-size:17px; }
.sidebar-foot { padding:18px 24px 22px; color:#7184a3; font-size:12px; line-height:1.8; }
.sidebar-foot small { display:block; margin-top:5px; color:#526887; font-size:10px; letter-spacing:.4px; }
.online-dot { display:inline-block; width:7px; height:7px; margin-right:7px; background:#37d39b; border-radius:50%; box-shadow:0 0 0 3px rgba(55,211,155,.14); }

.header {
  height:72px;
  background:rgba(255,255,255,.92);
  border-bottom:1px solid var(--line);
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding:0 30px;
}
.breadcrumb { color:#9aa6b9; font-size:13px; }
.breadcrumb span { margin:0 9px; color:#c2cad7; }
.breadcrumb strong { color:var(--ink); font-weight:650; }

.header-right {
  display: flex;
  align-items: center;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 0 4px 12px;
  border-radius: 20px;
  transition: background 0.2s;
}

.user-info:hover {
  background: #f5f7fa;
}

.avatar { background:#e8f1ff; color:var(--brand); }
.username { color:var(--ink); font-size:13px; font-weight:600; line-height:1.15; }
.username small { display:block; color:#9aa6b9; font-size:10px; font-weight:400; margin-bottom:2px; }

.main-content {
  background:var(--page);
  padding:28px 30px;
  overflow-y:auto;
}

/* GeekWS 管理端壳层：浅色侧栏、紧凑导航与工作区布局 */
.sidebar { position:fixed; inset:0 auto 0 0; width:244px !important; background:rgba(255,255,255,.92); border-right:1px solid var(--line); padding:26px 16px 18px; z-index:5; backdrop-filter:blur(20px); }
.layout-container > .el-container { margin-left:244px; width:calc(100% - 244px); height:100vh; }
.logo { display:flex; align-items:center; gap:11px; padding:0 10px 26px; font-size:17px; }
.brand-icon { display:inline-flex; align-items:center; justify-content:center; width:36px; height:36px; flex:0 0 36px; }
.brand-icon img { display:block; width:34px; height:34px; margin:0 auto; }
.logo b { color:#3390ec; font-size:19px; font-weight:700; letter-spacing:-.4px; }
.logo small { display:block; margin-top:3px; color:#9aa2af; font-size:10px; font-weight:500; letter-spacing:0; }
.menu-wrapper { overflow-y:auto; }
.menu { background:transparent !important; }
.menu :deep(.el-sub-menu__title) { color:#687083 !important; margin:3px 0; }
.menu :deep(.el-sub-menu__title), .menu :deep(.el-menu-item) { transition:background-color .22s ease, color .22s ease, transform .22s ease, box-shadow .22s ease; }
.menu :deep(.el-sub-menu__title:hover), .menu :deep(.el-menu-item:hover) { transform:translateX(3px); }
.menu :deep(.el-menu-item.is-active) .el-icon, .menu :deep(.el-sub-menu.is-opened > .el-sub-menu__title .el-icon) { color:var(--brand); transform:scale(1.08); }
.menu :deep(.el-sub-menu__title:hover), .menu :deep(.el-sub-menu.is-opened > .el-sub-menu__title) { background:#f7f8fb; color:#4f6ff2 !important; }
.menu :deep(.el-sub-menu .el-menu-item) { padding-left:32px !important; color:#687083; }
.menu :deep(.nested-menu-item > .el-sub-menu__title) { padding-left:32px !important; margin:3px 0 !important; }
.menu :deep(.nested-menu-child) { padding-left:64px !important; }
.menu :deep(.el-sub-menu > .el-menu > .el-sub-menu__title) { padding-left:32px !important; }
.menu :deep(.el-sub-menu > .el-menu > .el-sub-menu > .el-menu > .el-menu-item) { padding-left:64px !important; }
.menu :deep(.el-menu-item) { margin:3px 0; color:#687083; }
.menu :deep(.el-menu-item:hover) { background:#f7f8fb; }
.menu :deep(.el-menu-item.is-active) { background:#eef1ff; color:var(--primary); font-weight:600; box-shadow:none; }
.menu :deep(.menu-flat-icon) { display:inline-grid; place-items:center; flex:0 0 25px; margin-right:9px; line-height:1; }
.menu :deep(.menu-flat-icon .el-icon) { display:inline-flex; align-items:center; justify-content:center; width:1em; height:1em; margin:0; line-height:1; }
.menu :deep(.menu-flat-icon svg) { display:block; }
.header { height:92px; padding:0 36px; background:#f5f6f8; border-bottom:0; }
.header-title h2 { color:#202535; font-size:15px; margin:0 0 5px; }
.header-title p { color:#9298a5; font-size:12px; margin:0; }
.header-right { gap:7px; }
.header-right > .el-button { border-color:#e3e5ea; background:#fff; }
.user-info { padding:4px 8px; border-radius:12px; color:#343946; }
.user-info:hover { background:#fff; }
.avatar { background:linear-gradient(145deg,#dfe5ff,#c9d4ff); color:#506de1; }
.username { color:#343946; font-size:13px; font-weight:600; }
.main-content { background:#f5f6f8; padding:0 36px 36px; }
.tabs-bar { height:48px; display:flex; align-items:flex-end; gap:8px; padding:0 36px; background:#f5f6f8; border-bottom:1px solid #e8eaf0; }
.tabs-scroll { display:flex; align-items:flex-end; gap:4px; min-width:0; overflow-x:auto; scrollbar-width:none; }
.tabs-scroll::-webkit-scrollbar { display:none; }
.page-tab { display:inline-flex; align-items:center; gap:7px; height:36px; max-width:190px; padding:0 10px 0 13px; border:1px solid transparent; border-bottom:0; border-radius:9px 9px 0 0; background:transparent; color:#8b93a3; cursor:pointer; white-space:nowrap; transition:color .2s ease, background .2s ease, transform .2s ease; }
.page-tab:hover { color:#4f6ff2; background:#fff; transform:translateY(-2px); }
.page-tab.active { color:#4f6ff2; background:#fff; border-color:#e8eaf0; font-weight:600; box-shadow:0 -3px 12px rgba(45,65,110,.05); }
.page-tab span { overflow:hidden; text-overflow:ellipsis; }
.page-tab .tab-close { margin-left:2px; padding:2px; border-radius:50%; font-size:13px; transition:background .2s ease, color .2s ease; }
.page-tab .tab-close:hover { color:#f56c6c; background:#fff0f0; }
.tabs-actions { margin-left:auto; padding-bottom:3px; }
.tabs-actions .el-button { color:#687083; }
.page-fade-slide-enter-active, .page-fade-slide-leave-active { transition:opacity .2s ease, transform .2s ease; }
.page-fade-slide-enter-from { opacity:0; transform:translateY(6px); }
.page-fade-slide-leave-to { opacity:0; transform:translateY(-4px); }
:global(.dark) .sidebar { background:#202329; border-color:#353a45; }
:global(.dark) .logo b { color:#7ea4ff; }
:global(.dark) .logo small, :global(.dark) .header-title p { color:#9aa3b2; }
:global(.dark) .menu :deep(.el-sub-menu__title), :global(.dark) .menu :deep(.el-menu-item) { color:#c7ccd6 !important; }
:global(.dark) .menu :deep(.el-sub-menu__title:hover), :global(.dark) .menu :deep(.el-sub-menu.is-opened > .el-sub-menu__title), :global(.dark) .menu :deep(.el-menu-item:hover) { background:#2a303a; color:#fff !important; }
:global(.dark) .menu :deep(.el-menu-item.is-active) { background:#303b63; color:#9bb2ff; }
:global(.dark) .header, :global(.dark) .main-content { background:#16181d; }
:global(.dark) .tabs-bar { background:#16181d; border-bottom-color:#353a45; }
:global(.dark) .page-tab.active, :global(.dark) .page-tab:hover { background:#202329; border-color:#353a45; }
:global(.dark) .user-info { color:#d5dbe5; }
:global(.dark) .user-info:hover { background:#2a303a; }
.layout-container.menu-position-top { flex-direction:column; }
.layout-container.menu-position-top .sidebar { position:relative; inset:auto; width:100% !important; height:92px; flex:0 0 92px; padding:12px 20px 8px; border-right:0; border-bottom:1px solid var(--line); }
.layout-container.menu-position-top .logo { display:flex; padding:0 8px 8px; }
.layout-container.menu-position-top .menu-wrapper { overflow-x:auto; overflow-y:hidden; }
.layout-container.menu-position-top .menu { display:flex; min-width:max-content; }
.layout-container.menu-position-top .menu > .el-sub-menu { flex:0 0 auto; }
.layout-container.menu-position-top > .el-container { width:100% !important; height:calc(100vh - 92px); margin-left:0 !important; }
:global(.dark) .layout-container.menu-position-top .sidebar { border-bottom-color:#353a45; }
.sidebar-tools { display:flex; justify-content:flex-end; gap:2px; padding:0 8px 8px; }
.sidebar-tools .el-button { color:#7b879d; }
.sidebar-tools .el-button:hover { color:var(--primary); background:#f0f3fa; }
.layout-container.menu-position-left .sidebar { transition:width .24s ease, box-shadow .24s ease; }
.layout-container.menu-position-left .sidebar.is-collapsed { width:64px !important; padding-left:0; padding-right:0; align-items:center; }
.layout-container.menu-position-left .sidebar.is-collapsed .logo,
.layout-container.menu-position-left .sidebar.is-collapsed .sidebar-tools,
.layout-container.menu-position-left .sidebar.is-collapsed .menu-wrapper { width:64px; flex:0 0 64px; box-sizing:border-box; }
.layout-container.menu-position-left .sidebar.is-collapsed .logo { justify-content:center; padding-left:0; padding-right:0; }
.layout-container.menu-position-left .sidebar.is-collapsed .logo b { display:none; }
.layout-container.menu-position-left .sidebar.is-collapsed .sidebar-tools { justify-content:center; flex-wrap:wrap; padding-left:4px; padding-right:4px; }
.layout-container.menu-position-left .sidebar.is-collapsed .menu-wrapper { overflow:visible; }
.layout-container.menu-position-left > .el-container { transition:margin .24s ease, width .24s ease; }
.layout-container.menu-position-left.menu-collapsed > .el-container { margin-left:64px; width:calc(100% - 64px); }
.layout-container.menu-position-left.menu-collapsed .menu { width:64px; border-right:0; }
.layout-container.menu-position-left.menu-collapsed .menu :deep(.el-menu-item), .layout-container.menu-position-left.menu-collapsed .menu :deep(.el-sub-menu__title) { width:56px; margin:4px; padding:0 !important; justify-content:center; }
.layout-container.menu-position-left.menu-collapsed .menu :deep(.el-menu-item > span:not(.menu-flat-icon)), .layout-container.menu-position-left.menu-collapsed .menu :deep(.el-sub-menu__title > span:not(.menu-flat-icon)) { display:none; }
.layout-container.menu-position-left.menu-collapsed .menu :deep(.menu-flat-icon) { display:inline-grid !important; width:25px !important; height:25px !important; margin-right:0 !important; overflow:visible !important; opacity:1 !important; }
.layout-container.menu-position-left.menu-collapsed .menu :deep(.el-menu-item .el-icon), .layout-container.menu-position-left.menu-collapsed .menu :deep(.el-sub-menu__title .el-icon) { margin-right:0; }
.layout-container.menu-position-top .sidebar { height:78px; flex:0 0 78px; padding:10px 20px; display:flex; flex-direction:row; align-items:center; gap:20px; }
.layout-container.menu-position-top .logo { flex:0 0 auto; padding:0; }
.layout-container.menu-position-top .menu-wrapper { flex:1; min-width:0; overflow-x:auto; overflow-y:hidden; }
.layout-container.menu-position-top .menu { display:flex; align-items:center; min-width:max-content; }
.layout-container.menu-position-top .menu > .el-sub-menu > .el-sub-menu__title { display:flex; align-items:center; gap:0; margin:3px 6px; padding:0 10px !important; }
.layout-container.menu-position-top .menu > .el-sub-menu > .el-sub-menu__title .menu-flat-icon { margin-right:8px; }
.layout-container.menu-position-top .menu :deep(> .el-sub-menu > .el-sub-menu__title .el-sub-menu__icon-arrow) { display:inline-flex !important; visibility:visible !important; opacity:1 !important; position:static !important; flex:0 0 14px; width:14px; height:14px; margin:0 0 0 8px !important; color:currentColor !important; transform:rotateZ(0deg) !important; }
.layout-container.menu-position-top .menu :deep(> .el-sub-menu.is-opened > .el-sub-menu__title .el-sub-menu__icon-arrow) { transform:rotateZ(180deg) !important; }
.layout-container.menu-position-top > .el-container { height:calc(100vh - 78px); }
:global(.dark) .sidebar-tools .el-button { color:#9aa3b2; }
:global(.dark) .sidebar-tools .el-button:hover { background:#2a303a; color:#b7c5ff; }
.settings-fab { position:fixed; right:18px; z-index:30; width:48px; height:48px; border:0; border-radius:50%; display:grid; place-items:center; background:linear-gradient(145deg,#4d83ff,#245de1); color:#fff; box-shadow:0 10px 24px rgba(36,93,225,.35); cursor:grab; touch-action:none; transition:transform .2s ease, box-shadow .2s ease; }
.settings-fab:hover { transform:scale(1.08); box-shadow:0 14px 28px rgba(36,93,225,.42); }
.settings-fab:active { cursor:grabbing; transform:scale(.96); }
.settings-fab .el-icon { font-size:23px; }
:global(.dark) .settings-fab { background:linear-gradient(145deg,#638aff,#355bd4); box-shadow:0 10px 25px rgba(20,42,110,.5); }
.header-right > .el-button { width:36px; height:36px; padding:0; background:#f4f6fb; border-color:#e1e6f0; color:#53627b; box-shadow:0 3px 8px rgba(38,58,96,.08); }
.header-right > .el-button:hover { background:#e8efff; border-color:#b9ccff; color:var(--primary); }
.user-info { gap:8px; min-height:38px; padding:4px 9px; border:1px solid transparent; }
.user-info:hover { border-color:#dbe4f4; box-shadow:0 3px 10px rgba(38,58,96,.08); }
.username { color:#4b5870; font-weight:650; }
:global(.dark) .header-right > .el-button { background:#252a32; border-color:#3a414d; color:#c7d0df; box-shadow:0 3px 10px rgba(0,0,0,.18); }
:global(.dark) .header-right > .el-button:hover { background:#2a303a; border-color:#52617a; color:#b7c5ff; }
:global(.dark) .user-info { border-color:transparent; color:#d5dbe5; }
:global(.dark) .user-info:hover { background:#2a303a; border-color:#3a414d; }
:global(.dark) .username { color:#d5dbe5; }
</style>
