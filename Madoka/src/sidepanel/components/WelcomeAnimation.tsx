/**
 * WelcomeAnimation — Madoka icon entrance animation
 *
 * Pure Canvas 2D. Zero new dependencies.
 *
 * Staged animation — continuous rotation backbone with layered visual events:
 *  描绘 (0.3–0.8s):   Pointer draws itself stroke-by-stroke, slow rotation starts
 *  上色 (0.8–1.5s):   Outer ring gradient lights up, glow ignites
 *  组装 (1.5–2.2s):   Middle ring + stars fade in, pointer fills with translucent gradient
 *  共振 (2.2–2.8s):   Pointer glow pulses, particles burst, outer ring thickens
 *  爆发 (2.8–3.3s):   Max glow, white flash burst from center
 *  消散 (3.3–3.6s):   Fade-out
 *
 * Tap/click anywhere to skip.
 */
import { useEffect, useRef, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

interface Props {
  onComplete: () => void
}

// ============================================================
// Easing helpers
// ============================================================

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

function easeInQuad(t: number): number {
  return t * t
}

function easeOutExpo(t: number): number {
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

// ============================================================
// Madoka Icon Geometry
// ============================================================

const OUTER_RING_RADIUS = 40
const MIDDLE_RING_RADIUS = 18

const MIDDLE_STARS = [
  { angle: -Math.PI * 0.62, outerR: 4.5, innerR: 1.5 },
  { angle: Math.PI * 0.38, outerR: 3.8, innerR: 1.2 },
]

function fourPointStarVertices(
  cx: number, cy: number, outerR: number, innerR: number,
): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = []
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4 - Math.PI / 2
    const r = i % 2 === 0 ? outerR : innerR
    pts.push({ x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r })
  }
  return pts
}

// ============================================================
// Orbital Particle System
// ============================================================

interface OrbitalParticle {
  theta: number
  radius: number
  baseRadius: number
  angularSpeed: number
  eccentricity: number
  life: number
  brightness: number
  size: number
  isStar: boolean
  active: boolean
  phaseOffset: number
}

const PARTICLE_COUNT = 40

function createOrbitalParticle(index: number, total: number): OrbitalParticle {
  const baseAngle = (index / total) * Math.PI * 2
  const jitter = (Math.random() - 0.5) * 0.3
  const radius = 12 + (index % 5) * 6 + Math.random() * 4
  return {
    theta: baseAngle + jitter,
    radius,
    baseRadius: radius,
    angularSpeed: (0.015 + Math.random() * 0.02) * (index % 2 === 0 ? 1 : -1),
    eccentricity: 0.15 + Math.random() * 0.2,
    life: 0,
    brightness: 0.4 + Math.random() * 0.5,
    size: 0.6 + Math.random() * 1.8,
    isStar: index % 3 === 0,
    active: false,
    phaseOffset: Math.random() * Math.PI * 2,
  }
}

// ============================================================
// Drawing helpers — enriched with gradients & multi-layer glow
// ============================================================

/** Draw a gradient-stroked circle with dual glow layers */
function drawGlowRing(
  ctx: CanvasRenderingContext2D,
  radius: number,
  alpha: number,
  glow: number,
  lineWidth: number,
  gradientStops: Array<[number, string]>,
  dashProgress: number, // 0 = hidden, 1 = fully drawn
): void {
  if (alpha <= 0.01) return

  const grad = ctx.createLinearGradient(-radius, -radius, radius, radius)
  for (const [stop, color] of gradientStops) {
    grad.addColorStop(stop, color)
  }

  // Layer 1: Outer glow (wide, soft)
  ctx.shadowColor = gradientStops[0][1]
  ctx.shadowBlur = (12 + glow * 10)
  ctx.strokeStyle = grad
  ctx.lineWidth = lineWidth + 2
  ctx.globalAlpha = alpha * 0.3
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.stroke()

  // Layer 2: Core line (bright, thin)
  ctx.shadowBlur = (4 + glow * 6)
  ctx.lineWidth = lineWidth
  ctx.globalAlpha = alpha
  if (dashProgress < 1) {
    const circumference = Math.PI * 2 * radius
    const visible = circumference * dashProgress
    ctx.setLineDash([visible, circumference])
    ctx.lineDashOffset = 0
  } else {
    ctx.setLineDash([])
  }
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.stroke()

  ctx.setLineDash([])
  ctx.globalAlpha = 1
}

