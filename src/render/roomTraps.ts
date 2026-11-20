import { H, TAU, TRAP_TUNING, W } from "../data/catalog";
import { laserPhase, type RoomTrap } from "../game/roomTraps";
import type { Point } from "../game/battle";
import type { Box } from "../levels/floor";

const traps = TRAP_TUNING;
const display = traps.display;
type Tone = ReturnType<typeof laserPhase>;

function circle(c: CanvasRenderingContext2D, center: Point, radius: number) {
  c.beginPath();
  c.arc(center.x, center.y, radius, 0, TAU);
}

function line(c: CanvasRenderingContext2D, x: number, y: number, endX: number, endY: number) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(endX, endY);
  c.stroke();
}

export function drawRoomTrap(
  c: CanvasRenderingContext2D, trap: RoomTrap, color: string, touch: boolean,
) {
  const { age } = trap;
  const flicker = Math.sin(age * display.warningFrequency * TAU) > 0;
  const intensity = (tone: Tone) => tone === "active" ? 1 : tone === "warning"
    ? flicker ? display.warningAlpha : display.flashAlpha : display.dimAlpha;
  function stroke(tone: Tone) {
    c.lineWidth = tone === "active" ? display.coreStroke : display.stroke;
    c.globalAlpha = intensity(tone);
    c.shadowBlur = touch || tone === "idle" ? 0 : display.glow;
  }
  function box(area: Box, tone: Tone, filled = true) {
    const { x, y, w, h } = area;
    stroke(tone);
    if (filled) {
      c.globalAlpha *= display.fillAlpha;
      c.fillRect(x, y, w, h);
      c.globalAlpha = intensity(tone);
    }
    c.strokeRect(x, y, w, h);
  }
  function field(center: Point, radius: number, tone: Tone) {
    stroke(tone);
    circle(c, center, radius);
    c.globalAlpha *= display.fillAlpha;
    c.fill();
    c.globalAlpha = intensity(tone);
    c.setLineDash(tone === "active" ? [] : [...display.outlineDash]);
    c.stroke();
    c.setLineDash([]);
    circle(c, center, display.markerRadius);
    c.stroke();
  }

  c.save();
  c.fillStyle = c.strokeStyle = c.shadowColor = color;
  switch (trap.kind) {
    case "laser": {
      const tone = laserPhase(age);
      for (const { area } of trap.gates) {
        const { x, y, w, h } = area;
        c.setLineDash(tone === "warning" ? [...display.outlineDash] : []);
        box(area, tone, tone !== "idle");
        c.setLineDash([]);
        if (tone !== "active") continue;
        const horizontal = w > h;
        c.strokeStyle = "#e7ffff";
        if (horizontal) line(c, x, y + h / 2, x + w, y + h / 2);
        else line(c, x + w / 2, y, x + w / 2, y + h);
        c.strokeStyle = color;
      }
      break;
    }
    case "stream": {
      const tone = age < traps.warning ? "warning" : "active";
      const { arrowSize, arrowSpacing } = display;
      for (const { area, axis, direction } of trap.lanes) {
        box(area, tone);
        c.save();
        c.beginPath();
        c.rect(area.x, area.y, area.w, area.h);
        c.clip();
        if (axis === "y") {
          c.translate(area.x + area.w / 2, area.y);
          c.rotate(Math.PI / 2);
        } else c.translate(area.x, area.y + area.h / 2);
        c.beginPath();
        const length = axis === "x" ? area.w : area.h;
        const drift = Math.max(0, age - traps.warning) * traps.stream.speed * direction % arrowSpacing;
        for (let x = drift - arrowSpacing; x <= length + arrowSpacing; x += arrowSpacing) {
          c.moveTo(x - arrowSize * direction, -arrowSize);
          c.lineTo(x, 0);
          c.lineTo(x - arrowSize * direction, arrowSize);
        }
        c.stroke();
        c.restore();
      }
      break;
    }
    case "vent": {
      const pulsing = trap.lastPulse !== undefined && age < trap.lastPulse + display.aftermath;
      const tone = pulsing ? "active" : trap.nextPulse - age <= traps.warning ? "warning" : "idle";
      for (const center of trap.points) field(center, traps.vent.radius, tone);
      break;
    }
    case "mines": {
      for (const mine of trap.mines) {
        if (mine.spentAt !== undefined && age >= mine.spentAt + display.aftermath) continue;
        const tone = mine.spentAt !== undefined ? "active" : mine.detonateAt !== undefined ? "warning" : "idle";
        field(mine.center, age < traps.mines.armDelay ? display.markerRadius : traps.mines.radius, tone);
      }
      break;
    }
    case "glitch": {
      for (const tile of trap.tiles) {
        const flashing = tile.spentAt !== undefined && age < tile.spentAt + display.aftermath;
        const tone = flashing ? "active" : tile.hitAt !== undefined ? "warning" : "idle";
        const { x, y, w, h } = tile.area;
        box(tile.area, tone);
        line(c, x, y, x + w, y + h);
        line(c, x + w, y, x, y + h);
      }
    }
  }
  c.restore();
}

export function drawRoomDarkness(c: CanvasRenderingContext2D, player: Point) {
  const { x, y } = player;
  const light = c.createRadialGradient(x, y, 0, x, y, traps.glitch.lightRadius);
  light.addColorStop(display.glowStart, "#080e1600");
  light.addColorStop(1, "#080e16");
  c.fillStyle = light;
  c.fillRect(-W, -H, W * 3, H * 3); // also covers the floor drawn past the walls on touch
}
