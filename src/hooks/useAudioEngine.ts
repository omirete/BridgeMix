import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DeckId, SessionTrack } from '../context/AppContext'
import { useBPMDetection } from './useBPMDetection'

export type LoopLength = 0 | 4 | 8 | 16
export type EQBand = 'low' | 'mid' | 'high'

export interface LoopRegion {
  start: number
  end: number
}

export interface AudioEngineOptions {
  deckId: DeckId
  audioContext: AudioContext | null
  outputNode: GainNode | null
  onTrackRegistration?: (track: SessionTrack) => void
  /**
   * Called synchronously within a user-gesture handler before any await.
   * Must create or resume the AudioContext and return the live context +
   * the correct crossfader output GainNode for this deck.
   * The engine uses these values immediately (before React re-renders).
   */
  onEnsureContext?: () => { context: AudioContext; outputNode: GainNode } | null
}

export interface AudioEngineState {
  deckId: DeckId
  trackId: string | null
  fileName: string
  buffer: AudioBuffer | null
  waveform: number[]
  duration: number
  currentTime: number
  isLoaded: boolean
  isPlaying: boolean
  isLoading: boolean
  isAnalyzing: boolean
  error: string | null
  estimatedBpm: number | null
  bpmConfidence: number
  manualBpm: string
  resolvedBpm: number | null
  effectiveBpm: number | null
  tempoPercent: number
  playbackRate: number
  loopLength: LoopLength
  loopRegion: LoopRegion | null
  cuePoints: Array<number | null>
  eq: Record<EQBand, number>
  gain: number
}

export interface AudioEngineControls extends AudioEngineState {
  loadFile: (file: File) => Promise<void>
  togglePlayback: () => Promise<void>
  play: () => Promise<void>
  pause: () => void
  seek: (time: number) => Promise<void>
  setManualBpm: (value: string) => void
  setTempoPercent: (value: number) => Promise<void>
  setLoopLength: (value: LoopLength) => Promise<void>
  setCuePoint: (index: number) => void
  jumpToCuePoint: (index: number) => Promise<void>
  setEqBand: (band: EQBand, value: number) => void
  setGain: (value: number) => void
  syncToTargetBpm: (targetBpm: number | null) => Promise<boolean>
  /** Shift playback position by `deltaSeconds` — positive = forward, negative = backward. */
  nudge: (deltaSeconds: number) => Promise<void>
}

const AUDIO_FILE_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/ogg',
])

const DEFAULT_EQ: Record<EQBand, number> = {
  low: 0,
  mid: 0,
  high: 0,
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max)

