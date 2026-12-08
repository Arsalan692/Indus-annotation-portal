import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight } from 'lucide-react'
import { APP, LOCAL_MODE } from '../../config/app'
import { BrandMark } from '../../components/brand/BrandMark'
import { Button } from '../../components/ui/Button'
import { TextField } from '../../components/ui/Field'
import { Segmented } from '../../components/ui/Segmented'
import { Banner } from '../../components/ui/Banner'
import { FullPageSpinner } from '../../components/ui/Spinner'
import { easeOut } from '../../lib/motion'
import { useSession } from '../../app/session'
import type { Role } from '../../store/types'
import { SpecimenShowcase } from './SpecimenShowcase'

/** Staggered entrance. */
const rise = (i: number) => ({
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.6, ease: easeOut, delay: 0.08 + i * 0.07 },
})

const STEPS = ['Tick patterns and intensity', 'Original image quality', 'Saved as you go']

export function LoginPage() {
  const { status, session, signIn } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [name, setName] = useState('')
  const [role, setRole] = useState<Role>('annotator')
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  // Focus the name box straight away only on wide screens; on phones it would scroll past the
  // introduction and pop up the keyboard.
  const [wide] = useState(() => window.matchMedia('(min-width: 1024px)').matches)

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
    <div className="flex min-h-full flex-col overflow-x-hidden bg-canvas">
      {/* Top line: portal and partners */}
      <motion.header {...rise(0)} className="mx-auto flex w-full max-w-[1280px] items-center justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-7 lg:px-12">
        <div className="flex items-center gap-2.5">
          <BrandMark size={32} />
          <span className="font-display text-[19px] tracking-[-.01em] text-ink">{APP.name}</span>
        </div>
        <p className="hidden text-[12px] font-medium tracking-[.02em] text-muted md:block">
          {APP.hospital} <span className="mx-1.5 text-line-strong">|</span> {APP.partner}
        </p>
      </motion.header>

      <main className="mx-auto grid w-full max-w-[1280px] flex-1 items-center gap-12 px-5 pb-10 pt-8 sm:px-8 lg:grid-cols-[1.12fr_1fr] lg:gap-16 lg:px-12 lg:pt-4">
        {/* Introduction and specimens */}
        <section className="min-w-0">
          <motion.p {...rise(1)} className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[.18em] text-[#607088]">
            <span className="h-px w-6 bg-accent" aria-hidden /> HEp-2 IIF annotation
          </motion.p>
          <motion.h1
            {...rise(2)}
            className="mt-4 font-display text-[clamp(38px,4.8vw,64px)] leading-[1.03] tracking-[-.035em] text-ink"
          >
            Label each sample
            <br /> once, <span className="italic text-accent-strong">carefully</span>.
          </motion.h1>
          <motion.p {...rise(3)} className="mt-4 max-w-md text-[15px] leading-relaxed text-muted">
            Your readings of the {APP.dataset} images build the reference set for Indus’s ANA pattern research.
          </motion.p>
          <motion.ol {...rise(4)} className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-2 text-[13px] text-ink-soft">
                <span className="font-display text-[15px] tabular-nums text-accent">0{i + 1}</span>
                {s}
              </li>
            ))}
          </motion.ol>

          <SpecimenShowcase className="mx-auto mt-12 aspect-[1.75/1] w-full max-w-[600px] lg:mx-0 lg:mt-10 lg:max-w-[520px] 2xl:max-w-[600px]" />
          <p className="mt-7 text-[11px] text-faint">Generated illustrations, not patient images.</p>
        </section>

        {/* Sign-in */}
        <motion.section
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.6, ease: easeOut, delay: 0.25 }}
          className="w-full max-w-[440px] justify-self-center rounded-[20px] border border-line bg-surface p-6 shadow-[0_1px_2px_rgb(20_33_61/.04),0_24px_48px_-24px_rgb(20_33_61/.18)] sm:p-8 lg:justify-self-end"
          aria-labelledby="signin-title"
        >
          <h2 id="signin-title" className="font-display text-[30px] leading-tight tracking-[-.02em] text-ink">
            Sign in
          </h2>
          <p className="mt-1 text-sm text-muted">Use the name the team knows you by.</p>

          {LOCAL_MODE ? (
            <>
              <Banner tone="warn" className="mt-5" title="Test mode">
                No password yet. Answers are kept only in this browser. Real accounts arrive before the portal goes live.
              </Banner>
              <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-5" noValidate>
                <TextField
                  label="Your name"
                  placeholder="Sidra"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  error={error}
                  autoFocus={wide}
                />
                <div>
                  <p className="mb-1.5 text-[13px] font-medium text-ink">Role</p>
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
            <Banner tone="info" className="mt-5">
              Account sign-in is set up in Phase 5.
            </Banner>
          )}
        </motion.section>
      </main>

      <footer className="mx-auto w-full max-w-[1280px] px-5 pb-6 text-[11.5px] text-faint sm:px-8 lg:px-12">
        {APP.hospital} · {APP.partner} · {APP.university}
      </footer>
    </div>
  )
}
