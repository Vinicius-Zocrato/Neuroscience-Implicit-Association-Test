export type Rng = () => number

/** Small seeded PRNG (mulberry32) so trial sequences are reproducible in tests. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/**
 * Draws items in shuffled rounds so every item appears equally often,
 * and never returns the same item twice in a row (when there are 2+ items).
 */
export function shuffleBag<T>(items: readonly T[], rng: Rng): () => T {
  let bag: T[] = []
  let last: T | undefined
  return () => {
    if (bag.length === 0) {
      bag = shuffle(items, rng)
      if (bag.length > 1 && bag[bag.length - 1] === last) {
        // bag is consumed from the end; avoid an immediate repeat across rounds
        ;[bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]]
      }
    }
    last = bag.pop() as T
    return last
  }
}
