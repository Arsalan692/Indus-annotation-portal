import { useEffect, useState } from 'react'
import { History } from 'lucide-react'
import { usePortalData } from '../../app/portalData'
import { describeChanges } from '../../lib/annotation'
import { relativeTime } from '../../lib/time'
import type { HistoryEntry } from '../../store/annotations'
import { Spinner } from '../../components/ui/Spinner'

/** Admins: every change made to this sample after it was submitted, newest first. */
export function SampleHistory({ code, refreshKey }: { code: string; refreshKey: string }) {
  const portal = usePortalData()
  const [state, setState] = useState<{ key: string; entries: HistoryEntry[] | null; error: string | null }>({
    key: '',
    entries: null,
    error: null,
  })
  const want = `${code}|${refreshKey}`

  useEffect(() => {
    let alive = true
    portal
      .history(code)
      .then((entries) => alive && setState({ key: want, entries, error: null }))
      .catch((e: unknown) => alive && setState({ key: want, entries: null, error: e instanceof Error ? e.message : 'Could not load.' }))
    return () => {
      alive = false
    }
    // Reload after each save of this sample.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want])

  const loading = state.key !== want

  return (
    <section aria-labelledby="history-title" className="mt-6 border-t border-line pt-5">
      <h2 id="history-title" className="mb-3 flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[.12em] text-ink-soft">
        <History size={15} aria-hidden /> Change history
        <span className="font-normal normal-case tracking-normal text-muted">(admins only)</span>
      </h2>
      {loading ? (
        <p className="flex items-center gap-2 text-[13px] text-muted">
          <Spinner size={13} /> Loading…
        </p>
      ) : state.error ? (
        <p className="text-[13px] text-danger">{state.error}</p>
      ) : !state.entries?.length ? (
        <p className="text-[13px] text-muted">No changes since it was submitted.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {state.entries.map((h) => {
            const lines = describeChanges(h.oldData, h.newData)
            return (
              <li key={h.id} className="rounded-[var(--radius-control)] border border-line bg-surface px-3.5 py-2.5">
                <p className="text-[13px] text-ink">
                  <span className="font-semibold">{h.changedByName || 'Someone'}</span>{' '}
                  <span className="text-muted">· {relativeTime(h.changedAt)}</span>
                </p>
                <ul className="mt-1 flex flex-col gap-0.5 text-[12.5px] leading-relaxed text-ink-soft">
                  {(lines.length ? lines : ['Saved with no visible change']).map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
