import { useMemo } from 'react'
import type { SessionTrack } from '../context/AppContext'
import { recommendBridgeTrack } from '../utils/bridgeRecommendation'
import { getTransitionAssessment } from '../utils/transitionScore'
import './TransitionGuide.css'

interface TransitionGuideProps {
  deckABpm: number | null
  deckBBpm: number | null
  currentTrackIds: string[]
  loadedTracks: SessionTrack[]
  transitionSteps: string[]
  onPrepareTransition: () => void
}

export function TransitionGuide({
  deckABpm,
  deckBBpm,
  currentTrackIds,
  loadedTracks,
  transitionSteps,
  onPrepareTransition,
}: TransitionGuideProps): JSX.Element {
  const assessment = useMemo(
    () => getTransitionAssessment(deckABpm, deckBBpm),
    [deckABpm, deckBBpm],
  )

  const bridgeRecommendation = useMemo(() => {
    if (assessment === null || assessment.score >= 50) {
      return null
    }

    return recommendBridgeTrack(
      deckABpm,
      deckBBpm,
      loadedTracks,
      currentTrackIds.filter((trackId: string) => trackId !== ''),
    )
  }, [assessment, currentTrackIds, deckABpm, deckBBpm, loadedTracks])

  if (assessment === null) {
    return (
      <section className="transition-guide-panel" aria-label="Transition guide">
        <div className="section-title-row">
          <h3>Transition Guide</h3>
          <span className="section-hint">Load both decks to compare</span>
        </div>
        <p className="empty-note">
          Once both tracks are loaded, BridgeMix will score the blend and suggest the easiest next move.
        </p>
      </section>
    )
  }

  return (
    <section className="transition-guide-panel" aria-label="Transition guide">
      <div className="section-title-row">
        <h3>Transition Guide</h3>
        <span className={`score-pill score-${assessment.rating.toLowerCase()}`}>
          {assessment.rating}
        </span>
      </div>

      <div className="transition-score-row">
        <div>
          <span className="metric-label">Compatibility</span>
          <strong>{assessment.score}/100</strong>
        </div>
        <div>
          <span className="metric-label">Tempo gap</span>
          <strong>{assessment.bpmDifference} BPM</strong>
        </div>
      </div>

      <p className="transition-summary">{assessment.summary}</p>
      <p className="transition-key-note">{assessment.keyNote}</p>

      <ol className="transition-steps-list">
        {assessment.instructions.map((instruction: string) => (
          <li key={instruction}>{instruction}</li>
        ))}
      </ol>

      <button
        type="button"
        className="prepare-button"
        onClick={onPrepareTransition}
      >
        Prepare Transition
      </button>

      {transitionSteps.length > 0 ? (
        <div className="prepared-steps">
          <h4>Prepared Steps</h4>
          <ol>
            {transitionSteps.map((step: string) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      ) : null}

      {bridgeRecommendation !== null ? (
        <div className="bridge-card">
          <h4>Bridge Recommendation</h4>
          {bridgeRecommendation.type === 'track' ? (
            <p>
              Try <strong>{bridgeRecommendation.track.fileName}</strong> at about{' '}
              <strong>{bridgeRecommendation.targetBpm} BPM</strong>. It sits only{' '}
              <strong>{bridgeRecommendation.difference} BPM</strong> from the ideal midpoint.
            </p>
          ) : (
            <p>
              No bridge track is loaded yet. Aim for something between{' '}
              <strong>{bridgeRecommendation.minBpm}</strong> and{' '}
              <strong>{bridgeRecommendation.maxBpm} BPM</strong>.
            </p>
          )}
        </div>
      ) : null}
    </section>
  )
}
