import { memo } from 'react'
import { useAppStore } from '../store/useAppStore'
import { formatTime } from '../utils/time-format'

interface Props {
  onSeek: (time: number) => void
}

export const HighlightList = memo(function HighlightList({ onSeek }: Props) {
  const highlights = useAppStore((s) => s.highlights)
  const toggleHighlight = useAppStore((s) => s.toggleHighlight)

  // Combine filter+reduce into a single iteration
  let activeCount = 0
  let totalDuration = 0
  for (let i = 0; i < highlights.length; i++) {
    if (!highlights[i].excluded) {
      activeCount++
      totalDuration += highlights[i].endTime - highlights[i].startTime
    }
  }

  return (
    <div className="rounded-xl border border-subtle/40 bg-panel/60 backdrop-blur-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-subtle/30 bg-raised/30">
        <div className="flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-signal" />
          <h3 className="text-xs font-medium text-dim tracking-widest uppercase font-mono">Highlights</h3>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-ember tabular-nums">{activeCount}</span>
          <span className="text-subtle text-xs">/</span>
          <span className="font-mono text-xs text-dim tabular-nums">{formatTime(totalDuration)}</span>
        </div>
      </div>

      <div className="p-3 space-y-1.5 max-h-[400px] overflow-y-auto">
        {highlights.map((hl, i) => {
          const dur = Math.round(hl.endTime - hl.startTime)
          return (
            <div
              key={hl.id}
              onClick={() => onSeek(hl.startTime)}
              className={`
                group flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all duration-200
                ${hl.excluded
                  ? 'opacity-35 hover:opacity-50'
                  : 'hover:bg-raised/80 hover:shadow-[inset_0_0_0_1px_rgba(255,149,0,0.1)]'
                }
              `}
            >
              <input
                type="checkbox"
                checked={!hl.excluded}
                onChange={(e) => { e.stopPropagation(); toggleHighlight(hl.id) }}
                className="shrink-0 w-3.5 h-3.5"
              />

              {/* Index badge */}
              <div className={`
                w-6 h-6 rounded flex items-center justify-center text-[10px] font-mono font-medium shrink-0
                ${hl.excluded ? 'bg-subtle/30 text-muted' : 'bg-ember/15 text-ember border border-ember/20'}
              `}>
                {i + 1}
              </div>

              {/* Time info */}
              <div className="flex-1 min-w-0">
                <div className="font-mono text-xs text-text tabular-nums">
                  {formatTime(hl.startTime)}
                  <span className="text-muted mx-1.5">→</span>
                  {formatTime(hl.endTime)}
                </div>
                {hl.events && hl.events.length > 0 ? (
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {hl.events.map((ev) => (
                      <span key={ev} className="text-[9px] px-1 py-px rounded bg-signal-dim text-signal font-mono">
                        {ev}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Duration pill */}
              <span className="font-mono text-[10px] text-dim tabular-nums px-1.5 py-0.5 bg-raised rounded">
                {dur}s
              </span>

              {/* Loudness bar */}
              <div className="w-8 h-3 bg-subtle/30 rounded-sm overflow-hidden flex items-end">
                <div
                  className="w-full rounded-sm"
                  style={{
                    height: `${Math.round(hl.avgLoudness * 300)}%`,
                    background: hl.excluded
                      ? 'var(--color-muted)'
                      : 'linear-gradient(to top, var(--color-ember-dim), var(--color-ember))',
                  }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
})
