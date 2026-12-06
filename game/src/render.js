// The drawing. It reads the world's state and paints the sector, then the panels: the readouts at
// the top left, the survey log down the right side, the notices in the middle. Nothing here changes
// the state, and no number on screen is invented — each one is read off the world.
import { BODIES_PER_SECTOR, FONT, FUEL, KINDS, MONO, PALETTE, SCAN, SECTOR_GOAL, SHIP, VIEW } from './config.js';

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, width, height) {
  ctx.save();
  roundRect(ctx, x, y, width, height, 10);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();
}

function label(ctx, text, x, y, size, color, weight = '600', align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function bar(ctx, x, y, width, height, fraction, color, track) {
  ctx.save();
  roundRect(ctx, x, y, width, height, height / 2);
  ctx.fillStyle = track;
  ctx.fill();
  if (fraction > 0.001) {
    roundRect(ctx, x, y, Math.max(height, width * Math.min(1, fraction)), height, height / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  ctx.restore();
}

function drawSky(ctx, state) {
  ctx.fillStyle = PALETTE.space;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  for (const nebula of state.sector.nebulae) {
    const gradient = ctx.createRadialGradient(nebula.x, nebula.y, 0, nebula.x, nebula.y, nebula.radius);
    gradient.addColorStop(0, `${PALETTE.nebula[nebula.color]}bb`);
    gradient.addColorStop(0.55, `${PALETTE.nebula[nebula.color]}33`);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(nebula.x - nebula.radius, nebula.y - nebula.radius, nebula.radius * 2, nebula.radius * 2);
  }

  for (const star of state.sector.stars) {
    ctx.globalAlpha = star.alpha;
    ctx.fillStyle = PALETTE.star;
    ctx.fillRect(star.x, star.y, star.size, star.size);
  }
  ctx.globalAlpha = 1;
}

function drawGate(ctx, state, time) {
  const gate = state.sector.gate;
  const pulse = 0.6 + 0.4 * Math.sin(time * 2.2);
  ctx.save();
  ctx.translate(gate.x, gate.y);
  ctx.rotate(time * 0.5);
  ctx.strokeStyle = PALETTE.scan;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, gate.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.35 + 0.35 * pulse;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([10, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, gate.radius + 12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.rotate(-time * 0.9);
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = PALETTE.station;
  ctx.lineWidth = 2;
  for (let index = 0; index < 3; index += 1) {
    ctx.beginPath();
    ctx.arc(0, 0, gate.radius - 9, index * 2.09, index * 2.09 + 1.1);
    ctx.stroke();
  }
  ctx.restore();
  // The gate's caption goes above it, and is dropped when a world sits on top of it: a readable map
  // beats a caption.
  const crowded = state.sector.bodies.some((body) => Math.hypot(body.x - gate.x, body.y - gate.y) < body.radius + gate.radius + 40);
  if (!crowded) label(ctx, 'JUMP GATE', gate.x, gate.y - gate.radius - 16, 11, PALETTE.muted, '600', 'center');
}

function drawBody(ctx, state, body, time) {
  const kind = KINDS[body.kind];
  ctx.save();

  if (body.ring) {
    ctx.save();
    ctx.translate(body.x, body.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = `${kind.rim}66`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, body.radius * 1.85, body.radius * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const shade = ctx.createRadialGradient(
    body.x - body.radius * 0.35,
    body.y - body.radius * 0.4,
    body.radius * 0.15,
    body.x,
    body.y,
    body.radius,
  );
  shade.addColorStop(0, kind.rim);
  shade.addColorStop(0.55, kind.fill);
  shade.addColorStop(1, kind.bare);
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(body.x, body.y, body.radius, 0, Math.PI * 2);
  ctx.fill();

  if (body.scanned) {
    ctx.strokeStyle = PALETTE.log;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (state.target === body) {
    const pct = Math.min(1, state.scanProgress);
    ctx.strokeStyle = PALETTE.scan;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.stroke();
    ctx.globalAlpha = 0.22 + 0.12 * Math.sin(time * 6);
    ctx.fillStyle = PALETTE.scan;
    ctx.beginPath();
    ctx.arc(body.x, body.y, body.radius + 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    label(ctx, `SCAN ${Math.round(pct * 100)}%`, body.x, body.y + body.radius + 34, 11, PALETTE.scan, '700', 'center');
  }

  const nameColor = body.scanned ? PALETTE.log : PALETTE.text;
  label(ctx, body.name, body.x, body.y - body.radius - 12, 12, nameColor, '600', 'center');
  // The kind line is left off a body that sits close to another: two stacked labels read as one
  // smear, and the name is the line that matters.
  const crowded = state.sector.bodies.some(
    (other) => other !== body && Math.hypot(other.x - body.x, other.y - body.y) < other.radius + body.radius + 104,
  );
  if (!crowded) {
    // An unsurveyed world shows what a survey there is worth, so the map reads as choices worth
    // making; a surveyed one shows what was found.
    const sub = body.scanned ? `${body.resource} · ${body.worth} cr` : `${kind.label} · ~${Math.round(body.worth / 20) * 20} cr`;
    label(ctx, sub, body.x, body.y + body.radius + 18, 11, body.scanned ? PALETTE.log : PALETTE.muted, '500', 'center');
  }
  ctx.restore();
}

function drawShip(ctx, state, time) {
  const ship = state.ship;
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.35, 1.35);

  // A soft halo, so the ship stays findable on a dark starfield at any size.
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  halo.addColorStop(0, 'rgba(95,208,232,0.30)');
  halo.addColorStop(1, 'rgba(95,208,232,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();

  if (ship.thrusting) {
    const flicker = 0.7 + 0.3 * Math.sin(time * 42);
    ctx.fillStyle = PALETTE.flame;
    ctx.globalAlpha = 0.9 * flicker;
    ctx.beginPath();
    ctx.moveTo(-8, -4.5);
    ctx.lineTo(-8 - 16 * flicker, 0);
    ctx.lineTo(-8, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(-9, -9);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-9, 9);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = PALETTE.shipAccent;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-2, 0);
  ctx.stroke();

  ctx.fillStyle = PALETTE.shipAccent;
  ctx.beginPath();
  ctx.arc(3, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // A faint heading line makes the drift legible when the ship is stationary.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = PALETTE.shipAccent;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(ship.x + Math.cos(ship.angle) * 54, ship.y + Math.sin(ship.angle) * 54);
  ctx.stroke();
  ctx.restore();
}

function drawReadouts(ctx, state) {
  const x = 24;
  const y = 22;
  panel(ctx, x, y, 322, 116);

  label(ctx, `SECTOR ${state.sectorNumber}`, x + 16, y + 30, 13, PALETTE.muted, '700');
  label(ctx, state.sector.name, x + 16, y + 54, 20, PALETTE.text, '700');

  const fuelFraction = state.ship.fuel / FUEL.max;
  const fuelColor = fuelFraction < 0.25 ? PALETTE.fuelLow : PALETTE.fuel;
  label(ctx, 'FUEL', x + 16, y + 78, 11, PALETTE.muted, '700');
  bar(ctx, x + 66, y + 68, 148, 11, fuelFraction, fuelColor, '#1a2438');
  label(ctx, `${Math.round(state.ship.fuel)}/${FUEL.max}`, x + 224, y + 78, 12, fuelColor, '600');

  label(ctx, 'HULL', x + 16, y + 102, 11, PALETTE.muted, '700');
  bar(ctx, x + 66, y + 92, 148, 11, state.ship.hull / 100, PALETTE.hull, '#1a2438');
  label(ctx, `${Math.round(state.ship.hull)}%`, x + 224, y + 102, 12, PALETTE.hull, '600');

  panel(ctx, VIEW.width - 322, y, 298, 78);
  label(ctx, 'SURVEY VALUE', VIEW.width - 306, y + 26, 11, PALETTE.muted, '700');
  label(ctx, `${state.credits} cr`, VIEW.width - 306, y + 56, 26, PALETTE.log, '700');
  label(ctx, `${state.found}/${BODIES_PER_SECTOR * SECTOR_GOAL} worlds`, VIEW.width - 42, y + 56, 12, PALETTE.muted, '600', 'right');
}

function drawLog(ctx, state) {
  const width = 298;
  const x = VIEW.width - 322;
  const top = 118;
  const rowHeight = 32;
  const height = 44 + rowHeight * 6;
  panel(ctx, x, top, width, height);
  label(ctx, 'SURVEY LOG', x + 16, top + 24, 11, PALETTE.muted, '700');

  if (state.log.length === 0) {
    label(ctx, 'No worlds surveyed yet.', x + 16, top + 52, 12, PALETTE.muted, '500');
    label(ctx, 'Hold E near a world to scan it.', x + 16, top + 72, 12, PALETTE.muted, '500');
    return;
  }

  state.log.slice(0, 6).forEach((entry, index) => {
    const rowY = top + 38 + index * rowHeight;
    if (entry.kind === 'jump') {
      label(ctx, entry.name, x + 16, rowY + 14, 12, PALETTE.scan, '600');
      label(ctx, 'jump', x + width - 16, rowY + 14, 11, PALETTE.muted, '600', 'right');
      return;
    }
    const kind = KINDS[entry.kind];
    ctx.fillStyle = kind.fill;
    ctx.beginPath();
    ctx.arc(x + 24, rowY + 8, 5, 0, Math.PI * 2);
    ctx.fill();
    label(ctx, entry.name, x + 38, rowY + 6, 12, PALETTE.text, '600');
    label(ctx, `S${entry.sector} · ${entry.resource} · ${entry.worth} cr`, x + 38, rowY + 22, 11, PALETTE.log, '500');
  });
}

function drawHints(ctx, state) {
  const width = 322;
  const height = 86;
  const x = 24;
  const y = VIEW.height - height - 22;
  panel(ctx, x, y, width, height);
  label(ctx, 'CONTROLS', x + 16, y + 24, 11, PALETTE.muted, '700');
  label(ctx, '← →  turn', x + 16, y + 46, 12, PALETTE.text, '500');
  label(ctx, '↑ thrust   ↓ brake', x + 130, y + 46, 12, PALETTE.text, '500');
  label(ctx, 'E  hold to scan', x + 16, y + 66, 12, PALETTE.text, '500');
  label(ctx, 'J  jump at gate', x + 130, y + 66, 12, PALETTE.text, '500');
}

function drawGoal(ctx, state) {
  let nearest = null;
  let nearestGap = Infinity;
  for (const body of state.sector.bodies) {
    const gap = Math.hypot(body.x - state.ship.x, body.y - state.ship.y) - body.radius;
    if (gap < nearestGap) {
      nearestGap = gap;
      nearest = body;
    }
  }
  if (nearest === null) return;
  const gap = Math.round(nearestGap);
  const canScan = gap <= SCAN.range && !nearest.scanned && Math.hypot(state.ship.vx, state.ship.vy) < 120;
  const text = nearest.scanned
    ? `${nearest.name} surveyed · ${gap} km`
    : canScan
      ? `Hold E to survey ${nearest.name} · ${gap} km`
      : `${nearest.name} · ${gap} km`;
  ctx.save();
  ctx.font = `600 13px ${MONO}`;
  const width = ctx.measureText(text).width + 28;
  ctx.restore();
  panel(ctx, VIEW.width / 2 - width / 2, VIEW.height - 58, width, 34);
  label(ctx, text, VIEW.width / 2, VIEW.height - 37, 13, canScan ? PALETTE.scan : PALETTE.text, '600', 'center');
}

function drawNotice(ctx, state) {
  if (state.noticeAge > 3.4 || state.notice === '') return;
  const fade = state.noticeAge > 2.6 ? 1 - (state.noticeAge - 2.6) / 0.8 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, fade));
  ctx.font = `600 14px ${MONO}`;
  const width = ctx.measureText(state.notice).width + 36;
  // The notice sits at the top of the frame, between the two readout panels: that band is clear of
  // the worlds and of the caption under the map, so a toast never covers a label.
  roundRect(ctx, VIEW.width / 2 - width / 2, 26, width, 40, 8);
  ctx.fillStyle = 'rgba(12,20,34,0.92)';
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.stroke();
  ctx.fillStyle = PALETTE.log;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.notice, VIEW.width / 2, 46);
  ctx.restore();
}

function drawSectorTitle(ctx, state) {
  if (state.jumpFlash <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.jumpFlash) * 0.95;
  label(ctx, `SECTOR ${state.sectorNumber}`, VIEW.width / 2, VIEW.height / 2 - 54, 40, PALETTE.text, '800', 'center');
  label(ctx, state.sector.name, VIEW.width / 2, VIEW.height / 2 - 20, 18, PALETTE.scan, '600', 'center');
  ctx.restore();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = canvas.clientWidth || VIEW.width;
    const height = canvas.clientHeight || VIEW.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    scale = Math.min(width / VIEW.width, height / VIEW.height);
    offsetX = (width - VIEW.width * scale) / 2;
    offsetY = (height - VIEW.height * scale) / 2;
    ctx.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * offsetX, ratio * offsetY);
  }

  function draw(state, time) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(ratio * scale, 0, 0, ratio * scale, ratio * offsetX, ratio * offsetY);

    drawSky(ctx, state);
    drawGate(ctx, state, time);
    for (const body of state.sector.bodies) drawBody(ctx, state, body, time);
    drawShip(ctx, state, time);
    drawReadouts(ctx, state);
    drawLog(ctx, state);
    drawHints(ctx, state);
    drawGoal(ctx, state);
    drawSectorTitle(ctx, state);
    drawNotice(ctx, state);
  }

  window.addEventListener('resize', resize);
  resize();
  return { draw, resize };
}