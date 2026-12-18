import { useState } from 'react'
import { ChevronDown, Send, Loader2, Zap } from 'lucide-react'
import Modal from '../../components/common/Modal'
import VideoField from '../../components/common/VideoField'
import { uploadFile } from '../../services/cloudinary'
import { SOURCES, NEWS_TYPES } from '../../utils/constants'

const field = 'w-full rounded-xl bg-slate-100 px-4 py-3 outline-none focus:ring-2 focus:ring-brand'
const blank = { title: '', details: '', source: '', sourceOther: '', newsType: 'Regular' }
const FIELD_SOURCE = 'Field Reporter'

function Select({ label, value, onChange, options, placeholder, locked = false }) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <div className="relative mt-1">
        <select
          required
          value={value}
          onChange={onChange}
          disabled={locked}
          className={`${field} appearance-none pr-10 font-normal ${locked ? 'cursor-not-allowed opacity-70' : ''}`}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map(o => <option key={o}>{o}</option>)}
        </select>
        <ChevronDown size={18} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500" />
      </div>
    </label>
  )
}

// isField = the sender is in the Field Reporting department:
//  - "Source of news" is fixed to "Field Reporter" and cannot be changed
//  - "Type of news" is hidden and the story is saved as Regular
export default function ReportingForm({ onSubmit, onClose, isField = false }) {
  const [f, setF] = useState(isField ? { ...blank, source: FIELD_SOURCE } : blank)
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [progress, setProgress] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = key => e => setF({ ...f, [key]: e.target.value })

  const sources = isField ? [FIELD_SOURCE] : SOURCES

  const submit = async e => {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const video = file ? await uploadFile(file, { kind: 'video', folder: 'news', onProgress: setProgress }) : undefined
      await onSubmit({
        title: f.title.trim(), details: f.details.trim(),
        source: isField ? FIELD_SOURCE : f.source,
        sourceOther: isField ? '' : f.sourceOther.trim(),
        newsType: isField ? 'Regular' : f.newsType,
        video,
      })
    } catch (err) { setError(err.message); setBusy(false); setProgress(null) }
  }

  return (
    <Modal title="Send news for review" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-medium">Headline
          <input required value={f.title} onChange={set('title')} placeholder="Write a clear headline" className={`${field} mt-1 font-normal`} />
        </label>
        <label className="block text-sm font-medium">Story details
          <textarea required rows={5} value={f.details} onChange={set('details')} placeholder="What happened, where and when" className={`${field} mt-1 font-normal`} />
        </label>

        <VideoField file={file} onFile={setFile} progress={progress} error={fileError} onError={setFileError} />

        <Select
          label="Source of news"
          value={f.source}
          onChange={set('source')}
          options={sources}
          placeholder={isField ? undefined : 'Select a source'}
          locked={isField}
        />
        {!isField && f.source === 'Others' && (
          <label className="page block text-sm font-medium">Where is it from?
            <input required value={f.sourceOther} onChange={set('sourceOther')} placeholder="Write the source" className={`${field} mt-1 font-normal`} />
          </label>
        )}

        {!isField && (
          <>
            <Select label="Type of news" value={f.newsType} onChange={set('newsType')} options={NEWS_TYPES} />
            {f.newsType === 'Breaking News' && (
              <p className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-brand"><Zap size={16} /> This will be flagged as breaking news.</p>
            )}
          </>
        )}

        {error && <p role="alert" className="text-sm text-brand">{error}</p>}
        <button disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-neutral-900 py-3.5 font-semibold text-white transition active:scale-[0.98] disabled:opacity-50">
          {busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
          {busy ? (progress != null && progress < 100 ? `Uploading video ${progress}%` : 'Sending…') : 'Send for review'}
        </button>
      </form>
    </Modal>
  )
}