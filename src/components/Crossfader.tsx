import './Crossfader.css'

interface CrossfaderProps {
  value: number
  masterVolume: number
  gainA: number
  gainB: number
  onCrossfaderChange: (value: number) => void
  onMasterVolumeChange: (value: number) => void
}

export function Crossfader({
  value,
  masterVolume,
  gainA,
  gainB,
  onCrossfaderChange,
  onMasterVolumeChange,
}: CrossfaderProps): JSX.Element {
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
    </section>
  )
}
