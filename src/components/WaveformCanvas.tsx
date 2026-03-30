import { memo, useEffect, useRef } from 'react'
import type { LoudnessProfile, HighlightSegment } from '../types'

interface Props {
  profile: LoudnessProfile
  highlights: HighlightSegment[]
  currentTime: number
  onSeek: (time: number) => void
}

export const WaveformCanvas = memo(function WaveformCanvas({ profile, highlights, currentTime, onSeek }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const dpr = window.devicePixelRatio || 1
    const width = container.clientWidth
    const height = 140

    canvas.width = width * dpr
    canvas.height = height * dpr
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`

    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(dpr, dpr)

    const { rmsValues, duration } = profile
    const rmsLen = rmsValues.length

    // Background
    ctx.fillStyle = '#0c0c14'
    ctx.fillRect(0, 0, width, height)

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(46, 46, 66, 0.4)'
    ctx.lineWidth = 0.5
    for (let y = height * 0.25; y < height; y += height * 0.25) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(width, y)
      ctx.stroke()
    }

    // Draw highlight regions with gradient
    for (const hl of highlights) {
      if (hl.excluded) continue
      const x1 = (hl.startTime / duration) * width
      const x2 = (hl.endTime / duration) * width
      const grad = ctx.createLinearGradient(0, 0, 0, height)
      grad.addColorStop(0, 'rgba(255, 149, 0, 0.0)')
      grad.addColorStop(0.3, 'rgba(255, 149, 0, 0.08)')
      grad.addColorStop(0.5, 'rgba(255, 149, 0, 0.12)')
      grad.addColorStop(0.7, 'rgba(255, 149, 0, 0.08)')
      grad.addColorStop(1, 'rgba(255, 149, 0, 0.0)')
      ctx.fillStyle = grad
      ctx.fillRect(x1, 0, x2 - x1, height)
    }

    // Draw waveform - mirror style
    const midY = height / 2
    // Cache length and avoid spreading large typed arrays onto the stack
    let maxRms = 0
    for (let k = 0; k < rmsLen; k++) {
      if (rmsValues[k] > maxRms) maxRms = rmsValues[k]
    }
    maxRms = maxRms || 1
    const barsPerPixel = rmsLen / width

    for (let px = 0; px < width; px++) {
      const idx = Math.floor(px * barsPerPixel)
      const val = rmsValues[Math.min(idx, rmsLen - 1)]
      const normalized = val / maxRms
      const barH = normalized * (height * 0.42)
      const time = (px / width) * duration

      const inHighlight = highlights.some(
        (hl) => !hl.excluded && time >= hl.startTime && time <= hl.endTime,
      )

      if (inHighlight) {
        // Warm gradient for highlights
        const grad = ctx.createLinearGradient(0, midY - barH, 0, midY + barH)
        grad.addColorStop(0, 'rgba(255, 179, 64, 0.3)')
        grad.addColorStop(0.4, 'rgba(255, 149, 0, 0.9)')
        grad.addColorStop(0.5, 'rgba(255, 149, 0, 1)')
        grad.addColorStop(0.6, 'rgba(255, 149, 0, 0.9)')
        grad.addColorStop(1, 'rgba(255, 179, 64, 0.3)')
        ctx.fillStyle = grad
      } else {
        // Cool neutral for non-highlights
        const grad = ctx.createLinearGradient(0, midY - barH, 0, midY + barH)
        grad.addColorStop(0, 'rgba(136, 136, 170, 0.1)')
        grad.addColorStop(0.4, 'rgba(136, 136, 170, 0.5)')
        grad.addColorStop(0.5, 'rgba(176, 176, 204, 0.6)')
        grad.addColorStop(0.6, 'rgba(136, 136, 170, 0.5)')
        grad.addColorStop(1, 'rgba(136, 136, 170, 0.1)')
        ctx.fillStyle = grad
      }

      ctx.fillRect(px, midY - barH, 1, barH * 2)
    }

    // Highlight boundary lines
    for (const hl of highlights) {
      if (hl.excluded) continue
      for (const x of [hl.startTime, hl.endTime]) {
        const px = (x / duration) * width
        ctx.strokeStyle = 'rgba(255, 149, 0, 0.5)'
        ctx.lineWidth = 1
        ctx.setLineDash([3, 3])
        ctx.beginPath()
        ctx.moveTo(px, 0)
        ctx.lineTo(px, height)
        ctx.stroke()
        ctx.setLineDash([])
      }
    }

    // Playhead
    if (currentTime > 0) {
      const px = (currentTime / duration) * width

      // Glow
      const glowGrad = ctx.createRadialGradient(px, midY, 0, px, midY, 20)
      glowGrad.addColorStop(0, 'rgba(0, 212, 255, 0.2)')
      glowGrad.addColorStop(1, 'rgba(0, 212, 255, 0)')
      ctx.fillStyle = glowGrad
      ctx.fillRect(px - 20, 0, 40, height)

      // Line
      ctx.strokeStyle = '#00d4ff'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(px, 0)
      ctx.lineTo(px, height)
      ctx.stroke()

      // Head triangle
      ctx.fillStyle = '#00d4ff'
      ctx.beginPath()
      ctx.moveTo(px - 4, 0)
      ctx.lineTo(px + 4, 0)
      ctx.lineTo(px, 6)
      ctx.closePath()
      ctx.fill()
    }
  }, [profile, highlights, currentTime])

  const handleClick = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = e.clientX - rect.left
    const ratio = x / rect.width
    onSeek(ratio * profile.duration)
  }

  return (
    <div
      ref={containerRef}
      className="w-full cursor-crosshair rounded-xl overflow-hidden border border-subtle/30 bg-abyss"
      onClick={handleClick}
    >
      <canvas ref={canvasRef} className="w-full block" />
    </div>
  )
})
