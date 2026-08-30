import { useId, useState, useRef } from 'react'
import type { AudioEngineControls, LoopLength } from '../hooks/useAudioEngine'
import { EQ } from './EQ'
import './Deck.css'

interface DeckProps {
  title: string
  accentColor: string
  engine: AudioEngineControls
  otherDeckBpm: number | null
  onSync: () => void
}

const SAMPLE_TRACKS = [
  { label: 'Groove 120 BPM', url: '/samples/groove-120bpm.wav' },
  { label: 'Chill 90 BPM',   url: '/samples/chill-90bpm.wav'  },
  { label: 'Hype 140 BPM',   url: '/samples/hype-140bpm.wav'  },
] as const

const LOOP_OPTIONS: LoopLength[] = [0, 4, 8, 16]

const formatTime = (value: number): string => {
  const safeValue = Math.max(0, value)
  const minutes = Math.floor(safeValue / 60)
  const seconds = Math.floor(safeValue % 60)
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

export function Deck({ title, accentColor, engine, otherDeckBpm, onSync }: DeckProps): JSX.Element {
  const fileInputId = useId()
  const [isDragging, setIsDragging] = useState<boolean>(false)
  const [samplesOpen, setSamplesOpen] = useState<boolean>(false)
  const samplesRef = useRef<HTMLDivElement>(null)

  const handleFile = async (file: File | undefined): Promise<void> => {
    if (file === undefined) {
      return
    }

    await engine.loadFile(file)
  }

  const loadSample = async (url: string): Promise<void> => {
    setSamplesOpen(false)
    const response = await fetch(url)
    const blob = await response.blob()
    const name = url.split('/').pop() ?? 'sample.wav'
    const file = new File([blob], name, { type: blob.type || 'audio/wav' })
    await engine.loadFile(file)
  }

  return (
    <section className="deck-card" style={{ '--deck-accent': accentColor } as React.CSSProperties}>
      <header className="deck-header">
        <div>
          <p className="eyebrow">Deck {title}</p>
          <h2>{engine.fileName || `Load a track into Deck ${title}`}</h2>
        </div>
        <div className="deck-status-cluster">
          {engine.isLoading ? <span className="status-chip">Loading…</span> : null}
          {engine.isAnalyzing ? <span className="status-chip">Analyzing BPM…</span> : null}
          {engine.isLoaded ? <span className="status-chip status-ready">Ready</span> : null}
        </div>
      </header>

      <label
        htmlFor={fileInputId}
        className={`file-dropzone ${isDragging ? 'dragging' : ''}`}
        onDragOver={(event: React.DragEvent<HTMLLabelElement>) => {
          event.preventDefault()
          setIsDragging(true)
        }}
        onDragLeave={() => {
          setIsDragging(false)
        }}
        onDrop={(event: React.DragEvent<HTMLLabelElement>) => {
          event.preventDefault()
          setIsDragging(false)
          void handleFile(event.dataTransfer.files.item(0) ?? undefined)
        }}
      >
        <input
          id={fileInputId}
          className="visually-hidden"
          type="file"
          accept=".mp3,.wav,.m4a,.ogg,audio/*"
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
            void handleFile(event.target.files?.[0])
          }}
        />
        <span className="dropzone-title">Drop MP3, WAV, M4A, or OGG</span>
        <span className="dropzone-subtitle">or click to browse from your device</span>
      </label>

      <div className="samples-picker" ref={samplesRef}>
        <button
          className="samples-toggle"
          onClick={() => { setSamplesOpen((o) => !o) }}
          aria-haspopup="listbox"
          aria-expanded={samplesOpen}
          type="button"
        >
          🎵 Load Sample Track
        </button>
        {samplesOpen && (
          <ul className="samples-menu" role="listbox" aria-label="Sample tracks">
            {SAMPLE_TRACKS.map((track) => (
              <li
                key={track.url}
                role="option"
                aria-selected={false}
                className="samples-item"
                onClick={() => { void loadSample(track.url) }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') void loadSample(track.url) }}
                tabIndex={0}
              >
                {track.label}
                <span className="samples-item-hint">CC0 — synthetic</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {engine.error !== null ? <p className="deck-error">{engine.error}</p> : null}

      <div className="deck-transport-row">
        <button
          type="button"
          className="primary-button"
          onClick={() => {
            void engine.togglePlayback()
          }}
          disabled={!engine.isLoaded}
          aria-label={engine.isPlaying ? `Pause deck ${title}` : `Play deck ${title}`}
        >
          {engine.isPlaying ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          className="nudge-button"
          onClick={() => { void engine.nudge(-0.04) }}
          disabled={!engine.isLoaded}
          aria-label={`Nudge deck ${title} backward`}
          title="Nudge back ~40 ms to shift phase"
        >
          ◄
        </button>
        <button
          type="button"
          className="nudge-button"
          onClick={() => { void engine.nudge(0.04) }}
          disabled={!engine.isLoaded}
          aria-label={`Nudge deck ${title} forward`}
          title="Nudge forward ~40 ms to shift phase"
        >
          ►
        </button>
        <button
          type="button"
          className="secondary-button"
          onClick={onSync}
          disabled={!engine.isLoaded || otherDeckBpm === null}
          aria-label={`Beat sync deck ${title}`}
        >
          Beat Sync
        </button>
        <div className="time-readout">
          <strong>{formatTime(engine.currentTime)}</strong>
          <span>-{formatTime(engine.duration - engine.currentTime)}</span>
        </div>
      </div>

      <label className="slider-group">
        <span>Seek</span>
        <input
          aria-label={`Seek deck ${title}`}
          type="range"
          min={0}
          max={engine.duration || 0}
          step={0.01}
          value={engine.currentTime}
          disabled={!engine.isLoaded}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
            void engine.seek(Number(event.target.value))
          }}
        />
      </label>

      <div className="deck-grid">
        <section className="panel-block">
          <div className="section-title-row">
            <h3>Tempo</h3>
            <span className="section-hint">Pitch follows tempo</span>
          </div>
          <label className="inline-field">
            <span>BPM</span>
            <input
              aria-label={`Manual BPM for deck ${title}`}
              type="number"
              min={40}
              max={220}
              step={0.1}
              placeholder={engine.estimatedBpm?.toString() ?? 'Estimate'}
              value={engine.manualBpm}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                engine.setManualBpm(event.target.value)
              }}
            />
          </label>
          <div className="bpm-summary">
            <div>
              <span>Detected</span>
              <strong>
                {engine.estimatedBpm !== null ? `${engine.estimatedBpm} BPM` : 'Pending'}
              </strong>
              <small>Estimated (may vary)</small>
            </div>
            <div>
              <span>Playing At</span>
              <strong>
                {engine.effectiveBpm !== null ? `${engine.effectiveBpm} BPM` : '—'}
              </strong>
              <small>Confidence {Math.round(engine.bpmConfidence * 100)}%</small>
            </div>
          </div>
          <label className="slider-group">
            <span>Tempo {engine.tempoPercent > 0 ? '+' : ''}{engine.tempoPercent}%</span>
            <input
              aria-label={`Tempo slider for deck ${title}`}
              type="range"
              min={-10}
              max={10}
              step={0.1}
              value={engine.tempoPercent}
              disabled={!engine.isLoaded}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                void engine.setTempoPercent(Number(event.target.value))
              }}
            />
          </label>
        </section>

        <section className="panel-block">
          <div className="section-title-row">
            <h3>Loops</h3>
            <span className="section-hint">Set from current playhead</span>
          </div>
          <div className="loop-selector" role="group" aria-label={`Loop length for deck ${title}`}>
            {LOOP_OPTIONS.map((option: LoopLength) => {
              const label = option === 0 ? 'Off' : `${option} Beat`
              return (
                <button
                  type="button"
                  key={option}
                  className={engine.loopLength === option ? 'loop-chip active' : 'loop-chip'}
                  onClick={() => {
                    void engine.setLoopLength(option)
                  }}
                  disabled={!engine.isLoaded}
                >
                  {label}
                </button>
              )
            })}
          </div>
          <p className="loop-note">
            {engine.loopRegion !== null
              ? `Looping ${formatTime(engine.loopRegion.start)} to ${formatTime(engine.loopRegion.end)}`
              : 'Loops will anchor from the current playhead position.'}
          </p>
        </section>

        <section className="panel-block cue-panel">
          <div className="section-title-row">
            <h3>Cue Points</h3>
            <span className="section-hint">Store up to 3 starts</span>
          </div>
          <div className="cue-grid">
            {engine.cuePoints.map((cuePoint: number | null, index: number) => (
              <div key={`cue-${index + 1}`} className="cue-row">
                <div>
                  <span className="cue-label">Cue {index + 1}</span>
                  <strong>{cuePoint !== null ? formatTime(cuePoint) : 'Empty'}</strong>
                </div>
                <div className="cue-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      void engine.jumpToCuePoint(index)
                    }}
                    disabled={!engine.isLoaded}
                    aria-label={`Jump to cue ${index + 1} on deck ${title}`}
                  >
                    Jump
                  </button>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      engine.setCuePoint(index)
                    }}
                    disabled={!engine.isLoaded}
                    aria-label={`Set cue ${index + 1} on deck ${title}`}
                  >
                    Set
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <EQ values={engine.eq} accentColor={accentColor} onChange={engine.setEqBand} />

      <section className="panel-block gain-panel">
        <div className="section-title-row">
          <h3>Deck Gain</h3>
          <span className="section-hint">Trim before the master bus</span>
        </div>
        <label className="slider-group">
          <span>Gain {Math.round(engine.gain * 100)}%</span>
          <input
            aria-label={`Deck ${title} gain`}
            type="range"
            min={0}
            max={1.5}
            step={0.01}
            value={engine.gain}
            onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
              engine.setGain(Number(event.target.value))
            }}
          />
        </label>
      </section>
    </section>
  )
}
