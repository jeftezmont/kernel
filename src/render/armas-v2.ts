// KERNEL — Weapon VFX v2 (visual design: Bez, 2026-11-20)
// Drop-in drawing helpers for src/render/arena.ts.
// Simulation owns events, collisions and timings; this module only draws.
import { VFX_TUNING, KATANA_TUNING, IMPLANT_TUNING, WEAPON_UPGRADES, TAU, type WeaponModId } from "../data/catalog"
import { WEAPON_SKINS, equippedCosmetic, type CosmeticSave } from "../data/cosmetics"
import { drawGamePilot, weaponSkinInk } from "./cosmetic-visuals"
import type { Game } from "../game/sim"
import { drawDiscoPrisma, drawModPrismaBounce } from "./prisma-vfx"

const CYAN = "#00f0ff"
const PINK = "#ff347b"
const GOLD = "#ffb800"
const PELLET = "#ffba45"
const ORANGE = "#ff7a2a"
const HOT = "#fff4c8"
let shadowScale = 1
// Prompt 21: on touch, enemy bullets are bigger and outlined so they read on a phone.
let foeShotScale = 1
export function setVfxQuality(tactile: boolean) {
  // Layered neon strokes still glow on touch without a bitmap blur per stroke.
  shadowScale = tactile ? VFX_TUNING.mobileShadowScale : 1
  foeShotScale = tactile ? 1.4 : 1
}

type Point = { x: number; y: number }
type ShotLike = Point & {
  vx: number
  vy: number
  foe?: boolean
  type: string
  trail: Point[]
  life?: number
  bounced?: number
  prisma?: number
  weaponMod?: WeaponModId
  duration?: number
  overclocked?: boolean
}
type FxLike = Point & {
  type: string
  color: string
  t: number
  life: number
  vx: number
  vy: number
  label: string
  path?: Point[]
  overclocked?: boolean
}
type GameLike = {
  p: Point
  aim: number
  time: number
  inv: number
  weapon: number
  heat: number
  vent: number
  hot?: boolean
  shots: ShotLike[]
  fx: FxLike[]
  control?: string
  tactile?: boolean
  save?: CosmeticSave
}

export const isOverclock = (g: { heat: number; vent: number; hot?: boolean }) =>
  g.hot ?? (g.heat >= IMPLANT_TUNING.heat.overclockAt && g.vent <= 0)

export const mobileCount = (n: number, tactile = false) =>
  Math.max(1, Math.round(tactile ? n * VFX_TUNING.mobileCountScale : n))

/** Layered neon stroke: soft halo + color body + hot core. Uses lighter + shadowBlur. */
export function neonPath(
  c: CanvasRenderingContext2D,
  color: string,
  width: number,
  draw: () => void,
  core = true,
) {
  c.save()
  c.globalCompositeOperation = "lighter"
  c.lineJoin = "round"
  c.lineCap = "round"
  c.strokeStyle = color
  c.shadowColor = color
  c.shadowBlur = Math.max(8, width * 5) * shadowScale
  c.lineWidth = width * 2.4
  const opacity = c.globalAlpha
  c.globalAlpha = opacity * 0.4
  draw()
  c.stroke()
  c.shadowBlur = 0
  c.globalAlpha = opacity
  c.lineWidth = width
  draw()
  c.stroke()
  if (core) {
    c.strokeStyle = "#ffffff"
    c.lineWidth = Math.max(0.8, width * 0.35)
    c.globalAlpha = opacity * 0.85
    draw()
    c.stroke()
  }
  c.restore()
}

export function hazWidthOf(overclock: boolean) {
  return overclock ? KATANA_TUNING.waveWidthScaleOverclock : 1
}

/** Player ship + weapon silhouette in hand. Call after translating to the player is NOT required; this does its own transform. */
export function drawPlayerAndWeapon(
  c: CanvasRenderingContext2D,
  g: GameLike,
) {
  const oc = isOverclock(g)
  c.save()
  c.translate(g.p.x, g.p.y)
  c.rotate(g.aim)
  c.globalAlpha =
    g.inv > 0 ? 0.55 + Math.abs(Math.sin(g.time * 30)) * 0.45 : 1
  drawGamePilot(c, g, oc)
  drawWeaponInHand(c, g.weapon, g.time, oc, equippedCosmetic(g.save, "skin"))
  c.beginPath()
  c.arc(0, 0, 3, 0, TAU)
  c.lineWidth = 2
  c.strokeStyle = "#fff"
  c.stroke()
  c.restore()
}

