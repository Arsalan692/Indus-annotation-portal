import { useState } from 'react'
import { Ban, Keyboard, MessageSquarePlus } from 'lucide-react'
import { COMPARTMENTS, TITERS, type ImageQuality, type Titer } from '../../config/patterns'
import {
  allImagesUnusable,
  anaResult,
  applyScoped,
  ownAnswerKeys,
  scopedData,
  setAllNegative,
  setImageQuality,
  type AnaResult,
  type AnnotationData,
  type Confidence,
  type Issue,
} from '../../lib/annotation'
import type { ManifestImage } from '../../lib/manifest'
import { cn } from '../../lib/cn'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { ChoicePills } from '../../components/ui/ChoicePills'
import { Segmented } from '../../components/ui/Segmented'
import { Kbd } from '../../components/ui/Kbd'
import { QualityList } from './QualityList'
import { CompartmentSection } from './CompartmentSection'
import { AnswerScope } from './AnswerScope'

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
  /** Image key whose own answer is being edited, or null for the whole sample. */
  scope: string | null
  onScope: (key: string | null) => void
  onStartOwn: (key: string) => void
  onRemoveOwn: (key: string) => void
}

function ResultText({ ana }: { ana: AnaResult }) {
  return (
    <>
      {ana.result === 'Incomplete' ? <span className="font-normal text-faint">Not decided yet</span> : ana.result}
      {ana.grade && <span className="ml-1.5 font-normal text-ink-soft">· {ana.grade}</span>}
    </>
  )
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
  scope,
  onScope,
  onStartOwn,
  onRemoveOwn,
}: Props) {
  const [noteOpen, setNoteOpen] = useState(data.note.length > 0)
  const unusable = allImagesUnusable(data)
  const ana = anaResult(data)
  const own = ownAnswerKeys(data)
  // The findings shown below: the whole sample's, or one image's own answer.
  const view = scopedData(data, scope)
  const editView = (next: AnnotationData) => onChange(applyScoped(data, scope, next))
  const issuesFor = (t: Issue['target']) =>
    showIssues ? issues.filter((i) => i.target === t && (t === 'confidence' || (i.image ?? null) === scope)).map((i) => i.message) : []
  const incomplete = new Set(showIssues ? issues.flatMap((i) => (i.image ? [i.image] : [])) : [])
  const sampleIncomplete = showIssues && issues.some((i) => !i.image && i.target !== 'confidence')
  const number = (key: string) => images.findIndex((im) => im.key === key) + 1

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
          ownAnswers={own}
          activeIndex={activeIndex}
          onSelectImage={onSelectImage}
          onChange={(key, q: ImageQuality) => onChange(setImageQuality(data, key, q))}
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
              onClick={() => editView(setAllNegative(view))}
              title={`Set nuclear, cytoplasmic and mitotic to Negative${scope ? ` for image ${number(scope)}` : ''} (N)`}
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
          <>
            <AnswerScope
              images={images}
              data={data}
              scope={scope}
              onScope={onScope}
              onStart={onStartOwn}
              onRemove={onRemoveOwn}
              incomplete={incomplete}
              sampleIncomplete={sampleIncomplete}
              viewerIndex={activeIndex}
              onShowImage={onSelectImage}
              readOnly={readOnly}
            />
            <div className="flex flex-col gap-3">
              {COMPARTMENTS.map((c) => (
                <CompartmentSection
                  key={c.id}
                  compartment={c.id}
                  label={c.label}
                  hint={c.hint}
                  data={view}
                  onChange={editView}
                  issues={issuesFor(c.id)}
                  readOnly={readOnly}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* 3. Overall */}
      <div>
        <SectionTitle n={3}>Overall</SectionTitle>
        <div className="flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-4 shadow-card">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-[13px] text-muted">{own.length && !unusable ? 'ANA result, whole sample' : 'ANA result (from nuclear)'}</p>
              <p className="text-right text-[14px] font-semibold text-ink">
                <ResultText ana={ana} />
              </p>
            </div>
            {!unusable &&
              own.map((key) => (
                <div key={key} className="flex items-baseline justify-between gap-3">
                  <p className="text-[13px] text-muted">Image {number(key)} (own answer)</p>
                  <p className="text-right text-[13.5px] font-semibold text-ink">
                    <ResultText ana={anaResult(scopedData(data, key))} />
                  </p>
                </div>
              ))}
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

          <div>
            <p className="text-[13px] font-medium text-ink">
              Estimated titer <span className="font-normal text-muted">(optional)</span>
            </p>
            <p className="mb-2 text-xs text-muted">Your estimate for the whole sample. Leave it empty if you’re not sure; tap a choice again to clear it.</p>
            <ChoicePills<Titer>
              label="Estimated titer"
              value={data.titer ?? null}
              onChange={(v) => onChange({ ...data, titer: v })}
              onClear={() => onChange({ ...data, titer: null })}
              disabled={readOnly}
              options={TITERS}
            />
            {data.titer === 'other' && (
              <input
                type="text"
                aria-label="Other titer"
                value={data.titerOther ?? ''}
                readOnly={readOnly}
                maxLength={60}
                onChange={(e) => onChange({ ...data, titerOther: e.target.value })}
                placeholder="Write the titer, e.g. 1:1280"
                className="mt-2 h-10 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15"
              />
            )}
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
