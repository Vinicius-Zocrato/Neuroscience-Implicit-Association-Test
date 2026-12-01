import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { buildBlocks, pickOrder, sideSequence } from './design'
import { seededRng, shuffleBag } from './random'
import { mean, normalCdf, scoreSession, sd, strengthOf } from './scoring'
import { parseTest } from './validate'
import { toCsv } from './exportData'
import type { BlockPlan, Condition, IATTest, TrialResult } from './types'

const testsDir = join(__dirname, '../../tests')
const fakeImages = (path: string) => (path.includes('missing') ? undefined : `/assets/${path}`)

function loadReal(id: string): IATTest {
  const raw = JSON.parse(readFileSync(join(testsDir, id, 'test.json'), 'utf8'))
  const r = parseTest(id, raw, fakeImages)
  if (!r.ok) throw new Error(r.errors.join('\n'))
  return r.test
}

const race = loadReal('race')

describe('test definitions', () => {
  const ids = readdirSync(testsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)

  it.each(ids)('tests/%s/test.json is valid', (id) => {
    const raw = JSON.parse(readFileSync(join(testsDir, id, 'test.json'), 'utf8'))
    const r = parseTest(id, raw, fakeImages)
    expect(r.ok ? [] : r.errors).toEqual([])
  })

  it('reports every problem at once', () => {
    const r = parseTest('bad', { targets: [{ label: 'A', items: ['x'] }], attributes: [], bias: { favoredTarget: 'Z' } }, fakeImages)
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.errors.some((e) => e.includes('"title"'))).toBe(true)
      expect(r.errors.some((e) => e.includes('"targets"'))).toBe(true)
      expect(r.errors.some((e) => e.includes('"attributes"'))).toBe(true)
    }
  })

  it('supports text, emoji and image items and flags missing images', () => {
    const base = JSON.parse(readFileSync(join(testsDir, 'race', 'test.json'), 'utf8'))
    base.targets[0].items = ['Word', { emoji: '👴', alt: 'old man' }, { image: 'images/face.png', alt: 'face' }]
    const ok = parseTest('race', base, fakeImages)
    expect(ok.ok && ok.test.targets[0].items.map((s) => s.kind)).toEqual(['text', 'emoji', 'image'])
    base.targets[0].items.push({ image: 'images/missing.png' })
    const bad = parseTest('race', base, fakeImages)
    expect(bad.ok).toBe(false)
  })
})

describe('block design', () => {
  it('without counterbalancing follows the order written in test.json (race: Black first)', () => {
    const fixed = { ...race, counterbalance: false }
    const order = pickOrder(fixed, Math.random)
    const blocks = buildBlocks(fixed, order, seededRng(1))
    const sides = blocks.map((b) => [b.left, b.right].map((s) => [s.target, s.attribute].filter(Boolean).join('+')))
    expect(sides).toEqual([
      ['Black people', 'White people'],
      ['Good', 'Bad'],
      ['Black people+Good', 'White people+Bad'],
      ['White people', 'Black people'],
      ['White people+Good', 'Black people+Bad'],
    ])
    expect(blocks.map((b) => b.condition)).toEqual(['single', 'single', 'incongruent', 'single', 'congruent'])
  })

  it('congruent-first puts the favoured pairing in block 3', () => {
    const blocks = buildBlocks(race, 'congruent-first', seededRng(2))
    expect(blocks[2].left).toEqual({ target: 'White people', attribute: 'Good' })
    expect(blocks[2].condition).toBe('congruent')
    expect(blocks[4].condition).toBe('incongruent')
  })

  it('meets the assignment minimum: ≥15 trials incl. 5 practice in each critical condition', () => {
    const blocks = buildBlocks(race, 'incongruent-first', seededRng(3))
    for (const condition of ['congruent', 'incongruent'] as Condition[]) {
      const b = blocks.find((x) => x.condition === condition) as BlockPlan
      expect(b.trials.length).toBeGreaterThanOrEqual(15)
      expect(b.trials.filter((t) => t.practice)).toHaveLength(5)
    }
  })

  it('every trial has the right answer for its category', () => {
    const blocks = buildBlocks(race, 'congruent-first', seededRng(4))
    for (const b of blocks)
      for (const t of b.trials) {
        const label = t.correct === 'left' ? b.left : b.right
        expect([label.target, label.attribute]).toContain(t.category)
      }
  })

  it('combined blocks alternate target and attribute trials and balance sides', () => {
    const blocks = buildBlocks(race, 'congruent-first', seededRng(5))
    const combined = blocks[2].trials
    combined.forEach((t, i) => expect(t.family).toBe(i % 2 === 0 ? 'target' : 'attribute'))
    const left = combined.filter((t) => t.correct === 'left').length
    expect(Math.abs(left - combined.length / 2)).toBeLessThanOrEqual(1)
  })

  it('side sequences are balanced and avoid long runs', () => {
    for (let seed = 0; seed < 50; seed++) {
      const s = sideSequence(20, seededRng(seed), 4)
      expect(s.filter((x) => x === 'left')).toHaveLength(10)
      let run = 1
      for (let i = 1; i < s.length; i++) {
        run = s[i] === s[i - 1] ? run + 1 : 1
        expect(run).toBeLessThanOrEqual(4)
      }
    }
  })

  it('shuffle bag never repeats an item twice in a row', () => {
    const draw = shuffleBag(['a', 'b', 'c'], seededRng(9))
    let last = ''
    for (let i = 0; i < 300; i++) {
      const x = draw()
      expect(x).not.toBe(last)
      last = x
    }
  })
})

