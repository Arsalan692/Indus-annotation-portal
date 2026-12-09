import { twMerge } from 'tailwind-merge'

/**
 * Joins class names, skipping empty values. When two classes set the same thing (mb-3 and mb-0,
 * rounded-md and rounded-full), the later one wins, so a caller's className overrides a default.
 */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return twMerge(parts.filter(Boolean).join(' '))
}
