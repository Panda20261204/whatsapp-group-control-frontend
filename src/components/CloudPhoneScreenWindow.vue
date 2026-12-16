<template>
  <section v-if="modelValue" ref="panel" class="screen-window" :class="{ pinned }" role="dialog" aria-label="实时手机画面" tabindex="-1"
    :style="panelStyle">
    <header class="screen-header">
      <h2 class="screen-title" :title="device?.serialNumber || ''">手机画面<span v-if="device?.serialNumber"> · {{ device.serialNumber }}</span></h2>
      <el-switch v-model="pinToggle" size="small" active-text="置顶" :loading="pinning"
        :disabled="!pipSupported || pinning" :title="pinTitle" />
      <el-button size="small" @click="showSetup">连接配置</el-button>
      <el-button v-if="failed && !setupVisible" size="small" type="primary" @click="connect">重新连接</el-button>
      <el-button size="small" @click="closeScreen">关闭</el-button>
    </header>
    <div v-if="setupVisible" class="screen-setup">
      <p>首次连接需为当前后台地址 <code>{{ origin }}</code> 配置 Chrome。完成后重启 Chrome。</p>
      <div class="screen-actions">
        <a :href="setupAsset('chrome-udp.bat')" download>Windows 脚本</a>
        <el-button size="small" :disabled="!canDownloadMacProfile" @click="downloadMacProfile">下载 macOS 描述文件</el-button>
      </div>
      <p>Windows 用当前 Chrome 账号以管理员身份运行脚本。macOS 打开下载的描述文件，在「系统设置 → 通用 → 设备管理」检查并安装。</p>
      <div class="screen-actions">
        <el-button size="small" :loading="checkingNetwork" @click="checkNetwork">检测本浏览器连接</el-button>
        <el-button size="small" type="primary" @click="finishSetup">已配置，连接画面</el-button>
      </div>
      <p v-if="networkResult" role="status">{{ networkResult }}</p>
    </div>
    <div v-else class="screen-preview">
      <video v-show="playing" ref="video" autoplay playsinline muted :class="{ 'screen-controlling': playing }"
        :style="videoStyle" @loadedmetadata="syncVideoSize" @resize="syncVideoSize" @playing="onPlaying"
        @pointerdown="startTouch" @pointermove="moveTouch" @pointerup="endTouch" @pointercancel="endTouch"
        @lostpointercapture="endTouch" @contextmenu.prevent @wheel.prevent="onWheel" />
      <div v-if="!playing" class="screen-status" role="status">{{ status }}</div>
    </div>
    <div v-if="playing && !setupVisible" class="screen-actions screen-controls">
      <el-button v-for="button in navigation" :key="button.action" size="small"
        @click="sendControl({ action: button.action })">{{ button.label }}</el-button>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import api from '@/api'
import macProfileTemplate from '@/utils/screenlink-chrome.mobileconfig?raw'

const props = defineProps({ modelValue: Boolean, device: Object })
const emit = defineEmits(['update:modelValue'])
const panel = ref(null)
const video = ref(null)

const origin = window.location.origin
const canDownloadMacProfile = /^https:\/\/[a-z0-9][a-z0-9.-]*(?::[0-9]+)?$/i.test(origin)
const setupKey = 'geekws.screenlink.setup.v1'
const setupVisible = ref(false)
const checkingNetwork = ref(false)
const networkResult = ref('')
let networkCheck
const controlChannelLabel = 'screen-control'
const navigation = [{ action: 'back', label: '返回' }, { action: 'home', label: '主页' }, { action: 'recents', label: '最近任务' }]
const screenSize = ref({ width: 0, height: 0 })
let touch = null
const pipSupported = typeof window !== 'undefined' && 'documentPictureInPicture' in window
const pinned = ref(false)
const pinning = ref(false)
let pipWindow = null
let pipPlaceholder = null
let fitTimer = 0
let disposed = false

