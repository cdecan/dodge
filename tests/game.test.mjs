import test from "node:test";
import assert from "node:assert/strict";
import { Laser } from "../js/laser.js";
import { Meteor } from "../js/meteor.js";
import { Game } from "../js/game.js";
import { SETTINGS } from "../js/config.js";
import {
  pointHitsObstacle,
  segmentHitsObstacle,
} from "../js/obstacleShapes.js";
import { generateObstacles } from "../js/obstacles.js";

test("laser warning is red-only and harmless before activation", () => {
  const laser = new Laser();
  assert.deepEqual(laser.update(10, 800, 600, 10), []);
  assert.equal(laser.state, "warning");
  assert.deepEqual(laser.update(1.99, 800, 600, 11.99), []);
  assert.equal(laser.state, "warning");
  const intervals = laser.update(0.02, 800, 600, 12.01);
  assert.equal(intervals.length, 1);
  assert.ok(Math.abs(intervals[0].start - 0.01) < 1e-9);
  assert.ok(Math.abs(intervals[0].end - 0.02) < 1e-9);
  assert.equal(laser.state, "active");
});

test("laser difficulty increases twice as fast", () => {
  const laser = new Laser();
  assert.equal(laser.warningDuration(0), 2);
  assert.equal(laser.warningDuration(15), 1.5);
  assert.equal(laser.warningDuration(30), 1);
  assert.equal(laser.warningDuration(45), 0.5);
});

test("laser checks crossing between frame positions", () => {
  const game = Object.create(Game.prototype);
  game.player = { radius: 25 };
  game.laser = { axis: "horizontal", coordinate: 100 };
  const crossing = [
    { start: { x: 50, y: 50 }, end: { x: 50, y: 150 }, t0: 0, t1: 0.1 },
  ];
  assert.equal(game.laserCollides(crossing, [{ start: 0, end: 0.1 }]), true);
  assert.equal(game.laserCollides(crossing, []), false);
  assert.equal(game.laserCollides(crossing, [{ start: 0, end: 0.01 }]), false);
});

test("meteor charges before synchronized impact", () => {
  const meteor = new Meteor();
  meteor.update(5, 900, 700, 5);
  assert.equal(meteor.state, "warning");
  assert.equal(meteor.update(2.49, 900, 700, 7.49), null);
  assert.ok(meteor.fallProgress > 0);
  assert.notEqual(meteor.update(0.01, 900, 700, 7.5), null);
  assert.equal(meteor.state, "cooldown");
});

test("rotated polygon collision uses actual geometry", () => {
  const square = {
    x: 100,
    y: 100,
    radius: 40,
    angle: Math.PI / 4,
    shape: "square",
  };
  assert.equal(pointHitsObstacle({ x: 100, y: 100 }, square, 25), true);
  assert.equal(pointHitsObstacle({ x: 300, y: 300 }, square, 25), false);
  assert.equal(
    segmentHitsObstacle({ x: 0, y: 100 }, { x: 200, y: 100 }, square, 25),
    true,
  );
});

test("random obstacles avoid the player and remain within count limits", () => {
  for (let i = 0; i < 10; i++) {
    const obstacles = generateObstacles(1920, 1080, { x: 960, y: 540 });
    assert.ok(obstacles.length >= SETTINGS.minObstacleCount);
    assert.ok(obstacles.length <= SETTINGS.maxObstacleCount);
    for (const obstacle of obstacles) {
      assert.equal(
        pointHitsObstacle({ x: 960, y: 540 }, obstacle, SETTINGS.playerRadius),
        false,
      );
    }
  }
});
