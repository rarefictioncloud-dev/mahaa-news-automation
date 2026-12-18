import { statusOf } from '../../utils/newsStatus'

const tones = {
  amber: 'bg-amber-100 text-amber-700',
  green: 'bg-emerald-100 text-emerald-700',
  red: 'bg-brand text-white',
  dark: 'bg-black text-white',
  gray: 'bg-gray-100 text-gray-700',
}

// Pass a whole news record as `item`, or just a `stage` number.
export default function StatusBadge({ stage, item }) {
  const s = statusOf(item ?? { stage })
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${tones[s.tone]}`}>{s.label}</span>
}