// 独立窗口按手机视频原始分辨率显示，不做等比缩放；置顶画中画窗口内等比适配。
const panelStyle = computed(() => {
  if (pinned.value) return undefined
  return screenSize.value.width ? { width: `${screenSize.value.width + 16}px` } : undefined
})
const videoStyle = computed(() => !pinned.value && screenSize.value.width
  ? { width: `${screenSize.value.width}px`, height: `${screenSize.value.height}px` }
  : undefined)
const pinToggle = computed({
  get: () => pinned.value,
  set: value => {
    if (value === pinned.value) return
    void togglePinned()
  },
})
const pinTitle = computed(() => {
  if (!pipSupported) return '当前浏览器不支持窗口置顶，请使用 Chrome 或 Edge'
  return pinned.value ? '取消窗口置顶' : '将手机画面置顶显示'
})

function isEditableTarget(target) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

function blockBrowserShortcuts(event) {
  if (!event.isTrusted || isEditableTarget(event.target)) return
  const key = event.key
  if (key === 'Escape' || key === 'Tab') return
  const modifier = event.ctrlKey || event.metaKey || event.altKey
  const functionKey = /^F([1-9]|1[0-2])$/.test(key)
  if (!modifier && !functionKey) return
  event.preventDefault()
  event.stopPropagation()
}

function blockZoomWheel(event) {
  if (!event.ctrlKey) return
  event.preventDefault()
}

function installShortcutBlocking(targetWindow) {
  targetWindow.addEventListener('keydown', blockBrowserShortcuts, true)
  targetWindow.addEventListener('wheel', blockZoomWheel, { capture: true, passive: false })
}

function uninstallShortcutBlocking(targetWindow) {
  targetWindow.removeEventListener('keydown', blockBrowserShortcuts, true)
  targetWindow.removeEventListener('wheel', blockZoomWheel, true)
}

function fitStandaloneWindow() {
  if (disposed || !props.modelValue || pinned.value || !window.opener) return
  window.clearTimeout(fitTimer)
  fitTimer = window.setTimeout(() => {
    const panelElement = panel.value
    if (!panelElement || pinned.value || !document.body.contains(panelElement) || !screenSize.value.width) return
    const chromeWidth = Math.max(0, window.outerWidth - window.innerWidth)
    const chromeHeight = Math.max(0, window.outerHeight - window.innerHeight)
    const targetWidth = panelElement.offsetWidth + chromeWidth
    const targetHeight = panelElement.offsetHeight + chromeHeight
    if (Math.abs(window.outerWidth - targetWidth) > 2 || Math.abs(window.outerHeight - targetHeight) > 2) {
      window.resizeTo(targetWidth, targetHeight)
    }
  }, 60)
}

function copyStylesToDocument(targetDocument) {
  document.querySelectorAll('link[rel="stylesheet"], style').forEach(node => {
    targetDocument.head.appendChild(node.cloneNode(true))
  })
  targetDocument.documentElement.className = document.documentElement.className
  targetDocument.body.className = document.body.className
  targetDocument.body.style.margin = '0'
  targetDocument.body.style.overflow = 'hidden'
  targetDocument.body.style.background = '#111827'
}

function restoreFromPip() {
  const currentPip = pipWindow
  if (currentPip) {
    uninstallShortcutBlocking(currentPip)
    currentPip.removeEventListener('pagehide', restoreFromPip)
    pipWindow = null
  }
  const panelElement = panel.value
  if (panelElement) {
    if (pipPlaceholder?.parentNode) pipPlaceholder.replaceWith(panelElement)
    else if (!document.body.contains(panelElement)) document.body.appendChild(panelElement)
  } else if (pipPlaceholder?.parentNode) {
    pipPlaceholder.remove()
  }
  pipPlaceholder = null
  pinned.value = false
  if (currentPip && !currentPip.closed) currentPip.close()
  nextTick(() => fitStandaloneWindow())
}

