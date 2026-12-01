import { useMemo } from 'react'
import { buildBlocks } from '../design'
import type { BlockOrder, Category, IATTest } from '../types'
import { Brand } from './Brand'
import { minutes, totalTrials } from './HomePage'
import { SideLabels } from './SideLabels'
import { StimulusView } from './StimulusView'

interface Props {
  test: IATTest
  order: BlockOrder
  onStart: () => void
  onBack: () => void
}

export function IntroPage({ test, order, onStart, onBack }: Props) {
  const blocks = useMemo(() => buildBlocks(test, order, Math.random), [test, order])
  const favored = test.targets[test.bias.favoredTarget].label
  const [good] = test.attributes

  return (
    <div className="iat-page iat-page--narrow">
      <header className="iat-topbar">
        <Brand onClick={onBack} />
        <button className="iat-btn iat-btn--link iat-back" onClick={onBack}>
          ← All tests
        </button>
      </header>

      <div className="iat-intro-head">
        <p className="iat-eyebrow">Introduction</p>
        <h1>{test.title}</h1>
        <p className="iat-lede">{test.summary}</p>
      </div>

      <section className="iat-section" aria-labelledby="cats">
        <h2 id="cats">The categories</h2>
        <p className="iat-section__intro">
          You will sort every item below into one of four categories. Two are <strong className="iat-target">social groups</strong> and two are{' '}
          <strong className="iat-attribute">evaluations</strong>. Take a moment to look at them; you will need to recognise them quickly.
        </p>
        <div className="iat-categories">
          {test.targets.map((c) => (
            <CategoryCard key={c.label} category={c} kind="target" />
          ))}
          {test.attributes.map((c) => (
            <CategoryCard key={c.label} category={c} kind="attribute" />
          ))}
        </div>
      </section>

      <section className="iat-section" aria-labelledby="bias">
        <h2 id="bias">Associations commonly found</h2>
        <p className="iat-section__intro">
          The bias most people show on this test is an association of <strong>{favored}</strong> with <strong>{good.label}</strong>.
        </p>
        <div className="iat-bias">
          <div className="iat-prose">
            {test.bias.description.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          {test.reference && (
            <aside className="iat-stat-card">
              <span className="iat-stat-card__value">{test.reference.mean.toFixed(2)}</span>
              <span className="iat-stat-card__label">
                Average D score
                {test.reference.n ? ` across ${test.reference.n.toLocaleString('en-US')} tests` : ''}. Positive means {favored} + {good.label}.
              </span>
              <span className="iat-stat-card__source">{test.reference.source}</span>
            </aside>
          )}
        </div>
      </section>

      <section className="iat-section" aria-labelledby="blocks">
        <h2 id="blocks">Your five blocks</h2>
        <p className="iat-section__intro">
          Blocks 3 and 5 are the critical conditions: one pairs {favored} with {good.label} (congruent with the common bias), the other pairs them the
          opposite way (incongruent). Which comes first is chosen at random for each participant. Every block starts with {test.blocks.practice}{' '}
          practice items.
        </p>
        <ol className="iat-block-list">
          {blocks.map((b) => (
            <li key={b.number} className={`iat-block-row${b.condition !== 'single' ? ' iat-block-row--critical' : ''}`}>
              <span className="iat-block-row__n">{b.number}</span>
              <span className="iat-block-row__side">
                <SideLabels label={b.left} />
              </span>
              <span className="iat-block-row__side">
                <SideLabels label={b.right} />
              </span>
              <span className="iat-block-row__meta">
                {b.trials.length} trials
                <br />
                {b.condition === 'single' ? 'practice' : b.condition}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="iat-section" aria-labelledby="controls">
        <h2 id="controls">How to answer</h2>
        <div className="iat-controls">
          <div className="iat-control">
            <span className="iat-control__icon">
              <span className="iat-kbd">A</span>
              <span className="iat-kbd">L</span>
            </span>
            <span>
              <strong>Keyboard:</strong> A for the left category, L for the right one.
            </span>
          </div>
          <div className="iat-control">
            <span className="iat-control__icon" aria-hidden>
              <svg width="44" height="28" viewBox="0 0 44 28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="14" y="3" width="16" height="22" rx="4" />
                <path d="M9 14H2m3-3-3 3 3 3M35 14h7m-3-3 3 3-3 3" />
              </svg>
            </span>
            <span>
              <strong>Drag:</strong> swipe the card left or right with your finger or mouse.
            </span>
          </div>
          <div className="iat-control">
            <span className="iat-control__icon" aria-hidden>
              <svg width="44" height="28" viewBox="0 0 44 28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="22" cy="14" r="3.5" fill="currentColor" stroke="none" />
                <circle cx="22" cy="14" r="8" opacity="0.55" />
                <circle cx="22" cy="14" r="12.5" opacity="0.25" />
              </svg>
            </span>
            <span>
              <strong>Tap:</strong> touch the category name at the top of the screen.
            </span>
          </div>
        </div>
        <p className="iat-note" style={{ marginTop: 14 }}>
          Use one method for the whole test; swiping is slower than pressing keys, so switching adds noise. If you make a mistake, a red ✕ appears and
          the test moves on. This is a demonstration for teaching, not a diagnosis. Nothing you do leaves this device.
        </p>
      </section>

      <div className="iat-start-bar">
        <span>
          {totalTrials(test)} trials · about {minutes(test)} minutes
        </span>
        <button className="iat-btn iat-btn--primary" onClick={onStart}>
          Start the test →
        </button>
      </div>
    </div>
  )
}

function CategoryCard({ category, kind }: { category: Category; kind: 'target' | 'attribute' }) {
  return (
    <div className={`iat-category iat-category--${kind}`}>
      <div className="iat-category__head">
        <h3>{category.label}</h3>
        <span>{kind === 'target' ? 'Group' : 'Evaluation'}</span>
      </div>
      <div className="iat-chips">
        {category.items.map((s, i) => (
          <span className="iat-chip" key={i}>
            <StimulusView stimulus={s} />
          </span>
        ))}
      </div>
    </div>
  )
}
