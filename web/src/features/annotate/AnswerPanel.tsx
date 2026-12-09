import { useState } from 'react'
import { Ban, Keyboard, MessageSquarePlus } from 'lucide-react'
import { COMPARTMENTS, type ImageQuality } from '../../config/patterns'
import {
  allImagesUnusable,
  anaResult,
  setAllNegative,
  type AnnotationData,
  type Confidence,
  type Issue,
} from '../../lib/annotation'
import type { ManifestImage } from '../../lib/manifest'
import { cn } from '../../lib/cn'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { Kbd } from '../../components/ui/Kbd'
import { QualityList } from './QualityList'
import { CompartmentSection } from './CompartmentSection'

interface Props {
  sampleCode: string
  images: ManifestImage[]
  activeIndex: number
  onSelectImage: (i: number) => void
  data: AnnotationData
  onChange: (next: AnnotationData) => void
  issues: Issue[]
  showIssues: boolean
  status: 'new' | 'draft' | 'submitted'
  readOnly: boolean
  onShowShortcuts: () => void
}

function SectionTitle({ n, children, inRow }: { n: number; children: string; inRow?: boolean }) {
  return (
    <h2 className={cn('flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[.12em] text-ink-soft', !inRow && 'mb-3')}>
      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] tracking-normal text-white">{n}</span>
      {children}
    </h2>
  )
}

export function AnswerPanel({
  sampleCode,
  images,
  activeIndex,
  onSelectImage,
  data,
  onChange,
  issues,
  showIssues,
  status,
  readOnly,
  onShowShortcuts,
}: Props) {
  const [noteOpen, setNoteOpen] = useState(data.note.length > 0)
  const unusable = allImagesUnusable(data)
  const ana = anaResult(data)
  const issuesFor = (t: Issue['target']) => (showIssues ? issues.filter((i) => i.target === t).map((i) => i.message) : [])

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[.14em] text-muted">Sample</p>
          <p className="font-display text-[28px] leading-none tracking-[-.01em] text-ink">{sampleCode}</p>
        </div>
        <div className="flex items-center gap-2">
          {status === 'submitted' ? (
            <Badge tone="accent">Submitted</Badge>
          ) : status === 'draft' ? (
            <Badge>Draft</Badge>
          ) : (
            <Badge tone="outline">New</Badge>
          )}
          <button
            type="button"
            onClick={onShowShortcuts}
            className="hidden size-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-sunken hover:text-ink lg:flex"
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
          >
            <Keyboard size={17} />
          </button>
        </div>
      </div>

      {/* 1. Quality */}
      <div>
        <SectionTitle n={1}>Image quality</SectionTitle>
        <QualityList
          images={images}
          quality={data.imageQuality}
          activeIndex={activeIndex}
          onSelectImage={onSelectImage}
          onChange={(key, q: ImageQuality) => onChange({ ...data, imageQuality: { ...data.imageQuality, [key]: q } })}
          readOnly={readOnly}
        />
        <p className="mt-1.5 text-xs text-muted">All images start as Good. Flag only the ones with a problem.</p>
      </div>

      {/* 2. Findings */}
      <div>
        <div className="mb-3 flex min-h-8 items-center justify-between gap-2">
          <SectionTitle n={2} inRow>
            Findings
          </SectionTitle>
          {!readOnly && !unusable && (
            <Button
              size="sm"
              variant="ghost"
              icon={<Ban size={14} />}
              onClick={() => onChange(setAllNegative(data))}
              title="Set nuclear, cytoplasmic and mitotic to Negative (N)"
              className="-mr-2"
            >
              All negative
            </Button>
          )}
        </div>
        {unusable ? (
          <p className="rounded-[var(--radius-control)] border border-warn-line bg-warn-soft px-4 py-3 text-[13px] text-[#5f3f08]">
            Every image is marked Unusable, so no findings are needed. Save to move on.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {COMPARTMENTS.map((c) => (
              <CompartmentSection
                key={c.id}
                compartment={c.id}
                label={c.label}
                hint={c.hint}
                data={data}
                onChange={onChange}
                issues={issuesFor(c.id)}
                readOnly={readOnly}
              />
            ))}
          </div>
        )}
      </div>

      {/* 3. Overall */}
      <div>
        <SectionTitle n={3}>Overall</SectionTitle>
        <div className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-card">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[13px] text-muted">ANA result (from nuclear)</p>
            <p className="text-right text-[14px] font-semibold text-ink">
              {ana.result === 'Incomplete' ? <span className="font-normal text-faint">Not decided yet</span> : ana.result}
              {ana.grade && <span className="ml-1.5 font-normal text-ink-soft">· {ana.grade}</span>}
            </p>
          </div>

          <div
            id="section-confidence"
            className={cn(
              'scroll-mt-4 rounded-[var(--radius-control)] transition-shadow duration-200',
              issuesFor('confidence').length > 0 && 'shadow-[0_0_0_3px_var(--color-warn-soft)] ring-1 ring-warn-line',
            )}
          >
            <p className="mb-1.5 text-[13px] font-medium text-ink">How sure are you?</p>
            <fieldset disabled={readOnly}>
              <Segmented<Confidence>
                label="Confidence"
                block
                size="lg"
                value={data.confidence}
                onChange={(v) => onChange({ ...data, confidence: v })}
                options={[
                  { value: 'confident', label: 'Confident' },
                  { value: 'borderline', label: 'Borderline / not sure' },
                ]}
              />
            </fieldset>
            {issuesFor('confidence').map((m) => (
              <p key={m} role="alert" className="mt-1.5 text-[12.5px] font-medium text-warn">
                {m}
              </p>
            ))}
          </div>

          {noteOpen || readOnly ? (
            <div>
              <label htmlFor="sample-note" className="mb-1.5 block text-[13px] font-medium text-ink">
                Note <span className="font-normal text-muted">(optional)</span>
              </label>
              <textarea
                id="sample-note"
                value={data.note}
                readOnly={readOnly}
                maxLength={500}
                onChange={(e) => onChange({ ...data, note: e.target.value })}
                placeholder="Anything unusual about this sample"
                className="min-h-20 w-full resize-y rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2.5 text-sm leading-relaxed text-ink placeholder:text-faint focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setNoteOpen(true)}
              className="inline-flex items-center gap-2 self-start text-[13px] font-medium text-accent-strong hover:underline"
            >
              <MessageSquarePlus size={15} aria-hidden /> Add a note (optional)
            </button>
          )}
        </div>
      </div>

      <p className="hidden items-center gap-1.5 pb-1 text-xs text-muted lg:flex">
        <Kbd>Ctrl</Kbd>+<Kbd>Enter</Kbd> saves and opens the next sample · <Kbd>?</Kbd> all shortcuts
      </p>
    </div>
  )
}
