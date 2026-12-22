import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { GROUP_BY_ID, INTENSITIES, groupsFor, type Compartment, type Intensity } from '../../config/patterns'
import {
  setStatus,
  toggleGroup,
  updateFinding,
  type AnnotationData,
  type CompartmentStatus,
  type Finding,
} from '../../lib/annotation'
import { cn } from '../../lib/cn'
import { reveal } from '../../lib/motion'
import { Segmented } from '../../components/ui/Segmented'
import { ToggleChip } from '../../components/ui/Chip'
import { ChoicePills } from '../../components/ui/ChoicePills'
import { IntensitySlider } from '../../components/ui/IntensitySlider'

interface Props {
  compartment: Compartment
  label: string
  hint: string
  data: AnnotationData
  onChange: (next: AnnotationData) => void
  issues: string[]
  readOnly?: boolean
}

const NOT_SURE = '__group__'

const STOPS = INTENSITIES.map((i) => ({ value: i.value, label: i.label, caption: i.grade }))

export function CompartmentSection({ compartment, label, hint, data, onChange, issues, readOnly }: Props) {
  const answer = data[compartment]
  const groups = groupsFor(compartment)
  const positive = answer.status === 'positive'

  const statusOptions: Array<{ value: CompartmentStatus; label: string }> = [
    { value: 'negative', label: 'Negative' },
    { value: 'positive', label: 'Positive' },
  ]
  if (compartment === 'mitotic') statusOptions.push({ value: 'not_assessable', label: 'Can’t assess' })

  return (
    <section
      id={`section-${compartment}`}
      aria-labelledby={`title-${compartment}`}
      className={cn(
        'scroll-mt-4 rounded-[var(--radius-card)] border bg-surface p-4 shadow-card transition-[border-color,box-shadow] duration-300',
        issues.length ? 'border-warn-line shadow-[0_0_0_3px_var(--color-warn-soft)]' : 'border-line',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h3 id={`title-${compartment}`} className="text-[15px] font-semibold text-ink">
            {label}
          </h3>
          <p className="text-xs text-muted">{hint}</p>
        </div>
        <fieldset disabled={readOnly} className="contents">
          <Segmented<CompartmentStatus>
            label={`${label} result`}
            value={answer.status}
            onChange={(s) => onChange(setStatus(data, compartment, s))}
            options={statusOptions}
          />
        </fieldset>
      </div>

      <AnimatePresence initial={false}>
        {compartment === 'mitotic' && answer.status === 'not_assessable' && (
          <motion.p key="na" {...reveal} className="overflow-hidden text-[12.5px] text-muted">
            <span className="block pt-3">No dividing cells to judge in these images.</span>
          </motion.p>
        )}

        {positive && (
          <motion.div key="patterns" {...reveal} className="overflow-hidden">
            {/* A legend is drawn on the fieldset's top edge, above its padding; floating it makes it
                lay out like a normal heading, so the space goes above the label, not below it. */}
            <fieldset disabled={readOnly} className="pt-4">
              <legend className="float-left mb-2 w-full text-[11.5px] font-medium uppercase tracking-[.1em] text-muted">
                Patterns seen
              </legend>
              <div className="clear-left flex flex-wrap gap-1.5">
                {groups.map((g) => (
                  <ToggleChip
                    key={g.id}
                    size="sm"
                    pressed={answer.findings.some((f) => f.group === g.id)}
                    onPressedChange={() => onChange(toggleGroup(data, compartment, g.id))}
                    meta={g.codes}
                    title={g.hint}
                  >
                    {g.label}
                  </ToggleChip>
                ))}
              </div>

              <ul className="flex flex-col">
                <AnimatePresence initial={false}>
                  {answer.findings.map((f) => (
                    <motion.li key={f.group} {...reveal} className="overflow-hidden">
                      <FindingRow
                        finding={f}
                        readOnly={readOnly}
                        onPatch={(patch) => onChange(updateFinding(data, compartment, f.group, patch))}
                        onRemove={() => onChange(toggleGroup(data, compartment, f.group))}
                      />
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </fieldset>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {issues.length > 0 && (
          <motion.div key="issues" {...reveal} className="overflow-hidden text-[12.5px] font-medium text-warn" role="alert">
            <ul className="flex flex-col gap-1 pt-3">
              {issues.map((m) => (
                <li key={m}>{m.replace(/^[^:]+:\s*/, '')}</li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}

function FindingRow({ finding, onPatch, onRemove, readOnly }: {
  finding: Finding
  onPatch: (patch: Partial<Omit<Finding, 'group'>>) => void
  onRemove: () => void
  readOnly?: boolean
}) {
  const group = GROUP_BY_ID[finding.group]
  if (!group) return null
  const multi = group.options.length > 1

  return (
    <div className="pt-2.5">
      <div className="rounded-[var(--radius-control)] border border-line bg-canvas/70 p-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold text-ink">
              {group.label} <span className="font-normal text-muted">{finding.code && !multi ? finding.code : group.codes}</span>
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted">{group.hint}</p>
          </div>
          {!readOnly && (
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${group.label}`}
              className="-mr-2 -mt-2 flex size-10 shrink-0 items-center justify-center rounded-md text-faint transition-colors hover:bg-sunken hover:text-ink"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {multi && (
          <div className="mt-3">
            <p className="mb-1.5 text-xs font-medium text-ink-soft">
              Finer pattern <span className="font-normal text-muted">(optional)</span>
            </p>
            <ChoicePills<string>
              label={`${group.label}: finer pattern`}
              value={finding.code ?? NOT_SURE}
              onChange={(v) => onPatch({ code: v === NOT_SURE ? null : v })}
              disabled={readOnly}
              options={[
                { value: NOT_SURE, label: 'Not sure' },
                ...group.options.map((o) => ({ value: o.code, label: o.label, meta: o.code })),
              ]}
            />
          </div>
        )}

        <div className="mt-3">
          <p className="mb-1 text-xs font-medium text-ink-soft">Intensity</p>
          <IntensitySlider<Intensity>
            label={`${group.label}: intensity`}
            stops={STOPS}
            value={finding.intensity}
            onChange={(v) => onPatch({ intensity: v })}
            disabled={readOnly}
          />
        </div>

        {group.other && (
          <div className="mt-3">
            <label htmlFor={`note-${finding.group}`} className="mb-1.5 block text-xs font-medium text-ink-soft">
              Describe the pattern
            </label>
            <input
              id={`note-${finding.group}`}
              type="text"
              maxLength={120}
              value={finding.note ?? ''}
              readOnly={readOnly}
              onChange={(e) => onPatch({ note: e.target.value })}
              placeholder="A few words"
              className="h-10 w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15"
            />
          </div>
        )}
      </div>
    </div>
  )
}
