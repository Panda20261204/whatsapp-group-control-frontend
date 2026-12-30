const occupancyLabels = {
  chat: '互聊任务占用中',
  registration: '注册任务占用中',
  migration: '迁移任务占用中',
  nurture: '养号任务占用中',
  two_factor: '两步认证任务占用中',
  web_link: '网页关联任务占用中'
}

export const occupantLabel = occupant => {
  if (!occupant) return '空闲'
  return occupancyLabels[occupant.taskType] || '任务占用中'
}

const formatContainerTime = value => {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('zh-CN', { hour12: false })
}

export const containerOccupancyLabel = container => {
  if (container?.abnormal) return '容器异常'
  if (!container?.occupant) return '空闲'
  return container.occupancyLabel || occupantLabel(container.occupant)
}

export const containerOccupancyTitle = container => {
  if (container?.abnormal) {
    const parts = ['容器异常']
    if (container.abnormalReason) parts.push(container.abnormalReason)
    const since = formatContainerTime(container.abnormalSince)
    if (since) parts.push(`异常开始：${since}`)
    const lastEvent = formatContainerTime(container.lastEventAt)
    if (lastEvent) parts.push(`最后事件：${lastEvent}`)
    return parts.join('；')
  }
  if (!container?.occupant) return '容器空闲'
  const label = containerOccupancyLabel(container)
  const name = String(container.occupant.taskName || '').trim()
  return name ? `${label}：${name}` : label
}

export const occupiedContainersText = containers => (containers || [])
  .filter(container => container?.occupant)
  .map(container => `${container.containerNumber}（${containerOccupancyLabel(container)}）`)
  .join('、')
