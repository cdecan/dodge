import { distance, segmentHitsCircle, clamp } from "./geometry.js";

export const OBSTACLE_SHAPES = ["circle", "square", "diamond", "triangle"];

export function boundingRadius(obstacle) {
  return obstacle.shape === "square"
    ? obstacle.radius * Math.SQRT2
    : obstacle.radius;
}

export function vertices(obstacle) {
  const { x, y, radius: r, shape, angle = 0 } = obstacle;
  let corners;
  if (shape === "square")
    corners = [
      { x: x - r, y: y - r },
      { x: x + r, y: y - r },
      { x: x + r, y: y + r },
      { x: x - r, y: y + r },
    ];
  if (shape === "diamond")
    corners = [
      { x, y: y - r },
      { x: x + r, y },
      { x, y: y + r },
      { x: x - r, y },
    ];
  if (shape === "triangle")
    corners = Array.from({ length: 3 }, (_, i) => {
      const angle = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      return { x: x + Math.cos(angle) * r, y: y + Math.sin(angle) * r };
    });
  if (!corners) return [];
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  return corners.map((point) => {
    const dx = point.x - x,
      dy = point.y - y;
    return { x: x + dx * cos - dy * sin, y: y + dx * sin + dy * cos };
  });
}

function pointInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i],
      b = polygon[j];
    if (
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x
    )
      inside = !inside;
  }
  return inside;
}

function pointSegmentDistance(p, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const t =
    dx * dx + dy * dy
      ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1)
      : 0;
  return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy);
}

function cross(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}
function intersects(a, b, c, d) {
  const p = cross(a, b, c),
    q = cross(a, b, d),
    r = cross(c, d, a),
    t = cross(c, d, b);
  const eps = 1e-9;
  if (
    Math.abs(p) < eps &&
    Math.abs(q) < eps &&
    Math.abs(r) < eps &&
    Math.abs(t) < eps
  ) {
    return (
      Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)) <=
        Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x)) &&
      Math.max(Math.min(a.y, b.y), Math.min(c.y, d.y)) <=
        Math.min(Math.max(a.y, b.y), Math.max(c.y, d.y))
    );
  }
  return (
    ((p <= 0 && q >= 0) || (p >= 0 && q <= 0)) &&
    ((r <= 0 && t >= 0) || (r >= 0 && t <= 0))
  );
}

function segmentDistance(a, b, c, d) {
  if (intersects(a, b, c, d)) return 0;
  return Math.min(
    pointSegmentDistance(a, c, d),
    pointSegmentDistance(b, c, d),
    pointSegmentDistance(c, a, b),
    pointSegmentDistance(d, a, b),
  );
}

export function pointHitsObstacle(point, obstacle, clearance) {
  if (obstacle.shape === "circle")
    return distance(point, obstacle) < obstacle.radius + clearance - 1e-6;
  const polygon = vertices(obstacle);
  if (pointInPolygon(point, polygon)) return true;
  return polygon.some(
    (a, i) =>
      pointSegmentDistance(point, a, polygon[(i + 1) % polygon.length]) <
      clearance - 1e-6,
  );
}

export function segmentHitsObstacle(start, end, obstacle, clearance) {
  if (obstacle.shape === "circle")
    return segmentHitsCircle(start, end, obstacle, obstacle.radius + clearance);
  const polygon = vertices(obstacle);
  if (pointInPolygon(start, polygon) || pointInPolygon(end, polygon))
    return true;
  return polygon.some(
    (a, i) =>
      segmentDistance(start, end, a, polygon[(i + 1) % polygon.length]) <
      clearance - 1e-6,
  );
}

// Points outside the obstacle for pathfinding and near-edge destinations.
export function navigationPoints(obstacle, clearance, samples = 48) {
  if (obstacle.shape === "circle")
    return Array.from({ length: samples }, (_, i) => {
      const a = (i * Math.PI * 2) / samples;
      return {
        x: obstacle.x + Math.cos(a) * (obstacle.radius + clearance),
        y: obstacle.y + Math.sin(a) * (obstacle.radius + clearance),
      };
    });
  const polygon = vertices(obstacle);
  const result = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i],
      b = polygon[(i + 1) % polygon.length];
    for (let j = 0; j <= 12; j++) {
      const t = j / 12;
      const px = a.x + (b.x - a.x) * t,
        py = a.y + (b.y - a.y) * t;
      const dx = px - obstacle.x,
        dy = py - obstacle.y;
      const length = Math.hypot(dx, dy) || 1;
      // Additional margin makes waypoints safely navigable around corners.
      const offset = clearance * (j === 0 || j === 12 ? 1.05 : 1.5);
      result.push({
        x: px + (dx / length) * offset,
        y: py + (dy / length) * offset,
      });
    }
  }
  return result;
}
