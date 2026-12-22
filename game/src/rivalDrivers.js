// rivalDrivers: seven AI fish-cart drivers of Saltmarsh Quay, each with a
// name, a racing line, a causeway appetite and honest capped rubber-banding.
import { tideTable } from './tideTable.js';

export const rivalDrivers = {
  roster: [
    { name: 'Maren', boat: 'Gullwing', color: '#e4572e', skill: 0.985, lineBias: -0.25, causewayAppetite: 0.85 },
    { name: 'Tobias', boat: 'Salt Pig', color: '#2a9d8f', skill: 0.972, lineBias: 0.30, causewayAppetite: 0.55 },
    { name: 'Ines', boat: 'Dawn Ledger', color: '#7b5ea7', skill: 0.965, lineBias: -0.45, causewayAppetite: 0.75 },
    { name: 'Piotr', boat: 'Herringbone', color: '#4361ee', skill: 0.955, lineBias: 0.15, causewayAppetite: 0.40 },
    { name: 'Suki', boat: 'Paper Lantern', color: '#ef476f', skill: 0.948, lineBias: -0.10, causewayAppetite: 0.65 },
    { name: 'Amos', boat: 'Old Bell', color: '#f4a261', skill: 0.938, lineBias: 0.45, causewayAppetite: 0.30 },
    { name: 'Ruth', boat: 'Net Mender', color: '#588157', skill: 0.928, lineBias: 0.0, causewayAppetite: 0.50 },
  ],
  // Honest rubber-banding: at most +-4%, fading out near the finish.
  rubberBandFactor(gapToPlayer, raceFraction) {
    const fade = raceFraction > 0.85 ? 0.3 : 1;
    const raw = Math.max(-0.04, Math.min(0.04, gapToPlayer / 2600));
    return 1 + raw * fade;
  },
  chooseRoute(driver, lap, rng) {
    if (!tideTable.causewayOpen(lap)) return 'highRoad';
    const appetite = lap === 2 ? driver.causewayAppetite * 0.55 : driver.causewayAppetite;
    return rng() < appetite ? 'causeway' : 'highRoad';
  },
  // Target lateral line: apex-seeking with a personal bias and wobble.
  targetLateral(driver, curvatureAhead, time) {
    const apex = Math.max(-0.7, Math.min(0.7, -curvatureAhead * 900));
    return Math.max(-0.85, Math.min(0.85, apex * 0.7 + driver.lineBias * 0.5 + Math.sin(time * 0.7 + driver.lineBias * 9) * 0.12));
  },
};
