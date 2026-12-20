import { type Layout, type Block, INPUT_ID, LOSS_ID } from '../layout'
import { type RefObject, useEffect } from 'react'
import type { Stage } from '../stage'
import type { DemoFrame } from '../../demo/frames'
import type { Pulse } from '../stage/highlights'
import { type V3, THEMES } from '../stage/scene'
import { ROLES } from '../../palette'
import { arrivalMs, BUMP_MS, flash, spring, sweepMs, SWELL } from '../../demo/backprop'

/** Where the demo is. The 3D view needs no picture: its card comes as a ready-made node. */
export interface DemoStop {
  phase: 'forward' | 'loss' | 'backprop'
  anchor?: DemoFrame['anchor']
  context?: DemoFrame['context']
  /** Layer being traversed; null = the input. */
  layerId: string | null
  /** Sub-step inside the block (e.g. LSTM layer 0 then layer 1): the card points to the relevant part. */
  partIndex: number
  partCount: number
}

const PINK = ROLES.loss.color
const NO_PULSE: ReadonlyMap<string, Pulse> = new Map()

const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches
const top = (b: Block): number => b.y + b.h / 2

/** Where the card points in the network. */
export function demoCardTarget(layout: Layout, demo: DemoStop): V3 | null {
  if (demo.phase !== 'forward') {
    const l = layout.loss
    if (l) return [(l.from + l.to) / 2, ((l.outputY ?? l.ghost.y) + l.ghost.y) / 2, l.ghost.z]
    const last = layout.blocks[layout.blocks.length - 1]
    return [last.x + last.w / 2, top(last) * 0.8, last.z]
  }
  if (demo.context) return null
  const branch = demo.layerId ? layout.transformers.get(demo.layerId) : undefined
  if (branch && demo.anchor) {
    if (demo.anchor === 'memory') return branch.memory[2]
    const b = demo.anchor === 'encoder' ? branch.encoder : demo.anchor === 'shifted-target' ? branch.shiftedTarget : branch.decoder
    return [b.x, top(b) + 0.22, b.z]
  }
  const b = layout.blocks.find((o) => o.id === (demo.layerId ?? INPUT_ID))
  if (!b) return null
  // Sub-steps (stacked layers) climb up the front face of the block, bottom = first; else on top.
  return demo.partCount > 1
    ? [b.x, b.y - b.h / 2 + (b.h * (demo.partIndex + 1)) / (demo.partCount + 1), b.z + b.d / 2 + 0.25]
    : [b.x, top(b) + 0.22, b.z]
}

/** Forward highlights the current operation, then backprop pulses blocks in reverse order. */
export function useDemoOverlay(sceneRef: RefObject<Stage | null>, layout: Layout, demo: DemoStop | null | undefined, theme: 'light' | 'dark'): void {
  useEffect(() => {
    const s = sceneRef.current
    if (!s || !demo) return
    const still = reducedMotion()
    let raf = 0
    const t0 = performance.now()
    const animate = (step: (ms: number) => boolean) => {
      const tick = () => {
        const more = step(performance.now() - t0)
        if (more) raf = requestAnimationFrame(tick)
      }
      tick()
    }

    if (demo.phase === 'backprop') {
      const blocks = layout.blocks.filter((block) => block.id !== INPUT_ID)
      const first = blocks[0]
      if (!first) return
      const last = blocks[blocks.length - 1]
      const from = layout.loss ? (layout.loss.from + layout.loss.to) / 2 : last.x + last.w / 2
      if (still) {
        // No movement: the blocks whose weights change are simply pink.
        s.setPulses(new Map(blocks.map((b) => [b.id, { scale: 1, tint: b.params > 0 ? 0.55 : 0.12, color: PINK }])))
      } else {
        const duration = blocks.length === 1 ? 0 : sweepMs(blocks.length)
        const arrivals = blocks.map((b) => ({ b, ms: arrivalMs(b.x, from, first.x, duration) }))
        animate((ms) => {
          const pulses = new Map<string, Pulse>()
          for (const { b, ms: arrival } of arrivals) {
            const age = ms - arrival
            if (age <= 0 || age >= BUMP_MS) continue
            const learns = b.params > 0
            pulses.set(b.id, { scale: 1 + (learns ? SWELL.trainable : SWELL.passive) * spring(age), tint: (learns ? 0.8 : 0.3) * flash(age), color: PINK })
          }
          s.setPulses(pulses)
          return ms < duration + BUMP_MS
        })
      }
    } else if (!demo.context) {
      const id = demo.layerId ?? INPUT_ID
      const loss = demo.phase === 'loss'
      const blockKey = demo.anchor && layout.transformers.has(id) ? `${id}:${demo.anchor}` : id
      const lossKey = layout.loss ? LOSS_ID : layout.blocks[layout.blocks.length - 1].id
      const key = loss ? lossKey : blockKey
      const color = loss ? PINK : THEMES[theme].accent
      animate((ms) => {
        s.setPulses(new Map([[key, {
          scale: 1 + (still ? 0 : 0.1 * spring(ms)),
          tint: 0.35,
          color,
          emphasizeLabel: true,
        }]]))
        return !still && ms < BUMP_MS
      })
    }
    return () => {
      cancelAnimationFrame(raf)
      s.setPulses(NO_PULSE)
    }
  }, [sceneRef, demo, layout, theme])
}
