import { SETTINGS } from "./config.js";
import { clamp, distance } from "./geometry.js";
import {
  pointHitsObstacle,
  segmentHitsObstacle,
  navigationPoints,
} from "./obstacleShapes.js";

export class Pathfinder {
  constructor(obstacles, width, height) {
    this.obstacles = obstacles;
    this.width = width;
    this.height = height;
  }

  radius(obstacle) {
    return obstacle.radius + SETTINGS.playerRadius + SETTINGS.obstaclePadding;
  }

  blocked(point) {
    return this.obstacles.some((obstacle) =>
      pointHitsObstacle(
        point,
        obstacle,
        SETTINGS.playerRadius + SETTINGS.obstaclePadding,
      ),
    );
  }

  segmentBlocked(start, end) {
    return this.obstacles.some((obstacle) =>
      segmentHitsObstacle(
        start,
        end,
        obstacle,
        SETTINGS.playerRadius + SETTINGS.obstaclePadding,
      ),
    );
  }

  insideScreen(point) {
    const r = SETTINGS.playerRadius;
    return (
      point.x >= r &&
      point.x <= this.width - r &&
      point.y >= r &&
      point.y <= this.height - r
    );
  }

  nearestSafePoint(clicked) {
    const r = SETTINGS.playerRadius;
    const point = {
      x: clamp(clicked.x, r, Math.max(r, this.width - r)),
      y: clamp(clicked.y, r, Math.max(r, this.height - r)),
    };
    if (!this.blocked(point)) return point;

    const candidates = [];
    for (const obstacle of this.obstacles) {
      const points = navigationPoints(
        obstacle,
        SETTINGS.playerRadius + SETTINGS.obstaclePadding + 0.5,
        144,
      );
      for (const candidate of points) {
        if (this.insideScreen(candidate) && !this.blocked(candidate))
          candidates.push(candidate);
      }
    }
    candidates.sort((a, b) => distance(a, point) - distance(b, point));
    return candidates[0] ?? null;
  }

  waypoints() {
    const nodes = [];
    for (const obstacle of this.obstacles) {
      const points = navigationPoints(
        obstacle,
        SETTINGS.playerRadius +
          SETTINGS.obstaclePadding +
          SETTINGS.waypointMargin,
        SETTINGS.waypointCount,
      );
      for (const point of points) {
        if (this.insideScreen(point) && !this.blocked(point)) nodes.push(point);
      }
    }
    return nodes;
  }

  findPath(start, clicked) {
    const end = this.nearestSafePoint(clicked);
    if (!end) return [];
    if (!this.segmentBlocked(start, end)) return [end];

    const nodes = [start, end, ...this.waypoints()];
    const g = Array(nodes.length).fill(Infinity);
    const previous = Array(nodes.length).fill(-1);
    const open = new Set([0]);
    const closed = new Set();
    const visibility = new Map();
    g[0] = 0;

    const clear = (a, b) => {
      const key = a < b ? `${a}:${b}` : `${b}:${a}`;
      if (!visibility.has(key))
        visibility.set(key, !this.segmentBlocked(nodes[a], nodes[b]));
      return visibility.get(key);
    };

    while (open.size) {
      let current = -1;
      for (const index of open) {
        if (
          current === -1 ||
          g[index] + distance(nodes[index], end) <
            g[current] + distance(nodes[current], end)
        )
          current = index;
      }
      if (current === 1) {
        const path = [];
        for (let index = 1; index !== 0; index = previous[index]) {
          if (index < 0) return [];
          path.unshift(nodes[index]);
        }
        return path;
      }
      open.delete(current);
      closed.add(current);
      for (let next = 0; next < nodes.length; next++) {
        if (next === current || closed.has(next) || !clear(current, next))
          continue;
        const cost = g[current] + distance(nodes[current], nodes[next]);
        if (cost < g[next]) {
          g[next] = cost;
          previous[next] = current;
          open.add(next);
        }
      }
    }
    return [];
  }
}
