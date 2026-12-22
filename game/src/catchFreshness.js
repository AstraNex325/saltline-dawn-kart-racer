// catchFreshness: your fish cargo is the cargo that pays. Freshness drains
// with time, bumps and seawater spray; an ice bucket pickup restores it, and
// the auction price at the market arch depends on the grade you arrive with.
export const catchFreshness = {
  create(refits = {}) {
    return { value: 100, insulated: !!refits.insulatedBox, soakedSeconds: 0, bumps: 0, iceUsed: 0 };
  },
  tick(state, dt, { seawater = false } = {}) {
    const base = state.insulated ? 0.28 : 0.55;
    state.value -= base * dt;
    if (seawater) {
      state.value -= (state.insulated ? 1.1 : 2.4) * dt;
      state.soakedSeconds += dt;
    }
    state.value = clamp(state.value);
    return state.value;
  },
  bump(state, strength = 1) {
    state.bumps += 1;
    state.value = clamp(state.value - 3 * strength);
    return state.value;
  },
  applyIce(state) {
    state.iceUsed += 1;
    state.value = clamp(state.value + 26);
    return state.value;
  },
  grade(value) {
    if (value >= 85) return { grade: 'S', label: 'S — glistening', priceMultiplier: 1.6 };
    if (value >= 70) return { grade: 'A', label: 'A — bright-eyed', priceMultiplier: 1.3 };
    if (value >= 55) return { grade: 'B', label: 'B — marketable', priceMultiplier: 1.0 };
    if (value >= 40) return { grade: 'C', label: 'C — tired fish', priceMultiplier: 0.7 };
    return { grade: 'D', label: 'D — cat food', priceMultiplier: 0.4 };
  },
  priceFor(value, place) {
    const placeBase = [120, 95, 80, 66, 54, 44, 36, 28][Math.min(8, Math.max(1, place)) - 1];
    return Math.round(placeBase * this.grade(value).priceMultiplier);
  },
};

function clamp(v) { return Math.max(0, Math.min(100, v)); }
