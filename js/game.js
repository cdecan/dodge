import { SETTINGS } from "./config.js";
import { Player, Hazard } from "./entities.js";
import { Pathfinder } from "./pathfinding.js";
import { Renderer } from "./renderer.js";
import { sweptPlayerHazard } from "./geometry.js";
import { generatePalette } from "./palette.js";
import { generateObstacles } from "./obstacles.js";
import { Meteor } from "./meteor.js";
import { Laser } from "./laser.js";

const interpolate = (segment, time) => {
  const duration = segment.t1 - segment.t0;
  const fraction = duration ? (time - segment.t0) / duration : 0;
  return {
    x: segment.start.x + (segment.end.x - segment.start.x) * fraction,
    y: segment.start.y + (segment.end.y - segment.start.y) * fraction,
  };
};

export class Game {
  constructor() {
    this.canvas = document.getElementById("gameCanvas");
    this.renderer = new Renderer(this.canvas);
    this.renderer.resize();
    this.player = new Player(this.canvas.width / 2, this.canvas.height / 2);
    this.hazards = [];
    this.meteor = new Meteor();
    this.laser = new Laser();
    this.obstacles = [];
    this.updateObstacles();
    this.pathfinder = new Pathfinder(
      this.obstacles,
      this.canvas.width,
      this.canvas.height,
    );
    this.addHazard();
    this.flash = null;
    this.ended = false;
    this.startTime = null;
    this.started = false;
    this.starting = false;
    this.lastFrame = null;
    this.liveScore = document.getElementById("liveScore");
    this.finalScore = document.getElementById("finalScore");
    this.survivalTime = document.getElementById("survivalTime");
    this.gameOverPanel = document.getElementById("gameOver");
    this.titleScreen = document.getElementById("titleScreen");
    this.startPrompt = document.getElementById("startPrompt");
    this.startStatus = document.getElementById("startStatus");
    this.paletteLoader = document.getElementById("paletteLoader");
    this.bindEvents();
  }

  async start() {
    if (this.started || this.starting || this.ended) return;
    this.starting = true;
    this.startPrompt.textContent = "Preparing game…";
    this.startStatus.textContent = "Generating color scheme…";
    this.paletteLoader.hidden = false;
    try {
      this.renderer.palette = await generatePalette();
      this.startStatus.textContent = "Color scheme ready";
    } catch (error) {
      console.warn("Colormind unavailable, using default colors:", error);
      this.startStatus.textContent = "Using default colors";
    }

    this.paletteLoader.hidden = true;
    document.body.style.backgroundColor = this.renderer.palette.background;
    this.renderer.draw(
      this.player,
      this.obstacles,
      this.hazards,
      this.flash,
      this.meteor,
      this.laser,
    );

    // Reveal the already-rendered game beneath the fading title screen.
    // Gameplay and scoring begin only after the fade finishes.
    this.titleScreen.classList.add("entering");
    await this.waitForTitleFade();
    this.titleScreen.hidden = true;
    document.body.classList.add("playing");
    this.started = true;
    this.starting = false;
    this.startTime = performance.now();
    this.lastFrame = null;
    requestAnimationFrame((time) => this.update(time));
  }

  waitForTitleFade() {
    return new Promise((resolve) => {
      let finished = false;
      const complete = () => {
        if (finished) return;
        finished = true;
        this.titleScreen.removeEventListener("transitionend", onTransitionEnd);
        clearTimeout(fallback);
        resolve();
      };
      const onTransitionEnd = (event) => {
        if (
          event.target === this.titleScreen &&
          event.propertyName === "opacity"
        )
          complete();
      };
      this.titleScreen.addEventListener("transitionend", onTransitionEnd);
      // Also handle disabled transitions and background-tab throttling.
      const fallback = setTimeout(complete, 850);
    });
  }

  addHazard() {
    const hazard = new Hazard();
    hazard.spawn(this.canvas.width, this.canvas.height);
    this.hazards.push(hazard);
    return hazard;
  }

  updateDifficulty(seconds) {
    const count = Math.min(
      SETTINGS.maxHazards,
      1 + Math.floor(seconds / SETTINGS.hazardCountInterval),
    );
    const speed = Math.min(
      SETTINGS.maxHazardSpeed,
      SETTINGS.hazardSpeed +
        Math.floor(seconds / SETTINGS.hazardSpeedInterval) *
          SETTINGS.hazardSpeedIncrease,
    );

    while (this.hazards.length < count) this.addHazard();
    for (const hazard of this.hazards) hazard.setSpeed(speed);
  }

  updateObstacles() {
    this.obstacles = generateObstacles(
      this.canvas.width,
      this.canvas.height,
      this.player,
    );
  }

