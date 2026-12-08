import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Image as ImageIcon, MousePointerClick, Save } from 'lucide-react'
import { APP, LOCAL_MODE } from '../../config/app'
import { BrandMark } from '../../components/brand/BrandMark'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/Field'
import { Segmented } from '../../components/ui/Segmented'
import { Banner } from '../../components/ui/Banner'
import { FullPageSpinner } from '../../components/ui/Spinner'
import { useSession } from '../../app/session'
import type { Role } from '../../store/types'

const POINTS = [
  { icon: MousePointerClick, title: 'Tick, don’t type', text: 'Nuclear, cytoplasmic and mitotic patterns with ICAP codes, each with its intensity.' },
  { icon: ImageIcon, title: 'Original image quality', text: 'Every field is shown at full resolution, exactly as it was captured.' },
  { icon: Save, title: 'Saved as you go', text: 'Stop any time; your place and your answers are kept.' },
]

export function LoginPage() {
  const { status, session, signIn } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('annotator')
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)

  if (status === 'loading') return <FullPageSpinner />
  if (session) return <Navigate to={from} replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(undefined)
    setBusy(true)
    try {
      await signIn({ kind: 'local', name, role })
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.')
      setBusy(false)
    }
  }

  return (
    <div className="min-h-full bg-canvas">
      <div className="mx-auto grid min-h-full max-w-6xl lg:grid-cols-[1.05fr_1fr]">
        {/* Introduction (stacks above the form on small screens) */}
        <section className="flex flex-col justify-between gap-10 px-6 pb-4 pt-8 sm:px-10 lg:py-14">
          <div className="flex items-center gap-3">
            <BrandMark size={36} />
            <div className="leading-tight">
              <p className="font-display text-xl text-ink">{APP.name}</p>
              <p className="text-[10.5px] font-medium uppercase tracking-[.1em] text-muted sm:text-[11px] sm:tracking-[.14em]">
                {APP.hospital} <span className="whitespace-nowrap">· {APP.partner}</span>
              </p>
            </div>
          </div>

          <div className="page-enter">
            <p className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[.16em] text-[#607088]">
              <span className="h-px w-5 bg-accent" aria-hidden /> HEp-2 IIF annotation
            </p>
            <h1 className="mt-4 font-display text-[clamp(34px,4.4vw,54px)] leading-[1.06] tracking-[-.03em] text-ink">
              Label each sample once,
              <br className="hidden sm:block" /> carefully<span className="text-accent">.</span>
            </h1>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">
              Your readings of the {APP.dataset} images build the reference set for Indus’s ANA pattern research.
            </p>

            <ul className="mt-8 hidden max-w-md flex-col gap-5 lg:flex">
              {POINTS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-4">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-accent">
                    <Icon size={17} aria-hidden />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-ink">{title}</span>
                    <span className="block text-[13px] leading-relaxed text-muted">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="hidden text-xs text-faint lg:block">
            {APP.hospital} · {APP.partner} · {APP.university}
          </p>
        </section>

        {/* Sign-in */}
        <section className="flex items-start justify-center px-4 pb-10 sm:px-10 lg:items-center lg:py-14">
          <div className="page-enter w-full max-w-md rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-card sm:p-8">
            <h2 className="font-display text-[26px] leading-tight tracking-[-.015em] text-ink">Sign in</h2>

            {LOCAL_MODE ? (
              <>
                <Banner tone="warn" className="mt-4" title="Test mode">
                  No password yet. Answers are kept only in this browser. Real accounts arrive before the portal goes live.
                </Banner>
                <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-5" noValidate>
                  <TextField
                    label="Your name"
                    placeholder="e.g. Sidra"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    error={error}
                    autoFocus
                  />
                  <div>
                    <p id="role-label" className="mb-1.5 text-[13px] font-medium text-ink">
                      Role
                    </p>
                    <Segmented<Role>
                      label="Role"
                      block
                      size="lg"
                      value={role}
                      onChange={setRole}
                      options={[
                        { value: 'annotator', label: 'Annotator' },
                        { value: 'admin', label: 'Admin' },
                      ]}
                    />
                    <p className="mt-1.5 text-xs text-muted">Admins also see team progress and the data export.</p>
                  </div>
                  <Button type="submit" variant="primary" size="lg" block loading={busy} iconRight={<ArrowRight size={18} />}>
                    Enter test mode
                  </Button>
                </form>
              </>
            ) : (
              <Banner tone="info" className="mt-4">
                Account sign-in is set up in Phase 5.
              </Banner>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
