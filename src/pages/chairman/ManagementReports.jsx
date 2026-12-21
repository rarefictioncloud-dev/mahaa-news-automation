import { useEffect, useMemo, useState } from 'react'
import {
  Download, FileText, Calendar, Search, ChevronDown, ChevronLeft, ChevronRight, Users, ListTree,
  User, Printer, Send, Radio, Film, PenLine, ClipboardCheck,
} from 'lucide-react'
import useNews from '../../hooks/useNews'
import { timeSplit } from '../../utils/timeCalculator'
import { STAGES, statusOf } from '../../utils/newsStatus'
import { toMillis } from '../../utils/dateFormatter'
import { videoUrl } from '../../utils/media'

/* ---------- date + time helpers ---------- */

const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const shift = (s, days) => {
  const d = new Date(`${s}T00:00:00`)
  d.setDate(d.getDate() + days)
  return ymd(d)
}
const startMs = s => new Date(`${s}T00:00:00`).getTime()
const endMs = s => new Date(`${s}T23:59:59.999`).getTime()
const longDate = s => new Date(`${s}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const when = ms => (ms
  ? new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
  : '—')

const created = n => toMillis(n.createdAt) ?? 0

// minutes -> "< 1 min", "45 min", "2h 10m"
const dur = m => {
  if (m == null || Number.isNaN(m)) return ''
  if (m < 1) return '< 1 min'
  const v = Math.round(m)
  if (v < 60) return `${v} min`
  return `${Math.floor(v / 60)}h ${String(v % 60).padStart(2, '0')}m`
}

/* ---------- field names (EDIT HERE if a name does not match your news documents) ----------
   Each role lists the fields that hold the person's NAME, tried in order. */

const ROLE_FIELDS = {
  reporter: n => n.employee,
  coordination: n => n.forwardedByName ?? n.reviewedByName,
  desk: n => n.elaboratorName ?? n.elaborator ?? n.textClaimedByName ?? n.assignedToName,
  editor: n => n.editorName ?? n.videoEditorName ?? n.videoClaimedByName,
  broadcaster: n => n.broadcasterName,
}

const ROLE_LABEL = {
  reporter: 'Field reporter',
  coordination: 'Input coordination',
  desk: 'News desk',
  editor: 'Video editing',
  broadcaster: 'Broadcasting',
}
const ROLE_KEYS = Object.keys(ROLE_LABEL)

/* ---------- story helpers ---------- */

const pretty = t => {
  const s = String(t || 'Update').replace(/[_-]+/g, ' ').trim()
  return s.charAt(0).toUpperCase() + s.slice(1)
}
const evTime = e => toMillis(e.at ?? e.time ?? e.timestamp ?? e.createdAt)
const evBy = e => e.byName ?? e.by ?? e.userName ?? e.actorName ?? e.name ?? ''
const evWith = e => e.with ?? e.holder ?? e.toName ?? e.department ?? ''
const evLabel = e => e.label ?? e.title ?? pretty(e.type)
const evNote = e => e.note ?? e.reason ?? e.comment ?? ''

const FINAL = ['Broadcasted', 'Not Selected']
const IN_PRODUCTION_OR_BEYOND = ['In Production', 'NCR', 'Broadcasted']
const REACHED_NCR = ['NCR', 'Broadcasted']

const timeline = (n, now) => {
  const list = (n.events || [])
    .map(e => ({ e, at: evTime(e) }))
    .sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
  const finished = FINAL.includes(n.destination)
  return list.map((x, i) => {
    const next = list[i + 1]
    let minutes = null
    let waiting = false
    if (x.at != null && next?.at != null) minutes = (next.at - x.at) / 60000
    else if (x.at != null && !next && !finished) { minutes = (now - x.at) / 60000; waiting = true }
    return { ...x, label: evLabel(x.e), by: evBy(x.e), with: evWith(x.e), note: evNote(x.e), minutes, waiting }
  })
}

const people = n => [
  ['Sent by', n.employee],
  ['Department', n.department],
  ['Forwarded by', n.forwardedByName],
  ['Reviewed by', n.reviewedByName],
  ['Elaborator', n.elaboratorName ?? n.elaborator],
  ['Video editor', n.editorName ?? n.videoEditorName],
  ['Broadcaster', n.broadcasterName],
].filter(([, v]) => v)

const everyone = (n, steps) => {
  const names = new Set([...people(n).filter(([k]) => k !== 'Department').map(([, v]) => v), ...steps.map(s => s.by)])
  names.delete('')
  return [...names]
}

const statusLabel = n => {
  try { return statusOf(n)?.label || STAGES[n.stage] || '–' } catch { return STAGES[n.stage] ?? '–' }
}

/* ---------- per-person helpers ---------- */

const norm = s => String(s || '').trim().toLowerCase()

const textDone = n => n.textStatus === 'Ready' || REACHED_NCR.includes(n.destination)
const videoDone = n => n.videoStatus === 'Ready' || (REACHED_NCR.includes(n.destination) && n.videoStatus && n.videoStatus !== 'None')

const avg = arr => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null)
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—')

// Build one record per person from the stories of the selected day
const buildPeople = all => {
  const map = new Map()
  const get = name => {
    const key = norm(name)
    if (!map.has(key)) {
      map.set(key, {
        key, name: String(name).trim(), roles: new Set(), stories: new Map(), resp: [],
        submitted: 0, selected: 0, notSelected: 0, reachedNcr: 0, broadcastedOwn: 0,
        reviewed: 0, sentProd: 0, rejected: 0,
        textTasks: 0, textDone: 0, videoTasks: 0, videoDone: 0, broadcastedBy: 0, actions: 0,
      })
    }
    return map.get(key)
  }
  const touch = (p, row, role) => {
    const entry = p.stories.get(row.n.id) || { row, roles: new Set() }
    entry.roles.add(role)
    p.stories.set(row.n.id, entry)
    p.roles.add(role)
  }

  all.forEach(row => {
    const { n, steps } = row
    const dest = n.destination

    const rep = ROLE_FIELDS.reporter(n)
    if (rep) {
      const p = get(rep); touch(p, row, 'reporter')
      p.submitted += 1
      if (IN_PRODUCTION_OR_BEYOND.includes(dest)) p.selected += 1
      if (dest === 'Not Selected') p.notSelected += 1
      if (REACHED_NCR.includes(dest)) p.reachedNcr += 1
      if (dest === 'Broadcasted') p.broadcastedOwn += 1
    }

    const coord = ROLE_FIELDS.coordination(n)
    if (coord) {
      const p = get(coord); touch(p, row, 'coordination')
      p.reviewed += 1
      if (IN_PRODUCTION_OR_BEYOND.includes(dest)) p.sentProd += 1
      if (dest === 'Not Selected') p.rejected += 1
    }

    const desk = ROLE_FIELDS.desk(n)
    if (desk) {
      const p = get(desk); touch(p, row, 'desk')
      p.textTasks += 1
      if (textDone(n)) p.textDone += 1
    }

    const ed = ROLE_FIELDS.editor(n)
    if (ed) {
      const p = get(ed); touch(p, row, 'editor')
      p.videoTasks += 1
      if (videoDone(n)) p.videoDone += 1
    }

    const bc = ROLE_FIELDS.broadcaster(n)
    if (bc) {
      const p = get(bc); touch(p, row, 'broadcaster')
      if (dest === 'Broadcasted') p.broadcastedBy += 1
    }

    // response time = time from the previous step to this person's own action
    steps.forEach((s, i) => {
      if (!s.by) return
      const p = get(s.by)
      p.actions += 1
      if (!p.stories.has(n.id)) { p.stories.set(n.id, { row, roles: new Set() }) }
      if (i > 0 && s.at != null && steps[i - 1].at != null) {
        const d = (s.at - steps[i - 1].at) / 60000
        if (d >= 0) p.resp.push(d)
      }
    })
  })

  return [...map.values()]
    .map(p => ({ ...p, avgResp: avg(p.resp), storyCount: p.stories.size }))
    .sort((a, b) => b.storyCount - a.storyCount || a.name.localeCompare(b.name))
}

// the numbers shown for a person depend on the roles they worked in
const metricsFor = p => {
  const m = []
  if (p.roles.has('reporter')) {
    m.push(['Stories submitted', p.submitted])
    m.push(['Selected for production', `${p.selected} (${pct(p.selected, p.submitted)})`])
    m.push(['Not selected', p.notSelected])
    m.push(['Reached NCR', p.reachedNcr])
    m.push(['Broadcast', `${p.broadcastedOwn} (${pct(p.broadcastedOwn, p.submitted)})`])
  }
  if (p.roles.has('coordination')) {
    m.push(['Stories reviewed', p.reviewed])
    m.push(['Sent to production', `${p.sentProd} (${pct(p.sentProd, p.reviewed)})`])
    m.push(['Not selected', p.rejected])
  }
  if (p.roles.has('desk')) {
    m.push(['Text tasks', p.textTasks])
    m.push(['Text completed', `${p.textDone} (${pct(p.textDone, p.textTasks)})`])
  }
  if (p.roles.has('editor')) {
    m.push(['Video tasks', p.videoTasks])
    m.push(['Videos completed', `${p.videoDone} (${pct(p.videoDone, p.videoTasks)})`])
  }
  if (p.roles.has('broadcaster')) {
    m.push(['Stories broadcast', p.broadcastedBy])
  }
  m.push(['Steps recorded', p.actions])
  m.push(['Avg response time', p.avgResp != null ? dur(p.avgResp) : '—'])
  m.push(['Stories involved', p.storyCount])
  return m
}

const roleText = p => (p.roles.size ? ROLE_KEYS.filter(k => p.roles.has(k)).map(k => ROLE_LABEL[k]).join(', ') : 'Team member')

/* ---------- csv + print ---------- */

const csvCell = v => `"${String(v ?? '').replace(/"/g, '""')}"`
const saveCsv = (rows, file) => {
  const csv = rows.map(r => r.map(csvCell).join(',')).join('\n')
  // BOM so Excel reads Telugu and other non-English text correctly
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
  a.download = file
  a.click()
  URL.revokeObjectURL(a.href)
}

