import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, Loader2 } from 'lucide-react'
import useAuth from '../../hooks/useAuth'
import { login } from '../../services/auth'
import { HOME } from '../../utils/constants'

const css = `
.lg-root {
  --bg: #F2F2F7;
  --card: rgba(255,255,255,.74);
  --card-edge: rgba(255,255,255,.95);
  --text: #1C1C1E;
  --muted: #6C6C70;
  --group: #FFFFFF;
  --sep: rgba(60,60,67,.16);
  --accent: #C8102E;
  --accent-press: #A90D26;
  --ring: rgba(200,16,46,.28);
  --err-bg: rgba(200,16,46,.08);
  --shadow: 0 1px 1px rgba(0,0,0,.04), 0 12px 32px rgba(0,0,0,.08), 0 32px 80px rgba(120,10,30,.10);
}
@media (prefers-color-scheme: dark) {
  .lg-root {
    --bg: #000000;
    --card: rgba(28,28,30,.72);
    --card-edge: rgba(255,255,255,.10);
    --text: #FFFFFF;
    --muted: #98989F;
    --group: rgba(118,118,128,.24);
    --sep: rgba(255,255,255,.12);
    --ring: rgba(255,69,98,.35);
    --err-bg: rgba(255,69,98,.14);
    --shadow: 0 1px 1px rgba(0,0,0,.4), 0 20px 60px rgba(0,0,0,.6);
  }
}

.lg-root {
  background: var(--bg);
  color: var(--text);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Segoe UI Variable", "Segoe UI", system-ui, "Helvetica Neue", sans-serif;
  -webkit-font-smoothing: antialiased;
}

/* soft red studio light behind the glass */
.lg-bg::before, .lg-bg::after {
  content: ""; position: absolute; border-radius: 9999px; filter: blur(90px); pointer-events: none;
}
.lg-bg::before {
  width: 62vmax; height: 62vmax; top: -30vmax; left: 50%; transform: translateX(-50%);
  background: radial-gradient(circle, rgba(200,16,46,.34), transparent 65%);
}
.lg-bg::after {
  width: 46vmax; height: 46vmax; bottom: -26vmax; left: 50%; transform: translateX(-50%);
  background: radial-gradient(circle, rgba(255,95,95,.18), transparent 65%);
}

.lg-card {
  background: var(--card);
  border: 1px solid var(--card-edge);
  box-shadow: var(--shadow);
  -webkit-backdrop-filter: saturate(180%) blur(28px);
  backdrop-filter: saturate(180%) blur(28px);
}

.lg-group { background: var(--group); transition: box-shadow .2s ease; }
.lg-group:focus-within { box-shadow: 0 0 0 4px var(--ring); }

.lg-input { color: var(--text); font-size: 17px; letter-spacing: -0.01em; line-height: 1.25; }
.lg-input::placeholder { color: var(--muted); opacity: .85; }

/* stop the browser autofill from painting its own box */
.lg-input:-webkit-autofill,
.lg-input:-webkit-autofill:hover,
.lg-input:-webkit-autofill:focus {
  -webkit-text-fill-color: var(--text);
  caret-color: var(--text);
  transition: background-color 9999s ease-out 0s;
  box-shadow: 0 0 0 1000px transparent inset;
}

.lg-btn {
  background: linear-gradient(180deg, #E0183A 0%, var(--accent) 100%);
  box-shadow: 0 1px 0 rgba(255,255,255,.25) inset, 0 8px 20px rgba(200,16,46,.32);
  transition: transform .15s ease, opacity .2s ease, box-shadow .2s ease;
}
.lg-btn:hover:not(:disabled) { background: linear-gradient(180deg, #D4122F 0%, var(--accent-press) 100%); }
.lg-btn:active:not(:disabled) { transform: scale(.98); }
.lg-btn:disabled { opacity: .45; box-shadow: none; }

@keyframes lg-in { from { opacity: 0; transform: translateY(10px) scale(.985) } to { opacity: 1; transform: none } }
@keyframes lg-live { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
.lg-in { animation: lg-in .55s cubic-bezier(.2,.8,.2,1) both }
.lg-live { animation: lg-live 1.6s ease-in-out infinite }
@media (prefers-reduced-motion: reduce) {
  .lg-in, .lg-live { animation: none }
  .lg-btn, .lg-group { transition: none }
}
`

