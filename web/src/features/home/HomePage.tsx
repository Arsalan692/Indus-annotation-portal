import { ArrowRight, ClipboardList, Users } from 'lucide-react'
import { Page, PageHeader } from '../../components/layout/Page'
import { PhaseNote } from '../../components/layout/PhaseNote'
import { Card } from '../../components/ui/Card'
import { ButtonLink } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { useSession } from '../../app/session'
import { greeting, shortName } from '../../lib/greeting'

export function HomePage() {
  const { session } = useSession()
  if (!session) return null

  return (
    <Page>
      <PageHeader
        eyebrow="Home"
        title={
          <>
            {greeting()}, {shortName(session.name)}
            <span className="text-accent">.</span>
          </>
        }
        description="Pick up where you left off. Each sample is labelled once by one member of the team."
        actions={
          <ButtonLink to="/annotate" variant="primary" size="lg" iconRight={<ArrowRight size={18} />}>
            Continue labelling
          </ButtonLink>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Team progress" description="Samples labelled by the whole team, and by you.">
          <PhaseNote phase="Phase 4">Progress numbers appear here once answers are being saved.</PhaseNote>
        </Card>

        <Card title="How it works">
          <ol className="flex flex-col gap-3 text-[13.5px] leading-relaxed text-ink-soft">
            {[
              'Open the next sample: all of its images are on one screen.',
              'Mark each image’s quality, then nuclear, cytoplasmic and mitotic findings.',
              'Choose Confident or Borderline, then Save & next.',
            ].map((step, i) => (
              <li key={step} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent-strong">
                  {i + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </Card>

        <Card title="My samples" description="Drafts, borderline and finished samples you labelled." className="lg:col-span-2" padded={false}>
          <EmptyState icon={<ClipboardList size={20} />} title="Nothing here yet">
            Your list fills in as you label samples (Phase 4).
          </EmptyState>
        </Card>

        {session.role === 'admin' && (
          <Card title="Admin" className="lg:col-span-2">
            <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex items-center gap-2 text-[13.5px] text-ink-soft">
                <Users size={16} className="text-muted" aria-hidden /> Team progress per annotator and the CSV export.
              </p>
              <ButtonLink to="/admin">Open admin</ButtonLink>
            </div>
          </Card>
        )}
      </div>
    </Page>
  )
}