export function drawWeaponInHand(
  c: CanvasRenderingContext2D,
  weapon: number,
  time: number,
  overclock = false,
  equippedSkin?: string,
) {
  const skin = equippedSkin === WEAPON_SKINS[weapon] ? equippedSkin : undefined
  const skinColor = weaponSkinInk(skin, time)
  c.save()
  c.lineJoin = "round"
  c.lineCap = "round"
  if (weapon === 0) {
    // Plasma disc emitter at the nose
    c.translate(22, 0)
    if (skin === "disco-prisma") {
      c.scale(0.58, 0.58)
      drawDiscoPrisma(c, { x: 0, y: 0 }, time, { tactile: shadowScale === 0 })
      c.restore()
      return
    }
    neonPath(c, CYAN, 1.6, () => {
      c.beginPath()
      c.arc(0, 0, 7, 0, TAU)
    })
    c.rotate(time * 13)
    neonPath(c, CYAN, 1.3, () => {
      c.beginPath()
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3
        c.moveTo(Math.cos(a) * 3, Math.sin(a) * 3)
        c.lineTo(Math.cos(a) * 7.5, Math.sin(a) * 7.5)
      }
    }, false)
  } else if (weapon === 1) {
    // Thermal katana blade
    const col = skinColor ?? (overclock ? PINK : GOLD)
    neonPath(c, col, 2.2, () => {
      c.beginPath()
      c.moveTo(14, -2)
      c.lineTo(46, -1)
      c.lineTo(50, 0)
      c.lineTo(46, 1)
      c.lineTo(14, 2)
    })
    c.strokeStyle = ORANGE
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(16, 0)
    c.lineTo(44, 0)
    c.stroke()
    // guard
    c.strokeStyle = col
    c.lineWidth = 2
    c.beginPath()
    c.moveTo(14, -5)
    c.lineTo(14, 5)
    c.stroke()
  } else if (weapon === 2) {
    // Glitch shotgun — short double barrel
    const col = skinColor ?? PELLET
    neonPath(c, col, 1.8, () => {
      c.beginPath()
      c.moveTo(12, -5)
      c.lineTo(30, -5)
      c.moveTo(12, 5)
      c.lineTo(30, 5)
      c.moveTo(12, -8)
      c.lineTo(12, 8)
    }, false)
    if (overclock) {
      c.strokeStyle = PINK
      c.globalAlpha = 0.7
      c.beginPath()
      c.moveTo(12, -5)
      c.lineTo(30, -5)
      c.stroke()
    }
  } else {
    // Ricochet rail — long twin rails
    neonPath(c, skinColor ?? CYAN, 1.6, () => {
      c.beginPath()
      c.moveTo(14, -3)
      c.lineTo(44, -3)
      c.moveTo(14, 3)
      c.lineTo(44, 3)
      c.moveTo(14, -5)
      c.lineTo(14, 5)
    }, false)
    c.fillStyle = "#fff"
    c.fillRect(42, -1.5, 4, 3)
  }
  c.restore()
}

export function drawShotsV2(
  c: CanvasRenderingContext2D,
  g: GameLike,
  layer?: "player" | "foe",
) {
  const oc = isOverclock(g)
  const skin = equippedCosmetic(g.save, "skin")
  for (const s of g.shots) {
    if (s.foe) {
      if (layer !== "player") drawFoeShot(c, s)
      continue
    }
    if (layer === "foe") continue
    if (s.type === "disc" && skin === "disco-prisma") {
      drawDiscoPrisma(c, s, g.time, { tactile: g.tactile, intense: s.weaponMod === "prisma", colorIndex: s.prisma })
    } else if (s.type === "disc") drawDisc(c, s, g.time, oc)
    else if (s.type === "pellet") drawPellet(c, s, g.time, oc,
      skin === "carga-iris" ? weaponSkinInk(skin, g.time, Math.atan2(s.vy, s.vx) * 340) : undefined)
    else if (s.type === "haz") drawKatanaHaz(c, s, !!g.tactile,
      skin === "filo-espectro" ? weaponSkinInk(skin, g.time) : undefined)
    else if (s.type === "rail" || s.type === "beam") drawRailBolt(c, s, oc,
      skin === "riel-aurora" ? weaponSkinInk(skin, g.time) : undefined)
    else drawDefaultBolt(c, s, oc)
  }
}

