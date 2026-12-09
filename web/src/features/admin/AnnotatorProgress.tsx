import { BarChart3 } from 'lucide-react'
import type { AnnotatorProgress as Row } from '../../lib/teamProgress'
import { formatDuration, relativeTime } from '../../lib/time'
import { EmptyState } from '../../components/ui/EmptyState'

interface Props {
  rows: Row[]
  total: number
  meId?: string
}

const num = (n: number) => (n ? n.toLocaleString() : <span className="text-faint">0</span>)

/** Progress per annotator: a table on wider screens, stacked cards on a phone. */
export function AnnotatorProgress({ rows, total, meId }: Props) {
  const finished = rows.reduce((n, r) => n + r.submitted, 0)
  const pct = total ? Math.round((finished / total) * 1000) / 10 : 0
  const best = Math.max(1, ...rows.map((r) => r.submitted))

  return (
    <section aria-labelledby="progress-title" className="mb-5 rounded-[20px] border border-line bg-surface shadow-card">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
        <div>
          <h2 id="progress-title" className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            <BarChart3 size={16} className="text-muted" aria-hidden /> Progress by annotator
          </h2>
          <p className="text-[13px] text-muted">Finished samples count once they are saved with Save &amp; next.</p>
        </div>
        <p className="text-[13px] text-muted">
          <span className="font-display text-[22px] tracking-[-.01em] text-ink tabular-nums">{finished.toLocaleString()}</span> of {total.toLocaleString()} finished ·{' '}
          <span className="font-medium text-ink">{pct}%</span>
        </p>
      </header>

      {rows.length === 0 ? (
        <EmptyState icon={<BarChart3 size={20} />} title="Nothing labelled yet">
          Each annotator’s numbers appear here once they start.
        </EmptyState>
      ) : (
        <>
          {/* Laptop and tablet */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[720px] text-left text-[13.5px]">
              <thead>
                <tr className="text-[11.5px] uppercase tracking-[.08em] text-muted">
                  <th scope="col" className="px-6 py-3 font-medium">Annotator</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Finished</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Drafts</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Borderline</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Today</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Last 7 days</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Avg time</th>
                  <th scope="col" className="px-6 py-3 text-right font-medium">Last active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line border-t border-line">
                {rows.map((r) => (
                  <tr key={r.id} className="tabular-nums">
                    <th scope="row" className="px-6 py-3 font-normal">
                      <span className="block font-medium text-ink">
                        {r.name} {r.id === meId && <span className="font-normal text-muted">· you</span>}
                      </span>
                      <span className="mt-1.5 block h-1.5 w-full max-w-48 overflow-hidden rounded-full bg-sunken" aria-hidden>
                        <span className="block h-full rounded-full bg-accent" style={{ width: `${(r.submitted / best) * 100}%` }} />
                      </span>
                    </th>
                    <td className="px-3 py-3 text-right font-semibold text-ink">{num(r.submitted)}</td>
                    <td className="px-3 py-3 text-right text-ink-soft">{num(r.drafts)}</td>
                    <td className="px-3 py-3 text-right text-ink-soft">{num(r.borderline)}</td>
                    <td className="px-3 py-3 text-right text-ink-soft">{num(r.today)}</td>
                    <td className="px-3 py-3 text-right text-ink-soft">{num(r.last7Days)}</td>
                    <td className="px-3 py-3 text-right text-ink-soft">{r.avgSeconds === null ? <span className="text-faint">—</span> : formatDuration(r.avgSeconds)}</td>
                    <td className="px-6 py-3 text-right text-ink-soft">{r.lastActive ? relativeTime(r.lastActive) : <span className="text-faint">never</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Phone */}
          <ul className="divide-y divide-line sm:hidden">
            {rows.map((r) => (
              <li key={r.id} className="px-5 py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate font-medium text-ink">
                    {r.name} {r.id === meId && <span className="font-normal text-muted">· you</span>}
                  </p>
                  <p className="shrink-0 text-sm text-muted">
                    <span className="font-semibold text-ink tabular-nums">{r.submitted.toLocaleString()}</span> finished
                  </p>
                </div>
                <dl className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1.5 text-[12.5px]">
                  <Stat label="Drafts" value={r.drafts} />
                  <Stat label="Borderline" value={r.borderline} />
                  <Stat label="Today" value={r.today} />
                  <Stat label="7 days" value={r.last7Days} />
                  <Stat label="Avg time" value={r.avgSeconds === null ? '—' : formatDuration(r.avgSeconds)} />
                  <Stat label="Active" value={r.lastActive ? relativeTime(r.lastActive) : 'never'} />
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted">{label}</dt>
      <dd className="truncate font-medium text-ink tabular-nums">{typeof value === 'number' ? value.toLocaleString() : value}</dd>
    </div>
  )
}
