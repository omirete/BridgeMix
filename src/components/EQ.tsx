import type { EQBand } from '../hooks/useAudioEngine'
import './EQ.css'

interface EQProps {
  values: Record<EQBand, number>
  accentColor: string
  onChange: (band: EQBand, value: number) => void
}

const BANDS: Array<{ band: EQBand; label: string }> = [
  { band: 'low', label: 'Low' },
  { band: 'mid', label: 'Mid' },
  { band: 'high', label: 'High' },
]

export function EQ({ values, accentColor, onChange }: EQProps): JSX.Element {
  return (
    <section className="eq-panel" aria-label="Three-band EQ">
      <div className="section-title-row">
        <h3>EQ</h3>
        <span className="section-hint">-12 dB to +12 dB</span>
      </div>
      <div className="eq-grid">
        {BANDS.map(({ band, label }) => (
          <label key={band} className="eq-band">
            <span>{label}</span>
            <input
              aria-label={`${label} EQ`}
              type="range"
              min={-12}
              max={12}
              step={1}
              value={values[band]}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
                onChange(band, Number(event.target.value))
              }}
              style={{ accentColor }}
            />
            <strong>{values[band]} dB</strong>
          </label>
        ))}
      </div>
    </section>
  )
}
