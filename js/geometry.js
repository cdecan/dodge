export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function segmentHitsCircle(start, end, center, radius) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : clamp(
          ((center.x - start.x) * dx + (center.y - start.y) * dy) /
            lengthSquared,
          0,
          1,
        );
  return (
    Math.hypot(start.x + t * dx - center.x, start.y + t * dy - center.y) <
    radius - 1e-6
  );
}

// Continuous relative-motion test against a rotated, expanded ellipse.
// This is a conservative approximation, not an exact circle/ellipse Minkowski sum.
export function sweptPlayerHazard(
  playerStart,
  playerEnd,
  hazardStart,
  hazardEnd,
  angle,
  playerRadius,
  halfWidth,
  halfHeight,
) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const sx = playerStart.x - hazardStart.x;
  const sy = playerStart.y - hazardStart.y;
  const vx = playerEnd.x - playerStart.x - (hazardEnd.x - hazardStart.x);
  const vy = playerEnd.y - playerStart.y - (hazardEnd.y - hazardStart.y);
  const rx = halfWidth + playerRadius;
  const ry = halfHeight + playerRadius;
  const px = (sx * cos + sy * sin) / rx;
  const py = (-sx * sin + sy * cos) / ry;
  const dx = (vx * cos + vy * sin) / rx;
  const dy = (-vx * sin + vy * cos) / ry;
  const a = dx * dx + dy * dy;
  const b = 2 * (px * dx + py * dy);
  const c = px * px + py * py - 1;
  if (c <= 0) return true;
  if (a < 1e-12) return false;
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return false;
  const entry = (-b - Math.sqrt(discriminant)) / (2 * a);
  return entry >= 0 && entry <= 1;
}
