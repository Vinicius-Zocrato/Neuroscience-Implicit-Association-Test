import type { Stimulus } from '../types'

export function stimulusText(s: Stimulus): string {
  if (s.kind === 'text') return s.value
  if (s.kind === 'emoji') return `${s.value} (${s.alt})`
  return s.alt
}

/** Renders a stimulus at any size; size comes from the parent's CSS. */
export function StimulusView({ stimulus }: { stimulus: Stimulus }) {
  switch (stimulus.kind) {
    case 'text':
      return <span>{stimulus.value}</span>
    case 'emoji':
      return (
        <span className="iat-emoji" role="img" aria-label={stimulus.alt}>
          {stimulus.value}
        </span>
      )
    case 'image':
      return <img src={stimulus.src} alt={stimulus.alt} draggable={false} />
  }
}
