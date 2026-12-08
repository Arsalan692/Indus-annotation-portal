import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { AnimatedNumber } from '../../components/ui/AnimatedNumber'
import { cn } from '../../lib/cn'
import { easeOut } from '../../lib/motion'
import type { PoolCounts } from '../../lib/pool'
import { formatDuration } from '../../lib/time'

interface Props {
  counts: PoolCounts
  doneToday: number
  avgSeconds: number | null
}

const SEGMENTS = [
  { key: 'me', label: 'By you', className: 'bg-accent' },
  { key: 'team', label: 'Rest of the team', className: 'bg-[#8fb0ee]' },
  { key: 'progress', label: 'In progress', className: 'bg-[repeating-linear-gradient(135deg,#c9d6ef_0_4px,#e3eaf7_4px_8px)]' },
] as const

/** Team progress: a big count, one stacked bar (you, rest of team, in progress, not started) and personal stats. */
export function ProgressCard({ counts, doneToday, avgSeconds }: Props) {
  const { total, submitted, submittedByMe, inProgress, myDrafts, free } = counts
  const values = { me: submittedByMe, team: submitted - submittedByMe, progress: inProgress }
  const pct = total ? Math.round((submitted / total) * 1000) / 10 : 0

  return (
    <section aria-labelledby="progress-title" className="rounded-[20px] border border-line bg-surface p-5 shadow-card sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="progress-title" className="text-[13px] font-medium text-muted">
            Team progress
          </h2>
          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2.5 font-display tracking-[-.02em] text-ink">
            <AnimatedNumber value={submitted} className="text-[52px] leading-none tabular-nums" />
            <span className="text-[22px] text-faint">/ {total.toLocaleString()}</span>
          </p>
          <p className="mt-1 text-[13px] text-muted">samples labelled</p>
        </div>
        <div className="text-right">
          <AnimatedNumber value={pct} format={(n) => `${n.toFixed(1)}%`} className="font-display text-[26px] tabular-nums text-accent-strong" />
          <p className="text-xs text-muted">complete</p>
        </div>
      </div>

      {/* Stacked bar */}
      <div
        className="mt-6 flex h-3 overflow-hidden rounded-full bg-sunken ring-1 ring-inset ring-line"
        role="img"
        aria-label={`${submittedByMe} by you, ${values.team} by the rest of the team, ${inProgress} in progress, ${free} not started, of ${total}`}
      >
        {SEGMENTS.map((s, i) => (
          <motion.div
            key={s.key}
            className={cn('h-full', s.className)}
            initial={{ width: 0 }}
            animate={{ width: total ? `${(values[s.key] / total) * 100}%` : 0 }}
            transition={{ duration: 1.1, ease: easeOut, delay: 0.1 + i * 0.12 }}
          />
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-soft">
        {SEGMENTS.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className={cn('size-2.5 rounded-full', s.className)} aria-hidden />
            {s.label} <span className="tabular-nums text-muted">{values[s.key].toLocaleString()}</span>
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-sunken ring-1 ring-inset ring-line-strong" aria-hidden />
          Not started <span className="tabular-nums text-muted">{free.toLocaleString()}</span>
        </li>
      </ul>

      {/* Personal stats */}
      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line md:grid-cols-4">
        <Stat label="Done by you" value={<AnimatedNumber value={submittedByMe} className="tabular-nums" />} />
        <Stat label="Your drafts" value={<AnimatedNumber value={myDrafts} className="tabular-nums" />} hint={myDrafts ? 'Waiting to be finished' : undefined} />
        <Stat label="Labelled today" value={<AnimatedNumber value={doneToday} className="tabular-nums" />} />
        <Stat label="Average per sample" value={avgSeconds === null ? <span className="text-faint">—</span> : formatDuration(avgSeconds)} />
      </dl>
    </section>
  )
}

function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="bg-surface px-4 py-3.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 font-display text-[26px] leading-tight tracking-[-.01em] text-ink">{value}</dd>
      {hint && <dd className="text-[11.5px] text-warn">{hint}</dd>}
    </div>
  )
}
