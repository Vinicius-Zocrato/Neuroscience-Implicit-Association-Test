import { useState } from 'react'

interface Marker {
  value: number
  label: string
  detail: string
}

interface Props {
  you: number
  reference?: { mean: number; sd: number }
  device?: { mean: number; n: number }
  leftLabel: string
  rightLabel: string
}

const W = 720
const PAD = 24
const DOMAIN = 1.2
const AXIS_Y = 92
const x = (v: number) => PAD + ((Math.max(-DOMAIN, Math.min(DOMAIN, v)) + DOMAIN) / (2 * DOMAIN)) * (W - 2 * PAD)

const ZONES = [
  { from: 0.65, to: DOMAIN, name: 'strong', shade: 0.16 },
  { from: 0.35, to: 0.65, name: 'moderate', shade: 0.11 },
  { from: 0.15, to: 0.35, name: 'slight', shade: 0.06 },
]

/**
 * One-axis dot plot of D scores. Markers differ by shape as well as colour and are
 * labelled directly; the same numbers appear in the text and tables below.
 */
export function ScoreScale({ you, reference, device, leftLabel, rightLabel }: Props) {
  const [hover, setHover] = useState<Marker | null>(null)
  const ticks = [-1, -0.5, 0, 0.5, 1]
  const H = 212

  const youMarker: Marker = { value: you, label: 'You', detail: `Your D score: ${you.toFixed(2)}` }
  const refMarker: Marker | null = reference
    ? {
        value: reference.mean,
        label: 'Average',
        detail: `Reference average ${reference.mean.toFixed(2)} (middle 68% between ${(reference.mean - reference.sd).toFixed(2)} and ${(reference.mean + reference.sd).toFixed(2)})`,
      }
    : null
  const devMarker: Marker | null = device
    ? { value: device.mean, label: 'This device', detail: `Average of ${device.n} earlier run${device.n > 1 ? 's' : ''} here: ${device.mean.toFixed(2)}` }
    : null

  const hitProps = (m: Marker) => ({
    onPointerEnter: () => setHover(m),
    onPointerLeave: () => setHover(null),
    onFocus: () => setHover(m),
    onBlur: () => setHover(null),
    tabIndex: 0,
    role: 'img' as const,
    'aria-label': m.detail,
    style: { cursor: 'default', outline: 'none' },
  })

  return (
    <div style={{ position: 'relative' }}>
      <svg className="iat-scale" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Your D score on a scale from −1.2 to +1.2">
        {/* strength zones, symmetric around zero */}
        {ZONES.flatMap((z) => [
          <rect key={`r${z.name}`} x={x(z.from)} y={AXIS_Y - 34} width={x(z.to) - x(z.from)} height={68} fill="currentColor" opacity={z.shade} rx={4} />,
          <rect key={`l${z.name}`} x={x(-z.to)} y={AXIS_Y - 34} width={x(-z.from) - x(-z.to)} height={68} fill="currentColor" opacity={z.shade} rx={4} />,
          <text key={`tr${z.name}`} x={(x(z.from) + x(z.to)) / 2} y={AXIS_Y - 40} textAnchor="middle" fontSize="11" fill="var(--muted)">
            {z.name}
          </text>,
          <text key={`tl${z.name}`} x={(x(-z.from) + x(-z.to)) / 2} y={AXIS_Y - 40} textAnchor="middle" fontSize="11" fill="var(--muted)">
            {z.name}
          </text>,
        ])}
        <text x={x(0)} y={AXIS_Y - 40} textAnchor="middle" fontSize="11" fill="var(--muted)">
          none
        </text>

        {/* reference ±1 SD band */}
        {reference && (
          <rect
            x={x(reference.mean - reference.sd)}
            y={AXIS_Y - 9}
            width={x(reference.mean + reference.sd) - x(reference.mean - reference.sd)}
            height={18}
            rx={9}
            fill="var(--muted)"
            opacity={0.22}
          />
        )}

        {/* axis */}
        <line x1={PAD} x2={W - PAD} y1={AXIS_Y} y2={AXIS_Y} stroke="var(--line-strong)" strokeWidth={1} />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={AXIS_Y + 34} y2={AXIS_Y + 40} stroke="var(--line-strong)" />
            <text x={x(t)} y={AXIS_Y + 54} textAnchor="middle" fontSize="12" fill="var(--muted)" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {t > 0 ? `+${t}` : t === 0 ? '0' : `−${Math.abs(t)}`}
            </text>
          </g>
        ))}
        <text x={PAD} y={AXIS_Y + 80} fontSize="12.5" fill="var(--ink-2)" fontWeight={600}>
          ← faster for {leftLabel}
        </text>
        <text x={W - PAD} y={AXIS_Y + 80} fontSize="12.5" fill="var(--ink-2)" fontWeight={600} textAnchor="end">
          faster for {rightLabel} →
        </text>

        {/* reference mean */}
        {refMarker && (
          <g {...hitProps(refMarker)}>
            <rect x={x(refMarker.value) - 12} y={AXIS_Y - 30} width={24} height={60} fill="transparent" />
            <line x1={x(refMarker.value)} x2={x(refMarker.value)} y1={AXIS_Y - 22} y2={AXIS_Y + 22} stroke="var(--ink-2)" strokeWidth={2} strokeLinecap="round" />
          </g>
        )}

        {/* device average: hollow diamond */}
        {devMarker && (
          <g {...hitProps(devMarker)}>
            <rect x={x(devMarker.value) - 14} y={AXIS_Y - 14} width={28} height={28} fill="transparent" />
            <rect
              x={x(devMarker.value) - 6}
              y={AXIS_Y - 6}
              width={12}
              height={12}
              transform={`rotate(45 ${x(devMarker.value)} ${AXIS_Y})`}
              fill="var(--surface)"
              stroke="var(--ink-2)"
              strokeWidth={2}
            />
          </g>
        )}

        {/* you: filled dot with surface ring */}
        <g {...hitProps(youMarker)}>
          <circle cx={x(you)} cy={AXIS_Y} r={18} fill="transparent" />
          <circle cx={x(you)} cy={AXIS_Y} r={10} fill="var(--ink)" stroke="var(--surface)" strokeWidth={3} />
          {Math.abs(you) > DOMAIN && (
            <text x={x(you) + (you > 0 ? -16 : 16)} y={AXIS_Y + 4} fontSize="12" textAnchor="middle" fill="var(--ink)">
              {you > 0 ? '›' : '‹'}
            </text>
          )}
        </g>
      </svg>

      {hover && (
        <div
          role="tooltip"
          style={{
            position: 'absolute',
            left: `${(x(hover.value) / W) * 100}%`,
            top: 0,
            transform: 'translate(-50%, -100%)',
            background: 'var(--ink)',
            color: 'var(--bg)',
            padding: '6px 10px',
            borderRadius: 8,
            fontSize: 13,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}
        >
          {hover.detail}
        </div>
      )}

      <div className="iat-scale-legend">
        <span>
          <svg width="16" height="16" aria-hidden>
            <circle cx="8" cy="8" r="6" fill="var(--ink)" />
          </svg>
          You · <strong>{you.toFixed(2)}</strong>
        </span>
        {reference && (
          <span>
            <svg width="26" height="16" aria-hidden>
              <rect x="1" y="4" width="24" height="8" rx="4" fill="var(--muted)" opacity="0.3" />
              <line x1="13" x2="13" y1="1" y2="15" stroke="var(--ink-2)" strokeWidth="2" strokeLinecap="round" />
            </svg>
            Published average · <strong>{reference.mean.toFixed(2)}</strong> (band = middle 68%)
          </span>
        )}
        {device && (
          <span>
            <svg width="16" height="16" aria-hidden>
              <rect x="4" y="4" width="8" height="8" transform="rotate(45 8 8)" fill="none" stroke="var(--ink-2)" strokeWidth="2" />
            </svg>
            Earlier runs on this device · <strong>{device.mean.toFixed(2)}</strong>
          </span>
        )}
      </div>
    </div>
  )
}
