import { useMemo } from 'react'
import { motion } from 'motion/react'
import { ArrowRight, CheckCircle2, Keyboard, Shield } from 'lucide-react'
import { Page, PageHeader } from '../../components/layout/Page'
import { ButtonLink } from '../../components/ui/Button'
import { Kbd } from '../../components/ui/Kbd'
import { useSession } from '../../app/session'
import { usePortalData } from '../../app/portalData'
import { greeting, shortName } from '../../lib/greeting'
import { continueTarget, mine, poolCounts } from '../../lib/pool'
import { isSameDay } from '../../lib/time'
import { easeOut } from '../../lib/motion'
import { useLoadGate } from '../annotate/LoadState'
import { ProgressCard } from './ProgressCard'
import { MySamples } from './MySamples'

const appear = (i: number) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, ease: easeOut, delay: 0.05 + i * 0.08 },
})

export function HomePage() {
  const { session } = useSession()
  const portal = usePortalData()
  const gate = useLoadGate()

  const stats = useMemo(() => {
    if (!session) return null
    const counts = poolCounts(portal.order, portal.annotationByCode, session.userId)
    const my = mine(portal.annotationByCode, session.userId)
    const finished = my.filter((a) => a.status === 'submitted')
    const doneToday = finished.filter((a) => a.submittedAt && isSameDay(a.submittedAt)).length
    const timed = finished.filter((a) => a.secondsSpent > 0)
    const avgSeconds = timed.length ? timed.reduce((s, a) => s + a.secondsSpent, 0) / timed.length : null
    const target = continueTarget(portal.order, portal.annotationByCode, session.userId)
    const resumingDraft = !!target && portal.annotationByCode.get(target)?.annotatorId === session.userId
    return { counts, my, doneToday, avgSeconds, target, resumingDraft }
  }, [portal.order, portal.annotationByCode, session])

  if (gate) return gate
  if (!session || !stats) return null

  const { counts, my, doneToday, avgSeconds, target, resumingDraft } = stats

  return (
    <Page wide>
      <PageHeader
        eyebrow="Home"
        title={
          <>
            {greeting()}, {shortName(session.name)}
            <span className="text-accent">.</span>
          </>
        }
        description={
          counts.free === 0 && counts.inProgress === 0
            ? 'Every sample has been labelled. Thank you.'
            : 'Pick up where you left off. Each sample is labelled once, by one member of the team.'
        }
        actions={
          target ? (
            <ButtonLink to={`/annotate/${target}`} variant="primary" size="lg" iconRight={<ArrowRight size={18} />}>
              {resumingDraft ? 'Finish your draft' : my.length ? 'Continue labelling' : 'Start labelling'}
            </ButtonLink>
          ) : (
            <span className="inline-flex h-12 items-center gap-2 rounded-[var(--radius-control)] border border-line bg-surface px-4 text-sm text-ink-soft">
              <CheckCircle2 size={17} className="text-accent" aria-hidden /> No samples left to start
            </span>
          )
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <motion.div {...appear(0)}>
          <ProgressCard counts={counts} doneToday={doneToday} avgSeconds={avgSeconds} />
        </motion.div>

        <motion.aside {...appear(1)} className="flex flex-col gap-5">
          <section className="rounded-[20px] border border-line bg-surface p-5 shadow-card sm:p-6">
            <h2 className="text-[15px] font-semibold text-ink">How it works</h2>
            <ol className="mt-3 flex flex-col gap-3 text-[13.5px] leading-relaxed text-ink-soft">
              {[
                'Open the next sample: all of its images are on one screen.',
                'Flag any poor image, then mark nuclear, cytoplasmic and mitotic findings.',
                'Choose Confident or Borderline, then Save & next.',
              ].map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="font-display text-[17px] leading-6 tabular-nums text-accent">0{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            <p className="mt-4 hidden items-center gap-1.5 border-t border-line pt-3 text-xs text-muted lg:flex">
              <Keyboard size={14} aria-hidden /> <Kbd>N</Kbd> all negative · <Kbd>Ctrl</Kbd>+<Kbd>Enter</Kbd> save &amp; next
            </p>
          </section>

          {session.role === 'admin' && (
            <section className="flex items-center justify-between gap-3 rounded-[20px] border border-line bg-surface p-5 shadow-card sm:p-6">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                  <Shield size={16} className="text-muted" aria-hidden /> Admin
                </h2>
                <p className="text-[13px] text-muted">Progress per annotator and the data export.</p>
              </div>
              <ButtonLink to="/admin">Open</ButtonLink>
            </section>
          )}
        </motion.aside>

        <motion.div {...appear(2)} className="lg:col-span-2">
          <MySamples items={my} />
        </motion.div>
      </div>
    </Page>
  )
}
