import { create } from 'zustand'
import type {
  PipelineStage,
  AnalysisParams,
  HighlightSegment,
  LoudnessProfile,
  Progress,
} from '../types'

const DEFAULT_PARAMS: AnalysisParams = {
  windowSize: 0.5,
  threshold: 0.65,
  minDuration: 3.0,
  mergeGap: 2.0,
  paddingBefore: 1.0,
  paddingAfter: 0.5,
}

interface AppState {
  sourceFile: File | null
  sourceUrl: string | null
  videoDuration: number
  params: AnalysisParams
  loudnessProfile: LoudnessProfile | null
  pcmData: Int16Array | null
  highlights: HighlightSegment[]
  outputBlob: Blob | null
  outputUrl: string | null
  progress: Progress

  setSourceFile: (file: File) => void
  setVideoDuration: (d: number) => void
  updateParams: (params: Partial<AnalysisParams>) => void
  setLoudnessProfile: (profile: LoudnessProfile) => void
  setPcmData: (data: Int16Array) => void
  setHighlights: (segments: HighlightSegment[]) => void
  toggleHighlight: (id: string) => void
  setOutput: (blob: Blob) => void
  updateProgress: (progress: Partial<Progress>) => void
  reset: () => void
}

export const useAppStore = create<AppState>((set, get) => ({
  sourceFile: null,
  sourceUrl: null,
  videoDuration: 0,
  params: DEFAULT_PARAMS,
  loudnessProfile: null,
  pcmData: null,
  highlights: [],
  outputBlob: null,
  outputUrl: null,
  progress: { stage: 'idle' as PipelineStage, percent: 0, message: '' },

  setSourceFile: (file) => {
    const prev = get().sourceUrl
    if (prev) URL.revokeObjectURL(prev)
    set({
      sourceFile: file,
      sourceUrl: URL.createObjectURL(file),
      outputBlob: null,
      outputUrl: null,
      loudnessProfile: null,
      highlights: [],
    })
  },

  setVideoDuration: (d) => set({ videoDuration: d }),

  updateParams: (partial) =>
    set((s) => ({ params: { ...s.params, ...partial } })),

  setLoudnessProfile: (profile) => set({ loudnessProfile: profile }),

  setPcmData: (data) => set({ pcmData: data }),

  setHighlights: (segments) => set({ highlights: segments }),

  toggleHighlight: (id) =>
    set((s) => ({
      highlights: s.highlights.map((h) =>
        h.id === id ? { ...h, excluded: !h.excluded } : h
      ),
    })),

  setOutput: (blob) => {
    const prev = get().outputUrl
    if (prev) URL.revokeObjectURL(prev)
    set({ outputBlob: blob, outputUrl: URL.createObjectURL(blob) })
  },

  updateProgress: (partial) =>
    set((s) => ({ progress: { ...s.progress, ...partial } })),

  reset: () => {
    const { sourceUrl, outputUrl } = get()
    if (sourceUrl) URL.revokeObjectURL(sourceUrl)
    if (outputUrl) URL.revokeObjectURL(outputUrl)
    set({
      sourceFile: null,
      sourceUrl: null,
      videoDuration: 0,
      params: DEFAULT_PARAMS,
      loudnessProfile: null,
      pcmData: null,
      highlights: [],
      outputBlob: null,
      outputUrl: null,
      progress: { stage: 'idle', percent: 0, message: '' },
    })
  },
}))
