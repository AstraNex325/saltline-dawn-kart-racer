// seasonLog: seven dawns at Saltmarsh Quay. The tide arrives 37 minutes
// later each dawn, standings accumulate by place points, and every dawn's
// auction earnings land in the ledger.
import { tideTable } from './tideTable.js';

export const seasonLog = {
  dawns: 7,
  placePoints: [10, 8, 6, 5, 4, 3, 2, 1],
  create(driverNames) {
    return {
      dawn: 1,
      standings: driverNames.map((name) => ({ name, points: 0, wins: 0, earnings: 0 })),
      ledger: [],
      finished: false,
    };
  },
  dawnInfo(dawn) {
    const lap2 = tideTable.forDawnLap(dawn, 2);
    return {
      dawn,
      tideMinuteOffset: lap2.tideMinuteOffset,
      lap2HeightM: lap2.heightM,
      note: dawn === 1 ? 'deepest lap-2 flood' : `tide ${lap2.tideMinuteOffset} min later`,
    };
  },
  // results: [{name, place, earnings}] for all 8 drivers of one dawn.
  applyResult(season, results) {
    for (const r of results) {
      const row = season.standings.find((s) => s.name === r.name);
      if (!row) continue;
      row.points += this.placePoints[Math.min(8, Math.max(1, r.place)) - 1];
      if (r.place === 1) row.wins += 1;
      row.earnings += r.earnings || 0;
    }
    season.ledger.push({ dawn: season.dawn, results: results.map((r) => ({ ...r })) });
    if (season.dawn >= this.dawns) season.finished = true;
    else season.dawn += 1;
    return season;
  },
  sortedStandings(season) {
    return [...season.standings].sort((a, b) => b.points - a.points || b.wins - a.wins || b.earnings - a.earnings);
  },
};
