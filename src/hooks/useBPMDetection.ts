import { useEffect, useState } from 'react'
import { detectBpm } from '../utils/bpmDetection'

interface BPMDetectionState {
  estimatedBpm: number | null
  confidence: number
  isAnalyzing: boolean
  error: string | null
}

export function useBPMDetection(buffer: AudioBuffer | null): BPMDetectionState {
  const [state, setState] = useState<BPMDetectionState>({
    estimatedBpm: null,
    confidence: 0,
    isAnalyzing: false,
    error: null,
  })

  useEffect(() => {
    let isCancelled = false

    if (buffer === null) {
      setState({
        estimatedBpm: null,
        confidence: 0,
        isAnalyzing: false,
        error: null,
      })
      return undefined
    }

    setState((currentState: BPMDetectionState) => ({
      ...currentState,
      isAnalyzing: true,
      error: null,
    }))

    const timerId = window.setTimeout(() => {
      try {
        const detectionResult = detectBpm(buffer)

        if (!isCancelled) {
          setState({
            estimatedBpm: detectionResult.bpm,
            confidence: detectionResult.confidence,
            isAnalyzing: false,
            error:
              detectionResult.bpm === null
                ? 'Beat estimate unavailable for this track.'
                : null,
          })
        }
      } catch (error) {
        if (!isCancelled) {
          const message =
            error instanceof Error ? error.message : 'Unable to analyze BPM.'

          setState({
            estimatedBpm: null,
            confidence: 0,
            isAnalyzing: false,
            error: message,
          })
        }
      }
    }, 32)

    return () => {
      isCancelled = true
      window.clearTimeout(timerId)
    }
  }, [buffer])

  return state
}
