import { SETTINGS } from "./config.js";
import { DEFAULT_PALETTE } from "./palette.js";
import { vertices } from "./obstacleShapes.js";

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.palette = { ...DEFAULT_PALETTE };
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  circle(x, y, radius, color) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  draw(player, obstacles, hazards, flash, meteor = null, laser = null) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const obstacle of obstacles) {
      if (obstacle.shape === "circle") {
        this.circle(
          obstacle.x,
          obstacle.y,
          obstacle.radius,
          this.palette.obstacle,
        );
      } else {
        const corners = vertices(obstacle);
        ctx.beginPath();
        ctx.moveTo(corners[0].x, corners[0].y);
        for (const corner of corners.slice(1)) ctx.lineTo(corner.x, corner.y);
        ctx.closePath();
        ctx.fillStyle = this.palette.obstacle;
        ctx.fill();
      }
    }

    for (const hazard of hazards) {
      ctx.save();
      ctx.translate(hazard.x, hazard.y);
      ctx.rotate(hazard.angle);
      ctx.beginPath();
      ctx.ellipse(
        0,
        0,
        SETTINGS.hazardWidth / 2,
        SETTINGS.hazardHeight / 2,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fillStyle = this.palette.hazard;
      ctx.fill();
      ctx.restore();
    }

    if (meteor && meteor.state !== "cooldown") {
      const radius = SETTINGS.meteorRadius;
      // The marked ground area remains visible during the entire descent.
      this.circle(meteor.x, meteor.y, radius, "rgba(115, 0, 0, 0.36)");
      const charge = meteor.progress;
      this.circle(
        meteor.x,
        meteor.y,
        radius * charge,
        "rgba(240, 35, 35, 0.85)",
      );

      if (meteor.fallProgress > 0) {
        // Ease-in gives the meteor a feeling of accelerating toward the ground.
        const progress = meteor.fallProgress * meteor.fallProgress;
        const startY = -radius;
        const fallingY = startY + (meteor.y - startY) * progress;
        this.circle(meteor.x, fallingY, radius * 0.58, "#795037");
        this.circle(
          meteor.x - radius * 0.13,
          fallingY - radius * 0.14,
          radius * 0.19,
          "#a4754c",
        );
      }
    }

    if (laser && (laser.state === "warning" || laser.state === "active")) {
      ctx.save();
      ctx.beginPath();
      if (laser.axis === "horizontal") {
        ctx.moveTo(0, laser.coordinate);
        ctx.lineTo(this.canvas.width, laser.coordinate);
      } else {
        ctx.moveTo(laser.coordinate, 0);
        ctx.lineTo(laser.coordinate, this.canvas.height);
      }
      const active = laser.state === "active";
      ctx.strokeStyle = active
        ? "#1688ff"
        : `rgba(220,0,0,${0.25 + 0.4 * (0.5 + 0.5 * Math.sin(laser.elapsed * 18))})`;
      ctx.lineWidth = active ? SETTINGS.laserWidth : SETTINGS.laserWidth + 8;
      ctx.shadowColor = "#36aaff";
      ctx.shadowBlur = active ? 20 : 0;
      ctx.stroke();
      ctx.restore();
    }
    this.circle(player.x, player.y, player.radius, this.palette.player);
    if (flash) {
      const progress = 1 - flash.remaining / SETTINGS.flashSeconds;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - progress);
      this.circle(flash.x, flash.y, 15 + progress * 20, this.palette.movement);
      ctx.restore();
    }
  }
}
