import { useCallback, useRef, useState, useSyncExternalStore } from 'react'
import { useAppStore } from './store/useAppStore'
import { FileDropZone } from './components/FileDropZone'
import { ProgressBar } from './components/ProgressBar'
import { WaveformCanvas } from './components/WaveformCanvas'
import { ParameterPanel } from './components/ParameterPanel'
import { HighlightList } from './components/HighlightList'
import { analyzeAudio, redetect, exportVideo } from './core/pipeline'
import { formatTime, formatDuration } from './utils/time-format'

/**
 * currentTime is a transient value updated at ~60fps via onTimeUpdate.
 * Using useRef + useSyncExternalStore avoids re-rendering the entire App
 * on every tick. Only subscribers (WaveformCanvas) re-render.
 */
function useCurrentTime() {
  const ref = useRef(0)
  const listenersRef = useRef(new Set<() => void>())

  const subscribe = useCallback((cb: () => void) => {
    listenersRef.current.add(cb)
    return () => { listenersRef.current.delete(cb) }
  }, [])

  const getSnapshot = useCallback(() => ref.current, [])

  const set = useCallback((t: number) => {
    ref.current = t
    listenersRef.current.forEach((cb) => cb())
  }, [])

  const value = useSyncExternalStore(subscribe, getSnapshot)
  return [value, set] as const
}

