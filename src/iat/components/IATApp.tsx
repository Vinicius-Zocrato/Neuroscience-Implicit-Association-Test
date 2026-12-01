import { useCallback, useEffect, useMemo, useState } from 'react'
import { pickOrder } from '../design'
import { loadTests } from '../loadTests'
import { scoreSession, type Score } from '../scoring'
import { clearScores, loadScores, saveScore, type StoredScore } from '../storage'
import type { BlockOrder, SessionData } from '../types'
import type { LoadResult } from '../validate'
import { HomePage } from './HomePage'
import { IntroPage } from './IntroPage'
import { ResultsPage } from './ResultsPage'
import { Runner } from './Runner'
import '../styles/fonts.css'
import '../styles/iat.css'

type View =
  | { name: 'home' }
  | { name: 'intro'; id: string }
  | { name: 'run'; id: string }
  | { name: 'results'; id: string; session: SessionData; score: Score; previous: StoredScore[] }

export interface IATAppProps {
  /** Defaults to every tests/<id>/test.json in the project. */
  tests?: LoadResult[]
  /** Called after every completed run, e.g. to send data to a backend later. */
  onComplete?: (session: SessionData, score: Score) => void
  /** Keep the current test in the URL hash (#/race). Turn off when embedded inside a router. */
  useHash?: boolean
}

const idFromHash = () => decodeURIComponent(window.location.hash.replace(/^#\/?/, '').split('/')[0] ?? '')

/**
 * The whole IAT experience: test picker → introduction → five blocks → results.
 * Mount it anywhere: <IATApp />.
 */
export function IATApp({ tests: given, onComplete, useHash = true }: IATAppProps) {
  const tests = useMemo(() => given ?? loadTests(), [given])
  const find = useCallback((id: string) => tests.find((t) => t.ok && t.test.id === id), [tests])

  const initial = (): View => {
    const id = useHash ? idFromHash() : ''
    return id && find(id) ? { name: 'intro', id } : { name: 'home' }
  }
  const [view, setView] = useState<View>(initial)
  const [order, setOrder] = useState<BlockOrder>('incongruent-first')

  const go = useCallback(
    (v: View) => {
      setView(v)
      window.scrollTo(0, 0)
      if (useHash && (v.name === 'home' || v.name === 'intro')) {
        const hash = v.name === 'home' ? '#/' : `#/${v.id}`
        if (window.location.hash !== hash) window.history.pushState(null, '', hash)
      }
    },
    [useHash],
  )

  // Browser back/forward
  useEffect(() => {
    if (!useHash) return
    const onPop = () => {
      const id = idFromHash()
      setView(id && find(id) ? { name: 'intro', id } : { name: 'home' })
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [useHash, find])

  const entry = 'id' in view ? find(view.id) : undefined
  const test = entry?.ok ? entry.test : undefined

  // Draw the counterbalanced order once per visit to the intro page, so the
  // block overview shown there is exactly what the participant will get.
  useEffect(() => {
    if (view.name === 'intro' && test) setOrder(pickOrder(test, Math.random))
  }, [view.name, test])

  const finish = useCallback(
    (session: SessionData) => {
      const score = scoreSession(session.trials)
      const previous = loadScores(session.testId)
      if (score.d !== null) saveScore(session.testId, score.d)
      onComplete?.(session, score)
      go({ name: 'results', id: session.testId, session, score, previous })
    },
    [go, onComplete],
  )

  let content: React.ReactNode
  if (view.name === 'home' || !test) {
    content = <HomePage tests={tests} onPick={(id) => go({ name: 'intro', id })} />
  } else if (view.name === 'intro') {
    content = <IntroPage test={test} order={order} onStart={() => go({ name: 'run', id: test.id })} onBack={() => go({ name: 'home' })} />
  } else if (view.name === 'run') {
    content = <Runner test={test} order={order} onComplete={finish} onExit={() => go({ name: 'intro', id: test.id })} />
  } else {
    content = (
      <ResultsPage
        test={test}
        session={view.session}
        score={view.score}
        previous={view.previous}
        onRetake={() => go({ name: 'intro', id: test.id })}
        onHome={() => go({ name: 'home' })}
        onClearHistory={() => {
          if (!window.confirm('Delete all earlier scores for this test on this device?')) return
          clearScores(test.id)
          setView({ ...view, previous: [] })
        }}
      />
    )
  }

  return <div className="iat">{content}</div>
}
