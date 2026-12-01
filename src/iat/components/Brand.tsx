export function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <button className="iat-brand" onClick={onClick} disabled={!onClick} style={onClick ? undefined : { cursor: 'default' }}>
      <span className="iat-brand__mark" aria-hidden>
        <svg width="18" height="18" viewBox="0 0 18 18">
          <path d="M2.5 9h4.5M11 9h4.5" stroke="#f2b45a" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </span>
      Implicit Association Test
    </button>
  )
}
