import { useEffect, useRef } from 'react'
import type { BlockPlan, SideLabel } from '../types'
import { SideLabels } from './SideLabels'

const join = (l: SideLabel) => [l.target, l.attribute].filter(Boolean).join(' or ')

const TITLES: Record<BlockPlan['kind'], string> = {
  targets: 'Sort the groups',
  attributes: 'Sort the words',
  combined: 'Now sort both together',
  reversed: 'The groups switch sides',
}

export function BlockIntro({
  block,
  previous,
  practice,
  onStart,
}: {
  block: BlockPlan
  previous?: BlockPlan
  practice: number
  onStart: () => void
}) {
  const btn = useRef<HTMLButtonElement>(null)
  useEffect(() => btn.current?.focus(), [block.number])

  // Did the target labels move compared with the last block that showed targets?
  const switched = block.kind === 'reversed' || (block.number === 5 && previous?.kind === 'reversed')

  return (
    <div className="iat-blockintro">
      <div className="iat-blockintro__card">
        <div>
          <p className="iat-eyebrow">
            Block {block.number} of 5{block.condition !== 'single' ? ' · scored' : ''}
          </p>
          <h2 style={{ marginTop: 8 }}>{block.number === 5 ? 'Combined, reversed' : TITLES[block.kind]}</h2>
        </div>

        {switched && (
          <span className="iat-switched">
            <span aria-hidden>⇄</span> Watch out: the groups are on the opposite sides now
          </span>
        )}

        <div className="iat-layout-preview">
          <div>
            <SideLabels label={block.left} />
            <span className="iat-kbd" aria-hidden>
              A
            </span>
          </div>
          <div>
            <SideLabels label={block.right} />
            <span className="iat-kbd" aria-hidden>
              L
            </span>
          </div>
        </div>

        <p className="iat-blockintro__text">
          Press <span className="iat-kbd">A</span> or drag the card <strong>left</strong> for <strong>{join(block.left)}</strong>.
          Press <span className="iat-kbd">L</span> or drag it <strong>right</strong> for <strong>{join(block.right)}</strong>. You can also tap a
          category name.
        </p>

        <p className="iat-blockintro__small">
          Go as fast as you can while making few mistakes. A wrong answer shows a red ✕; just keep going.
          {practice > 0 && ` The first ${practice} items are practice.`}
        </p>

        <div>
          <button ref={btn} className="iat-btn iat-btn--primary" onClick={onStart}>
            Start block {block.number}
          </button>
          <p className="iat-blockintro__small" style={{ marginTop: 10 }}>
            or press <span className="iat-kbd">Space</span>
          </p>
        </div>
      </div>
    </div>
  )
}
