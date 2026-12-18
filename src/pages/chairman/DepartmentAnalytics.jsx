import { useMemo, useState } from 'react'
import { ChevronLeft } from 'lucide-react'
import useNews from '../../hooks/useNews'
import PageHeader from '../../components/common/PageHeader'
import { formatDuration } from '../../utils/dateFormatter'
import {
  DEPARTMENTS, STEPS, STEP_DEPARTMENT, storyDurations,
  dayKey, shiftDay, prettyDay, startMs, lastEventMs,
} from '../../utils/departmentStats'

const WAIT_LIMIT_MIN = 60 // a department is flagged red if its oldest story waited longer than this

const sum = a => a.reduce((x, y) => x + y, 0)
const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : '—')

function Stat({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-black">{value}</p>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  )
}

export default function DepartmentAnalytics() {
  const news = useNews()
  const today = dayKey(Date.now())
  const [date, setDate] = useState(today)

  // Live: what each department is holding right now (all dates)
  const live = useMemo(() => {
    const now = Date.now()
    return DEPARTMENTS.map(d => {
      const items = news.filter(d.holds)
      const oldest = items.length ? Math.max(...items.map(s => now - lastEventMs(s))) : null
      return { ...d, count: items.length, oldest }
    })
  }, [news])

  // Selected day: stories that started on that date
  const day = useMemo(() => {
    const stories = news.filter(s => dayKey(startMs(s)) === date)
    const perStep = Object.fromEntries(STEPS.map(s => [s.key, []]))
    const handled = {}
    let revised = 0, rejected = 0, submitted = 0, inBroadcast = 0

    stories.forEach(s => {
      const r = storyDurations(s)
      r.durations.forEach(o => {
        perStep[o.step].push(o.ms)
        const dep = STEP_DEPARTMENT[o.step]
        if (!handled[dep]) handled[dep] = new Set()
        handled[dep].add(s.id)
      })
      if (r.revisions > 0) revised++
      if (r.rejected) rejected++
      if (r.submitted) submitted++
      if (s.destination === 'Broadcast Queue') inBroadcast++
    })

    const rows = STEPS.map(step => {
      const list = perStep[step.key]
      return {
        ...step,
        count: list.length,
        avg: list.length ? sum(list) / list.length : null,
        max: list.length ? Math.max(...list) : null,
      }
    })
    const maxAvg = Math.max(0, ...rows.map(r => r.avg || 0))
    const slowest = rows.filter(r => r.avg != null).sort((a, b) => b.avg - a.avg)[0]

    return { total: stories.length, revised, rejected, submitted, inBroadcast, rows, maxAvg, slowest, handled }
  }, [news, date])

  const btn =
    'inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-black hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed'

  return (
    <>
      <PageHeader title="Department analytics" />

      {/* LIVE */}
      <h2 className="mb-2 text-sm font-semibold text-black">Right now (all dates)</h2>
      <div className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {live.map(d => {
          const late = d.oldest != null && d.oldest / 60000 > WAIT_LIMIT_MIN
          return (
            <div
              key={d.name}
              className={`rounded-2xl border bg-white p-4 shadow-sm ${late ? 'border-[#C8102E]' : 'border-gray-100'}`}
            >
              <p className="text-sm font-semibold text-black">{d.name}</p>
              <p className="text-xs text-gray-500">{d.note}</p>
              <p className="mt-3 text-3xl font-bold text-black">{d.count}</p>
              <p className="text-xs text-gray-500">{d.count === 1 ? 'story held' : 'stories held'}</p>
              <p className={`mt-2 text-xs ${late ? 'font-semibold text-[#C8102E]' : 'text-gray-500'}`}>
                {d.oldest == null ? 'Nothing waiting' : `Oldest waiting ${formatDuration(d.oldest)}${late ? ' ⚠' : ''}`}
              </p>
            </div>
          )
        })}
      </div>

      {/* DATE BAR */}
      <h2 className="mb-2 text-sm font-semibold text-black">By day</h2>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={() => setDate(shiftDay(date, -1))}>
          <ChevronLeft className="h-4 w-4" /> Previous day
        </button>
        <input
          type="date"
          value={date}
          max={today}
          onChange={e => e.target.value && setDate(e.target.value)}
          className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-black"
        />
        <button type="button" className={btn} disabled={date === today} onClick={() => setDate(today)}>
          Today
        </button>
      </div>
      <p className="mb-3 text-sm text-gray-600">
        {prettyDay(date)} · {day.total} {day.total === 1 ? 'story' : 'stories'} started
      </p>

      {day.total === 0 ? (
        <p className="text-sm text-gray-500">No stories were started on this date.</p>
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Stories started" value={day.total} />
            <Stat label="In Broadcast Queue" value={day.inBroadcast} hint={`of ${day.total} started`} />
            <Stat
              label="Rejection rate"
              value={pct(day.rejected, day.total)}
              hint={`${day.rejected} rejected by Input Manager`}
            />
            <Stat
              label="Revision rate"
              value={pct(day.revised, day.submitted)}
              hint={`${day.revised} of ${day.submitted} elaborated stories sent back`}
            />
          </div>

          {day.slowest && (
            <p className="mb-3 rounded-xl bg-[#C8102E]/10 px-4 py-3 text-sm text-black">
              <span className="font-semibold">Biggest delay:</span> {day.slowest.label} ({day.slowest.department},{' '}
              {day.slowest.holder}) averaged {formatDuration(day.slowest.avg)}.
            </p>
          )}

          <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-gray-100 text-xs text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Step</th>
                  <th className="px-4 py-3 font-medium">Department</th>
                  <th className="px-4 py-3 font-medium">Stories</th>
                  <th className="px-4 py-3 font-medium">Average</th>
                  <th className="px-4 py-3 font-medium">Longest</th>
                </tr>
              </thead>
              <tbody>
                {day.rows.map(r => (
                  <tr key={r.key} className="border-b border-gray-50 last:border-0">
                    <td className="px-4 py-3">
                      <p className="font-medium text-black">{r.label}</p>
                      <p className="text-xs text-gray-500">{r.holder}</p>
                    </td>
                    <td className="px-4 py-3 text-gray-700">{r.department}</td>
                    <td className="px-4 py-3 text-gray-700">{r.count}</td>
                    <td className="px-4 py-3">
                      {r.avg == null ? (
                        <span className="text-gray-400">No data</span>
                      ) : (
                        <div className="flex items-center gap-3">
                          <span className="w-16 text-black">{formatDuration(r.avg)}</span>
                          <div className="h-2 w-32 rounded-full bg-gray-100">
                            <div
                              className="h-2 rounded-full bg-[#C8102E]"
                              style={{ width: `${day.maxAvg ? (r.avg / day.maxAvg) * 100 : 0}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-700">{r.max == null ? '—' : formatDuration(r.max)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-xs text-gray-500">
            Stories handled:{' '}
            {Object.keys(day.handled).length
              ? Object.entries(day.handled).map(([k, v]) => `${k} ${v.size}`).join(' · ')
              : 'none completed a step yet'}
          </p>
        </>
      )}
    </>
  )
}