  bindEvents() {
    this.titleScreen.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      this.start();
    });
    this.canvas.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      if (!this.started || this.ended) return;
      const rect = this.canvas.getBoundingClientRect();
      const click = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
      this.flash = { ...click, remaining: SETTINGS.flashSeconds };
      this.player.path = this.pathfinder.findPath(
        { x: this.player.x, y: this.player.y },
        click,
      );
    });

    document.addEventListener("keydown", (event) => {
      if (this.started && !this.ended && event.key.toLowerCase() === "s")
        this.player.path = [];
    });

    document
      .getElementById("restartButton")
      .addEventListener("click", () => location.reload());

    window.addEventListener("resize", () => {
      if (this.ended) return;
      this.renderer.resize();
      this.player.path = [];
      this.player.x = Math.max(
        this.player.radius,
        Math.min(this.canvas.width - this.player.radius, this.player.x),
      );
      this.player.y = Math.max(
        this.player.radius,
        Math.min(this.canvas.height - this.player.radius, this.player.y),
      );
      this.updateObstacles();
      this.pathfinder = new Pathfinder(
        this.obstacles,
        this.canvas.width,
        this.canvas.height,
      );
      for (const hazard of this.hazards)
        hazard.spawn(this.canvas.width, this.canvas.height);
      this.renderer.draw(
        this.player,
        this.obstacles,
        this.hazards,
        this.flash,
        this.meteor,
        this.laser,
      );
    });
  }

  collided(playerSegments, hazardSegments) {
    for (const p of playerSegments) {
      for (const h of hazardSegments) {
        const from = Math.max(p.t0, h.t0);
        const to = Math.min(p.t1, h.t1);
        if (to <= from) continue;
        if (
          sweptPlayerHazard(
            interpolate(p, from),
            interpolate(p, to),
            interpolate(h, from),
            interpolate(h, to),
            h.angle,
            this.player.radius,
            SETTINGS.hazardWidth / 2,
            SETTINGS.hazardHeight / 2,
          )
        )
          return true;
      }
    }
    return false;
  }

  // A player can cross the beam between frames, so test the whole path
  // during the portion of the frame when the laser is active.
  laserCollides(playerSegments, activeIntervals) {
    for (const active of activeIntervals) {
      for (const segment of playerSegments) {
        const startTime = Math.max(active.start, segment.t0);
        const endTime = Math.min(active.end, segment.t1);
        if (endTime <= startTime) continue;

        const start = interpolate(segment, startTime);
        const end = interpolate(segment, endTime);
        const axis = this.laser.axis === "horizontal" ? "y" : "x";
        const beamPosition = this.laser.coordinate;
        const collisionRadius = this.player.radius + SETTINGS.laserWidth / 2;
        const minimum = Math.min(start[axis], end[axis]);
        const maximum = Math.max(start[axis], end[axis]);

        if (
          minimum <= beamPosition + collisionRadius &&
          maximum >= beamPosition - collisionRadius
        )
          return true;
      }
    }
    return false;
  }

  meteorCollisionAt(playerSegments, impactTime) {
    // Find where the player actually was when the meteor reached the ground.
    const segment = playerSegments.find(
      (s) => impactTime >= s.t0 - 1e-8 && impactTime <= s.t1 + 1e-8,
    );
    const position = segment ? interpolate(segment, impactTime) : this.player;
    const distance = Math.hypot(
      position.x - this.meteor.x,
      position.y - this.meteor.y,
    );
    return distance <= SETTINGS.meteorRadius + this.player.radius;
  }

  endGame(time) {
    this.ended = true;
    this.player.path = [];
    const seconds = (time - this.startTime) / 1000;
    const points = Math.floor(seconds * SETTINGS.pointsPerSecond);
    this.finalScore.textContent = `Score: ${points.toLocaleString()} points`;
    this.survivalTime.textContent = `Time Survived: ${seconds.toFixed(2)} seconds`;
    document.body.style.backgroundColor = "";
    document.body.classList.remove("playing");
    document.body.classList.add("game-over");
    this.gameOverPanel.hidden = false;
  }

  update(time) {
    if (!this.started || this.ended) return;
    const dt =
      this.lastFrame === null
        ? 0
        : Math.min((time - this.lastFrame) / 1000, SETTINGS.maxDeltaSeconds);
    this.lastFrame = time;

    const playerSegments = this.player.move(dt);
    const seconds = (time - this.startTime) / 1000;
    this.updateDifficulty(seconds);
    const impactOffset = this.meteor.update(
      dt,
      this.canvas.width,
      this.canvas.height,
      seconds,
    );
    const meteorHit =
      impactOffset !== null &&
      this.meteorCollisionAt(playerSegments, impactOffset);
    const activeLaserIntervals = this.laser.update(
      dt,
      this.canvas.width,
      this.canvas.height,
      seconds,
    );
    const laserHit = this.laserCollides(playerSegments, activeLaserIntervals);
    const hit = this.hazards.some((hazard) => {
      const segments = hazard.move(dt, this.canvas.width, this.canvas.height);
      return this.collided(playerSegments, segments);
    });
    if (hit || meteorHit || laserHit) {
      this.endGame(time);
      return;
    }

    if (this.flash) {
      this.flash.remaining -= dt;
      if (this.flash.remaining <= 0) this.flash = null;
    }
    const score = Math.floor(
      ((time - this.startTime) / 1000) * SETTINGS.pointsPerSecond,
    );
    this.liveScore.textContent = `Score: ${score.toLocaleString()}`;
    this.renderer.draw(
      this.player,
      this.obstacles,
      this.hazards,
      this.flash,
      this.meteor,
      this.laser,
    );
    requestAnimationFrame((nextTime) => this.update(nextTime));
  }
}
