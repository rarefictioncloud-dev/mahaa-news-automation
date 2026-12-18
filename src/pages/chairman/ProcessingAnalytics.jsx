import { useEffect, useMemo, useState } from 'react'
import { collection, getDocs } from 'firebase/firestore'
import { db } from '../../services/firebase'
import useNews from '../../hooks/useNews'
import PageHeader from '../../components/common/PageHeader'
import { StoryRow } from '../../components/news/ProcessingTimeline'
import { toMillis, formatDuration } from '../../utils/dateFormatter'
import { STEPS, storyDurations, dayKey, shiftDay, startMs } from '../../utils/departmentStats'

const RANGES = [7, 30]
const STEP_BY_KEY = Object.fromEntries(STEPS.map(s => [s.key, s]))

const isBreaking = s => /breaking/i.test(s.newsType || '')

const avg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null)
const median = a => {
  if (!a.length) return null
  const s = [...a].sort((x, y) => x - y)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

// A finished story = reached Broadcast Queue. Turnaround = first "received" -> last "approved".
function analyse(story) {
  if (story.destination !== 'Broadcast Queue') return null
  const ev = (story.events || [])
    .map(e => ({ type: e.type, at: toMillis(e.at) }))
    .filter(e => e.at != null)
    .sort((a, b) => a.at - b.at)
  const first = ev.find(e => e.type === 'received')
  const last = [...ev].reverse().find(e => e.type === 'approved')
  if (!first || !last || last.at <= first.at) return null
  const r = storyDurations(story)
  const longest = r.durations.length ? r.durations.reduce((a, b) => (b.ms > a.ms ? b : a)) : null
  return { story, start: first.at, ms: last.at - first.at, revisions: r.revisions, longest }
}

function Delta({ cur, prev }) {
  if (cur == null || prev == null) return <span className="text-xs text-gray-400">no earlier data</span>
  const d = cur - prev
  if (Math.abs(d) < 60000) return <span className="text-xs text-gray-500">same as before</span>
  const slower = d > 0
  return (
    <span className={`text-xs font-medium ${slower ? 'text-[#C8102E]' : 'text-green-700'}`}>
      {slower ? '▲' : '▼'} {formatDuration(Math.abs(d))} {slower ? 'slower' : 'faster'}
    </span>
  )
}

function Card({ label, value, children }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-black">{value}</p>
      <div className="mt-1">{children}</div>
    </div>
  )
}