const createTrackId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }

  return `track-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

const readFileAsArrayBuffer = async (file: File): Promise<ArrayBuffer> =>
  new Promise<ArrayBuffer>((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result)
        return
      }

      reject(new Error('Unexpected file result.'))
    }

    reader.onerror = () => {
      reject(new Error('Unable to read the selected file.'))
    }

    reader.readAsArrayBuffer(file)
  })

const createWaveform = (buffer: AudioBuffer, sampleCount = 320): number[] => {
  const channelData = buffer.getChannelData(0)
  const blockSize = Math.max(1, Math.floor(channelData.length / sampleCount))
  const waveform: number[] = []

  for (let sampleIndex = 0; sampleIndex < sampleCount; sampleIndex += 1) {
    const blockStart = sampleIndex * blockSize
    const blockEnd = Math.min(blockStart + blockSize, channelData.length)
    let peak = 0

    for (let index = blockStart; index < blockEnd; index += 1) {
      peak = Math.max(peak, Math.abs(channelData[index] ?? 0))
    }

    waveform.push(peak)
  }

  return waveform
}

const formatRateFromTempo = (tempoPercent: number): number =>
  Number((1 + tempoPercent / 100).toFixed(4))

export function useAudioEngine({
  deckId,
  audioContext,
  outputNode,
  onTrackRegistration,
  onEnsureContext,
}: AudioEngineOptions): AudioEngineControls {
  const [fileName, setFileName] = useState<string>('')
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null)
  const [waveform, setWaveform] = useState<number[]>([])
  const [duration, setDuration] = useState<number>(0)
  const [currentTime, setCurrentTime] = useState<number>(0)
  const [isPlaying, setIsPlaying] = useState<boolean>(false)
  const [isLoading, setIsLoading] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  const [manualBpm, setManualBpmState] = useState<string>('')
  const [tempoPercent, setTempoPercentState] = useState<number>(0)
  const [loopLength, setLoopLengthState] = useState<LoopLength>(0)
  const [loopRegion, setLoopRegion] = useState<LoopRegion | null>(null)
  const [cuePoints, setCuePoints] = useState<Array<number | null>>([null, null, null])
  const [eq, setEq] = useState<Record<EQBand, number>>(DEFAULT_EQ)
  const [gain, setGainState] = useState<number>(1)
  const [trackId, setTrackId] = useState<string | null>(null)

  const sourceRef = useRef<AudioBufferSourceNode | null>(null)
  const onEnsureContextRef = useRef<
    (() => { context: AudioContext; outputNode: GainNode } | null) | undefined
  >(onEnsureContext)
  // Live refs so callbacks always see the current context/output without
  // waiting for a React re-render after lazy init.
  const audioContextRef = useRef<AudioContext | null>(audioContext)
  const outputNodeRef = useRef<GainNode | null>(outputNode)

  useEffect(() => {
    onEnsureContextRef.current = onEnsureContext
  }, [onEnsureContext])

  useEffect(() => {
    audioContextRef.current = audioContext
  }, [audioContext])

  useEffect(() => {
    outputNodeRef.current = outputNode
  }, [outputNode])
  const lowFilterRef = useRef<BiquadFilterNode | null>(null)
  const midFilterRef = useRef<BiquadFilterNode | null>(null)
  const highFilterRef = useRef<BiquadFilterNode | null>(null)
  const deckGainRef = useRef<GainNode | null>(null)
  const pannerRef = useRef<StereoPannerNode | null>(null)
  const offsetRef = useRef<number>(0)
  const startedOffsetRef = useRef<number>(0)
  const startContextTimeRef = useRef<number>(0)
  const playbackRateRef = useRef<number>(1)
  const animationFrameRef = useRef<number | null>(null)
  const internalStopSourceRef = useRef<AudioBufferSourceNode | null>(null)
  const loopRegionRef = useRef<LoopRegion | null>(null)
  const isPlayingRef = useRef<boolean>(false)
  const bufferRef = useRef<AudioBuffer | null>(null)

  const { estimatedBpm, confidence: bpmConfidence, isAnalyzing, error: analysisError } =
    useBPMDetection(buffer)

  const manualBpmValue = useMemo<number | null>(() => {
    const nextValue = Number.parseFloat(manualBpm)
    return Number.isFinite(nextValue) && nextValue > 0 ? nextValue : null
  }, [manualBpm])

  const resolvedBpm = manualBpmValue ?? estimatedBpm
  const effectiveBpm = useMemo<number | null>(() => {
    if (resolvedBpm === null) {
      return null
    }

    return Number((resolvedBpm * formatRateFromTempo(tempoPercent)).toFixed(1))
  }, [resolvedBpm, tempoPercent])

  const getCurrentTime = useCallback((): number => {
    const activeBuffer = bufferRef.current

    if (activeBuffer === null) {
      return 0
    }

    // Use the ref so this always reflects the live context even before a
    // React re-render propagates the new audioContext prop.
    const ctx = audioContextRef.current
    if (!isPlayingRef.current || ctx === null) {
      return clamp(offsetRef.current, 0, activeBuffer.duration)
    }

    const elapsedSeconds =
      (ctx.currentTime - startContextTimeRef.current) * playbackRateRef.current
    let nextTime = startedOffsetRef.current + elapsedSeconds
    const activeLoopRegion = loopRegionRef.current

    if (
      activeLoopRegion !== null &&
      activeLoopRegion.end > activeLoopRegion.start &&
      nextTime >= activeLoopRegion.start
    ) {
      const loopLengthInSeconds = activeLoopRegion.end - activeLoopRegion.start
      nextTime =
        activeLoopRegion.start +
        ((nextTime - activeLoopRegion.start) % loopLengthInSeconds)
    }

    return clamp(nextTime, 0, activeBuffer.duration)
  // audioContextRef is a stable ref object; no need to list it as a dep.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    bufferRef.current = buffer
  }, [buffer])

  useEffect(() => {
    isPlayingRef.current = isPlaying
  }, [isPlaying])

  useEffect(() => {
    loopRegionRef.current = loopRegion
  }, [loopRegion])

  // Builds (or re-builds) the EQ + gain + panner signal chain.
  // Called imperatively when onEnsureContext first provides a live context
  // (before React re-renders), and also from the useEffect below whenever
  // the audioContext / outputNode props update.
  const buildFilterChain = useCallback(
    (ctx: AudioContext, out: GainNode): void => {
      // Tear down any existing chain first.
      sourceRef.current?.disconnect()
      lowFilterRef.current?.disconnect()
      midFilterRef.current?.disconnect()
      highFilterRef.current?.disconnect()
      deckGainRef.current?.disconnect()
      pannerRef.current?.disconnect()

      const lowFilter = ctx.createBiquadFilter()
      lowFilter.type = 'lowshelf'
      lowFilter.frequency.value = 320

      const midFilter = ctx.createBiquadFilter()
      midFilter.type = 'peaking'
      midFilter.frequency.value = 1100
      midFilter.Q.value = 0.9

      const highFilter = ctx.createBiquadFilter()
      highFilter.type = 'highshelf'
      highFilter.frequency.value = 3200

      const deckGainNode = ctx.createGain()
      deckGainNode.gain.value = gain

      const panner = ctx.createStereoPanner()
      panner.pan.value = deckId === 'A' ? -0.06 : 0.06

      lowFilter.connect(midFilter)
      midFilter.connect(highFilter)
      highFilter.connect(deckGainNode)
      deckGainNode.connect(panner)
      panner.connect(out)

      lowFilterRef.current = lowFilter
      midFilterRef.current = midFilter
      highFilterRef.current = highFilter
      deckGainRef.current = deckGainNode
      pannerRef.current = panner
    },
    // gain and deckId are stable during a session; intentionally not including
    // them to keep this referentially stable as a callback used in effects.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [deckId],
  )

  useEffect(() => {
    if (audioContext === null || outputNode === null) {
      return undefined
    }

    // Update live refs so all async callbacks see the latest values.
    audioContextRef.current = audioContext
    outputNodeRef.current = outputNode
    buildFilterChain(audioContext, outputNode)

    return () => {
      sourceRef.current?.disconnect()
      lowFilterRef.current?.disconnect()
      midFilterRef.current?.disconnect()
      highFilterRef.current?.disconnect()
      deckGainRef.current?.disconnect()
      pannerRef.current?.disconnect()
      lowFilterRef.current = null
      midFilterRef.current = null
      highFilterRef.current = null
      deckGainRef.current = null
      pannerRef.current = null
    }
  }, [audioContext, buildFilterChain, outputNode])

  const stopAnimationLoop = useCallback((): void => {
    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(animationFrameRef.current)
      animationFrameRef.current = null
    }
  }, [])

  const disposeCurrentSource = useCallback((): void => {
    const currentSource = sourceRef.current

    if (currentSource === null) {
      return
    }

    internalStopSourceRef.current = currentSource

    try {
      currentSource.stop()
    } catch {
      // no-op when the source has already stopped
    }

    currentSource.disconnect()
    sourceRef.current = null
  }, [])

  const startAnimationLoop = useCallback((): void => {
    stopAnimationLoop()

    const tick = (): void => {
      setCurrentTime(getCurrentTime())
      animationFrameRef.current = window.requestAnimationFrame(tick)
    }

    animationFrameRef.current = window.requestAnimationFrame(tick)
  }, [getCurrentTime, stopAnimationLoop])

  const startPlayback = useCallback(
    async (requestedStartTime?: number): Promise<void> => {
      // 1. Ensure the AudioContext exists and is running — call synchronously
      //    within the user-gesture stack before any await.
      const ensured = onEnsureContextRef.current?.()
      if (ensured !== undefined && ensured !== null) {
        // Update live refs immediately so we don't wait for a React re-render.
        audioContextRef.current = ensured.context
        outputNodeRef.current = ensured.outputNode
        // Build the filter chain now if it hasn't been set up yet.
        if (lowFilterRef.current === null) {
          buildFilterChain(ensured.context, ensured.outputNode)
        }
      }

      const ctx = audioContextRef.current
      if (
        ctx === null ||
        bufferRef.current === null ||
        lowFilterRef.current === null ||
        bufferRef.current.duration === 0
      ) {
        return
      }

      // 2. Await the resume so the context is actually running before we
      //    schedule audio — avoids silent playback on a suspended context.
      if (ctx.state === 'suspended') {
        await ctx.resume()
      }

      const activeBuffer = bufferRef.current
      const nextStartTime = clamp(
        requestedStartTime ?? offsetRef.current,
        0,
        activeBuffer.duration,
      )
      const source = ctx.createBufferSource()
      source.buffer = activeBuffer
      source.playbackRate.value = playbackRateRef.current

      const activeLoopRegion = loopRegionRef.current
      if (activeLoopRegion !== null) {
        source.loop = true
        source.loopStart = activeLoopRegion.start
        source.loopEnd = activeLoopRegion.end
      }

      source.connect(lowFilterRef.current)
      source.onended = () => {
        if (internalStopSourceRef.current === source) {
          internalStopSourceRef.current = null
          return
        }

        stopAnimationLoop()
        sourceRef.current = null
        isPlayingRef.current = false
        offsetRef.current = activeBuffer.duration
        setCurrentTime(activeBuffer.duration)
        setIsPlaying(false)
      }

      source.start(0, nextStartTime)
      sourceRef.current = source
      startedOffsetRef.current = nextStartTime
      offsetRef.current = nextStartTime
      startContextTimeRef.current = ctx.currentTime
      isPlayingRef.current = true
      setIsPlaying(true)
      startAnimationLoop()
    },
    [buildFilterChain, startAnimationLoop, stopAnimationLoop],
  )

  const restartPlayback = useCallback(
    async (requestedTime: number): Promise<void> => {
      const wasPlaying = isPlayingRef.current
      disposeCurrentSource()
      stopAnimationLoop()
      offsetRef.current = requestedTime
      setCurrentTime(requestedTime)
      setIsPlaying(false)
      isPlayingRef.current = false

      if (wasPlaying) {
        await startPlayback(requestedTime)
      }
    },
    [disposeCurrentSource, startPlayback, stopAnimationLoop],
  )

  const pause = useCallback((): void => {
    if (!isPlayingRef.current) {
      return
    }

    const nextTime = getCurrentTime()
    offsetRef.current = nextTime
    setCurrentTime(nextTime)
    disposeCurrentSource()
    stopAnimationLoop()
    setIsPlaying(false)
    isPlayingRef.current = false
  }, [disposeCurrentSource, getCurrentTime, stopAnimationLoop])

  const play = useCallback(async (): Promise<void> => {
    if (isPlayingRef.current) {
      return
    }

    // startPlayback calls onEnsureContext synchronously at its top, so this
    // call chain satisfies browser autoplay policy as long as play() itself
    // is called from a user-gesture handler.
    await startPlayback(offsetRef.current)
  }, [startPlayback])

  const togglePlayback = useCallback(async (): Promise<void> => {
    if (isPlayingRef.current) {
      pause()
      return
    }

    await play()
  }, [pause, play])

  const seek = useCallback(
    async (time: number): Promise<void> => {
      const activeBuffer = bufferRef.current

      if (activeBuffer === null) {
        return
      }

      const nextTime = clamp(time, 0, activeBuffer.duration)

      if (isPlayingRef.current) {
        await restartPlayback(nextTime)
        return
      }

      offsetRef.current = nextTime
      setCurrentTime(nextTime)
    },
    [restartPlayback],
  )

  const setManualBpm = useCallback((value: string): void => {
    setManualBpmState(value)
  }, [])

  const setTempoPercent = useCallback(
    async (value: number): Promise<void> => {
      const nextTempo = clamp(value, -10, 10)
      setTempoPercentState(nextTempo)
      playbackRateRef.current = formatRateFromTempo(nextTempo)

      if (bufferRef.current !== null) {
        const playbackPosition = getCurrentTime()

        if (isPlayingRef.current) {
          await restartPlayback(playbackPosition)
        } else {
          offsetRef.current = playbackPosition
          setCurrentTime(playbackPosition)
        }
      }
    },
    [getCurrentTime, restartPlayback],
  )

  const setLoopLength = useCallback(
    async (value: LoopLength): Promise<void> => {
      setLoopLengthState(value)

      if (value === 0) {
        setLoopRegion(null)

        if (isPlayingRef.current && bufferRef.current !== null) {
          await restartPlayback(getCurrentTime())
        }

        return
      }

      const bpmForLoop = resolvedBpm ?? 120
      const activeBuffer = bufferRef.current

      if (activeBuffer === null || bpmForLoop <= 0) {
        return
      }

      const secondsPerBeat = 60 / bpmForLoop
      const loopLengthInSeconds = secondsPerBeat * value
      const currentPosition = getCurrentTime()
      const loopStart = clamp(currentPosition, 0, Math.max(0, activeBuffer.duration - 0.01))
      const loopEnd = clamp(loopStart + loopLengthInSeconds, 0, activeBuffer.duration)
      const nextLoopRegion =
        loopEnd > loopStart ? { start: loopStart, end: loopEnd } : null

      setLoopRegion(nextLoopRegion)

      if (isPlayingRef.current) {
        await restartPlayback(loopStart)
      }
    },
    [getCurrentTime, resolvedBpm, restartPlayback],
  )

  const setCuePoint = useCallback(
    (index: number): void => {
      setCuePoints((currentCuePoints: Array<number | null>) => {
        const nextCuePoints = [...currentCuePoints]
        nextCuePoints[index] = getCurrentTime()
        return nextCuePoints
      })
    },
    [getCurrentTime],
  )

  const jumpToCuePoint = useCallback(
    async (index: number): Promise<void> => {
      const cuePoint = cuePoints[index]

      if (cuePoint === null) {
        await seek(0)
        return
      }

      await seek(cuePoint)
    },
    [cuePoints, seek],
  )

  const setEqBand = useCallback((band: EQBand, value: number): void => {
    const nextValue = clamp(value, -12, 12)
    setEq((currentEq: Record<EQBand, number>) => ({
      ...currentEq,
      [band]: nextValue,
    }))

    if (band === 'low' && lowFilterRef.current !== null) {
      lowFilterRef.current.gain.value = nextValue
    }

    if (band === 'mid' && midFilterRef.current !== null) {
      midFilterRef.current.gain.value = nextValue
    }

    if (band === 'high' && highFilterRef.current !== null) {
      highFilterRef.current.gain.value = nextValue
    }
  }, [])

  const setGain = useCallback((value: number): void => {
    const nextGain = clamp(value, 0, 1.5)
    setGainState(nextGain)

    if (deckGainRef.current !== null && audioContextRef.current !== null) {
      deckGainRef.current.gain.setTargetAtTime(nextGain, audioContextRef.current.currentTime, 0.02)
    }
  }, [])

  const syncToTargetBpm = useCallback(
    async (targetBpm: number | null): Promise<boolean> => {
      if (targetBpm === null || resolvedBpm === null || resolvedBpm <= 0) {
        return false
      }

      const desiredRate = clamp(targetBpm / resolvedBpm, 0.9, 1.1)
      const nextTempoPercent = Number(((desiredRate - 1) * 100).toFixed(1))
      await setTempoPercent(nextTempoPercent)
      return true
    },
    [resolvedBpm, setTempoPercent],
  )

  const nudge = useCallback(
    async (deltaSeconds: number): Promise<void> => {
      const activeBuffer = bufferRef.current
      if (activeBuffer === null) return
      const nextTime = clamp(getCurrentTime() + deltaSeconds, 0, activeBuffer.duration)
      await seek(nextTime)
    },
    [getCurrentTime, seek],
  )

  const loadFile = useCallback(
    async (file: File): Promise<void> => {
      // 1. Ensure AudioContext exists & is running — called synchronously
      //    within the user gesture before any async work.
      const ensured = onEnsureContextRef.current?.()
      if (ensured !== undefined && ensured !== null) {
        audioContextRef.current = ensured.context
        outputNodeRef.current = ensured.outputNode
        if (lowFilterRef.current === null) {
          buildFilterChain(ensured.context, ensured.outputNode)
        }
      }

      if (!AUDIO_FILE_TYPES.has(file.type) && file.type !== '') {
        setError('Unsupported audio format. Load MP3, WAV, M4A, or OGG files.')
        return
      }

      const ctx = audioContextRef.current
      if (ctx === null) {
        setError('Web Audio is unavailable in this browser.')
        return
      }

      setIsLoading(true)
      setError(null)
      pause()
      setCuePoints([null, null, null])
      setLoopLengthState(0)
      setLoopRegion(null)
      setManualBpmState('')
      setTempoPercentState(0)
      playbackRateRef.current = 1
      offsetRef.current = 0
      startedOffsetRef.current = 0
      setCurrentTime(0)
      const nextTrackId = createTrackId()
      setTrackId(nextTrackId)

      try {
        const fileBuffer = await readFileAsArrayBuffer(file)
        const decodedBuffer = await ctx.decodeAudioData(fileBuffer.slice(0))
        setFileName(file.name)
        setBuffer(decodedBuffer)
        setWaveform(createWaveform(decodedBuffer))
        setDuration(decodedBuffer.duration)
        bufferRef.current = decodedBuffer
      } catch (loadError) {
        const message =
          loadError instanceof Error ? loadError.message : 'Unable to decode audio file.'
        setError(message)
        setBuffer(null)
        setWaveform([])
        setDuration(0)
        setTrackId(null)
      } finally {
        setIsLoading(false)
      }
    },
    [buildFilterChain, pause],
  )

  // No separate outputNode-reconnect effect needed; buildFilterChain handles it.

  useEffect(() => {
    if (trackId === null || fileName === '' || onTrackRegistration === undefined) {
      return
    }

    onTrackRegistration({
      trackId,
      deckId,
      fileName,
      bpm: effectiveBpm,
      duration,
      loadedAt: Date.now(),
    })
  }, [deckId, duration, effectiveBpm, fileName, onTrackRegistration, trackId])

  useEffect(() => {
    const currentLoopRegion = loopRegionRef.current

    if (
      loopLength === 0 ||
      currentLoopRegion === null ||
      resolvedBpm === null ||
      bufferRef.current === null
    ) {
      return
    }

    const secondsPerBeat = 60 / resolvedBpm
    const nextEnd = clamp(
      currentLoopRegion.start + secondsPerBeat * loopLength,
      0,
      bufferRef.current.duration,
    )

    if (nextEnd > currentLoopRegion.start && Math.abs(nextEnd - currentLoopRegion.end) > 0.01) {
      setLoopRegion({
        start: currentLoopRegion.start,
        end: nextEnd,
      })
    }
  }, [loopLength, resolvedBpm])

  useEffect(() => {
    return () => {
      pause()
      stopAnimationLoop()
    }
  }, [pause, stopAnimationLoop])

  return {
    deckId,
    trackId,
    fileName,
    buffer,
    waveform,
    duration,
    currentTime,
    isLoaded: buffer !== null,
    isPlaying,
    isLoading,
    isAnalyzing,
    error: error ?? analysisError,
    estimatedBpm,
    bpmConfidence,
    manualBpm,
    resolvedBpm,
    effectiveBpm,
    tempoPercent,
    playbackRate: playbackRateRef.current,
    loopLength,
    loopRegion,
    cuePoints,
    eq,
    gain,
    loadFile,
    togglePlayback,
    play,
    pause,
    seek,
    setManualBpm,
    setTempoPercent,
    setLoopLength,
    setCuePoint,
    jumpToCuePoint,
    setEqBand,
    setGain,
    syncToTargetBpm,
    nudge,
  }
}