/** Draw the diamond pointer with gradient fill + stroke + dash draw-in */
function drawPointer(
  ctx: CanvasRenderingContext2D,
  alpha: number,
  glow: number,
  fillAlpha: number, // 0 = wireframe only, 1 = full fill
  dashProgress: number, // 0 = hidden, 1 = fully drawn
): void {
  if (alpha <= 0.01) return

  const pointerAngle = -Math.PI * 0.22
  const halfLength = 30
  const maxWidth = 9
  const centerHole = 3.5

  const cos = Math.cos(pointerAngle)
  const sin = Math.sin(pointerAngle)
  const px = -sin
  const py = cos

  const nwX = cos * halfLength
  const nwY = sin * halfLength
  const seX = -cos * halfLength
  const seY = -sin * halfLength

  // Path for reuse
  const path = () => {
    ctx.beginPath()
    ctx.moveTo(nwX, nwY)
    ctx.lineTo(px * maxWidth, py * maxWidth)
    ctx.lineTo(seX, seY)
    ctx.lineTo(-px * maxWidth, -py * maxWidth)
    ctx.closePath()
  }

  // Dash setup
  const totalLen = halfLength * 2 + maxWidth * 4
  if (dashProgress < 1) {
    const visible = totalLen * dashProgress
    ctx.setLineDash([visible, totalLen])
  } else {
    ctx.setLineDash([])
  }

  // Fill — translucent gradient (appears during 组装 phase)
  if (fillAlpha > 0.01) {
    const fillGrad = ctx.createLinearGradient(nwX, nwY, seX, seY)
    fillGrad.addColorStop(0, `rgba(59, 130, 246, ${fillAlpha * 0.15})`)
    fillGrad.addColorStop(0.5, `rgba(96, 165, 250, ${fillAlpha * 0.25})`)
    fillGrad.addColorStop(1, `rgba(59, 130, 246, ${fillAlpha * 0.15})`)
    ctx.shadowBlur = 0
    ctx.fillStyle = fillGrad
    path()
    ctx.fill()
  }

  // Stroke — outer glow layer
  const strokeGrad = ctx.createLinearGradient(nwX, nwY, seX, seY)
  strokeGrad.addColorStop(0, `rgba(96, 165, 250, ${alpha})`)
  strokeGrad.addColorStop(0.5, `rgba(191, 219, 254, ${alpha})`)
  strokeGrad.addColorStop(1, `rgba(96, 165, 250, ${alpha})`)

  ctx.shadowColor = `rgba(59, 130, 246, ${glow * 0.5})`
  ctx.shadowBlur = (8 + glow * 8)
  ctx.strokeStyle = strokeGrad
  ctx.lineWidth = 1.8
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  path()
  ctx.stroke()

  ctx.setLineDash([])

  // Central hole
  ctx.shadowBlur = 0
  ctx.beginPath()
  ctx.arc(0, 0, centerHole, 0, Math.PI * 2)
  ctx.fillStyle = '#08080c'
  ctx.fill()

  // Hole ring accent
  ctx.beginPath()
  ctx.arc(0, 0, centerHole, 0, Math.PI * 2)
  ctx.strokeStyle = `rgba(147, 197, 253, ${alpha * 0.3})`
  ctx.lineWidth = 0.8
  ctx.stroke()
}

