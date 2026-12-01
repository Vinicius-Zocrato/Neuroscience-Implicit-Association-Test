// Public API of the IAT module. A larger React site only needs:
//   import { IATApp } from './iat'
//   <IATApp />
export { IATApp, type IATAppProps } from './components/IATApp'
export { loadTests } from './loadTests'
export { parseTest } from './validate'
export { scoreSession, type Score } from './scoring'
export { buildBlocks } from './design'
export type * from './types'