const safeName = s => String(s).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'person'

const personStoryRows = p => [...p.stories.values()]
  .sort((a, b) => created(b.row.n) - created(a.row.n))

const downloadPerson = (p, day) => {
  const top = [
    ['Mahaa News – individual report'],
    ['Name', p.name],
    ['Role(s)', roleText(p)],
    ['Date', longDate(day)],
    [],
    ...metricsFor(p).map(([k, v]) => [k, v]),
    [],
  ]
  const header = ['Story ID', 'Story', 'Role in story', 'Status', 'Started', 'Sent by', 'Forwarded by', 'Elaborator', 'Video editor', 'Broadcaster']
  const body = personStoryRows(p).map(({ row, roles }) => {
    const { n, status } = row
    return [
      n.id, n.title, [...roles].map(r => ROLE_LABEL[r]).join(' / ') || 'Step recorded', status, when(created(n)),
      n.employee, n.forwardedByName ?? n.reviewedByName, n.elaboratorName ?? n.elaborator,
      n.editorName ?? n.videoEditorName, n.broadcasterName,
    ]
  })
  saveCsv([...top, header, ...body], `mahaa-report-${safeName(p.name)}-${day}.csv`)
}

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

const printPerson = (p, day) => {
  const w = window.open('', '_blank')
  if (!w) { alert('Allow pop-ups to print this report.'); return }
  const metrics = metricsFor(p).map(([k, v]) => `<div class="m"><b>${esc(v)}</b><span>${esc(k)}</span></div>`).join('')
  const stories = personStoryRows(p).map(({ row, roles }) => `
    <tr>
      <td>${esc(row.n.title)}</td>
      <td>${esc([...roles].map(r => ROLE_LABEL[r]).join(' / ') || 'Step recorded')}</td>
      <td>${esc(row.status)}</td>
      <td>${esc(when(created(row.n)))}</td>
    </tr>`).join('')
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(p.name)} – report</title>
    <style>
      body{font-family:-apple-system,"Segoe UI",system-ui,sans-serif;margin:28px;color:#111}
      h1{margin:0 0 2px;font-size:22px} .sub{color:#555;font-size:13px;margin-bottom:18px}
      .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:20px}
      .m{border:1px solid #ddd;border-radius:8px;padding:8px 10px}
      .m b{display:block;font-size:18px} .m span{font-size:11px;color:#555}
      table{width:100%;border-collapse:collapse;font-size:12px}
      th,td{border-bottom:1px solid #e3e3e3;padding:6px 8px;text-align:left;vertical-align:top}
      th{background:#f5f5f5;font-size:11px;text-transform:uppercase;letter-spacing:.04em}
    </style></head><body>
    <h1>${esc(p.name)}</h1>
    <div class="sub">${esc(roleText(p))} · ${esc(longDate(day))} · generated ${esc(new Date().toLocaleString('en-IN'))}</div>
    <div class="grid">${metrics}</div>
    <table><thead><tr><th>Story</th><th>Role</th><th>Status</th><th>Started</th></tr></thead><tbody>${stories}</tbody></table>
    <script>window.onload=function(){window.print()}<\/script>
    </body></html>`)
  w.document.close()
}

/* ---------- style system ----------
   Page          #FFFFFF
   Label         #1C1C1E   (iOS primary text)
   Secondary     #8E8E93   (iOS secondary text)
   Fill          #F2F2F7   (iOS grouped fill, used for controls)
   Brand red     #C8102E   (primary actions, selected, links, timeline)
*/

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif'

const PANEL = 'rounded-[22px] border border-black/[0.05] bg-white shadow-[0_1px_2px_rgba(20,20,40,0.04),0_10px_30px_rgba(20,20,40,0.07)]'
const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]'
const BTN = `inline-flex h-8 items-center justify-center gap-1.5 rounded-full bg-[#F2F2F7] px-3 text-[13px] font-semibold text-[#1C1C1E] transition hover:bg-[#E9E9EF] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#F2F2F7] ${FOCUS}`
const BTN_ON = `inline-flex h-8 items-center justify-center gap-1.5 rounded-full bg-[#FDECEE] px-3 text-[13px] font-semibold text-[#C8102E] ring-1 ring-[#C8102E]/40 transition active:scale-95 ${FOCUS}`
const BTN_RED = `inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-[#E0183A] to-[#B30E29] px-3.5 text-[13px] font-semibold text-white shadow-[0_4px_12px_rgba(200,16,46,0.35)] transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none ${FOCUS}`
const DATE_BOX = 'flex h-8 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#FDECEE] px-3 focus-within:ring-2 focus-within:ring-[#C8102E] sm:flex-none'
const DATE_INPUT = 'min-w-0 flex-1 bg-transparent text-base font-semibold text-[#1C1C1E] outline-none [color-scheme:light] sm:text-[13px]'
const COLS = 'md:grid-cols-[minmax(0,2.2fr)_minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,0.9fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_1.25rem]'
const PCOLS = 'md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_minmax(0,1fr)_1.25rem]'

const ROLE_ICON = {
  reporter: Send, coordination: ClipboardCheck, desk: PenLine, editor: Film, broadcaster: Radio,
}

// status pill colour follows where the story is
const DEST_TINT = {
  Received: '#FF9F0A',
  'In Production': '#0A84FF',
  NCR: '#AF52DE',
  Broadcasted: '#30B158',
  'Not Selected': '#FF3B30',
}
const pillStyle = n => {
  const c = DEST_TINT[n.destination] || '#8E8E93'
  return { color: c, background: `${c}1A` }
}

// iOS app-icon style tile
function IconTile({ icon: Icon, color }) {
  return (
    <span
      className="grid h-8 w-8 shrink-0 place-items-center rounded-[11px] text-white"
      style={{
        background: `linear-gradient(160deg, ${color}, ${color}cc)`,
        boxShadow: `inset 0 1px 0 rgba(255,255,255,0.35), 0 4px 10px ${color}40`,
      }}
    >
      <Icon size={15} strokeWidth={2.2} />
    </span>
  )
}

function Field({ label, children }) {
  if (children == null || children === '') return null
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-semibold text-[#8E8E93]">{label}</p>
      <div className="mt-0.5 text-[13px] font-medium leading-snug text-[#1C1C1E] [overflow-wrap:anywhere] sm:text-[14px]">{children}</div>
    </div>
  )
}

function StoryDetail({ n, steps }) {
  const original = videoUrl(n.video)
  const edited = videoUrl(n.editedVideo)
  const involved = everyone(n, steps)
  const link = `text-[#C8102E] underline underline-offset-2 hover:text-[#8F0B20] ${FOCUS}`

  return (
    <div className="grid gap-5 border-t border-black/[0.06] bg-[#FAFAFC] px-4 py-4 lg:grid-cols-2">
      {/* Left: the story and the people */}
      <div className="space-y-3.5">
        <Field label="Details"><span className="whitespace-pre-wrap">{n.details || '—'}</span></Field>

        <div className="grid grid-cols-2 gap-3.5">
          <Field label="Source">{n.source}{n.sourceOther ? ` (${n.sourceOther})` : ''}</Field>
          <Field label="News type">{n.newsType}</Field>
          {people(n).map(([k, v]) => <Field key={k} label={k}>{v}</Field>)}
        </div>

        {n.elaborated && <Field label="Elaborated version"><span className="whitespace-pre-wrap">{n.elaborated}</span></Field>}

        {involved.length > 0 && (
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8E8E93]">
              <Users size={12} /> Everyone involved
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {involved.map(name => (
                <span key={name} className="rounded-full bg-[#F2F2F7] px-2.5 py-1 text-[11px] font-semibold text-[#3A3A3C] sm:text-[12px]">{name}</span>
              ))}
            </div>
          </div>
        )}

        {(original || edited) && (
          <div className="flex flex-wrap gap-4 text-[13px] font-semibold">
            {original && <a href={original} target="_blank" rel="noreferrer" className={link}>Open source video</a>}
            {edited && <a href={edited} target="_blank" rel="noreferrer" className={link}>Open edited video</a>}
          </div>
        )}
      </div>

      {/* Right: the timeline */}
      <div>
        <p className="flex items-center gap-1.5 text-[11px] font-semibold text-[#8E8E93]">
          <ListTree size={12} /> Timeline
        </p>
        {!steps.length ? (
          <p className="mt-2 text-[12px] text-[#8E8E93]">No steps recorded for this story yet.</p>
        ) : (
          <ol className="mt-2 space-y-0 rounded-2xl border border-black/[0.06] bg-white p-3.5 shadow-[0_1px_2px_rgba(20,20,40,0.04)]">
            {steps.map((s, i) => (
              <li key={i} className="relative pb-3.5 pl-5 last:pb-0">
                {i < steps.length - 1 && <span aria-hidden="true" className="absolute left-[4px] top-3 h-full w-px bg-black/10" />}
                <span aria-hidden="true" className="absolute left-0 top-[5px] h-[9px] w-[9px] rounded-full bg-[#C8102E] ring-2 ring-[#C8102E]/20" />
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-[13px] font-semibold leading-snug text-[#1C1C1E] [overflow-wrap:anywhere] sm:text-[14px]">
                    {s.label}
                    {s.by && <span className="font-normal text-[#8E8E93]"> · {s.by}</span>}
                  </p>
                  <span className="shrink-0 text-[11px] tabular-nums text-[#8E8E93] sm:text-[12px]">{when(s.at)}</span>
                </div>
                {s.note && <p className="mt-0.5 text-[11px] italic text-[#8E8E93] [overflow-wrap:anywhere] sm:text-[12px]">“{s.note}”</p>}
                {s.minutes != null && (
                  <p className="mt-0.5 text-[11px] text-[#8E8E93] sm:text-[12px]">
                    {dur(s.minutes)}
                    {s.with ? ` · with ${s.with}` : ''}
                    {s.waiting ? ' (still waiting)' : ''}
                  </p>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  )
}

/* ---------- individual report (expanded person) ---------- */

function PersonDetail({ p, day }) {
  const [openStory, setOpenStory] = useState('')
  const list = personStoryRows(p)
  const shownStories = list.slice(0, 50)
  const metrics = metricsFor(p)

  return (
    <div className="space-y-3 border-t border-black/[0.06] bg-[#FAFAFC] px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12px] text-[#8E8E93]">{roleText(p)} · {longDate(day)}</p>
        <div className="flex gap-1.5">
          <button onClick={() => printPerson(p, day)} className={BTN}><Printer size={15} /> Print</button>
          <button onClick={() => downloadPerson(p, day)} className={BTN_RED}><Download size={15} /> CSV</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {metrics.map(([k, v]) => (
          <div key={k} className="rounded-2xl border border-black/[0.05] bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(20,20,40,0.04)]">
            <p className="text-[18px] font-bold leading-none tracking-[-0.03em] tabular-nums text-[#1C1C1E] sm:text-[20px]">{v}</p>
            <p className="mt-1.5 text-[11px] font-semibold text-[#8E8E93]">{k}</p>
          </div>
        ))}
      </div>

      <div>
        <p className="text-[11px] font-semibold text-[#8E8E93]">
          Stories ({list.length}){list.length > shownStories.length ? ` · showing newest ${shownStories.length}, CSV has all` : ''}
        </p>
        <ul className="mt-1.5 divide-y divide-black/[0.06] overflow-hidden rounded-2xl border border-black/[0.06] bg-white">
          {shownStories.map(({ row, roles }) => {
            const { n, steps, status } = row
            const isOpen = openStory === n.id
            return (
              <li key={n.id}>
                <button
                  onClick={() => setOpenStory(isOpen ? '' : n.id)} aria-expanded={isOpen}
                  className={`flex w-full items-center gap-2 px-3 py-2.5 text-left transition hover:bg-[#F7F7FA] ${FOCUS}`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold text-[#1C1C1E]" title={n.title}>{n.title}</span>
                    <span className="block truncate text-[11px] text-[#8E8E93]">
                      {[...roles].map(r => ROLE_LABEL[r]).join(' / ') || 'Step recorded'} · {when(created(n))}
                    </span>
                  </span>
                  <span className="whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold" style={pillStyle(n)}>{status}</span>
                  <ChevronDown size={15} className={`shrink-0 text-[#C7C7CC] transition ${isOpen ? 'rotate-180 text-[#C8102E]' : ''}`} />
                </button>
                {isOpen && <StoryDetail n={n} steps={steps} />}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

export default function ManagementReports() {
  const news = useNews()
  const today = ymd(new Date())

  // a minute tick keeps "time in stage" and "still waiting" fresh
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(t)
  }, [])

  // one single day
  const [day, setDay] = useState(today)
  const isToday = day === today
  // an empty or future date is ignored, so the page always shows a real day up to today
  const changeDay = v => { if (v && v <= today) setDay(v) }

  const [query, setQuery] = useState('')
  const [open, setOpen] = useState('')
  const [view, setView] = useState('people') // 'people' | 'stories'
  const [roleFilter, setRoleFilter] = useState('all')
  const [openPerson, setOpenPerson] = useState('')

  // every story of the selected day (not narrowed by the search box)
  const all = useMemo(() => {
    const lo = startMs(day)
    const hi = endMs(day)
    return (news || [])
      .filter(n => created(n) >= lo && created(n) <= hi)
      .sort((x, y) => created(y) - created(x))
      .map(n => {
        const t = timeSplit(n.events || [])
        const steps = timeline(n, now)
        const last = steps[steps.length - 1]
        const finished = FINAL.includes(n.destination)
        const holder = !finished && last ? (last.with || n.assignedToName || n.broadcasterName || '') : ''
        const inStage = !finished && last?.at != null ? (now - last.at) / 60000 : null
        return { n, steps, active: t.active || 0, waiting: t.waiting || 0, holder, inStage, status: statusLabel(n) }
      })
  }, [news, day, now])

  // story view: narrowed by the search box
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return all
    return all.filter(({ n }) => [n.title, n.employee, n.department, n.source, n.forwardedByName, n.reviewedByName, n.elaboratorName, n.editorName, n.broadcasterName]
      .some(v => String(v || '').toLowerCase().includes(q)))
  }, [all, query])

  // people view: one record per person, search matches the name
  const peopleAll = useMemo(() => buildPeople(all), [all])
  const peopleRows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return peopleAll
      .filter(p => roleFilter === 'all' || p.roles.has(roleFilter))
      .filter(p => !q || p.name.toLowerCase().includes(q))
  }, [peopleAll, query, roleFilter])

  const downloadSummary = () => {
    const header = ['ID', 'Story', 'Source', 'News type', 'Started', 'Sent by', 'Department', 'Forwarded by', 'Reviewed by',
      'Elaborator', 'Video editor', 'Broadcaster', 'Status', 'Active min', 'Waiting min', 'Total min']
    const body = rows.map(({ n, active, waiting, status }) => [
      n.id, n.title, n.source, n.newsType, when(created(n)), n.employee, n.department, n.forwardedByName, n.reviewedByName,
      n.elaboratorName ?? n.elaborator, n.editorName ?? n.videoEditorName, n.broadcasterName, status,
      Math.round(active), Math.round(waiting), Math.round(active + waiting),
    ])
    saveCsv([header, ...body], `mahaa-news-summary-${day}.csv`)
  }

  // one line for every step of every story: who did what, when, and how long it then waited
  const downloadDetailed = () => {
    const header = ['Story ID', 'Story', 'Status', 'Sent by', 'Step', 'Done by', 'Time', 'Minutes until next step', 'With', 'Note']
    const body = []
    rows.forEach(({ n, steps, status }) => {
      if (!steps.length) body.push([n.id, n.title, status, n.employee, '', '', '', '', '', ''])
      steps.forEach(s => body.push([
        n.id, n.title, status, n.employee, s.label, s.by, when(s.at),
        s.minutes != null ? Math.round(s.minutes) : '', s.with, s.note,
      ]))
    })
    saveCsv([header, ...body], `mahaa-news-detailed-report-${day}.csv`)
  }

  // one line per person with all their numbers
  const downloadPeople = () => {
    const header = ['Name', 'Role(s)', 'Submitted', 'Selected', 'Not selected (as reporter)', 'Reached NCR', 'Broadcast (as reporter)',
      'Reviewed', 'Sent to production', 'Not selected (as reviewer)', 'Text tasks', 'Text completed', 'Video tasks', 'Videos completed',
      'Stories broadcast', 'Steps recorded', 'Avg response min', 'Stories involved']
    const body = peopleRows.map(p => [
      p.name, roleText(p), p.submitted, p.selected, p.notSelected, p.reachedNcr, p.broadcastedOwn,
      p.reviewed, p.sentProd, p.rejected, p.textTasks, p.textDone, p.videoTasks, p.videoDone,
      p.broadcastedBy, p.actions, p.avgResp != null ? Math.round(p.avgResp) : '', p.storyCount,
    ])
    saveCsv([[`Date: ${longDate(day)}`], header, ...body], `mahaa-people-report-${day}.csv`)
  }

  const shown = rows.slice(0, 100)
  const headline = p => {
    if (p.roles.has('reporter') && p.submitted) return `${p.submitted} submitted · ${p.broadcastedOwn} broadcast`
    if (p.roles.has('coordination') && p.reviewed) return `${p.reviewed} reviewed · ${p.sentProd} to production`
    if (p.roles.has('desk') && p.textTasks) return `${p.textDone}/${p.textTasks} text done`
    if (p.roles.has('editor') && p.videoTasks) return `${p.videoDone}/${p.videoTasks} videos done`
    if (p.roles.has('broadcaster') && p.broadcastedBy) return `${p.broadcastedBy} broadcast`
    return `${p.actions} steps recorded`
  }

  return (
    <div
      className="relative min-w-0 overflow-hidden rounded-3xl bg-white p-3 text-[#1C1C1E] sm:p-5 xl:p-6"
      style={{ fontFamily: FONT }}
    >
      <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-[26px] font-bold leading-[1.1] tracking-[-0.035em] text-[#1C1C1E] sm:text-[34px]">Management reports</h1>
            <p className="mt-1 text-[13px] text-[#8E8E93] [overflow-wrap:anywhere]">
              {isToday ? 'Today · ' : ''}{longDate(day)} · {all.length} {all.length === 1 ? 'story' : 'stories'} · {peopleAll.length} {peopleAll.length === 1 ? 'person' : 'people'}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {view === 'people' ? (
              <button onClick={downloadPeople} disabled={!peopleRows.length} className={BTN_RED}>
                <Download size={15} /> People CSV
              </button>
            ) : (
              <>
                <button onClick={downloadSummary} disabled={!rows.length} className={BTN}>
                  <Download size={15} /> Summary CSV
                </button>
                <button onClick={downloadDetailed} disabled={!rows.length} className={BTN_RED}>
                  <Download size={15} /> Detailed CSV
                </button>
              </>
            )}
          </div>
        </header>

        {/* View switch + date + search */}
        <section className={`${PANEL} space-y-2 p-2.5 sm:p-3`} aria-label="Controls">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Report view">
            <button onClick={() => setView('people')} aria-pressed={view === 'people'} className={view === 'people' ? BTN_ON : BTN}>
              <User size={15} /> By person
            </button>
            <button onClick={() => setView('stories')} aria-pressed={view === 'stories'} className={view === 'stories' ? BTN_ON : BTN}>
              <FileText size={15} /> By story
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button onClick={() => changeDay(shift(day, -1))} className={BTN} aria-label="Previous day">
              <ChevronLeft size={14} /> <span className="hidden sm:inline">Previous</span>
            </button>

            <label className={DATE_BOX}>
              <Calendar size={14} className="shrink-0 text-[#C8102E]" />
              <input type="date" value={day} max={today} aria-label="Date" onChange={e => changeDay(e.target.value)} className={DATE_INPUT} />
            </label>

            {!isToday && (
              <button onClick={() => changeDay(shift(day, 1))} className={BTN} aria-label="Next day">
                <span className="hidden sm:inline">Next</span> <ChevronRight size={14} />
              </button>
            )}

            <label className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#F2F2F7] px-3 focus-within:ring-2 focus-within:ring-[#C8102E] sm:min-w-[14rem]">
              <Search size={14} className="shrink-0 text-[#8E8E93]" />
              <input
                value={query} onChange={e => setQuery(e.target.value)}
                placeholder={view === 'people' ? 'Search person' : 'Search story or name'}
                aria-label={view === 'people' ? 'Search people' : 'Search stories'}
                className="min-w-0 flex-1 bg-transparent text-base text-[#1C1C1E] outline-none placeholder:text-[#8E8E93] sm:text-[13px]"
              />
            </label>
          </div>
        </section>

        {/* PEOPLE */}
        {view === 'people' && (
          <section className={`${PANEL} overflow-hidden`} aria-label="Individual reports">
            <div className="flex flex-wrap items-center gap-2.5 px-4 py-3">
              <IconTile icon={User} color="#FF3B30" />
              <h2 className="min-w-0 truncate text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E]">Individual reports</h2>
              <span className="rounded-full bg-[#F2F2F7] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#3A3A3C]">{peopleRows.length}</span>
            </div>

            <div className="flex flex-wrap gap-1.5 px-4 pb-3">
              <button onClick={() => setRoleFilter('all')} aria-pressed={roleFilter === 'all'} className={roleFilter === 'all' ? BTN_ON : BTN}>All roles</button>
              {ROLE_KEYS.map(k => {
                const Icon = ROLE_ICON[k]
                return (
                  <button key={k} onClick={() => setRoleFilter(k)} aria-pressed={roleFilter === k} className={roleFilter === k ? BTN_ON : BTN}>
                    <Icon size={14} /> {ROLE_LABEL[k]}
                  </button>
                )
              })}
            </div>

            {!peopleRows.length ? (
              <div className="flex flex-col items-center gap-1 border-t border-black/[0.06] px-4 py-8 text-center">
                <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
                  <Users size={18} strokeWidth={1.8} />
                </span>
                <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1C1E]">No people found</p>
                <p className="text-[13px] text-[#8E8E93]">Try a different date, role or search. If stories exist but nobody shows, the name fields in ROLE_FIELDS may not match your data.</p>
              </div>
            ) : (
              <div className="border-t border-black/[0.06]">
                <div className={`hidden gap-3 bg-[#FAFAFC] px-4 py-2 text-[11px] font-semibold text-[#8E8E93] md:grid ${PCOLS}`}>
                  <span>Name</span><span>Role</span><span>Stories</span><span>Steps</span><span>Avg response</span><span />
                </div>
                <ul className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
                  {peopleRows.map(p => {
                    const isOpen = openPerson === p.key
                    return (
                      <li key={p.key}>
                        <button
                          onClick={() => setOpenPerson(isOpen ? '' : p.key)} aria-expanded={isOpen}
                          className={`grid w-full items-center gap-x-3 gap-y-1 px-4 py-3 text-left transition hover:bg-[#F7F7FA] ${PCOLS} ${FOCUS}`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold tracking-[-0.01em] text-[#1C1C1E] sm:text-[14px]" title={p.name}>{p.name}</span>
                            <span className="block truncate text-[11px] text-[#8E8E93]">{headline(p)}</span>
                          </span>
                          <span className="min-w-0 truncate text-[12px] text-[#3A3A3C] sm:text-[13px]">{roleText(p)}</span>
                          <span className="min-w-0 truncate text-[12px] tabular-nums text-[#3A3A3C] sm:text-[13px]"><span className="text-[#8E8E93] md:hidden">Stories </span>{p.storyCount}</span>
                          <span className="min-w-0 truncate text-[12px] tabular-nums text-[#3A3A3C] sm:text-[13px]"><span className="text-[#8E8E93] md:hidden">Steps </span>{p.actions}</span>
                          <span className="min-w-0 truncate text-[12px] tabular-nums text-[#3A3A3C] sm:text-[13px]"><span className="text-[#8E8E93] md:hidden">Avg response </span>{p.avgResp != null ? dur(p.avgResp) : '—'}</span>
                          <ChevronDown size={16} className={`hidden text-[#C7C7CC] transition md:block ${isOpen ? 'rotate-180 text-[#C8102E]' : ''}`} />
                        </button>
                        {isOpen && <PersonDetail p={p} day={day} />}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
            <p className="border-t border-black/[0.06] px-4 py-2.5 text-[11px] text-[#8E8E93]">
              Avg response = time from the previous step to this person’s own step.
            </p>
          </section>
        )}

        {/* STORIES */}
        {view === 'stories' && (
          <section className={`${PANEL} overflow-hidden`} aria-label="Story report">
            <div className="flex items-center gap-2.5 px-4 py-3">
              <IconTile icon={FileText} color="#0A84FF" />
              <h2 className="min-w-0 truncate text-[16px] font-bold tracking-[-0.02em] text-[#1C1C1E]">Story report</h2>
              <span className="rounded-full bg-[#F2F2F7] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#3A3A3C]">{rows.length}</span>
              {rows.length > shown.length && (
                <span className="ml-auto text-[11px] text-[#8E8E93]">Showing newest {shown.length}, CSV has all</span>
              )}
            </div>

            {!rows.length ? (
              <div className="flex flex-col items-center gap-1 border-t border-black/[0.06] px-4 py-8 text-center">
                <span className="mb-1 grid h-10 w-10 place-items-center rounded-full bg-[#F2F2F7] text-[#8E8E93]">
                  <FileText size={18} strokeWidth={1.8} />
                </span>
                <p className="text-[15px] font-semibold tracking-[-0.01em] text-[#1C1C1E]">No stories found</p>
                <p className="text-[13px] text-[#8E8E93]">Try a different date or search.</p>
              </div>
            ) : (
              <div className="border-t border-black/[0.06]">
                {/* column titles (desktop) */}
                <div className={`hidden gap-3 bg-[#FAFAFC] px-4 py-2 text-[11px] font-semibold text-[#8E8E93] md:grid ${COLS}`}>
                  <span>Story</span><span>Sent by</span><span>With now</span><span>Time in stage</span><span>Started</span><span>Status</span><span />
                </div>

                <ul className="divide-y divide-black/[0.06] border-t border-black/[0.06]">
                  {shown.map(({ n, steps, holder, inStage, status }) => {
                    const isOpen = open === n.id
                    const breaking = /breaking/i.test(n.newsType || '')
                    return (
                      <li key={n.id} className={breaking ? 'bg-[#FF3B30]/[0.06]' : ''}>
                        <button
                          onClick={() => setOpen(isOpen ? '' : n.id)} aria-expanded={isOpen}
                          className={`grid w-full items-center gap-x-3 gap-y-1.5 px-4 py-3 text-left transition hover:bg-[#F7F7FA] ${COLS} ${FOCUS}`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold leading-snug tracking-[-0.01em] text-[#1C1C1E] sm:text-[14px]" title={n.title}>{n.title}</span>
                            <span className={`block text-[11px] font-semibold ${breaking ? 'text-[#C8102E]' : 'text-[#8E8E93]'}`}>
                              {breaking ? 'Breaking news' : (n.newsType || 'Regular')}
                            </span>
                          </span>
                          <span className="min-w-0 truncate text-[12px] text-[#3A3A3C] sm:text-[13px]"><span className="text-[#8E8E93] md:hidden">Sent by </span>{n.employee || '—'}</span>
                          <span className="min-w-0 truncate text-[12px] text-[#3A3A3C] sm:text-[13px]"><span className="text-[#8E8E93] md:hidden">With now </span>{holder || '—'}</span>
                          <span className="min-w-0 truncate text-[12px] tabular-nums text-[#3A3A3C] sm:text-[13px]"><span className="text-[#8E8E93] md:hidden">In stage </span>{inStage != null ? dur(inStage) : '—'}</span>
                          <span className="min-w-0 truncate text-[12px] tabular-nums text-[#3A3A3C] sm:text-[13px]">{when(created(n))}</span>
                          <span>
                            <span className="whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold" style={pillStyle(n)}>{status}</span>
                          </span>
                          <ChevronDown size={16} className={`hidden text-[#C7C7CC] transition md:block ${isOpen ? 'rotate-180 text-[#C8102E]' : ''}`} />
                        </button>
                        {isOpen && <StoryDetail n={n} steps={steps} />}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  )
}