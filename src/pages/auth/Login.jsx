import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, Loader2 } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import { login } from '../../services/auth'
import { HOME } from '../../utils/constants'

const RED = '#C8102E'

const css = `
@keyframes ticker { from { transform: translateX(0) } to { transform: translateX(-50%) } }
@keyframes pulse-live { 0%,100% { opacity:1 } 50% { opacity:.35 } }
@keyframes form-in { from { opacity:0; transform:translateY(12px) } to { opacity:1; transform:none } }
.ticker-track { animation: ticker 32s linear infinite }
.live-dot { animation: pulse-live 1.6s ease-in-out infinite }
.form-in { animation: form-in .5s cubic-bezier(.2,.8,.2,1) both }
@media (prefers-reduced-motion: reduce) {
  .ticker-track, .live-dot, .form-in { animation: none }
}
`

const TICKER =
  'MAHAA NEWS Newsroom   |   Sign in with your newsroom account to continue   |   Stories move from input to desk to broadcast here   |   '

function Field({ icon: Icon, children, ...props }) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-neutral-300 bg-white px-4 transition focus-within:border-[#C8102E] focus-within:ring-2 focus-within:ring-[#C8102E]/25">
      <Icon size={18} className="shrink-0 text-neutral-500" />
      <input
        required
        aria-label={props.placeholder}
        className="min-w-0 flex-1 bg-transparent py-3.5 text-base text-neutral-900 placeholder-neutral-500 outline-none"
        {...props}
      />
      {children}
    </div>
  )
}

function LiveClock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <div>
      <div className="text-6xl font-bold tabular-nums tracking-tight text-white xl:text-7xl">{time}</div>
      <div className="mt-2 text-lg text-white/70">{date}</div>
    </div>
  )
}

export default function Login() {
  const { user, error } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={HOME[user.role]} replace />

  const submit = async e => {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    try { await login(email, password) }
    catch { setMsg('Sign in failed. Check your email and password.') }
    setBusy(false)
  }

  return (
    <main
      className="grid min-h-[100dvh] lg:grid-cols-[1.15fr_1fr]"
      style={{ fontFamily: '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", sans-serif' }}
    >
      <style>{css}</style>

      {/* Studio panel (desktop only) */}
      <section
        className="relative hidden flex-col justify-between overflow-hidden bg-neutral-950 lg:flex"
        aria-hidden="true"
      >
        {/* red studio light and diagonal slab */}
        <div
          className="absolute inset-0"
          style={{ background: `radial-gradient(ellipse 70% 55% at 15% 10%, ${RED}66 0%, transparent 70%)` }}
        />
        <div
          className="absolute -bottom-24 -right-40 h-[520px] w-[520px] rotate-45"
          style={{ background: `linear-gradient(135deg, ${RED} 0%, #7a0a1c 100%)`, opacity: 0.9 }}
        />
        <div className="absolute -bottom-40 -right-10 h-[420px] w-[420px] rotate-45 border-[10px] border-white/10" />

        <div className="relative flex items-start justify-between p-12">
          <div className="flex items-center gap-4">
            <img
              src="/assets/maha-news-logo.png"
              alt=""
              className="h-16 w-16 rounded-xl object-cover shadow-lg shadow-black/40"
            />
            <div>
              <div className="text-2xl font-bold tracking-tight text-white">MAHAA NEWS</div>
              <div className="text-sm text-white/70">Newsroom</div>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded bg-[#C8102E] px-3 py-1.5 text-sm font-bold tracking-wide text-white">
            <span className="live-dot h-2 w-2 rounded-full bg-white" />
            LIVE
          </div>
        </div>

        <div className="relative px-12 pb-16">
          <LiveClock />
        </div>

        {/* ticker */}
        <div className="relative flex items-stretch overflow-hidden bg-white">
          <div className="z-10 shrink-0 bg-black px-5 py-3 text-sm font-bold text-white">NEWSROOM</div>
          <div className="flex-1 overflow-hidden py-3 text-sm font-medium text-neutral-900">
            <div className="ticker-track flex w-max whitespace-pre">
              <span>{TICKER.repeat(4)}</span>
              <span>{TICKER.repeat(4)}</span>
            </div>
          </div>
        </div>
      </section>

      {/* Sign-in panel */}
      <section className="flex flex-col bg-white">
        <div className="h-2 bg-[#C8102E] lg:hidden" />
        <div className="flex flex-1 items-center justify-center px-6 py-10 sm:px-10">
          <div className="form-in w-full max-w-[400px]">
            <img
              src="/assets/maha-news-logo.png"
              alt="MAHAA NEWS"
              className="mb-8 h-16 w-16 rounded-xl object-cover shadow-md shadow-red-900/20 lg:hidden"
            />
            <h1 className="text-3xl font-bold tracking-tight text-neutral-900">Sign in</h1>
            <p className="mt-2 text-neutral-600">Use your MAHAA NEWS newsroom email and password.</p>

            <form onSubmit={submit} className="mt-8 space-y-4">
              <Field
                icon={Mail} type="email" placeholder="Email" autoComplete="username"
                value={email} onChange={e => setEmail(e.target.value)}
              />
              <Field
                icon={Lock} type={show ? 'text' : 'password'} placeholder="Password" autoComplete="current-password"
                value={password} onChange={e => setPassword(e.target.value)}
              >
                <button
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? 'Hide password' : 'Show password'}
                  className="rounded p-1 text-neutral-500 hover:text-neutral-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E]"
                >
                  {show ? <Eye size={18} /> : <EyeOff size={18} />}
                </button>
              </Field>

              {(msg || error) && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-[#C8102E]">
                  {msg || error}
                </p>
              )}

              <button
                disabled={busy}
                className="!mt-6 flex w-full items-center justify-center gap-2 rounded-lg bg-[#C8102E] py-3.5 font-semibold text-white shadow-md shadow-red-900/20 transition hover:bg-[#a90d26] active:scale-[0.98] focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]/40 disabled:opacity-60"
              >
                {busy && <Loader2 size={18} className="animate-spin" />}
                {busy ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </main>
  )
}