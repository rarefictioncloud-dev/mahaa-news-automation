import { useRef } from 'react'
import { Film, X } from 'lucide-react'
import { validateFile } from '../../services/cloudinary'

export default function VideoField({ file, onFile, progress, label = 'Video (optional)', error, onError, id = 'video-field' }) {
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
    <div className="text-[11px] font-semibold text-white/70">
      {label}
      <input ref={ref} type="file" accept="video/mp4,video/quicktime,video/webm" onChange={pick} className="sr-only" id={id} />
      {file ? (
        <div className="mt-1 rounded-lg bg-white/[0.07] p-2.5 font-normal ring-1 ring-white/10">
          <div className="flex items-center gap-2 text-[12px] text-white sm:text-[13px]">
            <Film size={15} className="shrink-0 text-[#FF5A70]" />
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <span className="shrink-0 text-[11px] text-white/50">{(file.size / 1048576).toFixed(1)} MB</span>
            {progress == null && (
              <button
                type="button" onClick={clear} aria-label="Remove video"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-white/70 transition hover:bg-white/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
              >
                <X size={15} />
              </button>
            )}
          </div>
          {progress != null && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full bg-[#E0183A] transition-all" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>
      ) : (
        <label
          htmlFor={id}
          className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 bg-white/[0.03] px-3 py-4 text-center text-[12px] font-normal text-white/60 transition hover:border-[#C8102E]/70 hover:text-white sm:text-[13px]"
        >
          <Film size={15} className="shrink-0" /> Choose a video (mp4, mov, webm · up to 100 MB)
        </label>
      )}
      {error && <p role="alert" className="mt-1 text-[12px] font-normal text-[#FF7A72]">{error}</p>}
    </div>
  )
}