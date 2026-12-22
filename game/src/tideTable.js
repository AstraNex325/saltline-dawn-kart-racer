// tideTable: the tide is the disaster system at Saltmarsh Quay. The mudflat
// causeway is dry on lap 1, awash and slippery on lap 2, and drowned shut on
// lap 3. Each dawn of the season the tide arrives 37 minutes later, which
// changes how deep the lap-2 flooding is.
export const tideTable = {
  laps: [
    { lap: 1, heightM: 0.4, causewayState: 'dry', gripFactor: 1.0, speedFactor: 1.0, label: 'DRY — causeway open' },
    { lap: 2, heightM: 1.6, causewayState: 'awash', gripFactor: 0.45, speedFactor: 0.62, label: 'AWASH — slippery, spray' },
    { lap: 3, heightM: 2.9, causewayState: 'drowned', gripFactor: 0.0, speedFactor: 0.0, label: 'DROWNED — causeway shut' },
  ],
  dawnTideShiftMinutes: 37,
  forLap(lap) {
    return this.laps[Math.min(3, Math.max(1, lap)) - 1];
  },
  // Dawn 1 floods deepest on lap 2; later dawns the tide is later, so the
  // lap-2 water is shallower but lap 3 still drowns the causeway shut.
  forDawnLap(dawn, lap) {
    const base = this.forLap(lap);
    const shift = (Math.min(7, Math.max(1, dawn)) - 1) * this.dawnTideShiftMinutes;
    const heightM = Math.round((base.heightM - (lap === 2 ? (dawn - 1) * 0.09 : 0)) * 100) / 100;
    return { ...base, dawn, heightM, tideMinuteOffset: shift };
  },
  causewayOpen(lap) {
    return this.forLap(lap).causewayState !== 'drowned';
  },
  // Seconds of margin before the causeway drowns, for the debrief: how far
  // ahead of the lap-3 flood the kart reached the merge point.
  tideMarginSeconds(lap, secondsIntoLap, lapSecondsEstimate = 21) {
    if (lap < 3) return Math.round((3 - lap) * lapSecondsEstimate - secondsIntoLap);
    return Math.round(-secondsIntoLap);
  },
};