function ribbon(
  c: CanvasRenderingContext2D,
  pts: Point[],
  x: number,
  y: number,
  color: string,
  width: number,
) {
  if (!pts.length) return
  c.save()
  c.globalCompositeOperation = "lighter"
  c.lineCap = "round"
  c.lineJoin = "round"
  c.strokeStyle = color
  // The additive layers keep the ribbon bright without a shadow pass per segment.
  for (let i = 0; i < pts.length; i++) {
    const a = (i + 1) / pts.length, next = pts[i + 1]
    c.globalAlpha = a * 0.85
    c.lineWidth = width * a
    c.beginPath()
    c.moveTo(pts[i].x, pts[i].y)
    c.lineTo(next?.x ?? x, next?.y ?? y)
    c.stroke()
  }
  c.restore()
}

function drawDisc(
  c: CanvasRenderingContext2D,
  s: ShotLike,
  time: number,
  oc: boolean,
) {
  const color = s.prisma === undefined ? CYAN : WEAPON_UPGRADES.prisma.colors[s.prisma]
  ribbon(c, s.trail, s.x, s.y, color, oc ? 8 : 5.5)
  c.save()
  c.globalCompositeOperation = "lighter"
  c.translate(s.x, s.y)
  c.shadowColor = color
  c.shadowBlur = (oc ? 22 : 16) * shadowScale
  c.strokeStyle = color
  c.lineWidth = 3.2
  c.beginPath()
  c.arc(0, 0, 12, 0, TAU)
  c.stroke()
  c.rotate(time * 13)
  c.lineWidth = 2
  for (let i = 0; i < 3; i++) {
    const a = (i * TAU) / 3
    c.beginPath()
    c.moveTo(Math.cos(a) * 4, Math.sin(a) * 4)
    c.lineTo(Math.cos(a) * 11, Math.sin(a) * 11)
    c.stroke()
  }
  c.shadowBlur = 0
  c.strokeStyle = "#fff"
  c.lineWidth = 1.2
  c.beginPath()
  c.arc(0, 0, 5, 0, TAU)
  c.stroke()
  if (oc) {
    c.strokeStyle = PINK
    c.globalAlpha = 0.55
    c.beginPath()
    c.arc(VFX_TUNING.rgbSplit, -1, 12, 0, TAU)
    c.stroke()
    c.strokeStyle = CYAN
    c.beginPath()
    c.arc(-VFX_TUNING.rgbSplit, 1, 12, 0, TAU)
    c.stroke()
  }
  c.restore()
}

function drawPellet(
  c: CanvasRenderingContext2D,
  s: ShotLike,
  time: number,
  oc: boolean,
  color = PELLET,
) {
  const ang = Math.atan2(s.vy, s.vx)
  const len = 11
  const frame = Math.floor(time * 60)
  const seed = Math.sin(Math.floor(s.vy) + frame * 127.1)
  const glitch = (frame + Math.floor(Math.abs(s.vy))) % VFX_TUNING.pelletGlitchFrames === 0
  const jx = glitch ? VFX_TUNING.rgbSplit * Math.sign(seed) : 0
  const jy = glitch ? VFX_TUNING.rgbSplit * seed : 0
  const x = s.x + jx,
    y = s.y + jy
  const tx = x - Math.cos(ang) * len,
    ty = y - Math.sin(ang) * len
  const split = oc || glitch
  if (split) {
    c.save()
    c.globalCompositeOperation = "lighter"
    c.strokeStyle = PINK
    c.lineWidth = 2
    c.globalAlpha = 0.7
    c.beginPath()
    c.moveTo(tx + VFX_TUNING.rgbSplit, ty)
    c.lineTo(x + VFX_TUNING.rgbSplit, y)
    c.stroke()
    c.strokeStyle = CYAN
    c.beginPath()
    c.moveTo(tx - VFX_TUNING.rgbSplit, ty)
    c.lineTo(x - VFX_TUNING.rgbSplit, y)
    c.stroke()
    c.restore()
  }
  ribbon(c, s.trail, x, y, color, 3.2)
  neonPath(c, color, 2.2, () => {
    c.beginPath()
    c.moveTo(tx, ty)
    c.lineTo(x, y)
  })
}

