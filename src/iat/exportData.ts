import type { SessionData, TrialResult } from './types'

const COLUMNS: (keyof TrialResult)[] = [
  'block',
  'blockKind',
  'condition',
  'trial',
  'practice',
  'family',
  'category',
  'stimulus',
  'correctSide',
  'response',
  'correct',
  'rt',
  'input',
]

function csvCell(v: unknown): string {
  const s = typeof v === 'number' ? String(Math.round(v * 10) / 10) : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(session: SessionData): string {
  const header = ['test', 'order', ...COLUMNS].join(',')
  const rows = session.trials.map((t) => [session.testId, session.order, ...COLUMNS.map((c) => t[c])].map(csvCell).join(','))
  return [header, ...rows].join('\n')
}

export function download(filename: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function fileStamp(session: SessionData): string {
  return `iat-${session.testId}-${session.finishedAt.slice(0, 19).replace(/[:T]/g, '-')}`
}