async function togglePinned() {
  if (!pipSupported || pinning.value) return
  if (pinned.value) {
    restoreFromPip()
    return
  }
  const panelElement = panel.value
  if (!panelElement) return
  pinning.value = true
  let pip = null
  try {
    pip = await window.documentPictureInPicture.requestWindow({
      width: Math.max(240, Math.min(420, screenSize.value.width || 360)),
      height: Math.max(360, Math.min(780, (screenSize.value.height || 640) + 96)),
    })
    if (!panel.value || pinned.value) {
      if (!pip.closed) pip.close()
      return
    }
    copyStylesToDocument(pip.document)
    pip.document.title = `手机画面${props.device?.serialNumber ? ' · ' + props.device.serialNumber : ''}`
    installShortcutBlocking(pip)
    pipPlaceholder = document.createElement('div')
    pipPlaceholder.className = 'screen-pinned-hint'
    pipPlaceholder.textContent = '手机画面已置顶显示，请在置顶窗口中操作'
    pipPlaceholder.setAttribute('style', 'margin: 160px auto 0; text-align:center; color:#9ca3af; font-size:14px;')
    panelElement.parentNode?.insertBefore(pipPlaceholder, panelElement)
    pip.document.body.appendChild(panelElement)
    pipWindow = pip
    pip.addEventListener('pagehide', restoreFromPip, { once: true })
    pinned.value = true
    nextTick(() => {
      pip.focus()
      panel.value?.focus({ preventScroll: true })
    })
  } catch (error) {
    if (pipWindow) {
      restoreFromPip()
    } else {
      pipPlaceholder?.remove()
      pipPlaceholder = null
      if (pip) {
        uninstallShortcutBlocking(pip)
        if (!pip.closed) pip.close()
      }
    }
    ElMessage.error('无法置顶手机画面')
  } finally {
    pinning.value = false
  }
}

function closeScreen() {
  if (pinned.value) restoreFromPip()
  emit('update:modelValue', false)
}

function setupAsset(file) {
  return import.meta.env.BASE_URL + 'screen-setup/' + file
}

