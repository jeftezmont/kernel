import { AEGIS_SHIELD as tuning, cyan, pink } from "../data/catalog";
import type { Foe } from "../game/sim";

export function drawAegisShield(c: CanvasRenderingContext2D, f: Foe, time: number, touch: boolean) {
  if (f.shield <= 0) return;
  const remaining = Math.ceil(f.shield / f.shieldMax * tuning.segments);
  const active = [1, 0, 2].slice(0, remaining);
  const color = f.shieldFlash > 0 ? "#ffffff"
    : remaining === 1 && Math.floor(time * tuning.blinkHz * 2) % 2 ? pink : cyan;
  const arcWidth = 2 * tuning.halfArc / tuning.segments;
  const halfGap = tuning.gap / (2 * tuning.radius);
  c.save();
  for (let index = 0; index < tuning.segments; index++) {
    const intact = active.includes(index);
    const start = f.angle - tuning.halfArc + index * arcWidth + halfGap;
    c.globalAlpha = intact ? 1 : tuning.ghostAlpha;
    c.strokeStyle = intact ? color : cyan;
    c.shadowColor = color;
    c.shadowBlur = intact && !touch ? 10 : 0;
    c.lineWidth = intact ? 3 : 1;
    c.beginPath();
    c.arc(f.x, f.y, tuning.radius, start, start + arcWidth - 2 * halfGap);
    c.stroke();
  }
  c.globalAlpha = 1;
  c.shadowBlur = 0;
  c.strokeStyle = f.shieldFlash > 0 ? "#ffffff" : "#cdfbff";
  c.lineWidth = 1;
  for (const crack of f.shieldCracks) {
    const a = f.angle + crack.angle;
    const direction = crack.variation < 0.5 ? -1 : 1;
    const radii = [tuning.radius + 4, tuning.radius + 1, tuning.radius - 1, tuning.radius - 5];
    const angles = [a - direction * 0.1, a + direction * 0.06, a - direction * 0.04, a + direction * 0.1];
    c.beginPath();
    radii.forEach((radius, i) => c.lineTo(f.x + Math.cos(angles[i]) * radius, f.y + Math.sin(angles[i]) * radius));
    c.stroke();
  }
  c.restore();
}
