import { useCallback, useState, useEffect, useRef, type DragEvent } from 'react'

const ACCEPTED_TYPES = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska']

function AnimatedWaveformBg() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let raf: number
    const bars = 80
    const phases = Array.from({ length: bars }, () => Math.random() * Math.PI * 2)
    const speeds = Array.from({ length: bars }, () => 0.3 + Math.random() * 0.7)
    const heights = Array.from({ length: bars }, () => 0.2 + Math.random() * 0.8)

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      canvas.width = canvas.clientWidth * dpr
      canvas.height = canvas.clientHeight * dpr
      ctx.scale(dpr, dpr)
    }
    resize()
    window.addEventListener('resize', resize)

    const draw = (t: number) => {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      ctx.clearRect(0, 0, w, h)

      const barW = w / bars
      const midY = h / 2

      for (let i = 0; i < bars; i++) {
        const wave = Math.sin(t * 0.001 * speeds[i] + phases[i])
        const amp = heights[i] * (0.3 + wave * 0.7)
        const barH = amp * h * 0.5

        const gradient = ctx.createLinearGradient(0, midY - barH, 0, midY + barH)
        gradient.addColorStop(0, 'rgba(255, 149, 0, 0.0)')
        gradient.addColorStop(0.3, 'rgba(255, 149, 0, 0.08)')
        gradient.addColorStop(0.5, 'rgba(255, 149, 0, 0.15)')
        gradient.addColorStop(0.7, 'rgba(255, 149, 0, 0.08)')
        gradient.addColorStop(1, 'rgba(255, 149, 0, 0.0)')

        ctx.fillStyle = gradient
        ctx.fillRect(i * barW + 1, midY - barH, barW - 2, barH * 2)
      }

      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      style={{ opacity: 0.6 }}
    />
  )
}

export function FileDropZone({ onFile }: { onFile: (file: File) => void }) {
  const [dragging, setDragging] = useState(false)

  const handleDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault()
      setDragging(false)
      const file = e.dataTransfer.files[0]
      if (file && (ACCEPTED_TYPES.includes(file.type) || file.name.match(/\.(mp4|webm|mov|mkv)$/i))) {
        onFile(file)
      }
    },
    [onFile],
  )

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) onFile(file)
    },
    [onFile],
  )

  return (
    <div className="noise-bg relative flex flex-col items-center justify-center min-h-screen bg-void p-8 overflow-hidden">
      {/* Radial glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-ember/5 blur-[120px] pointer-events-none" />

      <AnimatedWaveformBg />

      {/* Logo */}
      <div className="relative animate-slide-up">
        <h1 className="font-display text-6xl font-extrabold tracking-tight">
          <span className="text-ember">Loud</span>
          <span className="text-bright">Cut</span>
        </h1>
        <div className="absolute -inset-4 bg-ember/10 blur-2xl rounded-full pointer-events-none" />
      </div>

      <p className="relative font-body text-dim text-lg mt-4 mb-10 text-center animate-slide-up-delay-1">
        長い動画から、盛り上がった場所だけ自動で切り出す
      </p>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        onClick={() => document.getElementById('file-input')?.click()}
        className={`
          relative w-full max-w-xl cursor-pointer rounded-2xl p-14 text-center
          border transition-all duration-300 animate-slide-up-delay-2
          backdrop-blur-sm
          ${dragging
            ? 'border-ember bg-ember/10 shadow-[0_0_40px_rgba(255,149,0,0.15)]'
            : 'border-subtle/60 bg-panel/40 hover:border-muted hover:bg-panel/60 hover:shadow-[0_0_30px_rgba(255,149,0,0.06)]'
          }
        `}
      >
        {/* Decorative corner marks */}
        <div className="absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-ember/40 rounded-tl-md" />
        <div className="absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-ember/40 rounded-tr-md" />
        <div className="absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-ember/40 rounded-bl-md" />
        <div className="absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-ember/40 rounded-br-md" />

        <div className="flex flex-col items-center gap-4">
          {/* Icon */}
          <div className="w-16 h-16 rounded-xl bg-ember/10 border border-ember/20 flex items-center justify-center">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-ember">
              <path d="M12 2v20M2 12h20M7 7l10 10M17 7L7 17" strokeLinecap="round" />
            </svg>
          </div>
          <div>
            <p className="text-text font-medium text-lg">
              動画ファイルをドロップ
            </p>
            <p className="text-muted text-sm mt-1">
              またはクリックして選択
            </p>
          </div>
          <div className="flex gap-2 mt-1">
            {['MP4', 'WebM', 'MOV', 'MKV'].map((fmt) => (
              <span key={fmt} className="px-2 py-0.5 text-xs font-mono text-dim bg-raised/80 rounded border border-subtle/50">
                {fmt}
              </span>
            ))}
          </div>
        </div>

        <input
          id="file-input"
          type="file"
          accept="video/*"
          onChange={handleFileInput}
          className="hidden"
        />
      </div>

      {/* Features */}
      <div className="relative flex gap-12 mt-14 animate-slide-up-delay-3">
        {[
          { icon: '///', label: 'ブラウザ完結', sub: 'サーバー不要' },
          { icon: '|||', label: '音量で自動検出', sub: 'RMS解析' },
          { icon: '◆◆', label: 'プライバシー', sub: 'アップロード不要' },
        ].map((f) => (
          <div key={f.label} className="text-center group">
            <div className="font-mono text-ember/60 text-xs tracking-widest mb-2 group-hover:text-ember transition-colors">
              {f.icon}
            </div>
            <div className="text-soft text-sm font-medium">{f.label}</div>
            <div className="text-muted text-xs mt-0.5">{f.sub}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
