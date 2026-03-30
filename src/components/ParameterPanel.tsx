import { useAppStore } from '../store/useAppStore'

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit: string
  onChange: (v: number) => void
}

function Slider({ label, value, min, max, step, unit, onChange }: SliderProps) {
  const percent = ((value - min) / (max - min)) * 100

  return (
    <div className="mb-5">
      <div className="flex justify-between items-baseline mb-2">
        <span className="text-soft text-xs font-medium tracking-wide uppercase">{label}</span>
        <span className="font-mono text-ember text-sm tabular-nums">
          {value}<span className="text-ember-dim text-xs ml-0.5">{unit}</span>
        </span>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full"
          style={{
            background: `linear-gradient(to right, var(--color-ember-dim) 0%, var(--color-ember) ${percent}%, var(--color-subtle) ${percent}%)`,
          }}
        />
      </div>
    </div>
  )
}

interface Props {
  onRedetect: () => void
}

export function ParameterPanel({ onRedetect }: Props) {
  const params = useAppStore((s) => s.params)
  const updateParams = useAppStore((s) => s.updateParams)

  return (
    <div className="rounded-xl border border-subtle/40 bg-panel/60 backdrop-blur-sm overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-5 py-3 border-b border-subtle/30 bg-raised/30">
        <div className="w-1.5 h-1.5 rounded-full bg-ember" />
        <h3 className="text-xs font-medium text-dim tracking-widest uppercase font-mono">Detection</h3>
      </div>

      <div className="p-5">
        <Slider
          label="しきい値"
          value={params.threshold}
          min={0.3}
          max={0.95}
          step={0.05}
          unit=""
          onChange={(v) => updateParams({ threshold: v })}
        />
        <p className="text-[10px] text-muted mb-4 -mt-3 font-mono">
          TOP {Math.round((1 - params.threshold) * 100)}% DETECTED
        </p>

        <Slider
          label="最小区間長"
          value={params.minDuration}
          min={1}
          max={10}
          step={0.5}
          unit="s"
          onChange={(v) => updateParams({ minDuration: v })}
        />

        <Slider
          label="マージ距離"
          value={params.mergeGap}
          min={0}
          max={10}
          step={0.5}
          unit="s"
          onChange={(v) => updateParams({ mergeGap: v })}
        />

        <div className="grid grid-cols-2 gap-3">
          <Slider
            label="前の余白"
            value={params.paddingBefore}
            min={0}
            max={5}
            step={0.5}
            unit="s"
            onChange={(v) => updateParams({ paddingBefore: v })}
          />
          <Slider
            label="後の余白"
            value={params.paddingAfter}
            min={0}
            max={5}
            step={0.5}
            unit="s"
            onChange={(v) => updateParams({ paddingAfter: v })}
          />
        </div>

        <button
          onClick={onRedetect}
          className="w-full mt-2 px-4 py-2.5 bg-ember/10 hover:bg-ember/20 border border-ember/30 hover:border-ember/50 text-ember font-medium text-sm rounded-lg transition-all duration-200 hover:shadow-[0_0_20px_rgba(255,149,0,0.1)]"
        >
          再検出
        </button>
      </div>
    </div>
  )
}