function downloadMacProfile() {
  if (!canDownloadMacProfile) return
  const profile = macProfileTemplate.replace('__SCREENLINK_ORIGIN__', origin)
  const url = URL.createObjectURL(new Blob([profile], { type: 'application/x-apple-aspen-config' }))
  const download = document.createElement('a')
  download.href = url
  download.download = 'GeekWS-Chrome.mobileconfig'
  download.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function needsSetup() {
  if (!/Windows|Macintosh/.test(navigator.userAgent)) return false
  try { return localStorage.getItem(setupKey) !== '1' } catch { return true }
}

function showSetup() {
  disconnect()
  setupVisible.value = true
}

async function checkNetwork() {
  if (checkingNetwork.value || !props.device?.id) return
  checkingNetwork.value = true
  networkResult.value = ''
  const current = { cancel: null }
  networkCheck = current
  let peer
  let timeout
  try {
    const { data } = await api.post('/devices/' + encodeURIComponent(props.device.id) + '/screen-link/check')
    if (networkCheck !== current) return
    const iceServers = data.iceServers
    peer = new RTCPeerConnection({ iceServers: iceServers.length ? [{ urls: iceServers }] : [] })
    let hostIP = false
    let mdns = false
    let serverReflexive = false
    const gathering = new Promise(resolve => {
      current.cancel = resolve
      timeout = window.setTimeout(resolve, 9000)
      peer.onicecandidate = ({ candidate }) => {
        if (!candidate) return resolve()
        if (candidate.type === 'srflx') serverReflexive = true
        if (candidate.type === 'host') {
          const address = candidate.address || candidate.candidate.split(' ')[4] || ''
          if (/\.local\.?$/i.test(address)) mdns = true
          else if (address) hostIP = true
        }
      }
    })
    peer.createDataChannel('ice-check')
    await peer.setLocalDescription(await peer.createOffer())
    await gathering
    if (networkCheck !== current) return
    const local = hostIP ? '已收到本地 IP 候选' : mdns ? '本地候选仍使用 mDNS，请核对 chrome://policy 后重启 Chrome' : '未收到本地候选'
    const stun = !iceServers.length ? '后台未配置 STUN' : serverReflexive ? 'STUN 已返回 srflx 候选' : '未收到 STUN 的 srflx 候选'
    networkResult.value = `${local}。 ${stun}。`
  } catch (error) {
    if (networkCheck === current) networkResult.value = error.message || '检测失败'
  } finally {
    clearTimeout(timeout)
    peer?.close()
    if (networkCheck === current) {
      networkCheck = undefined
      checkingNetwork.value = false
    }
  }
}

function cancelNetworkCheck() {
  const current = networkCheck
  networkCheck = undefined
  current?.cancel?.()
  checkingNetwork.value = false
}

function finishSetup() {
  cancelNetworkCheck()
  try { localStorage.setItem(setupKey, '1') } catch { /* Storage can be disabled. */ }
  setupVisible.value = false
  void connect()
}

function sendControl(event) {
  if (!playing.value) return
  // 优先走设备建立的 screen-control DataChannel，未建立通道时兼容旧的信令转发。
  const channel = session?.controlChannel
  if (channel?.readyState === 'open') {
    if (event.phase === 'move' && channel.bufferedAmount > 64 * 1024) return
    channel.send(JSON.stringify({ type: 'control', ...event }))
    return
  }
  const socket = session?.socket
  if (socket?.readyState !== WebSocket.OPEN) return
  socket.send(JSON.stringify({ type: 'control', ...event }))
}

function syncVideoSize() {
  const element = video.value
  if (!element?.videoWidth || !element?.videoHeight) return
  screenSize.value = { width: element.videoWidth, height: element.videoHeight }
  fitStandaloneWindow()
}

function touchPoint(event, clamp = false) {
  const bounds = video.value?.getBoundingClientRect()
  if (!bounds?.width || !bounds.height || !video.value.videoWidth || !video.value.videoHeight) return null
  const scale = Math.min(bounds.width / video.value.videoWidth, bounds.height / video.value.videoHeight)
  const width = video.value.videoWidth * scale
  const height = video.value.videoHeight * scale
  const x = (event.clientX - bounds.left - (bounds.width - width) / 2) / width
  const y = (event.clientY - bounds.top - (bounds.height - height) / 2) / height
  if (!clamp && (x < 0 || x > 1 || y < 0 || y > 1)) return null
  return { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) }
}

function startTouch(event) {
  if (!playing.value || !event.isPrimary) return
  if (event.button === 2) {
    event.preventDefault()
    sendControl({ action: 'back' })
    return
  }
  if (event.button === 1) {
    event.preventDefault()
    sendControl({ action: 'home' })
    return
  }
  if (event.button !== 0 || touch) return
  const point = touchPoint(event)
  if (!point) return
  event.preventDefault()
  touch = { id: event.pointerId, point, lastSent: 0 }
  sendControl({ action: 'touch', phase: 'down', ...point })
  try {
    event.currentTarget.setPointerCapture(event.pointerId)
  } catch {
    // 非用户手势时捕获会失败，触摸已经发出。
  }
}

function moveTouch(event) {
  if (touch?.id !== event.pointerId) return
  const point = touchPoint(event, true)
  if (!point) return
  touch.point = point
  if (event.timeStamp - touch.lastSent < 16) return
  touch.lastSent = event.timeStamp
  sendControl({ action: 'touch', phase: 'move', ...point })
}

function endTouch(event) {
  if (!touch || (event && touch.id !== event.pointerId)) return
  const point = event?.type === 'pointerup' ? touchPoint(event, true) : touch.point
  sendControl({ action: 'touch', phase: 'up', ...(point || touch.point) })
  touch = null
}