function drawRailBolt(
  c: CanvasRenderingContext2D,
  s: ShotLike,
  oc: boolean,
  color = CYAN,
) {
  // Fast bolt is also drawn as a short core streak; lingering beam is fx type "beam".
  const ang = Math.atan2(s.vy, s.vx)
  const len = 28
  const x = s.x - Math.cos(ang) * len, y = s.y - Math.sin(ang) * len
  if (oc) drawSplit(c, x, y, s.x, s.y)
  ribbon(c, s.trail, s.x, s.y, color, oc ? 3.4 : 2.6)
  neonPath(c, color, oc ? 3.4 : 2.6, () => {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(s.x, s.y)
  })
}

function drawDefaultBolt(
  c: CanvasRenderingContext2D,
  s: ShotLike,
  oc: boolean,
) {
  const col = CYAN
  if (s.trail.length)
    ribbon(c, s.trail, s.x, s.y, col, oc ? 4 : 3)
  if (oc) drawSplit(c, s.x - s.vx * 0.02, s.y - s.vy * 0.02, s.x, s.y)
  neonPath(c, col, 2.2, () => {
    c.beginPath()
    c.arc(s.x, s.y, 3, 0, TAU)
  })
}

function drawSplit(c: CanvasRenderingContext2D, x: number, y: number, x2: number, y2: number) {
  const offset = VFX_TUNING.rgbSplit
  c.save()
  c.globalCompositeOperation = "lighter"
  c.globalAlpha = 0.55
  c.lineWidth = 1.5
  c.strokeStyle = PINK
  c.beginPath()
  c.moveTo(x + offset, y)
  c.lineTo(x2 + offset, y2)
  c.stroke()
  c.strokeStyle = CYAN
  c.beginPath()
  c.moveTo(x - offset, y)
  c.lineTo(x2 - offset, y2)
  c.stroke()
  c.restore()
}

function drawFoeShot(c: CanvasRenderingContext2D, s: ShotLike) {
  const frost = s.type === "ice-shard"
  const color = frost ? "#91ddff" : PINK
  const k = foeShotScale
  c.save()
  c.beginPath()
  if (frost) {
    c.moveTo(s.x, s.y - 6 * k)
    c.lineTo(s.x + 4 * k, s.y)
    c.lineTo(s.x, s.y + 6 * k)
    c.lineTo(s.x - 4 * k, s.y)
    c.closePath()
  } else c.arc(s.x, s.y, 4.5 * k, 0, TAU)
  if (k > 1) {
    // Dark rim under the neon so bullets separate from the floor grid.
    c.strokeStyle = "#05070b"
    c.lineWidth = 3 * k + 3
    c.stroke()
  }
  c.shadowColor = color
  c.shadowBlur = 10 * shadowScale
  c.strokeStyle = color
  c.lineWidth = 3 * k
  c.stroke()
  c.shadowBlur = 0
  c.fillStyle = "#fff"
  c.fillRect(s.x - 1.5 * k, s.y - 1.5 * k, 3 * k, 3 * k)
  c.restore()
}

