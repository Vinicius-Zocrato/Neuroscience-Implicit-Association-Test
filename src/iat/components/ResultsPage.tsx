import { useMemo } from 'react'
import { buildBlocks } from '../design'
import { download, fileStamp, toCsv } from '../exportData'
import { mean, normalCdf, type Score, type Strength } from '../scoring'
import type { StoredScore } from '../storage'
import type { IATTest, SessionData } from '../types'
import { Brand } from './Brand'
import { ScoreScale } from './ScoreScale'

interface Props {
  test: IATTest
  session: SessionData
  score: Score
  previous: StoredScore[]
  onRetake: () => void
  onHome: () => void
  onClearHistory: () => void
}

const STRENGTH_WORD: Record<Strength, string> = { none: 'little or no', slight: 'a slight', moderate: 'a moderate', strong: 'a strong' }
const ms = (v: number | null) => (v === null ? '–' : `${Math.round(v)}`)
const pct = (v: number) => `${Math.round(v * 100)}%`
const signed = (v: number) => (v > 0 ? `+${v.toFixed(2)}` : v < 0 ? `−${Math.abs(v).toFixed(2)}` : '0.00')

export function ResultsPage({ test, session, score, previous, onRetake, onHome, onClearHistory }: Props) {
  const favored = test.targets[test.bias.favoredTarget].label
  const other = test.targets[1 - test.bias.favoredTarget].label
  const [good, bad] = [test.attributes[0].label, test.attributes[1].label]
  const d = score.d
  const labels = useMemo(() => buildBlocks(test, session.order, () => 0.5), [test, session.order])
  const deviceMean = mean(previous.map((p) => p.d))

  const headline =
    d === null ? (
      <>We could not compute a score for this run.</>
    ) : score.strength === 'none' ? (
      <>
        Your responses suggest <mark>little or no</mark> automatic association between these groups and {good.toLowerCase()} versus{' '}
        {bad.toLowerCase()}.
      </>
    ) : (
      <>
        Your responses suggest <mark>{STRENGTH_WORD[score.strength]}</mark> automatic association of {d > 0 ? favored : other} with {good} and{' '}
        {d > 0 ? other : favored} with {bad}.
      </>
    )

  const diffMs = score.congruent.meanRt !== null && score.incongruent.meanRt !== null ? score.incongruent.meanRt - score.congruent.meanRt : null
  const scoredTrials = score.congruent.trials + score.incongruent.trials
  const scoredErrors = score.congruent.errors + score.incongruent.errors

  return (
    <div className="iat-page iat-page--narrow">
      <header className="iat-topbar">
        <Brand onClick={onHome} />
        <button className="iat-btn iat-btn--link iat-back" onClick={onHome}>
          ← All tests
        </button>
      </header>

      <section className="iat-result-hero">
        <p className="iat-eyebrow">Your result</p>
        <h1>{headline}</h1>
        {d !== null && (
          <span className="iat-dvalue">
            D score <strong>{signed(d)}</strong>
          </span>
        )}
      </section>

      {score.warnings.length > 0 && (
        <div className="iat-warnings">
          {score.warnings.map((w) => (
            <div className="iat-warning" key={w} role="note">
              <span aria-hidden>⚠</span>
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {d !== null && (
        <section className="iat-section" aria-labelledby="compare">
          <h2 id="compare">Compared with others</h2>
          <p className="iat-section__intro">
            Positive scores mean faster sorting when {favored} shared a side with {good}; negative scores mean the opposite.
          </p>
          <div className="iat-panel">
            <ScoreScale
              you={d}
              reference={test.reference}
              device={deviceMean !== null ? { mean: deviceMean, n: previous.length } : undefined}
              leftLabel={`${other} + ${good}`}
              rightLabel={`${favored} + ${good}`}
            />
          </div>
          <div className="iat-compare">
            {test.reference ? (
              <Comparison
                you={d}
                avg={test.reference.mean}
                title="Published average"
                body={
                  <>
                    Higher than about <strong>{pct(normalCdf((d - test.reference.mean) / test.reference.sd))}</strong> of the reference sample (
                    {test.reference.n ? `${test.reference.n.toLocaleString('en-US')} tests, ` : ''}assuming a normal distribution).
                  </>
                }
                note={`${test.reference.source} ${test.reference.note ?? ''}`}
              />
            ) : (
              <div className="iat-compare__item">
                <span className="iat-compare__badge">No published average</span>
                <span>This test has no reference data yet. Add a "reference" block to its test.json to compare against one.</span>
              </div>
            )}
            {deviceMean !== null ? (
              <Comparison
                you={d}
                avg={deviceMean}
                title={`${previous.length} earlier run${previous.length > 1 ? 's' : ''} on this device`}
                body={<>Useful for comparing classmates who take the test on the same computer.</>}
                note={
                  <button className="iat-btn iat-btn--link" onClick={onClearHistory}>
                    Clear this device's history
                  </button>
                }
              />
            ) : (
              <div className="iat-compare__item">
                <span className="iat-compare__badge">First run here</span>
                <span>This is the first result for this test on this device. Later runs, by you or others, will be compared with it.</span>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="iat-section" aria-labelledby="numbers">
        <h2 id="numbers">Your numbers</h2>
        <p className="iat-section__intro">
          Scored trials only: the {scoredTrials} non-practice trials of the two combined blocks. Mean times use correct answers.
        </p>
        <div className="iat-metrics">
          <Metric label={`${favored} + ${good} (congruent)`} value={ms(score.congruent.meanRt)} unit="ms" sub={`${pct(score.congruent.accuracy)} correct`} />
          <Metric
            label={`${other} + ${good} (incongruent)`}
            value={ms(score.incongruent.meanRt)}
            unit="ms"
            sub={`${pct(score.incongruent.accuracy)} correct`}
          />
          <Metric
            label="Difference"
            value={diffMs === null ? '–' : `${diffMs > 0 ? '+' : diffMs < 0 ? '−' : ''}${Math.abs(Math.round(diffMs))}`}
            unit="ms"
            sub="incongruent minus congruent"
          />
          <Metric label="Errors" value={`${scoredErrors}`} unit={`/ ${scoredTrials}`} sub={`${score.totalErrors} of ${score.totalTrials} in all blocks`} />
        </div>

        <div className="iat-table-wrap" style={{ marginTop: 14 }}>
          <table className="iat-table">
            <thead>
              <tr>
                <th>Block</th>
                <th>Left</th>
                <th>Right</th>
                <th>Condition</th>
                <th className="num">Trials</th>
                <th className="num">Errors</th>
                <th className="num">Accuracy</th>
                <th className="num">Mean RT</th>
              </tr>
            </thead>
            <tbody>
              {score.blocks.map((b) => {
                const plan = labels.find((p) => p.number === b.number)
                const side = (l?: { target?: string; attribute?: string }) => [l?.target, l?.attribute].filter(Boolean).join(' + ')
                return (
                  <tr key={b.number}>
                    <td>{b.number}</td>
                    <td className="wrap">{side(plan?.left)}</td>
                    <td className="wrap">{side(plan?.right)}</td>
                    <td>
                      <span className={`iat-pill iat-pill--${b.condition}`}>{b.condition === 'single' ? 'practice' : b.condition}</span>
                    </td>
                    <td className="num">
                      {b.trials} <span style={{ color: 'var(--muted)' }}>({b.practiceTrials} pr.)</span>
                    </td>
                    <td className="num">{b.errors}</td>
                    <td className="num">{pct(b.accuracy)}</td>
                    <td className="num">{ms(b.meanRt)} ms</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="iat-section" aria-labelledby="meaning">
        <h2 id="meaning">What it could mean, and why it is debated</h2>
        <div className="iat-explain" style={{ marginTop: 18 }}>
          <div className="iat-panel">
            <h3>What it could mean</h3>
            <ul className="iat-list">
              {meaning(d, score.strength, { favored, other, good, bad, diffMs }).map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>
          <div className="iat-panel">
            <h3>Why it is debatable</h3>
            <ul className="iat-list iat-list--columns">
              {debate(test, session, { favored, good }).map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="iat-section" aria-labelledby="data">
        <h2 id="data">Your data</h2>
        <p className="iat-section__intro">
          Every trial was recorded: block, condition, stimulus, the side you chose, whether it was correct, your reaction time and how you answered.
        </p>
        <div className="iat-actions">
          <button className="iat-btn iat-btn--ghost iat-btn--small" onClick={() => download(`${fileStamp(session)}.csv`, toCsv(session), 'text/csv')}>
            Download trials (CSV)
          </button>
          <button
            className="iat-btn iat-btn--ghost iat-btn--small"
            onClick={() => download(`${fileStamp(session)}.json`, JSON.stringify({ ...session, score }, null, 2), 'application/json')}
          >
            Download everything (JSON)
          </button>
        </div>
      </section>

      <section className="iat-section">
        <div className="iat-actions">
          <button className="iat-btn iat-btn--primary" onClick={onRetake}>
            Take it again
          </button>
          <button className="iat-btn iat-btn--ghost" onClick={onHome}>
            Choose another test
          </button>
        </div>
        <div className="iat-refs" style={{ marginTop: 40 }}>
          <strong>References</strong>
          <span>Greenwald, McGhee & Schwartz (1998). Measuring individual differences in implicit cognition: The IAT. JPSP, 74, 1464–1480.</span>
          <span>Greenwald, Nosek & Banaji (2003). Understanding and using the IAT: I. An improved scoring algorithm. JPSP, 85, 197–216.</span>
          <span>Nosek et al. (2007). Pervasiveness and correlates of implicit attitudes and stereotypes. European Review of Social Psychology, 18, 36–88.</span>
          <span>Greenwald et al. (2009). Understanding and using the IAT: III. Meta-analysis of predictive validity. JPSP, 97, 17–41.</span>
          <span>Oswald et al. (2013). Predicting ethnic and racial discrimination: A meta-analysis of IAT criterion studies. JPSP, 105, 171–192.</span>
          <span>Forscher et al. (2019). A meta-analysis of procedures to change implicit measures. JPSP, 117, 522–559.</span>
        </div>
      </section>
    </div>
  )
}

function Comparison({ you, avg, title, body, note }: { you: number; avg: number; title: string; body: React.ReactNode; note: React.ReactNode }) {
  const diff = you - avg
  const word = Math.abs(diff) < 0.05 ? 'About average' : diff > 0 ? 'Above average' : 'Below average'
  return (
    <div className="iat-compare__item">
      <span className="iat-compare__badge">{word}</span>
      <span>
        <strong>{title}</strong>: {avg.toFixed(2)}. Your score is {Math.abs(diff).toFixed(2)} {diff >= 0 ? 'higher' : 'lower'}.
      </span>
      <span>{body}</span>
      <small>{note}</small>
    </div>
  )
}

function Metric({ label, value, unit, sub }: { label: string; value: string; unit: string; sub: string }) {
  return (
    <div className="iat-metric">
      <span className="iat-metric__label">{label}</span>
      <span className="iat-metric__value">
        {value}
        <small>{unit}</small>
      </span>
      <span className="iat-metric__sub">{sub}</span>
    </div>
  )
}

function meaning(
  d: number | null,
  strength: Strength,
  l: { favored: string; other: string; good: string; bad: string; diffMs: number | null },
): React.ReactNode[] {
  if (d === null) return ['There were not enough valid answers in the two combined blocks to compute a score. Try again, aiming for accuracy.']
  const speed = l.diffMs !== null ? ` (${Math.abs(Math.round(l.diffMs))} ms difference on average)` : ''
  if (strength === 'none')
    return [
      <>
        You sorted at roughly the same speed in both pairings{speed}. For you, during this test, {l.favored} and {l.other} were about equally easy
        to pair with {l.good}.
      </>,
      'This can mean you hold no strong automatic association, or that a real but small association was masked by random variation, which is large in a short test.',
      'Scores close to zero are common among people with a lot of positive personal contact with both groups, but many other factors also play a part.',
    ]
  const first = d > 0 ? l.favored : l.other
  const second = d > 0 ? l.other : l.favored
  const items: React.ReactNode[] = [
    <>
      You sorted faster when <strong>{first}</strong> shared a side with <strong>{l.good}</strong>
      {speed}. In IAT terms, {first} + {l.good} and {second} + {l.bad} were more strongly linked in memory than the reverse pairings.
    </>,
  ]
  if (d > 0)
    items.push(
      'This is the most common pattern on this test. It is usually explained as associations absorbed from culture, media, language and history. It can appear even in people who sincerely reject the stereotype, including members of the disadvantaged group.',
    )
  else
    items.push(
      `This is the less common direction. It can come from belonging to or feeling close to the ${l.other} group, from a lot of counter-stereotypical experience, from deliberate effort, or from chance.`,
    )
  items.push(
    'An automatic association is not the same as a conscious belief, and it does not show that you are prejudiced or will act in a biased way. At most it describes which concepts were easier for you to connect, on this occasion.',
  )
  return items
}

function debate(test: IATTest, session: SessionData, l: { favored: string; good: string }): React.ReactNode[] {
  const scored = test.blocks.combined - test.blocks.practice
  return [
    <>
      <strong>Low reliability.</strong> The same person often gets quite different scores on different days; test–retest correlations for the IAT
      are only around .5. A single score is a snapshot, not a stable trait, and should not be used to diagnose an individual.
    </>,
    <>
      <strong>Weak link to behaviour.</strong> Meta-analyses find IAT scores predict discriminatory behaviour only weakly (correlations of roughly
      .1 to .3; Greenwald et al., 2009; Oswald et al., 2013), and interventions that change IAT scores do not reliably change behaviour (Forscher et
      al., 2019).
    </>,
    <>
      <strong>Whose association?</strong> The test may pick up cultural knowledge (what you have seen paired together) rather than your personal
      evaluation. Critics argue that a "bias" score can come from familiarity, salience or knowing a stereotype without endorsing it.
    </>,
    <>
      <strong>Order and skill effects.</strong> You did the {l.favored} + {l.good} pairing{' '}
      {session.order === 'congruent-first' ? 'first' : 'second'}. The first combined block tends to interfere with the second, and general speed and
      task-switching ability also affect scores. The D score reduces these effects but does not remove them.
    </>,
    <>
      <strong>A short version.</strong> This demo uses {scored} scored trials per pairing; the standard IAT uses 60. Fewer trials mean more noise, and
      the comparison with published data (collected with a longer test and different stimuli) is only approximate.
    </>,
    ...test.bias.caveats,
  ]
}
