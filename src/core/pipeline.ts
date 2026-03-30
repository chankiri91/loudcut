import { FFmpeg } from '@ffmpeg/ffmpeg'
import { fetchFile } from '@ffmpeg/util'
import { computeRmsProfile } from './loudness'
import { detectHighlights } from './highlight-detector'
import { initClassifier, classifyCandidates, scoreHighlights } from './audio-classifier'
import type { AnalysisParams, HighlightSegment, LoudnessProfile, Progress } from '../types'

let ffmpeg: FFmpeg | null = null

async function getFFmpeg(onProgress: (p: Partial<Progress>) => void): Promise<FFmpeg> {
  if (ffmpeg?.loaded) return ffmpeg

  ffmpeg = new FFmpeg()
  onProgress({ stage: 'loading', percent: 0, message: 'FFmpegを読み込み中...' })

  ffmpeg.on('log', ({ message }) => {
    console.log('[ffmpeg]', message)
  })

  try {
    const base = window.location.origin
    const coreURL = `${base}/ffmpeg/ffmpeg-core.js`
    const wasmURL = `${base}/ffmpeg/ffmpeg-core.wasm`
    const classWorkerURL = `${base}/ffmpeg/ffmpeg-worker.js`
    console.log('[ffmpeg] loading with worker from:', classWorkerURL)
    await ffmpeg.load({ coreURL, wasmURL, classWorkerURL })
    console.log('[ffmpeg] loaded successfully')
  } catch (e) {
    console.error('[ffmpeg] load error:', e)
    throw e
  }

  return ffmpeg
}

export async function analyzeAudio(
  file: File,
  params: AnalysisParams,
  onProgress: (p: Partial<Progress>) => void,
): Promise<{ profile: LoudnessProfile; highlights: HighlightSegment[]; pcmInt16: Int16Array }> {
  const ff = await getFFmpeg(onProgress)
  console.log('[pipeline] ffmpeg ready, writing file...')

  // Stage 0: Extract audio as 16kHz mono PCM
  onProgress({ stage: 'extracting-audio', percent: 0, message: '音声を抽出中...' })
  const fileData = await fetchFile(file)
  console.log('[pipeline] file read into memory:', fileData.byteLength, 'bytes')
  await ff.writeFile('input', fileData)

  const progressHandler = ({ progress }: { progress: number }) => {
    onProgress({ percent: Math.round(progress * 100) })
  }
  ff.on('progress', progressHandler)

  await ff.exec([
    '-i', 'input',
    '-ac', '1',
    '-ar', '16000',
    '-f', 's16le',
    '-vn',
    'audio.pcm',
  ])
  console.log('[pipeline] audio extraction done')
  ff.off('progress', progressHandler)

  const pcmData = await ff.readFile('audio.pcm') as Uint8Array
  console.log('[pipeline] PCM data:', pcmData.byteLength, 'bytes')
  await ff.deleteFile('audio.pcm')

  const pcmInt16 = new Int16Array(pcmData.buffer)

  // Stage 1: RMS loudness analysis
  onProgress({ stage: 'analyzing', percent: 0, message: '音量を解析中...' })
  const profile = computeRmsProfile(pcmInt16, 16000, params.windowSize)
  onProgress({ percent: 100 })

  // Stage 1.5: Detect candidate highlights (RMS-based)
  onProgress({ stage: 'detecting', percent: 0, message: 'ハイライト候補を検出中...' })
  const candidates = detectHighlights(profile, params)
  console.log('[pipeline] RMS candidates:', candidates.length)

  // Stage 2: Audio event classification (YAMNet)
  onProgress({ stage: 'classifying', percent: 0, message: '音声分類モデルを準備中...' })
  await initClassifier((msg) => onProgress({ message: msg }))

  onProgress({ message: '拍手・笑い声・歓声を検出中...' })
  const events = classifyCandidates(pcmInt16, 16000, candidates, (pct) => {
    onProgress({ percent: pct })
  })
  console.log('[pipeline] audio events detected:', events.length)

  // Stage 2.5: Re-score and filter highlights based on events
  const highlights = scoreHighlights(candidates, events)

  // Attach event labels to each highlight
  for (const hl of highlights) {
    const startMs = hl.startTime * 1000
    const endMs = hl.endTime * 1000
    const labels = new Set<string>()
    for (const ev of events) {
      if (ev.timeMs >= startMs && ev.timeMs <= endMs) {
        labels.add(ev.label)
      }
    }
    hl.events = Array.from(labels)
  }

  onProgress({ stage: 'ready', percent: 100, message: '' })
  return { profile, highlights, pcmInt16 }
}

export function redetect(
  profile: LoudnessProfile,
  params: AnalysisParams,
  pcmData: Int16Array | null,
): HighlightSegment[] {
  const candidates = detectHighlights(profile, params)

  if (!pcmData) return candidates

  // Re-classify with existing model (already loaded)
  try {
    const events = classifyCandidates(pcmData, 16000, candidates, () => {})
    const scored = scoreHighlights(candidates, events)
    for (const hl of scored) {
      const startMs = hl.startTime * 1000
      const endMs = hl.endTime * 1000
      const labels = new Set<string>()
      for (const ev of events) {
        if (ev.timeMs >= startMs && ev.timeMs <= endMs) {
          labels.add(ev.label)
        }
      }
      hl.events = Array.from(labels)
    }
    return scored
  } catch {
    // If classifier not ready, return RMS-only results
    return candidates
  }
}

export async function exportVideo(
  file: File,
  highlights: HighlightSegment[],
  onProgress: (p: Partial<Progress>) => void,
): Promise<Blob> {
  const ff = await getFFmpeg(onProgress)
  const active = highlights.filter((s) => !s.excluded)

  if (active.length === 0) throw new Error('ハイライト区間がありません')

  try {
    await ff.readFile('input')
  } catch {
    onProgress({ stage: 'cutting', percent: 0, message: 'ファイルを読み込み中...' })
    await ff.writeFile('input', await fetchFile(file))
  }

  onProgress({ stage: 'cutting', percent: 0, message: '動画をカット中...' })
  const concatEntries: string[] = []

  for (let i = 0; i < active.length; i++) {
    const seg = active[i]
    const outName = `seg_${i}.mp4`
    await ff.exec([
      '-ss', seg.startTime.toFixed(3),
      '-to', seg.endTime.toFixed(3),
      '-i', 'input',
      '-c', 'copy',
      '-avoid_negative_ts', 'make_zero',
      outName,
    ])
    concatEntries.push(`file '${outName}'`)
    onProgress({ percent: Math.round(((i + 1) / active.length) * 80) })
  }

  onProgress({ stage: 'merging', percent: 80, message: '動画を結合中...' })
  const listContent = concatEntries.join('\n')
  await ff.writeFile('concat.txt', new TextEncoder().encode(listContent))

  await ff.exec([
    '-f', 'concat', '-safe', '0', '-i', 'concat.txt', '-c', 'copy', 'output.mp4',
  ])

  const output = await ff.readFile('output.mp4') as Uint8Array

  await ff.deleteFile('concat.txt')
  for (let i = 0; i < active.length; i++) {
    await ff.deleteFile(`seg_${i}.mp4`)
  }
  await ff.deleteFile('output.mp4')

  onProgress({ stage: 'done', percent: 100, message: '完了！' })
  return new Blob([new Uint8Array(output)], { type: 'video/mp4' })
}