export function drawFxV2(c: CanvasRenderingContext2D, g: GameLike) {
  const oc = isOverclock(g)
  const skin = equippedCosmetic(g.save, "skin")
  for (const f of g.fx) {
    c.save()
    c.globalAlpha = Math.max(0, f.t / f.life)
    if (f.type === "slash") drawKatanaSlash(c, f, f.overclocked ?? oc, skin === "filo-espectro" ? g.time : undefined)
    else if (f.type === "muzzle") drawMuzzle(c, f)
    else if (f.type === "beam") drawRailBeam(c, f, f.overclocked ?? oc, skin === "riel-aurora" ? g.time : undefined)
    else if (f.type === "blink") drawBlinkFlash(c, f)
    else if (f.type === "ember") drawEmber(c, f)
    else if (f.type === "pixel") drawPixel(c, f)
    else if (f.type === "prismaBounce")
      drawModPrismaBounce(c, f.x, f.y, Number(f.label), 1 - f.t / f.life, { tactile: g.tactile, intense: skin === "disco-prisma" })
    else if (f.type === "spark") {
      c.globalCompositeOperation = "lighter"
      c.strokeStyle = f.color
      c.lineWidth = 2
      c.beginPath()
      c.moveTo(f.x, f.y)
      c.lineTo(f.x - f.vx * 0.034, f.y - f.vy * 0.034)
      c.stroke()
    } else if (f.type === "ring" || f.type === "emp") {
      const age = 1 - f.t / f.life
      c.strokeStyle = f.color
      c.lineWidth = 2
      c.beginPath()
      c.arc(f.x, f.y, 5 + age * (f.type === "emp" ? 750 : 65) * (Number(f.label) || 1), 0, TAU)
      c.stroke()
    } else if (f.type === "text") {
      c.fillStyle = f.color
      c.font = '14px "IBM Plex Mono", monospace'
      c.textAlign = "center"
      c.fillText(f.label, f.x, f.y - 18)
    }
    c.restore()
  }
  c.globalAlpha = 1
}

/** Crescent slash at the player, 120 ms, bright edge + fading afterimage tail. */
export function drawKatanaSlash(
  c: CanvasRenderingContext2D,
  f: FxLike,
  overclock = false,
  skinTime?: number,
) {
  const a = parseFloat(f.label) || 0
  const age = 1 - f.t / f.life
  const span = overclock ? 1.8 : 1.15
  const r0 = 58
  const r1 = 58 + age * 38
  c.save()
  c.globalCompositeOperation = "lighter"
  c.lineCap = "round"
  // Afterimage tail: two fading wider arcs behind the leading edge
  for (let i = 3; i >= 0; i--) {
    const k = i / 3
    const r = r0 + (r1 - r0) * (1 - k * 0.35) - k * 8
    const spanI = span * (1 - k * 0.12)
    c.strokeStyle = i === 0 ? HOT : i === 1 ? GOLD : ORANGE
    if (skinTime !== undefined) {
      const edge = c.createLinearGradient(f.x - r, f.y - r, f.x + r, f.y + r)
      for (let stop = 0; stop < 3; stop++) edge.addColorStop(stop / 2, weaponSkinInk("filo-espectro", skinTime, stop * 80 + i * 30)!)
      c.strokeStyle = edge
    }
    c.shadowColor = i === 0 ? "#fff" : PINK
    c.shadowBlur = (i === 0 ? 18 : 12) * shadowScale
    c.globalAlpha = (1 - age) * (0.25 + 0.75 * (1 - k))
    c.lineWidth = (overclock ? 8 : 5.5) * (1 - k * 0.45)
    c.beginPath()
    c.arc(f.x, f.y, r, a - spanI, a + spanI)
    c.stroke()
  }
  // White edge flash (hit hook can boost this via label suffix or color)
  if (f.color === "#ffffff" || f.label.endsWith("|hit")) {
    c.globalAlpha = 0.9 * (1 - age)
    c.strokeStyle = "#fff"
    c.lineWidth = 2
    c.shadowBlur = 10 * shadowScale
    c.beginPath()
    c.arc(f.x, f.y, r1 + 2, a - span, a + span)
    c.stroke()
  }
  c.restore()
}

