import { useState, type ReactNode } from 'react'
import { ArrowRight, Check, ClipboardList, Save, Trash2 } from 'lucide-react'
import { Page, PageHeader } from '../../components/layout/Page'
import { Button } from '../../components/ui/Button'
import { Segmented } from '../../components/ui/Segmented'
import { ToggleChip } from '../../components/ui/Chip'
import { Badge } from '../../components/ui/Badge'
import { Banner } from '../../components/ui/Banner'
import { Card } from '../../components/ui/Card'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { TextArea, TextField } from '../../components/ui/Field'
import { ConfirmDialog } from '../../components/ui/Dialog'
import { EmptyState } from '../../components/ui/EmptyState'
import { Skeleton, Spinner } from '../../components/ui/Spinner'
import { Kbd } from '../../components/ui/Kbd'
import { useToast } from '../../components/ui/toastContext'

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 border-b border-line py-4 last:border-0 md:grid-cols-[180px_1fr] md:items-center">
      <p className="text-xs font-medium uppercase tracking-[.12em] text-muted">{label}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  )
}

/** Development-only gallery of the shared components, for reviewing the design system. */
export default function UiKitPage() {
  const toast = useToast()
  const [status, setStatus] = useState<'negative' | 'positive' | null>(null)
  const [intensity, setIntensity] = useState<'1' | '2' | '3' | null>('2')
  const [chips, setChips] = useState<Record<string, boolean>>({ fine: true })
  const [confirm, setConfirm] = useState(false)

  return (
    <Page wide>
      <PageHeader eyebrow="Development only" title="Design system" description="Shared components of the portal in one place." />

      <Card title="Controls">
        <Row label="Buttons">
          <Button variant="primary" iconRight={<ArrowRight size={16} />}>Save &amp; next</Button>
          <Button icon={<Save size={16} />}>Save draft</Button>
          <Button variant="ghost">Skip for now</Button>
          <Button variant="danger" icon={<Trash2 size={16} />}>Clear answers</Button>
          <Button variant="primary" loading>Saving</Button>
          <Button variant="primary" disabled>Disabled</Button>
        </Row>
        <Row label="Sizes">
          <Button size="sm">Small</Button>
          <Button>Medium</Button>
          <Button size="lg" variant="primary">Large</Button>
        </Row>
        <Row label="Single choice">
          <Segmented
            label="Nuclear"
            value={status}
            onChange={setStatus}
            size="lg"
            options={[
              { value: 'negative', label: 'Negative' },
              { value: 'positive', label: 'Positive' },
            ]}
          />
          <Segmented
            label="Intensity"
            value={intensity}
            onChange={setIntensity}
            options={[
              { value: '1', label: '1+', hint: 'Weak' },
              { value: '2', label: '2+', hint: 'Positive' },
              { value: '3', label: '3+/4+', hint: 'Strong' },
            ]}
          />
        </Row>
        <Row label="Multi choice">
          {[
            ['homo', 'Homogeneous', 'AC-1'],
            ['fine', 'Speckled', 'AC-4/5'],
            ['nuc', 'Nucleolar', 'AC-8/9/10'],
          ].map(([id, label, meta]) => (
            <ToggleChip key={id} pressed={!!chips[id]} onPressedChange={(p) => setChips((c) => ({ ...c, [id]: p }))} meta={meta}>
              {label}
            </ToggleChip>
          ))}
          <ToggleChip size="sm" pressed={false} onPressedChange={() => undefined} meta="AC-4">
            Fine
          </ToggleChip>
        </Row>
        <Row label="Fields">
          <TextField label="Your name" placeholder="e.g. Sidra" className="w-64" />
          <TextField label="With error" defaultValue="x" error="Please enter your name." className="w-64" />
          <TextArea label="Note (optional)" placeholder="Anything unusual about this sample" className="w-80" />
        </Row>
      </Card>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card title="Status and feedback">
          <Row label="Badges">
            <Badge>Draft</Badge>
            <Badge tone="accent" icon={<Check size={12} />}>Submitted</Badge>
            <Badge tone="warn">Borderline</Badge>
            <Badge tone="outline">S-0417</Badge>
          </Row>
          <Row label="Progress">
            <div className="w-full max-w-sm">
              <ProgressBar value={412} max={998} inner={96} label="Team progress" />
              <p className="mt-1.5 text-xs text-muted">412 / 998 by the team · 96 by you (illustrative)</p>
            </div>
          </Row>
          <Row label="Banners">
            <Banner title="Test mode">Answers are kept only in this browser.</Banner>
            <Banner tone="warn" title="2 things missing">Choose an intensity for Speckled, and pick Confident or Borderline.</Banner>
          </Row>
          <Row label="Toast and dialog">
            <Button onClick={() => toast({ title: 'Saved', description: 'S-0417 is done. Loading the next sample.' })}>Show toast</Button>
            <Button onClick={() => setConfirm(true)}>Open dialog</Button>
            <ConfirmDialog
              open={confirm}
              onOpenChange={setConfirm}
              title="Clear this sample?"
              description="All ticks on this sample will be removed. This can’t be undone."
              confirmLabel="Clear answers"
              danger
              onConfirm={() => toast({ title: 'Answers cleared', tone: 'info' })}
            />
          </Row>
          <Row label="Loading">
            <Spinner />
            <Skeleton className="h-4 w-40" />
          </Row>
          <Row label="Keys">
            <span className="flex items-center gap-1.5 text-[13px] text-ink-soft">
              <Kbd>Ctrl</Kbd>+<Kbd>Enter</Kbd> Save &amp; next
            </span>
          </Row>
        </Card>

        <Card title="Empty state" padded={false}>
          <EmptyState icon={<ClipboardList size={20} />} title="Nothing here yet">
            Your list fills in as you label samples.
          </EmptyState>
          <div className="border-t border-line bg-viewer p-6 text-center text-sm text-[#8a93a3]">Viewer background (images sit on this)</div>
        </Card>
      </div>
    </Page>
  )
}
