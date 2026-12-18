import { SETTINGS } from "./config.js";

// One meteor cycles through cooldown, charging warning and impact.
// Only the impact event is dangerous; the warning is safe to cross.
export class Meteor {
  constructor() {
    this.state = "cooldown";
    this.elapsed = 0;
    this.duration = SETTINGS.meteorInitialDelay;
    this.x = 0;
    this.y = 0;
  }

  chooseTarget(width, height) {
    const margin = SETTINGS.meteorRadius + SETTINGS.playerRadius;
    const xRange = Math.max(0, width - margin * 2);
    const yRange = Math.max(0, height - margin * 2);
    this.x = margin + Math.random() * xRange;
    this.y = margin + Math.random() * yRange;
  }

  // Difficulty is sampled when a new warning or cooldown begins, so the
  // charging circle never jumps in size partway through an animation.
  difficultyLevel(survivalSeconds) {
    return Math.floor(
      Math.max(0, survivalSeconds) / SETTINGS.meteorDifficultyInterval,
    );
  }

  warningDuration(survivalSeconds) {
    return Math.max(
      SETTINGS.meteorMinWarningSeconds,
      SETTINGS.meteorWarningSeconds -
        this.difficultyLevel(survivalSeconds) * SETTINGS.meteorWarningDecrease,
    );
  }

  cooldownDuration(survivalSeconds) {
    return Math.max(
      SETTINGS.meteorMinCooldownSeconds,
      SETTINGS.meteorCooldownSeconds -
        this.difficultyLevel(survivalSeconds) * SETTINGS.meteorCooldownDecrease,
    );
  }

  advanceState(width, height, survivalSeconds) {
    if (this.state === "cooldown") {
      this.chooseTarget(width, height);
      this.state = "warning";
      this.duration = this.warningDuration(survivalSeconds);
    } else {
      // The inner circle fills the outer circle at the exact impact time.
      this.state = "cooldown";
      this.duration = this.cooldownDuration(survivalSeconds);
    }
    this.elapsed = 0;
  }

  // Returns the exact time offset within this frame when impact happens,
  // or null if there is no impact. This lets collision use the player's
  // position at impact rather than its position at the end of the frame.
  update(dt, width, height, survivalSeconds = 0) {
    let remaining = dt;
    let timeOffset = 0;
    while (remaining > 1e-9) {
      const step = Math.min(remaining, this.duration - this.elapsed);
      this.elapsed += step;
      timeOffset += step;
      remaining -= step;
      if (this.elapsed >= this.duration - 1e-9) {
        const impacted = this.state === "warning";
        this.advanceState(width, height, survivalSeconds - remaining);
        if (impacted) return timeOffset;
      }
    }
    return null;
  }

  // Descent occupies the final part of the warning, ending at charge = 100%.
  get fallProgress() {
    if (this.state !== "warning") return 0;
    const fallTime = Math.min(SETTINGS.meteorFallSeconds, this.duration);
    const fallStart = this.duration - fallTime;
    return Math.max(0, Math.min(1, (this.elapsed - fallStart) / fallTime));
  }

  get progress() {
    return Math.min(1, this.elapsed / this.duration);
  }
}