function onWheel(event) {
  if (!playing.value) return
  const point = touchPoint(event)
  if (!point) return
  const dx = Math.max(-1, Math.min(1, event.deltaX / 120))
  const dy = Math.max(-1, Math.min(1, -event.deltaY / 120))
  if (dx === 0 && dy === 0) return
  sendControl({ action: 'scroll', ...point, dx, dy })
}

const status = ref('')
const playing = ref(false)
const failed = ref(false)
let session
let ending = Promise.resolve()

function disconnect() {
  const current = session
  endTouch()
  screenSize.value = { width: 0, height: 0 }
  session = undefined
  playing.value = false
  if (!current) return ending
  clearTimeout(current.timeout)
  current.socket?.close()
  current.controlChannel?.close()
  current.peer?.close()
  current.stream?.getTracks().forEach(track => track.stop())
  if (video.value) video.value.srcObject = null
  if (current.begin) {
    ending = current.begin.then(({ data }) => api.post(current.endpoint + '/end', { sessionId: data.sessionId, ticket: data.ticket })).catch(() => {})
  }
  return ending
}

function fail(current, message) {
  if (session !== current) return
  disconnect()
  status.value = message
  failed.value = true
}

function onPlaying() {
  if (!session?.stream || video.value?.srcObject !== session.stream) return
  syncVideoSize()
  clearTimeout(session.timeout)
  playing.value = true
  nextTick(() => fitStandaloneWindow())
}

async function connect() {
  const previous = disconnect()
  if (!props.modelValue || !props.device?.id) return
  status.value = '正在启动手机投屏…'
  failed.value = false
  const current = { endpoint: '/devices/' + encodeURIComponent(props.device.id) + '/screen-link', pending: [] }
  session = current
  try {
    if (!window.RTCPeerConnection) throw new Error('当前浏览器环境不支持 WebRTC')
    await previous
    if (session !== current) return
    current.begin = api.post(current.endpoint + '/begin')
    const { data } = await current.begin
    if (session !== current) return
    const signaling = new URL('/screenlink', window.location.href)
    signaling.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    signaling.search = new URLSearchParams({ sessionId: data.sessionId, ticket: data.ticket }).toString()
    const socket = new WebSocket(signaling)
    current.socket = socket
    current.timeout = setTimeout(() => fail(current, '等待手机画面超时'), 30000)
    socket.onopen = () => {
      if (session !== current) return
      status.value = '正在等待手机画面…'
    }
    let handling = Promise.resolve()
    socket.onmessage = event => {
      handling = handling.then(() => receive(current, data.iceServers, event.data))
        .catch(() => fail(current, 'WebRTC 信令协商失败'))
    }
    socket.onerror = () => fail(current, '无法连接投屏信令服务')
    socket.onclose = () => fail(current, '投屏信令已断开')
  } catch (error) {
    fail(current, error.message || '启动投屏失败')
  }
}

function openPeer(current, iceServers) {
  const peer = new RTCPeerConnection({ iceServers: iceServers.length ? [{ urls: iceServers }] : [] })
  current.peer = peer
  peer.ondatachannel = ({ channel }) => {
    if (session !== current || channel.label !== controlChannelLabel) {
      if (channel.label === controlChannelLabel) channel.close()
      return
    }
    if (current.controlChannel?.readyState === 'open') {
      channel.close()
      return
    }
    current.controlChannel = channel
    const update = () => {
      if (session !== current || current.controlChannel !== channel) return
      if (channel.readyState === 'closed') current.controlChannel = null
    }
    channel.onclose = update
  }
  peer.onicecandidate = ({ candidate }) => {
    if (candidate && session === current && current.socket.readyState === WebSocket.OPEN) {
      current.socket.send(JSON.stringify({ type: 'candidate', ...candidate.toJSON() }))
    }
  }
  peer.oniceconnectionstatechange = () => {
    if (peer.iceConnectionState === 'failed') fail(current, '无法建立手机画面连接')
  }
  peer.ontrack = ({ streams, track }) => {
    if (session !== current || track.kind !== 'video') return
    current.stream = streams[0] || new MediaStream([track])
    if (video.value) {
      video.value.srcObject = current.stream
      video.value.play().catch(() => fail(current, '无法播放手机画面'))
    }
  }
  return peer
}

