export interface BPMDetectionResult {
  bpm: number | null
  confidence: number
}

const TARGET_SAMPLE_RATE = 11025
const ENERGY_WINDOW_SIZE = 1024
const MIN_PEAK_DISTANCE_MS = 250

const normalizeBpm = (value: number): number => {
  let bpm = value

  while (bpm < 70) {
    bpm *= 2
  }

  while (bpm > 180) {
    bpm /= 2
  }

  return bpm
}

const average = (values: number[]): number => {
  if (values.length === 0) {
    return 0
  }

  return values.reduce((sum: number, value: number) => sum + value, 0) / values.length
}

const standardDeviation = (values: number[], mean: number): number => {
  if (values.length === 0) {
    return 0
  }

  const variance =
    values.reduce((sum: number, value: number) => sum + (value - mean) ** 2, 0) /
    values.length
  return Math.sqrt(variance)
}

const downsampleToMono = (buffer: AudioBuffer, targetRate: number): Float32Array => {
  const sourceRate = buffer.sampleRate
  const ratio = Math.max(1, Math.floor(sourceRate / targetRate))
  const channelCount = buffer.numberOfChannels
  const monoLength = Math.floor(buffer.length / ratio)
  const monoData = new Float32Array(monoLength)

  for (let sampleIndex = 0; sampleIndex < monoLength; sampleIndex += 1) {
    let monoSample = 0
    const sourceIndex = sampleIndex * ratio

    for (let channelIndex = 0; channelIndex < channelCount; channelIndex += 1) {
      monoSample += buffer.getChannelData(channelIndex)[sourceIndex] ?? 0
    }

    monoData[sampleIndex] = monoSample / channelCount
  }

  return monoData
}

const emphasizeLowEnd = (samples: Float32Array): Float32Array => {
  const emphasized = new Float32Array(samples.length)
  let lowPass = 0
  const smoothing = 0.12

  for (let sampleIndex = 0; sampleIndex < samples.length; sampleIndex += 1) {
    lowPass += smoothing * (samples[sampleIndex] - lowPass)
    emphasized[sampleIndex] = lowPass
  }

  return emphasized
}

const extractEnergyWindows = (samples: Float32Array): number[] => {
  const windows: number[] = []

  for (
    let sampleIndex = 0;
    sampleIndex + ENERGY_WINDOW_SIZE <= samples.length;
    sampleIndex += ENERGY_WINDOW_SIZE
  ) {
    let totalEnergy = 0

    for (
      let windowIndex = sampleIndex;
      windowIndex < sampleIndex + ENERGY_WINDOW_SIZE;
      windowIndex += 1
    ) {
      const sample = samples[windowIndex]
      totalEnergy += sample * sample
    }

    windows.push(Math.sqrt(totalEnergy / ENERGY_WINDOW_SIZE))
  }

  return windows
}

const detectPeakIndices = (energies: number[], sampleRate: number): number[] => {
  const meanEnergy = average(energies)
  const deviation = standardDeviation(energies, meanEnergy)
  const threshold = meanEnergy + deviation * 0.75
  const minPeakDistance = Math.max(
    1,
    Math.floor((sampleRate * MIN_PEAK_DISTANCE_MS) / 1000 / ENERGY_WINDOW_SIZE),
  )
  const peaks: number[] = []
  let lastAcceptedPeak = -minPeakDistance

  for (let index = 1; index < energies.length - 1; index += 1) {
    const currentValue = energies[index]
    const isPeak =
      currentValue > threshold &&
      currentValue >= energies[index - 1] &&
      currentValue >= energies[index + 1]

    if (isPeak && index - lastAcceptedPeak >= minPeakDistance) {
      peaks.push(index)
      lastAcceptedPeak = index
    }
  }

  return peaks
}

export const detectBpm = (buffer: AudioBuffer): BPMDetectionResult => {
  if (buffer.length === 0) {
    return { bpm: null, confidence: 0 }
  }

  const monoData = downsampleToMono(buffer, TARGET_SAMPLE_RATE)
  const emphasized = emphasizeLowEnd(monoData)
  const energies = extractEnergyWindows(emphasized)
  const peaks = detectPeakIndices(energies, TARGET_SAMPLE_RATE)

  if (peaks.length < 3) {
    return { bpm: null, confidence: 0 }
  }

  const intervals = peaks
    .slice(1)
    .map((peak: number, index: number) => peak - peaks[index])
    .filter((interval: number) => interval > 0)

  if (intervals.length === 0) {
    return { bpm: null, confidence: 0 }
  }

  const meanInterval = average(intervals)
  const secondsPerWindow = ENERGY_WINDOW_SIZE / TARGET_SAMPLE_RATE
  const bpm = normalizeBpm(60 / (meanInterval * secondsPerWindow))
  const confidence = Math.min(1, intervals.length / 24)

  return {
    bpm: Number(bpm.toFixed(1)),
    confidence: Number(confidence.toFixed(2)),
  }
}
