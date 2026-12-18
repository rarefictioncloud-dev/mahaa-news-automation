import { useEffect } from 'react'
import { X } from 'lucide-react'

export default function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = e => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4 backdrop-blur-sm"
      onMouseDown={e => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog" aria-modal="true" aria-label={title}
        className="page max-h-full w-full max-w-lg overflow-auto rounded-[28px] border border-white bg-white p-6 shadow-[0_30px_80px_rgba(0,0,0,0.3)]"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full bg-neutral-100 p-2 transition hover:bg-neutral-200 active:scale-90">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}