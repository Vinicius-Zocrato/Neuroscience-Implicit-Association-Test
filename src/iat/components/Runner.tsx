import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { buildBlocks } from '../design'
import type { BlockOrder, IATTest, InputMode, SessionData, Side, SideLabel, TrialResult } from '../types'
import { StimulusView, stimulusText } from './StimulusView'
import { SwipeCard, type CardOutcome } from './SwipeCard'
import { BlockIntro } from './BlockIntro'
import { SideLabels } from './SideLabels'

/** Timing constants (ms). */
const ISI = 250 // blank interval after a correct response (Greenwald et al., 1998)
const ERROR_FEEDBACK = 550 // how long the red ✕ stays before moving on

const KEYS: Record<string, Side> = { a: 'left', A: 'left', ArrowLeft: 'left', l: 'right', L: 'right', ArrowRight: 'right' }

interface Props {
  test: IATTest
  order: BlockOrder
  onComplete: (session: SessionData) => void
  onExit: () => void
}

type Phase = 'intro' | 'trial' | 'outcome'

export function Runner({ test, order, onComplete, onExit }: Props) {
  const blocks = useMemo(() => buildBlocks(test, order, Math.random), [test, order])
  const startedAt = useRef(new Date().toISOString())
  const results = useRef<TrialResult[]>([])

  const [blockIdx, setBlockIdx] = useState(0)
  const [trialIdx, setTrialIdx] = useState(0)
  const [phase, setPhase] = useState<Phase>('intro')
  const [outcome, setOutcome] = useState<CardOutcome>(null)
  const [showError, setShowError] = useState(false)

  const onset = useRef(0)
  const accepting = useRef(false)
  const timers = useRef<number[]>([])
  const leftRef = useRef<HTMLButtonElement>(null)
  const rightRef = useRef<HTMLButtonElement>(null)
  const reducedMotion = useMemo(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, [])

  const block = blocks[blockIdx]
  const trial = block.trials[trialIdx]
  const totalTrials = useMemo(() => blocks.reduce((s, b) => s + b.trials.length, 0), [blocks])
  const doneTrials = blocks.slice(0, blockIdx).reduce((s, b) => s + b.trials.length, 0) + (phase === 'intro' ? 0 : trialIdx)

  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))

  // Stimulus onset = the animation frame in which the new card is painted.
  useLayoutEffect(() => {
    if (phase !== 'trial') return
    accepting.current = false
    const id = requestAnimationFrame(() => {
      onset.current = performance.now()
      accepting.current = true
    })
    return () => cancelAnimationFrame(id)
  }, [phase, blockIdx, trialIdx])

  const advance = useCallback(() => {
    setOutcome(null)
    setShowError(false)
    if (trialIdx + 1 < block.trials.length) {
      setTrialIdx(trialIdx + 1)
      setPhase('trial')
    } else if (blockIdx + 1 < blocks.length) {
      setBlockIdx(blockIdx + 1)
      setTrialIdx(0)
      setPhase('intro')
    } else {
      onComplete({
        testId: test.id,
        testTitle: test.title,
        order,
        startedAt: startedAt.current,
        finishedAt: new Date().toISOString(),
        userAgent: navigator.userAgent,
        trials: results.current,
      })
    }
  }, [trialIdx, blockIdx, block, blocks.length, onComplete, test, order])

  const respond = useCallback(
    (side: Side, input: InputMode, time: number) => {
      if (phase !== 'trial' || !accepting.current) return
      accepting.current = false
      const rt = Math.max(0, time - onset.current)
      const correct = side === trial.correct
      results.current.push({
        block: block.number,
        blockKind: block.kind,
        condition: block.condition,
        trial: trial.index + 1,
        practice: trial.practice,
        family: trial.family,
        category: trial.category,
        stimulus: stimulusText(trial.stimulus),
        correctSide: trial.correct,
        response: side,
        correct,
        rt: Math.round(rt * 10) / 10,
        input,
      })
      highlight(0)
      setPhase('outcome')
      if (correct) {
        setOutcome({ type: 'fly', side })
        later(advance, ISI)
      } else {
        // "Log the error and move on": show the ✕, then continue with the next item.
        setOutcome({ type: 'shake', side })
        setShowError(true)
        later(advance, ERROR_FEEDBACK)
      }
    },
    [phase, trial, block, advance],
  )

  const startBlock = useCallback(() => setPhase('trial'), [])

  const exit = useCallback(() => {
    if (window.confirm('Leave the test? Your answers so far will be discarded.')) onExit()
  }, [onExit])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.key === 'Escape') return exit()
      if (phase === 'intro' && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault()
        return startBlock()
      }
      const side = KEYS[e.key]
      if (side) {
        e.preventDefault()
        respond(side, 'keyboard', e.timeStamp || performance.now())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, respond, startBlock, exit])

  /** Lights up the side the card is being dragged towards. */
  function highlight(progress: number) {
    const set = (el: HTMLElement | null, v: number) => {
      if (!el) return
      el.dataset.active = v > 0.5 ? 'true' : 'false'
      el.style.transform = v > 0 ? `scale(${1 + v * 0.03})` : ''
    }
    set(leftRef.current, Math.max(0, -progress))
    set(rightRef.current, Math.max(0, progress))
  }

  return (
    <div className="iat-runner" role="application" aria-label={`${test.title}, block ${block.number} of ${blocks.length}`}>
      <div className="iat-runner__top">
        <span className="iat-runner__block">
          Block {block.number} of {blocks.length}
        </span>
        <div className="iat-progress" role="progressbar" aria-valuemin={0} aria-valuemax={totalTrials} aria-valuenow={doneTrials}>
          <span style={{ width: `${(doneTrials / totalTrials) * 100}%` }} />
        </div>
        <button className="iat-icon-btn" onClick={exit} aria-label="Leave the test" title="Leave (Esc)">
          ✕
        </button>
      </div>

      {phase === 'intro' ? (
        <BlockIntro block={block} previous={blocks[blockIdx - 1]} practice={test.blocks.practice} onStart={startBlock} />
      ) : (
        <>
          <div className="iat-arena">
            <SideButton side="left" label={block.left} innerRef={leftRef} onPick={(t) => respond('left', 'tap', t)} />
            <SideButton side="right" label={block.right} innerRef={rightRef} onPick={(t) => respond('right', 'tap', t)} />
            <div className="iat-stage">
              <SwipeCard
                key={`${blockIdx}-${trialIdx}`}
                outcome={outcome}
                enabled={phase === 'trial'}
                reducedMotion={reducedMotion}
                onDrag={highlight}
                onCommit={(side, t) => respond(side, 'swipe', t)}
              >
                {trial.practice && <span className="iat-card__practice">Practice</span>}
                <div className={`iat-card__stim iat-card__stim--${trial.family}`}>
                  <StimulusView stimulus={trial.stimulus} />
                </div>
              </SwipeCard>
              {showError && (
                <div className="iat-feedback" role="status">
                  <span className="iat-feedback__x" aria-hidden>
                    ✕
                  </span>
                  Wrong side. Keep going
                </div>
              )}
            </div>
          </div>
          <div className="iat-runner__bottom" aria-hidden>
            <span className="iat-hint--kbd">
              <span className="iat-kbd">A</span> or drag left &nbsp;·&nbsp; drag right or <span className="iat-kbd">L</span>
            </span>
            <span className="iat-hint--touch">← Drag the card, or tap a category →</span>
          </div>
        </>
      )}
    </div>
  )
}

function SideButton({
  side,
  label,
  innerRef,
  onPick,
}: {
  side: Side
  label: SideLabel
  innerRef: React.RefObject<HTMLButtonElement | null>
  onPick: (time: number) => void
}) {
  return (
    <button
      ref={innerRef}
      className={`iat-side iat-side--${side}`}
      onPointerDown={(e) => onPick(e.timeStamp)}
      tabIndex={-1}
      aria-label={`${side}: ${[label.target, label.attribute].filter(Boolean).join(' or ')}`}
    >
      <SideLabels label={label} />
    </button>
  )
}
