// kartDamage: tire wear on wet stone and engine heat from boosting. Worn
// tires and a hot engine cost top speed; a pit stop under the market arch
// repairs both, at a fixed time cost.
export const kartDamage = {
  pitStopSeconds: 3.5,
  create(refits = {}) {
    return { tireWear: 0, engineHeat: 0, rainTires: !!refits.rainTires, pitStops: 0 };
  },
  tick(state, dt, { wetStone = false, drifting = false, boosting = false, curvatureLoad = 0 } = {}) {
    let wear = 0.22 + curvatureLoad * 0.9;
    if (wetStone) wear += state.rainTires ? 0.35 : 0.95;
    if (drifting) wear += 1.15;
    state.tireWear = clamp(state.tireWear + wear * dt);
    state.engineHeat = clamp(state.engineHeat + (boosting ? 16 * dt : -7 * dt));
    return state;
  },
  // Fraction of top speed the kart can still use.
  speedFactor(state) {
    const tirePenalty = state.tireWear > 55 ? (state.tireWear - 55) / 45 * 0.16 : 0;
    const heatPenalty = state.engineHeat > 75 ? (state.engineHeat - 75) / 25 * 0.14 : 0;
    return 1 - tirePenalty - heatPenalty;
  },
  gripFactor(state) {
    return 1 - Math.max(0, state.tireWear - 40) / 60 * 0.35;
  },
  needsPit(state) {
    return state.tireWear > 62 || state.engineHeat > 82;
  },
  pitRepair(state) {
    state.tireWear = 4;
    state.engineHeat = 8;
    state.pitStops += 1;
    return this.pitStopSeconds;
  },
};

function clamp(v) { return Math.max(0, Math.min(100, v)); }
