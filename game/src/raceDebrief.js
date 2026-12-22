// raceDebrief: the finish report under the market arch — place, best lap,
// freshness grade, auction price earned, and the tide margin you beat.
import { catchFreshness } from './catchFreshness.js';
import { raceRecorder } from './raceRecorder.js';
import { tideTable } from './tideTable.js';

export const raceDebrief = {
  build({ place, freshnessValue, recorder, finishLap, secondsIntoFinalLap, pitStops = 0, iceUsed = 0, causewayLaps = [] }) {
    const grade = catchFreshness.grade(freshnessValue);
    const best = raceRecorder.bestLap(recorder);
    return {
      place,
      placeLabel: ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][Math.min(8, Math.max(1, place)) - 1],
      bestLap: best ? { lap: best.lap, seconds: best.seconds, text: raceRecorder.formatTime(best.seconds) } : null,
      lapSplits: recorder.lapSplits.map((s) => ({ lap: s.lap, text: raceRecorder.formatTime(s.seconds) })),
      freshness: Math.round(freshnessValue),
      freshnessGrade: grade.grade,
      freshnessLabel: grade.label,
      earnings: catchFreshness.priceFor(freshnessValue, place),
      tideMarginSeconds: tideTable.tideMarginSeconds(finishLap, secondsIntoFinalLap),
      pitStops,
      iceUsed,
      causewayLaps,
      headline: place === 1 ? 'FIRST TO THE AUCTION BELL' : `HOME ${['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][place - 1]} AT THE MARKET ARCH`,
    };
  },
};
