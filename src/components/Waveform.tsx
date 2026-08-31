import { useEffect, useMemo, useRef } from 'react'
import type { LoopRegion } from '../hooks/useAudioEngine'
import './Waveform.css'

interface WaveformProps {
  data: number[]
  duration: number
  currentTime: number
  cuePoints: Array<number | null>
  loopRegion: LoopRegion | null
  accentColor: string
  disabled?: boolean
  onSeek: (time: number) => void
}

const formatTime = (value: number): string => {
  const minutes = Math.floor(value / 60)
  const seconds = Math.floor(value % 60)
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

export function Waveform({
  data,
  duration,
  currentTime,
  cuePoints,
  loopRegion,
  accentColor,
  disabled = false,
  onSeek,
}: WaveformProps): JSX.Element {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const cueRatios = useMemo<number[]>(() => {
    if (duration === 0) {
      return []
    }

    return cuePoints
      .filter((point: number | null): point is number => point !== null)
      .map((point: number) => point / duration)
  }, [cuePoints, duration])

  useEffect(() => {
    const canvas = canvasRef.current

    if (canvas === null) {
      return
    }

    const context = canvas.getContext('2d')

    if (context === null) {
      return
    }

    const width = canvas.clientWidth
    const height = canvas.clientHeight
    const ratio = window.devicePixelRatio || 1
    canvas.width = width * ratio
    canvas.height = height * ratio
    context.scale(ratio, ratio)
    context.clearRect(0, 0, width, height)

    context.fillStyle = '#111118'
    context.fillRect(0, 0, width, height)

    context.strokeStyle = 'rgba(255, 255, 255, 0.06)'
    context.lineWidth = 1
    for (let lineIndex = 1; lineIndex < 4; lineIndex += 1) {
      const y = (height / 4) * lineIndex
      context.beginPath()
      context.moveTo(0, y)
      context.lineTo(width, y)
      context.stroke()
    }

    if (data.length > 0) {
      const barWidth = width / data.length
      context.fillStyle = 'rgba(224, 224, 232, 0.22)'

      data.forEach((value: number, index: number) => {
        const barHeight = Math.max(2, value * (height - 12))
        const x = index * barWidth
        const y = (height - barHeight) / 2
        context.fillRect(x, y, Math.max(1, barWidth - 1), barHeight)
      })
    }

    if (loopRegion !== null && duration > 0) {
      const startX = (loopRegion.start / duration) * width
      const endX = (loopRegion.end / duration) * width
      context.fillStyle = 'rgba(255, 209, 102, 0.14)'
      context.fillRect(startX, 0, Math.max(2, endX - startX), height)
    }

    cueRatios.forEach((ratioValue: number, index: number) => {
      const x = ratioValue * width
      context.strokeStyle = 'rgba(255, 255, 255, 0.5)'
      context.lineWidth = 1.5
      context.beginPath()
      context.moveTo(x, 0)
      context.lineTo(x, height)
      context.stroke()

      context.fillStyle = '#f4f4fb'
      context.font = '12px system-ui'
      context.fillText(`C${index + 1}`, Math.min(width - 24, x + 4), 14)
    })

    if (duration > 0) {
      const playheadX = (currentTime / duration) * width
      context.strokeStyle = accentColor
      context.lineWidth = 2
      context.beginPath()
      context.moveTo(playheadX, 0)
      context.lineTo(playheadX, height)
      context.stroke()
    }
  }, [accentColor, cueRatios, currentTime, data, duration, loopRegion])

  const handlePointerSeek = (event: React.MouseEvent<HTMLButtonElement>): void => {
    if (disabled || duration === 0) {
      return
    }

    const bounds = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - bounds.left) / bounds.width
    onSeek(ratio * duration)
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>): void => {
    if (disabled || duration === 0) {
      return
    }

    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      onSeek(Math.max(0, currentTime - 5))
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault()
      onSeek(Math.min(duration, currentTime + 5))
    }

    if (event.key === 'Home') {
      event.preventDefault()
      onSeek(0)
    }

    if (event.key === 'End') {
      event.preventDefault()
      onSeek(duration)
    }
  }

  return (
    <div className="waveform-card">
      <div className="waveform-meta">
        <span>Waveform</span>
        <span>
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
      </div>
      <button
        type="button"
        className="waveform-surface"
        onClick={handlePointerSeek}
        onKeyDown={handleKeyDown}
        aria-label="Waveform seek area"
        disabled={disabled}
      >
        <canvas ref={canvasRef} className="waveform-canvas" />
      </button>
    </div>
  )
}
