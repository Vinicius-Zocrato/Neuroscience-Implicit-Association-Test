import { useEffect, useRef, type ReactNode } from 'react'
import type { Side } from '../types'

export type CardOutcome = null | { type: 'fly'; side: Side } | { type: 'shake'; side: Side }

interface Props {
  children: ReactNode
  /** Called the instant the drag crosses the threshold, with the event timestamp. */
  onCommit: (side: Side, time: number) => void
  /** Drag progress from −1 (fully left) to 1 (fully right), for highlighting the sides. */
  onDrag: (progress: number) => void
  outcome: CardOutcome
  enabled: boolean
  reducedMotion: boolean
}

/**
 * Tinder-style card. The response is registered as soon as the card is dragged past
 * the threshold (not on release), so the reaction time is not inflated by how long
 * the participant keeps holding the card.
 */
export function SwipeCard({ children, onCommit, onDrag, outcome, enabled, reducedMotion }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x0: number; y0: number; done: boolean } | null>(null)

  const setTransform = (dx: number, animate: boolean) => {
    const el = ref.current
    if (!el) return
    el.style.transition = animate ? 'transform 0.22s cubic-bezier(.2,.8,.2,1)' : 'none'
    el.style.transform = `translateX(${dx}px) rotate(${dx * 0.05}deg)`
  }

  // Outcome animations driven by the runner (also used for keyboard/tap answers).
  useEffect(() => {
    const el = ref.current
    if (!el || !outcome) return
    if (outcome.type === 'fly') {
      if (reducedMotion) {
        el.style.transition = 'opacity 0.12s ease'
        el.style.opacity = '0'
      } else {
        const dir = outcome.side === 'left' ? -1 : 1
        // ease-out: the card starts moving on the very next frame, so the answer feels instant
        el.style.transition = 'transform 0.16s cubic-bezier(.15,.85,.35,1), opacity 0.16s ease-out'
        el.style.transform = `translateX(${dir * 70}vw) rotate(${dir * 18}deg)`
        el.style.opacity = '0'
      }
    } else {
      setTransform(0, true)
      el.classList.remove('iat-card--shake')
      void el.offsetWidth // restart the animation
      el.classList.add('iat-card--shake')
    }
  }, [outcome, reducedMotion])

  const threshold = () => Math.min(140, (ref.current?.offsetWidth ?? 300) * 0.38)

  const onPointerDown = (e: React.PointerEvent) => {
    if (!enabled || e.button !== 0) return
    ref.current?.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, done: false }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId || d.done) return
    const dx = e.clientX - d.x0
    const t = threshold()
    setTransform(dx, false)
    onDrag(Math.max(-1, Math.min(1, dx / t)))
    if (Math.abs(dx) >= t && enabled) {
      d.done = true
      onDrag(0)
      onCommit(dx < 0 ? 'left' : 'right', e.timeStamp)
    }
  }

  const endDrag = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    if (!d.done) {
      setTransform(0, true)
      onDrag(0)
    }
  }

  return (
    <div
      ref={ref}
      className="iat-card"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {children}
    </div>
  )
}
