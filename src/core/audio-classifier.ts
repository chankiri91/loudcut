import { AudioClassifier, FilesetResolver } from '@mediapipe/tasks-audio'
import type { HighlightSegment } from '../types'

const YAMNET_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite'

// YAMNet class indices for "exciting" sounds
const HIGHLIGHT_CLASSES: Record<string, number> = {
  'Laughter': 13,
  'Giggle': 15,
  'Belly laugh': 17,
  'Clapping': 58,
  'Cheering': 61,
  'Applause': 62,
  'Crowd': 64,
  'Shout': 6,
  'Yell': 9,
  'Screaming': 11,
}

const HIGHLIGHT_CLASS_INDICES = new Set(Object.values(HIGHLIGHT_CLASSES))

// Minimum score for a frame to be considered an "event"
const MIN_SCORE = 0.15

let classifier: AudioClassifier | null = null

export async function initClassifier(
  onProgress: (msg: string) => void,
): Promise<void> {
  if (classifier) return

  onProgress('音声分類モデルを読み込み中...')
  const fileset = await FilesetResolver.forAudioTasks('/mediapipe')
  classifier = await AudioClassifier.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: YAMNET_MODEL_URL },
    maxResults: 10,
    scoreThreshold: 0.05,
  })
  classifier.setDefaultSampleRate(16000)
}

export interface AudioEvent {
  timeMs: number
  label: string
  score: number
}

/**
 * Classify audio events in candidate regions (where RMS is high).
 * This is Stage 2: only run ML on segments that passed the RMS filter.
 */
export function classifyCandidates(
  pcmInt16: Int16Array,
  sampleRate: number,
  candidates: HighlightSegment[],
  onProgress: (percent: number) => void,
): AudioEvent[] {
  if (!classifier) throw new Error('Classifier not initialized')

  const events: AudioEvent[] = []

  for (let ci = 0; ci < candidates.length; ci++) {
    const seg = candidates[ci]
    const startSample = Math.floor(seg.startTime * sampleRate)
    const endSample = Math.min(Math.ceil(seg.endTime * sampleRate), pcmInt16.length)

    // Convert Int16 chunk to Float32
    const length = endSample - startSample
    const float32 = new Float32Array(length)
    for (let i = 0; i < length; i++) {
      float32[i] = pcmInt16[startSample + i] / 32768
    }

    // Run classification
    const results = classifier.classify(float32, sampleRate)

    for (const result of results) {
      const timeMs = (result.timestampMs ?? 0) + seg.startTime * 1000
      const cats = result.classifications[0]?.categories ?? []

      for (const cat of cats) {
        if (HIGHLIGHT_CLASS_INDICES.has(cat.index) && cat.score >= MIN_SCORE) {
          events.push({
            timeMs,
            label: cat.categoryName,
            score: cat.score,
          })
        }
      }
    }

    onProgress(Math.round(((ci + 1) / candidates.length) * 100))
  }

  return events
}

/**
 * Re-score highlight segments based on audio events.
 * Segments with more/stronger events get higher scores.
 * Segments with NO events are candidates for exclusion.
 */
export function scoreHighlights(
  highlights: HighlightSegment[],
  events: AudioEvent[],
): HighlightSegment[] {
  return highlights.map((hl) => {
    const startMs = hl.startTime * 1000
    const endMs = hl.endTime * 1000
    const segEvents = events.filter((e) => e.timeMs >= startMs && e.timeMs <= endMs)

    // Calculate event score: sum of event scores, capped at 1
    let eventScore = 0
    for (const ev of segEvents) {
      eventScore += ev.score
    }
    eventScore = Math.min(eventScore / 3, 1) // Normalize: 3 strong events = max

    return {
      ...hl,
      // Use eventScore as a multiplier on avgLoudness
      avgLoudness: hl.avgLoudness * (0.3 + eventScore * 0.7),
      // Auto-exclude segments with zero events (just BGM/noise)
      excluded: segEvents.length === 0,
    }
  })
}

export function getEventSummary(events: AudioEvent[]): Record<string, number> {
  const summary: Record<string, number> = {}
  for (const ev of events) {
    summary[ev.label] = (summary[ev.label] ?? 0) + 1
  }
  return summary
}
