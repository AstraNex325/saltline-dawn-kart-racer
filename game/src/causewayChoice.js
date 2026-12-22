// causewayChoice: every lap the fork at the mudflats prices the choice on
// screen — the short causeway across the flats versus the long, safe high
// quay road — in seconds saved against grip, freshness and stall risk.
import { tideTable } from './tideTable.js';

export const causewayChoice = {
  typicalSpeed: 248, // world units per second on a clean lap
  price({ lap, dawn = 1, mainSectorLength, causewayLength, refits = {} }) {
    const tide = tideTable.forDawnLap(dawn, lap);
    const highRoadSeconds = mainSectorLength / this.typicalSpeed;
    if (tide.causewayState === 'drowned') {
      return {
        lap, state: 'drowned', available: false,
        highRoadSeconds: round1(highRoadSeconds), causewaySeconds: null,
        secondsSaved: 0, gripLossPct: 100, freshnessRisk: 0, stallRiskPct: 100,
        headline: 'CAUSEWAY DROWNED SHUT',
        detail: 'High quay road only — the flats are under the tide',
      };
    }
    let speedFactor = tide.speedFactor;
    if (tide.causewayState === 'awash') {
      if (refits.rainTires) speedFactor += 0.10;
      if (refits.wadingExhaust) speedFactor += 0.08;
    }
    const causewaySeconds = causewayLength / (this.typicalSpeed * speedFactor);
    const secondsSaved = highRoadSeconds - causewaySeconds;
    const awash = tide.causewayState === 'awash';
    return {
      lap, state: tide.causewayState, available: true,
      highRoadSeconds: round1(highRoadSeconds),
      causewaySeconds: round1(causewaySeconds),
      secondsSaved: round1(secondsSaved),
      gripLossPct: Math.round((1 - tide.gripFactor) * 100),
      freshnessRisk: awash ? (refits.insulatedBox ? 6 : 12) : 0,
      stallRiskPct: awash ? (refits.wadingExhaust ? 4 : 16) : 0,
      headline: awash ? 'AWASH CAUSEWAY or HIGH ROAD?' : 'DRY CAUSEWAY or HIGH ROAD?',
      detail: awash
        ? `Causeway saves ~${round1(secondsSaved)}s but grip -${Math.round((1 - tide.gripFactor) * 100)}%, spray soaks the catch`
        : `Causeway saves ~${round1(secondsSaved)}s, dry stone, no risk`,
    };
  },
  // Steering toward the causeway gate (left at the fork) commits the route.
  routeFromSteering(lateralIntent, lap) {
    if (!tideTable.causewayOpen(lap)) return 'highRoad';
    return lateralIntent < -0.15 ? 'causeway' : 'highRoad';
  },
};

function round1(v) { return Math.round(v * 10) / 10; }
