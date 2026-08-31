export type TransitionRating = 'Excellent' | 'Good' | 'Fair' | 'Poor'

export interface TransitionAssessment {
  score: number
  rating: TransitionRating
  bpmDifference: number
  summary: string
  instructions: string[]
  keyNote: string
}

const getBandScore = (difference: number): { score: number; rating: TransitionRating } => {
  if (difference <= 3) {
    return {
      score: Math.round(90 + ((3 - difference) / 3) * 10),
      rating: 'Excellent',
    }
  }

  if (difference <= 8) {
    return {
      score: Math.round(70 + ((8 - difference) / 5) * 19),
      rating: 'Good',
    }
  }

  if (difference <= 15) {
    return {
      score: Math.round(50 + ((15 - difference) / 7) * 19),
      rating: 'Fair',
    }
  }

  return {
    score: Math.max(15, Math.round(49 - Math.min(difference - 15, 34))),
    rating: 'Poor',
  }
}

export const getTransitionAssessment = (
  firstBpm: number | null,
  secondBpm: number | null,
): TransitionAssessment | null => {
  if (firstBpm === null || secondBpm === null) {
    return null
  }

  const bpmDifference = Number(Math.abs(firstBpm - secondBpm).toFixed(1))
  const { score, rating } = getBandScore(bpmDifference)

  const instructionsByRating: Record<TransitionRating, string[]> = {
    Excellent: [
      'Start Deck B on phrase and bring the crossfader in gently over 8 to 16 beats.',
      'Use a small low EQ cut on the incoming deck to avoid kick drum clashes.',
      'Release the EQ cut when both grooves feel locked.',
    ],
    Good: [
      'Sync Deck B first, then preview in headphones before opening the fader.',
      'Blend with the crossfader over 16 beats and keep bass trimmed until the handoff.',
      'Use a short 8-beat loop on Deck B if you need extra time to align the phrasing.',
    ],
    Fair: [
      'Bring Deck B to a similar tempo before the transition and keep the first blend subtle.',
      'Loop the outgoing track or incoming intro to create more time for alignment.',
      'Swap low frequencies one deck at a time so the mix stays clean.',
    ],
    Poor: [
      'Use a bridge track, breakdown, or effect-style swap instead of a long blend.',
      'Reset Deck B to a fresh phrase and match tempo before you commit.',
      'Favor quick cuts, echo-outs, or intro/outro sections over overlapping full grooves.',
    ],
  }

  const summaryByRating: Record<TransitionRating, string> = {
    Excellent: 'The tempos are already close enough for a smooth, forgiving blend.',
    Good: 'A little tempo correction will make this transition feel controlled and musical.',
    Fair: 'This can work, but it benefits from looping and careful EQ management.',
    Poor: 'The tempo gap is large, so use a bridge or a short-form transition technique.',
  }

  return {
    score,
    rating,
    bpmDifference,
    summary: summaryByRating[rating],
    instructions: instructionsByRating[rating],
    keyNote: 'Key analysis bonus coming soon. For now, BridgeMix scores transitions by tempo compatibility.',
  }
}
