// Previous D scores are kept in localStorage, so "your device's average" works
// without a backend. Nothing leaves the browser.

export interface StoredScore {
  d: number
  date: string
}

const key = (testId: string) => `iat:scores:${testId}`

export function loadScores(testId: string): StoredScore[] {
  try {
    const raw = localStorage.getItem(key(testId))
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((s): s is StoredScore => typeof s?.d === 'number') : []
  } catch {
    return []
  }
}

export function saveScore(testId: string, d: number): void {
  try {
    const scores = loadScores(testId)
    scores.push({ d, date: new Date().toISOString() })
    localStorage.setItem(key(testId), JSON.stringify(scores.slice(-500)))
  } catch {
    // storage full or disabled (private mode): the comparison just won't include this run
  }
}

export function clearScores(testId: string): void {
  try {
    localStorage.removeItem(key(testId))
  } catch {
    /* ignore */
  }
}
