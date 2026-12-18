import { SETTINGS } from "./config.js";
import { distance } from "./geometry.js";

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = SETTINGS.playerRadius;
    this.path = [];
  }

  // Return timed straight-line segments so collisions are checked at turns too.
  move(dt) {
    const segments = [];
    let elapsed = 0;
    while (this.path.length && elapsed < dt) {
      const target = this.path[0];
      const start = { x: this.x, y: this.y };
      const remaining = distance(start, target);
      if (remaining < 1e-8) {
        this.path.shift();
        continue;
      }
      const duration = Math.min(dt - elapsed, remaining / SETTINGS.playerSpeed);
      const fraction = (duration * SETTINGS.playerSpeed) / remaining;
      this.x += (target.x - this.x) * fraction;
      this.y += (target.y - this.y) * fraction;
      segments.push({
        start,
        end: { x: this.x, y: this.y },
        t0: elapsed,
        t1: elapsed + duration,
      });
      elapsed += duration;
      if (fraction >= 1 - 1e-8) this.path.shift();
    }
    if (elapsed < dt) {
      const point = { x: this.x, y: this.y };
      segments.push({ start: point, end: point, t0: elapsed, t1: dt });
    }
    return segments;
  }
}

export class Hazard {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.angle = 0;
    this.endX = 0;
    this.endY = 0;
    this.speed = SETTINGS.hazardSpeed;
  }

  setSpeed(speed) {
    this.speed = speed;
    this.vx = Math.cos(this.angle) * speed;
    this.vy = Math.sin(this.angle) * speed;
  }

  spawn(width, height) {
    const margin = SETTINGS.hazardSpawnMargin;
    const side = Math.floor(Math.random() * 4);
    const randomX = () => Math.random() * width;
    const randomY = () => Math.random() * height;
    if (side === 0) {
      this.x = -margin;
      this.y = randomY();
      this.endX = width + margin;
      this.endY = randomY();
    }
    if (side === 1) {
      this.x = width + margin;
      this.y = randomY();
      this.endX = -margin;
      this.endY = randomY();
    }
    if (side === 2) {
      this.x = randomX();
      this.y = -margin;
      this.endX = randomX();
      this.endY = height + margin;
    }
    if (side === 3) {
      this.x = randomX();
      this.y = height + margin;
      this.endX = randomX();
      this.endY = -margin;
    }
    const dx = this.endX - this.x;
    const dy = this.endY - this.y;
    const length = Math.hypot(dx, dy);
    this.vx = (dx / length) * this.speed;
    this.vy = (dy / length) * this.speed;
    this.angle = Math.atan2(this.vy, this.vx);
  }

  // Returns only real travel segments. Respawning is never treated as a sweep.
  move(dt, width, height) {
    const segments = [];
    let elapsed = 0;
    while (elapsed < dt - 1e-10) {
      const start = { x: this.x, y: this.y };
      const remainingDistance = distance(start, { x: this.endX, y: this.endY });
      const travelTime = remainingDistance / this.speed;
      const duration = Math.min(dt - elapsed, travelTime);
      this.x += this.vx * duration;
      this.y += this.vy * duration;
      if (duration > 0)
        segments.push({
          start,
          end: { x: this.x, y: this.y },
          t0: elapsed,
          t1: elapsed + duration,
          angle: this.angle,
        });
      elapsed += duration;
      if (duration >= travelTime - 1e-9) this.spawn(width, height);
    }
    return segments;
  }
}
