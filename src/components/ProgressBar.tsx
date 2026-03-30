import { useAppStore } from '../store/useAppStore'

const TICKS = [0, 25, 50, 75, 100] as const

const STAGE_LABELS: Record<string, string> = {
  loading: 'FFmpegを読み込み中',
  'extracting-audio': '音声を抽出中',
  analyzing: '音量を解析中',
  classifying: '音声イベントを分類中',
  detecting: 'ハイライトを検出中',
  cutting: '動画をカット中',
  merging: '動画を結合中',
}

const STAGE_ICONS: Record<string, string> = {
  loading: '01',
  'extracting-audio': '02',
  analyzing: '03',
  classifying: '04',
  detecting: '05',
  cutting: '06',
  merging: '07',
}

export function ProgressBar() {
  const progress = useAppStore((s) => s.progress)
  const { stage, percent, message } = progress

  if (stage === 'idle' || stage === 'ready' || stage === 'done') return null

  const label = message || STAGE_LABELS[stage] || '処理中'
  const icon = STAGE_ICONS[stage] || '00'

  return (
    <div className="w-full max-w-lg mx-auto p-8">
      {/* Stage indicator */}
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-lg bg-ember/10 border border-ember/20 flex items-center justify-center">
          <span className="font-mono text-ember text-sm font-medium">{icon}</span>
        </div>
        <div className="flex-1">
          <div className="text-text text-sm font-medium">{label}</div>
          <div className="text-muted text-xs font-mono mt-0.5">PROCESSING</div>
        </div>
        <span className="font-mono text-ember text-2xl font-medium tabular-nums">
          {Math.round(percent)}
          <span className="text-ember-dim text-sm">%</span>
        </span>
      </div>

      {/* Track */}
      <div className="relative w-full h-1.5 bg-subtle/50 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500 ease-out relative"
          style={{
            width: `${percent}%`,
            background: 'linear-gradient(90deg, var(--color-ember-dim), var(--color-ember), var(--color-ember-hot))',
          }}
        >
          {/* Scanning light effect */}
          <div
            className="absolute inset-0 w-1/3"
            style={{
              background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent)',
              animation: 'waveform-scan 1.5s ease-in-out infinite',
            }}
          />
        </div>
      </div>

      {/* Subtle tick marks */}
      <div className="flex justify-between mt-2 px-px">
        {TICKS.map((tick) => (
          <div key={tick} className="flex flex-col items-center">
            <div className={`w-px h-1.5 ${percent >= tick ? 'bg-ember/40' : 'bg-subtle/40'}`} />
            <span className="text-[9px] font-mono text-muted/50 mt-0.5">{tick}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