async function receive(current, iceServers, payload) {
  if (session !== current || typeof payload !== 'string') return
  const message = JSON.parse(payload)
  if (message.type === 'ping') {
    if (current.socket?.readyState === WebSocket.OPEN) current.socket.send(JSON.stringify({ type: 'pong' }))
  } else if (message.type === 'peer-left' || message.type === 'error') {
    fail(current, message.type === 'peer-left' ? '手机已断开投屏' : message.message || '投屏信令错误')
  } else if (message.type === 'offer' && message.sdp) {
    const peer = current.peer || openPeer(current, iceServers)
    await peer.setRemoteDescription({ type: 'offer', sdp: message.sdp })
    for (const candidate of current.pending.splice(0)) await peer.addIceCandidate(candidate)
    await peer.setLocalDescription(await peer.createAnswer())
    if (session === current && current.socket.readyState === WebSocket.OPEN) {
      current.socket.send(JSON.stringify({ type: 'answer', sdp: peer.localDescription.sdp }))
    }
  } else if (message.type === 'candidate' && message.candidate) {
    const { candidate, sdpMid, sdpMLineIndex } = message
    const ice = { candidate, sdpMid, sdpMLineIndex }
    if (current.peer?.remoteDescription) await current.peer.addIceCandidate(ice)
    else current.pending.push(ice)
  }
}

watch(() => [props.modelValue, props.device?.id], ([visible]) => {
  if (visible && needsSetup()) showSetup()
  else if (visible) {
    setupVisible.value = false
    void connect()
  }
  else {
    cancelNetworkCheck()
    if (pinned.value) restoreFromPip()
    disconnect()
  }
}, { flush: 'post', immediate: true })
onMounted(() => {
  installShortcutBlocking(window)
  window.focus()
  nextTick(() => panel.value?.focus({ preventScroll: true }))
})
onBeforeUnmount(() => {
  disposed = true
  window.clearTimeout(fitTimer)
  uninstallShortcutBlocking(window)
  if (pinned.value) restoreFromPip()
  cancelNetworkCheck()
  disconnect()
})
</script>

<style scoped>
.screen-window {
  position: static;
  box-sizing: border-box;
  width: min(440px, calc(100vw - 24px));
  margin: 0 auto;
  padding: 0 8px 8px;
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  background: var(--el-bg-color);
  box-shadow: var(--el-box-shadow);
}
.screen-window:focus { outline: none; }
.screen-window.pinned {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  margin: 0;
  display: flex;
  flex-direction: column;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}
.screen-header { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; padding: 4px 2px; }
.screen-header :deep(.el-button) { margin-left: 0; }
.screen-header :deep(.el-switch) { height: 24px; }
.screen-header :deep(.el-switch__label) { font-size: 12px; }
.screen-title {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding: 8px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  color: var(--el-text-color-primary);
}
.screen-preview { background: #111827; border-radius: 8px; display: grid; place-items: center; min-height: min(180px, 42vh); }
.screen-preview video { display: block; max-width: none; max-height: none; }
.screen-window.pinned .screen-preview { flex: 1; min-height: 0; overflow: hidden; }
.screen-window.pinned .screen-preview video { width: 100%; height: 100%; max-width: 100%; max-height: 100%; object-fit: contain; }
.screen-setup { padding: 0 8px 8px; font-size: 13px; line-height: 1.5; }
.screen-setup code { overflow-wrap: anywhere; }
.screen-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.screen-actions :deep(.el-button) { margin-left: 0; }
.screen-actions a { color: var(--el-color-primary); }
.screen-controls { padding: 8px 2px 0; }
.screen-preview video.screen-controlling { touch-action: none; cursor: crosshair; user-select: none; }
.screen-status { padding: 16px; color: #e5e7eb; text-align: center; }
</style>
