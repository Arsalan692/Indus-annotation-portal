import * as Menu from '@radix-ui/react-dropdown-menu'
import { Braces, ChevronDown, Download, Images, Table } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Annotation } from '../../lib/annotation'
import { downloadText, exportJson, IMAGE_HEADER, imageRows, SAMPLE_HEADER, sampleRows, toCsv } from '../../lib/export'
import type { Manifest } from '../../lib/manifest'
import { Button } from '../../components/ui/Button'
import { useToast } from '../../components/ui/toastContext'

interface Props {
  manifest: Manifest
  answers: Annotation[]
}

function stamp(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`
}

/** Admin downloads: samples CSV, images CSV, everything as JSON. Finished and draft answers alike (status column). */
export function ExportMenu({ manifest, answers }: Props) {
  const toast = useToast()
  const submitted = answers.filter((a) => a.status === 'submitted').length
  const drafts = answers.length - submitted
  const imageCount = answers.reduce((n, a) => n + (manifest.samples.find((s) => s.code === a.sampleCode)?.images.length ?? 0), 0)

  function save(kind: 'samples' | 'images' | 'json') {
    const name = `ana-annotations_${kind}_${stamp()}.${kind === 'json' ? 'json' : 'csv'}`
    if (kind === 'json') downloadText(name, exportJson(manifest, answers), 'application/json')
    else if (kind === 'samples') downloadText(name, toCsv(SAMPLE_HEADER, sampleRows(manifest, answers)), 'text/csv;charset=utf-8')
    else downloadText(name, toCsv(IMAGE_HEADER, imageRows(manifest, answers)), 'text/csv;charset=utf-8')
    toast({ title: 'Download started', description: name })
  }

  return (
    <Menu.Root>
      <Menu.Trigger asChild disabled={answers.length === 0}>
        <Button variant="primary" icon={<Download size={16} />} iconRight={<ChevronDown size={15} className="opacity-80" />} title={answers.length ? undefined : 'Nothing to download yet'}>
          Download data
        </Button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={8} className="menu-enter z-50 w-[300px] rounded-[var(--radius-card)] border border-line bg-surface p-1.5 shadow-pop">
          <Menu.Label className="px-2.5 pb-1.5 pt-1.5 text-xs leading-relaxed text-muted">
            {submitted.toLocaleString()} finished{drafts ? ` and ${drafts.toLocaleString()} draft` : ''} sample{answers.length === 1 ? '' : 's'}. The status column tells them apart.
          </Menu.Label>
          <Item icon={<Table size={16} />} title="Samples (CSV)" hint={`One row per sample · ${answers.length.toLocaleString()} rows · opens in Excel`} onSelect={() => save('samples')} />
          <Item icon={<Images size={16} />} title="Images (CSV)" hint={`One row per image · ${imageCount.toLocaleString()} rows · the answer that applies to each image`} onSelect={() => save('images')} />
          <Menu.Separator className="mx-1 my-1 h-px bg-line" />
          <Item icon={<Braces size={16} />} title="Everything (JSON)" hint="Full answers, for the comparison script on the laptop" onSelect={() => save('json')} />
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}

function Item({ icon, title, hint, onSelect }: { icon: ReactNode; title: string; hint: string; onSelect: () => void }) {
  return (
    <Menu.Item
      onSelect={onSelect}
      className="flex cursor-pointer items-start gap-3 rounded-md px-2.5 py-2 outline-none data-[highlighted]:bg-sunken"
    >
      <span className="mt-0.5 text-muted">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-ink">{title}</span>
        <span className="block text-xs leading-snug text-muted">{hint}</span>
      </span>
    </Menu.Item>
  )
}
