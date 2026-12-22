// SALTLINE DAWN: race the fish carts over Saltmarsh Quay and beat the tide
// before it drowns the causeway. Eight fish-cart drivers race the morning
// catch to the market arch over three laps; the tide floods the mudflat
// causeway shortcut lap by lap, so every lap prices a choice. Systems live
// in their own files: tideTable, causewayChoice, catchFreshness, kartDamage,
// itemPickups, rivalDrivers, refitCatalog, seasonLog, raceDebrief,
// raceRecorder, harbourTrack, renderHarbour, audioSynth.
import { harbourTrack } from './harbourTrack.js';
import { tideTable } from './tideTable.js';
import { causewayChoice } from './causewayChoice.js';
import { catchFreshness } from './catchFreshness.js';
import { kartDamage } from './kartDamage.js';
import { itemPickups } from './itemPickups.js';
import { rivalDrivers } from './rivalDrivers.js';
import { refitCatalog } from './refitCatalog.js';
import { seasonLog } from './seasonLog.js';
import { raceDebrief } from './raceDebrief.js';
import { raceRecorder } from './raceRecorder.js';
import { audioSynth } from './audioSynth.js';
import { drawHarbourWorld, drawMinimap, panel, roundRect, dawnPalette } from './renderHarbour.js';

const W = 1280, H = 800;
const canvas = document.getElementById('game');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const shotMode = shot !== null;

