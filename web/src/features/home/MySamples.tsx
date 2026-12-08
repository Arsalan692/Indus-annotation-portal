import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight, ClipboardList, Search } from 'lucide-react'
import { anaResult, activeFindings, type Annotation } from '../../lib/annotation'
import { GROUP_BY_ID, INTENSITIES } from '../../config/patterns'
import { relativeTime } from '../../lib/time'
import { cn } from '../../lib/cn'
import { easeOut } from '../../lib/motion'
import { Segmented } from '../../components/ui/Segmented'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'

type Tab = 'drafts' | 'borderline' | 'done'

const PAGE = 15

function patternsLine(a: Annotation): string {
  const parts = activeFindings(a.data.nuclear).map((f) => {
    const g = GROUP_BY_ID[f.group]
    const i = INTENSITIES.find((x) => x.value === f.intensity)
    return `${g?.label ?? f.group} ${f.code ?? g?.codes ?? ''}${i ? ` ${i.label}` : ''}`.trim()
  })
  const cyto = activeFindings(a.data.cytoplasmic).length
  const mito = activeFindings(a.data.mitotic).length
  if (cyto) parts.push(`+ ${cyto} cytoplasmic`)
  if (mito) parts.push(`+ ${mito} mitotic`)
  return parts.join(' · ')
}

function resultLine(a: Annotation): string {
  const r = anaResult(a.data)
  if (r.result === 'Incomplete') return 'Not finished'
  return r.grade ? `${r.result} · ${r.grade}` : r.result
}

/** Your samples: drafts to finish, borderline calls to revisit, and everything you completed. */
export function MySamples({ items }: { items: Annotation[] }) {
  const drafts = useMemo(() => items.filter((a) => a.status === 'draft'), [items])
  const borderline = useMemo(() => items.filter((a) => a.status === 'submitted' && a.data.confidence === 'borderline'), [items])
  const done = useMemo(() => items.filter((a) => a.status === 'submitted'), [items])

  const [tab, setTab] = useState<Tab>(() => (drafts.length ? 'drafts' : 'done'))
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)

  const list = tab === 'drafts' ? drafts : tab === 'borderline' ? borderline : done
  const q = query.trim().replace(/^s-?/i, '')
  const filtered = q ? list.filter((a) => a.sampleCode.toLowerCase().includes(q.toLowerCase())) : list
  const visible = filtered.slice(0, shown)

  return (
    <section aria-labelledby="mine-title" className="rounded-[20px] border border-line bg-surface shadow-card">
      <header className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 id="mine-title" className="text-[15px] font-semibold text-ink">
            Your samples
          </h2>
          <p className="text-[13px] text-muted">Open any sample to look again or change your answers.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Segmented<Tab>
            label="Show"
            value={tab}
            onChange={(t) => {
              setTab(t)
              setShown(PAGE)
            }}
            options={[
              { value: 'drafts', label: `Drafts ${drafts.length}` },
              { value: 'borderline', label: `Borderline ${borderline.length}` },
              { value: 'done', label: `Done ${done.length}` },
            ]}
          />
          <label className="relative">
            <span className="sr-only">Find a sample code</span>
            <Search size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setShown(PAGE)
              }}
              placeholder="S-0417"
              className="h-10 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15 sm:w-36"
            />
          </label>
        </div>
      </header>

      {visible.length === 0 ? (
        <EmptyState icon={<ClipboardList size={20} />} title={emptyTitle(tab, !!q)}>
          {emptyText(tab, !!q)}
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line">
          <AnimatePresence initial={false} mode="popLayout">
            {visible.map((a, i) => (
              <motion.li
                key={a.sampleCode}
                layout="position"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: easeOut, delay: Math.min(i, 8) * 0.025 }}
              >
                <Link
                  to={`/annotate/${a.sampleCode}`}
                  className="group grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-5 py-3.5 transition-colors duration-150 hover:bg-canvas sm:px-6 md:grid-cols-[92px_minmax(0,1.1fr)_minmax(0,1.6fr)_auto_auto]"
                >
                  <span className="font-display text-[19px] tracking-[-.01em] text-ink">{a.sampleCode}</span>
                  <span className="text-[13px] font-medium text-ink md:order-none">{resultLine(a)}</span>
                  <span className="col-span-2 truncate text-[12.5px] text-muted md:col-span-1">{patternsLine(a) || '—'}</span>
                  <span className="flex items-center gap-1.5">
                    {a.status === 'draft' ? (
                      <Badge>Draft</Badge>
                    ) : a.data.confidence === 'borderline' ? (
                      <Badge tone="warn">Borderline</Badge>
                    ) : (
                      <Badge tone="accent">Done</Badge>
                    )}
                  </span>
                  <span className="flex items-center justify-end gap-1 text-xs text-muted">
                    {relativeTime(a.updatedAt)}
                    <ChevronRight size={16} className="text-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-accent" aria-hidden />
                  </span>
                </Link>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      {filtered.length > shown && (
        <div className={cn('border-t border-line px-5 py-3 text-center sm:px-6')}>
          <Button variant="ghost" onClick={() => setShown((n) => n + PAGE)}>
            Show more ({filtered.length - shown} left)
          </Button>
        </div>
      )}
    </section>
  )
}

function emptyTitle(tab: Tab, searching: boolean) {
  if (searching) return 'No sample with that code'
  return tab === 'drafts' ? 'No unfinished samples' : tab === 'borderline' ? 'No borderline calls' : 'Start with your first sample'
}

function emptyText(tab: Tab, searching: boolean) {
  if (searching) return 'Check the code, or switch tabs.'
  return tab === 'drafts'
    ? 'Samples you start but don’t finish wait here.'
    : tab === 'borderline'
      ? 'Samples you mark Borderline / not sure are collected here to revisit.'
      : 'Finished samples appear here, newest first.'
}
