import { groupSignal } from "./equipmentStatus.js";
import { advanceLevels } from "./original/levels.mjs";
import { MAX_FLOW, rinse, tierRate, WASH_SECONDS } from "./original/simulation.mjs";

// The pump switches and the two 1–5 preview settings are independent.
// Re-evaluate the actual pipe rates on the same frame as the report, even
// if the browser is not driving a continuous animation (reduced motion).
function refreshFlow(state) {
  state.independentPumps = true;
  state.liftMotorMotion ??= state.liftMotion;
  advanceLevels(state, state.feedValves.map((_, i) => tierRate(state, i)), 0, MAX_FLOW);
}

export function pumpStep(value) {
  return Number.isInteger(value) && value >= 1 && value <= 5 ? value : 3;
}

// Keep simulated speeds and water volumes separate from the two-state output reports.
export function applyMachineStates(state, machines, readings, steps) {
  if (steps) {
    state.speed = pumpStep(steps.SOURCE_PUMP);
    state.liftSpeed = pumpStep(steps.SETTLING_PUMP);
  }
  if (!readings) {
    if (steps) refreshFlow(state);
    return;
  }
  const signals = {};
  for (const group of new Set(machines.map(e => e.controllerGroup))) {
    signals[group] = groupSignal(machines.filter(e => e.controllerGroup === group), readings);
  }
  state.signals = signals;
  const on = group => signals[group] === "on";
  state.controllerMode = true;
  state.pump = on("SOURCE_PUMP");
  state.liftPump = on("SETTLING_PUMP");
  state.air = on("AERATION");
  state.airLift = +state.air;
  state.skimmer = on("SKIMMER");
  state.foam = +state.skimmer;
  state.skimmerFlow = Number(state.skimmer && state.skimmerValve);
  refreshFlow(state);

  // In monitored mode the board owns the wash cycle. Repeated heartbeats
  // must not restart the motor or let the simulated timer turn it on.
  state.scheduled = state.sensor = false;
  const drum = signals.DRUM;
  state.drumOn = drum === "on";
  if (state.drumOn && !state.washLeft) rinse(state, "Controller");
  if (!state.drumOn && state.washLeft) {
    const pulse = state.effluent.pulses.at(-1);
    if (pulse) {
      pulse.duration = WASH_SECONDS - state.washLeft;
      if (!pulse.duration) state.effluent.pulses.pop();
    }
    state.washLeft = 0;
    state.lastWash = state.elapsed;
  }
  // A normal stop lets the remaining wash water run down the pipe. Do
  // not keep drawing an old rinse when the board can no longer be read.
  if (drum === "unknown") state.effluent.pulses.length = 0;
}

// The moved sections of a pipe use the same rates and integrated phases
// as the original fittings at either end. Never run an unrelated line
// just because one of the two pumps is on.
export function pipeFlow(s, start, run, counts) {
  const store = s.storage;
  const share = i => counts && store.taps ? counts[i] / Math.max(1,store.taps.counts[i]) : 1;
  if (run.kind === "waste") return [s.washLeft > 0 ? 1800 : 0, s.rotation, "sludge"];
  if (start === "SOURCE_TANK") {
    let rate = 0, motion = 0;
    for (const [i, valve] of s.feedValves.entries()) {
      rate += tierRate(s, i) * share(i);
      motion += valve.motion * share(i);
    }
    return [rate, motion / s.feedValves.length, "feed"];
  }
  if (start === "CULTURE") {
    let rate = 0, motion = 0;
    for (const [i, valve] of s.drainValves.entries()) {
      const fraction = share(i);
      if (run.branch !== "overflow") { rate += store.bottomDrain[i]*fraction; motion += valve.motion*fraction; }
      if (run.branch !== "drain") { rate += store.overflow[i]*fraction; motion += valve.overflowMotion*fraction; }
    }
    return [s.connected ? rate : 0, motion / s.drainValves.length, run.branch ?? "mixed"];
  }
  if (start === "FILTER") return [store.treatment / (run.diameter === 60 ? 2 : 1), store.travel, "clean"];
  if (start === "BIOFILTER") return [store.bioLink, store.bioTravel, "clean"];
  if (start === "SKIMMER") return run.diameter === 46 ? [store.dc9, s.dischargeMotion, "clean"]
    : [store.bottomLink, s.bypassMotion, "clean"];
  if (start === "SETTLING_TANK") return [store.transfer, s.liftMotion, "clean"];
  if (start === "CORAL_TANK") return [store.recovery, store.recoveryTravel, "clean"];
  return [0, 0, "clean"];
}

export function pipeMoving(s, start, run) {
  return pipeFlow(s, start, run)[0] > 0;
}

// Indicate activity, never measured flow. In particular, the DC9 and
// the bottom pipe have separate streams but share a single diagram row.
export function branchState(s, from, to) {
  const waste = to === "WASTE_PIT" || to === "DRAIN_TANK";
  if (waste) {
    if (s.washLeft > 0) return "washing";
    if (s.effluent.pulses.length) return "draining";
    return s.signals?.DRUM === "unknown" ? "unknown" : "stopped";
  }
  const moving = pipeMoving(s, from, {});
  if (from === "SKIMMER" && to === "SETTLING_TANK") {
    if (s.storage.dc9 > 0) return moving ? "both" : "dc9";
    if (moving) return "bypass";
    if (s.signals?.SKIMMER === "unknown" && s.skimmerValve) return "unknown";
  }
  if (moving) return "flowing";
  const pump = from === "SETTLING_TANK" || from === "CORAL_TANK" ? "SETTLING_PUMP" : "SOURCE_PUMP";
  return s.signals?.[pump] === "unknown" ? "unknown" : "stopped";
}