export function drawKatanaHaz(
  c: CanvasRenderingContext2D,
  s: ShotLike,
  tactile = false,
  skinColor?: string,
) {
  const overclock = !!s.overclocked
  const a = Math.atan2(s.vy, s.vx)
  const fade = Math.max(0, (s.life ?? 0) / (s.duration ?? 1))
  const age = 1 - fade
  const w = hazWidthOf(overclock)
  const radius = 36 * w + age * 16 * w
  const span = Math.asin(Math.min(1, KATANA_TUNING.waveHalfWidth * w / radius))
  // The bright leading edge follows the simulated wave, including its wall/shield stop.
  const cx = s.x - Math.cos(a) * radius
  const cy = s.y - Math.sin(a) * radius

  c.save()
  c.globalCompositeOperation = "lighter"
  c.lineCap = "round"
  c.globalAlpha = fade

  // Pink / orange glow halo
  c.shadowColor = skinColor ?? PINK
  c.shadowBlur = 26 * w * shadowScale
  c.strokeStyle = skinColor ?? PINK
  c.lineWidth = 14 * w
  c.globalAlpha = fade * 0.4
  c.beginPath()
  c.arc(cx, cy, radius, a - span, a + span)
  c.stroke()

  c.shadowColor = ORANGE
  c.shadowBlur = 16 * w * shadowScale
  c.strokeStyle = ORANGE
  c.lineWidth = 8 * w
  c.globalAlpha = fade * 0.75
  c.beginPath()
  c.arc(cx, cy, radius, a - span, a + span)
  c.stroke()

  // Thick hot core
  c.shadowColor = HOT
  c.shadowBlur = 10 * shadowScale
  c.strokeStyle = skinColor ?? GOLD
  c.lineWidth = 4.2 * w
  c.globalAlpha = fade
  c.beginPath()
  c.arc(cx, cy, radius, a - span, a + span)
  c.stroke()
  c.strokeStyle = HOT
  c.lineWidth = 1.8 * w
  c.beginPath()
  c.arc(cx, cy, radius, a - span * 0.92, a + span * 0.92)
  c.stroke()

  // Ember streaks trailing behind the crescent
  const embers = mobileCount(overclock ? 7 : 5, tactile)
  c.shadowBlur = 8 * shadowScale
  for (let i = 0; i < embers; i++) {
    const t = (i + 0.5) / embers
    const off = (t - 0.5) * span * 2
    const behind = 10 + t * 22 + age * 8
    const ex = cx - Math.cos(a) * behind + Math.cos(a + Math.PI / 2) * off * radius * 0.35
    const ey = cy - Math.sin(a) * behind + Math.sin(a + Math.PI / 2) * off * radius * 0.35
    c.strokeStyle = i % 2 ? ORANGE : GOLD
    c.globalAlpha = fade * (0.4 + 0.5 * (1 - t))
    c.lineWidth = 1.4
    c.beginPath()
    c.moveTo(ex, ey)
    c.lineTo(ex - Math.cos(a) * (10 + t * 14), ey - Math.sin(a) * (10 + t * 14))
    c.stroke()
  }
  c.restore()
}

export function drawMuzzle(c: CanvasRenderingContext2D, f: FxLike) {
  const a = parseFloat(f.label) || 0
  const width = Number(f.label.slice(f.label.indexOf("|") + 1)) || 1
  const age = 1 - f.t / f.life
  const r = 8 + age * 22
  c.save()
  c.globalCompositeOperation = "lighter"
  c.translate(f.x, f.y)
  c.rotate(a)
  c.shadowColor = f.color
  c.shadowBlur = 18 * shadowScale
  // Cone burst at the barrel
  c.fillStyle = f.color
  c.globalAlpha = Math.max(0, f.t / f.life) * 0.55
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(r, -r * 0.7 * width)
  c.lineTo(r * 0.55, 0)
  c.lineTo(r, r * 0.7 * width)
  c.closePath()
  c.fill()
  c.strokeStyle = "#fff"
  c.lineWidth = 1.6
  c.globalAlpha = Math.max(0, f.t / f.life)
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(r * 0.85, 0)
  c.stroke()
  c.restore()
}

export function drawRailBeam(
  c: CanvasRenderingContext2D,
  f: FxLike,
  overclock = false,
  skinTime?: number,
) {
  const pts = f.path
  if (!pts || pts.length < 2) return
  const fade = Math.max(0, f.t / f.life)
  c.save()
  c.globalCompositeOperation = "lighter"
  c.lineCap = "round"
  c.globalAlpha = fade
  let beam: string | CanvasGradient = CYAN
  if (skinTime !== undefined) {
    const first = pts[0], last = pts.at(-1)!
    const aurora = c.createLinearGradient(first.x, first.y, last.x, last.y)
    for (let i = 0; i < 3; i++) aurora.addColorStop(i / 2, weaponSkinInk("riel-aurora", skinTime, i * 2)!)
    beam = aurora
  }
  // thin glow
  c.shadowColor = CYAN
  c.shadowBlur = (overclock ? 24 : 16) * shadowScale
  c.strokeStyle = beam
  c.lineWidth = overclock ? 10 : 7
  c.globalAlpha = fade * 0.45
  c.beginPath()
  c.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y)
  c.stroke()
  // thick core
  c.shadowBlur = 0
  c.strokeStyle = beam
  c.lineWidth = overclock ? 3.4 : 2.4
  c.globalAlpha = fade
  c.beginPath()
  c.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y)
  c.stroke()
  c.strokeStyle = "#fff"
  c.lineWidth = 1.1
  c.beginPath()
  c.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y)
  c.stroke()
  c.restore()
}

