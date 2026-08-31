import './WaveformComparison.css'
import { Waveform } from './Waveform'
import type { AudioEngineControls } from '../hooks/useAudioEngine'

interface WaveformComparisonProps {
  engineA: AudioEngineControls
  engineB: AudioEngineControls
}

/**
 * Renders both deck waveforms stacked vertically so beat peaks align
 * on a shared horizontal time scale, making phase differences visible.
 */
export function WaveformComparison({ engineA, engineB }: WaveformComparisonProps): JSX.Element {
  return (
    <section className="waveform-comparison" aria-label="Beat alignment view">
      <div className="waveform-comparison-header">
        <span className="waveform-comparison-title">Beat Alignment</span>
        <span className="waveform-comparison-hint">
          Beat peaks should line up vertically when the decks are in phase.
        </span>
      </div>

      <div className="waveform-comparison-row">
        <span className="waveform-comparison-label deck-a-label">A</span>
        <div className="waveform-comparison-track">
          <Waveform
            data={engineA.waveform}
            duration={engineA.duration}
            currentTime={engineA.currentTime}
            cuePoints={engineA.cuePoints}
            loopRegion={engineA.loopRegion}
            accentColor="#00b4d8"
            disabled={!engineA.isLoaded}
            onSeek={(time: number) => { void engineA.seek(time) }}
          />
        </div>
      </div>

      <div className="waveform-comparison-divider" />

      <div className="waveform-comparison-row">
        <span className="waveform-comparison-label deck-b-label">B</span>
        <div className="waveform-comparison-track">
          <Waveform
            data={engineB.waveform}
            duration={engineB.duration}
            currentTime={engineB.currentTime}
            cuePoints={engineB.cuePoints}
            loopRegion={engineB.loopRegion}
            accentColor="#f77f00"
            disabled={!engineB.isLoaded}
            onSeek={(time: number) => { void engineB.seek(time) }}
          />
        </div>
      </div>
    </section>
  )
}
