import { SETTINGS } from "./config.js";

export class Laser {
  constructor() {
    this.state = "waiting";
    this.elapsed = 0;
    this.duration = SETTINGS.laserInitialDelay;
    this.axis = "horizontal";
    this.coordinate = 0;
  }

  warningDuration(seconds) {
    return Math.max(
      SETTINGS.laserMinWarning,
      SETTINGS.laserWarning -
        Math.floor(seconds / SETTINGS.laserDifficultyInterval) *
          SETTINGS.laserWarningDecrease,
    );
  }

  chooseLine(width, height) {
    this.axis = Math.random() < 0.5 ? "horizontal" : "vertical";
    this.coordinate =
      Math.random() * (this.axis === "horizontal" ? height : width);
  }

  // Returns intervals during which the beam is dangerous within this frame.
  // Recording intervals also handles state changes in the middle of a frame.
  update(deltaTime, width, height, survivalSeconds) {
    const activeIntervals = [];
    let elapsedInFrame = 0;

    while (elapsedInFrame < deltaTime - 1e-9) {
      const step = Math.min(
        deltaTime - elapsedInFrame,
        this.duration - this.elapsed,
      );
      const intervalStart = elapsedInFrame;
      elapsedInFrame += step;
      this.elapsed += step;

      if (this.state === "active" && step > 0) {
        activeIntervals.push({ start: intervalStart, end: elapsedInFrame });
      }

      if (this.elapsed < this.duration - 1e-9) continue;

      if (this.state === "waiting") {
        this.chooseLine(width, height);
        this.state = "warning";
        this.duration = this.warningDuration(
          survivalSeconds - deltaTime + elapsedInFrame,
        );
      } else if (this.state === "warning") {
        this.state = "active";
        this.duration = SETTINGS.laserActiveSeconds;
      } else {
        this.state = "waiting";
        this.duration = SETTINGS.laserCooldown;
      }
      this.elapsed = 0;
    }

    return activeIntervals;
  }

  hits(point, radius) {
    return (
      Math.abs(
        (this.axis === "horizontal" ? point.y : point.x) - this.coordinate,
      ) <=
      SETTINGS.laserWidth / 2 + radius
    );
  }
}