export function drawRailCharge(
  c: CanvasRenderingContext2D,
  p: Point,
  a: number,
  timeLeft: number,
) {
  const k = 1 - timeLeft / VFX_TUNING.railChargeLife
  c.save()
  c.globalCompositeOperation = "lighter"
  c.translate(p.x, p.y)
  c.rotate(a)
  c.strokeStyle = CYAN
  c.shadowColor = CYAN
  c.shadowBlur = 10 * shadowScale
  // Lines converging to the barrel
  const reach = 46 - k * 28
  c.globalAlpha = 0.35 + k * 0.65
  for (let s = -1; s <= 1; s += 2) {
    c.lineWidth = 1.2
    c.beginPath()
    c.moveTo(8, s * reach)
    c.lineTo(VFX_TUNING.muzzleOffset[3], s * (3 - k * 1.5))
    c.stroke()
  }
  c.strokeStyle = "#fff"
  c.lineWidth = 1.4
  c.beginPath()
  c.moveTo(16, 0)
  c.lineTo(16 + 10 + k * 16, 0)
  c.stroke()
  c.restore()
}

const guidePath: Point[] = []
export function drawRailGuide(c: CanvasRenderingContext2D, g: Game) {
  const pts = g.railPath(true, guidePath)
  if (pts.length < 2) return
  c.save()
  c.setLineDash([5, 6])
  c.strokeStyle = CYAN
  c.globalAlpha = 0.35
  c.lineWidth = 1.2
  c.beginPath()
  c.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y)
  c.stroke()
  c.setLineDash([])
  if (pts.length >= 3) {
    const b = pts[1]
    c.globalAlpha = 0.5
    c.beginPath()
    c.arc(b.x, b.y, 4, 0, TAU)
    c.stroke()
  }
  c.restore()
}

export function drawBlinkFlash(c: CanvasRenderingContext2D, f: FxLike) {
  // label "x2,y2" = arrival (origin is the departure). Afterimage line + flash circle.
  const [x2, y2] = f.label.split(",").map(Number)
  const age = 1 - f.t / f.life
  c.save()
  c.globalCompositeOperation = "lighter"
  if (Number.isFinite(x2)) {
    neonPath(c, CYAN, 2.4, () => {
      c.beginPath()
      c.moveTo(f.x, f.y)
      c.lineTo(x2, y2)
    })
    c.strokeStyle = CYAN
    c.shadowColor = CYAN
    c.shadowBlur = 22 * shadowScale
    c.globalAlpha = Math.max(0, f.t / f.life)
    c.lineWidth = 3
    c.beginPath()
    c.arc(x2, y2, 10 + age * 22, 0, TAU)
    c.stroke()
    c.strokeStyle = "#fff"
    c.lineWidth = 1.4
    c.beginPath()
    c.arc(x2, y2, 6 + age * 8, 0, TAU)
    c.stroke()
  }
  c.restore()
}

function drawEmber(c: CanvasRenderingContext2D, f: FxLike) {
  c.save()
  c.globalCompositeOperation = "lighter"
  c.strokeStyle = f.color || ORANGE
  c.shadowColor = ORANGE
  c.shadowBlur = 8 * shadowScale
  c.lineWidth = 1.4
  c.beginPath()
  c.moveTo(f.x, f.y)
  c.lineTo(f.x - f.vx * 0.03, f.y - f.vy * 0.03)
  c.stroke()
  c.restore()
}

function drawPixel(c: CanvasRenderingContext2D, f: FxLike) {
  const s = 3 + (1 - f.t / f.life) * 2
  c.globalCompositeOperation = "lighter"
  c.fillStyle = f.color || PELLET
  c.fillRect(f.x - s / 2, f.y - s / 2, s, s)
}
