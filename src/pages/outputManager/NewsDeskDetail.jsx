import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Send, Loader2, AlertCircle, Upload } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import StatusBadge from '../../components/common/StatusBadge'
import VideoPlayer from '../../components/news/VideoPlayer'
import VideoField from '../../components/common/VideoField'
import { subscribeStory, submitElaboration, uploadEdited } from '../../services/desk'
import { uploadFile } from '../../services/cloudinary'

const when = t => t?.toDate?.().toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) ?? ''

export default function NewsDeskDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const [item, setItem] = useState(undefined)
  const [text, setText] = useState('')
  const [file, setFile] = useState(null)
  const [fileError, setFileError] = useState('')
  const [progress, setProgress] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => subscribeStory(id, setItem, e => { setError(e.message); setItem(null) }), [id])
  useEffect(() => { if (item?.elaborated) setText(t => t || item.elaborated) }, [item?.id])

  if (item === undefined) return <p className="text-neutral-500">Loading…</p>
  if (item === null) return (
    <div className="card">
      <p>{error || 'This story could not be found.'}</p>
      <Link to="/employee/queue" className="mt-3 inline-block font-medium text-brand">Back to desk queue</Link>
    </div>
  )

  const canElaborate = item.elaboratorId === user.uid && ['Desk Work', 'Output Revision'].includes(item.destination)
  const isEditor = item.editorId === user.uid
  const source = item.source === 'Others' ? item.sourceOther : item.source

  const send = async e => {
    e.preventDefault()
    setBusy(true); setError('')
    try { await submitElaboration(item, text.trim(), user); navigate('/employee/queue') }
    catch (err) { setError(err.message); setBusy(false) }
  }

  const sendEdited = async () => {
    setBusy(true); setError('')
    try {
      const video = await uploadFile(file, { kind: 'video', folder: 'edited', onProgress: setProgress })
      await uploadEdited(item, video, user)
      setFile(null)
    } catch (err) { setError(err.message) }
    setBusy(false); setProgress(null)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link to="/employee/queue" className="inline-flex items-center gap-1 text-sm font-medium text-neutral-600 hover:text-black">
        <ArrowLeft size={16} /> Desk queue
      </Link>

      {item.destination === 'Output Revision' && (
        <p className="flex items-start gap-2 rounded-2xl bg-red-50 px-4 py-3 text-brand">
          <AlertCircle size={18} className="mt-0.5 shrink-0" /> The output head asked for changes. Update the story and send it again.
        </p>
      )}

      <section className="card">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {item.newsType && <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold">{item.newsType}</span>}
          <StatusBadge item={item} />
        </div>
        <h1 className="text-2xl font-bold tracking-tight">{item.title}</h1>
        <p className="mt-1 text-xs text-neutral-400">
          Sent by {item.employee} · {source && <>Source: {source} · </>}{when(item.createdAt)}
        </p>
        <p className="mt-1 text-xs text-neutral-400">Elaborator: {item.elaboratorName} · Editor: {item.editorName}</p>
        <h2 className="mt-5 text-sm font-semibold text-neutral-500">From the coordination team</h2>
        <p className="mt-1 whitespace-pre-line">{item.details}</p>
        <VideoPlayer video={item.video} label="Original video" />
        <VideoPlayer video={item.editedVideo} label="Edited video" />
      </section>

      {isEditor && (
        <section className="card space-y-3">
          <h2 className="font-semibold">Edited video</h2>
          <VideoField label={item.editedVideo ? 'Replace the edited video' : 'Upload the edited video'} file={file} onFile={setFile} progress={progress} error={fileError} onError={setFileError} />
          {error && !canElaborate && <p role="alert" className="text-sm text-brand">{error}</p>}
          {file && (
            <button onClick={sendEdited} disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-neutral-900 py-3 font-semibold text-white disabled:opacity-50">
              {busy ? <Loader2 size={18} className="animate-spin" /> : <Upload size={18} />}{busy ? 'Uploading…' : 'Upload edited video'}
            </button>
          )}
        </section>
      )}

      {canElaborate ? (
        <form onSubmit={send} className="card space-y-4">
          <label className="block font-semibold">Elaborate news
            <textarea required rows={12} value={text} onChange={e => setText(e.target.value)}
              placeholder="Paste or write the elaborated version of this story"
              className="mt-2 w-full rounded-xl bg-slate-100 px-4 py-3 font-normal outline-none focus:ring-2 focus:ring-brand" />
          </label>
          {error && <p role="alert" className="text-sm text-brand">{error}</p>}
          <button disabled={busy || !text.trim()} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-neutral-900 py-3.5 font-semibold text-white transition active:scale-[0.98] disabled:opacity-50">
            {busy ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}{busy ? 'Sending…' : 'Send for output approval'}
          </button>
        </form>
      ) : item.elaborated && (
        <section className="card">
          <h2 className="font-semibold">Elaborated news</h2>
          <p className="mt-1 text-xs text-neutral-400">By {item.elaboratedByName}</p>
          <p className="mt-3 whitespace-pre-line">{item.elaborated}</p>
        </section>
      )}
    </div>
  )
}