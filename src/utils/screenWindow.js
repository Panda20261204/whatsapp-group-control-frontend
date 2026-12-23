// Request screen details during the click gesture so popup windows can be
// placed on another display when the Window Management API is available.
export function requestScreenDetails() {
  if (typeof window.getScreenDetails !== 'function') return
  if (window.screen && window.screen.isExtended === false) return
  try {
    return window.getScreenDetails()
  } catch (_) {
    return null
  }
}

// Move a popped-up phone-screen window to another display when the browser
// exposes the Window Management API and more than one screen is available.
export function moveScreenWindowToOtherDisplay(screenWindow, screenDetailsPromise) {
  if (!screenWindow || screenWindow.closed || !screenDetailsPromise) return
  screenDetailsPromise.then(details => {
    const screens = details?.screens || []
    if (screens.length < 2 || screenWindow.closed) return
    const target = screens.find(screen => screen !== details.currentScreen) || screens[0]
    if (!target || target === details.currentScreen || screenWindow.closed) return
    const width = Number(screenWindow.outerWidth) || 600
    const height = Number(screenWindow.outerHeight) || 900
    const availWidth = Number(target.availWidth) || 0
    const availHeight = Number(target.availHeight) || 0
    const availLeft = Number(target.availLeft) || 0
    const availTop = Number(target.availTop) || 0
    const left = availLeft + Math.max(0, Math.round((availWidth - width) / 2))
    const top = availTop + Math.max(0, Math.round((availHeight - height) / 2))
    try {
      screenWindow.moveTo(left, top)
      screenWindow.focus()
    } catch (_) {}
  }).catch(() => {})
}
