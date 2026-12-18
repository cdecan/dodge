import { SETTINGS } from "./config.js";
import { distance } from "./geometry.js";
import { OBSTACLE_SHAPES, boundingRadius } from "./obstacleShapes.js";

// Averaging uniform random values favors the center without fixing positions.
function centerBiasedRandom() {
  return (Math.random() + Math.random() + Math.random()) / 3;
}

export function generateObstacles(width, height, player) {
  const maxBound = SETTINGS.obstacleMaxRadius * Math.SQRT2;
  const margin = maxBound + SETTINGS.obstaclePadding + 2;
  const obstacles = [];

  if (width <= margin * 2 || height <= margin * 2) return obstacles;

  const obstacleCount =
    SETTINGS.minObstacleCount +
    Math.floor(
      Math.random() *
        (SETTINGS.maxObstacleCount - SETTINGS.minObstacleCount + 1),
    );
  for (let i = 0; i < obstacleCount; i++) {
    let placed = false;
    for (let attempt = 0; attempt < 300; attempt++) {
      const radius =
        SETTINGS.obstacleMinRadius +
        Math.random() *
          (SETTINGS.obstacleMaxRadius - SETTINGS.obstacleMinRadius);
      const candidate = {
        x: margin + centerBiasedRandom() * (width - 2 * margin),
        y: margin + centerBiasedRandom() * (height - 2 * margin),
        radius,
        angle: Math.random() * Math.PI * 2,
        shape:
          OBSTACLE_SHAPES[Math.floor(Math.random() * OBSTACLE_SHAPES.length)],
      };

      // Keep the player's spawn/current location clear.
      if (
        distance(candidate, player) <
        boundingRadius(candidate) +
          SETTINGS.playerRadius +
          SETTINGS.obstaclePadding +
          10
      )
        continue;

      // Leave enough room between obstacles for the player to navigate.
      if (
        obstacles.some(
          (other) =>
            distance(candidate, other) <
            boundingRadius(candidate) +
              boundingRadius(other) +
              SETTINGS.playerRadius * 2 +
              SETTINGS.obstaclePadding * 2 +
              10,
        )
      )
        continue;

      obstacles.push(candidate);
      placed = true;
      break;
    }
    // On small screens, fewer obstacles are better than overlapping ones.
    if (!placed) break;
  }
  return obstacles;
}
