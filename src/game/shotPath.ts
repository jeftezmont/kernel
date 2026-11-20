import { H, W } from "../data/catalog";
import type { Box, WallSide } from "../levels/floor";
import type { Bounds } from "./battle";

// Same wall margin and cover padding as the existing projectile collision.
export function traceWall(
  x: number, y: number, dx: number, dy: number, range: number, cover: Box[],
  bounds: Bounds = { left: 0, right: W, top: 0, bottom: H },
) {
  const wallX = dx ? ((dx < 0 ? bounds.left + 13 : bounds.right - 13) - x) / dx : Infinity;
  const wallY = dy ? ((dy < 0 ? bounds.top + 13 : bounds.bottom - 13) - y) / dy : Infinity;
  let distance = Math.min(wallX, wallY), flipX = wallX <= wallY, flipY = wallY <= wallX;
  let side: WallSide | undefined = flipX ? (dx < 0 ? 3 : 1) : (dy < 0 ? 0 : 2);
  for (const b of cover) {
    const left = b.x - 3, right = b.x + b.w + 3, top = b.y - 3, bottom = b.y + b.h + 3;
    if ((!dx && (x < left || x > right)) || (!dy && (y < top || y > bottom))) continue;
    const nearX = dx ? ((dx > 0 ? left : right) - x) / dx : -Infinity;
    const nearY = dy ? ((dy > 0 ? top : bottom) - y) / dy : -Infinity;
    const farX = dx ? ((dx > 0 ? right : left) - x) / dx : Infinity;
    const farY = dy ? ((dy > 0 ? bottom : top) - y) / dy : Infinity;
    const entry = Math.max(nearX, nearY);
    if (entry < 0 || entry > Math.min(farX, farY) || entry > distance) continue;
    distance = entry;
    flipX = nearX >= nearY;
    flipY = nearY >= nearX;
    side = undefined;
  }
  return distance <= range
    ? { distance: Math.max(0, distance), flipX, flipY, side }
    : { distance: range, flipX: false, flipY: false, side: undefined };
}