function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C8102E] px-3 py-1 text-xs font-semibold tracking-wide text-white shadow-sm">
      <span className="lg-live h-1.5 w-1.5 rounded-full bg-white" />
      LIVE
    </span>
  )
}

function Clock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  const time = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <div className="flex items-baseline gap-3 text-right">
      <span className="hidden text-sm font-medium sm:inline" style={{ color: 'var(--muted)' }}>{date}</span>
      <span className="text-2xl font-semibold tabular-nums tracking-tight">{time}</span>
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

  const canSubmit = email.trim() !== '' && password !== '' && !busy

  const submit = async e => {
    e.preventDefault()
    if (!canSubmit) return
    setBusy(true)
    setMsg('')
    try { await login(email, password) }
    catch { setMsg('Sign in failed. Check your email and password.') }
    setBusy(false)
  }

  return (
    <main className="lg-root lg-bg relative flex min-h-[100dvh] flex-col overflow-hidden">
      <style>{css}</style>

      {/* Top bar: live badge on the left, date and time on the right */}
      <header
        className="relative z-10 flex items-center justify-between px-5 sm:px-8 lg:px-12"
        style={{ paddingTop: 'max(1.25rem, env(safe-area-inset-top))' }}
      >
        <LiveBadge />
        <Clock />
      </header>

      {/* Centered sign-in card */}
      <section
        className="relative z-10 flex flex-1 items-center justify-center px-5 py-8 sm:px-8"
        style={{ paddingBottom: 'max(2rem, env(safe-area-inset-bottom))' }}
      >
        <div className="lg-in w-full max-w-[420px]">
          <div className="lg-card rounded-[32px] p-6 sm:p-9">
            {/* brand */}
            <div className="flex flex-col items-center text-center">
              <img
                src={`${import.meta.env.BASE_URL}assets/maha-news-logo.png`}
                alt="MAHAA NEWS"
                className="h-[72px] w-[72px] rounded-[20px] object-cover shadow-xl shadow-red-900/25"
              />
              <h1 className="mt-4 text-[26px] font-bold leading-tight tracking-[-0.02em]">MAHAA NEWS</h1>
              <p className="mt-1 text-[17px]" style={{ color: 'var(--muted)' }}>Sign in</p>
            </div>

            <form onSubmit={submit} className="mt-7" noValidate>
              {/* iOS grouped fields */}
              <div className="lg-group overflow-hidden rounded-[20px]">
                <label className="flex items-center gap-3 px-4">
                  <Mail size={20} className="shrink-0" style={{ color: 'var(--muted)' }} />
                  <input
                    className="lg-input min-w-0 flex-1 bg-transparent py-4 outline-none"
                    type="email"
                    inputMode="email"
                    placeholder="Email"
                    aria-label="Email"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                  />
                </label>

                <div className="ml-[52px] h-px" style={{ background: 'var(--sep)' }} />

                <label className="flex items-center gap-3 px-4">
                  <Lock size={20} className="shrink-0" style={{ color: 'var(--muted)' }} />
                  <input
                    className="lg-input min-w-0 flex-1 bg-transparent py-4 outline-none"
                    type={show ? 'text' : 'password'}
                    placeholder="Password"
                    aria-label="Password"
                    autoComplete="current-password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShow(s => !s)}
                    aria-label={show ? 'Hide password' : 'Show password'}
                    className="-mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#C8102E]"
                    style={{ color: 'var(--muted)' }}
                  >
                    {show ? <Eye size={20} /> : <EyeOff size={20} />}
                  </button>
                </label>
              </div>

              {(msg || error) && (
                <p
                  role="alert"
                  className="mt-4 rounded-2xl px-4 py-3 text-center text-[15px] font-medium text-[#C8102E]"
                  style={{ background: 'var(--err-bg)' }}
                >
                  {msg || error}
                </p>
              )}

              <button
                disabled={!canSubmit}
                className="lg-btn mt-6 flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-[17px] font-semibold tracking-[-0.01em] text-white focus-visible:outline focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#C8102E]/40"
              >
                {busy && <Loader2 size={20} className="animate-spin" />}
                {busy ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </div>
        </div>
      </section>
    </main>
  )
}