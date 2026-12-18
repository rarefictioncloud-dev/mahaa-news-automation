export default function VideoPlayer({ video, label = 'Video' }) {
  if (!video?.url) return null
  return (
    <figure className="mt-3">
      <figcaption className="mb-1 text-xs font-semibold uppercase tracking-wide text-neutral-400">{label}</figcaption>
      <video controls preload="none" src={video.url} className="aspect-video w-full rounded-2xl bg-black" />
    </figure>
  )
}