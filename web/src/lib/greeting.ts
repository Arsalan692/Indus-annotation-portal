export function greeting(date = new Date()): string {
  const h = date.getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

/** First name for greetings, keeping a "Dr." title: "Dr. Sabiha Anis" → "Dr. Sabiha". */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/)
  if (/^dr\.?$/i.test(parts[0] ?? '') && parts[1]) return `Dr. ${parts[1]}`
  return parts[0] ?? name
}
