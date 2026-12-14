<template>
  <Teleport to="body">
    <section v-if="modelValue" ref="panel" class="screen-window" role="dialog" aria-label="实时手机画面"
      :style="position ? { left: position.left + 'px', top: position.top + 'px' } : undefined">
      <header class="screen-header">
        <h2 class="screen-handle" @pointerdown="startDrag" @pointermove="moveDrag"
          @lostpointercapture="drag = null">手机画面 · {{ device?.serialNumber }}</h2>
        <el-button v-if="failed" size="small" type="primary" @click="connect">重新连接</el-button>
        <el-button size="small" @click="emit('update:modelValue', false)">关闭</el-button>
      </header>
      <div class="screen-preview">
        <video v-show="playing" ref="video" autoplay playsinline muted @playing="onPlaying" />
        <div v-if="!playing" class="screen-status" role="status">{{ status }}</div>
      </div>
    </section>
  </Teleport>
</template>

<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import api from '@/api'

const props = defineProps({ modelValue: Boolean, device: Object })
const emit = defineEmits(['update:modelValue'])
const panel = ref(null)
const position = ref(null)
const video = ref(null)
let drag = null

function startDrag(event) {
  if (!event.isPrimary || event.button !== 0) return
  const bounds = panel.value.getBoundingClientRect()
  drag = { left: event.clientX - bounds.left, top: event.clientY - bounds.top }
  event.currentTarget.setPointerCapture(event.pointerId)
}

function moveDrag(event) {
  if (!drag || !event.currentTarget.hasPointerCapture(event.pointerId)) return
  const { offsetWidth, offsetHeight } = panel.value
  position.value = {
    left: Math.max(0, Math.min(event.clientX - drag.left, window.innerWidth - offsetWidth)),
    top: Math.max(0, Math.min(event.clientY - drag.top, window.innerHeight - offsetHeight)),
  }
}
const status = ref('')
const playing = ref(false)
const failed = ref(false)
let session
let ending = Promise.resolve()

function disconnect() {
  const current = session
  session = undefined
  playing.value = false
  if (!current) return ending
  clearTimeout(current.timeout)
  current.socket?.close()
  current.peer?.close()
  current.stream?.getTracks().forEach(track => track.stop())
  if (video.value) video.value.srcObject = null
  if (current.begin) {
    ending = current.begin.then(() => api.post(current.endpoint + '/end')).catch(() => {})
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
  clearTimeout(session.timeout)
  playing.value = true
}

async function connect() {
  const previous = disconnect()
  if (!props.modelValue || !props.device?.id) return
  status.value = '正在启动手机投屏…'
  failed.value = false
  const current = { endpoint: '/devices/' + encodeURIComponent(props.device.id) + '/screen-link', pending: [] }
  const serial = props.device.serialNumber.trim()
  session = current
  try {
    if (!window.RTCPeerConnection) throw new Error('当前浏览器环境不支持 WebRTC')
    await previous
    if (session !== current) return
    current.begin = api.post(current.endpoint + '/begin')
    const { data } = await current.begin
    if (session !== current) return
    const signaling = new URL(data.signalingUrl, window.location.href)
    if (!['ws:', 'wss:'].includes(signaling.protocol) || (location.protocol === 'https:' && signaling.protocol !== 'wss:')) {
      throw new Error('投屏信令地址无效，HTTPS 页面需要使用 WSS')
    }
    const socket = new WebSocket(signaling)
    current.socket = socket
    current.timeout = setTimeout(() => fail(current, '等待手机画面超时'), 30000)
    socket.onopen = () => {
      if (session !== current) return
      status.value = '正在等待手机画面…'
      socket.send(JSON.stringify({ type: 'join', code: serial }))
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
  const peer = new RTCPeerConnection({ iceServers: [{ urls: iceServers }] })
  current.peer = peer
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
  if (message.type === 'peer-left' || message.type === 'error') {
    fail(current, message.type === 'peer-left' ? '手机已断开投屏' : message.message || '投屏信令错误')
  } else if (message.type === 'joined' && !current.peer) {
    openPeer(current, iceServers)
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
  if (visible) void connect()
  else {
    drag = null
    position.value = null
    disconnect()
  }
}, { flush: 'post' })
onBeforeUnmount(disconnect)
</script>

<style scoped>
.screen-window {
  position: fixed;
  z-index: 1900;
  top: max(8px, env(safe-area-inset-top));
  right: 12px;
  box-sizing: border-box;
  width: min(440px, calc(100vw - 24px));
  padding: 0 8px 8px;
  border: 1px solid var(--el-border-color);
  border-radius: 10px;
  background: var(--el-bg-color);
  box-shadow: var(--el-box-shadow);
}
.screen-header { display: flex; align-items: center; gap: 8px; padding: 4px 2px; }
.screen-header :deep(.el-button) { margin-left: 0; }
.screen-handle {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding: 8px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 14px;
  color: var(--el-text-color-primary);
  cursor: grab;
  touch-action: none;
  user-select: none;
}
.screen-handle:active { cursor: grabbing; }
.screen-preview { background: #111827; border-radius: 8px; display: grid; place-items: center; min-height: min(180px, 42vh); }
.screen-preview video { display: block; max-width: 100%; max-height: 58vh; object-fit: contain; }
.screen-status { padding: 16px; color: #e5e7eb; text-align: center; }
</style>
