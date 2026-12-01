// ─────────────────────────────────────────────────────────────
// Test definition (what lives in tests/<id>/test.json)
// ─────────────────────────────────────────────────────────────

/** A stimulus as written in test.json. A plain string is shorthand for a text stimulus. */
export type RawStimulus =
  | string
  | { text: string }
  | { emoji: string; alt?: string }
  | { image: string; alt?: string }

/** A stimulus after loading: image paths are resolved to real URLs. */
export type Stimulus =
  | { kind: 'text'; value: string }
  | { kind: 'emoji'; value: string; alt: string }
  | { kind: 'image'; src: string; alt: string }

export interface Category {
  label: string
  items: Stimulus[]
}

export interface ReferenceData {
  /** Mean D score of the reference sample. */
  mean: number
  /** Standard deviation of D in the reference sample. */
  sd: number
  /** Sample size. */
  n?: number
  /** Citation shown to the participant. */
  source: string
  /** Caveat about how comparable the reference sample is. */
  note?: string
}

export interface BlockSizes {
  /** Trials at the start of every block that are marked as practice (not scored). */
  practice: number
  /** Block 1 – target categories only. */
  targets: number
  /** Block 2 – attribute categories only. */
  attributes: number
  /** Blocks 3 and 5 – combined (critical) blocks. */
  combined: number
  /** Block 4 – target categories with sides reversed. */
  reversed: number
}

export interface IATTest {
  /** Folder name, e.g. "race". */
  id: string
  title: string
  subtitle: string
  summary: string
  /** Sort position on the home page (lower first). */
  order: number
  /** Optional short accent label shown on the card, e.g. "Classic". */
  tag?: string
  targets: [Category, Category]
  attributes: [Category, Category]
  bias: {
    /** Index (0|1) of the target that is commonly associated with attributes[0]. */
    favoredTarget: 0 | 1
    /** Paragraphs shown on the intro page about associations commonly found. */
    description: string[]
    /** Extra, test-specific caveats shown on the results page. */
    caveats: string[]
  }
  reference?: ReferenceData
  blocks: BlockSizes
  counterbalance: boolean
}

// ─────────────────────────────────────────────────────────────
// Running the test
// ─────────────────────────────────────────────────────────────

export type Side = 'left' | 'right'

/** Which kind of stimulus a trial shows. */
export type StimulusFamily = 'target' | 'attribute'

/** congruent  = the commonly-held pairing (e.g. White + Good / Black + Bad)
 *  incongruent = the opposite pairing        (e.g. Black + Good / White + Bad)
 *  single      = blocks with only one family of categories */
export type Condition = 'congruent' | 'incongruent' | 'single'

export interface SideLabel {
  /** One label for single blocks, two (target, attribute) for combined blocks. */
  target?: string
  attribute?: string
}

export interface BlockPlan {
  /** 1-based position shown to the participant. */
  number: number
  kind: 'targets' | 'attributes' | 'combined' | 'reversed'
  condition: Condition
  left: SideLabel
  right: SideLabel
  trials: TrialPlan[]
}

export interface TrialPlan {
  index: number
  practice: boolean
  family: StimulusFamily
  /** Category label the stimulus belongs to. */
  category: string
  stimulus: Stimulus
  correct: Side
}

export type InputMode = 'keyboard' | 'swipe' | 'tap'

export interface TrialResult {
  block: number
  blockKind: BlockPlan['kind']
  condition: Condition
  trial: number
  practice: boolean
  family: StimulusFamily
  category: string
  stimulus: string
  correctSide: Side
  response: Side
  correct: boolean
  /** Milliseconds from stimulus onset to response. */
  rt: number
  input: InputMode
}

/** Whether block 3 (the first combined block) uses the commonly-held pairing or the opposite one. */
export type BlockOrder = 'congruent-first' | 'incongruent-first'

export interface SessionData {
  testId: string
  testTitle: string
  order: BlockOrder
  startedAt: string
  finishedAt: string
  userAgent: string
  trials: TrialResult[]
}
