import { useState } from 'react'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { ChevronDown, Layers, Plus, X } from 'lucide-react'
import { INTENSITIES, QUALITIES } from '../../config/patterns'
import {
  anaResult,
  canHaveOwnAnswer,
  hasOwnAnswer,
  ownAnswerDiffers,
  ownAnswerKeys,
  scopedData,
  strongest,
  type AnnotationData,
} from '../../lib/annotation'
import { type ManifestImage } from '../../lib/manifest'
import { HostImg } from './HostImg'
import { cn } from '../../lib/cn'
import { Segmented } from '../../components/ui/Segmented'
import { ConfirmDialog } from '../../components/ui/Dialog'

const WHOLE = '__sample__'

interface Props {
  images: ManifestImage[]
  data: AnnotationData
  /** Image key being answered, or null for the whole sample. */
  scope: string | null
  onScope: (key: string | null) => void
  onStart: (key: string) => void
  onRemove: (key: string) => void
  /** Image keys whose own answer still has problems (only when problems are being shown). */
  incomplete: Set<string>
  sampleIncomplete: boolean
  viewerIndex: number
  onShowImage: (i: number) => void
  readOnly: boolean
}

/** 2 → "2"; 2, 4 → "2 and 4"; 1, 3, 5 → "1, 3 and 5". */
function listNumbers(ns: number[]): string {
  return ns.length < 2 ? ns.join('') : `${ns.slice(0, -1).join(', ')} and ${ns[ns.length - 1]}`
}

/** "Negative", "Positive 2+", or "Not finished": the ANA result of one answer, short. */
function shortResult(d: AnnotationData): string {
  const r = anaResult(d)
  if (r.result === 'Negative') return 'Negative'
  if (r.result === 'Positive') {
    const s = strongest(d.nuclear.findings)
    return `Positive ${INTENSITIES.find((i) => i.value === s)?.label ?? ''}`.trim()
  }
  if (r.result === 'Not assessable') return 'Not assessable'
  return 'Not finished'
}

/**
 * Chooses which answer the findings below belong to: the whole sample, or one image that looks
 * different and has its own answer. Only shown for samples with 2 or more images.
 */
export function AnswerScope({
  images,
  data,
  scope,
  onScope,
  onStart,
  onRemove,
  incomplete,
  sampleIncomplete,
  viewerIndex,
  onShowImage,
  readOnly,
}: Props) {
  const [confirmKey, setConfirmKey] = useState<string | null>(null)
  if (images.length < 2) return null

  const own = ownAnswerKeys(data)
  const number = (key: string) => images.findIndex((im) => im.key === key) + 1
  const candidates = images.filter((im) => !hasOwnAnswer(data, im.key))
  const canAdd = !readOnly && candidates.some((im) => canHaveOwnAnswer(data, im.key))

  const addMenu = canAdd && (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button
          type="button"
          className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-accent-strong transition-colors hover:bg-accent-soft"
        >
          <Plus size={15} aria-hidden />
          {own.length ? 'Another image' : 'Give it its own answer'}
          <ChevronDown size={14} aria-hidden className="opacity-70" />
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={6} className="menu-enter z-50 min-w-56 rounded-[var(--radius-card)] border border-line bg-surface p-1.5 shadow-pop">
          <Menu.Label className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-[.1em] text-muted">Which image looks different?</Menu.Label>
          {candidates.map((im) => {
            const n = number(im.key)
            const allowed = canHaveOwnAnswer(data, im.key)
            const q = data.imageQuality[im.key] ?? 'good'
            return (
              <Menu.Item
                key={im.key}
                disabled={!allowed}
                onSelect={() => onStart(im.key)}
                className="flex cursor-pointer items-center gap-2.5 rounded-md py-1.5 pl-1.5 pr-3 text-sm text-ink-soft outline-none data-[disabled]:cursor-default data-[disabled]:opacity-50 data-[highlighted]:bg-sunken data-[highlighted]:text-ink"
              >
                <HostImg image={im} kind="thumb" className="h-8 w-11 shrink-0 rounded bg-viewer object-cover" draggable={false} />
                <span className="flex-1">Image {n}</span>
                {q !== 'good' && <span className="text-xs text-muted">{QUALITIES.find((x) => x.value === q)?.label}</span>}
              </Menu.Item>
            )
          })}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )

  // No image has its own answer yet: one quiet line offering it.
  if (own.length === 0) {
    if (!canAdd) return null
    return (
      <div className="mb-3 flex items-center justify-between gap-2 rounded-[var(--radius-control)] border border-dashed border-line-strong px-3 py-1.5">
        <p className="flex min-w-0 items-center gap-2 text-[13px] text-muted">
          <Layers size={15} aria-hidden className="shrink-0" />
          One image looks different?
        </p>
        {addMenu}
      </div>
    )
  }

  const value = scope ?? WHOLE
  const scopeNumber = scope ? number(scope) : 0
  const flag = (text: string, problem: boolean) => <span className={cn(problem && 'font-medium text-warn')}>{problem ? 'Not finished' : text}</span>

  return (
    <div className="mb-3 rounded-[var(--radius-card)] border border-line bg-surface p-3 shadow-card">
      <div className="mb-2 flex min-h-8 items-center justify-between gap-2">
        <p className="text-[13px] font-medium text-ink">Answering for</p>
        {addMenu}
      </div>
      <Segmented<string>
        label="Answering for"
        block
        // Many images: options wrap onto more rows instead of squeezing (3 a row on a phone).
        className="flex-wrap [&>[role=radio]]:min-w-[100px] [&>[role=radio]]:py-1 [&_span]:whitespace-nowrap"
        value={value}
        onChange={(v) => onScope(v === WHOLE ? null : v)}
        options={[
          { value: WHOLE, label: 'Whole sample', hint: flag(shortResult(data), sampleIncomplete) },
          ...own.map((key) => ({
            value: key,
            label: `Image ${number(key)}`,
            hint: flag(shortResult(scopedData(data, key)), incomplete.has(key)),
          })),
        ]}
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12.5px] leading-snug text-muted">
        {scope ? (
          <>
            <p className="min-w-0">
              Answering for <span className="font-medium text-ink">image {scopeNumber} only</span>. The other images use the whole-sample answer.
              {viewerIndex + 1 !== scopeNumber && (
                <>
                  {' '}
                  <button type="button" onClick={() => onShowImage(scopeNumber - 1)} className="font-medium text-accent-strong hover:underline">
                    Show image {scopeNumber}
                  </button>
                </>
              )}
            </p>
            {!readOnly && (
              <button
                type="button"
                onClick={() => (ownAnswerDiffers(data, scope) ? setConfirmKey(scope) : onRemove(scope))}
                className="-mr-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 font-medium text-ink-soft transition-colors hover:bg-sunken hover:text-ink"
              >
                <X size={13} aria-hidden /> Remove own answer
              </button>
            )}
          </>
        ) : (
          <p>
            {own.length === 1
              ? `Image ${number(own[0])} has its own answer; every other image uses this one.`
              : `Images ${listNumbers(own.map(number))} have their own answers; every other image uses this one.`}
          </p>
        )}
      </div>

      <ConfirmDialog
        open={confirmKey !== null}
        onOpenChange={(o) => !o && setConfirmKey(null)}
        title={`Remove image ${confirmKey ? number(confirmKey) : ''}’s own answer?`}
        description="It will use the whole-sample answer again, and what you changed for this image is lost."
        confirmLabel="Remove"
        onConfirm={() => confirmKey && onRemove(confirmKey)}
        danger
      />
    </div>
  )
}
