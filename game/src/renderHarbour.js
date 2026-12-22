// renderHarbour: dawn rendering of Saltmarsh Quay — cream stone quay, teal
// harbour basin with boats, red-white lighthouse, market awnings, the
// mudflat causeway with its flood line, fish carts and spray. All drawn
// shapes, no image assets, bright and readable at thumbnail size.
import { harbourTrack } from './harbourTrack.js';
import { tideTable } from './tideTable.js';

export const dawnPalette = {
  land: '#f2dfae', landDark: '#e3c98f', water: '#2fa8a0', waterLight: '#63cabd',
  mud: '#c9a86a', road: '#c9b083', roadSurface: '#d8c49a', roadEdge: '#8a6f4d',
  cream: '#fff7e0', ink: '#263238', red: '#d64541', teal: '#177e76',
};

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const decorRng = seeded(20261223);
export const harbourDecor = {
  boats: Array.from({ length: 14 }, (_, i) => ({
    x: 230 + Math.cos(i * 2.4) * (120 + decorRng() * 300),
    y: 250 + Math.sin(i * 2.4) * (60 + decorRng() * 140),
    angle: decorRng() * Math.PI * 2, hull: ['#e4572e', '#2a9d8f', '#4361ee', '#f4a261', '#ef476f'][i % 5],
    sail: i % 3 !== 0,
  })),
  crates: Array.from({ length: 46 }, () => {
    let s = decorRng() * harbourTrack.length;
    if (s < 560 || s > harbourTrack.length - 320) s = 700 + decorRng() * 900;
    const p = harbourTrack.posAt(s, 'highRoad', 1.85 + decorRng() * 0.8);
    return { x: p.x, y: p.y, r: decorRng() * Math.PI };
  }),
  houses: Array.from({ length: 26 }, (_, i) => {
    const s = (i / 26) * harbourTrack.length + decorRng() * 60;
    const p = harbourTrack.posAt(s, 'highRoad', 2.6 + decorRng() * 1.2);
    return { x: p.x, y: p.y, w: 54 + decorRng() * 40, h: 40 + decorRng() * 26, roof: ['#c96f4a', '#a85751', '#7fb069', '#577590'][i % 4] };
  }),
  lamps: Array.from({ length: 22 }, (_, i) => {
    const p = harbourTrack.posAt((i / 22) * harbourTrack.length, 'highRoad', i % 2 ? 1.35 : -1.35);
    return { x: p.x, y: p.y };
  }),
};

function traceTrack(ctx, route) {
  ctx.beginPath();
  if (route === 'causeway') {
    for (let i = 0; i <= 48; i++) {
      const p = harbourTrack.causewayPoint(i / 48);
      if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    }
  } else {
    harbourTrack.samples.forEach((sm, i) => {
      if (i === 0) ctx.moveTo(sm.x, sm.y); else ctx.lineTo(sm.x, sm.y);
    });
    ctx.closePath();
  }
}

