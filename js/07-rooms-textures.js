/**
 * js/07-rooms-textures.js — 3D perspektivna kamera za sobe, geometrija, keširani slikari tekstura i 3D namještaj/rekviziti
 */
// ============================================================================
// 3D PERSPEKTIVNI SUSTAV ZA SOBE (PRAVA KAMERA, TEKSTURE NA ZIDOVIMA, SVJETLO)
// ----------------------------------------------------------------------------
// Svaka soba ima vlastitu "kameru" (točka nedogleda + žarišna duljina) i gradi
// se u svjetskim koordinatama (metri). Posteri, natpisi i slike crtaju se kao
// teksture zalijepljene na zid s perspektivno ispravnim mapiranjem, pa tekst
// nikad ne izlazi izvan predmeta na kojem se nalazi.
// ============================================================================
const ROOM_W = 900;
const ROOM_H = 720;
const roomTexCache = new Map();

function makeRoomCam(vpX, vpY, f) {
  return {
    vpX,
    vpY,
    f,
    p(X, Y, Z) {
      const z = Z < 0.05 ? 0.05 : Z;
      return [vpX + (f * X) / z, vpY - (f * Y) / z];
    },
    s(len, Z) {
      return (f * len) / (Z < 0.05 ? 0.05 : Z);
    }
  };
}

function prand(seed) {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function getRoomTex(key, w, h, painter) {
  let tex = roomTexCache.get(key);
  if (!tex) {
    tex = document.createElement('canvas');
    tex.width = w;
    tex.height = h;
    const g = tex.getContext('2d');
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    painter(g, w, h);
    roomTexCache.set(key, tex);
  }
  return tex;
}

function fillTextFit(g, text, x, y, maxW, maxPx, weight = 'bold', family = 'Courier New', minPx = 3.5) {
  let px = maxPx;
  g.font = `${weight} ${px}px ${family}`;
  const w = g.measureText(text).width;
  if (w > maxW && w > 0) px = (px * maxW) / w;
  if (px < minPx) return false;
  g.font = `${weight} ${px.toFixed(2)}px ${family}`;
  g.fillText(text, x, y);
  return true;
}

function pathPoly3D(ctx, cam, pts) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const q = cam.p(pts[i][0], pts[i][1], pts[i][2]);
    if (i === 0) ctx.moveTo(q[0], q[1]);
    else ctx.lineTo(q[0], q[1]);
  }
  ctx.closePath();
}

function fillPoly3D(ctx, cam, pts, fill, stroke, lw) {
  pathPoly3D(ctx, cam, pts);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw || 1;
    ctx.stroke();
  }
}

function line3D(ctx, cam, A, B, color, lw) {
  const a = cam.p(A[0], A[1], A[2]);
  const b = cam.p(B[0], B[1], B[2]);
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.moveTo(a[0], a[1]);
  ctx.lineTo(b[0], b[1]);
  ctx.stroke();
}

function frontRect(cam, x0, y0, x1, y1, Z) {
  const a = cam.p(x0, y1, Z);
  const b = cam.p(x1, y0, Z);
  return { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1] };
}

// Kutija u 3D (stol, pult, ormar...) - crta samo stranice okrenute prema kameri
function drawBox3D(ctx, cam, x0, x1, y0, y1, z0, z1, c) {
  const e = c.edge || null;
  if (x0 > 0 && c.side) fillPoly3D(ctx, cam, [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], c.side, e);
  if (x1 < 0 && c.side) fillPoly3D(ctx, cam, [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], c.side, e);
  if (y1 < 0 && c.top) fillPoly3D(ctx, cam, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], c.top, e);
  if (y0 > 0 && c.bottom) fillPoly3D(ctx, cam, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], c.bottom, e);
  if (c.front) fillPoly3D(ctx, cam, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], c.front, e);
}

// Projekcija vodoravnog kruga (vrh stola, tanjur, sjena) u elipsu
function projDisc(cam, X, Y, Z, r) {
  const c = cam.p(X, Y, Z);
  const n = cam.p(X, Y, Z - r);
  const fz = cam.p(X, Y, Z + r);
  return {
    cx: c[0],
    cy: (n[1] + fz[1]) / 2,
    rx: cam.s(r, Z),
    ry: Math.max(0.5, Math.abs(n[1] - fz[1]) / 2)
  };
}

// Okomiti valjak (stup, boca, aparat za gašenje, kanta...)
function drawCylinder3D(ctx, cam, X, Z, r, y0, y1, sideFill, topFill, edge) {
  const top = projDisc(cam, X, y1, Z, r);
  const bot = projDisc(cam, X, y0, Z, r);
  ctx.beginPath();
  ctx.moveTo(top.cx - top.rx, top.cy);
  ctx.lineTo(bot.cx - bot.rx, bot.cy);
  ctx.ellipse(bot.cx, bot.cy, bot.rx, bot.ry, 0, Math.PI, 0, true);
  ctx.lineTo(top.cx + top.rx, top.cy);
  ctx.ellipse(top.cx, top.cy, top.rx, top.ry, 0, 0, Math.PI, false);
  ctx.closePath();
  if (Array.isArray(sideFill)) {
    const g = ctx.createLinearGradient(bot.cx - bot.rx, 0, bot.cx + bot.rx, 0);
    g.addColorStop(0, sideFill[0]);
    g.addColorStop(0.35, sideFill[1]);
    g.addColorStop(1, sideFill[0]);
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = sideFill;
  }
  ctx.fill();
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  if (topFill && y1 < 0) {
    ctx.beginPath();
    ctx.ellipse(top.cx, top.cy, top.rx, top.ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = topFill;
    ctx.fill();
    if (edge) ctx.stroke();
  }
  return { top, bot };
}

// Tekstura zalijepljena na okomitu ravninu (zid, vrata, ploča) s perspektivno ispravnim mapiranjem.
// A i B su [X, Z] točke ravnine; A mora na ekranu biti lijevo od B.
function drawWallDecal(ctx, cam, tex, A, B, yBot, yTop, alpha = 1) {
  const ax = cam.p(A[0], 0, A[1])[0];
  const bx = cam.p(B[0], 0, B[1])[0];
  const span = bx - ax;
  if (Math.abs(span) < 0.5) return;
  const t1 = (-4 - ax) / span;
  const t2 = (ROOM_W + 4 - ax) / span;
  const tLo = Math.max(0, Math.min(t1, t2));
  const tHi = Math.min(1, Math.max(t1, t2));
  if (tLo >= tHi) return;
  const n = Math.max(1, Math.min(420, Math.ceil((Math.abs(span) * (tHi - tLo)) / 1.6)));
  const invZa = 1 / A[1];
  const invZb = 1 / B[1];
  const tw = tex.width;
  const th = tex.height;
  const toU = (t) => (t * invZb) / ((1 - t) * invZa + t * invZb);
  ctx.save();
  if (alpha !== 1) ctx.globalAlpha *= alpha;
  for (let i = 0; i < n; i++) {
    const ta = tLo + ((tHi - tLo) * i) / n;
    const tb = tLo + ((tHi - tLo) * (i + 1)) / n;
    const ua = toU(ta);
    const ub = toU(tb);
    const um = (ua + ub) / 2;
    const X = A[0] + (B[0] - A[0]) * um;
    const Z = A[1] + (B[1] - A[1]) * um;
    const yT = cam.p(X, yTop, Z)[1];
    const yB = cam.p(X, yBot, Z)[1];
    const sxa = ax + span * ta;
    const sxb = ax + span * tb;
    const srcX = Math.min(Math.min(ua, ub) * tw, tw - 0.4);
    const srcW = Math.min(Math.max(0.35, Math.abs(ub - ua) * tw), tw - srcX);
    if (srcW <= 0 || yB - yT <= 0) continue;
    ctx.drawImage(tex, srcX, 0, srcW, th, Math.min(sxa, sxb) - 0.25, yT, Math.abs(sxb - sxa) + 0.6, yB - yT);
  }
  ctx.restore();
}

function drawTiledFloor3D(ctx, cam, x0, x1, z0, z1, y, tile, colA, colB, grout) {
  fillPoly3D(ctx, cam, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], grout || colB);
  const gap = grout ? tile * 0.035 : 0;
  const ix0 = Math.floor(x0 / tile);
  const ix1 = Math.ceil(x1 / tile);
  const iz0 = Math.floor(z0 / tile);
  const iz1 = Math.ceil(z1 / tile);
  for (let iz = iz1 - 1; iz >= iz0; iz--) {
    const za = Math.max(iz * tile, z0) + gap;
    const zb = Math.min((iz + 1) * tile, z1) - gap;
    if (zb <= za) continue;
    for (let ix = ix0; ix < ix1; ix++) {
      const xa = Math.max(ix * tile, x0) + gap;
      const xb = Math.min((ix + 1) * tile, x1) - gap;
      if (xb <= xa) continue;
      const col = ((ix + iz) & 1) ? colB : colA;
      if (!grout && col === colB) continue;
      fillPoly3D(ctx, cam, [[xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb]], col);
    }
  }
}