function Table({ head, children }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
      <table className="w-full min-w-[520px] text-left text-sm">
        <thead className="border-b border-gray-100 text-xs text-gray-500">
          <tr>{head.map(h => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

const td = 'px-4 py-3 text-gray-700'
const dash = '—'
const show = v => (v == null ? dash : formatDuration(v))

const HOURS = [
  { label: 'Night (12am–6am)', test: h => h < 6 },
  { label: 'Morning (6am–12pm)', test: h => h >= 6 && h < 12 },
  { label: 'Afternoon (12pm–6pm)', test: h => h >= 12 && h < 18 },
  { label: 'Evening (6pm–12am)', test: h => h >= 18 },
]

export default function ProcessingAnalytics() {
  const news = useNews()
  const [names, setNames] = useState({})
  const [days, setDays] = useState(7)
  const today = dayKey(Date.now())

  useEffect(() => {
    getDocs(collection(db, 'users'))
      .then(s => setNames(Object.fromEntries(s.docs.map(d => [d.id, d.data().name || '']))))
      .catch(err => console.error('Could not load user names:', err))
  }, [])

  const data = useMemo(() => {
    const from = shiftDay(today, -(days - 1))
    const prevFrom = shiftDay(today, -(2 * days - 1))
    const prevTo = shiftDay(today, -days)
    const inRange = k => k >= from && k <= today
    const inPrev = k => k >= prevFrom && k <= prevTo

    const finished = news.map(analyse).filter(Boolean).map(f => ({ ...f, key: dayKey(f.start) }))
    const cur = finished.filter(f => inRange(f.key))
    const prev = finished.filter(f => inPrev(f.key))
    const curMs = cur.map(f => f.ms)
    const prevMs = prev.map(f => f.ms)

    // day-by-day (oldest -> newest so "change" compares with the last day that had data)
    const dayList = Array.from({ length: days }, (_, i) => shiftDay(today, -(days - 1) + i))
    let lastAvg = null
    const perDay = dayList.map(k => {
      const done = cur.filter(f => f.key === k)
      const a = avg(done.map(f => f.ms))
      const row = {
        key: k,
        started: news.filter(s => dayKey(startMs(s)) === k).length,
        finished: done.length,
        avg: a,
        change: a != null && lastAvg != null ? a - lastAvg : null,
      }
      if (a != null) lastAvg = a
      return row
    }).reverse()
    const maxAvg = Math.max(0, ...perDay.map(r => r.avg || 0))

    const group = (items, test) => {
      const list = items.filter(test).map(f => f.ms)
      return { count: list.length, avg: avg(list), median: median(list) }
    }

    return {
      from, today,
      count: cur.length,
      prevCount: prev.length,
      med: median(curMs), prevMed: median(prevMs),
      fastest: curMs.length ? Math.min(...curMs) : null,
      slowest: curMs.length ? Math.max(...curMs) : null,
      perDay, maxAvg,
      breaking: group(cur, f => isBreaking(f.story)),
      normal: group(cur, f => !isBreaking(f.story)),
      withRev: group(cur, f => f.revisions > 0),
      noRev: group(cur, f => f.revisions === 0),
      hours: HOURS.map(h => ({ label: h.label, ...group(cur, f => h.test(new Date(f.start).getHours())) })),
      top: [...cur].sort((a, b) => b.ms - a.ms).slice(0, 5),
    }
  }, [news, days, today])

  const btn = on =>
    `rounded-xl border px-3 py-2 text-sm font-medium ${
      on ? 'border-[#C8102E] bg-[#C8102E] text-white' : 'border-gray-200 bg-white text-black hover:bg-gray-50'
    }`

  const revExtra =
    data.withRev.avg != null && data.noRev.avg != null ? data.withRev.avg - data.noRev.avg : null

  return (
    <>
      <PageHeader title="Processing analytics" />

      <div className="mb-2 flex flex-wrap items-center gap-2">
        {RANGES.map(r => (
          <button key={r} type="button" className={btn(days === r)} onClick={() => setDays(r)}>
            Last {r} days
          </button>
        ))}
      </div>
      <p className="mb-4 text-sm text-gray-600">
        {data.from} to {data.today} · compared with the {days} days before · finished stories only (reached Broadcast Queue)
      </p>

      {data.count === 0 && (
        <p className="mb-4 rounded-xl bg-gray-100 px-4 py-3 text-sm text-gray-700">
          No story has reached the Broadcast Queue in this period yet, so the turnaround figures below are empty.
          They fill in as stories are approved by the Output Head.
        </p>
      )}

      {/* HEADLINE */}
      <div className="mb-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card label="Stories finished" value={data.count}>
          <span className="text-xs text-gray-500">{data.prevCount} in the previous {days} days</span>
        </Card>
        <Card label="Median turnaround" value={show(data.med)}>
          <Delta cur={data.med} prev={data.prevMed} />
        </Card>
        <Card label="Fastest story" value={show(data.fastest)} />
        <Card label="Slowest story" value={show(data.slowest)} />
      </div>

      {/* DAY BY DAY */}
      <h2 className="mb-2 text-sm font-semibold text-black">Day by day</h2>
      <div className="mb-8">
        <Table head={['Date', 'Started', 'Finished', 'Average turnaround', 'Change']}>
          {data.perDay.map(r => (
            <tr key={r.key} className="border-b border-gray-50 last:border-0">
              <td className="px-4 py-3 font-medium text-black">{r.key}</td>
              <td className={td}>{r.started}</td>
              <td className={td}>{r.finished}</td>
              <td className="px-4 py-3">
                {r.avg == null ? (
                  <span className="text-gray-400">{dash}</span>
                ) : (
                  <div className="flex items-center gap-3">
                    <span className="w-16 text-black">{formatDuration(r.avg)}</span>
                    <div className="h-2 w-32 rounded-full bg-gray-100">
                      <div
                        className="h-2 rounded-full bg-[#C8102E]"
                        style={{ width: `${data.maxAvg ? (r.avg / data.maxAvg) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                )}
              </td>
              <td className="px-4 py-3">
                {r.change == null ? <span className="text-gray-400">{dash}</span> : <Delta cur={r.change} prev={0} />}
              </td>
            </tr>
          ))}
        </Table>
        <p className="mt-2 text-xs text-gray-500">
          A story counts on the day it was sent. "Change" compares with the last earlier day that had a finished story.
        </p>
      </div>

      {/* BREAKING / REVISIONS / TIME OF DAY */}
      <div className="mb-8 grid gap-6 xl:grid-cols-2">
        <div>
          <h2 className="mb-2 text-sm font-semibold text-black">Breaking vs other news</h2>
          <Table head={['Type', 'Stories', 'Median', 'Average']}>
            {[['Breaking', data.breaking], ['Other', data.normal]].map(([name, g]) => (
              <tr key={name} className="border-b border-gray-50 last:border-0">
                <td className="px-4 py-3 font-medium text-black">{name}</td>
                <td className={td}>{g.count}</td>
                <td className={td}>{show(g.median)}</td>
                <td className={td}>{show(g.avg)}</td>
              </tr>
            ))}
          </Table>
        </div>

        <div>
          <h2 className="mb-2 text-sm font-semibold text-black">Cost of revisions</h2>
          <Table head={['Stories', 'Count', 'Average turnaround']}>
            <tr className="border-b border-gray-50">
              <td className="px-4 py-3 font-medium text-black">Sent back at least once</td>
              <td className={td}>{data.withRev.count}</td>
              <td className={td}>{show(data.withRev.avg)}</td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-medium text-black">Approved first time</td>
              <td className={td}>{data.noRev.count}</td>
              <td className={td}>{show(data.noRev.avg)}</td>
            </tr>
          </Table>
          {revExtra != null && (
            <p className="mt-2 text-xs text-gray-600">
              A revision adds about {formatDuration(Math.max(revExtra, 0))} on average.
            </p>
          )}
        </div>
      </div>

      <h2 className="mb-2 text-sm font-semibold text-black">By time the story was sent</h2>
      <div className="mb-8">
        <Table head={['Time of day', 'Stories', 'Median', 'Average']}>
          {data.hours.map(h => (
            <tr key={h.label} className="border-b border-gray-50 last:border-0">
              <td className="px-4 py-3 font-medium text-black">{h.label}</td>
              <td className={td}>{h.count}</td>
              <td className={td}>{show(h.median)}</td>
              <td className={td}>{show(h.avg)}</td>
            </tr>
          ))}
        </Table>
      </div>

      {/* SLOWEST STORIES */}
      <h2 className="mb-2 text-sm font-semibold text-black">Slowest stories in this period</h2>
      {data.top.length === 0 ? (
        <p className="text-sm text-gray-500">No finished stories yet.</p>
      ) : (
        <div className="space-y-3">
          {data.top.map((f, i) => {
            const step = f.longest ? STEP_BY_KEY[f.longest.step] : null
            return (
              <div key={f.story.id}>
                <p className="mb-1 text-xs text-gray-600">
                  #{i + 1} · {formatDuration(f.ms)} end to end
                  {step && ` · longest step: ${step.label} (${step.holder}) ${formatDuration(f.longest.ms)}`}
                  {f.revisions > 0 && ` · sent back ${f.revisions}×`}
                </p>
                <StoryRow story={f.story} names={names} />
              </div>
            )
          })}
        </div>
      )}
    </>
  )
}