import type { BlockOrder, BlockPlan, Category, IATTest, Side, StimulusFamily, TrialPlan } from './types'
import { type Rng, shuffle, shuffleBag } from './random'

/**
 * Five-block IAT (as specified for this project).
 *
 * With L = the target shown on the LEFT in block 1, R = the other target,
 * G = attributes[0] (e.g. Good, always left) and B = attributes[1] (always right):
 *
 *   1. L        vs R          target practice
 *   2. G        vs B          attribute practice
 *   3. L + G    vs R + B      combined  (critical)
 *   4. R        vs L          targets reversed
 *   5. R + G    vs L + B      combined, reversed (critical)
 *
 * With the race test written as targets [Black, White] and no counterbalancing this gives
 * exactly: Black vs White → Good vs Bad → Good+Black vs Bad+White → White vs Black → Good+White vs Bad+Black.
 *
 * Counterbalancing swaps L and R so that half of the participants get the
 * commonly-held ("congruent") pairing in block 3 and the other half in block 5.
 */
export function buildBlocks(test: IATTest, order: BlockOrder, rng: Rng): BlockPlan[] {
  const favored = test.bias.favoredTarget
  // congruent-first: the favored target starts on the left, next to attributes[0]
  const leftIndex = order === 'congruent-first' ? favored : ((1 - favored) as 0 | 1)
  const L = test.targets[leftIndex]
  const R = test.targets[1 - leftIndex]
  const [G, B] = test.attributes
  const sizes = test.blocks
  const firstCombined = order === 'congruent-first' ? 'congruent' : 'incongruent'
  const secondCombined = order === 'congruent-first' ? 'incongruent' : 'congruent'

  return [
    {
      number: 1,
      kind: 'targets',
      condition: 'single',
      left: { target: L.label },
      right: { target: R.label },
      trials: singleTrials(L, R, 'target', sizes.targets, sizes.practice, rng),
    },
    {
      number: 2,
      kind: 'attributes',
      condition: 'single',
      left: { attribute: G.label },
      right: { attribute: B.label },
      trials: singleTrials(G, B, 'attribute', sizes.attributes, sizes.practice, rng),
    },
    {
      number: 3,
      kind: 'combined',
      condition: firstCombined,
      left: { target: L.label, attribute: G.label },
      right: { target: R.label, attribute: B.label },
      trials: combinedTrials([L, R], [G, B], sizes.combined, sizes.practice, rng),
    },
    {
      number: 4,
      kind: 'reversed',
      condition: 'single',
      left: { target: R.label },
      right: { target: L.label },
      trials: singleTrials(R, L, 'target', sizes.reversed, sizes.practice, rng),
    },
    {
      number: 5,
      kind: 'combined',
      condition: secondCombined,
      left: { target: R.label, attribute: G.label },
      right: { target: L.label, attribute: B.label },
      trials: combinedTrials([R, L], [G, B], sizes.combined, sizes.practice, rng),
    },
  ]
}

export function pickOrder(test: IATTest, rng: Rng): BlockOrder {
  if (!test.counterbalance) {
    // Use the order exactly as written in test.json: targets[0] starts on the left.
    return test.bias.favoredTarget === 0 ? 'congruent-first' : 'incongruent-first'
  }
  return rng() < 0.5 ? 'congruent-first' : 'incongruent-first'
}

/** Balanced left/right sequence, shuffled so that no side repeats more than `maxRun` times in a row. */
export function sideSequence(n: number, rng: Rng, maxRun = 4): Side[] {
  const half = Math.floor(n / 2)
  const base: Side[] = [...Array<Side>(half).fill('left'), ...Array<Side>(half).fill('right')]
  if (n % 2 === 1) base.push(rng() < 0.5 ? 'left' : 'right')
  let best = shuffle(base, rng)
  for (let attempt = 0; attempt < 200 && longestRun(best) > maxRun; attempt++) {
    best = shuffle(base, rng)
  }
  return best
}

function longestRun(sides: Side[]): number {
  let longest = 0
  let run = 0
  sides.forEach((s, i) => {
    run = i > 0 && sides[i - 1] === s ? run + 1 : 1
    longest = Math.max(longest, run)
  })
  return longest
}

function singleTrials(
  left: Category,
  right: Category,
  family: StimulusFamily,
  n: number,
  practice: number,
  rng: Rng,
): TrialPlan[] {
  const draw = { left: shuffleBag(left.items, rng), right: shuffleBag(right.items, rng) }
  return sideSequence(n, rng).map((side, index) => ({
    index,
    practice: index < practice,
    family,
    category: side === 'left' ? left.label : right.label,
    stimulus: draw[side](),
    correct: side,
  }))
}

/** Combined blocks alternate target and attribute trials (Greenwald et al., 1998). */
function combinedTrials(
  targets: [Category, Category],
  attributes: [Category, Category],
  n: number,
  practice: number,
  rng: Rng,
): TrialPlan[] {
  const nTarget = Math.ceil(n / 2)
  const nAttribute = n - nTarget
  const targetSides = sideSequence(nTarget, rng, 3)
  const attributeSides = sideSequence(nAttribute, rng, 3)
  const draw = {
    target: { left: shuffleBag(targets[0].items, rng), right: shuffleBag(targets[1].items, rng) },
    attribute: { left: shuffleBag(attributes[0].items, rng), right: shuffleBag(attributes[1].items, rng) },
  }
  const trials: TrialPlan[] = []
  for (let index = 0; index < n; index++) {
    const family: StimulusFamily = index % 2 === 0 ? 'target' : 'attribute'
    const side = family === 'target' ? targetSides[index / 2] : attributeSides[(index - 1) / 2]
    const cats = family === 'target' ? targets : attributes
    trials.push({
      index,
      practice: index < practice,
      family,
      category: side === 'left' ? cats[0].label : cats[1].label,
      stimulus: draw[family][side](),
      correct: side,
    })
  }
  return trials
}
