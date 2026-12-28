export function canReuseRegistrationNumber(device, now = Date.now()) {
  if (!/^\+?[0-9]+$/.test(String(device?.wsNumber || '').trim())) return false
  const status = String(device?.wsStatus || '').trim().toLowerCase()
  return ['logout', 'logged_out', 'banned', 'pending_review', 'in_review'].includes(status) ||
    (status === 'appealing' && Boolean(device.appealAt) &&
      now - new Date(device.appealAt).getTime() >= 24 * 60 * 60 * 1000)
}
