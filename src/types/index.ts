export type PipelineStage =
  | 'idle'
  | 'loading'
  | 'extracting-audio'
  | 'analyzing'
  | 'classifying'
  | 'detecting'
  | 'ready'
  | 'cutting'
  | 'merging'
  | 'done'
  | 'error'

export interface AnalysisParams {
  windowSize: number
  threshold: number
  minDuration: number
  mergeGap: number
  paddingBefore: number
  paddingAfter: number
}

export interface HighlightSegment {
  id: string
  startTime: number
  endTime: number
  peakLoudness: number
  avgLoudness: number
  excluded: boolean
  /** Detected audio event labels (e.g. "Laughter", "Applause") */
  events?: string[]
}

export interface LoudnessProfile {
  rmsValues: Float32Array
  hopSize: number
  duration: number
  sampleRate: number
}

export interface Progress {
  stage: PipelineStage
  percent: number
  message: string
}
