import type { AnalysisParams, HighlightSegment, LoudnessProfile } from '../types'

export function detectHighlights(
  profile: LoudnessProfile,
  params: AnalysisParams,
): HighlightSegment[] {
  const { rmsValues, hopSize } = profile
  const { threshold, minDuration, mergeGap, paddingBefore, paddingAfter } = params
  const rmsLen = rmsValues.length

  // 1. Adaptive threshold via percentile
  const sorted = Float32Array.from(rmsValues).sort()
  const percentileIndex = Math.min(
    Math.floor(sorted.length * threshold),
    sorted.length - 1,
  )
  const absoluteThreshold = sorted[percentileIndex]

  // 2. Detect segments above threshold
  const rawSegments: Array<{ start: number; end: number }> = []
  let segStart: number | null = null

  for (let i = 0; i < rmsLen; i++) {
    const time = i * hopSize
    if (rmsValues[i] >= absoluteThreshold) {
      if (segStart === null) segStart = time
    } else {
      if (segStart !== null) {
        rawSegments.push({ start: segStart, end: time })
        segStart = null
      }
    }
  }
  if (segStart !== null) {
    rawSegments.push({ start: segStart, end: profile.duration })
  }

  // 3. Merge nearby segments
  const merged = mergeSegments(rawSegments, mergeGap)

  // 4. Filter by minimum duration
  const filtered = merged.filter((s) => s.end - s.start >= minDuration)

  // 5. Add padding (before/after separately) & clamp
  const padded = filtered.map((s) => ({
    start: Math.max(0, s.start - paddingBefore),
    end: Math.min(profile.duration, s.end + paddingAfter),
  }))

  // 6. Re-merge after padding
  const final = mergeSegments(padded, 0)

  // 7. Convert to HighlightSegment
  return final.map((s, i) => {
    const startIdx = Math.floor(s.start / hopSize)
    const endIdx = Math.min(Math.ceil(s.end / hopSize), rmsLen)
    const slice = rmsValues.slice(startIdx, endIdx)

    let peak = 0
    let sum = 0
    for (let j = 0; j < slice.length; j++) {
      if (slice[j] > peak) peak = slice[j]
      sum += slice[j]
    }

    return {
      id: `hl-${i}`,
      startTime: round(s.start, 3),
      endTime: round(s.end, 3),
      peakLoudness: peak,
      avgLoudness: slice.length > 0 ? sum / slice.length : 0,
      excluded: false,
    }
  })
}

function mergeSegments(
  segments: Array<{ start: number; end: number }>,
  gap: number,
): Array<{ start: number; end: number }> {
  if (segments.length === 0) return []
  const result = [{ ...segments[0] }]
  for (let i = 1; i < segments.length; i++) {
    const last = result[result.length - 1]
    if (segments[i].start - last.end <= gap) {
      last.end = Math.max(last.end, segments[i].end)
    } else {
      result.push({ ...segments[i] })
    }
  }
  return result
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}
