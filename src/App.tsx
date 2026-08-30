import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'
import { BeginnerGuide } from './components/BeginnerGuide'
import { Crossfader } from './components/Crossfader'
import { Deck } from './components/Deck'
import { TransitionGuide } from './components/TransitionGuide'
import { useAppContext } from './context/AppContext'
import { useAudioEngine } from './hooks/useAudioEngine'

interface AudioNodeBundle {
  context: AudioContext
  master: GainNode
  deckA: GainNode
  deckB: GainNode
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max)

const createAudioBundle = (): AudioNodeBundle | null => {
  if (typeof window === 'undefined') {
    return null
  }

  const prefixedWindow = window as Window &
    typeof globalThis & {
      webkitAudioContext?: new () => AudioContext
    }
  const AudioContextCtor = window.AudioContext ?? prefixedWindow.webkitAudioContext

  if (AudioContextCtor === undefined) {
    return null
  }

  const context = new AudioContextCtor()
  const master = context.createGain()
  const deckA = context.createGain()
  const deckB = context.createGain()
  master.gain.value = 0.85
  deckA.connect(master)
  deckB.connect(master)
  master.connect(context.destination)

  return { context, master, deckA, deckB }
}

function App(): JSX.Element {
  const {
    crossfader,
    masterVolume,
    guideOpen,
    loadedTracks,
    transitionSteps,
    setCrossfader,
    setMasterVolume,
    setGuideOpen,
    toggleGuide,
    registerTrack,
    setTransitionSteps,
  } = useAppContext()

  const [audioBundle] = useState<AudioNodeBundle | null>(() => createAudioBundle())
  const deckAEngine = useAudioEngine({
    deckId: 'A',
    audioContext: audioBundle?.context ?? null,
    outputNode: audioBundle?.deckA ?? null,
    onTrackRegistration: registerTrack,
  })
  const deckBEngine = useAudioEngine({
    deckId: 'B',
    audioContext: audioBundle?.context ?? null,
    outputNode: audioBundle?.deckB ?? null,
    onTrackRegistration: registerTrack,
  })

  useEffect(() => {
    return () => {
      if (audioBundle !== null) {
        void audioBundle.context.close()
      }
    }
  }, [audioBundle])

  const mixerGains = useMemo(() => {
    const position = (crossfader + 1) / 2
    return {
      gainA: Math.cos(position * Math.PI * 0.5),
      gainB: Math.sin(position * Math.PI * 0.5),
    }
  }, [crossfader])

  useEffect(() => {
    if (audioBundle === null) {
      return
    }

    const now = audioBundle.context.currentTime
    audioBundle.deckA.gain.setTargetAtTime(mixerGains.gainA, now, 0.02)
    audioBundle.deckB.gain.setTargetAtTime(mixerGains.gainB, now, 0.02)
    audioBundle.master.gain.setTargetAtTime(masterVolume, now, 0.02)
  }, [audioBundle, masterVolume, mixerGains])

  const prepareTransition = useCallback(async (): Promise<void> => {
    await deckBEngine.syncToTargetBpm(deckAEngine.effectiveBpm)
    const cuePoint = deckBEngine.cuePoints[0] ?? 0
    await deckBEngine.seek(cuePoint)
    setTransitionSteps([
      '1. Press play on Deck B at the start of a new 8- or 16-beat phrase.',
      '2. Keep Deck B low EQ trimmed while you preview the blend.',
      '3. Move the crossfader slowly toward center as the grooves line up.',
      '4. Swap the bass between decks during the handoff, then finish the fade.',
    ])
  }, [deckAEngine.effectiveBpm, deckBEngine, setTransitionSteps])

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      const target = event.target
      const isFormField =
        target instanceof HTMLElement &&
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)

      if (isFormField) {
        return
      }

      if (event.key === 'a' || event.key === 'A') {
        event.preventDefault()
        void deckAEngine.togglePlayback()
      }

      if (event.key === 'l' || event.key === 'L') {
        event.preventDefault()
        void deckBEngine.togglePlayback()
      }

      if (event.key === 's' || event.key === 'S') {
        event.preventDefault()
        void prepareTransition()
      }

      if (event.key === '?') {
        event.preventDefault()
        toggleGuide()
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setCrossfader(clamp(crossfader - 0.1, -1, 1))
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault()
        setCrossfader(clamp(crossfader + 0.1, -1, 1))
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [crossfader, deckAEngine, deckBEngine, prepareTransition, setCrossfader, toggleGuide])

  const subtitle =
    'Practice beatmatching, EQ swaps, and beginner-safe transitions entirely in the browser.'

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">BridgeMix MVP</p>
          <h1>Two decks, one smooth path between tracks.</h1>
          <p className="app-subtitle">{subtitle}</p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="help-button"
            onClick={toggleGuide}
            aria-label="Open beginner guide"
          >
            ?
          </button>
          <div className="shortcut-card" aria-label="Keyboard shortcuts">
            <strong>Shortcuts</strong>
            <span>A / L Play deck A / B</span>
            <span>S Prepare transition</span>
            <span>← / → Move crossfader</span>
            <span>? Open beginner guide</span>
          </div>
        </div>
      </header>

      {audioBundle === null ? (
        <div className="browser-warning">
          Web Audio API is unavailable here. Try the latest Chrome, Edge, Safari, or Firefox.
        </div>
      ) : null}

      <main className="app-grid">
        <Deck
          title="A"
          accentColor="#00b4d8"
          engine={deckAEngine}
          otherDeckBpm={deckBEngine.effectiveBpm}
          onSync={() => {
            void deckAEngine.syncToTargetBpm(deckBEngine.effectiveBpm)
          }}
        />

        <aside className="mixer-column">
          <Crossfader
            value={crossfader}
            masterVolume={masterVolume}
            gainA={mixerGains.gainA}
            gainB={mixerGains.gainB}
            onCrossfaderChange={setCrossfader}
            onMasterVolumeChange={setMasterVolume}
          />

          <TransitionGuide
            deckABpm={deckAEngine.effectiveBpm}
            deckBBpm={deckBEngine.effectiveBpm}
            currentTrackIds={[deckAEngine.trackId ?? '', deckBEngine.trackId ?? '']}
            loadedTracks={loadedTracks}
            transitionSteps={transitionSteps}
            onPrepareTransition={() => {
              void prepareTransition()
            }}
          />
        </aside>

        <Deck
          title="B"
          accentColor="#f77f00"
          engine={deckBEngine}
          otherDeckBpm={deckAEngine.effectiveBpm}
          onSync={() => {
            void deckBEngine.syncToTargetBpm(deckAEngine.effectiveBpm)
          }}
        />
      </main>

      <footer className="app-footer">
        <div>
          <strong>Session Library</strong>
          <span>{loadedTracks.length} tracks analyzed in this browser session</span>
        </div>
        <button type="button" className="secondary-button" onClick={() => setGuideOpen(true)}>
          Open Beginner Guide
        </button>
      </footer>

      <BeginnerGuide isOpen={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  )
}

export default App
