import * as Menu from '@radix-ui/react-dropdown-menu'
import { AlertTriangle, Check, ChevronDown } from 'lucide-react'
import { QUALITIES, type ImageQuality } from '../../config/patterns'
import { type ManifestImage } from '../../lib/manifest'
import { HostImg } from './HostImg'
import { cn } from '../../lib/cn'

interface Props {
  images: ManifestImage[]
  quality: Record<string, ImageQuality>
  /** Images with their own answer, marked in their row. */
  ownAnswers?: string[]
  activeIndex: number
  onSelectImage: (i: number) => void
  onChange: (key: string, q: ImageQuality) => void
  readOnly?: boolean
}

/** One row per image. Every image starts as Good; the annotator only flags problems. */
export function QualityList({ images, quality, ownAnswers = [], activeIndex, onSelectImage, onChange, readOnly }: Props) {
  return (
    <ul className="flex flex-col gap-1.5">
      {images.map((im, i) => {
        const q = quality[im.key] ?? 'good'
        const label = QUALITIES.find((x) => x.value === q)?.label ?? q
        return (
          <li
            key={im.key}
            className={cn(
              'flex items-center gap-3 rounded-[var(--radius-control)] border px-2 py-1.5 transition-colors duration-150',
              i === activeIndex ? 'border-accent-line bg-accent-soft/60' : 'border-line bg-surface',
            )}
          >
            <button
              type="button"
              onClick={() => onSelectImage(i)}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              aria-label={`Show image ${i + 1}`}
            >
              <HostImg image={im} kind="thumb" className="h-9 w-12 shrink-0 rounded bg-viewer object-cover" draggable={false} />
              <span className="text-[13px] font-medium text-ink">Image {i + 1}</span>
              {ownAnswers.includes(im.key) && (
                <span className="rounded-full border border-accent-line bg-accent-soft px-2 py-px text-[11px] font-medium text-accent-strong">Own answer</span>
              )}
            </button>

            <Menu.Root>
              <Menu.Trigger asChild disabled={readOnly}>
                <button
                  type="button"
                  aria-label={`Image ${i + 1} quality: ${label}`}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-[12.5px] font-medium transition-colors duration-150 disabled:opacity-70',
                    q === 'good'
                      ? 'border-line-strong bg-surface text-ink-soft hover:border-ink-soft'
                      : 'border-warn-line bg-warn-soft text-warn hover:border-warn',
                  )}
                >
                  {q !== 'good' && <AlertTriangle size={13} aria-hidden />}
                  {label}
                  {!readOnly && <ChevronDown size={14} aria-hidden className="opacity-70" />}
                </button>
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Content
                  align="end"
                  sideOffset={6}
                  className="menu-enter z-50 min-w-52 rounded-[var(--radius-card)] border border-line bg-surface p-1.5 shadow-pop"
                >
                  <Menu.Label className="px-2.5 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-[.1em] text-muted">
                    Image {i + 1} quality
                  </Menu.Label>
                  <Menu.RadioGroup value={q} onValueChange={(v) => onChange(im.key, v as ImageQuality)}>
                    {QUALITIES.map((opt) => (
                      <Menu.RadioItem
                        key={opt.value}
                        value={opt.value}
                        className="flex cursor-pointer items-center gap-2 rounded-md py-2 pl-2.5 pr-3 text-sm text-ink-soft outline-none data-[highlighted]:bg-sunken data-[highlighted]:text-ink"
                      >
                        <span className="flex size-4 items-center justify-center">
                          <Menu.ItemIndicator>
                            <Check size={14} className="text-accent" />
                          </Menu.ItemIndicator>
                        </span>
                        {opt.label}
                      </Menu.RadioItem>
                    ))}
                  </Menu.RadioGroup>
                </Menu.Content>
              </Menu.Portal>
            </Menu.Root>
          </li>
        )
      })}
    </ul>
  )
}
