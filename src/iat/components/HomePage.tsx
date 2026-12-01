import type { LoadResult } from '../validate'
import type { IATTest } from '../types'
import { Brand } from './Brand'

export function totalTrials(test: IATTest): number {
  const b = test.blocks
  return b.targets + b.attributes + b.combined * 2 + b.reversed
}

export function minutes(test: IATTest): number {
  return Math.max(2, Math.round((totalTrials(test) * 0.95) / 60 + 1.5))
}

export function HomePage({ tests, onPick }: { tests: LoadResult[]; onPick: (id: string) => void }) {
  return (
    <div className="iat-page">
      <header className="iat-topbar">
        <Brand />
      </header>

      <section className="iat-hero">
        <p className="iat-eyebrow">Social neuroscience · Reaction-time test</p>
        <h1>
          What do you <em>associate</em> without thinking?
        </h1>
        <p className="iat-lede">
          The Implicit Association Test (IAT) measures how quickly you sort words and images into pairs of categories. When two concepts are linked in
          memory, sorting them with the same response is easier. Pick a test to see which social categories it uses and which biases are usually
          found.
        </p>
      </section>

      <section className="iat-section" aria-labelledby="choose">
        <h2 id="choose">Choose a test</h2>
        <p className="iat-section__intro">Each test takes a few minutes. Use a keyboard, or drag the cards with your finger or mouse.</p>
        <div className="iat-test-grid">
          {tests.map((r) =>
            r.ok ? (
              <TestCard key={r.test.id} test={r.test} onPick={() => onPick(r.test.id)} />
            ) : (
              <div key={r.id} className="iat-error-card" role="alert">
                <h3>
                  tests/{r.id}/test.json has {r.errors.length} problem{r.errors.length > 1 ? 's' : ''}
                </h3>
                <ul>
                  {r.errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              </div>
            ),
          )}
        </div>
      </section>

      <section className="iat-section" aria-labelledby="how">
        <h2 id="how">How it works</h2>
        <p className="iat-section__intro">Five short blocks. Only the two combined blocks are used for your score.</p>
        <div className="iat-steps">
          <div className="iat-step">
            <h3>Learn the categories</h3>
            <p>Blocks 1 and 2 teach you which side each group and each kind of word belongs to.</p>
          </div>
          <div className="iat-step">
            <h3>Sort two pairings</h3>
            <p>In blocks 3 and 5 a group and a word category share each side, once in each combination.</p>
          </div>
          <div className="iat-step">
            <h3>Compare your speed</h3>
            <p>If one combination is easier for you, you sort it faster. The difference becomes your D score.</p>
          </div>
        </div>
      </section>

      <footer className="iat-footer">
        Everything runs in your browser. Your answers are never uploaded; only your score is remembered on this device so later attempts can be
        compared with it.
      </footer>
    </div>
  )
}

function TestCard({ test, onPick }: { test: IATTest; onPick: () => void }) {
  return (
    <button className="iat-test-card" onClick={onPick}>
      {test.tag && <span className="iat-tag">{test.tag}</span>}
      <h3>{test.title}</h3>
      <div className="iat-test-card__pairs" aria-label={test.subtitle}>
        <span className="iat-target">{test.targets[0].label}</span>
        <span className="iat-vs">vs</span>
        <span className="iat-target">{test.targets[1].label}</span>
        <span className="iat-attribute">{test.attributes[0].label}</span>
        <span className="iat-vs">vs</span>
        <span className="iat-attribute">{test.attributes[1].label}</span>
      </div>
      <p className="iat-test-card__summary">{test.summary}</p>
      <div className="iat-test-card__foot">
        <span>
          ~{minutes(test)} min · {totalTrials(test)} trials
        </span>
        <span className="iat-test-card__go">Start →</span>
      </div>
    </button>
  )
}
