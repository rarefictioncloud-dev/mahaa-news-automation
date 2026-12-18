// events: [{type, at}] where at is epoch ms, oldest first
export function timeSplit(events, now = Date.now()) {
  let active = 0, from = null
  for (const e of events) {
    if (['started','resumed'].includes(e.type)) from = e.at
    if (['paused','submitted'].includes(e.type) && from) { active += e.at - from; from = null }
  }
  if (from) active += now - from
  const end = events.find(e => e.type === 'broadcast')?.at ?? now
  const total = end - events[0].at
  return { active: active/60000, waiting: (total-active)/60000, total: total/60000 }
}
export const fmt = m => m >= 60 ? `${Math.floor(m/60)}h ${Math.round(m%60)}m` : `${Math.round(m)}m`
export const avg = a => a.length ? a.reduce((x,y)=>x+y,0)/a.length : 0