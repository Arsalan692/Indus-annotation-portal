/** "just now", "5 min ago", "3 h ago", "yesterday", then a short date. */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const t = new Date(iso)
  const s = Math.max(0, (now.getTime() - t.getTime()) / 1000)
  if (s < 45) return 'just now'
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`
  if (s < 6 * 3600) return `${Math.round(s / 3600)} h ago`
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (t.getTime() >= startOfToday) return `today, ${t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
  if (t.getTime() >= startOfToday - 86_400_000) return 'yesterday'
  return t.toLocaleDateString([], { day: 'numeric', month: 'short' })
}

/** 45 → "45 s", 80 → "1 min 20 s", 3700 → "1 h 2 min". */
export function formatDuration(seconds: number): string {
  const s = Math.round(seconds)
  if (s < 60) return `${s} s`
  if (s < 3600) {
    const m = Math.floor(s / 60)
    const r = s % 60
    return r ? `${m} min ${r} s` : `${m} min`
  }
  const h = Math.floor(s / 3600)
  const m = Math.round((s % 3600) / 60)
  return m ? `${h} h ${m} min` : `${h} h`
}

export function isSameDay(iso: string, day: Date = new Date()): boolean {
  const t = new Date(iso)
  return t.getFullYear() === day.getFullYear() && t.getMonth() === day.getMonth() && t.getDate() === day.getDate()
}
