import { Film } from 'lucide-react'

const videoSrc = v => (typeof v === 'string' ? v : v?.secure_url || v?.secureUrl || v?.url || '')

export default function VideoPlayer({ video, label = 'Video' }) {
  const src = videoSrc(video)
  if (!src) return null
  return (
    <figure className="min-w-0">
      <figcaption className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-white/60 sm:text-[12px]">
        <Film size={12} /> {label}
      </figcaption>
      <video
        controls preload="metadata" src={src}
        className="aspect-video w-full rounded-lg bg-black object-cover ring-1 ring-white/10 sm:max-w-md"
      />
    </figure>
  )
}