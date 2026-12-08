import { Download, Users } from 'lucide-react'
import { Page, PageHeader } from '../../components/layout/Page'
import { PhaseNote } from '../../components/layout/PhaseNote'
import { Card } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'

export function AdminPage() {
  return (
    <Page>
      <PageHeader
        eyebrow="Admin"
        title="Team and data"
        description="Progress per annotator, the annotator list and the CSV export."
        actions={
          <Button icon={<Download size={16} />} disabled title="Export arrives in Phase 7">
            Download CSV
          </Button>
        }
      />
      <div className="grid gap-5 md:grid-cols-2">
        <Card title="Annotators" description="Who is labelling and how far each person has got.">
          <PhaseNote phase="Phase 5 and 7">Accounts arrive in Phase 5; the progress table in Phase 7.</PhaseNote>
        </Card>
        <Card title="Export" description="One row per sample, ready for Excel and for the FYP analysis.">
          <p className="mb-4 flex items-center gap-2 text-[13.5px] text-ink-soft">
            <Users size={16} className="text-muted" aria-hidden /> Annotator, nuclear / cytoplasmic / mitotic findings, ANA result, confidence.
          </p>
          <PhaseNote phase="Phase 7">The download button switches on once answers are stored.</PhaseNote>
        </Card>
      </div>
    </Page>
  )
}
