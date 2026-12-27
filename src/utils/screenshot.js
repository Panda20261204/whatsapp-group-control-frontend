const canvasToBlob = canvas => new Promise((resolve, reject) => {
  canvas.toBlob(blob => {
    if (blob) resolve(blob)
    else reject(new Error('生成截图失败'))
  }, 'image/png')
})

const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const timestamp = () => {
  const now = new Date()
  const pad = value => String(value).padStart(2, '0')
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
}

export const renderElementScreenshot = async element => {
  if (!element) throw new Error('未找到要截图的页面')
  const html2canvas = (await import('html2canvas')).default
  const bodyBackground = window.getComputedStyle(document.body).backgroundColor
  const backgroundColor = bodyBackground && bodyBackground !== 'rgba(0, 0, 0, 0)' ? bodyBackground : '#ffffff'
  const canvas = await html2canvas(element, {
    backgroundColor,
    useCORS: true,
    logging: false,
    scale: Math.min(window.devicePixelRatio || 1, 2),
    scrollX: -window.scrollX,
    scrollY: -window.scrollY,
    windowWidth: document.documentElement.scrollWidth,
    windowHeight: document.documentElement.scrollHeight,
  })
  return canvasToBlob(canvas)
}

export const copyElementScreenshot = async (element, filenamePrefix = '页面截图') => {
  const filename = `${filenamePrefix}-${timestamp()}.png`
  const blobPromise = renderElementScreenshot(element)
  if (!navigator.clipboard?.write || typeof window.ClipboardItem === 'undefined') {
    const blob = await blobPromise
    downloadBlob(blob, filename)
    return { copied: false, downloaded: true }
  }
  try {
    await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blobPromise })])
    return { copied: true, downloaded: false }
  } catch (firstError) {
    const blob = await blobPromise
    try {
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })])
      return { copied: true, downloaded: false }
    } catch (secondError) {
      downloadBlob(blob, filename)
      return { copied: false, downloaded: true }
    }
  }
}
