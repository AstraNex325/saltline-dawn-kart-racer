// itemPickups: harbour item boxes on the quay. An ice bucket restores catch
// freshness, a tailwind sail boosts, a gull flock slows the kart ahead, and
// a dropped net slows the kart behind. Boxes respawn after a few seconds.
export const itemPickups = {
  catalog: [
    { id: 'iceBucket', name: 'ICE BUCKET', short: 'ICE', color: '#7fd4e8', blurb: '+26 catch freshness' },
    { id: 'tailwindSail', name: 'TAILWIND SAIL', short: 'SAIL', color: '#ffd166', blurb: '2.2s harbour-wind boost' },
    { id: 'gullFlock', name: 'GULL FLOCK', short: 'GULLS', color: '#ffffff', blurb: 'mobs the kart ahead' },
    { id: 'droppedNet', name: 'DROPPED NET', short: 'NET', color: '#8a6f4d', blurb: 'tangles kart behind' },
  ],
  byId(id) { return this.catalog.find((i) => i.id === id) || null; },
  // Comeback weighting: trailing karts draw stronger items more often.
  roll(rng, place) {
    const weights = place <= 2 ? [34, 22, 24, 20] : place <= 5 ? [26, 30, 26, 18] : [20, 38, 28, 14];
    let r = rng() * 100;
    for (let i = 0; i < weights.length; i++) {
      r -= weights[i];
      if (r <= 0) return this.catalog[i].id;
    }
    return 'iceBucket';
  },
  // Item box rows: fractions of lap distance, three lanes across the quay.
  boxRows: [0.10, 0.24, 0.38, 0.52, 0.66, 0.82, 0.94],
  makeBoxes(trackLength) {
    const boxes = [];
    for (const frac of this.boxRows) {
      for (const lateral of [-0.55, 0, 0.55]) {
        boxes.push({ s: frac * trackLength, lateral, active: true, respawnAt: 0 });
      }
    }
    return boxes;
  },
  gullSlowSeconds: 1.6,
  netSlowSeconds: 1.8,
  sailBoostSeconds: 2.2,
};
