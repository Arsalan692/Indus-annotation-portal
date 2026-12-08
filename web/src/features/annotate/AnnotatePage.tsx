import { Image as ImageIcon, ListChecks } from 'lucide-react'
import { PhaseNote } from '../../components/layout/PhaseNote'
import { Button } from '../../components/ui/Button'

/**
 * Layout of the annotation screen. Phase 3 fills in the viewer and the answer panel.
 * Laptop/desktop: viewer left, answers right. Tablet/phone: viewer on top, answers below, sticky save bar.
 */
export function AnnotatePage() {
  return (
    <div className="flex h-full min-h-[calc(100dvh-var(--header-h))] flex-col lg:h-[calc(100dvh-var(--header-h))] lg:flex-row">
      <section
        aria-label="Images"
        className="relative flex h-[52dvh] min-h-[300px] shrink-0 items-center justify-center bg-viewer text-[#8a93a3] lg:h-auto lg:min-h-0 lg:flex-1"
      >
        <div className="flex flex-col items-center gap-3 px-6 text-center">
          <ImageIcon size={28} aria-hidden />
          <p className="text-sm">Image viewer: zoom, pan, thumbnails, quality flags</p>
          <p className="text-xs text-[#6b7484]">Phase 3</p>
        </div>
      </section>

      <aside
        aria-label="Answers"
        className="flex min-h-0 flex-1 flex-col border-line bg-canvas lg:w-[440px] lg:flex-none lg:border-l xl:w-[480px]"
      >
        <div className="scroll-quiet flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <ListChecks size={17} aria-hidden /> Answers
          </div>
          <div className="mt-4">
            <PhaseNote phase="Phase 3">
              Image quality, nuclear, cytoplasmic and mitotic findings with intensity, confidence and an optional note.
            </PhaseNote>
          </div>
        </div>
        <div className="sticky bottom-0 flex items-center justify-between gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:px-5">
          <p className="text-xs text-muted">Saving arrives in Phase 3.</p>
          <Button variant="primary" disabled>
            Save &amp; next
          </Button>
        </div>
      </aside>
    </div>
  )
}
