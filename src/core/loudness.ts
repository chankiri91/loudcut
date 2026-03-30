import type { LoudnessProfile } from '../types'

export function computeRmsProfile(
  pcmInt16: Int16Array,
  sampleRate: number,
  windowSizeSec: number,
): LoudnessProfile {
  const hopSizeSec = windowSizeSec / 2
  const windowSamples = Math.floor(windowSizeSec * sampleRate)
  const hopSamples = Math.floor(hopSizeSec * sampleRate)
  const totalSamples = pcmInt16.length
  const numWindows = Math.max(1, Math.floor((totalSamples - windowSamples) / hopSamples) + 1)
  const rmsValues = new Float32Array(numWindows)

  for (let w = 0; w < numWindows; w++) {
    const start = w * hopSamples
    const end = Math.min(start + windowSamples, totalSamples)
    let sumSquares = 0
    for (let i = start; i < end; i++) {
      const sample = pcmInt16[i] / 32768
      sumSquares += sample * sample
    }
    rmsValues[w] = Math.sqrt(sumSquares / (end - start))
  }

  return {
    rmsValues,
    hopSize: hopSizeSec,
    duration: totalSamples / sampleRate,
    sampleRate,
  }
}