export default function App() {
  const store = useAppStore()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [currentTime, setCurrentTime] = useCurrentTime()
  const [exporting, setExporting] = useState(false)

  const handleFile = useCallback(async (file: File) => {
    store.setSourceFile(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.src = URL.createObjectURL(file)
    await new Promise<void>((resolve) => {
      video.onloadedmetadata = () => {
        store.setVideoDuration(video.duration)
        URL.revokeObjectURL(video.src)
        resolve()
      }
    })
    const { profile, highlights, pcmInt16 } = await analyzeAudio(
      file, store.params, (p) => store.updateProgress(p),
    )
    store.setLoudnessProfile(profile)
    store.setPcmData(pcmInt16)
    store.setHighlights(highlights)
  }, [store])

  const handleRedetect = useCallback(() => {
    if (!store.loudnessProfile) return
    store.setHighlights(redetect(store.loudnessProfile, store.params, store.pcmData))
  }, [store])

  const handleSeek = useCallback((time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time
      setCurrentTime(time)
    }
  }, [])

  const handleExport = useCallback(async () => {
    if (!store.sourceFile) return
    setExporting(true)
    try {
      const blob = await exportVideo(
        store.sourceFile, store.highlights, (p) => store.updateProgress(p),
      )
      store.setOutput(blob)
    } catch (err) {
      store.updateProgress({
        stage: 'error', percent: 0,
        message: err instanceof Error ? err.message : 'エラーが発生しました',
      })
    } finally { setExporting(false) }
  }, [store])

  const { progress, sourceUrl, loudnessProfile, highlights, outputUrl, videoDuration } = store
  const stage = progress.stage

  // Landing
  if (!store.sourceFile) return <FileDropZone onFile={handleFile} />

  // Processing
  if (stage !== 'idle' && stage !== 'ready' && stage !== 'done' && stage !== 'error') {
    return (
      <div className="noise-bg min-h-screen bg-void text-text flex flex-col items-center justify-center">
        <div className="relative">
          <h1 className="font-display text-3xl font-bold tracking-tight mb-8">
            <span className="text-ember">Loud</span><span className="text-bright">Cut</span>
          </h1>
          <div className="absolute -inset-6 bg-ember/8 blur-3xl rounded-full pointer-events-none" />
        </div>
        <ProgressBar />
      </div>
    )
  }

  // Error
  if (stage === 'error') {
    return (
      <div className="noise-bg min-h-screen bg-void text-text flex flex-col items-center justify-center">
        <div className="w-12 h-12 rounded-xl bg-danger/10 border border-danger/20 flex items-center justify-center mb-4">
          <span className="text-danger font-mono text-lg">!</span>
        </div>
        <div className="text-danger text-lg font-medium mb-2">エラーが発生しました</div>
        <p className="text-muted mb-8 text-sm">{progress.message}</p>
        <button
          onClick={() => store.reset()}
          className="px-6 py-2.5 bg-raised hover:bg-subtle border border-subtle/50 rounded-lg text-sm transition-colors"
        >
          最初からやり直す
        </button>
      </div>
    )
  }

  // Done — derive activeDuration during render instead of storing
  if (stage === 'done' && outputUrl) {
    let activeDuration = 0
    for (let i = 0; i < highlights.length; i++) {
      if (!highlights[i].excluded) activeDuration += highlights[i].endTime - highlights[i].startTime
    }
    const ratio = Math.round((activeDuration / videoDuration) * 100)

    return (
      <div className="noise-bg min-h-screen bg-void text-text flex flex-col items-center justify-center p-8">
        <h1 className="font-display text-2xl font-bold mb-8">
          <span className="text-ember">Loud</span><span className="text-bright">Cut</span>
        </h1>

        <div className="flex items-center gap-4 mb-6">
          <div className="w-10 h-10 rounded-xl bg-success/10 border border-success/20 flex items-center justify-center">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-success"><path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </div>
          <div>
            <div className="text-success font-medium">書き出し完了</div>
            <div className="text-muted text-sm font-mono">
              {formatDuration(videoDuration)} → {formatDuration(activeDuration)}
              <span className="text-ember ml-2">{ratio}%</span>
            </div>
          </div>
        </div>

        <video src={outputUrl} controls className="w-full max-w-2xl rounded-xl border border-subtle/30 mb-8" />

        <div className="flex gap-3">
          <a
            href={outputUrl}
            download="loudcut-highlight.mp4"
            className="px-6 py-3 bg-ember hover:bg-ember-hot text-void font-bold rounded-lg transition-all duration-200 hover:shadow-[0_0_24px_rgba(255,149,0,0.25)] font-body"
          >
            ダウンロード
          </a>
          <button
            onClick={() => store.updateProgress({ stage: 'ready', percent: 100, message: '' })}
            className="px-5 py-3 bg-raised hover:bg-subtle border border-subtle/50 rounded-lg text-sm transition-colors"
          >
            編集に戻る
          </button>
          <button
            onClick={() => store.reset()}
            className="px-5 py-3 bg-raised hover:bg-subtle border border-subtle/50 rounded-lg text-sm transition-colors"
          >
            新しい動画
          </button>
        </div>
      </div>
    )
  }

  // Editor — derive in single pass
  let totalHL = 0
  const activeHighlights: typeof highlights = []
  for (let i = 0; i < highlights.length; i++) {
    if (!highlights[i].excluded) {
      activeHighlights.push(highlights[i])
      totalHL += highlights[i].endTime - highlights[i].startTime
    }
  }
  const ratio = videoDuration > 0 ? Math.round((totalHL / videoDuration) * 100) : 0

  return (
    <div className="noise-bg min-h-screen bg-void text-text">
      {/* Header */}
      <header className="border-b border-subtle/30 bg-abyss/80 backdrop-blur-md sticky top-0 z-10">
        <div className="flex items-center justify-between px-5 py-2.5">
          <h1 className="font-display text-lg font-bold tracking-tight">
            <span className="text-ember">Loud</span><span className="text-bright">Cut</span>
          </h1>

          {/* Stats */}
          <div className="flex items-center gap-6">
            <div className="hidden sm:flex items-center gap-3 font-mono text-xs">
              <span className="text-dim">{formatDuration(videoDuration)}</span>
              <svg width="14" height="8" viewBox="0 0 14 8" className="text-muted">
                <path d="M0 4h12M9 1l3 3-3 3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              <span className="text-ember">{formatDuration(totalHL)}</span>
              <span className="px-1.5 py-0.5 bg-ember/10 border border-ember/20 rounded text-ember text-[10px]">
                {ratio}%
              </span>
            </div>

            <button
              onClick={handleExport}
              disabled={exporting || activeHighlights.length === 0}
              className="px-5 py-2 bg-ember hover:bg-ember-hot disabled:bg-subtle disabled:text-muted text-void font-bold text-sm rounded-lg transition-all duration-200 hover:shadow-[0_0_20px_rgba(255,149,0,0.2)] disabled:shadow-none"
            >
              書き出し
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-col lg:flex-row gap-4 p-4">
        {/* Main area */}
        <div className="flex-1 space-y-3">
          {/* Video */}
          {sourceUrl ? (
            <div className="rounded-xl overflow-hidden border border-subtle/30 bg-abyss">
              <video
                ref={videoRef}
                src={sourceUrl}
                controls
                onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime ?? 0)}
                className="w-full max-h-[360px] bg-black"
              />
            </div>
          ) : null}

          {/* Waveform */}
          {loudnessProfile ? (
            <WaveformCanvas
              profile={loudnessProfile}
              highlights={highlights}
              currentTime={currentTime}
              onSeek={handleSeek}
            />
          ) : null}

          {/* Time ruler */}
          <div className="flex justify-between text-[10px] text-muted font-mono px-1">
            <span>{formatTime(currentTime)}</span>
            <span className="text-subtle">|</span>
            <span>{formatTime(videoDuration)}</span>
          </div>
        </div>

        {/* Sidebar */}
        <div className="w-full lg:w-[300px] space-y-3">
          <ParameterPanel onRedetect={handleRedetect} />
          <HighlightList onSeek={handleSeek} />
        </div>
      </div>
    </div>
  )
}
