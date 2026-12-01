import type { SideLabel } from '../types'

export function SideLabels({ label }: { label: SideLabel }) {
  return (
    <>
      {label.target && <span className="iat-side__label iat-target">{label.target}</span>}
      {label.target && label.attribute && <span className="iat-side__or">or</span>}
      {label.attribute && <span className="iat-side__label iat-attribute">{label.attribute}</span>}
    </>
  )
}

