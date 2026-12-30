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

export const containerOccupancyLabel = container => {
  if (!container?.occupant) return '空闲'
  return container.occupancyLabel || occupantLabel(container.occupant)
}

export const containerOccupancyTitle = container => {
  if (!container?.occupant) return '容器空闲'
  const label = containerOccupancyLabel(container)
  const name = String(container.occupant.taskName || '').trim()
  return name ? `${label}：${name}` : label
}

export const occupiedContainersText = containers => (containers || [])
  .filter(container => container?.occupant)
  .map(container => `${container.containerNumber}（${containerOccupancyLabel(container)}）`)
  .join('、')
