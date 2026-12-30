import { createRouter, createWebHistory } from "vue-router";
import { ElMessage } from "element-plus";
import { useAuthStore } from "@/stores/auth";

// 引入 Icon
import {
  DataLine,
  Iphone,
  ChatDotRound,
  Document,
  DocumentCopy,
  Connection,
  User,
  Setting,
  Search,
  Promotion,
  ChatLineSquare,
  Sunny,
  Picture,
  Key,
  UserFilled,
  Menu as MenuIcon,
  Lock,
  Monitor,
} from "@element-plus/icons-vue";

const routes = [
  {
    path: "/login",
    name: "Login",
    component: () => import("../views/Login.vue"),
    meta: { title: "登录" },
  },
  {
    path: "/docs/share/:token",
    name: "SharedApiDocs",
    component: () => import("@/views/ApiDocs.vue"),
    meta: { title: "共享接口文档", public: true },
  },
  {
    path: "/device-screen/:id",
    name: "DeviceScreen",
    component: () => import("@/views/CloudPhoneScreenPage.vue"),
    meta: { title: "手机画面", roles: [1] },
  },
  {
    path: "/",
    component: () => import("../views/Layout.vue"),
    redirect: "/dashboard",
    children: [
      {
        path: "dashboard",
        name: "Dashboard",
        component: () => import("../views/Dashboard.vue"),
        meta: { title: "仪表盘", icon: DataLine, roles: [1, 2, 3], group: "workspace" }, // 所有人都能看
      },
      {
        path: "messages",
        name: "Messages",
        component: () => import("../views/Messages.vue"),
        meta: { title: "发送消息", icon: ChatDotRound, roles: [1, 2, 3], group: "web" },
      },
      {
        path: "message-history",
        name: "MessageHistory",
        component: () => import("../views/MessageHistory.vue"),
        meta: { title: "消息记录", icon: Document, roles: [1, 2, 3], group: "web" },
      },
      {
        path: "device-chat/pairs",
        name: "DeviceChatPairs",
        component: () => import("../views/DeviceChatRecords.vue"),
        meta: { title: "搭档记录-真机", icon: Connection, roles: [1, 2, 3], group: "cloudphone", recordType: "pairs" },
      },
      {
        path: "device-chat/messages",
        name: "DeviceChatMessages",
        component: () => import("../views/DeviceChatRecords.vue"),
        meta: { title: "聊天记录-真机", icon: Document, roles: [1, 2, 3], group: "cloudphone", recordType: "messages" },
      },
      {
        path: "proxies",
        name: "Proxies",
        component: () => import("@/views/Proxies.vue"),
        meta: { title: "代理管理", icon: Connection, roles: [1], group: "web" }, // 仅管理员
      },
      {
        path: "devices",
        name: "Devices",
        component: () => import("@/views/Devices.vue"),
        meta: { title: "云手机管理", icon: Monitor, roles: [1], group: "cloudphone" },
      },
      {
        path: "device-stats",
        name: "DeviceStats",
        component: () => import("@/views/DeviceStats.vue"),
        meta: { title: "云手机统计", icon: DataLine, roles: [1], group: "cloudphone", hidden: true },
      },
      {
        path: "accounts",
        name: "Accounts",
        component: () => import("../views/Accounts.vue"),
        meta: { title: "网页账号", icon: Iphone, roles: [1, 2, 3], group: "web" },
      },
      {
        path: "cloudphone-test",
        name: "CloudPhoneTest",
        component: () => import("@/views/CloudPhoneTest.vue"),
        meta: { title: "云手机接口测试", icon: Setting, roles: [1], group: "cloudphone" },
      },
      {
        path: "registration-tasks",
        name: "RegistrationTasks",
        component: () => import("@/views/RegistrationTasks.vue"),
        meta: { title: "注册任务-真机", icon: Document, roles: [1], group: "registration" },
      },
      {
        path: "registration-records",
        name: "RegistrationRecords",
        component: () => import("@/views/RegistrationRecords.vue"),
        meta: { title: "注册记录-真机", icon: DocumentCopy, roles: [1], group: "registration" },
      },
      {
        path: "two-factor-tasks",
        name: "TwoFactorTasks",
        component: () => import("@/views/TwoFactorTasks.vue"),
        meta: { title: "两步认证-真机", icon: Key, roles: [1], group: "cloudphone" },
      },
      {
        path: "two-factor-tasks/:id",
        name: "TwoFactorTaskDetail",
        component: () => import("@/views/TwoFactorTaskDetail.vue"),
        meta: { title: "两步认证任务详情", icon: Key, roles: [1], group: "cloudphone", hidden: true },
      },
      {
        path: "web-link-tasks",
        name: "WebLinkTasks",
        component: () => import("@/views/WebLinkTasks.vue"),
        meta: { title: "网页关联任务", icon: Connection, roles: [1], group: "cloudphone" },
      },
      {
        path: "web-link-tasks/:id",
        name: "WebLinkTaskDetail",
        component: () => import("@/views/WebLinkTaskDetail.vue"),
        meta: { title: "网页关联任务详情", icon: Connection, roles: [1], group: "cloudphone", hidden: true },
      },
      {
        path: "migration-tasks",
        name: "DeviceMigrationTasks",
        component: () => import("@/views/DeviceMigrationTasks.vue"),
        meta: { title: "真机数据迁移任务", icon: Monitor, roles: [1], group: "cloudphone" },
      },
      {
        path: "registration-tasks/test",
        name: "RegistrationTaskTest",
        component: () => import("@/views/RegistrationTaskTest.vue"),
        meta: { title: "注册流程测试", icon: Document, roles: [1], group: "registration", hidden: true },
      },
      {
        path: "registration-tasks/:id",
        name: "RegistrationTaskDetail",
        component: () => import("@/views/RegistrationTaskDetail.vue"),
        meta: { title: "注册任务详情", roles: [1], group: "registration", hidden: true },
      },
      {
        path: "targets",
        name: "TargetAccounts",
        component: () => import("@/views/TargetAccounts.vue"),
        meta: { title: "目标账号", icon: User, roles: [1, 2], group: "web" },
      },
      {
        path: "broadcast",
        name: "Broadcast",
        component: () => import("@/views/Broadcast.vue"),
        meta: { title: "群发任务", icon: Promotion, roles: [1, 2], group: "web" },
      },
      {
        path: "chat/web",
        name: "ChatWeb",
        component: () => import("@/views/Chat.vue"),
        meta: { title: "互聊任务-网页", icon: ChatLineSquare, roles: [1, 2], group: "web", chatMode: "web" },
      },
      {
        path: "chat/device-tasks",
        name: "DeviceChatTasks",
        component: () => import("@/views/Chat.vue"),
        meta: { title: "真机互聊任务", icon: Monitor, roles: [1, 2], group: "cloudphone", chatMode: "device_task" },
      },
      {
        path: "chat",
        redirect: "/chat/web",
        meta: { hidden: true },
      },
      {
        path: "nurture/device/test",
        name: "NurtureDeviceTest",
        component: () => import("@/views/ChatTaskTest.vue"),
        meta: { title: "养号流程测试", icon: Sunny, roles: [1, 2], group: "cloudphone", hidden: true, nurtureMode: "device" },
      },
      {
        path: "nurture/web",
        name: "NurtureWeb",
        component: () => import("@/views/Nurture.vue"),
        meta: { title: "养号任务-网页", icon: Sunny, roles: [1, 2], group: "web", nurtureMode: "web" },
      },
      {
        path: "nurture/device",
        name: "NurtureDevice",
        component: () => import("@/views/DeviceNurture.vue"),
        meta: { title: "养号任务-真机", icon: Monitor, roles: [1, 2], group: "cloudphone", nurtureMode: "device" },
      },
      {
        path: "nurture",
        redirect: "/nurture/web",
        meta: { hidden: true },
      },
      {
        path: "check-whatsapp",
        name: "CheckWhatsApp",
        component: () => import("@/views/CheckWhatsApp.vue"),
        meta: { title: "检查注册", icon: Search, roles: [1, 2, 3], group: "web" },
      },
      {
        path: "contacts",
        name: "Contacts",
        component: () => import("../views/Contacts.vue"),
        meta: { title: "联系人", icon: User, roles: [1, 2, 3], group: "web" },
      },
      {
        path: "message-templates",
        name: "MessageTemplates",
        component: () => import("@/views/MessageTemplates.vue"),
        meta: { title: "链接模板", icon: Document, roles: [1, 2, 3], group: "web" },
      },
      {
        path: "chat-templates",
        name: "ChatTemplates",
        component: () => import("@/views/ChatTemplates.vue"),
        meta: { title: "互聊模板", icon: ChatLineSquare, roles: [1, 2, 3], group: "web" },
      },
      {
        path: "groups",
        name: "Groups",
        component: () => import("@/views/Groups.vue"),
        meta: { title: "群组管理", icon: Connection, roles: [1, 2], group: "web" },
      },
      {
        path: "group-chat",
        name: "GroupChat",
        component: () => import("@/views/GroupChat.vue"),
        meta: { title: "群聊任务", icon: ChatDotRound, roles: [1, 2], group: "web" },
      },
      {
        path: "ws-groups",
        name: "WSGroups",
        component: () => import("@/views/WSGroups.vue"),
        meta: { title: "WS群管理", icon: Connection, roles: [1, 2], group: "web" },
      },
      {
        path: "auto-reply",
        name: "AutoReply",
        component: () => import("@/views/AutoReply.vue"),
        meta: { title: "自动回复", icon: ChatDotRound, roles: [1, 2], group: "web" },
      },
      {
        path: "avatar-materials",
        name: "AvatarMaterials",
        component: () => import("@/views/AvatarMaterials.vue"),
        meta: { title: "头像素材", icon: Picture, roles: [1, 2], group: "web" },
      },
      {
        path: "pairing-code",
        name: "PairingCode",
        component: () => import("@/views/PairingCode.vue"),
        meta: { title: "生成配对码", icon: Key, roles: [1, 2], group: "web" },
      },
      {
        path: "users",
        name: "Users",
        component: () => import("../views/Users.vue"),
        meta: { title: "系统用户", icon: Setting, roles: [1], group: "system" }, // 仅管理员
      },
      {
        path: "roles",
        name: "Roles",
        component: () => import("@/views/Roles.vue"),
        meta: { title: "系统角色", icon: UserFilled, roles: [1], group: "system" },
      },
      {
        path: "menus",
        name: "Menus",
        component: () => import("@/views/Menus.vue"),
        meta: { title: "系统菜单", icon: MenuIcon, roles: [1], group: "system" },
      },
      {
        path: "permissions",
        name: "Permissions",
        component: () => import("@/views/Permissions.vue"),
        meta: { title: "系统权限", icon: Lock, roles: [1], group: "system" },
      },
      {
        path: "system-parameters",
        name: "SystemParameters",
        component: () => import("@/views/SystemParameters.vue"),
        meta: { title: "参数配置", icon: Setting, roles: [1], group: "system" },
      },
      {
        path: "api-docs",
        name: "ApiDocs",
        component: () => import("@/views/ApiDocs.vue"),
        meta: { title: "接口文档", icon: DocumentCopy, roles: [1], group: "system" },
      },
      {
        path: "service-monitor",
        name: "ServiceMonitor",
        component: () => import("@/views/ServiceMonitor.vue"),
        meta: { title: "服务监控", icon: Monitor, roles: [1], group: "system" },
      },
      {
        path: "platform-settings",
        name: "PlatformSettings",
        component: () => import("@/views/RentWSPlatformSettings.vue"),
        meta: { title: "RentWS", icon: Connection, roles: [1], group: "registration", menuParent: "platform-maintenance" },
      },
      {
        path: "platform-settings/smsman",
        name: "SMSManSettings",
        component: () => import("@/views/SMSManPlatformSettings.vue"),
        meta: { title: "SMS-Man", icon: Connection, roles: [1], group: "registration", menuParent: "platform-maintenance", platformCode: "smsman" },
      },
      {
        path: "platform-settings/onlinesim",
        name: "OnlinesimSettings",
        component: () => import("@/views/OnlinesimPlatformSettings.vue"),
        meta: { title: "Onlinesim", icon: Connection, roles: [1], group: "registration", menuParent: "platform-maintenance", platformCode: "onlinesim" },
      },
      {
        path: "platform-settings/smsbus",
        name: "SMSBusSettings",
        component: () => import("@/views/SMSBusPlatformSettings.vue"),
        meta: { title: "SMS-Bus", icon: Connection, roles: [1], group: "registration", menuParent: "platform-maintenance", platformCode: "smsbus" },
      },
      {
        path: "platform-settings/5sim",
        name: "5SimSettings",
        component: () => import("@/views/FiveSimPlatformSettings.vue"),
        meta: { title: "5sim", icon: Connection, roles: [1], group: "registration", menuParent: "platform-maintenance", platformCode: "5sim" },
      },
    ],
  },
  // 未匹配到后台路由时展示自定义 404 页面
  {
    path: "/:pathMatch(.*)*",
    name: "NotFound",
    component: () => import("@/views/NotFound.vue"),
    meta: { title: "页面不存在" },
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

// ✅ 路由守卫：配合 Token 和角色拦截
router.beforeEach((to, from, next) => {
  const token = localStorage.getItem("token");
  const userInfoStr = localStorage.getItem("userInfo");

  if (to.meta?.public) {
    next();
  } else if (to.path !== "/login" && !token) {
    next("/login");
  } else if (to.path === "/login" && token) {
    next("/");
  } else {
    // 已登录状态，校验角色访问权限
    if (token && userInfoStr && to.meta?.roles) {
      const userInfo = JSON.parse(userInfoStr);
      const userRole = userInfo.role;

      if (!to.meta.roles.includes(userRole)) {
        // 如果没有权限，强制踢回仪表盘
        ElMessage.warning("您没有权限访问该页面");
        next("/dashboard");
        return;
      }
    }
    next();
  }
});

// 部署后旧页面可能仍引用已经失效的异步页面 chunk，避免路由切换后内容区空白。
router.onError((error, to) => {
  const message = String(error?.message || error || '')
  const isChunkLoadError = /Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed|Unable to preload CSS/i.test(message)
  if (!isChunkLoadError) return

  const reloadKey = `route-chunk-reload:${to?.fullPath || location.pathname}`
  if (sessionStorage.getItem(reloadKey) === '1') {
    ElMessage.error('页面资源加载失败，请刷新页面后重试')
    return
  }
  sessionStorage.setItem(reloadKey, '1')
  window.location.reload()
})

export default router;
