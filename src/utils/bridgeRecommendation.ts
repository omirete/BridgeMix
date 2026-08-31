import type { SessionTrack } from '../context/AppContext'

export interface BridgeTrackSuggestion {
  type: 'track'
  track: SessionTrack
  targetBpm: number
  difference: number
}

export interface BridgeRangeSuggestion {
  type: 'range'
  minBpm: number
  maxBpm: number
  targetBpm: number
}

export type BridgeRecommendation = BridgeTrackSuggestion | BridgeRangeSuggestion

export const recommendBridgeTrack = (
  firstBpm: number | null,
  secondBpm: number | null,
  loadedTracks: SessionTrack[],
  excludeTrackIds: string[],
): BridgeRecommendation | null => {
  if (firstBpm === null || secondBpm === null) {
    return null
  }

  const targetBpm = (firstBpm + secondBpm) / 2
  const candidateTracks = loadedTracks.filter(
    (track: SessionTrack) =>
      !excludeTrackIds.includes(track.trackId) && track.bpm !== null,
  )

  if (candidateTracks.length > 0) {
    const bestMatch = [...candidateTracks]
      .sort((firstTrack: SessionTrack, secondTrack: SessionTrack) => {
        const firstDifference = Math.abs((firstTrack.bpm ?? targetBpm) - targetBpm)
        const secondDifference = Math.abs((secondTrack.bpm ?? targetBpm) - targetBpm)
        return firstDifference - secondDifference
      })
      .at(0)

    if (bestMatch !== undefined && bestMatch.bpm !== null) {
      const difference = Math.abs(bestMatch.bpm - targetBpm)

      if (difference <= 8) {
        return {
          type: 'track',
          track: bestMatch,
          targetBpm: Number(targetBpm.toFixed(1)),
          difference: Number(difference.toFixed(1)),
        }
      }
    }
  }

  return {
    type: 'range',
    minBpm: Number((targetBpm - 5).toFixed(1)),
    maxBpm: Number((targetBpm + 5).toFixed(1)),
    targetBpm: Number(targetBpm.toFixed(1)),
  }
}
