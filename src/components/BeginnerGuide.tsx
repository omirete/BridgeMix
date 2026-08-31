import { useEffect } from 'react'
import './BeginnerGuide.css'

interface BeginnerGuideProps {
  isOpen: boolean
  onClose: () => void
}

const SECTIONS: Array<{ title: string; body: string }> = [
  {
    title: 'Cueing',
    body: 'Set cue points on the exact moment you want to launch. Use Cue Jump to rehearse starts without moving the crossfader.',
  },
  {
    title: 'Syncing',
    body: 'Beat Sync matches the next deck to the playing deck. It is a quick starting point, but trust your ears and adjust if needed.',
  },
  {
    title: 'Loops',
    body: 'Short loops buy you time. A 4- or 8-beat loop is perfect when you need another phrase to line up the blend.',
  },
  {
    title: 'EQ',
    body: 'Reduce the low EQ on the incoming track while both kicks overlap. Bring it back when the old track is almost out.',
  },
  {
    title: 'Phrasing',
    body: 'Try launching the next track every 8 or 16 beats so both songs change sections together. The result feels much smoother.',
  },
  {
    title: 'Crossfading',
    body: 'Move the crossfader slowly when the mix is stable. Quick cuts are better when the tempos are far apart or the drums clash.',
  },
]

export function BeginnerGuide({ isOpen, onClose }: BeginnerGuideProps): JSX.Element | null {
  useEffect(() => {
    if (!isOpen) {
      return undefined
    }

    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)

    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  if (!isOpen) {
    return null
  }

  return (
    <div
      className="beginner-guide-overlay"
      role="button"
      aria-label="Close beginner guide backdrop"
      tabIndex={0}
      onClick={onClose}
      onKeyDown={(event: React.KeyboardEvent<HTMLDivElement>) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onClose()
        }
      }}
    >
      <div
        className="beginner-guide-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="beginner-guide-title"
        onClick={(event: React.MouseEvent<HTMLDivElement>) => {
          event.stopPropagation()
        }}
      >
        <div className="beginner-guide-header">
          <div>
            <p className="eyebrow">BridgeMix Tutorial</p>
            <h2 id="beginner-guide-title">DJ basics, explained simply</h2>
          </div>
          <button type="button" className="close-button" onClick={onClose} aria-label="Close guide">
            ×
          </button>
        </div>
        <div className="beginner-guide-body">
          {SECTIONS.map((section) => (
            <section key={section.title} className="guide-section">
              <h3>{section.title}</h3>
              <p>{section.body}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