export function drawHarbourWorld(ctx, game) {
  const { W, H, camX, camY, zoom, time } = game.view;
  ctx.fillStyle = dawnPalette.land;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);

  // Town rooftops outside the quay.
  for (const h of harbourDecor.houses) {
    ctx.fillStyle = '#f7e3b8';
    ctx.fillRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
    ctx.strokeStyle = 'rgba(138,111,77,0.65)'; ctx.lineWidth = 2;
    ctx.strokeRect(h.x - h.w / 2, h.y - h.h / 2, h.w, h.h);
    ctx.fillStyle = h.roof;
    ctx.beginPath();
    ctx.moveTo(h.x - h.w / 2 - 4, h.y - h.h / 2);
    ctx.lineTo(h.x, h.y - h.h / 2 - 18);
    ctx.lineTo(h.x + h.w / 2 + 4, h.y - h.h / 2);
    ctx.closePath(); ctx.fill();
  }

  // Harbour basin water inside the loop.
  ctx.beginPath();
  harbourTrack.samples.forEach((sm, i) => {
    const x = 180 + (sm.x - 180) * 0.80, y = 320 + (sm.y - 320) * 0.78;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  const waterGrad = ctx.createLinearGradient(0, -200, 0, 700);
  waterGrad.addColorStop(0, dawnPalette.waterLight);
  waterGrad.addColorStop(1, dawnPalette.water);
  ctx.fillStyle = waterGrad;
  ctx.fill();
  // Wave sparkles.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 42; i++) {
    const x = -320 + ((i * 173) % 1250), y = -60 + ((i * 97) % 560);
    const wob = Math.sin(time * 1.6 + i) * 5;
    ctx.beginPath();
    ctx.moveTo(x + wob, y);
    ctx.quadraticCurveTo(x + 14 + wob, y - 6, x + 28 + wob, y);
    ctx.stroke();
  }
  for (const b of harbourDecor.boats) drawBoat(ctx, b, time);

  // Mudflats under and around the causeway.
  ctx.fillStyle = dawnPalette.mud;
  ctx.beginPath();
  ctx.ellipse(-370, 545, 235, 265, 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  for (let i = 0; i < 16; i++) {
    ctx.beginPath();
    ctx.ellipse(-560 + (i * 61) % 430, 330 + (i * 83) % 430, 34, 10, i, 0, Math.PI * 2);
    ctx.fill();
  }

  // Causeway road across the flats.
  const tide = tideTable.forLap(game.playerLap);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  traceTrack(ctx, 'causeway');
  ctx.strokeStyle = dawnPalette.roadEdge; ctx.lineWidth = harbourTrack.roadHalfWidth * 2 + 14; ctx.stroke();
  traceTrack(ctx, 'causeway');
  ctx.strokeStyle = '#e6d3a3'; ctx.lineWidth = harbourTrack.roadHalfWidth * 2; ctx.stroke();
  // Flood line over the causeway by tide state.
  if (tide.causewayState !== 'dry') {
    traceTrack(ctx, 'causeway');
    ctx.strokeStyle = tide.causewayState === 'drowned' ? 'rgba(23,126,150,0.88)' : 'rgba(63,178,190,0.55)';
    ctx.lineWidth = harbourTrack.roadHalfWidth * 2 - 6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 22]);
    ctx.lineDashOffset = -time * 40;
    traceTrack(ctx, 'causeway');
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Main quay road.
  traceTrack(ctx, 'main');
  ctx.strokeStyle = dawnPalette.roadEdge; ctx.lineWidth = harbourTrack.roadHalfWidth * 2 + 16; ctx.stroke();
  traceTrack(ctx, 'main');
  ctx.strokeStyle = dawnPalette.roadSurface; ctx.lineWidth = harbourTrack.roadHalfWidth * 2; ctx.stroke();
  // Red-white kerbs.
  for (let i = 0; i < harbourTrack.samples.length; i += 7) {
    const sm = harbourTrack.samples[i];
    ctx.fillStyle = (i / 7) % 2 ? dawnPalette.red : '#ffffff';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(sm.x + sm.nx * side * (harbourTrack.roadHalfWidth + 3), sm.y + sm.ny * side * (harbourTrack.roadHalfWidth + 3));
      ctx.rotate(Math.atan2(sm.ty, sm.tx));
      ctx.fillRect(-13, -5, 26, 10);
      ctx.restore();
    }
  }
  // Centre dashes.
  ctx.strokeStyle = 'rgba(255,247,224,0.9)';
  ctx.lineWidth = 5;
  ctx.setLineDash([26, 30]);
  traceTrack(ctx, 'main'); ctx.stroke();
  traceTrack(ctx, 'causeway'); ctx.stroke();
  ctx.setLineDash([]);

  drawStartGridAndArch(ctx, game);
  drawLighthouse(ctx, harbourTrack.lighthouseAt[0], harbourTrack.lighthouseAt[1], 1.25);
  drawLighthouse(ctx, 205, 425, 0.8); // pier light by the market straight
  drawMarketAwnings(ctx);
  for (const c of harbourDecor.crates) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r);
    ctx.fillStyle = '#a97c50'; ctx.fillRect(-13, -13, 26, 26);
    ctx.strokeStyle = '#7c5836'; ctx.lineWidth = 3; ctx.strokeRect(-13, -13, 26, 26);
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(13, 0); ctx.stroke();
    ctx.restore();
  }
  for (const l of harbourDecor.lamps) {
    ctx.fillStyle = '#5b4a36';
    ctx.beginPath(); ctx.arc(l.x, l.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(l.x, l.y, 10 + Math.sin(time * 3 + l.x) * 1.5, 0, Math.PI * 2);
    ctx.globalAlpha = 0.35; ctx.fill(); ctx.globalAlpha = 1;
  }

  drawForkSigns(ctx, game, tide);
  // Item boxes: glowing fish crates.
  for (const box of game.boxes) {
    if (!box.active) continue;
    const p = harbourTrack.posAt(box.s, 'highRoad', box.lateral);
    const bob = Math.sin(time * 3.2 + box.s * 0.01) * 4;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.fillStyle = 'rgba(255,209,102,0.45)';
    ctx.beginPath(); ctx.arc(0, 0, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb703';
    roundRect(ctx, -17, -17, 34, 34, 7); ctx.fill();
    ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#263238';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
    ctx.restore();
  }
  // Dropped nets.
  for (const net of game.nets) {
    const p = harbourTrack.posAt(net.s, net.route, net.lateral);
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.strokeStyle = '#6d543a'; ctx.lineWidth = 3;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(i * 11, -24); ctx.lineTo(i * 11, 24); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-24, i * 11); ctx.lineTo(24, i * 11); ctx.stroke();
    }
    ctx.restore();
  }

  // Karts, player last so it reads on top.
  const ordered = [...game.karts].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0));
  for (const kart of ordered) drawFishCart(ctx, kart, time);
  for (const p of game.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawBoat(ctx, b, time) {
  ctx.save();
  ctx.translate(b.x, b.y + Math.sin(time * 1.3 + b.x) * 3);
  ctx.rotate(b.angle);
  ctx.fillStyle = b.hull;
  ctx.beginPath();
  ctx.moveTo(-34, -11); ctx.lineTo(26, -11); ctx.lineTo(42, 0); ctx.lineTo(26, 11); ctx.lineTo(-34, 11); ctx.lineTo(-42, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff7e0';
  ctx.fillRect(-24, -7, 38, 14);
  if (b.sail) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(2, -34); ctx.lineTo(24, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(2, 4); ctx.lineTo(2, -36); ctx.stroke();
  }
  ctx.restore();
}

function drawLighthouse(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(38,50,56,0.18)';
  ctx.beginPath(); ctx.ellipse(6, 44, 34, 10, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff' : dawnPalette.red;
    const w = 30 - i * 4;
    ctx.fillRect(-w / 2, 42 - (i + 1) * 24, w, 24);
  }
  ctx.fillStyle = '#263238';
  ctx.fillRect(-13, -66, 26, 14);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(0, -59, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = dawnPalette.red;
  ctx.beginPath(); ctx.moveTo(-17, -66); ctx.lineTo(0, -86); ctx.lineTo(17, -66); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawMarketAwnings(ctx) {
  const colors = ['#d64541', '#2a9d8f', '#f4a261', '#4361ee', '#ef476f'];
  for (let i = 0; i < 5; i++) {
    const x = -60 + i * 105, y = 770;
    ctx.fillStyle = '#fff3d6';
    ctx.fillRect(x - 42, y, 84, 46);
    for (let sIdx = 0; sIdx < 6; sIdx++) {
      ctx.fillStyle = sIdx % 2 ? '#ffffff' : colors[i];
      ctx.fillRect(x - 46 + sIdx * 15.4, y - 16, 15.4, 18);
    }
    ctx.fillStyle = '#a97c50';
    ctx.fillRect(x - 36, y + 22, 72, 10);
  }
}

function drawStartGridAndArch(ctx, game) {
  // Chequered finish line across the market straight.
  const base = harbourTrack.posAt(0, 'highRoad', 0);
  ctx.save();
  ctx.translate(base.x, base.y);
  ctx.rotate(base.angle);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 8; col++) {
      ctx.fillStyle = (row + col) % 2 ? '#263238' : '#ffffff';
      ctx.fillRect(-11 + row * 11, -56 + col * 14, 11, 14);
    }
  }
  // Market arch posts + banner.
  ctx.fillStyle = '#7c5836';
  ctx.fillRect(-7, -86, 14, 34);
  ctx.fillRect(-7, 52, 14, 34);
  ctx.fillStyle = dawnPalette.teal;
  roundRect(ctx, -16, -88, 32, 176, 8); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save();
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('MARKET ARCH', 0, 1);
  ctx.restore();
  ctx.restore();
  // Grid slots behind the line.
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 8; i++) {
    const p = harbourTrack.posAt(-30 - Math.floor(i / 2) * 58, 'highRoad', i % 2 ? 0.45 : -0.45);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
    ctx.strokeRect(-24, -15, 48, 30);
    ctx.restore();
  }
}

function drawForkSigns(ctx, game, tide) {
  const fork = harbourTrack.posAt(harbourTrack.forkS - 60, 'highRoad', 0);
  const drowned = tide.causewayState === 'drowned';
  const awash = tide.causewayState === 'awash';
  // Causeway gate sign (left) and high road sign (right).
  sign(ctx, fork.x + fork.nx * -128, fork.y + fork.ny * -128,
    drowned ? 'CAUSEWAY ✕ DROWNED' : awash ? 'CAUSEWAY ~ AWASH' : 'CAUSEWAY → SHORT',
    drowned ? dawnPalette.red : awash ? '#e07a1f' : dawnPalette.teal);
  sign(ctx, fork.x + fork.nx * 128, fork.y + fork.ny * 128, 'HIGH ROAD · SAFE', '#577590');
  if (drowned) {
    const gate = harbourTrack.causewayPoint(0.045);
    ctx.save(); ctx.translate(gate.x, gate.y); ctx.rotate(Math.atan2(gate.ty, gate.tx));
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? dawnPalette.red : '#ffffff';
      ctx.fillRect(-8, -57 + i * 19, 16, 19);
    }
    ctx.restore();
  }
}