let rngState = (Number(params.get('seed')) || 20261223) >>> 0;
function rng() {
  rngState |= 0; rngState = (rngState + 0x6D2B79F5) | 0;
  let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const PLAYER_NAME = 'You';
const ALL_NAMES = [PLAYER_NAME, ...rivalDrivers.roster.map((d) => d.name)];

// ---- persistent season + wallet (localStorage; staged shots use fixtures)
function loadSave() {
  if (shotMode) return null;
  try { return JSON.parse(localStorage.getItem('saltline-dawn-v1')); } catch { return null; }
}
function persist() {
  if (shotMode) return;
  try {
    localStorage.setItem('saltline-dawn-v1', JSON.stringify({
      wallet: game.wallet, season: game.season,
    }));
  } catch { /* private mode: play on without saving */ }
}
const save = loadSave();

const game = {
  view: { W, H, camX: 0, camY: 520, zoom: 0.92, time: 0 },
  state: 'countdown',
  countdown: 3.4,
  raceTime: 0,
  dawn: 1,
  wallet: save?.wallet || { coins: 60, owned: {} },
  season: save?.season || seasonLog.create(ALL_NAMES),
  karts: [],
  boxes: [],
  nets: [],
  particles: [],
  banner: '',
  bannerUntil: 0,
  debrief: null,
  seasonApplied: false,
  pitTimer: 0,
  keys: new Set(),
  pointerSteer: 0,
  clickZones: [],
  muted: false,
};
game.dawn = game.season.dawn || 1;
Object.defineProperty(game, 'player', { get() { return this.karts.find((k) => k.isPlayer); } });
Object.defineProperty(game, 'playerLap', {
  get() { const p = this.player; return p ? Math.min(3, Math.max(1, p.lap)) : 1; },
});

function makeKart(name, color, isPlayer, slot, driver = null) {
  const progress = -30 - Math.floor(slot / 2) * 58;
  return {
    name, color, isPlayer, driver,
    progress, s: harbourTrack.wrapS(progress),
    lateral: slot % 2 ? 0.45 : -0.45,
    lateralVel: 0, speed: 0, route: 'highRoad', routeLap: 0,
    lap: 1, place: slot + 1, finished: false, finishTime: null, finishPlace: null,
    item: null, itemTimer: 2 + rng() * 4,
    boostTimer: 0, slowTimer: 0, stallTimer: 0, driftCharge: 0, driftVisual: 0,
    freshness: catchFreshness.create(game.wallet.owned),
    damage: kartDamage.create(game.wallet.owned),
    recorder: raceRecorder.create(),
    causewayLaps: [], sectorStartAt: null, pitDoneLap: 0, bumpCooldown: 0,
  };
}

function setupRace(dawn) {
  game.dawn = dawn;
  game.state = 'countdown';
  game.countdown = 3.4;
  game.raceTime = 0;
  game.debrief = null;
  game.seasonApplied = false;
  game.nets = [];
  game.particles = [];
  game.pitTimer = 0;
  game.boxes = itemPickups.makeBoxes(harbourTrack.length);
  const order = [
    { name: 'Maren', slot: 0 }, { name: 'Tobias', slot: 1 },
    { name: PLAYER_NAME, slot: 2 }, { name: 'Ines', slot: 3 },
    { name: 'Piotr', slot: 4 }, { name: 'Suki', slot: 5 },
    { name: 'Amos', slot: 6 }, { name: 'Ruth', slot: 7 },
  ];
  game.karts = order.map((entry) => {
    if (entry.name === PLAYER_NAME) return makeKart(PLAYER_NAME, '#ffb703', true, entry.slot);
    const driver = rivalDrivers.roster.find((d) => d.name === entry.name);
    return makeKart(driver.name, driver.color, false, entry.slot, driver);
  });
  for (const kart of game.karts) raceRecorder.startRace(kart.recorder, 0);
  updatePlaces();
  banner(`DAWN ${dawn} OF 7 — LAP 1 CAUSEWAY DRY, LAP 3 IT DROWNS`, 4.2);
  statusEl.textContent = 'Saltline Dawn: countdown on the Saltmarsh Quay grid.';
}

function banner(text, seconds = 2.6) {
  game.banner = text;
  game.bannerUntil = game.view.time + seconds;
}

function updatePlaces() {
  const sorted = [...game.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((kart, i) => { kart.place = i + 1; });
  return sorted;
}

function forkDistanceAhead(kart) {
  let d = harbourTrack.forkS - kart.s;
  if (d < 0) d += harbourTrack.length;
  return d;
}

function chooseRouteAtFork(kart) {
  const lap = Math.min(3, kart.lap);
  if (kart.isPlayer) {
    kart.route = causewayChoice.routeFromSteering(kart.lateral, lap);
  } else {
    kart.route = rivalDrivers.chooseRoute(kart.driver, lap, rng);
  }
  kart.routeLap = lap;
  kart.sectorStartAt = game.raceTime;
  if (kart.route === 'causeway') kart.causewayLaps.push(lap);
  if (kart.isPlayer) {
    banner(kart.route === 'causeway'
      ? (lap === 2 ? 'AWASH CAUSEWAY — HOLD YOUR LINE, SPRAY!' : 'DRY CAUSEWAY — SHORT CUT!')
      : (lap === 3 ? 'CAUSEWAY DROWNED — HIGH QUAY ROAD' : 'HIGH QUAY ROAD — SAFE AND LONG'), 2.4);
  }
}

function useItem(kart) {
  if (!kart.item || kart.finished) return;
  const item = kart.item;
  kart.item = null;
  const sorted = updatePlaces();
  if (item === 'iceBucket') {
    catchFreshness.applyIce(kart.freshness);
    if (kart.isPlayer) { banner('ICE BUCKET — CATCH FRESHENED +26', 1.8); audioSynth.pickup(); }
    spawnParticles(kart, '#bdeffc', 14);
  } else if (item === 'tailwindSail') {
    kart.boostTimer = itemPickups.sailBoostSeconds;
    if (kart.isPlayer) { banner('TAILWIND SAIL — BOOST!', 1.8); audioSynth.boost(); }
  } else if (item === 'gullFlock') {
    const ahead = sorted.filter((k) => k !== kart && !k.finished && k.progress > kart.progress)
      .sort((a, b) => a.progress - b.progress)[0];
    if (ahead && ahead.progress - kart.progress < 900) {
      ahead.slowTimer = Math.max(ahead.slowTimer, itemPickups.gullSlowSeconds);
      spawnParticles(ahead, '#ffffff', 18);
      if (kart.isPlayer) banner(`GULL FLOCK MOB ${ahead.name.toUpperCase()}!`, 1.8);
      if (ahead.isPlayer) banner('GULLS MOB YOUR CART!', 1.8);
    }
    audioSynth.gullCry();
  } else if (item === 'droppedNet') {
    game.nets.push({
      s: harbourTrack.wrapS(kart.s - 46), route: kart.route, lateral: kart.lateral,
      owner: kart.name, expiresAt: game.raceTime + 14,
    });
    if (kart.isPlayer) banner('NET DROPPED BEHIND YOU', 1.8);
  }
}

function spawnParticles(kart, color, count, spread = 46) {
  const p = harbourTrack.posAt(kart.s, kart.route, kart.lateral);
  for (let i = 0; i < count; i++) {
    game.particles.push({
      x: p.x + (rng() - 0.5) * spread, y: p.y + (rng() - 0.5) * spread,
      vx: (rng() - 0.5) * 90, vy: -30 - rng() * 80,
      r: 3 + rng() * 6, color, life: 0.7 + rng() * 0.7, maxLife: 1.4,
    });
  }
}

function finishKart(kart) {
  kart.finished = true;
  kart.finishTime = game.raceTime;
  const sorted = updatePlaces();
  kart.finishPlace = sorted.indexOf(kart) + 1;
  raceRecorder.recordLap(kart.recorder, 3, game.raceTime);
  if (kart.isPlayer) {
    const secondsIntoFinalLap = kart.recorder.lapSplits.length
      ? game.raceTime - kart.recorder.lapSplits.reduce((sum, s) => sum + s.seconds, 0) + (kart.recorder.lapSplits.at(-1)?.seconds || 0)
      : game.raceTime;
    game.debrief = raceDebrief.build({
      place: kart.finishPlace,
      freshnessValue: kart.freshness.value,
      recorder: kart.recorder,
      finishLap: 3,
      secondsIntoFinalLap: Math.max(0, secondsIntoFinalLap),
      pitStops: kart.damage.pitStops,
      iceUsed: kart.freshness.iceUsed,
      causewayLaps: kart.causewayLaps,
    });
    game.state = 'debrief';
    audioSynth.bell();
    spawnParticles(kart, '#ffd166', 42, 130);
    spawnParticles(kart, '#ffffff', 26, 110);
    statusEl.textContent = `Finished ${game.debrief.placeLabel}. Press Enter for the season log.`;
  }
}

function applySeasonOnce() {
  if (game.seasonApplied || !game.debrief) return;
  game.seasonApplied = true;
  const sorted = updatePlaces();
  const results = sorted.map((kart, i) => ({
    name: kart.name,
    place: kart.finishPlace || i + 1,
    earnings: kart.isPlayer ? game.debrief.earnings : catchFreshness.priceFor(kart.freshness.value, i + 1),
  }));
  seasonLog.applyResult(game.season, results);
  game.wallet.coins += game.debrief.earnings;
  persist();
}

function stepKart(kart, dt) {
  if (kart.finished) {
    kart.speed = Math.max(0, kart.speed - 120 * dt);
  }
  const lap = Math.min(3, Math.max(1, kart.lap));
  const tide = tideTable.forDawnLap(game.dawn, lap);
  const onCauseway = kart.route === 'causeway' && harbourTrack.inCausewaySector(kart.s);
  const curvature = harbourTrack.curvatureAhead(kart.s, kart.route);
  const effects = refitCatalog.effects(game.wallet.owned);

  // Route commitment at the fork.
  const distFork = forkDistanceAhead(kart);
  if (distFork < 26 && kart.routeLap !== lap && kart.progress > 0) chooseRouteAtFork(kart);
  if (kart.sectorStartAt !== null && harbourTrack.wrapS(kart.s) > harbourTrack.mergeS - 10
      && harbourTrack.wrapS(kart.s) < harbourTrack.mergeS + 160 && kart.routeLap === lap) {
    raceRecorder.recordSector(kart.recorder, 'mudflat fork to merge', kart.route, game.raceTime);
    kart.sectorStartAt = null;
  }

  // --- speed model
  let maxSpeed = 276;
  if (!kart.isPlayer) {
    const gap = game.player ? kart.progress - game.player.progress : 0;
    const raceFraction = Math.max(0, Math.min(1, kart.progress / (3 * harbourTrack.length)));
    maxSpeed *= kart.driver.skill * rivalDrivers.rubberBandFactor(-gap, raceFraction) / 0.972;
  }
  const safeCorner = 292 - Math.abs(curvature) * 9200;
  maxSpeed = Math.min(maxSpeed, Math.max(148, safeCorner) + (kart.boostTimer > 0 ? 58 : 0));
  if (onCauseway && tide.causewayState === 'awash') {
    let factor = tide.speedFactor;
    if (kart.isPlayer && game.wallet.owned.rainTires) factor += 0.10;
    if (kart.isPlayer && game.wallet.owned.wadingExhaust) factor += 0.08;
    maxSpeed *= factor / 0.62 * 0.78;
    // Stall risk in the flooding causeway.
    const stallChance = 0.16 * (kart.isPlayer ? effects.stallRiskFactor : 1);
    if (kart.stallTimer <= 0 && rng() < stallChance * dt) {
      kart.stallTimer = 1.15;
      if (kart.isPlayer) banner('ENGINE COUGHS IN THE FLOODWATER!', 1.6);
      spawnParticles(kart, '#bdeffc', 16);
    }
  }
  if (kart.boostTimer > 0) maxSpeed *= 1.30;
  if (kart.slowTimer > 0) maxSpeed *= 0.46;
  if (kart.stallTimer > 0) maxSpeed = Math.min(maxSpeed, 62);
  maxSpeed *= kartDamage.speedFactor(kart.damage);

  let throttle = 0, brake = 0, steer = 0, drifting = false;
  if (kart.isPlayer && game.state === 'racing' && game.pitTimer <= 0) {
    const k = game.keys;
    throttle = (k.has('ArrowUp') || k.has('KeyW')) ? 1 : 0.55; // gentle auto-roll
    brake = (k.has('ArrowDown') || k.has('KeyS')) ? 1 : 0;
    steer = ((k.has('ArrowRight') || k.has('KeyD')) ? 1 : 0)
          - ((k.has('ArrowLeft') || k.has('KeyA')) ? 1 : 0) + game.pointerSteer;
    drifting = k.has('ShiftLeft') || k.has('ShiftRight');
  } else if (!kart.isPlayer && game.state === 'racing') {
    throttle = 1;
    const target = rivalDrivers.targetLateral(kart.driver, curvature, game.raceTime);
    // Steer toward the causeway gate when the chosen route needs it.
    let desired = target;
    if (distFork < 520 && kart.routeLap !== lap) {
      const wantsCauseway = tideTable.causewayOpen(lap)
        && rng() < 0; // decided at the fork; line up by appetite below
      desired = kart.driver.causewayAppetite > 0.55 && lap < 3 ? -0.55 : 0.4;
      void wantsCauseway;
    }
    steer = Math.max(-1, Math.min(1, (desired - kart.lateral) * 2.4));
    kart.itemTimer -= dt;
    if (kart.item && kart.itemTimer <= 0) {
      useItem(kart);
      kart.itemTimer = 3 + rng() * 5;
    }
    if (kartDamage.needsPit(kart.damage) && lap === 2 && kart.pitDoneLap !== lap
        && (kart.s < 140 || kart.s > harbourTrack.length - 140)) {
      kart.pitDoneLap = lap;
      kartDamage.pitRepair(kart.damage);
      kart.slowTimer = Math.max(kart.slowTimer, kartDamage.pitStopSeconds * 0.55);
    }
  }

  const accel = 168 * (kart.isPlayer ? effects.accelerationFactor : 1);
  if (game.pitTimer > 0 && kart.isPlayer) {
    kart.speed = Math.max(0, kart.speed - 320 * dt);
  } else if (brake) {
    kart.speed = Math.max(52, kart.speed - 300 * dt);
  } else if (kart.speed < maxSpeed) {
    kart.speed = Math.min(maxSpeed, kart.speed + accel * throttle * dt);
  } else {
    kart.speed = Math.max(maxSpeed, kart.speed - 190 * dt);
  }

  // --- lateral movement, drift and curvature push
  const grip = (onCauseway && tide.causewayState === 'awash' ? tide.gripFactor : 1)
    * kartDamage.gripFactor(kart.damage)
    * (kart.isPlayer && game.wallet.owned.rainTires ? 1.18 : 1);
  const steerRate = (drifting ? 2.5 : 1.75) * Math.min(1, grip + 0.25);
  kart.lateralVel += (steer * steerRate - kart.lateralVel * 5.2) * dt * 3.2;
  kart.lateral += kart.lateralVel * dt;
  kart.lateral += -curvature * kart.speed * kart.speed * 0.0000016 * dt * 60 * (drifting ? 0.35 : 1);
  if (kart.lateral > 0.92 || kart.lateral < -0.92) {
    kart.lateral = Math.max(-0.92, Math.min(0.92, kart.lateral));
    kart.lateralVel *= -0.25;
    kart.speed *= 1 - 0.55 * dt;
    kart.damage.tireWear = Math.min(100, kart.damage.tireWear + 2.2 * dt);
  }
  kart.driftVisual += (((drifting && steer !== 0) ? steer * 0.38 : steer * 0.10) - kart.driftVisual) * Math.min(1, dt * 9);
  if (kart.isPlayer && drifting && Math.abs(steer) > 0 && kart.speed > 150) {
    kart.driftCharge = Math.min(1.4, kart.driftCharge + dt * (game.wallet.owned.lightFrame ? 1.2 : 1));
    spawnParticles(kart, '#ffffff', 1, 18);
  }

  // --- progress along the lap (causeway sector is physically shorter)
  let ds = kart.speed * dt;
  if (onCauseway) ds *= harbourTrack.mainSectorLength / harbourTrack.causewayLength;
  const prevLap = kart.lap;
  kart.progress += ds;
  kart.s = harbourTrack.wrapS(kart.progress);
  kart.lap = Math.floor(Math.max(0, kart.progress) / harbourTrack.length) + 1;
  if (kart.lap > prevLap && kart.lap <= 3) {
    raceRecorder.recordLap(kart.recorder, prevLap, game.raceTime);
    if (kart.isPlayer) {
      const t = tideTable.forLap(kart.lap);
      banner(`LAP ${kart.lap}/3 — TIDE ${t.heightM.toFixed(1)}m, CAUSEWAY ${t.causewayState.toUpperCase()}`, 2.8);
      audioSynth.bell();
    }
  }
  if (!kart.finished && kart.progress >= 3 * harbourTrack.length) finishKart(kart);

  // --- interlocked systems tick
  catchFreshness.tick(kart.freshness, dt, { seawater: onCauseway && tide.causewayState === 'awash' });
  kartDamage.tick(kart.damage, dt, {
    wetStone: onCauseway && tide.causewayState === 'awash',
    drifting: drifting && Math.abs(steer) > 0,
    boosting: kart.boostTimer > 0,
    curvatureLoad: Math.min(1, Math.abs(curvature) * 130),
  });
  kart.boostTimer = Math.max(0, kart.boostTimer - dt);
  kart.slowTimer = Math.max(0, kart.slowTimer - dt);
  kart.stallTimer = Math.max(0, kart.stallTimer - dt);
  kart.bumpCooldown = Math.max(0, kart.bumpCooldown - dt);
  if (onCauseway && tide.causewayState === 'awash' && kart.speed > 70 && rng() < 0.75) {
    spawnParticles(kart, '#dff6fb', 2, 34);
  }

  // --- item boxes and nets
  if (!kart.item && !kart.finished) {
    for (const box of game.boxes) {
      if (!box.active) continue;
      let d = Math.abs(harbourTrack.wrapS(kart.s - box.s + harbourTrack.length / 2) - harbourTrack.length / 2);
      if (d < 30 && Math.abs(kart.lateral - box.lateral) < 0.42) {
        box.active = false;
        box.respawnAt = game.raceTime + 6;
        kart.item = itemPickups.roll(rng, kart.place);
        if (kart.isPlayer) {
          banner(`${itemPickups.byId(kart.item).name} — SPACE TO USE`, 1.7);
          audioSynth.pickup();
        }
        break;
      }
    }
  }
  for (const net of game.nets) {
    if (net.owner === kart.name || kart.slowTimer > 0) continue;
    let d = Math.abs(harbourTrack.wrapS(kart.s - net.s + harbourTrack.length / 2) - harbourTrack.length / 2);
    if (d < 26 && Math.abs(kart.lateral - net.lateral) < 0.4 && kart.route === net.route) {
      kart.slowTimer = itemPickups.netSlowSeconds;
      net.expiresAt = 0;
      spawnParticles(kart, '#8a6f4d', 12);
      if (kart.isPlayer) banner('TANGLED IN A DROPPED NET!', 1.8);
    }
  }
}

function stepBumps(dt) {
  for (let i = 0; i < game.karts.length; i++) {
    for (let j = i + 1; j < game.karts.length; j++) {
      const a = game.karts[i], b = game.karts[j];
      if (Math.abs(a.progress - b.progress) < 34 && Math.abs(a.lateral - b.lateral) < 0.34
          && a.route === b.route && harbourTrack.inCausewaySector(a.s) === harbourTrack.inCausewaySector(b.s)) {
        const push = a.lateral < b.lateral ? -1 : 1;
        a.lateral += push * 0.55 * dt;
        b.lateral -= push * 0.55 * dt;
        const avg = (a.speed + b.speed) / 2;
        a.speed += (avg - a.speed) * 0.4;
        b.speed += (avg - b.speed) * 0.4;
        for (const kart of [a, b]) {
          if (kart.bumpCooldown <= 0 && Math.abs(a.speed - b.speed) > 8) {
            kart.bumpCooldown = 1.2;
            catchFreshness.bump(kart.freshness, 0.7);
            spawnParticles(kart, '#ffd166', 6, 26);
            if (kart.isPlayer) { banner('BUMP! FISH SLOSH IN THE CRATE', 1.3); audioSynth.bump(); }
          }
        }
      }
    }
  }
}

function update(dt) {
  game.view.time += dt;
  if (game.state === 'countdown') {
    const before = Math.ceil(game.countdown);
    game.countdown -= dt;
    const after = Math.ceil(game.countdown);
    if (after !== before && after >= 0) audioSynth.countdown(after === 0);
    if (game.countdown <= 0) {
      game.state = 'racing';
      banner('GO! BEAT THE TIDE TO THE MARKET ARCH', 2.2);
      statusEl.textContent = 'Racing. Arrow keys or WASD drive, Shift drifts, Space uses your item.';
    }
  } else if (game.state === 'racing' || game.state === 'debrief') {
    if (game.state === 'racing') game.raceTime += dt;
    if (game.pitTimer > 0) {
      game.pitTimer -= dt;
      if (game.pitTimer <= 0) {
        kartDamage.pitRepair(game.player.damage);
        banner('PIT DONE — FRESH TIRES, COOL ENGINE', 2);
      }
    }
    for (const kart of game.karts) stepKart(kart, dt);
    stepBumps(dt);
    updatePlaces();
    for (const box of game.boxes) {
      if (!box.active && game.raceTime >= box.respawnAt) box.active = true;
    }
    game.nets = game.nets.filter((n) => n.expiresAt > game.raceTime);
  }
  for (const p of game.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt; p.life -= dt;
  }
  game.particles = game.particles.filter((p) => p.life > 0);
  // Camera follows the player, looking a little ahead.
  const player = game.player;
  if (player && !shotMode) {
    const p = harbourTrack.posAt(player.s, player.route, player.lateral);
    const lookX = p.x + p.tx * 90, lookY = p.y + p.ty * 90;
    const k = Math.min(1, dt * 3.4);
    game.view.camX += (lookX - game.view.camX) * k;
    game.view.camY += (lookY - game.view.camY) * k;
    game.view.zoom += (0.98 - game.view.zoom) * Math.min(1, dt * 1.5);
  }
  if (!game.muted) audioSynth.engine(player ? player.speed / 330 : 0, player?.boostTimer > 0);
}

// ---------------------------------------------------------------- HUD
function text(str, x, y, size, color = dawnPalette.ink, align = 'left', weight = 'bold') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function gauge(x, y, w, label, value, color, suffix = '') {
  text(label, x, y, 15);
  ctx.fillStyle = 'rgba(38,50,56,0.16)';
  roundRect(ctx, x, y + 11, w, 15, 7); ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y + 11, Math.max(8, w * Math.max(0, Math.min(100, value)) / 100), 15, 7); ctx.fill();
  text(`${Math.round(value)}${suffix}`, x + w + 8, y + 18, 16);
}

function drawHUD() {
  const player = game.player;
  const sorted = updatePlaces();
  const lap = game.playerLap;
  const tide = tideTable.forDawnLap(game.dawn, lap);
  game.clickZones = [];

  // Position + lap, top left.
  panel(ctx, 18, 16, 252, 104);
  text(`${player.place}${['st', 'nd', 'rd', 'th', 'th', 'th', 'th', 'th'][player.place - 1]} / 8`, 36, 50, 44);
  text(`LAP ${lap}/3`, 36, 94, 27, dawnPalette.teal);
  text(raceRecorder.formatTime(game.raceTime), 158, 94, 21);

  // Tide gauge, top centre.
  panel(ctx, 438, 16, 404, 104);
  text(`TIDE ${tide.heightM.toFixed(1)}m — CAUSEWAY ${tide.causewayState.toUpperCase()}`, 640, 42, 21,
    tide.causewayState === 'drowned' ? dawnPalette.red : tide.causewayState === 'awash' ? '#c25e10' : dawnPalette.teal, 'center');
  const tideFrac = tide.heightM / 3.2;
  ctx.fillStyle = 'rgba(38,50,56,0.16)';
  roundRect(ctx, 472, 62, 336, 18, 9); ctx.fill();
  ctx.fillStyle = tide.causewayState === 'drowned' ? dawnPalette.red : '#2fa8a0';
  roundRect(ctx, 472, 62, 336 * tideFrac, 18, 9); ctx.fill();
  text('lap 1 dry · lap 2 awash · lap 3 drowned', 640, 100, 16, dawnPalette.ink, 'center', 'normal');

  if (game.state !== 'debrief') drawMinimap(ctx, 1006, 16, 256, 196, game);

  // Positions tower under the minimap (hidden behind the debrief report).
  if (game.state !== 'debrief') {
  panel(ctx, 1006, 224, 256, 8 * 27 + 44);
  text('POSITIONS', 1022, 244, 17, dawnPalette.teal);
  sorted.forEach((kart, i) => {
    const y = 272 + i * 27;
    ctx.fillStyle = kart.color;
    roundRect(ctx, 1022, y - 9, 18, 18, 5); ctx.fill();
    text(`${i + 1}. ${kart.isPlayer ? 'YOU' : kart.name}`, 1050, y, 18,
      kart.isPlayer ? '#b77900' : dawnPalette.ink);
    const gap = kart.isPlayer ? '' : `${kart.progress > player.progress ? '+' : ''}${((kart.progress - player.progress) / 235).toFixed(1)}s`;
    text(kart.finished ? 'FIN' : gap, 1246, y, 15, dawnPalette.ink, 'right', 'normal');
  });

  }
  // Freshness + damage, bottom left.
  panel(ctx, 18, 618, 330, 164);
  text('YOUR CATCH & CART', 36, 642, 17, dawnPalette.teal);
  const fresh = player.freshness.value;
  gauge(36, 664, 216, `FRESHNESS ${catchFreshness.grade(fresh).grade}`, fresh,
    fresh > 65 ? '#2a9d8f' : fresh > 45 ? '#e9a13b' : dawnPalette.red);
  gauge(36, 706, 216, 'TIRE WEAR', player.damage.tireWear,
    player.damage.tireWear > 62 ? dawnPalette.red : '#8a6f4d');
  gauge(36, 748, 216, 'ENGINE HEAT', player.damage.engineHeat,
    player.damage.engineHeat > 82 ? dawnPalette.red : '#e07a1f');
  if (kartDamage.needsPit(player.damage)) {
    text('P = PIT AT MARKET ARCH', 36, 788 - 14, 15, dawnPalette.red);
  }

  // Item slot + speed, bottom right.
  if (game.state !== 'debrief') {
  panel(ctx, 946, 640, 316, 142);
  const item = player.item ? itemPickups.byId(player.item) : null;
  text('ITEM  [SPACE]', 964, 664, 16, dawnPalette.teal);
  if (item) {
    ctx.fillStyle = item.color;
    roundRect(ctx, 964, 684, 120, 52, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(38,50,56,0.5)'; ctx.lineWidth = 3; ctx.stroke();
    text(item.short, 1024, 710, 26, dawnPalette.ink, 'center');
    text(item.name, 1100, 696, 19);
    text(item.blurb, 1100, 722, 15, dawnPalette.ink, 'left', 'normal');
  } else {
    text('drive through a ? crate', 964, 710, 18, dawnPalette.ink, 'left', 'normal');
  }
  text(`${Math.round(player.speed * 0.36)} km/h`, 1246, 664, 20, dawnPalette.ink, 'right');
  if (player.driftCharge > 0.08) {
    text('DRIFT BOOST', 964, 756, 15, '#c25e10');
    ctx.fillStyle = 'rgba(38,50,56,0.16)';
    roundRect(ctx, 1078, 748, 168, 14, 7); ctx.fill();
    ctx.fillStyle = '#ffd166';
    roundRect(ctx, 1078, 748, 168 * Math.min(1, player.driftCharge), 14, 7); ctx.fill();
  }
  game.clickZones.push({ x: 946, y: 640, w: 316, h: 142, action: 'item' });
  }

  drawChoiceCard(player, lap);
  drawBannerAndCountdown();
}

function drawChoiceCard(player, lap) {
  const distFork = forkDistanceAhead(player);
  const inSector = harbourTrack.inCausewaySector(player.s);
  const show = game.state === 'racing'
    && ((distFork < 720 && player.routeLap !== lap) || (inSector && player.route === 'causeway'));
  if (!show && !game.forceChoiceCard) return;
  const price = causewayChoice.price({
    lap, dawn: game.dawn,
    mainSectorLength: harbourTrack.mainSectorLength,
    causewayLength: harbourTrack.causewayLength,
    refits: game.wallet.owned,
  });
  panel(ctx, 364, 612, 552, 170, price.available ? 'rgba(255,247,224,0.97)' : 'rgba(255,231,224,0.97)');
  text(price.headline, 640, 640, 26,
    price.state === 'drowned' ? dawnPalette.red : price.state === 'awash' ? '#c25e10' : dawnPalette.teal, 'center');
  if (price.available) {
    text(`◀ steer LEFT: causeway ${price.causewaySeconds}s  (saves ~${price.secondsSaved}s)`, 640, 678, 20, dawnPalette.ink, 'center');
    text(`steer RIGHT: high road ${price.highRoadSeconds}s  (safe) ▶`, 640, 708, 20, dawnPalette.ink, 'center');
    text(price.state === 'awash'
      ? `risk: grip -${price.gripLossPct}% · freshness -${price.freshnessRisk} · stall ${price.stallRiskPct}%`
      : 'dry stone today — the tide takes it back on lap 2', 640, 742, 18, '#c25e10', 'center');
  } else {
    text('the mudflats are under the tide — high quay road only', 640, 684, 20, dawnPalette.ink, 'center');
    text(`high road ${price.highRoadSeconds}s · pit at the arch with P if worn`, 640, 718, 18, dawnPalette.ink, 'center', 'normal');
  }
}

function drawBannerAndCountdown() {
  if (game.state === 'countdown') {
    panel(ctx, 320, 132, 640, 104);
    text('SALTLINE DAWN', 640, 164, 42, dawnPalette.ink, 'center');
    text('race the fish carts over Saltmarsh Quay — beat the tide', 640, 204, 20, dawnPalette.teal, 'center');
    const n = Math.ceil(game.countdown);
    ctx.fillStyle = 'rgba(255,209,102,0.95)';
    ctx.beginPath(); ctx.arc(640, 316, 48, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = dawnPalette.ink; ctx.lineWidth = 5; ctx.stroke();
    text(n > 0 ? String(n) : 'GO', 640, 318, 50, dawnPalette.ink, 'center');
    panel(ctx, 372, 382, 536, 44);
    text('↑/W drive · ←→ steer · SHIFT drift · SPACE item · P pit', 640, 405, 19, dawnPalette.ink, 'center');
  } else if (game.banner && game.view.time < game.bannerUntil && game.state === 'racing') {
    ctx.font = 'bold 25px system-ui, sans-serif';
    const w = ctx.measureText(game.banner).width + 44;
    panel(ctx, 640 - w / 2, 134, w, 52);
    text(game.banner, 640, 161, 25, dawnPalette.ink, 'center');
  }
  if (game.pitTimer > 0) {
    panel(ctx, 470, 300, 340, 92);
    text('PIT STOP — MARKET ARCH', 640, 330, 24, dawnPalette.teal, 'center');
    text(`repairing… ${game.pitTimer.toFixed(1)}s`, 640, 364, 20, dawnPalette.ink, 'center');
  }
}

// ------------------------------------------------------- debrief + season
function drawDebrief() {
  const d = game.debrief;
  if (!d) return;
  panel(ctx, 716, 150, 520, 560);
  text(d.headline, 976, 190, 25, dawnPalette.teal, 'center');
  text(`${d.placeLabel} of 8`, 976, 244, 58, dawnPalette.ink, 'center');
  const rows = [
    ['Best lap', d.bestLap ? `${d.bestLap.text} (lap ${d.bestLap.lap})` : '--'],
    ['Lap splits', d.lapSplits.map((s) => s.text).join('  ·  ')],
    ['Catch freshness', `${d.freshness} — grade ${d.freshnessLabel}`],
    ['Auction price earned', `${d.earnings} coins`],
    ['Tide margin', d.tideMarginSeconds >= 0 ? `${d.tideMarginSeconds}s before the flood` : 'after causeway drowned'],
    ['Causeway laps', d.causewayLaps.length ? d.causewayLaps.join(', ') : 'none — high road all race'],
    ['Pit stops / ice used', `${d.pitStops} / ${d.iceUsed}`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 306 + i * 44;
    text(label, 752, y, 19, dawnPalette.teal);
    text(value, 1200, y, 20, dawnPalette.ink, 'right');
  });
  text('ENTER — season log & refits', 976, 648, 21, '#b77900', 'center');
  text('R — race this dawn again', 976, 682, 17, dawnPalette.ink, 'center', 'normal');
}

function drawSeason() {
  ctx.fillStyle = 'rgba(242,223,174,0.88)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 44, 36, 1192, 728);
  text('SALTLINE DAWN — SEASON LOG', 640, 78, 36, dawnPalette.ink, 'center');
  const nextDawn = Math.min(7, game.season.dawn);
  text(game.season.finished
    ? 'seven dawns raced — the season is settled'
    : `dawn ${nextDawn} of 7 next · tide ${seasonLog.dawnInfo(nextDawn).tideMinuteOffset} min later · lap 3 causeway drowns shut`,
    640, 116, 20, dawnPalette.teal, 'center');

  // Seven dawns table (left).
  text('SEVEN DAWNS', 84, 162, 21, dawnPalette.teal);
  for (let dawn = 1; dawn <= 7; dawn++) {
    const info = seasonLog.dawnInfo(dawn);
    const entry = game.season.ledger.find((l) => l.dawn === dawn);
    const mine = entry?.results.find((r) => r.name === PLAYER_NAME);
    const y = 196 + (dawn - 1) * 44;
    if (dawn === nextDawn && !game.season.finished) {
      ctx.fillStyle = 'rgba(255,209,102,0.55)';
      roundRect(ctx, 72, y - 19, 430, 38, 9); ctx.fill();
    }
    text(`Dawn ${dawn}`, 88, y, 20);
    text(`tide +${info.tideMinuteOffset}m · lap2 ${info.lap2HeightM.toFixed(2)}m`, 196, y, 17, dawnPalette.ink, 'left', 'normal');
    text(mine ? `${['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'][mine.place - 1]} · ${mine.earnings}c` : entry ? 'raced' : '—',
      490, y, 18, dawnPalette.ink, 'right');
  }

  // Standings (middle).
  text('STANDINGS', 552, 162, 21, dawnPalette.teal);
  seasonLog.sortedStandings(game.season).forEach((row, i) => {
    const y = 196 + i * 44;
    text(`${i + 1}. ${row.name === PLAYER_NAME ? 'YOU' : row.name}`, 552, y, 20,
      row.name === PLAYER_NAME ? '#b77900' : dawnPalette.ink);
    text(`${row.points} pts`, 806, y, 19, dawnPalette.ink, 'right');
  });

  // Refit catalog (right).
  text(`REFIT YOUR CART — ${game.wallet.coins} coins`, 856, 162, 21, dawnPalette.teal);
  game.clickZones = [];
  refitCatalog.items.forEach((item, i) => {
    const y = 212 + i * 92;
    const owned = game.wallet.owned[item.id];
    ctx.fillStyle = owned ? 'rgba(42,157,143,0.20)' : 'rgba(255,255,255,0.65)';
    roundRect(ctx, 848, y - 26, 356, 86, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(138,111,77,0.7)'; ctx.lineWidth = 2; ctx.stroke();
    text(`${i + 1}. ${item.name}`, 866, y - 2, 20);
    text(owned ? 'FITTED' : `${item.price}c`, 1188, y - 2, 19, owned ? dawnPalette.teal : '#b77900', 'right');
    wrapText(item.blurb, 866, y + 28, 322, 16);
    game.clickZones.push({ x: 848, y: y - 26, w: 356, h: 86, action: `buy:${item.id}` });
  });

  // Next-dawn tide forecast + ledger band.
  const forecast = [1, 2, 3].map((lap) => tideTable.forDawnLap(nextDawn, lap));
  text(`DAWN ${nextDawn} TIDE FORECAST`, 84, 556, 20, dawnPalette.teal);
  forecast.forEach((tide, i) => {
    text(`Lap ${i + 1}: ${tide.heightM.toFixed(2)}m — causeway ${tide.causewayState.toUpperCase()}`,
      84, 592 + i * 34, 19,
      tide.causewayState === 'drowned' ? dawnPalette.red : tide.causewayState === 'awash' ? '#c25e10' : dawnPalette.ink);
  });
  const totalEarnings = game.season.ledger.reduce(
    (sum, entry) => sum + (entry.results.find((r) => r.name === PLAYER_NAME)?.earnings || 0), 0);
  text(`auction earnings so far: ${totalEarnings} coins · wallet ${game.wallet.coins} coins`,
    84, 700, 18, dawnPalette.ink, 'left', 'normal');
  drawMinimap(ctx, 560, 540, 300, 150, game);
  text('lap 3: causeway drowned —', 884, 570, 19, dawnPalette.red);
  text('plan the high road home', 884, 596, 19, dawnPalette.red);
  wrapText('Refits interlock with the tide: rain tires and a wading exhaust make the awash lap-2 causeway pay, the insulated box protects the catch while you risk it.', 884, 626, 320, 17);
  text(game.season.finished ? 'ENTER — start a new season' : `ENTER — race dawn ${nextDawn}   ·   1–4 or click to refit`,
    640, 736, 23, '#b77900', 'center');
}

function wrapText(str, x, y, maxWidth, size) {
  ctx.font = `normal ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxWidth && line) {
      text(line, x, yy, size, dawnPalette.ink, 'left', 'normal');
      line = word; yy += size + 5;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) text(line, x, yy, size, dawnPalette.ink, 'left', 'normal');
}

function render() {
  drawHarbourWorld(ctx, game);
  if (game.state === 'season') drawSeason();
  else {
    drawHUD();
    if (game.state === 'debrief') drawDebrief();
  }
}

// ---------------------------------------------------------------- input
addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  audioSynth.ensure();
  if (event.repeat) return;
  game.keys.add(event.code);
  const player = game.player;
  if (event.code === 'Space' || event.code === 'KeyE') {
    if (game.state === 'racing') useItem(player);
  }
  if (event.code === 'KeyP' && game.state === 'racing' && game.pitTimer <= 0) {
    const nearArch = player.s < 260 || player.s > harbourTrack.length - 260;
    if (nearArch) {
      game.pitTimer = kartDamage.pitStopSeconds;
      banner('PIT STOP AT THE MARKET ARCH', 2);
    } else {
      banner('PIT ONLY AT THE MARKET ARCH (start straight)', 2);
    }
  }
  if (event.code === 'KeyM') game.muted = !game.muted;
  if (event.code === 'Enter') {
    if (game.state === 'debrief') {
      applySeasonOnce();
      game.state = 'season';
    } else if (game.state === 'season') {
      if (game.season.finished) {
        game.season = seasonLog.create(ALL_NAMES);
        game.wallet = { coins: 60, owned: {} };
        persist();
      }
      setupRace(game.season.dawn);
    }
  }
  if (event.code === 'KeyR' && (game.state === 'debrief' || game.state === 'racing')) {
    setupRace(game.dawn);
  }
  if (game.state === 'season' && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(event.code)) {
    buyRefit(refitCatalog.items[Number(event.code.slice(-1)) - 1].id);
  }
});
addEventListener('keyup', (event) => {
  game.keys.delete(event.code);
  if ((event.code === 'ShiftLeft' || event.code === 'ShiftRight') && game.player) {
    const player = game.player;
    if (player.driftCharge >= 0.45 && game.state === 'racing') {
      player.boostTimer = Math.max(player.boostTimer, 0.7 + player.driftCharge * 0.8);
      banner('DRIFT BOOST!', 1.2);
      audioSynth.boost();
    }
    player.driftCharge = 0;
  }
});

function buyRefit(id) {
  const result = refitCatalog.buy(game.wallet, id);
  if (result.ok) {
    audioSynth.pickup();
    persist();
  }
  return result;
}

canvas.addEventListener('pointerdown', (event) => {
  audioSynth.ensure();
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width * W;
  const y = (event.clientY - rect.top) / rect.height * H;
  for (const zone of game.clickZones) {
    if (x >= zone.x && x <= zone.x + zone.w && y >= zone.y && y <= zone.y + zone.h) {
      if (zone.action === 'item' && game.state === 'racing') useItem(game.player);
      if (zone.action.startsWith('buy:')) buyRefit(zone.action.slice(4));
      return;
    }
  }
  if (game.state === 'racing') game.pointerSteer = x < W / 2 ? -1 : 1;
});
addEventListener('pointerup', () => { game.pointerSteer = 0; });

// ------------------------------------------------------- screenshot staging
function stageShot(which) {
  setupRace(1);
  game.banner = '';
  const player = game.player;
  if (which === '1' || which === 'start') {
    game.state = 'countdown';
    game.countdown = 2.6;
    player.item = null;
    game.view.camX = 30; game.view.camY = 545; game.view.zoom = 0.98;
    game.view.time = 2.0;
  } else if (which === '2' || which === 'play') {
    game.state = 'racing';
    game.raceTime = 41.2;
    const fork = harbourTrack.forkS;
    const place = (kart, progress, lateral, route, speed) => {
      kart.progress = progress;
      kart.s = harbourTrack.wrapS(progress);
      kart.lateral = lateral; kart.route = route; kart.speed = speed;
      kart.lap = Math.floor(progress / harbourTrack.length) + 1;
      kart.routeLap = kart.lap;
    };
    const L = harbourTrack.length;
    place(player, L + fork + 210, -0.25, 'causeway', 168);
    player.item = 'gullFlock';
    player.freshness.value = 68;
    player.damage.tireWear = 46;
    player.damage.engineHeat = 58;
    player.causewayLaps = [1, 2];
    const spots = [
      [L + fork + 420, 0.3, 'causeway'], [L + fork + 90, -0.55, 'causeway'],
      [L + fork - 150, 0.35, 'highRoad'], [L + fork - 330, -0.3, 'highRoad'],
      [L + fork + 640, -0.15, 'causeway'], [L + fork - 540, 0.45, 'highRoad'],
      [L + fork - 40, 0.6, 'highRoad'],
    ];
    game.karts.filter((k) => !k.isPlayer).forEach((kart, i) => {
      const [progress, lateral, route] = spots[i];
      place(kart, progress, lateral, route, 205);
      kart.freshness.value = 62 + i * 4;
    });
    for (let i = 0; i < 26; i++) spawnParticles(player, '#dff6fb', 1, 60);
    game.particles.forEach((p) => { p.life = p.maxLife; });
    game.forceChoiceCard = true;
    const p = harbourTrack.posAt(player.s, player.route, player.lateral);
    game.view.camX = p.x + 60; game.view.camY = p.y + 90; game.view.zoom = 1.0;
    game.view.time = 41.2;
    updatePlaces();
  } else if (which === '3' || which === 'season') {
    game.state = 'season';
    game.season = seasonLog.create(ALL_NAMES);
    const fixture = [
      [['You', 2, 124], ['Maren', 1, 150], ['Tobias', 3, 92], ['Ines', 4, 74], ['Piotr', 5, 58], ['Suki', 6, 47], ['Amos', 7, 39], ['Ruth', 8, 31]],
      [['You', 1, 168], ['Ines', 2, 118], ['Maren', 3, 96], ['Suki', 4, 71], ['Tobias', 5, 60], ['Ruth', 6, 45], ['Piotr', 7, 38], ['Amos', 8, 29]],
      [['Tobias', 1, 141], ['You', 3, 104], ['Maren', 2, 122], ['Amos', 4, 69], ['Ines', 5, 57], ['Piotr', 6, 44], ['Suki', 7, 36], ['Ruth', 8, 27]],
    ];
    for (const rows of fixture) {
      seasonLog.applyResult(game.season, rows.map(([name, place, earnings]) => ({ name, place, earnings })));
    }
    game.wallet = { coins: 186, owned: { insulatedBox: true } };
    game.dawn = 4;
    const L = harbourTrack.length;
    player.progress = 2 * L + harbourTrack.forkS - 120;
    player.s = harbourTrack.wrapS(player.progress);
    player.lap = 3;
    game.view.camX = -360; game.view.camY = 430; game.view.zoom = 0.9;
    game.view.time = 80;
  } else if (which === '4' || which === 'end') {
    game.state = 'debrief';
    game.raceTime = 58.42;
    const L = harbourTrack.length;
    const place = (kart, progress, lateral, speed) => {
      kart.progress = progress;
      kart.s = harbourTrack.wrapS(progress);
      kart.lateral = lateral; kart.route = 'highRoad'; kart.speed = speed;
      kart.lap = Math.min(3, Math.floor(Math.max(0, progress) / L) + 1);
    };
    place(player, 3 * L + 36, -0.1, 196);
    player.finished = true; player.finishTime = 58.42; player.finishPlace = 1;
    player.freshness.value = 87;
    player.freshness.iceUsed = 1;
    player.damage.tireWear = 38;
    player.damage.engineHeat = 44;
    player.causewayLaps = [1, 2];
    player.recorder.lapSplits = [
      { lap: 1, seconds: 19.84 }, { lap: 2, seconds: 20.31 }, { lap: 3, seconds: 18.27 },
    ];
    const behind = [-95, -210, -330, -470, -620, -790, -980];
    game.karts.filter((k) => !k.isPlayer).forEach((kart, i) => {
      place(kart, 3 * L + behind[i], (i % 2 ? 0.42 : -0.42), 188 - i * 6);
      kart.freshness.value = 74 - i * 5;
    });
    game.debrief = raceDebrief.build({
      place: 1, freshnessValue: 87, recorder: player.recorder, finishLap: 3,
      secondsIntoFinalLap: 18.27, pitStops: 0, iceUsed: 1, causewayLaps: [1, 2],
    });
    for (let i = 0; i < 40; i++) spawnParticles(player, i % 2 ? '#ffd166' : '#ffffff', 1, 150);
    game.particles.forEach((p) => { p.life = p.maxLife; });
    game.view.camX = 210; game.view.camY = 585; game.view.zoom = 0.98;
    game.view.time = 58.42;
    updatePlaces();
    player.place = 1;
  }
  render();
}

// ---------------------------------------------------------------- boot
setupRace(game.season.dawn || 1);
const startPos = harbourTrack.posAt(game.player.s, 'highRoad', game.player.lateral);
game.view.camX = startPos.x + 60;
game.view.camY = startPos.y - 60;
if (shotMode) stageShot(shot);
window.__saltline = game;

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shotMode) update(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
