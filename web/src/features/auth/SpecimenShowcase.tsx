import { useEffect } from 'react'
import { motion, useMotionValue, useSpring, useTransform, type MotionValue } from 'motion/react'
import { cn } from '../../lib/cn'

interface Tile {
  src: string
  pattern: string
  code: string
  grade: string
  /** Position and size inside the stage, in % of the stage. */
  left: string
  top: string
  width: string
  rotate: number
  /** How strongly it follows the mouse (bigger = closer to the viewer). */
  depth: number
  floatDelay: string
  z: number
}

// Generated illustrations (GPT image), not patient or AIDA images. See web/assets-source/art.
const TILES: Tile[] = [
  { src: '/art/tile-homogeneous.webp', pattern: 'Homogeneous', code: 'AC-1', grade: '3+/4+', left: '0%', top: '16%', width: '38%', rotate: -7, depth: 0.6, floatDelay: '0s', z: 1 },
  { src: '/art/tile-speckled.webp', pattern: 'Fine speckled', code: 'AC-4', grade: '2+', left: '30%', top: '0%', width: '42%', rotate: 3.5, depth: 1, floatDelay: '-2.4s', z: 3 },
  { src: '/art/tile-nucleolar.webp', pattern: 'Nucleolar', code: 'AC-9', grade: '2+', left: '64%', top: '22%', width: '35%', rotate: -2.5, depth: 0.75, floatDelay: '-4.1s', z: 2 },
]

function useParallax(mx: MotionValue<number>, my: MotionValue<number>, depth: number) {
  const x = useTransform(mx, (v) => v * 14 * depth)
  const y = useTransform(my, (v) => v * 10 * depth)
  return { x, y }
}

function TileCard({ tile, index, mx, my }: { tile: Tile; index: number; mx: MotionValue<number>; my: MotionValue<number> }) {
  const { x, y } = useParallax(mx, my, tile.depth)
  return (
    <motion.figure
      className="absolute m-0"
      style={{ left: tile.left, top: tile.top, width: tile.width, zIndex: tile.z }}
      initial={{ opacity: 0, y: 40, rotate: tile.rotate * 2 }}
      animate={{ opacity: 1, y: 0, rotate: tile.rotate }}
      transition={{ type: 'spring', stiffness: 120, damping: 18, delay: 0.35 + index * 0.12 }}
    >
      {/* Layers: entrance (figure) → mouse parallax → slow float */}
      <motion.div style={{ x, y }}>
      <div className="specimen-float" style={{ animationDelay: tile.floatDelay }}>
        <div className="overflow-hidden rounded-[18px] bg-black shadow-[0_24px_48px_-16px_rgb(20_33_61/.45),0_8px_16px_-8px_rgb(20_33_61/.25)] ring-1 ring-black/10">
          <img src={tile.src} alt="" draggable={false} className="block aspect-square w-full select-none" />
        </div>
        {/* Chips need room; on phones the tiles show alone. */}
        <figcaption className="absolute -bottom-3.5 left-3 hidden items-center sm:flex gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface/95 py-1 pl-2 pr-2.5 text-[11.5px] font-medium text-ink shadow-[0_4px_12px_-4px_rgb(20_33_61/.25)] backdrop-blur">
          <span className="size-1.5 rounded-full bg-accent" aria-hidden />
          {tile.pattern}
          <span className="font-normal text-muted">{tile.code}</span>
          <span className="rounded-full bg-accent-soft px-1.5 text-[10.5px] font-semibold text-accent-strong">{tile.grade}</span>
        </figcaption>
      </div>
      </motion.div>
    </motion.figure>
  )
}

/**
 * Three floating fluorescence "specimen" tiles with label chips, over a faint etched illustration.
 * They drift slowly and lean towards the mouse. Purely decorative; static with reduced motion.
 */
export function SpecimenShowcase({ className }: { className?: string }) {
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)
  const mx = useSpring(rawX, { stiffness: 60, damping: 18, mass: 0.6 })
  const my = useSpring(rawY, { stiffness: 60, damping: 18, mass: 0.6 })

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reduce.matches) return
    const onMove = (e: PointerEvent) => {
      rawX.set((e.clientX / window.innerWidth) * 2 - 1)
      rawY.set((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [rawX, rawY])

  const etchX = useTransform(mx, (v) => v * -8)
  const etchY = useTransform(my, (v) => v * -6)

  return (
    <div className={cn('relative', className)} aria-hidden>
      <motion.img
        src="/art/etching.webp"
        alt=""
        draggable={false}
        className="pointer-events-none absolute left-[8%] top-[-4%] w-[84%] max-w-none select-none opacity-[.28]"
        style={{ x: etchX, y: etchY, rotate: -4 }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.28 }}
        transition={{ duration: 1.2, delay: 0.2 }}
      />
      {TILES.map((t, i) => (
        <TileCard key={t.src} tile={t} index={i} mx={mx} my={my} />
      ))}
    </div>
  )
}