function sign(ctx, x, y, text, color) {
  ctx.save(); ctx.translate(x, y);
  ctx.font = 'bold 18px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 24;
  ctx.fillStyle = color;
  roundRect(ctx, -w / 2, -19, w, 38, 9); ctx.fill();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

export function drawFishCart(ctx, kart, time) {
  const p = harbourTrack.posAt(kart.s, kart.route, kart.lateral);
  kart.screenX = p.x; kart.screenY = p.y;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (kart.isPlayer) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 34 + Math.sin(time * 4) * 2, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.rotate(p.angle + (kart.driftVisual || 0));
  ctx.fillStyle = 'rgba(38,50,56,0.25)';
  ctx.beginPath(); ctx.ellipse(2, 5, 30, 17, 0, 0, Math.PI * 2); ctx.fill();
  // Wheels.
  ctx.fillStyle = '#263238';
  for (const [wx, wy] of [[16, -17], [16, 17], [-17, -17], [-17, 17]]) {
    roundRect(ctx, wx - 8, wy - 5, 16, 10, 4); ctx.fill();
  }
  // Body.
  ctx.fillStyle = kart.color;
  roundRect(ctx, -26, -16, 52, 32, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(38,50,56,0.55)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  roundRect(ctx, 8, -11, 17, 22, 7); ctx.fill();
  // Fish crate at the back, silver catch visible.
  ctx.fillStyle = '#a97c50';
  roundRect(ctx, -27, -14, 19, 28, 4); ctx.fill();
  ctx.fillStyle = '#cfe8ef';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(-18, -8 + i * 8, 7, 3.4, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Driver helmet + scarf.
  ctx.fillStyle = '#fff7e0';
  ctx.beginPath(); ctx.arc(2, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(2, 0, 10, Math.PI * 0.9, Math.PI * 1.9); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.fillRect(6, -4, 7, 8);
  // Tailwind sail while boosting.
  if (kart.boostTimer > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.moveTo(-6, 0); ctx.lineTo(-6, -34); ctx.lineTo(16, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(-6, -36); ctx.stroke();
  }
  ctx.restore();
  // Name label.
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = kart.isPlayer ? 'YOU' : kart.name;
  const w = ctx.measureText(label).width + 14;
  ctx.fillStyle = kart.isPlayer ? '#ffd166' : 'rgba(255,247,224,0.92)';
  roundRect(ctx, p.x - w / 2, p.y - 52, w, 23, 8); ctx.fill();
  ctx.fillStyle = dawnPalette.ink;
  ctx.fillText(label, p.x, p.y - 40);
  if (kart.slowTimer > 0) {
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#177e76';
    ctx.fillText('~ gulls! ~', p.x, p.y - 72);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill = 'rgba(255,247,224,0.96)') {
  ctx.fillStyle = 'rgba(38,50,56,0.22)';
  roundRect(ctx, x + 4, y + 5, w, h, 16); ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(138,111,77,0.8)';
  ctx.lineWidth = 3;
  ctx.stroke();
}

export function drawMinimap(ctx, x, y, w, h, game) {
  panel(ctx, x, y, w, h);
  ctx.save();
  ctx.translate(x, y);
  const scale = Math.min(w / 1900, h / 1150);
  ctx.translate(w / 2 - 180 * scale, h / 2 - 320 * scale);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // Causeway with flood line.
  const tide = tideTable.forLap(game.playerLap);
  ctx.beginPath();
  for (let i = 0; i <= 32; i++) {
    const p = harbourTrack.causewayPoint(i / 32);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = tide.causewayState === 'drowned' ? dawnPalette.red : tide.causewayState === 'awash' ? '#e07a1f' : dawnPalette.teal;
  ctx.lineWidth = 46; ctx.stroke();
  traceTrack(ctx, 'main');
  ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 52; ctx.stroke();
  traceTrack(ctx, 'main');
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = 30; ctx.stroke();
  for (const kart of game.karts) {
    const p = harbourTrack.posAt(kart.s, kart.route, kart.lateral);
    ctx.fillStyle = kart.isPlayer ? '#ffb703' : kart.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, kart.isPlayer ? 44 : 32, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#263238'; ctx.lineWidth = 10; ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = dawnPalette.ink;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('SALTMARSH QUAY', x + 14, y + 18);
  ctx.fillStyle = tide.causewayState === 'drowned' ? dawnPalette.red : tide.causewayState === 'awash' ? '#e07a1f' : dawnPalette.teal;
  ctx.fillText(`causeway: ${tide.causewayState.toUpperCase()}`, x + 14, y + h - 16);
}
