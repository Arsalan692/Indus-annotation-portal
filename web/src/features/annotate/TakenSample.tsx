import { useState } from 'react'
import { ArrowRight, Home, UserCheck, UserRoundPen } from 'lucide-react'
import { ButtonLink } from '../../components/ui/Button'
import type { ManifestSample } from '../../lib/manifest'
import { emptyData } from '../../lib/annotation'
import { ImageViewer } from './ImageViewer'

/**
 * A sample someone else has: finished, drafting, or open right now. Each sample is labelled once,
 * so the images can be looked at but the answers stay with that person.
 */
export function TakenSample({ sample, name, finished }: { sample: ManifestSample; name: string; finished: boolean }) {
  const [index, setIndex] = useState(0)
  const quality = emptyData(sample.images.map((i) => i.key)).imageQuality
  const Icon = finished ? UserCheck : UserRoundPen

  return (
    <div className="flex h-full min-h-[calc(100dvh-var(--header-h))] flex-col side:h-[calc(100dvh-var(--header-h))] side:min-h-0 side:flex-row">
      <section aria-label="Images" className="h-[clamp(210px,36dvh,300px)] shrink-0 md:h-[clamp(260px,48dvh,620px)] side:h-auto side:min-w-0 side:flex-1">
        <ImageViewer sampleCode={sample.code} images={sample.images} index={index} onIndexChange={setIndex} quality={quality} />
      </section>
      <aside className="flex flex-1 flex-col items-start justify-center gap-5 border-line bg-canvas px-6 py-10 side:w-[min(54%,var(--answers-w))] side:flex-none side:border-l side:overflow-y-auto">
        <span className="flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent-strong">
          <Icon size={22} aria-hidden />
        </span>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[.14em] text-muted">Sample</p>
          <p className="font-display text-[30px] leading-none tracking-[-.01em] text-ink">{sample.code}</p>
        </div>
        <div className="max-w-sm">
          <h1 className="text-[17px] font-semibold text-ink">
            {finished ? `Labelled by ${name}` : `${name} is working on this sample`}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Each sample is labelled once, by one person. You can look at the images; the answers stay with {name}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to="/annotate" variant="primary" iconRight={<ArrowRight size={17} />}>
            Next free sample
          </ButtonLink>
          <ButtonLink to="/" variant="ghost" icon={<Home size={16} />}>
            Home
          </ButtonLink>
        </div>
      </aside>
    </div>
  )
}
