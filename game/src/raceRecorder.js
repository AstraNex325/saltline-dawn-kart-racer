// raceRecorder: lap splits and sector splits for every kart, so the
// debrief can name a best lap and the causeway sector can be compared
// against the high quay road.
export const raceRecorder = {
  create() {
    return { lapSplits: [], sectorSplits: [], lapStartAt: 0, sectorStartAt: 0 };
  },
  startRace(rec, now) {
    rec.lapStartAt = now;
    rec.sectorStartAt = now;
  },
  recordLap(rec, lap, now) {
    const split = Math.round((now - rec.lapStartAt) * 100) / 100;
    rec.lapSplits.push({ lap, seconds: split });
    rec.lapStartAt = now;
    return split;
  },
  recordSector(rec, sectorName, route, now) {
    const split = Math.round((now - rec.sectorStartAt) * 100) / 100;
    rec.sectorSplits.push({ sectorName, route, seconds: split });
    rec.sectorStartAt = now;
    return split;
  },
  bestLap(rec) {
    if (!rec.lapSplits.length) return null;
    return rec.lapSplits.reduce((best, s) => (s.seconds < best.seconds ? s : best));
  },
  formatTime(seconds) {
    if (seconds == null || !isFinite(seconds)) return '--:--.--';
    const m = Math.floor(seconds / 60);
    const s = seconds - m * 60;
    return `${m}:${s.toFixed(2).padStart(5, '0')}`;
  },
};
