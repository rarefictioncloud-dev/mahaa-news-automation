import { useEffect } from 'react'
import { X } from 'lucide-react'

const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI Variable", "Segoe UI", system-ui, sans-serif'

// dark = black glass panel with the red studio light, matching FlowWatch.
// Leave it out and the modal looks exactly as before.
export default function Modal({ title, onClose, children, dark = false }) {
  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className={`fixed inset-0 z-50 grid place-items-center p-4 backdrop-blur-sm ${dark ? 'bg-black/70' : 'bg-black/40'}`}
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog" aria-modal="true" aria-label={title}
        style={dark ? { fontFamily: FONT } : undefined}
        className={`page relative isolate max-h-full w-full max-w-lg overflow-auto rounded-[28px] p-6 ${
          dark
            ? 'border border-white/10 bg-black text-white shadow-[0_30px_80px_rgba(0,0,0,0.7)]'
            : 'border border-white bg-white shadow-[0_30px_80px_rgba(0,0,0,0.3)]'
        }`}
      >
        {dark && (
          <>
            <div aria-hidden="true" className="pointer-events-none absolute -left-20 -top-28 -z-10 h-[18rem] w-[18rem] rounded-full bg-[#C8102E]/35 blur-[80px]" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -right-20 -z-10 h-[16rem] w-[16rem] rounded-full bg-[#7A0A1C]/45 blur-[80px]" />
          </>
        )}
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">{title}</h2>
          <button
            onClick={onClose} aria-label="Close"
            className={`rounded-full p-2 transition active:scale-90 ${dark ? 'bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/15' : 'bg-neutral-100 hover:bg-neutral-200'}`}
          >
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}