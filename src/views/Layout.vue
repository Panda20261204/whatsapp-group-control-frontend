<template>
  <el-container class="layout-container">
    <el-aside width="244px" class="sidebar">
      <div v-if="settings.showLogo" class="logo">
        <span class="brand-icon"><img src="/linknums.svg" alt="GeekWS" /></span>
        <b>GeekWS<small>管理后台</small></b>
      </div>
      <div class="menu-wrapper">
        <el-menu router :default-active="$route.path" :default-openeds="openedGroups" class="menu" background-color="transparent" text-color="#687083" active-text-color="#4f6ff2">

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
      <div class="side-user">
        <el-avatar>{{ username.slice(0, 1).toUpperCase() }}</el-avatar>
        <div><b>{{ username }}</b><small>超级管理员</small></div>
        <el-button text circle @click="handleCommand('logout')"><el-icon><SwitchButton /></el-icon></el-button>
      </div>
    </el-aside>

    <el-container>
      <el-header class="header">
        <div class="header-left header-title">
          <h2>{{ currentTitle }}</h2>
          <p>轻松掌控团队与权限</p>
        </div>
        <div class="header-right">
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
          <el-button circle title="系统设置" @click="settingsVisible = true"><el-icon><Setting /></el-icon></el-button>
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
          <transition name="page-fade-slide" mode="out-in">
            <keep-alive :include="cachedNames">
              <component v-if="Component" :is="Component" :key="route.fullPath" />
            </keep-alive>
          </transition>
        </router-view>
      </el-main>
    </el-container>
  </el-container>
  <SystemSettings v-model="settingsVisible" />
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { UserFilled, ArrowDown, User, SwitchButton, DataLine, Iphone, ChatDotRound, Promotion, Connection, Setting, FullScreen, Monitor, Close, MoreFilled } from '@element-plus/icons-vue'
import { useAuthStore } from '@/stores/auth'
import MenuIcon from '@/components/MenuIcon.vue'
import SystemSettings from '@/components/SystemSettings.vue'
import { useSettingsStore } from '@/stores/settings'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const settings = useSettingsStore()
const settingsVisible = ref(false)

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
    { key: 'accounts', title: '账号中心', icon: Iphone, color: '#0f766e' },
    { key: 'devices', title: '设备管理', icon: Monitor, color: '#2563eb' },
    { key: 'messages', title: '消息中心', icon: ChatDotRound, color: '#2563eb' },
    { key: 'tasks', title: '任务中心', icon: Promotion, color: '#8b5cf6' },
    { key: 'groups', title: '群组运营', icon: Connection, color: '#0891b2' },
    { key: 'system', title: '系统管理', icon: Setting, color: '#a65d06' },
  ]
  return groups
    .map(group => {
      const routes = menuList.value.filter(item => item.meta?.group === group.key && !item.meta?.menuParent)
      if (group.key !== 'devices') return { ...group, items: routes }
      const platformChildren = menuList.value.filter(item => item.meta?.group === group.key && item.meta?.menuParent === 'platform-maintenance')
      return { ...group, items: [...routes, ...(platformChildren.length ? [{ key: 'platform-maintenance', title: '租号平台维护', icon: Connection, color: '#0891b2', children: platformChildren }] : [])] }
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
.side-user { margin-top:auto; padding:14px 8px 0; border-top:1px solid var(--line); display:flex; align-items:center; gap:10px; }
.side-user .el-avatar { background:#dfe5ff; color:#506de1; }
.side-user div { display:flex; flex-direction:column; min-width:0; flex:1; font-size:13px; }
.side-user small { color:#999fab; margin-top:3px; }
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
:global(.dark) .side-user { border-color:#353a45; color:#d5dbe5; }
:global(.dark) .side-user small { color:#9aa3b2; }
:global(.dark) .header, :global(.dark) .main-content { background:#16181d; }
:global(.dark) .tabs-bar { background:#16181d; border-bottom-color:#353a45; }
:global(.dark) .page-tab.active, :global(.dark) .page-tab:hover { background:#202329; border-color:#353a45; }
:global(.dark) .user-info { color:#d5dbe5; }
:global(.dark) .user-info:hover { background:#2a303a; }
</style>
