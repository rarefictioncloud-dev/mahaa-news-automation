// Accepts a Firestore Timestamp, epoch ms, Date, or date string. Returns epoch ms or null.
export function toMillis(v) {
  if (v == null) return null
  if (typeof v === 'number') return v
  if (typeof v.toMillis === 'function') return v.toMillis()
  if (v instanceof Date) return v.getTime()
  if (typeof v.seconds === 'number') return v.seconds * 1000
  const t = Date.parse(v)
  return Number.isNaN(t) ? null : t
}

export function formatDateTime(v) {
  const ms = toMillis(v)
  if (ms == null) return '—'
  return new Date(ms).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
  })
}

// Duration in milliseconds -> "12 min", "3h 40m", "2d 4h"
export function formatDuration(ms) {
  if (ms == null || Number.isNaN(ms)) return '—'
  const m = Math.round(ms / 60000)
  if (m < 1) return '< 1 min'
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  if (h < 24) return r ? `${h}h ${r}m` : `${h}h`
  const d = Math.floor(h / 24)
  return `${d}d ${h % 24}h`
}