function drawPlankFloor3D(ctx, cam, x0, x1, z0, z1, y, plankW, colA, colB) {
  fillPoly3D(ctx, cam, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], colA);
  let i = 0;
  for (let x = x0; x < x1 - 1e-6; x += plankW, i++) {
    const xb = Math.min(x1, x + plankW);
    if (i % 2) fillPoly3D(ctx, cam, [[x, y, z0], [xb, y, z0], [xb, y, z1], [x, y, z1]], colB);
    line3D(ctx, cam, [x, y, z0], [x, y, z1], 'rgba(0,0,0,0.5)', 1);
    let zz = z0 + prand(i + 3) * 1.6;
    while (zz < z1) {
      line3D(ctx, cam, [x, y, zz], [xb, y, zz], 'rgba(0,0,0,0.55)', 1);
      zz += 1.7 + prand(i * 7 + zz) * 0.6;
    }
  }
}

function drawSideWallGrid3D(ctx, cam, X, z0, z1, y0, y1, stepZ, stepY, color, lw) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  if (stepZ > 0) {
    for (let z = Math.ceil(z0 / stepZ) * stepZ; z <= z1 + 1e-6; z += stepZ) {
      const a = cam.p(X, y0, z);
      const b = cam.p(X, y1, z);
      if ((a[0] < -5 && b[0] < -5) || (a[0] > ROOM_W + 5 && b[0] > ROOM_W + 5)) continue;
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
  }
  if (stepY > 0) {
    for (let y = y0 + stepY; y < y1 - 1e-6; y += stepY) {
      const a = cam.p(X, y, z0);
      const b = cam.p(X, y, z1);
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawBackWallGrid3D(ctx, cam, Z, x0, x1, y0, y1, step, color, lw) {
  const a = cam.p(x0, y1, Z);
  const b = cam.p(x1, y0, Z);
  const px = cam.s(step, Z);
  if (px < 2.5) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  for (let x = a[0]; x <= b[0] + 0.1; x += px) {
    ctx.moveTo(x, a[1]);
    ctx.lineTo(x, b[1]);
  }
  for (let y = b[1]; y >= a[1] - 0.1; y -= px) {
    ctx.moveTo(a[0], y);
    ctx.lineTo(b[0], y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCeilingGrid3D(ctx, cam, x0, x1, z0, z1, Y, step, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(x0 / step) * step; x <= x1 + 1e-6; x += step) {
    const a = cam.p(x, Y, z0);
    const b = cam.p(x, Y, z1);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  for (let z = Math.ceil(z0 / step) * step; z <= z1 + 1e-6; z += step) {
    const a = cam.p(x0, Y, z);
    const b = cam.p(x1, Y, z);
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
  }
  ctx.stroke();
  ctx.restore();
}

// Osnovna ljuska sobe: strop, pod, bočni zidovi i stražnji zid s dubinskim sjenčanjem
function drawRoomShell(ctx, cam, o) {
  const { L, R, h, c, zn, zb } = o;
  const yF = -h;
  const yC = c;
  ctx.fillStyle = o.voidColor || '#040506';
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);

  const cn = cam.p(0, yC, zn)[1];
  const cf = cam.p(0, yC, zb)[1];
  let g = ctx.createLinearGradient(0, Math.max(-400, cn), 0, cf);
  g.addColorStop(0, o.ceilNear);
  g.addColorStop(1, o.ceilFar);
  fillPoly3D(ctx, cam, [[-L, yC, zn], [R, yC, zn], [R, yC, zb], [-L, yC, zb]], g);

  const fn = Math.min(ROOM_H + 200, cam.p(0, yF, zn)[1]);
  const ff = cam.p(0, yF, zb)[1];
  g = ctx.createLinearGradient(0, ff, 0, fn);
  g.addColorStop(0, o.floorFar);
  g.addColorStop(1, o.floorNear);
  fillPoly3D(ctx, cam, [[-L, yF, zn], [R, yF, zn], [R, yF, zb], [-L, yF, zb]], g);

  const lxN = Math.max(-300, cam.p(-L, 0, zn)[0]);
  const lxF = cam.p(-L, 0, zb)[0];
  g = ctx.createLinearGradient(lxN, 0, lxF, 0);
  g.addColorStop(0, o.wallNear);
  g.addColorStop(1, o.wallFar);
  fillPoly3D(ctx, cam, [[-L, yF, zn], [-L, yF, zb], [-L, yC, zb], [-L, yC, zn]], g);

  const rxN = Math.min(ROOM_W + 300, cam.p(R, 0, zn)[0]);
  const rxF = cam.p(R, 0, zb)[0];
  g = ctx.createLinearGradient(rxN, 0, rxF, 0);
  g.addColorStop(0, o.wallNear);
  g.addColorStop(1, o.wallFar);
  fillPoly3D(ctx, cam, [[R, yF, zn], [R, yF, zb], [R, yC, zb], [R, yC, zn]], g);

  fillPoly3D(ctx, cam, [[-L, yF, zb], [R, yF, zb], [R, yC, zb], [-L, yC, zb]], o.back || o.wallFar);
}

function drawWainscot3D(ctx, cam, X, z0, z1, yF, hgt, fill, railColor, panelStep, panelLine) {
  fillPoly3D(ctx, cam, [[X, yF, z0], [X, yF, z1], [X, yF + hgt, z1], [X, yF + hgt, z0]], fill);
  if (panelStep) drawSideWallGrid3D(ctx, cam, X, z0, z1, yF, yF + hgt, panelStep, 0, panelLine, 1.5);
  if (railColor) {
    fillPoly3D(ctx, cam, [[X, yF + hgt - 0.03, z0], [X, yF + hgt - 0.03, z1], [X, yF + hgt + 0.045, z1], [X, yF + hgt + 0.045, z0]], railColor);
  }
  fillPoly3D(ctx, cam, [[X, yF, z0], [X, yF, z1], [X, yF + 0.09, z1], [X, yF + 0.09, z0]], 'rgba(0,0,0,0.45)');
}

function drawLightPool(ctx, x, y, rx, ry, rgb, a) {
  if (!(rx > 0) || !(ry > 0)) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(${rgb}, ${a})`);
  g.addColorStop(0.55, `rgba(${rgb}, ${a * 0.4})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLightCone(ctx, x, yTop, wTop, yBot, wBot, rgb, a) {
  if (yBot <= yTop) return;
  const g = ctx.createLinearGradient(0, yTop, 0, yBot);
  g.addColorStop(0, `rgba(${rgb}, ${a})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - wTop / 2, yTop);
  ctx.lineTo(x + wTop / 2, yTop);
  ctx.lineTo(x + wBot / 2, yBot);
  ctx.lineTo(x - wBot / 2, yBot);
  ctx.closePath();
  ctx.fill();
}

function drawRoomVignette(ctx, strength = 0.6) {
  const g = ctx.createRadialGradient(450, 340, 140, 450, 340, 640);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);
}

function drawCamCaption(ctx, text, color = '#33ff55', y = ROOM_H - 44) {
  ctx.save();
  let px = 18;
  ctx.font = `bold ${px}px Courier New`;
  const maxW = 820;
  let w = ctx.measureText(text).width;
  if (w > maxW) {
    px = Math.max(10, Math.floor((px * maxW) / w));
    ctx.font = `bold ${px}px Courier New`;
    w = ctx.measureText(text).width;
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.fillRect(450 - w / 2 - 12, y - px - 3, w + 24, px + 12);
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, 450, y);
  ctx.restore();
}

function drawCeilingTube3D(ctx, cam, X, Y, Z, len, wid, on, color = '#eaf8ff') {
  fillPoly3D(ctx, cam, [[X - wid, Y, Z - len], [X + wid, Y, Z - len], [X + wid, Y, Z + len], [X - wid, Y, Z + len]], '#262b33', '#111418', 1);
  const inset = wid * 0.55;
  ctx.save();
  if (on) {
    ctx.shadowColor = color;
    ctx.shadowBlur = Math.min(40, cam.s(0.45, Z));
  }
  fillPoly3D(ctx, cam, [[X - inset, Y - 0.012, Z - len * 0.92], [X + inset, Y - 0.012, Z - len * 0.92], [X + inset, Y - 0.012, Z + len * 0.92], [X - inset, Y - 0.012, Z + len * 0.92]], on ? color : '#1b2026');
  ctx.restore();
}

function drawWallSconce3D(ctx, cam, X, Y, Z, side, rgb) {
  const out = -side * 0.14;
  const wallPt = cam.p(X, Y, Z);
  const lamp = cam.p(X + out, Y + 0.06, Z);
  const r = cam.s(0.075, Z);
  const glow = cam.s(0.6, Z);
  drawLightPool(ctx, wallPt[0], wallPt[1] - r, glow * 0.42, glow, rgb, 0.26);
  ctx.strokeStyle = '#4a3418';
  ctx.lineWidth = Math.max(1, cam.s(0.022, Z));
  ctx.beginPath();
  ctx.moveTo(wallPt[0], wallPt[1] + r);
  ctx.quadraticCurveTo(wallPt[0], lamp[1] + r * 1.4, lamp[0], lamp[1] + r * 0.8);
  ctx.stroke();
  ctx.save();
  ctx.shadowColor = `rgb(${rgb})`;
  ctx.shadowBlur = Math.min(30, r * 2.4);
  ctx.fillStyle = `rgba(${rgb}, 0.95)`;
  ctx.beginPath();
  ctx.arc(lamp[0], lamp[1], r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,235,0.85)';
  ctx.beginPath();
  ctx.arc(lamp[0] - r * 0.25, lamp[1] - r * 0.25, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6a4c1c';
  ctx.fillRect(lamp[0] - r * 0.7, lamp[1] + r * 0.85, r * 1.4, r * 0.35);
}

function drawPendantLamp3D(ctx, cam, X, Z, ceilY, shadeY, coneToY, rgb, shadeCol) {
  const top = cam.p(X, ceilY, Z);
  const sh = cam.p(X, shadeY, Z);
  const r = cam.s(0.22, Z);
  const hh = cam.s(0.16, Z);
  drawLightCone(ctx, sh[0], sh[1] + hh, r * 1.8, coneToY, r * 7.5, rgb, 0.09);
  ctx.strokeStyle = '#0b0b0b';
  ctx.lineWidth = Math.max(1, cam.s(0.012, Z));
  ctx.beginPath();
  ctx.moveTo(top[0], top[1]);
  ctx.lineTo(sh[0], sh[1]);
  ctx.stroke();
  const g = ctx.createLinearGradient(sh[0] - r, 0, sh[0] + r, 0);
  g.addColorStop(0, '#0b1d10');
  g.addColorStop(0.4, shadeCol);
  g.addColorStop(1, '#08150b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(sh[0] - r * 0.25, sh[1]);
  ctx.lineTo(sh[0] + r * 0.25, sh[1]);
  ctx.lineTo(sh[0] + r, sh[1] + hh);
  ctx.lineTo(sh[0] - r, sh[1] + hh);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = `rgba(${rgb}, 0.95)`;
  ctx.beginPath();
  ctx.ellipse(sh[0], sh[1] + hh, r, Math.max(1, r * 0.22), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = `rgb(${rgb})`;
  ctx.shadowBlur = Math.min(30, r * 1.6);
  ctx.fillStyle = '#fff7dd';
  ctx.beginPath();
  ctx.arc(sh[0], sh[1] + hh * 0.95, r * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function applyNightVision(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'color';
  ctx.fillStyle = 'rgb(70, 255, 120)';
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = 'rgba(8, 48, 20, 0.28)';
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  ctx.restore();
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(180, 255, 190, ${Math.random() * 0.08})`;
    ctx.fillRect(Math.random() * ROOM_W, Math.random() * ROOM_H, 2, 2);
  }
  ctx.fillStyle = 'rgba(0, 20, 6, 0.18)';
  for (let y = 0; y < ROOM_H; y += 3) ctx.fillRect(0, y, ROOM_W, 1);
}

function presetTag() {
  return state.activePreset === 'max471' ? 'MAX471' : 'BALKAN';
}

// ============================================================================
// SLIKARI TEKSTURA (POSTERI, NATPISI, TAPETE) - CRTAJU SE JEDNOM I KEŠIRAJU
// ============================================================================
function paintAgedPaper(g, w, h, base = '#e8dcc0') {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  const vg = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(255,255,255,0)');
  vg.addColorStop(1, 'rgba(90,60,20,0.38)');
  g.fillStyle = vg;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 7; i++) {
    g.fillStyle = 'rgba(120, 90, 40, 0.08)';
    g.beginPath();
    g.arc(prand(i) * w, prand(i + 9) * h, 5 + prand(i + 4) * 14, 0, Math.PI * 2);
    g.fill();
  }
}

function paintTapeStrip(g, x, y, len, ang) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.fillStyle = 'rgba(235, 228, 190, 0.75)';
  g.fillRect(-len / 2, -len * 0.16, len, len * 0.32);
  g.restore();
}

function paintPosterGeneric(g, w, h, spec) {
  if (spec.paper) paintAgedPaper(g, w, h, spec.paper);
  else {
    g.fillStyle = spec.bg || '#111';
    g.fillRect(0, 0, w, h);
  }
  if (spec.header) {
    const hh = h * (spec.header.h || 0.16);
    g.fillStyle = spec.header.bg;
    g.fillRect(0, 0, w, hh);
    g.fillStyle = spec.header.color || '#fff';
    fillTextFit(g, spec.header.text, w / 2, hh / 2 + 1, w * 0.86, hh * 0.62);
  }
  (spec.lines || []).forEach((ln) => {
    g.fillStyle = ln.c || '#222';
    fillTextFit(g, ln.t, w / 2, h * ln.y, w * (ln.mw || 0.84), h * (ln.s || 0.07), ln.weight || 'bold');
  });
  if (spec.border) {
    const bw = spec.borderW || Math.max(3, w * 0.03);
    g.strokeStyle = spec.border;
    g.lineWidth = bw;
    g.strokeRect(bw / 2, bw / 2, w - bw, h - bw);
  }
  if (spec.tape) {
    paintTapeStrip(g, w * 0.12, h * 0.03, w * 0.28, -0.5);
    paintTapeStrip(g, w * 0.88, h * 0.03, w * 0.28, 0.5);
  }
}

function paintKafanaWallpaper(g, w, h) {
  g.fillStyle = '#3a1412';
  g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 28) {
    g.fillStyle = (x / 28) % 2 ? 'rgba(0,0,0,0.16)' : 'rgba(255,190,140,0.035)';
    g.fillRect(x, 0, 14, h);
  }
  g.strokeStyle = 'rgba(212, 168, 92, 0.22)';
  g.lineWidth = 1.3;
  for (let row = 0, y = 14; y < h; y += 34, row++) {
    for (let x = 14 + (row % 2) * 14; x < w; x += 28) {
      g.beginPath();
      g.moveTo(x, y - 9);
      g.lineTo(x + 6, y);
      g.lineTo(x, y + 9);
      g.lineTo(x - 6, y);
      g.closePath();
      g.stroke();
      g.fillStyle = 'rgba(212,168,92,0.2)';
      g.beginPath();
      g.arc(x, y, 1.6, 0, Math.PI * 2);
      g.fill();
    }
  }
  const sh = g.createLinearGradient(0, 0, 0, h);
  sh.addColorStop(0, 'rgba(0,0,0,0.45)');
  sh.addColorStop(0.25, 'rgba(0,0,0,0)');
  sh.addColorStop(1, 'rgba(0,0,0,0.25)');
  g.fillStyle = sh;
  g.fillRect(0, 0, w, h);
}

function paintBarShelf(g, w, h) {
  g.fillStyle = '#1c110b';
  g.fillRect(0, 0, w, h);
  const mg = g.createLinearGradient(0, 0, w, h);
  mg.addColorStop(0, '#2a2622');
  mg.addColorStop(0.5, '#3c352d');
  mg.addColorStop(1, '#1f1b18');
  g.fillStyle = mg;
  g.fillRect(14, 14, w - 28, h - 28);
  g.fillStyle = '#d9b45a';
  fillTextFit(g, 'DOMAĆA RAKIJA • PIVO • VINO', w / 2, h * 0.075, w - 50, 17);
  const shelves = [h * 0.44, h * 0.71, h * 0.96];
  const colors = ['#5a2a10', '#2f5d2a', '#9a7b2a', '#d8d2c4', '#6b1420', '#3a6b8a', '#c48a2a'];
  shelves.forEach((sy, si) => {
    let x = 22;
    let k = si * 17;
    while (x < w - 34) {
      const bw = 14 + prand(k) * 10;
      const bh = 48 + prand(k + 7) * 30;
      const col = colors[Math.floor(prand(k + 3) * colors.length)];
      g.fillStyle = col;
      g.beginPath();
      g.roundRect(x, sy - 6 - bh * 0.72, bw, bh * 0.72, 3);
      g.fill();
      g.fillRect(x + bw * 0.32, sy - 6 - bh, bw * 0.36, bh * 0.3);
      g.fillStyle = 'rgba(255,255,255,0.2)';
      g.fillRect(x + 2, sy - 6 - bh * 0.68, 2.5, bh * 0.6);
      g.fillStyle = 'rgba(240,230,200,0.85)';
      g.fillRect(x + 1, sy - 6 - bh * 0.45, bw - 2, bh * 0.16);
      x += bw + 6 + prand(k + 11) * 6;
      k++;
    }
    g.fillStyle = '#4a2c18';
    g.fillRect(8, sy - 6, w - 16, 10);
    g.fillStyle = '#2a170c';
    g.fillRect(8, sy + 4, w - 16, 4);
  });
}

function paintLegendPhotos(g, w, h) {
  const frames = [
    { x: 18, y: 34, w: 112, h: 140, cap: '1987.' },
    { x: 158, y: 14, w: 124, h: 166, cap: 'GAZDA WUKS' },
    { x: 310, y: 42, w: 112, h: 132, cap: 'KUM I KUMA' }
  ];
  frames.forEach((f, i) => {
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(f.x + 5, f.y + 6, f.w, f.h);
    g.fillStyle = '#6b4a22';
    g.fillRect(f.x, f.y, f.w, f.h);
    g.fillStyle = '#c9a256';
    g.fillRect(f.x + 4, f.y + 4, f.w - 8, f.h - 8);
    g.fillStyle = '#6b4a22';
    g.fillRect(f.x + 8, f.y + 8, f.w - 16, f.h - 16);
    const px = f.x + 12;
    const py = f.y + 12;
    const pw = f.w - 24;
    const ph = f.h - 42;
    const sg = g.createLinearGradient(px, py, px, py + ph);
    sg.addColorStop(0, '#b89c74');
    sg.addColorStop(1, '#7a6040');
    g.fillStyle = sg;
    g.fillRect(px, py, pw, ph);
    const people = i === 2 ? 2 : 1;
    for (let pI = 0; pI < people; pI++) {
      const cx = px + pw * (people === 1 ? 0.5 : 0.3 + pI * 0.4);
      g.fillStyle = 'rgba(50,34,18,0.85)';
      g.beginPath();
      g.arc(cx, py + ph * 0.4, pw * (people === 1 ? 0.15 : 0.12), 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(cx, py + ph, pw * (people === 1 ? 0.3 : 0.2), ph * 0.42, 0, Math.PI, 0);
      g.fill();
      if (i === 1) {
        g.fillStyle = 'rgba(25,15,8,0.9)';
        g.fillRect(cx - pw * 0.08, py + ph * 0.46, pw * 0.16, ph * 0.035);
      }
    }
    g.fillStyle = '#e0c47a';
    g.fillRect(f.x + 14, f.y + f.h - 26, f.w - 28, 15);
    g.fillStyle = '#2a1a08';
    fillTextFit(g, f.cap, f.x + f.w / 2, f.y + f.h - 18, f.w - 36, 11);
  });
}

function paintMenuBoard(g, w, h) {
  g.fillStyle = '#5a3a1e';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#7a5530';
  g.fillRect(4, 4, w - 8, 6);
  const cg = g.createLinearGradient(0, 0, w, h);
  cg.addColorStop(0, '#1f2723');
  cg.addColorStop(0.5, '#29332e');
  cg.addColorStop(1, '#1a211d');
  g.fillStyle = cg;
  g.fillRect(16, 16, w - 32, h - 32);
  g.fillStyle = 'rgba(255,255,255,0.05)';
  g.beginPath();
  g.ellipse(w * 0.3, h * 0.6, w * 0.22, h * 0.12, -0.3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#efe9d6';
  fillTextFit(g, '~ MENI ~', w / 2, h * 0.16, w * 0.6, h * 0.12);
  const items = [['ĆEVAPI 10 kom', '8 €'], ['PLJESKAVICA', '7 €'], ['JANJETINA 1kg', '25 €'], ['ŠOPSKA SALATA', '4 €'], ['RAKIJA', '2 €']];
  items.forEach((it, i) => {
    const y = h * (0.33 + i * 0.13);
    g.textAlign = 'left';
    g.fillStyle = '#e8e2cc';
    fillTextFit(g, it[0], w * 0.1, y, w * 0.56, h * 0.075);
    g.textAlign = 'right';
    g.fillStyle = '#f1c96a';
    fillTextFit(g, it[1], w * 0.9, y, w * 0.18, h * 0.075);
    g.textAlign = 'center';
    g.fillStyle = 'rgba(232,226,204,0.4)';
    for (let d = w * 0.68; d < w * 0.73; d += 6) g.fillRect(d, y + 2, 2, 2);
  });
}

function paintLambPainting(g, w, h) {
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.fillRect(8, 9, w - 8, h - 8);
  g.fillStyle = '#9a7428';
  g.fillRect(0, 0, w - 8, h - 8);
  g.fillStyle = '#5c4210';
  g.fillRect(10, 10, w - 28, h - 28);
  const iw = w - 40;
  const ih = h - 70;
  const bg = g.createRadialGradient(20 + iw / 2, 20 + ih * 0.8, 10, 20 + iw / 2, 20 + ih * 0.6, iw * 0.7);
  bg.addColorStop(0, '#a8541a');
  bg.addColorStop(1, '#1e0f08');
  g.fillStyle = bg;
  g.fillRect(16, 16, iw, ih);
  g.fillStyle = '#ffb03a';
  for (let i = 0; i < 9; i++) {
    const fx = 30 + (i / 8) * (iw - 30);
    g.beginPath();
    g.moveTo(fx - 8, 16 + ih);
    g.quadraticCurveTo(fx, 16 + ih - 26 - prand(i) * 20, fx + 8, 16 + ih);
    g.fill();
  }
  g.strokeStyle = '#3a2a1a';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(14, 16 + ih * 0.5);
  g.lineTo(16 + iw, 16 + ih * 0.5);
  g.stroke();
  g.fillStyle = '#7a4a24';
  g.beginPath();
  g.ellipse(16 + iw / 2, 16 + ih * 0.5, iw * 0.3, ih * 0.16, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(16 + iw * 0.82, 16 + ih * 0.46, iw * 0.08, ih * 0.08, 0.3, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,220,160,0.25)';
  g.beginPath();
  g.ellipse(16 + iw * 0.45, 16 + ih * 0.44, iw * 0.18, ih * 0.05, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e0c47a';
  g.fillRect(w * 0.18, h - 46, w * 0.6, 20);
  g.fillStyle = '#2a1a08';
  fillTextFit(g, 'JANJETINA S RAŽNJA', w * 0.48, h - 36, w * 0.56, 13);
}

function paintFoamPanel(g, w, h) {
  g.fillStyle = '#141119';
  g.fillRect(0, 0, w, h);
  const s = 25;
  for (let y = 0, j = 0; y < h; y += s, j++) {
    for (let x = 0, i = 0; x < w; x += s, i++) {
      const vert = (i + j) % 2 === 0;
      const gr = vert ? g.createLinearGradient(x, y, x + s, y) : g.createLinearGradient(x, y, x, y + s);
      gr.addColorStop(0, '#2c2536');
      gr.addColorStop(0.5, '#1a1622');
      gr.addColorStop(1, '#0c0a10');
      g.fillStyle = gr;
      g.fillRect(x + 1, y + 1, s - 2, s - 2);
    }
  }
}

function paintOnAir(on) {
  return (g, w, h) => {
    g.fillStyle = '#0c0c0e';
    g.beginPath();
    g.roundRect(2, 2, w - 4, h - 4, 10);
    g.fill();
    g.strokeStyle = '#3a3a40';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = on ? '#ff3030' : '#4a0d0d';
    if (on) {
      g.shadowColor = '#ff2020';
      g.shadowBlur = 18;
    }
    fillTextFit(g, 'ON AIR', w / 2, h / 2 + 2, w * 0.8, h * 0.6);
    g.shadowBlur = 0;
  };
}

function paintStudioPoster(preset) {
  return (g, w, h) => {
    paintPosterGeneric(g, w, h, {
      bg: '#101a14',
      header: { text: 'GREEN SCREEN', bg: '#1a8a3c', color: '#eaffea' },
      lines: [
        { t: 'STUDIO', c: '#9dffb5', y: 0.27, s: 0.09 },
        { t: `★ ${preset} ★`, c: '#ffd36b', y: 0.4, s: 0.08 },
        { t: 'LIVE SVAKU NOĆ', c: '#ffffff', y: 0.82, s: 0.06 },
        { t: 'NE DIRAJ OPREMU!', c: '#ff6b6b', y: 0.91, s: 0.055 }
      ],
      border: '#2bd36a'
    });
    g.fillStyle = '#1fbf52';
    g.fillRect(w * 0.22, h * 0.48, w * 0.56, h * 0.26);
    g.fillStyle = '#0d0d0d';
    g.beginPath();
    g.arc(w * 0.5, h * 0.56, w * 0.07, 0, Math.PI * 2);
    g.fill();
    g.fillRect(w * 0.42, h * 0.62, w * 0.16, h * 0.1);
  };
}

function paintStreamSchedule(g, w, h) {
  paintPosterGeneric(g, w, h, {
    paper: '#e9e2d0',
    header: { text: 'RASPORED STREAMA', bg: '#5a1f7a', color: '#fff' },
    lines: [
      { t: 'PON - PET  20:00', c: '#2a1a3a', y: 0.3, s: 0.07 },
      { t: 'SUBOTA  18:00', c: '#2a1a3a', y: 0.42, s: 0.07 },
      { t: 'NEDJELJA  ???', c: '#aa1a1a', y: 0.54, s: 0.07 },
      { t: 'NE OSTAJ SAM', c: '#444', y: 0.75, s: 0.055 },
      { t: 'NAKON PONOĆI!', c: '#aa1a1a', y: 0.84, s: 0.06 }
    ],
    tape: true
  });
}

function paintCoveSign(name) {
  return (g, w, h) => {
    paintAgedPaper(g, w, h, '#efe3c4');
    g.strokeStyle = '#b3121e';
    g.lineWidth = 8;
    g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#b3121e';
    fillTextFit(g, 'NE OMETAJ', w / 2, h * 0.27, w * 0.8, h * 0.2);
    fillTextFit(g, 'SNIMANJE!', w / 2, h * 0.5, w * 0.8, h * 0.2);
    g.strokeStyle = 'rgba(60,40,20,0.5)';
    g.setLineDash([6, 5]);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(w * 0.12, h * 0.66);
    g.lineTo(w * 0.88, h * 0.66);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#3a2a1a';
    fillTextFit(g, `[ ${String(name).toUpperCase()} SPAVA ]`, w / 2, h * 0.8, w * 0.8, h * 0.11);
  };
}

function paintCelebratePoster(preset) {
  return (g, w, h) => {
    paintPosterGeneric(g, w, h, {
      paper: '#e7dcc2',
      header: { text: 'CELEBRATE!', bg: '#b30f12', color: '#fff' },
      lines: [
        { t: `★ ${preset} ★`, c: '#2a2a2a', y: 0.27, s: 0.08 },
        { t: 'STREAMERS', c: '#2a2a2a', y: 0.36, s: 0.07 }
      ],
      tape: true
    });
    const cols = ['#c87d32', '#8844cc', '#e6b800'];
    cols.forEach((c, i) => {
      const cx = w * (0.25 + i * 0.25);
      const cy = h * 0.58;
      g.fillStyle = c;
      g.beginPath();
      g.arc(cx, cy, w * 0.09, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#111';
      g.beginPath();
      g.arc(cx - w * 0.03, cy - w * 0.01, w * 0.015, 0, Math.PI * 2);
      g.arc(cx + w * 0.03, cy - w * 0.01, w * 0.015, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#111';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy + w * 0.015, w * 0.04, 0.2, Math.PI - 0.2);
      g.stroke();
    });
    g.fillStyle = '#ff8800';
    g.fillRect(w * 0.1, h * 0.76, w * 0.8, h * 0.11);
    g.fillStyle = '#fff';
    fillTextFit(g, 'LIVE SVAKU NOĆ!', w / 2, h * 0.815, w * 0.74, h * 0.07);
  };
}

function paintKidsDrawing(variant) {
  return (g, w, h) => {
    paintAgedPaper(g, w, h, '#fbf6e6');
    g.lineCap = 'round';
    if (variant === 0) {
      g.fillStyle = '#d01f1f';
      fillTextFit(g, 'NEMA STRUJE', w / 2, h * 0.2, w * 0.86, h * 0.17, 'bold', 'Comic Sans MS, Courier New');
      g.strokeStyle = '#222';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(w * 0.5, h * 0.48, h * 0.1, 0, Math.PI * 2);
      g.moveTo(w * 0.5, h * 0.58);
      g.lineTo(w * 0.5, h * 0.78);
      g.moveTo(w * 0.38, h * 0.66);
      g.lineTo(w * 0.62, h * 0.66);
      g.stroke();
      g.fillStyle = '#ff0000';
      g.beginPath();
      g.arc(w * 0.47, h * 0.46, 2.5, 0, Math.PI * 2);
      g.arc(w * 0.53, h * 0.46, 2.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1a1a1a';
      fillTextFit(g, 'POMOZI!', w / 2, h * 0.9, w * 0.7, h * 0.14, 'bold', 'Comic Sans MS, Courier New');
    } else {
      g.fillStyle = '#ffcc22';
      g.beginPath();
      g.arc(w * 0.84, h * 0.17, h * 0.1, 0, Math.PI * 2);
      g.fill();
      const cols = ['#c87d32', '#8844cc', '#e6b800', '#cc3333'];
      cols.forEach((c, i) => {
        const x = w * (0.16 + i * 0.22);
        g.strokeStyle = c;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x, h * 0.48, h * 0.08, 0, Math.PI * 2);
        g.moveTo(x, h * 0.56);
        g.lineTo(x, h * 0.74);
        g.moveTo(x - 8, h * 0.64);
        g.lineTo(x + 8, h * 0.64);
        g.stroke();
      });
      g.fillStyle = '#2244aa';
      fillTextFit(g, 'MOJI PRIJATELJI', w / 2, h * 0.9, w * 0.86, h * 0.13, 'bold', 'Comic Sans MS, Courier New');
    }
  };
}

function paintPlate(text, bg = '#d9d2bf', fg = '#1a1a1a') {
  return (g, w, h) => {
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(1, 1, w - 2, h - 2, 6);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = 'rgba(0,0,0,0.35)';
    [[7, 7], [w - 7, 7], [7, h - 7], [w - 7, h - 7]].forEach(([x, y]) => {
      g.beginPath();
      g.arc(x, y, 2.2, 0, Math.PI * 2);
      g.fill();
    });
    g.fillStyle = fg;
    fillTextFit(g, text, w / 2, h / 2 + 1, w * 0.8, h * 0.58);
  };
}

function paintHazardBand(g, w, h) {
  g.fillStyle = '#f2c200';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#141414';
  for (let x = -h; x < w + h; x += h * 1.4) {
    g.beginPath();
    g.moveTo(x, h);
    g.lineTo(x + h * 0.7, h);
    g.lineTo(x + h * 1.4, 0);
    g.lineTo(x + h * 0.7, 0);
    g.closePath();
    g.fill();
  }
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(0, h - 3, w, 3);
}

function paintHazardVertical(g, w, h) {
  g.fillStyle = '#f2c200';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#141414';
  for (let y = -w; y < h + w; y += w * 1.4) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(0, y + w * 0.7);
    g.lineTo(w, y + w * 1.4);
    g.lineTo(w, y + w * 0.7);
    g.closePath();
    g.fill();
  }
}

function paintPaziPoster(g, w, h) {
  paintPosterGeneric(g, w, h, {
    paper: '#eedcb8',
    lines: [
      { t: 'PAZI!', c: '#b0121a', y: 0.16, s: 0.15 },
      { t: 'LIJEVA VRATA', c: '#1a1a1a', y: 0.42, s: 0.075 },
      { t: 'UREDA SU', c: '#1a1a1a', y: 0.52, s: 0.075 },
      { t: 'ODMAH TU!', c: '#1a1a1a', y: 0.62, s: 0.075 }
    ],
    tape: true
  });
  g.fillStyle = '#b0121a';
  g.beginPath();
  g.moveTo(w * 0.25, h * 0.78);
  g.lineTo(w * 0.62, h * 0.78);
  g.lineTo(w * 0.62, h * 0.72);
  g.lineTo(w * 0.78, h * 0.82);
  g.lineTo(w * 0.62, h * 0.92);
  g.lineTo(w * 0.62, h * 0.86);
  g.lineTo(w * 0.25, h * 0.86);
  g.closePath();
  g.fill();
}

function paintGoldenPoster(g, w, h) {
  g.fillStyle = '#0a0800';
  g.fillRect(0, 0, w, h);
  const gf = getCharById('golden') || { id: 'golden', color: '#d4af37', hatColor: '#111' };
  drawCharacterPortrait(g, gf, w / 2, h * 0.42, w * 0.3, true);
  g.strokeStyle = '#d4af37';
  g.lineWidth = 7;
  g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = '#ff2222';
  fillTextFit(g, "IT'S ME", w / 2, h * 0.87, w * 0.8, h * 0.11);
}

function paint380V(g, w, h) {
  const mg = g.createLinearGradient(0, 0, w, 0);
  mg.addColorStop(0, '#3a4350');
  mg.addColorStop(0.5, '#4b5563');
  mg.addColorStop(1, '#333b47');
  g.fillStyle = mg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#f2c200';
  g.lineWidth = 6;
  g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = '#f2c200';
  fillTextFit(g, '⚡ 380V ⚡', w / 2, h * 0.16, w * 0.8, h * 0.11);
  g.beginPath();
  g.moveTo(w / 2, h * 0.3);
  g.lineTo(w * 0.78, h * 0.68);
  g.lineTo(w * 0.22, h * 0.68);
  g.closePath();
  g.fill();
  g.fillStyle = '#111';
  fillTextFit(g, '!', w / 2, h * 0.55, w * 0.2, h * 0.24);
  g.fillStyle = '#ffd84a';
  fillTextFit(g, 'OPASNO PO ŽIVOT', w / 2, h * 0.8, w * 0.84, h * 0.08);
  g.fillStyle = '#1a1e24';
  g.beginPath();
  g.arc(w * 0.82, h * 0.92, 4, 0, Math.PI * 2);
  g.fill();
}

function paintPlayButton(gold) {
  return (g, w, h) => {
    g.fillStyle = 'rgba(0,0,0,0.45)';
    g.fillRect(6, 7, w - 6, h - 6);
    const fg = g.createLinearGradient(0, 0, w, h);
    if (gold) {
      fg.addColorStop(0, '#f6dc7a');
      fg.addColorStop(0.5, '#b8902a');
      fg.addColorStop(1, '#f0d06a');
    } else {
      fg.addColorStop(0, '#f4f4f4');
      fg.addColorStop(0.5, '#9a9ea6');
      fg.addColorStop(1, '#e6e6e6');
    }
    g.fillStyle = fg;
    g.fillRect(0, 0, w - 6, h - 6);
    g.fillStyle = '#060606';
    g.fillRect(12, 12, w - 30, h - 30);
    const bw = (w - 30) * 0.66;
    const bh = bw * 0.7;
    const bx = 12 + (w - 30 - bw) / 2;
    const by = 12 + (h - 30) * 0.32 - bh / 2;
    g.fillStyle = fg;
    g.beginPath();
    g.roundRect(bx, by, bw, bh, bh * 0.25);
    g.fill();
    g.fillStyle = '#060606';
    g.beginPath();
    g.moveTo(bx + bw * 0.4, by + bh * 0.28);
    g.lineTo(bx + bw * 0.66, by + bh * 0.5);
    g.lineTo(bx + bw * 0.4, by + bh * 0.72);
    g.closePath();
    g.fill();
    g.fillStyle = gold ? '#f0d06a' : '#e6e6e6';
    fillTextFit(g, gold ? '1 000 000' : '100 000', w / 2 - 3, h * 0.66, w * 0.7, h * 0.09);
    fillTextFit(g, 'PRETPLATNIKA', w / 2 - 3, h * 0.77, w * 0.7, h * 0.06);
  };
}

function paintCorkboard(g, w, h) {
  g.fillStyle = '#6b4a2a';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#b0844f';
  g.fillRect(10, 10, w - 20, h - 20);
  for (let i = 0; i < 400; i++) {
    g.fillStyle = prand(i) > 0.5 ? 'rgba(80,50,20,0.25)' : 'rgba(230,190,130,0.2)';
    g.fillRect(10 + prand(i + 1) * (w - 20), 10 + prand(i + 2) * (h - 20), 2, 2);
  }
  const notes = [
    { x: 0.2, y: 0.3, c: '#f6ef8a', r: -0.08, t: ['SMJENA', '00 - 06'] },
    { x: 0.5, y: 0.28, c: '#f7f7f7', r: 0.05, t: ['NE OTVARAJ', 'KUHINJU!'] },
    { x: 0.8, y: 0.34, c: '#9fe0f2', r: 0.1, t: ['PLAĆA', 'U PETAK'] },
    { x: 0.32, y: 0.72, c: '#f2a8c8', r: 0.06, t: ['GDJE JE', 'TRAKA?'] },
    { x: 0.68, y: 0.72, c: '#f6ef8a', r: -0.07, t: ['ZOVI', 'GAZDU'] }
  ];
  notes.forEach((n, i) => {
    g.save();
    g.translate(w * n.x, h * n.y);
    g.rotate(n.r);
    const nw = w * 0.24;
    const nh = h * 0.3;
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(-nw / 2 + 3, -nh / 2 + 4, nw, nh);
    g.fillStyle = n.c;
    g.fillRect(-nw / 2, -nh / 2, nw, nh);
    g.fillStyle = '#222';
    fillTextFit(g, n.t[0], 0, -nh * 0.12, nw * 0.86, nh * 0.22);
    g.fillStyle = i === 1 ? '#b0121a' : '#222';
    fillTextFit(g, n.t[1], 0, nh * 0.18, nw * 0.86, nh * 0.22);
    g.fillStyle = '#d02020';
    g.beginPath();
    g.arc(0, -nh / 2 + 5, 4, 0, Math.PI * 2);
    g.fill();
    g.restore();
  });
}

function paintKitchenSign(g, w, h) {
  g.fillStyle = 'rgba(0,0,0,0.4)';
  g.fillRect(6, 7, w - 6, h - 6);
  const wg = g.createLinearGradient(0, 0, 0, h);
  wg.addColorStop(0, '#7a4a22');
  wg.addColorStop(1, '#4a2a12');
  g.fillStyle = wg;
  g.fillRect(0, 0, w - 6, h - 6);
  g.strokeStyle = '#2a170a';
  g.lineWidth = 4;
  g.strokeRect(4, 4, w - 14, h - 14);
  g.fillStyle = '#ffe9b0';
  fillTextFit(g, 'ĆEVABDŽINICA', (w - 6) / 2, h * 0.38, w * 0.86, h * 0.36);
  g.fillStyle = '#ffcf6a';
  fillTextFit(g, '"KOD WUKSA"', (w - 6) / 2, h * 0.72, w * 0.6, h * 0.22);
}

function paintKnifeStrip(g, w, h) {
  g.fillStyle = '#1a1a1a';
  g.fillRect(0, 0, w, h * 0.22);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x = w * (0.08 + (i / (n - 1)) * 0.84);
    const len = h * (0.6 + prand(i) * 0.3);
    g.fillStyle = '#3a2a1a';
    g.fillRect(x - 4, h * 0.02, 8, h * 0.26);
    const bg = g.createLinearGradient(x - 6, 0, x + 6, 0);
    bg.addColorStop(0, '#9aa0a8');
    bg.addColorStop(0.5, '#e8ecf0');
    bg.addColorStop(1, '#7a8088');
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(x - 5, h * 0.28);
    g.lineTo(x + 6, h * 0.28);
    g.lineTo(x + 6, h * 0.28 + len * 0.85);
    g.lineTo(x - 5, h * 0.28 + len);
    g.closePath();
    g.fill();
  }
}

function paintSpeakerFront(g, w, h) {
  g.fillStyle = '#0d0d0f';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#2a2a30';
  g.lineWidth = 4;
  g.strokeRect(2, 2, w - 4, h - 4);
  const cone = (cx, cy, r) => {
    const cg = g.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    cg.addColorStop(0, '#3a3a40');
    cg.addColorStop(0.35, '#151518');
    cg.addColorStop(0.85, '#232328');
    cg.addColorStop(1, '#0a0a0b');
    g.fillStyle = cg;
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#3c3c44';
    g.lineWidth = 3;
    g.stroke();
  };
  cone(w / 2, h * 0.16, w * 0.18);
  cone(w / 2, h * 0.45, w * 0.36);
  cone(w / 2, h * 0.78, w * 0.36);
  g.fillStyle = '#c9a43a';
  fillTextFit(g, 'BALKAN AUDIO', w / 2, h * 0.96, w * 0.8, h * 0.035);
}

function paintBackstagePoster(g, w, h) {
  paintPosterGeneric(g, w, h, {
    bg: '#141414',
    header: { text: 'BACKSTAGE', bg: '#f2c200', color: '#111' },
    lines: [
      { t: '⚠', c: '#f2c200', y: 0.42, s: 0.22 },
      { t: 'SAMO OSOBLJE', c: '#ffffff', y: 0.68, s: 0.08 },
      { t: 'ULAZ ZABRANJEN', c: '#ff5555', y: 0.8, s: 0.07 }
    ],
    border: '#f2c200'
  });
}

function paintStallGraffiti(text, seed) {
  return (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cols = ['rgba(255,255,255,0.65)', 'rgba(255,60,60,0.7)', 'rgba(90,200,255,0.65)'];
    g.save();
    g.translate(w / 2, h * 0.45);
    g.rotate((prand(seed) - 0.5) * 0.35);
    g.fillStyle = cols[seed % cols.length];
    fillTextFit(g, text, 0, 0, w * 0.86, h * 0.5, 'bold', 'Comic Sans MS, Courier New');
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,0.4)';
    g.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const x = w * 0.15 + i * 9;
      g.beginPath();
      g.moveTo(x, h * 0.78);
      g.lineTo(x, h * 0.95);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(w * 0.12, h * 0.95);
    g.lineTo(w * 0.15 + 30, h * 0.78);
    g.stroke();
    g.strokeStyle = 'rgba(255,90,140,0.55)';
    g.beginPath();
    const hx = w * 0.8;
    const hy = h * 0.85;
    g.moveTo(hx, hy + 8);
    g.bezierCurveTo(hx - 14, hy - 2, hx - 6, hy - 12, hx, hy - 3);
    g.bezierCurveTo(hx + 6, hy - 12, hx + 14, hy - 2, hx, hy + 8);
    g.stroke();
  };
}

function paintWcMirror(g, w, h) {
  g.fillStyle = '#8c9a94';
  g.fillRect(0, 0, w, h);
  const mg = g.createLinearGradient(0, 0, w, h);
  mg.addColorStop(0, '#3f5a50');
  mg.addColorStop(0.45, '#2a3d36');
  mg.addColorStop(1, '#1a2622');
  g.fillStyle = mg;
  g.fillRect(8, 8, w - 16, h - 16);
  g.fillStyle = 'rgba(220,255,240,0.08)';
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    g.moveTo(w * (0.1 + i * 0.3), 8);
    g.lineTo(w * (0.18 + i * 0.3), 8);
    g.lineTo(w * (0.05 + i * 0.3), h - 8);
    g.lineTo(w * (-0.03 + i * 0.3), h - 8);
    g.closePath();
    g.fill();
  }
  const crack = (cx, cy, n, len) => {
    g.strokeStyle = 'rgba(210, 255, 240, 0.7)';
    g.lineWidth = 1.6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + prand(i + cx) * 0.4;
      let x = cx;
      let y = cy;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += Math.cos(a + (prand(i * 4 + s) - 0.5) * 0.6) * len * 0.28;
        y += Math.sin(a + (prand(i * 4 + s + 2) - 0.5) * 0.6) * len * 0.28;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.lineWidth = 1;
    g.beginPath();
    g.arc(cx, cy, len * 0.18, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(cx, cy, len * 0.36, 0.4, 2.6);
    g.stroke();
  };
  crack(w * 0.3, h * 0.42, 9, h * 0.75);
  crack(w * 0.78, h * 0.6, 5, h * 0.35);
  g.save();
  g.translate(w * 0.62, h * 0.24);
  g.rotate(0.06);
  g.fillStyle = '#f6ef8a';
  g.fillRect(-28, -18, 56, 36);
  g.fillStyle = '#222';
  fillTextFit(g, 'OPERI', 0, -6, 50, 11);
  fillTextFit(g, 'RUKE!', 0, 8, 50, 11);
  g.restore();
}

// ============================================================================
// NAMJEŠTAJ I REKVIZITI U 3D
// ============================================================================
let ginghamTexCanvas = null;
function ginghamPattern(ctx, sx, sy, ox, oy) {
  if (!ginghamTexCanvas) {
    ginghamTexCanvas = getRoomTex('gingham', 32, 32, (g) => {
      g.fillStyle = '#f3ece2';
      g.fillRect(0, 0, 32, 32);
      g.fillStyle = 'rgba(176, 22, 34, 0.55)';
      g.fillRect(0, 0, 16, 32);
      g.fillRect(0, 0, 32, 16);
    });
  }
  const pat = ctx.createPattern(ginghamTexCanvas, 'repeat');
  if (pat && pat.setTransform && typeof DOMMatrix !== 'undefined') {
    pat.setTransform(new DOMMatrix([sx, 0, 0, sy, ox, oy]));
  }
  return pat || '#e8d8d0';
}

function drawBentwoodChair3D(ctx, cam, X, Z, yF) {
  const seatY = yF + 0.46;
  const lw = Math.max(1.2, cam.s(0.032, Z));
  const wood = '#3b2416';
  ctx.save();
  ctx.lineCap = 'round';
  [[-0.17, -0.15], [0.17, -0.15], [-0.17, 0.15], [0.17, 0.15]].forEach(([dx, dz]) => {
    line3D(ctx, cam, [X + dx, seatY, Z + dz], [X + dx * 1.15, yF, Z + dz * 1.15], wood, lw);
  });
  const seat = projDisc(cam, X, seatY, Z, 0.2);
  ctx.fillStyle = '#4a2c1a';
  ctx.beginPath();
  ctx.ellipse(seat.cx, seat.cy, seat.rx, seat.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e120a';
  ctx.lineWidth = 1;
  ctx.stroke();
  const bz = Z + 0.17;
  const pL0 = cam.p(X - 0.15, seatY, bz);
  const pL1 = cam.p(X - 0.15, seatY + 0.5, bz);
  const pR0 = cam.p(X + 0.15, seatY, bz);
  const pR1 = cam.p(X + 0.15, seatY + 0.5, bz);
  const arcTop = cam.p(X, seatY + 0.64, bz);
  ctx.strokeStyle = wood;
  ctx.lineWidth = lw * 1.15;
  ctx.beginPath();
  ctx.moveTo(pL0[0], pL0[1]);
  ctx.lineTo(pL1[0], pL1[1]);
  ctx.quadraticCurveTo(pL1[0], arcTop[1], arcTop[0], arcTop[1]);
  ctx.quadraticCurveTo(pR1[0], arcTop[1], pR1[0], pR1[1]);
  ctx.lineTo(pR0[0], pR0[1]);
  ctx.stroke();
  const midY = cam.p(X, seatY + 0.26, bz)[1];
  const innerTop = cam.p(X, seatY + 0.44, bz)[1];
  ctx.lineWidth = lw * 0.7;
  ctx.beginPath();
  ctx.moveTo(pL1[0] + (pR1[0] - pL1[0]) * 0.15, midY);
  ctx.quadraticCurveTo(arcTop[0], innerTop, pR1[0] - (pR1[0] - pL1[0]) * 0.15, midY);
  ctx.stroke();
  ctx.strokeStyle = '#7a4c2c';
  ctx.lineWidth = Math.max(0.6, lw * 0.3);
  ctx.beginPath();
  ctx.moveTo(pL1[0], pL1[1]);
  ctx.quadraticCurveTo(pL1[0], arcTop[1], arcTop[0], arcTop[1]);
  ctx.stroke();
  ctx.restore();
}

function drawTableItem3D(ctx, cam, X, Y, Z, type, seed) {
  const k = cam.s(1, Z);
  const b = cam.p(X, Y, Z);
  const bx = b[0];
  const by = b[1];
  ctx.save();
  if (type === 'bottle') {
    const w = 0.07 * k;
    const hB = 0.19 * k;
    const hN = 0.1 * k;
    const g = ctx.createLinearGradient(bx - w / 2, 0, bx + w / 2, 0);
    g.addColorStop(0, '#0b2410');
    g.addColorStop(0.35, '#4a9a52');
    g.addColorStop(1, '#09190c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - w / 2, by);
    ctx.lineTo(bx - w / 2, by - hB);
    ctx.quadraticCurveTo(bx - w / 2, by - hB - w * 0.6, bx - w * 0.18, by - hB - w * 0.9);
    ctx.lineTo(bx - w * 0.18, by - hB - hN);
    ctx.lineTo(bx + w * 0.18, by - hB - hN);
    ctx.lineTo(bx + w * 0.18, by - hB - w * 0.9);
    ctx.quadraticCurveTo(bx + w / 2, by - hB - w * 0.6, bx + w / 2, by - hB);
    ctx.lineTo(bx + w / 2, by);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e9dcb6';
    ctx.fillRect(bx - w / 2, by - hB * 0.74, w, hB * 0.4);
    ctx.fillStyle = '#b3121e';
    ctx.fillRect(bx - w / 2, by - hB * 0.62, w, hB * 0.13);
    ctx.fillStyle = '#c9a43a';
    ctx.fillRect(bx - w * 0.2, by - hB - hN - w * 0.15, w * 0.4, w * 0.18);
  } else if (type === 'candle') {
    const w = 0.08 * k;
    const hh = 0.09 * k;
    const flick = 0.85 + 0.15 * Math.sin(Date.now() * 0.02 + seed * 3);
    drawLightPool(ctx, bx, by - hh, 0.32 * k, 0.22 * k, '255,170,60', 0.32 * flick);
    ctx.fillStyle = 'rgba(160, 24, 24, 0.82)';
    ctx.beginPath();
    ctx.roundRect(bx - w / 2, by - hh, w, hh, Math.max(1, w * 0.2));
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(bx - w * 0.35, by - hh * 0.9, Math.max(1, w * 0.15), hh * 0.75);
    ctx.save();
    ctx.shadowColor = '#ffb030';
    ctx.shadowBlur = Math.min(18, w * 1.5);
    ctx.fillStyle = '#ffd860';
    ctx.beginPath();
    ctx.ellipse(bx, by - hh - w * 0.32 * flick, w * 0.16, w * 0.34 * flick, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (type === 'plate') {
    const pd = projDisc(cam, X, Y + 0.005, Z, 0.12);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(pd.cx + 1, pd.cy + 1.5, pd.rx, pd.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4f1ea';
    ctx.beginPath();
    ctx.ellipse(pd.cx, pd.cy, pd.rx, pd.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c9c4b8';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(pd.cx, pd.cy, pd.rx * 0.72, pd.ry * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (pd.rx > 8) {
      ctx.strokeStyle = '#5a2d12';
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.5, pd.ry * 0.28);
      for (let i = 0; i < 5; i++) {
        const ox = (i - 2) * pd.rx * 0.18;
        ctx.beginPath();
        ctx.moveTo(pd.cx + ox - pd.rx * 0.05, pd.cy - pd.ry * 0.35);
        ctx.lineTo(pd.cx + ox + pd.rx * 0.05, pd.cy + pd.ry * 0.3);
        ctx.stroke();
      }
      ctx.fillStyle = '#f8f4e0';
      for (let i = 0; i < 4; i++) ctx.fillRect(pd.cx + pd.rx * (0.35 + prand(i + seed) * 0.15), pd.cy - pd.ry * 0.3 + i * pd.ry * 0.15, 2, 1.5);
    }
  } else if (type === 'glass') {
    const w = 0.065 * k;
    const hh = 0.13 * k;
    const g = ctx.createLinearGradient(0, by - hh, 0, by);
    g.addColorStop(0, '#f6f0d8');
    g.addColorStop(0.18, '#f6f0d8');
    g.addColorStop(0.2, '#e8a838');
    g.addColorStop(1, '#a8651a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(bx - w / 2, by - hh);
    ctx.lineTo(bx + w / 2, by - hh);
    ctx.lineTo(bx + w * 0.38, by);
    ctx.lineTo(bx - w * 0.38, by);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.fillRect(bx - w * 0.32, by - hh * 0.8, Math.max(1, w * 0.12), hh * 0.7);
  }
  ctx.restore();
}

function drawKafanaTable3D(ctx, cam, X, Z, yF, seed) {
  const r = 0.5;
  const yTop = yF + 0.78;
  const yHem = yF + 0.3;
  const k = cam.s(1, Z);

  const sh = projDisc(cam, X, yF, Z, r * 1.3);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.beginPath();
  ctx.ellipse(sh.cx, sh.cy, sh.rx, sh.ry, 0, 0, Math.PI * 2);
  ctx.fill();

  drawBentwoodChair3D(ctx, cam, X - 0.36, Z + 0.56, yF);
  drawBentwoodChair3D(ctx, cam, X + 0.36, Z + 0.56, yF);

  const foot = projDisc(cam, X, yF + 0.01, Z, 0.26);
  ctx.fillStyle = '#100e0e';
  ctx.beginPath();
  ctx.ellipse(foot.cx, foot.cy, foot.rx, foot.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  drawCylinder3D(ctx, cam, X, Z, 0.045, yF, yHem + 0.05, ['#0b0909', '#3a3330'], null);

  const top = projDisc(cam, X, yTop, Z, r * 1.02);
  const hem = projDisc(cam, X, yHem, Z, r * 1.07);
  const t = Date.now() * 0.0012;
  const sScale = cam.s(0.11, Z) / 16;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(top.cx - top.rx, top.cy);
  const N = 30;
  for (let i = 0; i <= N; i++) {
    const a = Math.PI - (i / N) * Math.PI;
    const wave = Math.sin(i * 1.9 + seed * 3) * hem.ry * 0.14 + Math.sin(i * 0.7 + t + seed) * hem.ry * 0.04;
    ctx.lineTo(hem.cx + Math.cos(a) * hem.rx, hem.cy + Math.sin(a) * hem.ry + wave);
  }
  ctx.lineTo(top.cx + top.rx, top.cy);
  ctx.ellipse(top.cx, top.cy, top.rx, top.ry, 0, 0, Math.PI, false);
  ctx.closePath();
  ctx.fillStyle = ginghamPattern(ctx, sScale, sScale, top.cx, top.cy);
  ctx.fill();
  const shade = ctx.createLinearGradient(hem.cx - hem.rx, 0, hem.cx + hem.rx, 0);
  shade.addColorStop(0, 'rgba(0,0,0,0.66)');
  shade.addColorStop(0.3, 'rgba(0,0,0,0.1)');
  shade.addColorStop(0.55, 'rgba(255,236,210,0.06)');
  shade.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = shade;
  ctx.fill();
  const vshade = ctx.createLinearGradient(0, top.cy, 0, hem.cy + hem.ry);
  vshade.addColorStop(0, 'rgba(0,0,0,0.45)');
  vshade.addColorStop(0.25, 'rgba(0,0,0,0)');
  vshade.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = vshade;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = Math.max(1, k * 0.02);
  for (let i = 1; i < 10; i++) {
    const a = Math.PI - (i / 10) * Math.PI;
    const xs = top.cx + Math.cos(a) * top.rx;
    const xb = hem.cx + Math.cos(a) * hem.rx * 1.02;
    ctx.beginPath();
    ctx.moveTo(xs, top.cy + Math.sin(a) * top.ry);
    ctx.quadraticCurveTo((xs + xb) / 2, (top.cy + hem.cy) / 2 + top.ry * 0.6, xb, hem.cy + Math.sin(a) * hem.ry);
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(top.cx, top.cy, top.rx, top.ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = ginghamPattern(ctx, sScale, sScale * (top.ry / top.rx), top.cx, top.cy);
  ctx.fill();
  const hl = ctx.createRadialGradient(top.cx - top.rx * 0.2, top.cy - top.ry * 0.3, 2, top.cx, top.cy, top.rx);
  hl.addColorStop(0, 'rgba(255, 236, 200, 0.24)');
  hl.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = hl;
  ctx.fill();
  ctx.strokeStyle = 'rgba(60, 10, 14, 0.6)';
  ctx.lineWidth = Math.max(1, k * 0.012);
  ctx.stroke();
  ctx.restore();

  const items = [
    { dx: 0.17, dz: 0.13, type: 'bottle' },
    { dx: -0.1, dz: 0.1, type: 'candle' },
    { dx: -0.28, dz: -0.04, type: 'glass' },
    { dx: 0.04, dz: -0.17, type: 'plate' }
  ].sort((a, b) => b.dz - a.dz);
  items.forEach((it, i) => drawTableItem3D(ctx, cam, X + it.dx, yTop, Z + it.dz, it.type, seed + i));
}

