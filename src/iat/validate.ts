import type { BlockSizes, Category, IATTest, ReferenceData, Stimulus } from './types'

export const DEFAULT_BLOCKS: BlockSizes = {
  practice: 5,
  targets: 15,
  attributes: 15,
  combined: 25,
  reversed: 20,
}

/** Turns a path written in test.json into a URL, or undefined if the file does not exist. */
export type ImageResolver = (path: string) => string | undefined

export type LoadResult = { ok: true; test: IATTest } | { ok: false; id: string; title: string; errors: string[] }

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0

/**
 * Validates one test.json and converts it to an IATTest.
 * Every problem is collected (not just the first) so the home page can list them all.
 */
export function parseTest(id: string, raw: unknown, resolveImage: ImageResolver): LoadResult {
  const errors: string[] = []
  const fail = (title = id): LoadResult => ({ ok: false, id, title, errors })
  if (!isObj(raw)) {
    errors.push('The file must contain a JSON object { ... }.')
    return fail()
  }

  const title = isStr(raw.title) ? raw.title : id
  if (!isStr(raw.title)) errors.push('"title" is required (text).')

  const stimulus = (item: unknown, where: string): Stimulus | null => {
    if (isStr(item)) return { kind: 'text', value: item }
    if (isObj(item)) {
      if (isStr(item.text)) return { kind: 'text', value: item.text }
      if (isStr(item.emoji)) return { kind: 'emoji', value: item.emoji, alt: isStr(item.alt) ? item.alt : item.emoji }
      if (isStr(item.image)) {
        const src = resolveImage(item.image)
        if (!src) {
          errors.push(`${where}: image "${item.image}" was not found. Put it in tests/${id}/images/ (or the top-level images/ folder).`)
          return null
        }
        return { kind: 'image', src, alt: isStr(item.alt) ? item.alt : item.image }
      }
    }
    errors.push(`${where}: each item must be "text", { "emoji": "…" } or { "image": "images/file.png" }.`)
    return null
  }

  const pair = (key: 'targets' | 'attributes'): [Category, Category] | null => {
    const v = raw[key]
    if (!Array.isArray(v) || v.length !== 2) {
      errors.push(`"${key}" must be a list of exactly two categories.`)
      return null
    }
    const cats = v.map((c, i): Category | null => {
      const where = `${key}[${i}]`
      if (!isObj(c) || !isStr(c.label)) {
        errors.push(`${where} needs a "label".`)
        return null
      }
      if (!Array.isArray(c.items) || c.items.length < 2) {
        errors.push(`${where} ("${c.label}") needs at least 2 items.`)
        return null
      }
      const items = c.items.map((it, j) => stimulus(it, `${where} item ${j + 1}`)).filter((s): s is Stimulus => s !== null)
      return { label: c.label.trim(), items }
    })
    return cats[0] && cats[1] ? [cats[0], cats[1]] : null
  }

  const targets = pair('targets')
  const attributes = pair('attributes')

  const bias = isObj(raw.bias) ? raw.bias : {}
  if (!isObj(raw.bias)) errors.push('"bias" is required: { "favoredTarget": "<target label>", "description": [...] }.')
  let favoredTarget: 0 | 1 = 0
  if (targets) {
    const idx = targets.findIndex((t) => t.label === bias.favoredTarget)
    if (idx === -1) {
      errors.push(
        `"bias.favoredTarget" must be the label of the target commonly associated with "${attributes?.[0].label ?? 'attributes[0]'}": either "${targets[0].label}" or "${targets[1].label}".`,
      )
    } else favoredTarget = idx as 0 | 1
  }
  const textList = (v: unknown, name: string): string[] => {
    if (v === undefined) return []
    if (isStr(v)) return [v]
    if (Array.isArray(v) && v.every(isStr)) return v
    errors.push(`"${name}" must be text or a list of text.`)
    return []
  }

  const description = textList(bias.description, 'bias.description')
  const caveats = textList(bias.caveats, 'bias.caveats')

  let reference: ReferenceData | undefined
  if (raw.reference !== undefined) {
    const r = raw.reference
    if (isObj(r) && typeof r.mean === 'number' && typeof r.sd === 'number' && r.sd > 0 && isStr(r.source)) {
      reference = {
        mean: r.mean,
        sd: r.sd,
        n: typeof r.n === 'number' ? r.n : undefined,
        source: r.source,
        note: isStr(r.note) ? r.note : undefined,
      }
    } else errors.push('"reference" needs numeric "mean", positive "sd" and a "source" text (or remove it).')
  }

  const blocks: BlockSizes = { ...DEFAULT_BLOCKS }
  if (raw.blocks !== undefined) {
    if (!isObj(raw.blocks)) errors.push('"blocks" must be an object.')
    else
      for (const key of Object.keys(DEFAULT_BLOCKS) as (keyof BlockSizes)[]) {
        const v = raw.blocks[key]
        if (v === undefined) continue
        if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 200) blocks[key] = v
        else errors.push(`"blocks.${key}" must be a whole number between 0 and 200.`)
      }
  }
  for (const key of ['targets', 'attributes', 'combined', 'reversed'] as const) {
    if (blocks[key] < blocks.practice + 2) errors.push(`"blocks.${key}" (${blocks[key]}) must be at least practice + 2 (${blocks.practice + 2}).`)
  }

  if (errors.length || !targets || !attributes) return fail(title)

  return {
    ok: true,
    test: {
      id,
      title,
      subtitle: isStr(raw.subtitle) ? raw.subtitle : `${targets[0].label} vs ${targets[1].label} · ${attributes[0].label} vs ${attributes[1].label}`,
      summary: isStr(raw.summary) ? raw.summary : '',
      order: typeof raw.order === 'number' ? raw.order : 100,
      tag: isStr(raw.tag) ? raw.tag : undefined,
      targets,
      attributes,
      bias: { favoredTarget, description, caveats },
      reference,
      blocks,
      counterbalance: raw.counterbalance !== false,
    },
  }
}
