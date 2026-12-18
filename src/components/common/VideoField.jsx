import { useRef } from 'react'
import { Film, X } from 'lucide-react'
import { validateFile } from '../../services/cloudinary'

export default function VideoField({ file, onFile, progress, label = 'Video (optional)', error, onError }) {
  const ref = useRef(null)
  const pick = e => {
    const f = e.target.files?.[0]
    if (!f) return
    const problem = validateFile(f, 'video')
    onError?.(problem)
    onFile(problem ? null : f)
    if (problem) e.target.value = ''
  }
  const clear = () => { onFile(null); onError?.(''); if (ref.current) ref.current.value = '' }

  return (
    <div className="text-sm font-medium">
      {label}
      <input ref={ref} type="file" accept="video/mp4,video/quicktime,video/webm" onChange={pick} className="sr-only" id="video-field" />
      {file ? (
        <div className="mt-1 rounded-xl bg-slate-100 p-3 font-normal">
          <div className="flex items-center gap-2">
            <Film size={18} className="shrink-0 text-brand" />
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <span className="text-xs text-neutral-500">{(file.size / 1048576).toFixed(1)} MB</span>
            {progress == null && <button type="button" onClick={clear} aria-label="Remove video"><X size={16} /></button>}
          </div>
          {progress != null && (
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-brand transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>
      ) : (
        <label htmlFor="video-field" className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-5 font-normal text-neutral-500 transition hover:border-brand hover:text-brand">
          <Film size={18} /> Choose a video (mp4, mov, webm · up to 100 MB)
        </label>
      )}
      {error && <p role="alert" className="mt-1 text-sm font-normal text-brand">{error}</p>}
    </div>
  )
}