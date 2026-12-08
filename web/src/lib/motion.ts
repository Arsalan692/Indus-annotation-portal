import type { Transition } from 'motion/react'

/** Snappy spring for selection highlights gliding between options. */
export const glide: Transition = { type: 'spring', stiffness: 560, damping: 42, mass: 0.8 }

/** Softer spring for things that grow, shrink or appear. */
export const settle: Transition = { type: 'spring', stiffness: 340, damping: 34, mass: 0.9 }

/** Calm ease for fades. */
export const easeOut = [0.22, 1, 0.36, 1] as const

/** Expand / collapse to natural height (rows that appear under a ticked option). */
export const reveal = {
  initial: { height: 0, opacity: 0 },
  animate: { height: 'auto', opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: { height: settle, opacity: { duration: 0.18, ease: easeOut } },
} as const