function trial(condition: Condition, block: number, rt: number, correct = true, practice = false): TrialResult {
  return {
    block,
    blockKind: condition === 'single' ? 'targets' : 'combined',
    condition,
    trial: 1,
    practice,
    family: 'target',
    category: 'x',
    stimulus: 'x',
    correctSide: 'left',
    response: correct ? 'left' : 'right',
    correct,
    rt,
    input: 'keyboard',
  }
}

describe('scoring', () => {
  it('computes D = (mean incongruent − mean congruent) / pooled SD', () => {
    const con = [600, 650, 700, 620, 680].map((rt) => trial('congruent', 5, rt))
    const inc = [800, 850, 900, 820, 880].map((rt) => trial('incongruent', 3, rt))
    const s = scoreSession([...con, ...inc])
    const all = [600, 650, 700, 620, 680, 800, 850, 900, 820, 880]
    expect(s.d).toBeCloseTo((850 - 650) / (sd(all) as number), 6)
    expect(s.d).toBeGreaterThan(0)
  })

  it('ignores practice trials, single blocks and trials over 10 s', () => {
    const base = [600, 640, 660].map((rt) => trial('congruent', 3, rt)).concat([700, 740, 760].map((rt) => trial('incongruent', 5, rt)))
    const noisy = [
      ...base,
      trial('congruent', 3, 5000, true, true),
      trial('single', 1, 9000),
      trial('incongruent', 5, 20000),
    ]
    expect(scoreSession(noisy).d).toBeCloseTo(scoreSession(base).d as number, 10)
    expect(scoreSession(noisy).excludedSlow).toBe(1)
  })

  it('replaces error latencies with the block mean of correct trials + 600 ms', () => {
    const con = [...[600, 600, 600].map((rt) => trial('congruent', 3, rt)), trial('congruent', 3, 100, false)]
    const inc = [700, 720, 740, 760].map((rt) => trial('incongruent', 5, rt))
    const s = scoreSession([...con, ...inc])
    const adjusted = [600, 600, 600, 1200, 700, 720, 740, 760]
    expect(s.d).toBeCloseTo(((mean([700, 720, 740, 760]) as number) - 750) / (sd(adjusted) as number), 6)
    expect(s.congruent.errors).toBe(1)
    expect(s.congruent.meanRt).toBe(600)
  })

  it('flags too many fast responses and returns null when D cannot be computed', () => {
    const fast = [...[100, 120, 130].map((rt) => trial('congruent', 3, rt)), ...[110, 150, 140].map((rt) => trial('incongruent', 5, rt))]
    expect(scoreSession(fast).warnings.some((w) => w.includes('faster than 300'))).toBe(true)
    expect(scoreSession([trial('congruent', 3, 500)]).d).toBeNull()
  })

  it('classifies strength with the Project Implicit cut-offs', () => {
    expect(strengthOf(0.1)).toBe('none')
    expect(strengthOf(-0.2)).toBe('slight')
    expect(strengthOf(0.4)).toBe('moderate')
    expect(strengthOf(-0.9)).toBe('strong')
  })

  it('normal CDF is accurate', () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 6)
    expect(normalCdf(1)).toBeCloseTo(0.8413, 3)
    expect(normalCdf(-1.96)).toBeCloseTo(0.025, 3)
  })
})

describe('export', () => {
  it('writes one CSV row per trial with a header', () => {
    const csv = toCsv({
      testId: 'race',
      testTitle: 'Race IAT',
      order: 'congruent-first',
      startedAt: '',
      finishedAt: '',
      userAgent: '',
      trials: [trial('congruent', 3, 612.34), { ...trial('incongruent', 5, 700), stimulus: 'a, "b"' }],
    })
    const lines = csv.split('\n')
    expect(lines).toHaveLength(3)
    expect(lines[0]).toContain('rt')
    expect(lines[1]).toContain('612.3')
    expect(lines[2]).toContain('"a, ""b"""')
  })
})
