'use client'

import { useEffect, useMemo, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import type { HSL } from '@/features/sanctuary/lib/color'
import { useRitualStore } from '@/features/journal/store/useRitualStore'
import { auraPalette, hsla, seededRandom, skyAt } from '@/features/calm/lib/aura'

/** The glow is soft, so a quarter-resolution canvas looks identical and costs ~1/16th. */
const RESOLUTION = 0.25
/** The whole field swells on a 10 s cycle: six breaths a minute, an easy pace to fall into. */
const BREATH_MS = 10_000
const RIPPLE_MS = 2600

interface Ripple {
  x: number
  y: number
  born: number
}

/**
 * A slow, breathing field of light drawn from the writer's recent moods and the
 * hour. The pointer warms the space beneath it, and a tap sends out a ripple.
 * `variant="ripples"` keeps only the touch response, for use over video.
 */
export default function AuraField({
  variant = 'field',
  className = 'fixed inset-0',
}: {
  variant?: 'field' | 'ripples'
  className?: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduced = useReducedMotion()
  const echoes = useRitualStore((s) => s.pastEchoes)
  const moodKey = useMemo(
    () =>
      [...echoes]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 4)
        .map((e) => e.semanticColor)
        .join('|'),
    [echoes],
  )
  const palette = useMemo(
    () => auraPalette(moodKey ? moodKey.split('|') : [], new Date().getHours()),
    [moodKey],
  )
  const glows = useRef<HSL[]>(palette)
  useEffect(() => {
    glows.current = palette
  }, [palette])

  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const rand = seededRandom(7)
    const orbits = Array.from({ length: 5 }, () => ({
      x: 0.1 + rand() * 0.8,
      y: 0.1 + rand() * 0.8,
      r: 0.08 + rand() * 0.1,
      speed: 0.6 + rand() * 0.8,
      phase: rand() * Math.PI * 2,
    }))
    const pointer = { x: 0.5, y: 0.45, tx: 0.5, ty: 0.45, active: 0 }
    const ripples: Ripple[] = []
    const energy = skyAt(new Date().getHours()).energy
    let frame = 0

    const resize = () => {
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * RESOLUTION))
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * RESOLUTION))
    }

    const draw = (now: number) => {
      const { width: w, height: h } = canvas
      const span = Math.max(w, h)
      const breath = Math.sin((now / BREATH_MS) * Math.PI * 2)
      ctx.clearRect(0, 0, w, h)

      pointer.x += (pointer.tx - pointer.x) * 0.035
      pointer.y += (pointer.ty - pointer.y) * 0.035
      pointer.active *= 0.995

      if (variant === 'field') {
        const t = (now / 1000) * 0.05 * energy
        orbits.forEach((orbit, i) => {
          const glow = glows.current[i % glows.current.length]
          const cx = (orbit.x + Math.cos(t * orbit.speed + orbit.phase) * orbit.r) * w
          const cy = (orbit.y + Math.sin(t * orbit.speed * 0.8 + orbit.phase) * orbit.r) * h
          // Lights lean a little towards the pointer, as if listening.
          const x = cx + (pointer.x * w - cx) * 0.06
          const y = cy + (pointer.y * h - cy) * 0.06
          const radius = span * (0.42 + 0.04 * breath) * (i === 4 ? 0.8 : 1)
          const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
          gradient.addColorStop(0, hsla(glow, 0.55))
          gradient.addColorStop(1, hsla(glow, 0))
          ctx.fillStyle = gradient
          ctx.fillRect(0, 0, w, h)
        })
      }

      const warm = variant === 'field' ? glows.current[glows.current.length - 1] : null
      if (pointer.active > 0.02) {
        const x = pointer.x * w
        const y = pointer.y * h
        const radius = span * 0.22
        const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius)
        const alpha = pointer.active * (warm ? 0.5 : 0.18)
        gradient.addColorStop(
          0,
          warm ? hsla({ ...warm, l: 88 }, alpha) : `rgba(255,255,255,${alpha})`,
        )
        gradient.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, w, h)
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const age = (now - ripples[i].born) / RIPPLE_MS
        if (age >= 1) {
          ripples.splice(i, 1)
          continue
        }
        const eased = 1 - (1 - age) ** 3
        for (const lag of [0, 0.18]) {
          const k = Math.max(0, eased - lag)
          ctx.beginPath()
          ctx.arc(ripples[i].x * w, ripples[i].y * h, span * 0.3 * k, 0, Math.PI * 2)
          ctx.lineWidth = 1.2
          ctx.strokeStyle = warm
            ? hsla({ ...warm, l: 55 }, (1 - age) * 0.35)
            : `rgba(255,255,255,${(1 - age) * 0.45})`
          ctx.stroke()
        }
      }
    }

    const loop = (now: number) => {
      draw(now)
      frame = requestAnimationFrame(loop)
    }
    const start = () => {
      cancelAnimationFrame(frame)
      if (reduced) draw(0)
      else if (!document.hidden) frame = requestAnimationFrame(loop)
    }
    const toLocal = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      return {
        x: (event.clientX - rect.left) / rect.width,
        y: (event.clientY - rect.top) / rect.height,
      }
    }
    const onMove = (event: PointerEvent) => {
      const { x, y } = toLocal(event)
      pointer.tx = x
      pointer.ty = y
      pointer.active = Math.min(1, pointer.active + 0.08)
    }
    const onDown = (event: PointerEvent) => {
      ripples.push({ ...toLocal(event), born: performance.now() })
      if (ripples.length > 6) ripples.shift()
    }
    const onResize = () => {
      resize()
      if (reduced) draw(0)
    }

    resize()
    start()
    window.addEventListener('resize', onResize)
    document.addEventListener('visibilitychange', start)
    if (!reduced) {
      window.addEventListener('pointermove', onMove, { passive: true })
      window.addEventListener('pointerdown', onDown, { passive: true })
    }
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', start)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [reduced, variant])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`no-print pointer-events-none h-full w-full ${className}`}
    />
  )
}
