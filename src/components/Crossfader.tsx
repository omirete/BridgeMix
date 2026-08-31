import './Crossfader.css'

interface CrossfaderProps {
  value: number
  masterVolume: number
  gainA: number
  gainB: number
  bpmA: number | null
  bpmB: number | null
  canSync: boolean
  onCrossfaderChange: (value: number) => void
  onMasterVolumeChange: (value: number) => void
  onSyncBtoA: () => void
}

export function Crossfader({
  value,
  masterVolume,
  gainA,
  gainB,
  bpmA,
  bpmB,
  canSync,
  onCrossfaderChange,
  onMasterVolumeChange,
  onSyncBtoA,
}: CrossfaderProps): JSX.Element {
  const bpmDiff = bpmA !== null && bpmB !== null ? Math.abs(bpmA - bpmB).toFixed(1) : null

  return (
    <section className="crossfader-panel" aria-label="Mixer controls">
      <div className="section-title-row">
        <h3>Mixer</h3>
        <span className="section-hint">Equal-power blend</span>
      </div>

      <div className="crossfader-meter-row">
        <div className="channel-meter">
          <span>Deck A</span>
          <strong>{Math.round(gainA * 100)}%</strong>
        </div>
        <div className="channel-meter">
          <span>Deck B</span>
          <strong>{Math.round(gainB * 100)}%</strong>
        </div>
      </div>

      <label className="crossfader-control">
        <span>Crossfader</span>
        <input
          aria-label="Crossfader"
          type="range"
          min={-1}
          max={1}
          step={0.01}
          value={value}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
            onCrossfaderChange(Number(event.target.value))
          }}
        />
      </label>

      <label className="crossfader-control">
        <span>Master Volume</span>
        <input
          aria-label="Master volume"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={masterVolume}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
            onMasterVolumeChange(Number(event.target.value))
          }}
        />
        <strong>{Math.round(masterVolume * 100)}%</strong>
      </label>

      <div className="beat-sync-block">
        <div className="beat-sync-bpm-row">
          <span className="beat-sync-bpm deck-a-bpm">
            A: {bpmA !== null ? `${bpmA} BPM` : '—'}
          </span>
          {bpmDiff !== null && (
            <span className="beat-sync-diff">
              Δ {bpmDiff} BPM
            </span>
          )}
          <span className="beat-sync-bpm deck-b-bpm">
            B: {bpmB !== null ? `${bpmB} BPM` : '—'}
          </span>
        </div>
        <button
          type="button"
          className="beat-sync-button"
          disabled={!canSync}
          onClick={onSyncBtoA}
          aria-label="Sync Deck B tempo to Deck A"
          title="Adjusts Deck B's playback rate so its BPM matches Deck A"
        >
          Sync B → A
        </button>
        <p className="beat-sync-hint">
          Matches Deck B speed to Deck A. Use ◄ ► nudge buttons on Deck B to align the beat.
        </p>
      </div>
    </section>
  )
}
