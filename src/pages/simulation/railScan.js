import { rack } from "../../lib/rowFrame.js";
import { hasLiveCrab } from "./crab/stock.js";

export function railStop(box) {
  return {
    x: (box.columnNumber - 1) * (rack.boxWidth + rack.gap),
    z: (box.tierNumber - 1) * rack.rise,
  };
}

// Distances in millimetres from the bottom left stop in the rack's local frame.
// The scene owns the clock. A single tick never skips a stop or captures in transit.
export function createRailScan(place, locations) {
  if (place.rail?.operationMode !== "Simulation") return null;
  const boxes = locations.filter(p => p.row.id === place.row.id).map(p => p.box);
  const route = boxes.filter(hasLiveCrab).sort((a, b) => a.tierNumber - b.tierNumber ||
    (a.tierNumber % 2 ? 1 : -1) * (a.columnNumber - b.columnNumber));
  const home = boxes.find(b => b.columnNumber === 1 && b.tierNumber === 1);
  let state = { phase: "home", box: home, paused: false, count: 0, auto: false };
  let position = { x: 0, z: 0 };
  let from, to, duration, elapsed;
  let speed = 1;

  function travel(box, auto = false, count = 0) {
    from = position;
    to = box ? railStop(box) : { x: 0, z: 0 };
    duration = Math.hypot(to.x - from.x, to.z - from.z) / 500;
    elapsed = 0;
    state = { box, auto, count, paused: false, phase: box ? "moving" : "returning" };
  }

  function tick(seconds) {
    if (state.paused || !["moving", "returning", "settling", "holding"].includes(state.phase)) return;
    elapsed += seconds * speed;
    if (state.phase === "holding") {
      if (elapsed >= .85) travel(route[state.count], true, state.count);
      return;
    }
    if (state.phase === "settling") {
      if (elapsed < .36) return;
      elapsed = 0;
      const count = state.count + 1;
      const phase = !state.auto ? "ready" : count === route.length ? "done" : "holding";
      state = { ...state, phase, count };
      return state.box;
    }
    if (elapsed >= duration) {
      position = to;
      elapsed = 0;
      state = state.box ? { ...state, phase: "settling" } : { ...state, phase: "home", box: home };
      return;
    }
    const t = elapsed / duration;
    const ease = t * t * (3 - 2 * t);
    position = { x: from.x + (to.x - from.x) * ease, z: from.z + (to.z - from.z) * ease };
  }

  return {
    place, boxes, route, tick,
    get state() { return state; },
    get position() { return position; },
    start() { if (route.length) travel(route[0], true); },
    move(id) {
      const box = boxes.find(b => b.id === id);
      if (box) travel(box);
    },
    home() { travel(null); },
    pause() {
      if (["home", "ready", "done"].includes(state.phase)) return;
      state = { ...state, paused: !state.paused };
    },
    setSpeed(value) { if ([.5, 1, 2, 4].includes(value)) speed = value; },
  };
}
