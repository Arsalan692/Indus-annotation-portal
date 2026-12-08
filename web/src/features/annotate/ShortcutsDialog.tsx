import { Dialog } from '../../components/ui/Dialog'
import { Kbd } from '../../components/ui/Kbd'

const ROWS: Array<[string[], string]> = [
  [['←', '→'], 'Previous / next image of this sample'],
  [['F'], 'Full screen on / off (Esc also exits)'],
  [['0'], 'Fit the whole image'],
  [['1'], 'Actual pixels (1:1)'],
  [['+', '−'], 'Zoom in / out (or mouse wheel)'],
  [['N'], 'Set nuclear, cytoplasmic and mitotic to Negative'],
  [['Ctrl', 'Enter'], 'Save & next sample'],
  [['?'], 'Show this list'],
]

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Keyboard shortcuts" description="Optional. Everything also works with the mouse or touch.">
      <ul className="flex flex-col divide-y divide-line">
        {ROWS.map(([keys, text]) => (
          <li key={text} className="flex items-center justify-between gap-4 py-2.5 text-[13.5px] text-ink-soft">
            <span>{text}</span>
            <span className="flex shrink-0 items-center gap-1">
              {keys.map((k, i) => (
                <span key={k} className="flex items-center gap-1">
                  {i > 0 && <span className="text-xs text-faint">{keys[0] === 'Ctrl' ? '+' : '/'}</span>}
                  <Kbd>{k}</Kbd>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </Dialog>
  )
}