/** Draw a four-point star with white center + blue edge glow */
function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number, cy: number,
  outerR: number, innerR: number,
  alpha: number, glow: number,
): void {
  if (alpha <= 0.01) return

  const pts = fourPointStarVertices(cx, cy, outerR, innerR)

  // Outer glow
  ctx.save()
  ctx.shadowColor = `rgba(96, 165, 250, ${glow * 0.5})`
  ctx.shadowBlur = 6 * glow
  ctx.fillStyle = `rgba(147, 197, 253, ${alpha})`
  ctx.beginPath()
  ctx.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
  ctx.closePath()
  ctx.fill()

  // White center highlight
  ctx.shadowBlur = 0
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.6})`
  ctx.beginPath()
  ctx.arc(cx, cy, innerR * 0.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

// ============================================================
// Component
// ============================================================

// Phase boundaries (ms)
const P_FADE_END = 300
const P_DRAW_END = 800
const P_COLOR_END = 1500
const P_ASSEMBLE_END = 2200
const P_RESONATE_END = 2800
const P_BURST_END = 3300
const TOTAL_MS = 3600

export function WelcomeAnimation({ onComplete }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const finishRef = useRef<() => void>(() => {})
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')!
    let animId = 0
    let startTime: number | null = null
    let completed = false

    function finish() {
      if (completed) return
      completed = true
      cancelAnimationFrame(animId)
      clearTimeout(safetyTimer)
      setVisible(false)
    }

    finishRef.current = finish
    const safetyTimer = setTimeout(finish, 4000)

    function dpr(): number { return window.devicePixelRatio || 1 }

    function resize() {
      if (!canvas) return
      const p = canvas.parentElement!
      const r = dpr()
      canvas.width = p.clientWidth * r
      canvas.height = p.clientHeight * r
    }

    resize()
    window.addEventListener('resize', resize)

    const particles: OrbitalParticle[] = []
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      particles.push(createOrbitalParticle(i, PARTICLE_COUNT))
    }

    let lightAngle = 0

    function frame(ts: number) {
      if (!startTime) startTime = ts
      const elapsed = ts - startTime
      const r = dpr()
      const cw = canvas!.width / r
      const ch = canvas!.height / r
      ctx.setTransform(r, 0, 0, r, 0, 0)

      const cx = cw / 2
      const cy = ch / 2
      const baseScale = Math.min(cw, ch) / 200

      ctx.clearRect(0, 0, cw, ch)
      ctx.fillStyle = '#08080c'
      ctx.fillRect(0, 0, cw, ch)

      // ---- Phase timing ----
      const phFade     = clamp(elapsed / P_FADE_END, 0, 1)                           // 0–0.3s
      const phDraw     = clamp((elapsed - P_FADE_END) / (P_DRAW_END - P_FADE_END), 0, 1)     // 0.3–0.8s
      const phColor    = clamp((elapsed - P_DRAW_END) / (P_COLOR_END - P_DRAW_END), 0, 1)    // 0.8–1.5s
      const phAssemble = clamp((elapsed - P_COLOR_END) / (P_ASSEMBLE_END - P_COLOR_END), 0, 1) // 1.5–2.2s
      const phResonate = clamp((elapsed - P_ASSEMBLE_END) / (P_RESONATE_END - P_ASSEMBLE_END), 0, 1) // 2.2–2.8s
      const phBurst    = clamp((elapsed - P_RESONATE_END) / (P_BURST_END - P_RESONATE_END), 0, 1) // 2.8–3.3s
      const phOut      = clamp((elapsed - P_BURST_END) / (TOTAL_MS - P_BURST_END), 0, 1)    // 3.3–3.6s

      // Global rotation progress (continuous acceleration 0→1)
      const globalT = clamp(elapsed / P_BURST_END, 0, 1)

      // ---- Scale: continuous growth ----
      const scaleFade = easeOutExpo(phFade) * 0.3
      const scaleAccel = 0.3 + easeInQuad(clamp((elapsed - P_FADE_END) / (P_BURST_END - P_FADE_END), 0, 1)) * 0.7
      const scaleBase = scaleFade + (scaleAccel - scaleFade) * clamp(elapsed / P_BURST_END, 0, 1)
      // Burst expansion
      const scaleBurst = easeInQuad(phBurst) * 0.6
      const currentScale = scaleBase + scaleBurst

      // ---- Rotation: continuous acceleration ----
      const outerRotation = -easeInQuad(globalT) * Math.PI * 4.0
      const innerRotation = easeInQuad(globalT) * Math.PI * 8.0
      const middleRotation = -easeInQuad(globalT) * Math.PI * 5.0

      // ---- Per-element visibility / effects ----

      // Pointer dash draw-in (描绘 phase)
      const pointerDraw = clamp(phFade + phDraw * 0.5 + phColor * 0.5, 0, 1)
      // Pointer fill (组装 phase)
      const pointerFill = easeOutCubic(phAssemble)
      // Pointer glow pulse (共振 phase)
      const pointerPulse = phResonate > 0
        ? 1.0 + Math.sin(phResonate * Math.PI * 4) * 0.3 * phResonate
        : 1.0

      // Outer ring gradient color intensity (上色 phase)
      const ringColorT = easeOutCubic(phColor)
      // Outer ring dash draw-in
      const ringDraw = clamp(phColor, 0, 1)
      // Outer ring thickness pulse (共振 phase)
      const ringThickPulse = phResonate > 0
        ? 1.0 + Math.sin(phResonate * Math.PI * 3) * 0.3 * phResonate
        : 1.0

      // Middle ring + stars alpha (组装 phase)
      const middleAlpha = easeOutCubic(phAssemble)

      // Overall glow
      const baseGlow = clamp(globalT * 1.5, 0, 1)
      const burstGlow = easeInQuad(phBurst) * 2.0
      const glowIntensity = baseGlow + burstGlow

      // Overall alpha
      let alpha = easeOutExpo(phFade)
      if (phOut > 0) alpha *= 1 - easeInOutCubic(phOut)

      // Brightness boost during burst
      const brightnessBoost = phBurst > 0 ? 1.0 + easeInQuad(phBurst) * 1.5 : 1.0

      ctx.globalAlpha = alpha

      // ---- Directional ambient light ----
      lightAngle += 0.012
      const lightGrad = ctx.createRadialGradient(
        cx + Math.cos(lightAngle) * 15 * baseScale,
        cy + Math.sin(lightAngle) * 15 * baseScale,
        0, cx, cy, 60 * baseScale,
      )
      lightGrad.addColorStop(0, `rgba(96, 165, 250, ${0.02 * glowIntensity * brightnessBoost})`)
      lightGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.fillStyle = lightGrad
      ctx.fillRect(0, 0, cw, ch)

      // ==== OUTER RING ====
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(outerRotation)
      ctx.scale(currentScale * baseScale, currentScale * baseScale)

      const ringAlpha = clamp(ringColorT + phFade * 0.3, 0, 1) * brightnessBoost
      const ringGradStops: Array<[number, string]> = [
        [0, `rgba(30, 64, 175, ${ringAlpha})`],        // deep blue
        [0.3, `rgba(59, 130, 246, ${ringAlpha})`],     // medium blue
        [0.6, `rgba(96, 165, 250, ${ringAlpha})`],     // bright blue
        [1, `rgba(34, 211, 238, ${ringAlpha * 0.8})`], // cyan accent
      ]

      drawGlowRing(
        ctx,
        OUTER_RING_RADIUS,
        ringAlpha,
        glowIntensity,
        2.8 * ringThickPulse,
        ringGradStops,
        ringDraw,
      )

      // Inner accent ring (thinner, lighter)
      const accentAlpha = ringAlpha * 0.35
      const accentStops: Array<[number, string]> = [
        [0, `rgba(147, 197, 253, ${accentAlpha})`],
        [1, `rgba(96, 165, 250, ${accentAlpha})`],
      ]
      drawGlowRing(ctx, OUTER_RING_RADIUS - 3, accentAlpha, glowIntensity * 0.5, 1.0, accentStops, 1)

      ctx.restore()

      // ==== POINTER (diamond) ====
      ctx.save()
      ctx.translate(cx, cy)
      ctx.rotate(innerRotation)
      ctx.scale(currentScale * baseScale, currentScale * baseScale)

      const pAlpha = clamp(phFade + phDraw * 0.5, 0, 1) * brightnessBoost
      const pGlow = glowIntensity * pointerPulse
      drawPointer(ctx, pAlpha, pGlow, pointerFill, pointerDraw)

      ctx.restore()

      // ==== MIDDLE RING + STARS ====
      if (middleAlpha > 0.01) {
        ctx.save()
        ctx.translate(cx, cy)
        ctx.rotate(middleRotation)
        ctx.scale(currentScale * baseScale, currentScale * baseScale)

        const mAlpha = middleAlpha * brightnessBoost
        const mGradStops: Array<[number, string]> = [
          [0, `rgba(59, 130, 246, ${mAlpha})`],
          [0.5, `rgba(139, 92, 246, ${mAlpha * 0.8})`], // purple accent
          [1, `rgba(96, 165, 250, ${mAlpha})`],
        ]

        drawGlowRing(ctx, MIDDLE_RING_RADIUS, mAlpha, glowIntensity * 0.7, 1.5, mGradStops, 1)

        for (const s of MIDDLE_STARS) {
          const sx = Math.cos(s.angle) * MIDDLE_RING_RADIUS
          const sy = Math.sin(s.angle) * MIDDLE_RING_RADIUS
          drawStar(ctx, sx, sy, s.outerR, s.innerR, mAlpha, glowIntensity)
        }

        ctx.restore()
      }

      // ==== ORBITAL PARTICLES (共振 phase) ====
      if (phResonate > 0) {
        const spawnT = easeOutCubic(clamp(phResonate / 0.3, 0, 1))
        const fadeOut = 1 - easeInQuad(phBurst)

        for (const p of particles) {
          if (!p.active && spawnT > 0 && Math.random() < 0.08) {
            p.active = true
            p.life = 1
          }

          if (!p.active || p.life <= 0) continue

          p.theta += p.angularSpeed * (1 + phResonate * 3)
          const decay = phBurst > 0 ? 0.025 : 0.005
          p.life = clamp(p.life - decay, 0, 1)
          p.radius = p.baseRadius * (0.4 + 0.6 * p.life)

          const wobble = Math.sin(p.theta * 2 + p.phaseOffset) * p.eccentricity
          const orbitR = p.radius * (1 + wobble)
          const px = Math.cos(p.theta) * orbitR
          const py = Math.sin(p.theta) * orbitR

          const screenX = cx + px * currentScale * baseScale
          const screenY = cy + py * currentScale * baseScale
          const screenSize = p.size * currentScale * baseScale * (0.5 + 0.5 * p.life)
          const pAlpha = p.life * p.brightness * fadeOut * brightnessBoost

          if (p.isStar && screenSize > 0.4) {
            drawStar(
              ctx, screenX, screenY,
              screenSize * 1.4, screenSize * 0.35,
              pAlpha * 0.7, glowIntensity * p.life,
            )
          } else {
            ctx.save()
            ctx.shadowColor = `rgba(147, 197, 253, ${pAlpha * 0.5})`
            ctx.shadowBlur = 2.5 * glowIntensity
            ctx.fillStyle = `rgba(191, 219, 254, ${pAlpha})`
            ctx.beginPath()
            ctx.arc(screenX, screenY, screenSize, 0, Math.PI * 2)
            ctx.fill()
            ctx.restore()
          }
        }
      }

      // ==== CLIMAX FLASH (爆发 phase) ====
      if (phBurst > 0.2) {
        const flashT = clamp((phBurst - 0.2) / 0.8, 0, 1)
        const flashAlpha = easeInOutCubic(flashT) * (1 - phOut) * 0.9
        const flashRadius = (50 + easeInQuad(flashT) * 250) * baseScale
        const flashGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, flashRadius)
        flashGrad.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha})`)
        flashGrad.addColorStop(0.15, `rgba(191, 219, 254, ${flashAlpha * 0.6})`)
        flashGrad.addColorStop(0.4, `rgba(96, 165, 250, ${flashAlpha * 0.25})`)
        flashGrad.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = flashGrad
        ctx.fillRect(0, 0, cw, ch)
      }

      // ==== VIGNETTE ====
      const vg = ctx.createRadialGradient(cx, cy, cw * 0.2, cx, cy, cw * 0.7)
      vg.addColorStop(0, 'rgba(0,0,0,0)')
      vg.addColorStop(1, 'rgba(0,0,0,0.5)')
      ctx.fillStyle = vg
      ctx.fillRect(0, 0, cw, ch)

      ctx.globalAlpha = 1

      if (elapsed < TOTAL_MS + 200 && !completed) {
        animId = requestAnimationFrame(frame)
      } else {
        finish()
      }
    }

    animId = requestAnimationFrame(frame)

    return () => {
      completed = true
      cancelAnimationFrame(animId)
      clearTimeout(safetyTimer)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <AnimatePresence onExitComplete={() => onComplete()}>
      {visible && (
        <motion.div
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 100,
            cursor: 'pointer',
          }}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          onClick={() => finishRef.current?.()}
        >
          <canvas
            ref={canvasRef}
            style={{
              display: 'block',
              width: '100%',
              height: '100%',
              background: '#08080c',
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
