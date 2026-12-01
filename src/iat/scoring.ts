import type { BlockPlan, Condition, InputMode, TrialResult } from './types'

/** Thresholds of the improved scoring algorithm (Greenwald, Nosek & Banaji, 2003). */
export const SCORING = {
  /** Trials slower than this are dropped. */
  maxRt: 10_000,
  /** Responses faster than this count as "too fast". */
  fastRt: 300,
  /** If more than this share of trials is too fast, the score is flagged. */
  maxFastShare: 0.1,
  /** Error trials are replaced by the block's mean correct latency + this penalty. */
  errorPenalty: 600,
  /** Above this error rate the score is flagged as unreliable. */
  maxErrorShare: 0.3,
} as const

export type Strength = 'none' | 'slight' | 'moderate' | 'strong'

export interface ConditionStats {
  /** Scored (non-practice) trials in this condition. */
  trials: number
  errors: number
  accuracy: number
  /** Mean latency of correct, scored trials (ms). */
  meanRt: number | null
}

export interface BlockStats {
  number: number
  kind: BlockPlan['kind']
  condition: Condition
  trials: number
  practiceTrials: number
  errors: number
  accuracy: number
  meanRt: number | null
}

export interface Score {
  /** D score. Positive = faster for the commonly-held pairing. Null when it cannot be computed. */
  d: number | null
  strength: Strength
  congruent: ConditionStats
  incongruent: ConditionStats
  blocks: BlockStats[]
  totalTrials: number
  totalErrors: number
  excludedSlow: number
  fastShare: number
  inputs: Partial<Record<InputMode, number>>
  warnings: string[]
}

export function strengthOf(d: number | null): Strength {
  if (d === null) return 'none'
  const a = Math.abs(d)
  if (a >= 0.65) return 'strong'
  if (a >= 0.35) return 'moderate'
  if (a >= 0.15) return 'slight'
  return 'none'
}

export function mean(xs: number[]): number | null {
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null
}

/** Sample standard deviation (n − 1). */
export function sd(xs: number[]): number | null {
  if (xs.length < 2) return null
  const m = mean(xs) as number
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1))
}

function stats(trials: TrialResult[]): ConditionStats {
  const errors = trials.filter((t) => !t.correct).length
  return {
    trials: trials.length,
    errors,
    accuracy: trials.length ? (trials.length - errors) / trials.length : 0,
    meanRt: mean(trials.filter((t) => t.correct).map((t) => t.rt)),
  }
}

/**
 * D score for a 5-block IAT where errors are logged (no correction required).
 *
 * 1. Use the non-practice trials of the two combined blocks.
 * 2. Drop trials slower than 10 s.
 * 3. Replace each error latency with (mean correct latency of its block + 600 ms).
 * 4. D = (mean incongruent − mean congruent) / SD of all remaining latencies of both blocks.
 */
export function scoreSession(trials: TrialResult[]): Score {
  const warnings: string[] = []
  const critical = trials.filter((t) => t.condition !== 'single' && !t.practice)
  const kept = critical.filter((t) => t.rt <= SCORING.maxRt)
  const excludedSlow = critical.length - kept.length

  const adjusted: Record<'congruent' | 'incongruent', number[]> = { congruent: [], incongruent: [] }
  for (const block of new Set(kept.map((t) => t.block))) {
    const inBlock = kept.filter((t) => t.block === block)
    const correctMean = mean(inBlock.filter((t) => t.correct).map((t) => t.rt))
    for (const t of inBlock) {
      const condition = t.condition as 'congruent' | 'incongruent'
      if (t.correct) adjusted[condition].push(t.rt)
      else if (correctMean !== null) adjusted[condition].push(correctMean + SCORING.errorPenalty)
    }
  }

  const mCon = mean(adjusted.congruent)
  const mInc = mean(adjusted.incongruent)
  const pooled = sd([...adjusted.congruent, ...adjusted.incongruent])
  let d: number | null = null
  if (mCon !== null && mInc !== null && pooled !== null && pooled > 0 && adjusted.congruent.length >= 2 && adjusted.incongruent.length >= 2) {
    d = (mInc - mCon) / pooled
  } else {
    warnings.push('Not enough valid trials in the combined blocks to compute a D score.')
  }

  const fastShare = critical.length ? critical.filter((t) => t.rt < SCORING.fastRt).length / critical.length : 0
  if (fastShare > SCORING.maxFastShare) {
    warnings.push(
      `${Math.round(fastShare * 100)}% of your responses were faster than ${SCORING.fastRt} ms. Researchers usually discard a score like this because it suggests responding without reading the stimulus.`,
    )
  }
  const errorShare = critical.length ? critical.filter((t) => !t.correct).length / critical.length : 0
  if (errorShare > SCORING.maxErrorShare) {
    warnings.push(
      `You made errors on ${Math.round(errorShare * 100)}% of the scored trials. Above ${SCORING.maxErrorShare * 100}% the score is usually considered unreliable.`,
    )
  }
  if (excludedSlow > 0) {
    warnings.push(`${excludedSlow} very slow response${excludedSlow > 1 ? 's' : ''} (over 10 s) were left out of the score.`)
  }

  const inputs: Partial<Record<InputMode, number>> = {}
  for (const t of critical) inputs[t.input] = (inputs[t.input] ?? 0) + 1
  const modes = Object.values(inputs).filter((n) => n >= 3)
  if (modes.length > 1) {
    warnings.push(
      'You switched between keyboard, swiping or tapping during the scored blocks. Swiping is slower than pressing a key, so mixing them adds noise to the score.',
    )
  }

  const blockNumbers = [...new Set(trials.map((t) => t.block))].sort((a, b) => a - b)
  const blocks: BlockStats[] = blockNumbers.map((number) => {
    const all = trials.filter((t) => t.block === number)
    const s = stats(all)
    return {
      number,
      kind: all[0].blockKind,
      condition: all[0].condition,
      trials: all.length,
      practiceTrials: all.filter((t) => t.practice).length,
      errors: s.errors,
      accuracy: s.accuracy,
      meanRt: s.meanRt,
    }
  })

  return {
    d,
    strength: strengthOf(d),
    congruent: stats(kept.filter((t) => t.condition === 'congruent')),
    incongruent: stats(kept.filter((t) => t.condition === 'incongruent')),
    blocks,
    totalTrials: trials.length,
    totalErrors: trials.filter((t) => !t.correct).length,
    excludedSlow,
    fastShare,
    inputs,
    warnings,
  }
}

/** Standard normal CDF (Abramowitz & Stegun 7.1.26), used for "higher than X% of people". */
export function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1
  const x = Math.abs(z) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * x)
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return 0.5 * (1 + sign * y)
}
