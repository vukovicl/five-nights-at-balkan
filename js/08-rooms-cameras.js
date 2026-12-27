/**
 * js/08-rooms-cameras.js — Svih 11 3D CCTV soba (CAM 1A–7) i Foxy/Dex sprint animacija
 */
// ============================================================================
// 2. CAM 1B: SALA KAFANE SA STOLOVIMA (PRAVA 3D PERSPEKTIVA)
// ============================================================================
function drawDiningHallCAM1B(ctx) {
  const cam = makeRoomCam(450, 235, 520);
  const L = 4.2;
  const R = 4.2;
  const h = 2.3;
  const c = 0.9;
  const zn = 1.0;
  const zb = 11;
  const yF = -h;
  const now = Date.now();

  ctx.save();
  drawRoomShell(ctx, cam, {
    L, R, h, c, zn, zb,
    ceilNear: '#1a110d', ceilFar: '#0b0706',
    floorNear: '#1c1011', floorFar: '#0d0809',
    wallNear: '#2c1815', wallFar: '#110a09',
    back: '#170e0c'
  });

  drawTiledFloor3D(ctx, cam, -L, R, zn, zb, yF, 0.7, '#5c1b21', '#171011', null);

  const wallpaper = getRoomTex('kafana_wallpaper', 1000, 230, paintKafanaWallpaper);
  drawWallDecal(ctx, cam, wallpaper, [-L, zn], [-L, zb], yF + 1.05, c);
  drawWallDecal(ctx, cam, wallpaper, [R, zb], [R, zn], yF + 1.05, c);
  drawWallDecal(ctx, cam, wallpaper, [-L, zb], [R, zb], yF + 1.05, c);
  drawWainscot3D(ctx, cam, -L, zn, zb, yF, 1.05, '#2e190e', '#6a4422', 0.85, 'rgba(0,0,0,0.5)');
  drawWainscot3D(ctx, cam, R, zn, zb, yF, 1.05, '#2e190e', '#6a4422', 0.85, 'rgba(0,0,0,0.5)');
  fillPoly3D(ctx, cam, [[-L, yF, zb], [R, yF, zb], [R, yF + 1.05, zb], [-L, yF + 1.05, zb]], '#2a170d');
  fillPoly3D(ctx, cam, [[-L, yF + 1.02, zb], [R, yF + 1.02, zb], [R, yF + 1.1, zb], [-L, yF + 1.1, zb]], '#6a4422');

  // Lučni prolaz prema bini (CAM 1A) sa zastorima
  const archL = cam.p(-0.95, yF, zb);
  const archR = cam.p(0.95, yF + 1.55, zb);
  const ax0 = archL[0];
  const ax1 = archR[0];
  const ayB = archL[1];
  const aySpring = archR[1];
  const ar = (ax1 - ax0) / 2;
  const acx = (ax0 + ax1) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ax0, ayB);
  ctx.lineTo(ax0, aySpring);
  ctx.arc(acx, aySpring, ar, Math.PI, 0);
  ctx.lineTo(ax1, ayB);
  ctx.closePath();
  const ag = ctx.createLinearGradient(0, aySpring - ar, 0, ayB);
  ag.addColorStop(0, '#120406');
  ag.addColorStop(0.6, '#3a0c10');
  ag.addColorStop(1, '#5a1a12');
  ctx.fillStyle = ag;
  ctx.fill();
  ctx.clip();
  for (let i = 0; i < 6; i++) {
    const fx = ax0 + (ax1 - ax0) * (i / 5);
    ctx.fillStyle = i % 2 ? 'rgba(120,10,20,0.45)' : 'rgba(60,4,10,0.45)';
    ctx.fillRect(fx - ar * 0.15, aySpring - ar, ar * 0.3, ayB - aySpring + ar);
  }
  drawLightPool(ctx, acx, ayB - 4, ar * 1.2, ar * 0.25, '255,160,60', 0.35);
  ctx.restore();
  ctx.strokeStyle = '#b8902a';
  ctx.lineWidth = Math.max(2, ar * 0.06);
  ctx.beginPath();
  ctx.moveTo(ax0, ayB);
  ctx.lineTo(ax0, aySpring);
  ctx.arc(acx, aySpring, ar, Math.PI, 0);
  ctx.lineTo(ax1, ayB);
  ctx.stroke();

  // Neonski natpis iznad luka
  const neon = frontRect(cam, -1.5, 0.22, 1.5, 0.78, zb);
  const neonOn = Math.sin(now * 0.004) > -0.92;
  ctx.save();
  ctx.fillStyle = '#0b0606';
  ctx.fillRect(neon.x, neon.y, neon.w, neon.h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = neonOn ? '#ff4d6a' : '#4a1520';
  if (neonOn) {
    ctx.shadowColor = '#ff2a50';
    ctx.shadowBlur = 14;
  }
  fillTextFit(ctx, `★ KAFANA ${presetTag()} ★`, neon.x + neon.w / 2, neon.y + neon.h / 2 + 1, neon.w * 0.9, neon.h * 0.7);
  ctx.restore();

  // Šank s policom pića (lijevo) i uokvirene fotografije (desno) na stražnjem zidu
  drawWallDecal(ctx, cam, getRoomTex('kafana_bar_shelf', 440, 300, paintBarShelf), [-3.95, zb], [-1.35, zb], yF + 1.15, yF + 2.85);
  drawWallDecal(ctx, cam, getRoomTex('kafana_photos', 440, 200, paintLegendPhotos), [1.35, zb], [3.95, zb], yF + 1.35, yF + 2.5);
  drawBox3D(ctx, cam, -4.1, -1.6, yF, yF + 1.08, 10.25, zb, { front: '#3a2212', top: '#5a3a1e', side: '#2a180c', edge: 'rgba(0,0,0,0.6)' });
  fillPoly3D(ctx, cam, [[-4.1, yF + 0.9, 10.24], [-1.6, yF + 0.9, 10.24], [-1.6, yF + 0.94, 10.24], [-4.1, yF + 0.94, 10.24]], '#c9a43a');
  [-3.4, -2.9, -2.4].forEach((tx) => {
    line3D(ctx, cam, [tx, yF + 1.08, 10.6], [tx, yF + 1.36, 10.6], '#c9c9c9', 2);
    line3D(ctx, cam, [tx, yF + 1.36, 10.6], [tx + 0.08, yF + 1.36, 10.6], '#c9c9c9', 2);
  });

  // Meni ploča (lijevi zid) i slika janjetine (desni zid) - u pravoj perspektivi
  drawWallDecal(ctx, cam, getRoomTex('kafana_menu', 360, 260, paintMenuBoard), [-L, 3.4], [-L, 4.9], yF + 1.3, yF + 2.35);
  drawWallDecal(ctx, cam, getRoomTex('kafana_lamb', 300, 230, paintLambPainting), [R, 5.1], [R, 3.6], yF + 1.35, yF + 2.25);

  // Stropne drvene grede
  [9.6, 7.8, 6.0, 4.2, 2.4].forEach((z) => {
    drawBox3D(ctx, cam, -L, R, c - 0.2, c, z - 0.13, z + 0.13, { front: '#2a170c', bottom: '#1d1008', edge: 'rgba(0,0,0,0.5)' });
  });

  // Zidne lampe
  [9.4, 6.0, 2.6].forEach((z) => {
    drawWallSconce3D(ctx, cam, -L, -0.35, z, -1, '255,170,80');
    drawWallSconce3D(ctx, cam, R, -0.35, z, 1, '255,170,80');
  });

  // Stolovi (posloženi od dalekih prema bližim) + svjetlo s visećih lampi
  const tables = [
    { X: -3.3, Z: 8.6 }, { X: 3.3, Z: 8.6 }, { X: -1.3, Z: 8.8 }, { X: 1.3, Z: 8.8 },
    { X: -2.6, Z: 5.5 }, { X: 2.6, Z: 5.5 }, { X: -1.95, Z: 2.75 }, { X: 1.95, Z: 2.75 }
  ];
  tables.forEach((t) => {
    const d = projDisc(cam, t.X, yF, t.Z, 1.05);
    drawLightPool(ctx, d.cx, d.cy, d.rx, d.ry, '255,200,120', 0.2);
  });
  tables
    .map((t, i) => ({ ...t, seed: i + 1 }))
    .sort((a, b) => b.Z - a.Z)
    .forEach((t) => drawKafanaTable3D(ctx, cam, t.X, t.Z, yF, t.seed));
  tables
    .slice()
    .sort((a, b) => b.Z - a.Z)
    .forEach((t) => {
      const coneY = cam.p(t.X, yF + 0.78, t.Z)[1];
      drawPendantLamp3D(ctx, cam, t.X, t.Z, c, 0.12, coneY, '255,214,140', '#1e4a2a');
    });

  ctx.fillStyle = 'rgba(255, 120, 40, 0.035)';
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  drawRoomVignette(ctx, 0.6);
  ctx.restore();
}

// ============================================================================
// 1C: GREEN SCREEN KUTAK (FOXY TIP) - STUDIO S PODIJEM I ZAVJESAMA
// ============================================================================
function drawCurtainHalf3D(ctx, cam, x0, x1, Z, yB, yT, isLeft, st, wind) {
  const a = cam.p(x0, yT, Z);
  const b = cam.p(x1, yB, Z);
  const sx0 = a[0];
  const sx1 = b[0];
  const sTop = a[1];
  const sBot = b[1];
  const w = sx1 - sx0;
  if (w < 2) return;
  const gathered = st >= 2;
  const folds = gathered ? 10 : 7;
  const innerX = isLeft ? sx1 : sx0;
  const outerX = isLeft ? sx0 : sx1;
  const dir = isLeft ? -1 : 1;
  const tieY = sTop + (sBot - sTop) * 0.58;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(outerX, sTop);
  ctx.lineTo(innerX, sTop);
  if (gathered) {
    const pinch = Math.abs(w) * 0.42;
    ctx.quadraticCurveTo(innerX, tieY - (sBot - sTop) * 0.25, innerX + dir * pinch + wind * 22 * -dir, tieY);
    ctx.quadraticCurveTo(innerX + dir * pinch * 0.2, tieY + (sBot - sTop) * 0.25, innerX + wind * 34, sBot);
  } else {
    ctx.quadraticCurveTo(innerX + wind * 10, (sTop + sBot) / 2, innerX + wind * 26, sBot);
  }
  const N = 16;
  for (let i = 1; i <= N; i++) {
    const tx = innerX + (outerX - innerX) * (i / N);
    ctx.lineTo(tx, sBot + Math.sin(i * 1.7) * 3);
  }
  ctx.lineTo(outerX, sTop);
  ctx.closePath();
  const g = ctx.createLinearGradient(sx0, 0, sx1, 0);
  for (let i = 0; i <= folds * 2; i++) {
    g.addColorStop(i / (folds * 2), i % 2 === 0 ? '#360c4a' : '#7a2a9a');
  }
  ctx.fillStyle = g;
  ctx.fill();
  const vg = ctx.createLinearGradient(0, sTop, 0, sBot);
  vg.addColorStop(0, 'rgba(0,0,0,0.42)');
  vg.addColorStop(0.3, 'rgba(255,200,255,0.05)');
  vg.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = vg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,0,30,0.75)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  if (gathered) {
    const pinch = Math.abs(w) * 0.42;
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = Math.max(2, Math.abs(w) * 0.03);
    ctx.beginPath();
    ctx.moveTo(outerX, tieY);
    ctx.quadraticCurveTo((outerX + innerX + dir * pinch) / 2, tieY + 8, innerX + dir * pinch, tieY);
    ctx.stroke();
  }
}

function drawStudioEasel3D(ctx, cam, X, Z, yF, st, name) {
  if (st <= 2) {
    const lw = Math.max(1.5, cam.s(0.03, Z));
    line3D(ctx, cam, [X - 0.32, yF, Z - 0.1], [X - 0.12, yF + 1.25, Z], '#5a3a1e', lw);
    line3D(ctx, cam, [X + 0.32, yF, Z - 0.1], [X + 0.12, yF + 1.25, Z], '#5a3a1e', lw);
    line3D(ctx, cam, [X, yF, Z + 0.35], [X, yF + 1.2, Z + 0.02], '#3a2412', lw);
    const tex = getRoomTex(`cove_sign_${name}`, 300, 210, paintCoveSign(name));
    const r = frontRect(cam, X - 0.36, yF + 0.62, X + 0.36, yF + 1.12, Z - 0.03);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(r.x + 3, r.y + 4, r.w, r.h);
    ctx.drawImage(tex, r.x, r.y, r.w, r.h);
    line3D(ctx, cam, [X - 0.38, yF + 0.6, Z - 0.03], [X + 0.38, yF + 0.6, Z - 0.03], '#5a3a1e', lw * 1.4);
  } else {
    fillPoly3D(ctx, cam, [[X - 0.45, yF + 0.01, Z - 0.3], [X + 0.3, yF + 0.01, Z - 0.5], [X + 0.42, yF + 0.01, Z + 0.05], [X - 0.33, yF + 0.01, Z + 0.25]], '#e8dcc0', '#b3121e', 3);
    const lw = Math.max(1.5, cam.s(0.03, Z));
    line3D(ctx, cam, [X - 0.6, yF + 0.02, Z + 0.4], [X + 0.5, yF + 0.02, Z + 0.7], '#5a3a1e', lw);
    line3D(ctx, cam, [X + 0.5, yF + 0.02, Z + 0.1], [X + 0.9, yF + 0.02, Z + 0.9], '#5a3a1e', lw);
  }
}

function drawRingLight3D(ctx, cam, X, Z, yF) {
  const lw = Math.max(1.2, cam.s(0.025, Z));
  [[-0.25, -0.15], [0.25, -0.15], [0, 0.28]].forEach(([dx, dz]) => {
    line3D(ctx, cam, [X, yF + 0.45, Z], [X + dx, yF, Z + dz], '#1a1a1e', lw);
  });
  line3D(ctx, cam, [X, yF + 0.45, Z], [X, yF + 1.45, Z], '#2a2a30', lw * 1.2);
  const c = cam.p(X, yF + 1.65, Z);
  const r = cam.s(0.27, Z);
  ctx.save();
  ctx.shadowColor = '#f4f7ff';
  ctx.shadowBlur = Math.min(30, r);
  ctx.strokeStyle = '#f4f7ff';
  ctx.lineWidth = Math.max(2, cam.s(0.05, Z));
  ctx.beginPath();
  ctx.ellipse(c[0], c[1], r * 0.6, r, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  const d = projDisc(cam, X + 0.4, yF, Z + 0.8, 1.0);
  drawLightPool(ctx, d.cx, d.cy, d.rx, d.ry, '235,240,255', 0.18);
}

function drawCameraTripod3D(ctx, cam, X, Z, yF, now) {
  const lw = Math.max(1.2, cam.s(0.025, Z));
  [[-0.25, -0.18], [0.25, -0.18], [0, 0.3]].forEach(([dx, dz]) => {
    line3D(ctx, cam, [X, yF + 1.25, Z], [X + dx, yF, Z + dz], '#151518', lw);
  });
  drawBox3D(ctx, cam, X - 0.13, X + 0.13, yF + 1.27, yF + 1.45, Z - 0.05, Z + 0.22, { front: '#1c1c20', top: '#2c2c32', side: '#111114', edge: '#050506' });
  const lens = cam.p(X, yF + 1.36, Z - 0.05);
  ctx.fillStyle = '#0a0a0c';
  ctx.beginPath();
  ctx.arc(lens[0], lens[1], cam.s(0.065, Z), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(120,160,255,0.35)';
  ctx.beginPath();
  ctx.arc(lens[0] - 1, lens[1] - 1, cam.s(0.03, Z), 0, Math.PI * 2);
  ctx.fill();
  if (Math.floor(now / 600) % 2 === 0) {
    const led = cam.p(X + 0.09, yF + 1.42, Z - 0.051);
    ctx.fillStyle = '#ff2222';
    ctx.beginPath();
    ctx.arc(led[0], led[1], Math.max(1.5, cam.s(0.015, Z)), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSoftbox3D(ctx, cam, X, Z, yBase, side) {
  const lw = Math.max(1.2, cam.s(0.022, Z));
  line3D(ctx, cam, [X, yBase, Z], [X, yBase + 1.55, Z], '#1c1c20', lw);
  line3D(ctx, cam, [X - 0.2, yBase, Z - 0.15], [X, yBase + 0.3, Z], '#1c1c20', lw);
  line3D(ctx, cam, [X + 0.2, yBase, Z - 0.15], [X, yBase + 0.3, Z], '#1c1c20', lw);
  const tilt = side * 0.18;
  const pts = [[X - 0.28, yBase + 1.4, Z + tilt], [X + 0.28, yBase + 1.4, Z - tilt], [X + 0.28, yBase + 1.9, Z - tilt], [X - 0.28, yBase + 1.9, Z + tilt]];
  fillPoly3D(ctx, cam, pts, '#111114', '#2a2a30', 1);
  const inner = pts.map((p) => [X + (p[0] - X) * 0.85, yBase + 1.65 + (p[1] - yBase - 1.65) * 0.82, p[2] - 0.01]);
  ctx.save();
  ctx.shadowColor = '#fff6e6';
  ctx.shadowBlur = 20;
  fillPoly3D(ctx, cam, inner, '#f6f1e6');
  ctx.restore();
}

function drawGreenScreenCAM1C(ctx, omcoChar, omcoEnt) {
  const cam = makeRoomCam(450, 250, 520);
  const L = 3.2;
  const R = 3.2;
  const h = 2.3;
  const c = 0.6;
  const zn = 1.0;
  const zb = 7.6;
  const yF = -h;
  const st = omcoEnt.stage || 0;
  const now = Date.now();
  const name = (omcoChar && omcoChar.name) || 'OMCO';
  const pY = yF + 0.35;

  ctx.save();
  drawRoomShell(ctx, cam, {
    L, R, h, c, zn, zb,
    ceilNear: '#0f0c14', ceilFar: '#07060a',
    floorNear: '#1f140f', floorFar: '#0d0907',
    wallNear: '#1d1726', wallFar: '#0d0a12',
    back: '#110d17'
  });
  drawCeilingGrid3D(ctx, cam, -L, R, zn, zb, c, 0.8, 'rgba(0,0,0,0.45)');
  drawPlankFloor3D(ctx, cam, -L, R, zn, zb, yF, 0.24, '#2b1b12', '#22150e');

  // Akustične spužve na zidovima uz podij
  const foam = getRoomTex('foam_panel', 600, 220, paintFoamPanel);
  drawWallDecal(ctx, cam, foam, [-L, 4.4], [-L, zb], yF + 0.6, c - 0.1);
  drawWallDecal(ctx, cam, foam, [R, zb], [R, 4.4], yF + 0.6, c - 0.1);
  drawWainscot3D(ctx, cam, -L, zn, zb, yF, 0.6, '#16111c', '#3a2c48', 0.9, 'rgba(0,0,0,0.4)');
  drawWainscot3D(ctx, cam, R, zn, zb, yF, 0.6, '#16111c', '#3a2c48', 0.9, 'rgba(0,0,0,0.4)');

  // Posteri i ON AIR znak u perspektivi
  drawWallDecal(ctx, cam, getRoomTex('stream_schedule', 220, 300, paintStreamSchedule), [-L, 2.0], [-L, 2.85], yF + 1.15, yF + 2.25);
  const onAir = Math.floor(now / 700) % 2 === 0;
  drawWallDecal(ctx, cam, getRoomTex(onAir ? 'onair_on' : 'onair_off', 260, 90, paintOnAir(onAir)), [-L, 3.85], [-L, 4.6], yF + 2.18, yF + 2.48);
  if (onAir) {
    const oc = cam.p(-L, yF + 2.33, 4.22);
    drawLightPool(ctx, oc[0], oc[1], cam.s(0.5, 4.22) * 0.5, cam.s(0.5, 4.22), '255,40,40', 0.25);
  }
  drawWallDecal(ctx, cam, getRoomTex(`studio_poster_${presetTag()}`, 240, 320, paintStudioPoster(presetTag())), [R, 3.1], [R, 2.2], yF + 1.1, yF + 2.25);

  // Podij
  drawBox3D(ctx, cam, -2.5, 2.5, yF, pY, 4.5, zb, { front: '#1a1420', top: '#2a2130', edge: '#0a070d' });
  const ledA = cam.p(-2.5, pY, 4.5);
  const ledB = cam.p(2.5, pY, 4.5);
  ctx.save();
  ctx.strokeStyle = '#c05cff';
  ctx.shadowColor = '#b040ff';
  ctx.shadowBlur = 12;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(ledA[0], ledA[1]);
  ctx.lineTo(ledB[0], ledB[1]);
  ctx.stroke();
  ctx.restore();

  // Zeleno platno na okviru
  const gs = frontRect(cam, -2.15, pY, 2.15, 0.3, 7.35);
  const gg = ctx.createLinearGradient(gs.x, 0, gs.x + gs.w, 0);
  gg.addColorStop(0, '#0f5c26');
  gg.addColorStop(0.5, '#1e9a44');
  gg.addColorStop(1, '#0f5c26');
  ctx.fillStyle = gg;
  ctx.fillRect(gs.x, gs.y, gs.w, gs.h);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const wx = gs.x + gs.w * (0.1 + i * 0.13);
    ctx.beginPath();
    ctx.moveTo(wx, gs.y);
    ctx.quadraticCurveTo(wx + 10, gs.y + gs.h * 0.5, wx - 4, gs.y + gs.h);
    ctx.stroke();
  }
  drawLightPool(ctx, gs.x + gs.w * 0.3, gs.y + gs.h * 0.4, gs.w * 0.3, gs.h * 0.4, '220,255,220', 0.12);
  drawLightPool(ctx, gs.x + gs.w * 0.72, gs.y + gs.h * 0.45, gs.w * 0.28, gs.h * 0.4, '220,255,220', 0.1);
  [-2.2, 2.2].forEach((sx) => line3D(ctx, cam, [sx, pY, 7.32], [sx, 0.38, 7.32], '#2a2a30', 3));
  line3D(ctx, cam, [-2.25, 0.36, 7.32], [2.25, 0.36, 7.32], '#2a2a30', 3);

  drawSoftbox3D(ctx, cam, -2.05, 6.7, pY, 1);
  drawSoftbox3D(ctx, cam, 2.05, 6.7, pY, -1);

  // Gaming stolica na podiju
  drawBox3D(ctx, cam, -1.85, -1.3, pY + 0.42, pY + 0.52, 6.0, 6.5, { front: '#1a1a1e', top: '#26262c', edge: '#0a0a0c' });
  const chairBack = frontRect(cam, -1.82, pY + 0.5, -1.33, pY + 1.35, 6.5);
  ctx.fillStyle = '#18181c';
  ctx.beginPath();
  ctx.roundRect(chairBack.x, chairBack.y, chairBack.w, chairBack.h, chairBack.w * 0.25);
  ctx.fill();
  ctx.fillStyle = '#c03030';
  ctx.fillRect(chairBack.x + chairBack.w * 0.42, chairBack.y + chairBack.h * 0.08, chairBack.w * 0.16, chairBack.h * 0.84);
  line3D(ctx, cam, [-1.57, pY, 6.25], [-1.57, pY + 0.42, 6.25], '#0d0d0f', 3);

  // Omčo iza zavjese (faza 1 viri, faza 2 izlazi)
  if (st === 1) {
    const gp = cam.p(0.15, pY, 5.5);
    drawFullBodyAnimatronic(ctx, omcoChar, gp[0], gp[1], cam.s(1.85, 5.5), 'stage', 0.85);
  } else if (st === 2) {
    const gp = cam.p(0, pY, 4.95);
    drawFullBodyAnimatronic(ctx, omcoChar, gp[0], gp[1], cam.s(1.9, 4.95), 'stage', 1.0);
  }

  // Zavjese (ljubičasti baršun)
  const gaps = [0, 0.6, 2.7, 3.3];
  const gap = gaps[Math.min(3, Math.max(0, st))];
  const wind = st === 3 ? Math.sin(now / 65) : 0;
  const halfW = 2.55 - gap / 2;
  drawCurtainHalf3D(ctx, cam, -2.55, -2.55 + halfW, 4.62, pY, 0.45, true, st, wind);
  drawCurtainHalf3D(ctx, cam, 2.55 - halfW, 2.55, 4.62, pY, 0.45, false, st, wind);
  line3D(ctx, cam, [-2.75, 0.47, 4.62], [2.75, 0.47, 4.62], '#8a7a5a', 4);

  // Natpis na stalku, ring light i kamera
  drawStudioEasel3D(ctx, cam, 1.25, 3.7, yF, st, name);
  drawRingLight3D(ctx, cam, -2.25, 3.4, yF);
  drawCameraTripod3D(ctx, cam, 2.15, 3.0, yF, now);

  // Kablovi po podu
  ctx.strokeStyle = '#08080a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  const k0 = cam.p(-2.25, yF, 3.4);
  const k1 = cam.p(-1.0, yF, 4.4);
  ctx.moveTo(k0[0], k0[1]);
  ctx.bezierCurveTo(k0[0] + 60, k0[1] + 30, k1[0] - 40, k1[1] + 20, k1[0], k1[1]);
  ctx.stroke();
  const k2 = cam.p(2.15, yF, 3.0);
  const k3 = cam.p(1.0, yF, 4.4);
  ctx.beginPath();
  ctx.moveTo(k2[0], k2[1]);
  ctx.bezierCurveTo(k2[0] - 50, k2[1] + 40, k3[0] + 50, k3[1] + 10, k3[0], k3[1]);
  ctx.stroke();

  if (st === 3) {
    const flash = 0.08 + 0.1 * Math.abs(Math.sin(now / 90));
    ctx.fillStyle = `rgba(255, 20, 20, ${flash})`;
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  }
  drawRoomVignette(ctx, 0.62);

  const NAME = String(name).toUpperCase();
  if (st === 0) drawCamCaption(ctx, '● CAM 1C // GREEN SCREEN KUTAK - ZAVJESA ZATVORENA', '#33ff55');
  else if (st === 1) drawCamCaption(ctx, `⚠️ ZAVJESA RAZMAKNUTA - ${NAME} VIRI!`, '#ffaa00');
  else if (st === 2) drawCamCaption(ctx, '🚨 SPREMAN ZA SPRINT! PAZI NA CAM 2A! 🚨', '#ff2222');
  else drawCamCaption(ctx, `🏃💨 ${NAME} JE POBJEGAO! ZATVORI LIJEVA VRATA!`, '#ff2222');
  ctx.restore();
}

// ============================================================================
// ZAJEDNIČKI ELEMENTI HODNIKA (VRATA, PROLAZ U URED, CIJEVI)
// ============================================================================
function drawSideDoor3D(ctx, cam, X, z0, z1, yF, hgt, side, opts = {}) {
  const Xd = X + side * 0.07;
  fillPoly3D(ctx, cam, [[X, yF, z0 - 0.07], [X, yF, z1 + 0.07], [X, yF + hgt + 0.08, z1 + 0.07], [X, yF + hgt + 0.08, z0 - 0.07]], opts.frame || '#2b333d', 'rgba(0,0,0,0.5)', 1);
  fillPoly3D(ctx, cam, [[Xd, yF, z0], [Xd, yF, z1], [Xd, yF + hgt, z1], [Xd, yF + hgt, z0]], opts.color || '#1d232b', 'rgba(0,0,0,0.6)', 1);
  const pad = (z1 - z0) * 0.16;
  fillPoly3D(ctx, cam, [[Xd, yF + hgt * 0.55, z0 + pad], [Xd, yF + hgt * 0.55, z1 - pad], [Xd, yF + hgt * 0.92, z1 - pad], [Xd, yF + hgt * 0.92, z0 + pad]], 'rgba(255,255,255,0.04)', 'rgba(0,0,0,0.45)', 1);
  fillPoly3D(ctx, cam, [[Xd, yF + hgt * 0.08, z0 + pad], [Xd, yF + hgt * 0.08, z1 - pad], [Xd, yF + hgt * 0.45, z1 - pad], [Xd, yF + hgt * 0.45, z0 + pad]], 'rgba(255,255,255,0.03)', 'rgba(0,0,0,0.45)', 1);
  fillPoly3D(ctx, cam, [[X, yF, z1], [Xd, yF, z1], [Xd, yF + hgt, z1], [X, yF + hgt, z1]], opts.jamb || '#0c0f13');
  const kz = z1 - (z1 - z0) * 0.12;
  const kp = cam.p(Xd - side * 0.03, yF + 1.0, kz);
  ctx.fillStyle = '#b9c0c8';
  ctx.beginPath();
  ctx.arc(kp[0], kp[1], Math.max(1.5, cam.s(0.035, kz)), 0, Math.PI * 2);
  ctx.fill();
  if (opts.signTex) {
    const za = z0 + (z1 - z0) * 0.2;
    const zz = z1 - (z1 - z0) * 0.2;
    if (side < 0) drawWallDecal(ctx, cam, opts.signTex, [Xd, za], [Xd, zz], yF + hgt * 0.72, yF + hgt * 0.84);
    else drawWallDecal(ctx, cam, opts.signTex, [Xd, zz], [Xd, za], yF + hgt * 0.72, yF + hgt * 0.84);
  }
  if (opts.underGlow) {
    fillPoly3D(ctx, cam, [[Xd, yF + 0.002, z0 + 0.05], [Xd, yF + 0.002, z1 - 0.05], [Xd - side * 0.35, yF + 0.002, z1 - 0.15], [Xd - side * 0.35, yF + 0.002, z0 + 0.15]], opts.underGlow);
  }
}

function drawOfficeDoorway3D(ctx, cam, X, z0, z1, yF, hgt, side) {
  const Xin = X + side * 0.28;
  fillPoly3D(ctx, cam, [[X, yF, z0 - 0.09], [X, yF, z1 + 0.09], [X, yF + hgt + 0.11, z1 + 0.09], [X, yF + hgt + 0.11, z0 - 0.09]], '#3a414b', '#14171c', 1);
  fillPoly3D(ctx, cam, [[X, yF, z0], [X, yF, z1], [X, yF + hgt, z1], [X, yF + hgt, z0]], '#030405');
  const zm = (z0 + z1) / 2;
  const mid = cam.p(X, yF + 0.9, zm);
  drawLightPool(ctx, mid[0], mid[1], cam.s(0.32, zm), cam.s(0.95, zm), '255,190,90', 0.12);
  fillPoly3D(ctx, cam, [[X, yF, z1], [Xin, yF, z1], [Xin, yF + hgt, z1], [X, yF + hgt, z1]], '#2e343c');
  const hz = getRoomTex('hazard_vertical', 40, 400, paintHazardVertical);
  const xa = Math.min(X, Xin) + Math.abs(Xin - X) * 0.35;
  const xb = Math.max(X, Xin) - Math.abs(Xin - X) * 0.35;
  drawWallDecal(ctx, cam, hz, [xa, z1 - 0.001], [xb, z1 - 0.001], yF, yF + hgt);
  const lintA = side > 0 ? [X, z1 + 0.09] : [X, z0 - 0.09];
  const lintB = side > 0 ? [X, z0 - 0.09] : [X, z1 + 0.09];
  drawWallDecal(ctx, cam, getRoomTex('hazard_band', 1200, 40, paintHazardBand), lintA, lintB, yF + hgt + 0.02, yF + hgt + 0.11);
  drawWallDecal(ctx, cam, getRoomTex('plate_ured', 220, 60, paintPlate('URED // OFFICE', '#c9cdd2', '#16191d')), lintA, lintB, yF + hgt + 0.16, yF + hgt + 0.32);
}

function drawWallPipes3D(ctx, cam, X, yTop, z0, z1, side) {
  [[yTop - 0.1, 0.045, '#3a3f46'], [yTop - 0.24, 0.035, '#4a3a2a']].forEach(([Yc, r, col]) => {
    const Xp = X - side * 0.12;
    fillPoly3D(ctx, cam, [[Xp, Yc - r, z0], [Xp, Yc - r, z1], [Xp, Yc + r, z1], [Xp, Yc + r, z0]], col);
    line3D(ctx, cam, [Xp, Yc + r * 0.45, z0], [Xp, Yc + r * 0.45, z1], 'rgba(255,255,255,0.18)', 1);
    for (let z = Math.ceil(z0 / 1.6) * 1.6; z < z1; z += 1.6) {
      line3D(ctx, cam, [X, Yc, z], [Xp, Yc, z], '#20242a', 2);
    }
  });
}

// ============================================================================
// 2A: LIJEVI HODNIK (SPRINT FOXY TIPA)
// ============================================================================
function drawWestHallwayCAM2A(ctx, omcoChar, omcoEnt) {
  const W = ROOM_W;
  const H = ROOM_H;
  const vx = 450;
  const vy = 298;
  const isSprint = !!omcoEnt.sprinting;
  const sprintLimit = 2.25;
  const sprintT = omcoEnt.sprintTimer || 0;
  const p = isSprint ? Math.min(1.0, sprintT / sprintLimit) : 0;
  const now = Date.now();
  const cam = makeRoomCam(450, 255, 520);
  const L = 1.35;
  const R = 1.35;
  const h = 2.3;
  const c = 0.55;
  const zn = 0.9;
  const zb = 10;
  const yF = -h;
  const flick = isSprint && Math.sin(sprintT * 26) > 0;

  ctx.save();
  if (isSprint) {
    const shakeAmp = 2.5 + p * 18;
    ctx.translate((Math.random() - 0.5) * shakeAmp, (Math.random() - 0.5) * shakeAmp);
  }

  drawRoomShell(ctx, cam, {
    L, R, h, c, zn, zb,
    ceilNear: '#13161a', ceilFar: '#07090b',
    floorNear: '#12161b', floorFar: '#080a0d',
    wallNear: '#1d222b', wallFar: '#0a0c10',
    back: '#0d1015'
  });
  drawCeilingGrid3D(ctx, cam, -L, R, zn, zb, c, 0.6, 'rgba(0,0,0,0.45)');
  drawTiledFloor3D(ctx, cam, -L, R, zn, zb, yF, 0.45, '#232b34', '#0f1317', null);
  [2.4, 4.9, 7.4].forEach((z) => {
    const d = projDisc(cam, 0, yF, z, 0.95);
    drawLightPool(ctx, d.cx, d.cy, d.rx, d.ry, flick ? '255,60,60' : '210,255,235', 0.15);
  });

  [-L, R].forEach((X) => {
    fillPoly3D(ctx, cam, [[X, yF, zn], [X, yF, zb], [X, yF + 1.15, zb], [X, yF + 1.15, zn]], '#17262b');
    drawSideWallGrid3D(ctx, cam, X, zn, zb, yF, yF + 1.15, 0.15, 0.15, 'rgba(0,0,0,0.32)', 1);
    fillPoly3D(ctx, cam, [[X, yF + 1.12, zn], [X, yF + 1.12, zb], [X, yF + 1.2, zb], [X, yF + 1.2, zn]], '#2e434b');
    fillPoly3D(ctx, cam, [[X, yF, zn], [X, yF, zb], [X, yF + 0.1, zb], [X, yF + 0.1, zn]], '#0b1013');
  });

  // Stražnji zid: izlazna vrata + EXIT
  fillPoly3D(ctx, cam, [[-L, yF, zb], [R, yF, zb], [R, yF + 1.15, zb], [-L, yF + 1.15, zb]], '#17262b');
  const door = frontRect(cam, -0.48, yF, 0.48, yF + 2.05, zb);
  ctx.fillStyle = '#0a0d11';
  ctx.fillRect(door.x, door.y, door.w, door.h);
  ctx.strokeStyle = '#2a333e';
  ctx.lineWidth = 3;
  ctx.strokeRect(door.x, door.y, door.w, door.h);
  ctx.fillStyle = '#5a6470';
  ctx.fillRect(door.x + door.w * 0.12, door.y + door.h * 0.5, door.w * 0.76, Math.max(2, door.h * 0.03));
  ctx.fillStyle = 'rgba(120,200,180,0.12)';
  ctx.fillRect(door.x + door.w * 0.3, door.y + door.h * 0.12, door.w * 0.4, door.h * 0.18);
  const exitGlow = isSprint && Math.sin(sprintT * 22) > 0;
  const ex = frontRect(cam, -0.3, yF + 2.12, 0.3, yF + 2.3, zb);
  ctx.save();
  ctx.fillStyle = exitGlow ? '#ff2222' : '#a01010';
  if (exitGlow) {
    ctx.shadowColor = '#ff2222';
    ctx.shadowBlur = 14;
  }
  ctx.fillRect(ex.x, ex.y, ex.w, ex.h);
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fillTextFit(ctx, 'EXIT ➔', ex.x + ex.w / 2, ex.y + ex.h / 2 + 0.5, ex.w * 0.82, ex.h * 0.72);

  // Lijevi zid: vrata studija (CAM 1C) i špajze (CAM 3) + cijevi
  drawSideDoor3D(ctx, cam, -L, 6.1, 6.9, yF, 2.05, -1, { color: '#1c242c', signTex: getRoomTex('plate_spajza', 200, 60, paintPlate('ŠPAJZA')) });
  drawSideDoor3D(ctx, cam, -L, 2.5, 3.4, yF, 2.1, -1, { color: '#241a2c', signTex: getRoomTex('plate_studio', 200, 60, paintPlate('STUDIO', '#2a1a3a', '#e0b0ff')), underGlow: 'rgba(170,60,255,0.18)' });
  drawWallPipes3D(ctx, cam, -L, c, zn, zb, -1);

  // Desni zid: poster, dječji crteži, protupožarni alarm, ormar struje, kabel
  drawWallDecal(ctx, cam, getRoomTex(`poster_celebrate_${presetTag()}`, 220, 300, paintCelebratePoster(presetTag())), [R, 4.1], [R, 3.45], yF + 1.3, yF + 2.12);
  drawWallDecal(ctx, cam, getRoomTex('kids_drawing_1', 160, 130, paintKidsDrawing(1)), [R, 5.4], [R, 5.02], yF + 1.38, yF + 1.68);
  drawWallDecal(ctx, cam, getRoomTex('kids_drawing_0', 160, 130, paintKidsDrawing(0)), [R, 5.95], [R, 5.58], yF + 1.5, yF + 1.8);
  drawBox3D(ctx, cam, R - 0.06, R, yF + 1.45, yF + 1.62, 6.35, 6.5, { side: '#b01818', front: '#901010', top: '#d02020' });
  drawBox3D(ctx, cam, R - 0.12, R, yF + 1.15, yF + 1.8, 7.05, 7.5, { side: '#2a313b', front: '#222830', top: '#3a4350', edge: '#11151a' });
  const ledP = cam.p(R - 0.125, yF + 1.7, 7.15);
  ctx.save();
  ctx.fillStyle = isSprint ? '#ff2222' : '#33ff55';
  ctx.shadowColor = ctx.fillStyle;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(ledP[0], ledP[1], 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  line3D(ctx, cam, [R - 0.02, c - 0.14, zn], [R - 0.02, c - 0.14, zb], '#07080a', 2.5);
  line3D(ctx, cam, [R - 0.02, c - 0.14, 7.25], [R - 0.02, yF + 1.8, 7.27], '#07080a', 2.5);

  // Stropna fluorescentna svjetla (crvena treperenja tijekom sprinta)
  [7.4, 4.9, 2.4].forEach((z, idx) => {
    const on = isSprint ? true : (idx !== 1 || Math.sin(now * 0.013) > -0.85);
    drawCeilingTube3D(ctx, cam, 0, c, z, 0.55, 0.16, on, flick ? '#ff4444' : '#e6fff0');
  });

  // EFEKTI SPRINTA
  if (isSprint) {
    const sirenX = 120;
    const sirenY = 140;
    const sirenFlash = Math.sin(sprintT * 24);
    const sirenGrad = ctx.createRadialGradient(sirenX, sirenY, 5, sirenX, sirenY, 160);
    sirenGrad.addColorStop(0, 'rgba(255, 30, 30, 0.7)');
    sirenGrad.addColorStop(1, 'rgba(255, 0, 0, 0)');
    ctx.fillStyle = sirenGrad;
    ctx.beginPath();
    ctx.arc(sirenX, sirenY, 160, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 0, 0, ${0.12 + 0.16 * Math.abs(sirenFlash)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    for (let sl = 0; sl < 10; sl++) {
      const angle = (sl / 10) * Math.PI * 2;
      const speedOffset = (sprintT * 850 + sl * 90) % 450;
      const lineLen = 60 + p * 120;
      ctx.beginPath();
      ctx.moveTo(vx + Math.cos(angle) * speedOffset, vy + Math.sin(angle) * (speedOffset * 0.75));
      ctx.lineTo(vx + Math.cos(angle) * (speedOffset + lineLen), vy + Math.sin(angle) * ((speedOffset + lineLen) * 0.75));
      ctx.stroke();
    }
    drawFoxySprinter(ctx, omcoChar, omcoEnt, p, vx, vy, W, H);
    for (let gI = 0; gI < 14; gI++) {
      ctx.fillStyle = `rgba(255, 50, 50, ${0.15 + Math.random() * 0.25})`;
      ctx.fillRect(0, Math.random() * H, W, 2 + Math.random() * 8);
    }
    drawRoomVignette(ctx, 0.5);
    drawCamCaption(ctx, '🚨 UZBUNA: SPRINT KROZ LIJEVI HODNIK! ZATVORI LIJEVA VRATA! 🚨', '#ff2222');
  } else {
    drawRoomVignette(ctx, 0.6);
    drawCamCaption(ctx, '● CAM 2A // LIJEVI HODNIK - MIRNO', '#33ff55');
  }
  ctx.restore();
}

// ============================================================================
// 2B: LIJEVI KUT PRED UREDOM
// ============================================================================
function drawWestCornerCAM2B(ctx) {
  const cam = makeRoomCam(560, 210, 520);
  const L = 1.6;
  const R = 1.6;
  const h = 2.3;
  const c = 0.7;
  const zn = 0.9;
  const zb = 8;
  const yF = -h;
  const now = Date.now();
  const bulbOn = Math.sin(now * 0.015) > -0.2;

  ctx.save();
  drawRoomShell(ctx, cam, {
    L, R, h, c, zn, zb,
    ceilNear: '#111418', ceilFar: '#06080a',
    floorNear: '#15191e', floorFar: '#090b0e',
    wallNear: '#1e242c', wallFar: '#0c0f13',
    back: '#0e1116'
  });
  drawCeilingGrid3D(ctx, cam, -L, R, zn, zb, c, 0.6, 'rgba(0,0,0,0.4)');
  drawTiledFloor3D(ctx, cam, -L, R, zn, zb, yF, 0.5, '#1c2229', '#14181d', '#0a0c0f');

  const op = frontRect(cam, -0.75, yF, 0.75, yF + 2.1, zb);
  const og = ctx.createLinearGradient(0, op.y, 0, op.y + op.h);
  og.addColorStop(0, '#020304');
  og.addColorStop(1, '#0a0e12');
  ctx.fillStyle = og;
  ctx.fillRect(op.x, op.y, op.w, op.h);
  drawLightPool(ctx, op.x + op.w / 2, op.y + op.h * 0.85, op.w * 0.45, op.h * 0.07, '160,220,200', 0.2);
  ctx.strokeStyle = '#2a323c';
  ctx.lineWidth = 3;
  ctx.strokeRect(op.x, op.y, op.w, op.h);

  const hazard = getRoomTex('hazard_band', 1200, 40, paintHazardBand);
  fillPoly3D(ctx, cam, [[-L, yF, zn], [-L, yF, zb], [-L, yF + 1.2, zb], [-L, yF + 1.2, zn]], '#151a20');
  fillPoly3D(ctx, cam, [[R, yF, zn], [R, yF, zb], [R, yF + 1.2, zb], [R, yF + 1.2, zn]], '#151a20');
  drawSideWallGrid3D(ctx, cam, -L, zn, zb, yF, yF + 1.2, 0.6, 0, 'rgba(0,0,0,0.35)', 1.5);
  drawSideWallGrid3D(ctx, cam, R, zn, zb, yF, yF + 1.2, 0.6, 0, 'rgba(0,0,0,0.35)', 1.5);
  drawWallDecal(ctx, cam, hazard, [-L, zn], [-L, zb], yF + 1.2, yF + 1.34);
  drawWallDecal(ctx, cam, hazard, [R, zb], [R, zn], yF + 1.2, yF + 1.34);
  drawWallDecal(ctx, cam, hazard, [-L, zb], [-0.75, zb], yF + 1.2, yF + 1.34);
  drawWallDecal(ctx, cam, hazard, [0.75, zb], [R, zb], yF + 1.2, yF + 1.34);

  drawOfficeDoorway3D(ctx, cam, R, 2.7, 3.75, yF, 2.15, 1);

  // Plakat (normalni PAZI ili Golden Freddy) - u perspektivi zida, isti klikabilni položaj
  const gfActive = state.goldenFreddy && state.goldenFreddy.posterActive;
  const gfCfg = getCharById('golden');
  const gfImgReady = gfCfg && gfCfg.customImg && gfCfg.customImg.complete && gfCfg.customImg.naturalWidth > 0 ? 1 : 0;
  const posterTex = gfActive
    ? getRoomTex(`poster_golden_${state.activePreset}_${gfImgReady}`, 200, 260, paintGoldenPoster)
    : getRoomTex('poster_pazi', 200, 260, paintPaziPoster);
  if (gfActive) {
    const pc = cam.p(-L, -0.18, 2.55);
    drawLightPool(ctx, pc[0], pc[1], 60, 90, '255,200,40', 0.18);
  }
  drawWallDecal(ctx, cam, posterTex, [-L, 2.25], [-L, 2.85], -0.45, 0.1);

  // Ventilacijska rešetka nisko na lijevom zidu
  fillPoly3D(ctx, cam, [[-L, yF + 0.15, 4.4], [-L, yF + 0.15, 5.0], [-L, yF + 0.42, 5.0], [-L, yF + 0.42, 4.4]], '#0b0d10', '#2a313b', 2);
  for (let i = 1; i < 6; i++) {
    const yy = yF + 0.15 + i * 0.045;
    line3D(ctx, cam, [-L, yy, 4.42], [-L, yy, 4.98], '#2a313b', 1.2);
  }

  // Viseća žarulja u kavezu
  const bz = 3.4;
  const bTop = cam.p(-0.1, c, bz);
  const bulb = cam.p(-0.1, 0.12, bz);
  ctx.strokeStyle = '#050505';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bTop[0], bTop[1]);
  ctx.lineTo(bulb[0], bulb[1]);
  ctx.stroke();
  const br = cam.s(0.065, bz);
  if (bulbOn) {
    const d = projDisc(cam, -0.1, yF, bz, 1.5);
    drawLightPool(ctx, d.cx, d.cy, d.rx, d.ry, '255,170,60', 0.2);
    const wl = cam.p(-L, -0.2, bz);
    drawLightPool(ctx, wl[0], wl[1], 70, 140, '255,170,60', 0.12);
  }
  ctx.save();
  ctx.fillStyle = bulbOn ? '#ffb040' : '#3a2a18';
  if (bulbOn) {
    ctx.shadowColor = '#ff9900';
    ctx.shadowBlur = 24;
  }
  ctx.beginPath();
  ctx.arc(bulb[0], bulb[1] + br, br, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 1.2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.ellipse(bulb[0], bulb[1] + br, br * (1.25 - Math.abs(i) * 0.4), br * 1.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawBox3D(ctx, cam, -1.6, -1.2, yF, c, 0.9, 1.25, { side: '#2a313b', front: '#2d333d', edge: '#12151a' });
  drawRoomVignette(ctx, 0.62);
  ctx.restore();
}

// ============================================================================
// 4A: DESNI HODNIK (VRATA KUHINJE NA KRAJU)
// ============================================================================
function drawEastHallwayCAM4A(ctx) {
  const cam = makeRoomCam(450, 245, 520);
  const L = 1.4;
  const R = 1.4;
  const h = 2.3;
  const c = 0.6;
  const zn = 0.9;
  const zb = 10;
  const yF = -h;
  const now = Date.now();

  ctx.save();
  drawRoomShell(ctx, cam, {
    L, R, h, c, zn, zb,
    ceilNear: '#121519', ceilFar: '#07090b',
    floorNear: '#12161a', floorFar: '#080a0c',
    wallNear: '#1e232b', wallFar: '#0b0d11',
    back: '#0e1115'
  });
  drawCeilingGrid3D(ctx, cam, -L, R, zn, zb, c, 0.6, 'rgba(0,0,0,0.42)');
  drawTiledFloor3D(ctx, cam, -L, R, zn, zb, yF, 0.45, '#20262d', '#0e1114', null);
  [2.5, 5.0, 7.5].forEach((z) => {
    const d = projDisc(cam, 0, yF, z, 0.95);
    drawLightPool(ctx, d.cx, d.cy, d.rx, d.ry, '220,240,255', 0.14);
  });
  drawWainscot3D(ctx, cam, -L, zn, zb, yF, 1.1, '#1a2226', '#34424a', 0.75, 'rgba(0,0,0,0.35)');
  drawWainscot3D(ctx, cam, R, zn, zb, yF, 1.1, '#1a2226', '#34424a', 0.75, 'rgba(0,0,0,0.35)');

  // Dvokrilna vrata kuhinje s okruglim prozorima
  fillPoly3D(ctx, cam, [[-L, yF, zb], [R, yF, zb], [R, yF + 1.1, zb], [-L, yF + 1.1, zb]], '#1a2226');
  const glowK = 0.75 + 0.25 * Math.sin(now * 0.006);
  [[-0.64, -0.02], [0.02, 0.64]].forEach(([x0, x1]) => {
    const d = frontRect(cam, x0, yF, x1, yF + 2.0, zb);
    const dg = ctx.createLinearGradient(d.x, 0, d.x + d.w, 0);
    dg.addColorStop(0, '#2b333c');
    dg.addColorStop(0.5, '#3c4652');
    dg.addColorStop(1, '#262d35');
    ctx.fillStyle = dg;
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.strokeStyle = '#151a20';
    ctx.lineWidth = 2;
    ctx.strokeRect(d.x, d.y, d.w, d.h);
    const pr = d.w * 0.22;
    const pcx = d.x + d.w / 2;
    const pcy = d.y + d.h * 0.25;
    ctx.save();
    ctx.fillStyle = `rgba(255, 170, 60, ${glowK})`;
    ctx.shadowColor = '#ff9a30';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(pcx, pcy, pr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#8a929c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pcx, pcy, pr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#5c6670';
    ctx.fillRect(d.x + d.w * 0.08, d.y + d.h * 0.82, d.w * 0.84, d.h * 0.14);
    ctx.fillStyle = '#7a848e';
    ctx.fillRect(d.x + (x0 < 0 ? d.w * 0.78 : d.w * 0.08), d.y + d.h * 0.45, d.w * 0.14, d.h * 0.12);
  });
  const ks = frontRect(cam, -0.5, yF + 2.08, 0.5, yF + 2.3, zb);
  ctx.drawImage(getRoomTex('plate_kuhinja', 220, 60, paintPlate('KUHINJA', '#d9d2bf', '#8a1010')), ks.x, ks.y, ks.w, ks.h);

  // Ventilacijski kanal uz lijevi strop
  drawBox3D(ctx, cam, -L, -L + 0.42, c - 0.48, c - 0.06, zn, zb, { side: '#2c333d', bottom: '#232931', edge: '#171b21' });
  for (let z = 1.8; z < zb; z += 1.2) {
    line3D(ctx, cam, [-L + 0.42, c - 0.48, z], [-L + 0.42, c - 0.06, z], '#171b21', 1.5);
    line3D(ctx, cam, [-L, c - 0.48, z], [-L + 0.42, c - 0.48, z], '#171b21', 1.5);
  }
  const ventGrille = cam.p(-L + 0.42, c - 0.27, 4.2);
  ctx.fillStyle = '#0b0d10';
  ctx.fillRect(ventGrille[0] - 3, ventGrille[1] - cam.s(0.12, 4.2), 6, cam.s(0.24, 4.2));

  // Lijevi zid: oglasna ploča i ormarić s vatrogasnim crijevom
  drawWallDecal(ctx, cam, getRoomTex('corkboard', 320, 220, paintCorkboard), [-L, 3.3], [-L, 4.6], yF + 1.25, yF + 2.1);
  drawBox3D(ctx, cam, -L, -L + 0.14, yF + 1.0, yF + 1.75, 6.1, 6.75, { side: '#8a1414', front: '#6a0f0f', top: '#a01818', edge: '#2a0505' });
  const hoseC = cam.p(-L + 0.141, yF + 1.38, 6.42);
  ctx.strokeStyle = '#d8c070';
  ctx.lineWidth = Math.max(2, cam.s(0.03, 6.42));
  ctx.beginPath();
  ctx.ellipse(hoseC[0], hoseC[1], cam.s(0.08, 6.42), cam.s(0.2, 6.42), 0, 0, Math.PI * 2);
  ctx.stroke();

  // Desni zid: zid slave (play buttoni) i dječji crtež
  drawWallDecal(ctx, cam, getRoomTex('play_gold', 180, 220, paintPlayButton(true)), [R, 3.45], [R, 3.0], yF + 1.35, yF + 1.95);
  drawWallDecal(ctx, cam, getRoomTex('play_silver', 180, 220, paintPlayButton(false)), [R, 4.45], [R, 3.85], yF + 1.3, yF + 2.05);
  drawWallDecal(ctx, cam, getRoomTex('kids_drawing_0', 160, 130, paintKidsDrawing(0)), [R, 5.35], [R, 4.95], yF + 1.15, yF + 1.48);

  [7.5, 5.0, 2.5].forEach((z, idx) => {
    const on = idx !== 1 || Math.sin(now * 0.02) > 0;
    drawCeilingTube3D(ctx, cam, 0, c, z, 0.55, 0.16, on, '#f2fcff');
  });

  drawRoomVignette(ctx, 0.6);
  ctx.restore();
}

// ============================================================================
// 4B: DESNI KUT PRED UREDOM
// ============================================================================
function drawEastCornerCAM4B(ctx) {
  const cam = makeRoomCam(340, 210, 520);
  const L = 1.6;
  const R = 1.6;
  const h = 2.3;
  const c = 0.7;
  const zn = 0.9;
  const zb = 8;
  const yF = -h;
  const now = Date.now();

  ctx.save();
  drawRoomShell(ctx, cam, {
    L, R, h, c, zn, zb,
    ceilNear: '#111418', ceilFar: '#06080a',
    floorNear: '#15191e', floorFar: '#090b0e',
    wallNear: '#1e242c', wallFar: '#0c0f13',
    back: '#0e1116'
  });
  drawCeilingGrid3D(ctx, cam, -L, R, zn, zb, c, 0.6, 'rgba(0,0,0,0.4)');
  drawTiledFloor3D(ctx, cam, -L, R, zn, zb, yF, 0.5, '#1c2229', '#14181d', '#0a0c0f');

  const op = frontRect(cam, -0.75, yF, 0.75, yF + 2.1, zb);
  const og = ctx.createLinearGradient(0, op.y, 0, op.y + op.h);
  og.addColorStop(0, '#020304');
  og.addColorStop(1, '#0a0e12');
  ctx.fillStyle = og;
  ctx.fillRect(op.x, op.y, op.w, op.h);
  drawLightPool(ctx, op.x + op.w / 2, op.y + op.h * 0.85, op.w * 0.45, op.h * 0.07, '255,190,110', 0.18);
  ctx.strokeStyle = '#2a323c';
  ctx.lineWidth = 3;
  ctx.strokeRect(op.x, op.y, op.w, op.h);

  const hazard = getRoomTex('hazard_band', 1200, 40, paintHazardBand);
  fillPoly3D(ctx, cam, [[-L, yF, zn], [-L, yF, zb], [-L, yF + 1.2, zb], [-L, yF + 1.2, zn]], '#151a20');
  fillPoly3D(ctx, cam, [[R, yF, zn], [R, yF, zb], [R, yF + 1.2, zb], [R, yF + 1.2, zn]], '#151a20');
  drawSideWallGrid3D(ctx, cam, -L, zn, zb, yF, yF + 1.2, 0.6, 0, 'rgba(0,0,0,0.35)', 1.5);
  drawSideWallGrid3D(ctx, cam, R, zn, zb, yF, yF + 1.2, 0.6, 0, 'rgba(0,0,0,0.35)', 1.5);
  drawWallDecal(ctx, cam, hazard, [-L, zn], [-L, zb], yF + 1.2, yF + 1.34);
  drawWallDecal(ctx, cam, hazard, [R, zb], [R, zn], yF + 1.2, yF + 1.34);
  drawWallDecal(ctx, cam, hazard, [-L, zb], [-0.75, zb], yF + 1.2, yF + 1.34);
  drawWallDecal(ctx, cam, hazard, [0.75, zb], [R, zb], yF + 1.2, yF + 1.34);

  drawOfficeDoorway3D(ctx, cam, -L, 2.7, 3.75, yF, 2.15, -1);

  // Aparat za gašenje požara (dalje na zidu - crta se prije 380V ormarića radi ispravne dubine)
  drawWallDecal(ctx, cam, getRoomTex('plate_aparat', 260, 60, paintPlate('VATROGASNI APARAT', '#b01818', '#ffffff')), [R, 4.05], [R, 3.35], yF + 1.68, yF + 1.84);
  const ext = drawCylinder3D(ctx, cam, R - 0.12, 3.7, 0.09, yF + 1.0, yF + 1.55, ['#6a0a0a', '#e02020'], '#a01010', '#3a0505');
  const nozzle = cam.p(R - 0.12, yF + 1.62, 3.7);
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(nozzle[0] - ext.top.rx * 0.3, nozzle[1], ext.top.rx * 0.6, ext.top.cy - nozzle[1]);
  const lblTop = cam.p(R - 0.12, yF + 1.38, 3.7)[1];
  const lblBot = cam.p(R - 0.12, yF + 1.18, 3.7)[1];
  const lblW = ext.top.rx * 1.3;
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(ext.top.cx - lblW / 2, lblTop, lblW, lblBot - lblTop);
  ctx.fillStyle = '#111';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fillTextFit(ctx, 'POŽAR', ext.top.cx, (lblTop + lblBot) / 2, lblW * 0.86, (lblBot - lblTop) * 0.55);

  // Visokonaponski ormarić (380V) koji strši iz desnog zida (bliže kameri od aparata)
  drawBox3D(ctx, cam, R - 0.14, R, -1.1, -0.3, 2.5, 3.05, { side: '#333b47', front: '#2a313b', top: '#3b4452', edge: '#151a20' });
  drawWallDecal(ctx, cam, getRoomTex('box_380v', 160, 220, paint380V), [R - 0.141, 3.05], [R - 0.141, 2.5], -1.1, -0.3);
  if (Math.sin(now * 0.006) > 0.2) {
    const led = cam.p(R - 0.145, -0.42, 2.62);
    ctx.save();
    ctx.fillStyle = '#ff2222';
    ctx.shadowColor = '#ff2222';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(led[0], led[1], 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawBox3D(ctx, cam, 1.2, 1.6, yF, c, 0.9, 1.25, { side: '#2a313b', front: '#2d333d', edge: '#12151a' });
  drawRoomVignette(ctx, 0.62);
  ctx.restore();
}

function drawPuppetBehindBoombox(ctx, boomboxCenterX, boomboxTopY) {
  // Radi ISKLJUČIVO na Five Nights At Max471 presetu
  if (state.activePreset !== 'max471') return;
  if (state.cleanView && !state.devShowChars) return;

  const puppetCfg = getCharById('puppet');
  const charge = state.tapeCharge;
  const released = state.entities.puppet.released;

  const peekStart = 55;
  if (!released && charge >= peekStart) return;

  const progress = released
    ? 1.0
    : Math.max(0, Math.min(1, (peekStart - charge) / peekStart));
  const ease = Math.pow(progress, 1.25);

  const fullImg = puppetCfg && puppetCfg.fullBodyImg;
  if (!fullImg || !fullImg.complete || fullImg.naturalWidth <= 0) return;

  const now = Date.now();
  const jitterX = progress > 0.72 && Math.sin(now * 0.035) > 0.88
    ? (Math.random() - 0.5) * 14
    : 0;
  const breatheY = Math.sin(now * 0.004) * (3 * progress);

  const drawH = 340 + ease * 340;
  const drawW = drawH * (fullImg.naturalWidth / fullImg.naturalHeight);

  const peekHeight = 15 + ease * (drawH * 0.48);
  const drawX = boomboxCenterX - drawW / 2 + jitterX;
  const drawY = boomboxTopY - peekHeight + breatheY;
  const brightness = 0.28 + ease * 0.67;

  ctx.save();
  ctx.filter = `brightness(${brightness.toFixed(2)}) contrast(1.14)`;
  ctx.drawImage(fullImg, drawX, drawY, drawW, drawH);
  ctx.restore();
}

// ============================================================================
// 5: BACKSTAGE & KAZETOFON (PUPPET)
// ============================================================================
function drawBackstageCAM5(ctx) {
  const cam = makeRoomCam(450, 250, 520);
  const L = 3.0;
  const R = 3.0;
  const h = 1.65;
  const c = 1.1;
  const zn = 0.9;
  const zb = 6.5;
  const yF = -h;
  const vx = 450;
  const now = Date.now();

  ctx.save();
  drawRoomShell(ctx, cam, {
    L, R, h, c, zn, zb,
    ceilNear: '#0d0f12', ceilFar: '#060709',
    floorNear: '#16181c', floorFar: '#0b0c0e',
    wallNear: '#191c22', wallFar: '#0b0d10',
    back: '#101318'
  });
  [[-1.2, 3.2, 0.3], [0.9, 4.6, 0.4], [1.8, 2.6, 0.25]].forEach(([x, z, r]) => {
    const d = projDisc(cam, x, yF, z, r);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(d.cx, d.cy, d.rx, d.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  drawWallDecal(ctx, cam, getRoomTex('foam_panel', 600, 220, paintFoamPanel), [-2.9, zb], [2.9, zb], yF + 0.45, c - 0.12);
  drawWallDecal(ctx, cam, getRoomTex('backstage_poster', 200, 260, paintBackstagePoster), [-L, 2.6], [-L, 3.4], yF + 0.85, yF + 1.9);

  // Polica s rezervnim dijelovima animatronika
  drawBox3D(ctx, cam, -2.3, 2.3, -0.5, -0.44, 6.15, zb, { front: '#3a2012', top: '#4a2a18', edge: '#1a0e06' });
  [-1.9, 0, 1.9].forEach((bxp) => line3D(ctx, cam, [bxp, -0.5, 6.45], [bxp, -0.78, 6.45], '#1a0e06', 3));
  const headP = cam.p(-1.6, -0.24, 6.3);
  const hr = cam.s(0.2, 6.3);
  const hg = ctx.createRadialGradient(headP[0] - hr * 0.3, headP[1] - hr * 0.3, 2, headP[0], headP[1], hr);
  hg.addColorStop(0, '#9a9a9a');
  hg.addColorStop(1, '#3a3a3a');
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(headP[0], headP[1], hr, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(headP[0] - hr * 0.35, headP[1] - hr * 0.1, hr * 0.22, 0, Math.PI * 2);
  ctx.arc(headP[0] + hr * 0.35, headP[1] - hr * 0.1, hr * 0.22, 0, Math.PI * 2);
  ctx.fill();
  if (Math.sin(now * 0.002) > 0.96) {
    ctx.fillStyle = '#ff2222';
    ctx.beginPath();
    ctx.arc(headP[0] - hr * 0.35, headP[1] - hr * 0.1, hr * 0.07, 0, Math.PI * 2);
    ctx.arc(headP[0] + hr * 0.35, headP[1] - hr * 0.1, hr * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  drawBox3D(ctx, cam, -0.5, 0.4, -0.44, -0.1, 6.2, 6.45, { front: '#6a5232', top: '#7a6040', edge: '#2a1a0a' });
  const boxLbl = frontRect(cam, -0.42, -0.38, 0.32, -0.16, 6.199);
  ctx.fillStyle = '#1a1a1a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fillTextFit(ctx, 'REZERVNI DIJELOVI', boxLbl.x + boxLbl.w / 2, boxLbl.y + boxLbl.h / 2, boxLbl.w * 0.9, boxLbl.h * 0.5);
  const armA = cam.p(1.0, -0.44, 6.3);
  const armB = cam.p(1.7, -0.3, 6.3);
  ctx.strokeStyle = '#7a8088';
  ctx.lineWidth = Math.max(2, cam.s(0.04, 6.3));
  ctx.beginPath();
  ctx.moveTo(armA[0], armA[1]);
  ctx.lineTo((armA[0] + armB[0]) / 2, armB[1] - 6);
  ctx.lineTo(armB[0], armB[1]);
  ctx.stroke();

  // Koncertni zvučnici
  const spk = getRoomTex('speaker_front', 180, 400, paintSpeakerFront);
  drawBox3D(ctx, cam, -2.85, -2.05, yF, yF + 1.75, 3.2, 3.9, { front: '#111', side: '#0b0b0c', top: '#1a1a1c', edge: '#050505' });
  drawWallDecal(ctx, cam, spk, [-2.85, 3.199], [-2.05, 3.199], yF, yF + 1.75);
  drawBox3D(ctx, cam, 2.05, 2.85, yF, yF + 1.75, 3.2, 3.9, { front: '#111', side: '#0b0b0c', top: '#1a1a1c', edge: '#050505' });
  drawWallDecal(ctx, cam, spk, [2.05, 3.199], [2.85, 3.199], yF, yF + 1.75);

  // Viseća žarulja
  const bz = 4.2;
  const bulbT = cam.p(0.6, c, bz);
  const bulbP = cam.p(0.6, 0.35, bz);
  ctx.strokeStyle = '#050505';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bulbT[0], bulbT[1]);
  ctx.lineTo(bulbP[0], bulbP[1]);
  ctx.stroke();
  ctx.save();
  ctx.fillStyle = '#ffcc66';
  ctx.shadowColor = '#ffaa33';
  ctx.shadowBlur = 20;
  ctx.beginPath();
  ctx.arc(bulbP[0], bulbP[1] + 6, cam.s(0.05, bz), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const fl = projDisc(cam, 0.6, yF, bz, 1.4);
  drawLightPool(ctx, fl.cx, fl.cy, fl.rx, fl.ry, '255,200,110', 0.16);

  // Bonnie tip u Backstageu (stoji u otvorenom prostoru desno od kazetofona)
  if ((!state.cleanView || state.devShowChars) && state.entities.baka.loc === '5') {
    const bp = cam.p(1.65, yF, 4.9);
    drawFullBodyAnimatronic(ctx, getCharById('baka'), bp[0], bp[1], cam.s(1.85, 4.9), 'room', 0.85);
  }

  // PUPPET / ELENA izranja IZA stola i kazetofona
  if (state.activePreset === 'max471') {
    // Five Nights At Max471 preset -> realistična Elena cijelo tijelo
    drawPuppetBehindBoombox(ctx, vx, 405);
  } else if ((!state.cleanView || state.devShowChars) && state.tapeCharge < 55 && !state.entities.puppet.released) {
    // Originalni Five Nights at Balkan preset -> ostaje netaknut
    const riseProg = Math.min(1.0, (55 - state.tapeCharge) / 45);
    const pupY = 410 - riseProg * 110;
    const pupR = 52 + riseProg * 35;
    const pupCfg = getCharById('puppet');
    ctx.fillStyle = '#060606';
    ctx.fillRect(vx - pupR * 0.5, pupY + pupR * 0.7, pupR, 260);
    ctx.strokeStyle = '#060606';
    ctx.lineWidth = pupR * 0.16;
    ctx.beginPath();
    ctx.moveTo(vx - pupR * 0.45, pupY + pupR * 1.0);
    ctx.lineTo(vx - pupR * 1.3, pupY + pupR * 1.9);
    ctx.moveTo(vx + pupR * 0.45, pupY + pupR * 1.0);
    ctx.lineTo(vx + pupR * 1.3, pupY + pupR * 1.9);
    ctx.stroke();
    ctx.strokeStyle = '#eeeeee';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(vx - pupR * 0.5, pupY + pupR * 1.2);
    ctx.lineTo(vx + pupR * 0.5, pupY + pupR * 1.2);
    ctx.stroke();
    if (pupCfg && pupCfg.customImg && drawCircularCoverImage(ctx, pupCfg.customImg, vx, pupY, pupR * 0.85, '#14081c')) {
      ctx.save();
      ctx.strokeStyle = state.tapeCharge < 20 ? '#ff2222' : '#9c27b0';
      ctx.lineWidth = 4;
      if (state.tapeCharge < 20) {
        ctx.shadowColor = '#ff1111';
        ctx.shadowBlur = 18;
      }
      ctx.beginPath();
      ctx.arc(vx, pupY, pupR * 0.85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(vx, pupY, pupR * 0.72, pupR, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#050505';
      ctx.beginPath();
      ctx.ellipse(vx - pupR * 0.32, pupY - pupR * 0.15, pupR * 0.18, pupR * 0.28, 0, 0, Math.PI * 2);
      ctx.ellipse(vx + pupR * 0.32, pupY - pupR * 0.15, pupR * 0.18, pupR * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b1b8a';
      ctx.fillRect(vx - pupR * 0.36, pupY, pupR * 0.1, pupR * 0.7);
      ctx.fillRect(vx + pupR * 0.26, pupY, pupR * 0.1, pupR * 0.7);
      ctx.fillStyle = '#cc1122';
      ctx.beginPath();
      ctx.arc(vx - pupR * 0.48, pupY + pupR * 0.28, pupR * 0.16, 0, Math.PI * 2);
      ctx.arc(vx + pupR * 0.48, pupY + pupR * 0.28, pupR * 0.16, 0, Math.PI * 2);
      ctx.fill();
      if (state.tapeCharge < 20) {
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(vx - pupR * 0.32, pupY - pupR * 0.15, 3, 0, Math.PI * 2);
        ctx.arc(vx + pupR * 0.32, pupY - pupR * 0.15, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Radni stol u prvom planu (prava perspektiva) s alatom i kazetama
  drawBox3D(ctx, cam, -2.1, 2.1, -1.0, -0.9, 1.1, 2.2, { front: '#2a2f38', top: '#323946', edge: '#4a5566' });
  [[-1.7, 1.75], [1.4, 1.9], [-0.9, 2.05]].forEach(([tx, tz], i) => {
    drawBox3D(ctx, cam, tx, tx + 0.11, -0.9, -0.88, tz, tz + 0.07, { top: i % 2 ? '#c03030' : '#20242a', front: '#111', edge: '#000' });
  });
  line3D(ctx, cam, [1.0, -0.895, 1.6], [1.35, -0.895, 1.7], '#c9a43a', 4);
  line3D(ctx, cam, [1.35, -0.895, 1.7], [1.5, -0.895, 1.74], '#b0b8c0', 2);

  // Retro kazetofon (zadržan položaj i veličina zbog igre) sa 3D gornjom plohom
  const boxX = 310;
  const boxY = 415;
  const boxW = 280;
  const boxH = 145;
  const fz = 0.86;
  const backTL = [cam.vpX + (boxX - cam.vpX) * fz, cam.vpY + (boxY - cam.vpY) * fz];
  const backTR = [cam.vpX + (boxX + boxW - cam.vpX) * fz, cam.vpY + (boxY - cam.vpY) * fz];
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(boxX + boxW / 2, boxY + boxH + 4, boxW * 0.55, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a626d';
  ctx.beginPath();
  ctx.moveTo(boxX + 10, boxY);
  ctx.lineTo(boxX + boxW - 10, boxY);
  ctx.lineTo(backTR[0] - 8, backTR[1]);
  ctx.lineTo(backTL[0] + 8, backTL[1]);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2a2f36';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(boxX + 60, boxY + 2);
  ctx.quadraticCurveTo(boxX + 60, boxY - 34, boxX + boxW / 2, boxY - 36);
  ctx.quadraticCurveTo(boxX + boxW - 60, boxY - 34, boxX + boxW - 60, boxY + 2);
  ctx.stroke();
  const bg = ctx.createLinearGradient(0, boxY, 0, boxY + boxH);
  bg.addColorStop(0, '#565e69');
  bg.addColorStop(1, '#3a4049');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, 10);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 4;
  ctx.stroke();
  [boxX + 50, boxX + boxW - 50].forEach((sx) => {
    const sg = ctx.createRadialGradient(sx, boxY + 75, 4, sx, boxY + 75, 38);
    sg.addColorStop(0, '#30343a');
    sg.addColorStop(0.6, '#15171b');
    sg.addColorStop(1, '#2a2e34');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, boxY + 75, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6a727c';
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  ctx.fillStyle = '#0a0c0e';
  ctx.fillRect(boxX + 105, boxY + 38, 70, 72);
  ctx.strokeStyle = '#888';
  ctx.lineWidth = 2;
  ctx.strokeRect(boxX + 105, boxY + 38, 70, 72);
  const tapeSpin = state.windingTape ? now * 0.035 : now * 0.005;
  const drawReel = (rx, ry) => {
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(tapeSpin);
    ctx.fillStyle = '#f0f0f0';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#222';
    for (let sp = 0; sp < 3; sp++) {
      ctx.beginPath();
      ctx.arc(Math.cos(sp * 2.1) * 7, Math.sin(sp * 2.1) * 7, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };
  drawReel(boxX + 124, boxY + 74);
  drawReel(boxX + 156, boxY + 74);
  for (let b = 0; b < 5; b++) {
    ctx.fillStyle = b === 1 && state.windingTape ? '#ffaa00' : '#22262c';
    ctx.fillRect(boxX + 108 + b * 13, boxY + 116, 10, 12);
  }
  const tapeWarn = state.tapeCharge < 30;
  ctx.fillStyle = tapeWarn && Math.sin(now * 0.015) > 0 ? '#ff2222' : '#33ff55';
  ctx.beginPath();
  ctx.arc(boxX + 140, boxY + 22, 5, 0, Math.PI * 2);
  ctx.fill();

  drawRoomVignette(ctx, 0.6);
  ctx.restore();
}

// ============================================================================
// 6: KUHINJA & ROŠTILJ (NIGHT-VISION, PRAVI ANIMATRONICI IZA ROŠTILJA)
// ============================================================================
function drawKitchenCAM6(ctx, someoneInKitchen) {
  const cam = makeRoomCam(450, 240, 520);
  const L = 3.0;
  const R = 3.0;
  const h = 2.3;
  const c = 0.6;
  const zn = 0.9;
  const zb = 7.5;
  const yF = -h;
  const now = Date.now();
  const top = yF + 0.92;

  ctx.save();
  drawRoomShell(ctx, cam, {
    L, R, h, c, zn, zb,
    ceilNear: '#2c2c2a', ceilFar: '#161615',
    floorNear: '#3a2e29', floorFar: '#1d1714',
    wallNear: '#4a4a46', wallFar: '#252523',
    back: '#30302d'
  });
  drawSideWallGrid3D(ctx, cam, -L, zn, zb, top, c, 0.15, 0.15, 'rgba(0,0,0,0.28)', 1);
  drawSideWallGrid3D(ctx, cam, R, zn, zb, top, c, 0.15, 0.15, 'rgba(0,0,0,0.28)', 1);
  drawBackWallGrid3D(ctx, cam, zb, -L, R, top, c, 0.15, 'rgba(0,0,0,0.28)', 1);
  drawTiledFloor3D(ctx, cam, -L, R, zn, zb, yF, 0.4, '#4e3d35', '#3a2d27', '#241b17');
  [[-0.6, 3.0, 0.35], [1.1, 2.4, 0.25]].forEach(([x, z, r]) => {
    const d = projDisc(cam, x, yF, z, r);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(d.cx, d.cy, d.rx, d.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  // Stražnji zid: natpis ćevabdžinice, polica s tanjurima, sat, pult s loncima
  const sign = frontRect(cam, -1.6, 0.0, 1.6, 0.48, zb);
  ctx.drawImage(getRoomTex('kitchen_sign', 520, 110, paintKitchenSign), sign.x, sign.y, sign.w, sign.h);
  drawBox3D(ctx, cam, -2.8, -1.8, -0.62, -0.58, 7.2, zb, { front: '#5a5a58', top: '#6a6a68' });
  for (let i = 0; i < 5; i++) {
    const pc = cam.p(-2.7 + i * 0.2, -0.45, 7.35);
    ctx.fillStyle = '#d8d8d4';
    ctx.beginPath();
    ctx.ellipse(pc[0], pc[1], cam.s(0.06, 7.35), cam.s(0.11, 7.35), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const clk = cam.p(2.2, -0.2, zb);
  const cr = cam.s(0.2, zb);
  ctx.fillStyle = '#e6e6e0';
  ctx.beginPath();
  ctx.arc(clk[0], clk[1], cr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(clk[0], clk[1]);
  ctx.lineTo(clk[0], clk[1] - cr * 0.7);
  ctx.moveTo(clk[0], clk[1]);
  ctx.lineTo(clk[0] + cr * 0.5, clk[1] + cr * 0.15);
  ctx.stroke();
  drawBox3D(ctx, cam, -2.95, 2.95, yF, top, 6.9, zb, { front: '#3a3a3a', top: '#6b6b68', edge: '#1c1c1c' });
  for (let x = -2.95; x < 2.9; x += 0.6) {
    line3D(ctx, cam, [x, yF + 0.08, 6.9], [x, top - 0.04, 6.9], '#1c1c1c', 1.5);
    const hp = cam.p(x + 0.5, top - 0.15, 6.9);
    ctx.fillStyle = '#9a9a96';
    ctx.fillRect(hp[0] - 1, hp[1], 2, 6);
  }
  [[-2.2, 0.17], [-1.6, 0.14], [1.9, 0.16]].forEach(([px, pr]) => {
    drawCylinder3D(ctx, cam, px, 7.2, pr, top, top + pr * 1.6, ['#3a3a3a', '#9a9a96'], '#4a4a48', '#1a1a1a');
  });

  // Lijevi pult, gornji elementi, letva s noževima
  drawBox3D(ctx, cam, -L, -2.62, -0.55, 0.35, 1.8, 6.5, { side: '#3c3c3a', edge: '#1a1a1a' });
  for (let z = 2.4; z < 6.5; z += 0.7) line3D(ctx, cam, [-2.62, -0.55, z], [-2.62, 0.35, z], '#1a1a1a', 1.5);
  drawWallDecal(ctx, cam, getRoomTex('knife_strip', 400, 90, paintKnifeStrip), [-L, 2.6], [-L, 4.3], top + 0.25, top + 0.65);
  drawBox3D(ctx, cam, -L, -2.35, yF, top, 1.4, 6.9, { side: '#3b3b3b', top: '#707070', edge: '#1a1a1a' });
  for (let z = 1.8; z < 6.9; z += 0.65) {
    line3D(ctx, cam, [-2.35, yF + 0.08, z], [-2.35, top - 0.05, z], '#1a1a1a', 1.5);
    const hp = cam.p(-2.35, top - 0.14, z + 0.5);
    ctx.fillStyle = '#9a9a96';
    ctx.fillRect(hp[0] - 1, hp[1], 2, 6);
  }
  drawBox3D(ctx, cam, -2.85, -2.45, top, top + 0.05, 3.1, 3.7, { top: '#7a5a3a', side: '#5a3a1a' });

  // Viseći lonci i tave iznad lijevog pulta
  line3D(ctx, cam, [-1.9, 0.25, 2.3], [-1.9, 0.25, 4.6], '#5a5a58', 3);
  [2.6, 3.2, 3.8, 4.3].forEach((z, i) => {
    const hook = cam.p(-1.9, 0.25, z);
    const pot = cam.p(-1.9, -0.05 - (i % 2) * 0.08, z);
    ctx.strokeStyle = '#2a2a2a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(hook[0], hook[1]);
    ctx.lineTo(pot[0], pot[1]);
    ctx.stroke();
    const pr = cam.s(0.14 + (i % 2) * 0.05, z);
    ctx.fillStyle = i % 2 ? '#4a4a48' : '#5a5148';
    ctx.beginPath();
    ctx.ellipse(pot[0], pot[1] + pr, pr * 0.55, pr, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1a1a';
    ctx.stroke();
  });

  // Desno: hladnjak + pult sa sudoperom
  drawBox3D(ctx, cam, 2.2, R, yF, -0.15, 4.5, 5.6, { side: '#5a5a58', front: '#4a4a48', top: '#6a6a68', edge: '#222' });
  line3D(ctx, cam, [2.2, -1.0, 4.5], [2.2, -1.0, 5.6], '#222', 2);
  line3D(ctx, cam, [2.19, -0.5, 4.65], [2.19, -0.85, 4.65], '#a0a09c', 3);
  line3D(ctx, cam, [2.19, -1.2, 4.65], [2.19, -1.7, 4.65], '#a0a09c', 3);
  drawBox3D(ctx, cam, 2.35, R, yF, top, 1.4, 4.3, { side: '#3b3b3b', top: '#707070', edge: '#1a1a1a' });
  fillPoly3D(ctx, cam, [[2.45, top + 0.002, 2.4], [2.9, top + 0.002, 2.4], [2.9, top + 0.002, 3.1], [2.45, top + 0.002, 3.1]], '#2a2a2a', '#8a8a86', 1.5);
  line3D(ctx, cam, [2.92, top, 2.75], [2.92, top + 0.3, 2.75], '#a0a09c', 3);
  line3D(ctx, cam, [2.92, top + 0.3, 2.75], [2.7, top + 0.28, 2.75], '#a0a09c', 3);
  for (let z = 1.8; z < 4.3; z += 0.65) line3D(ctx, cam, [2.35, yF + 0.08, z], [2.35, top - 0.05, z], '#1a1a1a', 1.5);

  // KUHARI: pravi animatronici iza roštilja (otok im skriva noge)
  const allowKitchenChars = !state.cleanView || state.devShowChars;
  const chodaIn = allowKitchenChars && state.entities.choda.loc === '6';
  const mudjaIn = allowKitchenChars && state.entities.mudja.loc === '6';
  const cooks = [];
  if (chodaIn && mudjaIn) {
    cooks.push({ id: 'mudja', X: -0.72, Z: 5.35 }, { id: 'choda', X: 0.72, Z: 5.15 });
  } else if (chodaIn || mudjaIn) {
    cooks.push({ id: chodaIn ? 'choda' : 'mudja', X: 0.1, Z: 5.1 });
  }
  cooks.sort((a, b) => b.Z - a.Z).forEach((ck) => {
    const gp = cam.p(ck.X, yF, ck.Z);
    const sh = projDisc(cam, ck.X, yF, ck.Z, 0.45);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(sh.cx, sh.cy, sh.rx, sh.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    drawFullBodyAnimatronic(ctx, getCharById(ck.id), gp[0], gp[1], cam.s(1.82, ck.Z), 'room', 1.0);
    const armDir = ck.X > 0 ? -1 : 1;
    const hand = cam.p(ck.X + armDir * 0.28, yF + 1.0, ck.Z - 0.3);
    const tip = cam.p(ck.X + armDir * 0.22, yF + 0.9, ck.Z - 0.95);
    ctx.strokeStyle = '#c8c8c4';
    ctx.lineWidth = Math.max(2, cam.s(0.025, ck.Z));
    ctx.beginPath();
    ctx.moveTo(hand[0], hand[1]);
    ctx.lineTo(tip[0], tip[1]);
    ctx.stroke();
  });

  // Otok s ćevabdžijskim roštiljem
  drawBox3D(ctx, cam, -1.3, 1.3, yF, yF + 0.9, 3.6, 4.4, { front: '#4b4b4b', top: '#6e6e6e', edge: '#1d1d1d' });
  const fr = frontRect(cam, -1.3, yF, 1.3, yF + 0.9, 3.6);
  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(fr.x + (fr.w * i) / 4, fr.y + fr.h * 0.12);
    ctx.lineTo(fr.x + (fr.w * i) / 4, fr.y + fr.h * 0.88);
    ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#9a9a96';
    ctx.beginPath();
    ctx.arc(fr.x + (fr.w * (i + 0.5)) / 4, fr.y + fr.h * 0.2, Math.max(2, fr.h * 0.04), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#2a2a2a';
  ctx.fillRect(fr.x, fr.y + fr.h * 0.9, fr.w, fr.h * 0.1);
  const gy = yF + 0.905;
  const ember = 0.75 + 0.25 * Math.sin(now * 0.005);
  pathPoly3D(ctx, cam, [[-1.12, gy, 3.72], [1.12, gy, 3.72], [1.12, gy, 4.28], [-1.12, gy, 4.28]]);
  const coalG = ctx.createLinearGradient(0, cam.p(0, gy, 4.28)[1], 0, cam.p(0, gy, 3.72)[1]);
  coalG.addColorStop(0, `rgba(255, 90, 20, ${0.75 * ember})`);
  coalG.addColorStop(1, `rgba(255, 170, 60, ${0.95 * ember})`);
  ctx.fillStyle = coalG;
  ctx.fill();
  for (let x = -1.05; x <= 1.06; x += 0.1) line3D(ctx, cam, [x, gy + 0.01, 3.74], [x, gy + 0.01, 4.26], '#2a2a2a', 1.5);
  ctx.lineCap = 'round';
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6; i++) {
      const cx = -0.85 + i * 0.34;
      const cz = 3.85 + row * 0.25;
      const a = cam.p(cx - 0.09, gy + 0.03, cz);
      const b = cam.p(cx + 0.09, gy + 0.03, cz);
      ctx.strokeStyle = '#5a2a10';
      ctx.lineWidth = Math.max(2, cam.s(0.04, cz));
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    }
  }
  ctx.lineCap = 'butt';
  for (let s = 0; s < 7; s++) {
    const t = ((now * 0.00045 + s * 0.14) % 1);
    const sp = cam.p(-0.8 + s * 0.27 + Math.sin(t * 6 + s) * 0.08, gy + t * 1.4, 4.0);
    const sr = cam.s(0.08 + t * 0.22, 4.0);
    const sg = ctx.createRadialGradient(sp[0], sp[1], 0, sp[0], sp[1], sr);
    sg.addColorStop(0, `rgba(200,200,200,${0.22 * (1 - t)})`);
    sg.addColorStop(1, 'rgba(200,200,200,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sp[0], sp[1], sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Napa iznad roštilja
  drawBox3D(ctx, cam, -0.35, 0.35, 0.45, c, 3.85, 4.15, { front: '#4e4e4e', edge: '#1d1d1d' });
  drawBox3D(ctx, cam, -1.15, 1.15, 0.05, 0.45, 3.65, 4.35, { front: '#565656', bottom: '#3a3a3a', edge: '#1d1d1d' });
  [-0.6, 0.6].forEach((lx) => {
    const lp = cam.p(lx, 0.05, 4.0);
    ctx.save();
    ctx.fillStyle = '#fff2c0';
    ctx.shadowColor = '#ffd080';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(lp[0], lp[1], cam.s(0.1, 4.0), cam.s(0.03, 4.0), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  applyNightVision(ctx);
  drawRoomVignette(ctx, 0.55);

  if (cooks.length === 2) {
    drawCamCaption(ctx, `🔊 [${getCharById('choda').name.toUpperCase()} I ${getCharById('mudja').name.toUpperCase()} ZAJEDNO CVRČE ĆEVAPE I LUPAJU LONCIMA!]`, '#ff4455');
  } else if (cooks.length === 1) {
    drawCamCaption(ctx, `🔊 [${getCharById(cooks[0].id).name.toUpperCase()} CVRČI ĆEVAPE I LUPA LONCIMA!]`, '#33ff55');
  } else {
    drawCamCaption(ctx, '● INFRACRVENI NIGHT-VISION FEED // KUHINJA PRAZNA', '#55cc77');
  }
  ctx.restore();
}

// ============================================================================
// 7: TOALETI KAFANE (WC KABINE, UMIVAONICI, NAPUKNUTO OGLEDALO)
// ============================================================================
function drawWetFloorSign3D(ctx, cam, X, Z, yF) {
  const hgt = 0.62;
  const bl = cam.p(X - 0.17, yF, Z - 0.05);
  const br = cam.p(X + 0.17, yF, Z - 0.05);
  const tl = cam.p(X - 0.08, yF + hgt, Z + 0.06);
  const tr = cam.p(X + 0.08, yF + hgt, Z + 0.06);
  const bl2 = cam.p(X - 0.17, yF, Z + 0.18);
  const br2 = cam.p(X + 0.17, yF, Z + 0.18);
  const sh = projDisc(cam, X, yF, Z + 0.06, 0.3);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(sh.cx, sh.cy, sh.rx, sh.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9a8200';
  ctx.beginPath();
  ctx.moveTo(tl[0], tl[1]);
  ctx.lineTo(tr[0], tr[1]);
  ctx.lineTo(br2[0], br2[1]);
  ctx.lineTo(bl2[0], bl2[1]);
  ctx.closePath();
  ctx.fill();
  const g = ctx.createLinearGradient(bl[0], 0, br[0], 0);
  g.addColorStop(0, '#d8b400');
  g.addColorStop(0.5, '#f4d21a');
  g.addColorStop(1, '#c9a600');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(bl[0], bl[1]);
  ctx.lineTo(br[0], br[1]);
  ctx.lineTo(tr[0], tr[1]);
  ctx.lineTo(tl[0], tl[1]);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#6a5800';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const widthAt = (t) => (br[0] - bl[0]) * (1 - t) + (tr[0] - tl[0]) * t;
  const yAt = (t) => bl[1] + (tl[1] - bl[1]) * t;
  const cxAt = (t) => (bl[0] + br[0]) / 2 * (1 - t) + (tl[0] + tr[0]) / 2 * t;
  const triT = 0.72;
  const triW = widthAt(triT) * 0.45;
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.moveTo(cxAt(triT), yAt(triT) - triW * 0.5);
  ctx.lineTo(cxAt(triT) + triW * 0.5, yAt(triT) + triW * 0.38);
  ctx.lineTo(cxAt(triT) - triW * 0.5, yAt(triT) + triW * 0.38);
  ctx.closePath();
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#111';
  fillTextFit(ctx, 'PAZI!', cxAt(0.47), yAt(0.47), widthAt(0.47) * 0.78, widthAt(0.47) * 0.24);
  fillTextFit(ctx, 'KLIZAV POD', cxAt(0.27), yAt(0.27), widthAt(0.27) * 0.8, widthAt(0.27) * 0.16);
}

function drawRestroomsCAM7(ctx) {
  const cam = makeRoomCam(450, 228, 520);
  const L = 2.2;
  const R = 2.2;
  const h = 2.3;
  const c = 0.55;
  const zn = 0.9;
  const zb = 7;
  const yF = -h;
  const now = Date.now();
  const neonOn = Math.sin(now * 0.02) > -0.3;

  ctx.save();
  drawRoomShell(ctx, cam, {
    L, R, h, c, zn, zb,
    ceilNear: '#131c18', ceilFar: '#080c0a',
    floorNear: '#13221b', floorFar: '#0a120e',
    wallNear: '#2a4236', wallFar: '#101b16',
    back: '#18291f'
  });
  drawSideWallGrid3D(ctx, cam, -L, zn, zb, yF, c, 0.2, 0.2, 'rgba(0,0,0,0.3)', 1);
  drawSideWallGrid3D(ctx, cam, R, zn, zb, yF, c, 0.2, 0.2, 'rgba(0,0,0,0.3)', 1);
  drawBackWallGrid3D(ctx, cam, zb, -L, R, yF, c, 0.2, 'rgba(0,0,0,0.3)', 1);
  [-L, R].forEach((X) => {
    fillPoly3D(ctx, cam, [[X, yF + 1.2, zn], [X, yF + 1.2, zb], [X, yF + 1.32, zb], [X, yF + 1.32, zn]], '#0f2a1f');
  });
  fillPoly3D(ctx, cam, [[-L, yF + 1.2, zb], [R, yF + 1.2, zb], [R, yF + 1.32, zb], [-L, yF + 1.32, zb]], '#0f2a1f');

  drawTiledFloor3D(ctx, cam, -L, R, zn, zb, yF, 0.35, '#21402f', '#101d17', '#0a120e');
  const drain = projDisc(cam, 0.1, yF, 4.0, 0.12);
  ctx.fillStyle = '#0a0c0b';
  ctx.beginPath();
  ctx.ellipse(drain.cx, drain.cy, drain.rx, drain.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4a5a52';
  ctx.lineWidth = 1;
  ctx.stroke();
  const puddle = projDisc(cam, 0.2, yF, 3.9, 0.9);
  drawLightPool(ctx, puddle.cx, puddle.cy, puddle.rx, puddle.ry, neonOn ? '170,230,255' : '60,90,80', 0.22);
  const tubeRef = cam.p(0, yF, 3.6);
  if (neonOn) {
    ctx.fillStyle = 'rgba(200, 240, 255, 0.2)';
    ctx.fillRect(tubeRef[0] - cam.s(0.1, 3.6), tubeRef[1] - cam.s(0.6, 3.6) * 0.25, cam.s(0.2, 3.6), cam.s(1.2, 3.6) * 0.25);
  }

  // DESNA STRANA: ogledalo, pult s umivaonicima, sušilo, kanta
  drawWallDecal(ctx, cam, getRoomTex('wc_mirror', 600, 220, paintWcMirror), [R, 5.4], [R, 2.3], yF + 1.08, yF + 1.9);
  drawBox3D(ctx, cam, 1.7, R, yF + 0.55, yF + 0.78, 2.2, 5.6, { side: '#8a978f', edge: '#5a6660' });
  drawBox3D(ctx, cam, 1.62, R, yF + 0.78, yF + 0.86, 2.2, 5.6, { side: '#d9e3dc', top: '#c9d4cd', edge: '#7a8a80' });
  [3.0, 4.7].forEach((sz) => {
    const basin = projDisc(cam, 1.92, yF + 0.862, sz, 0.2);
    ctx.fillStyle = '#eef4f0';
    ctx.beginPath();
    ctx.ellipse(basin.cx, basin.cy, basin.rx, basin.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a8a82';
    ctx.beginPath();
    ctx.ellipse(basin.cx, basin.cy + basin.ry * 0.12, basin.rx * 0.78, basin.ry * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    line3D(ctx, cam, [2.13, yF + 0.86, sz], [2.13, yF + 1.06, sz], '#c9d0d4', Math.max(2, cam.s(0.025, sz)));
    line3D(ctx, cam, [2.13, yF + 1.06, sz], [1.98, yF + 1.04, sz], '#c9d0d4', Math.max(2, cam.s(0.022, sz)));
    line3D(ctx, cam, [1.92, yF + 0.55, sz], [1.92, yF + 0.3, sz], '#5a6660', Math.max(2, cam.s(0.03, sz)));
    line3D(ctx, cam, [1.92, yF + 0.3, sz], [R, yF + 0.3, sz], '#5a6660', Math.max(2, cam.s(0.03, sz)));
  });
  drawBox3D(ctx, cam, R - 0.13, R, yF + 1.1, yF + 1.36, 5.9, 6.2, { side: '#c9d0d4', front: '#aab2b8', top: '#e0e6ea', edge: '#5a6268' });
  drawCylinder3D(ctx, cam, 1.85, 6.4, 0.18, yF, yF + 0.55, ['#1e2a24', '#4a5e54'], '#101814', '#0a0f0c');

  // LIJEVA STRANA: tri WC kabine (vrata, pregrade, grafiti)
  const stallX = -1.2;
  const bounds = [6.3, 4.85, 3.4, 1.95];
  const yGap = yF + 0.16;
  const yTopP = yF + 2.0;
  const labels = ['WC 3', 'BEŽI!', 'WUKS BOG'];
  fillPoly3D(ctx, cam, [[-L, yGap, bounds[0]], [stallX, yGap, bounds[0]], [stallX, yTopP, bounds[0]], [-L, yTopP, bounds[0]]], '#35261b', '#1a120c', 1.5);
  for (let i = 0; i < 3; i++) {
    const zFar = bounds[i];
    const zNear = bounds[i + 1];
    const d0 = zNear + 0.06;
    const d1 = zFar - 0.06;
    fillPoly3D(ctx, cam, [[stallX, yGap, zNear], [stallX, yGap, d0], [stallX, yTopP, d0], [stallX, yTopP, zNear]], '#2a1d14');
    fillPoly3D(ctx, cam, [[stallX, yGap, d1], [stallX, yGap, zFar], [stallX, yTopP, zFar], [stallX, yTopP, d1]], '#2a1d14');
    const ajar = i === 1;
    if (ajar) {
      fillPoly3D(ctx, cam, [[stallX, yGap, d0], [stallX, yGap, d1], [stallX, yTopP, d1], [stallX, yTopP, d0]], '#0b1410');
      const tz = (zNear + zFar) / 2;
      drawCylinder3D(ctx, cam, -1.72, tz, 0.19, yF, yF + 0.44, ['#9aa69e', '#eef4f0'], '#d8e0da', '#5a6660');
      drawBox3D(ctx, cam, -2.15, -1.92, yF + 0.44, yF + 0.88, tz - 0.2, tz + 0.2, { side: '#c9d4cd', front: '#b8c4bc', top: '#e0e8e2' });
      const ang = 0.98;
      const dw = d1 - d0;
      const ex = stallX - Math.sin(ang) * dw;
      const ez = d0 + Math.cos(ang) * dw;
      fillPoly3D(ctx, cam, [[stallX, yGap, d0], [ex, yGap, ez], [ex, yTopP - 0.05, ez], [stallX, yTopP - 0.05, d0]], '#4a3322', '#1a120c', 1.5);
      drawWallDecal(ctx, cam, getRoomTex(`graffiti_${i}`, 220, 120, paintStallGraffiti(labels[i], i)), [stallX - 0.01, d0 + 0.02], [ex + 0.01, ez - 0.02], yF + 1.15, yF + 1.55);
    } else {
      const dg = ctx.createLinearGradient(cam.p(stallX, 0, d0)[0], 0, cam.p(stallX, 0, d1)[0], 0);
      dg.addColorStop(0, '#4a3322');
      dg.addColorStop(1, '#2e2016');
      fillPoly3D(ctx, cam, [[stallX, yGap, d0], [stallX, yGap, d1], [stallX, yTopP - 0.05, d1], [stallX, yTopP - 0.05, d0]], dg, '#1a120c', 1.5);
      drawWallDecal(ctx, cam, getRoomTex(`graffiti_${i}`, 220, 120, paintStallGraffiti(labels[i], i)), [stallX + 0.002, d0 + 0.1], [stallX + 0.002, d1 - 0.1], yF + 1.15, yF + 1.55);
      const ind = cam.p(stallX + 0.01, yF + 1.0, d1 - 0.1);
      ctx.fillStyle = '#cc2222';
      ctx.fillRect(ind[0] - 2, ind[1] - cam.s(0.03, d1), 4, cam.s(0.06, d1));
      const knob = cam.p(stallX + 0.02, yF + 0.95, d1 - 0.12);
      ctx.fillStyle = '#b0b8bc';
      ctx.beginPath();
      ctx.arc(knob[0], knob[1], Math.max(1.5, cam.s(0.025, d1)), 0, Math.PI * 2);
      ctx.fill();
    }
    fillPoly3D(ctx, cam, [[-L, yGap, zNear], [stallX, yGap, zNear], [stallX, yTopP, zNear], [-L, yTopP, zNear]], '#35261b', '#1a120c', 1.5);
    const foot = cam.p(stallX, yF, zNear);
    ctx.fillStyle = '#9aa2a6';
    ctx.fillRect(foot[0] - 2, cam.p(stallX, yGap, zNear)[1], 4, foot[1] - cam.p(stallX, yGap, zNear)[1]);
  }
  line3D(ctx, cam, [stallX, yTopP + 0.02, 1.0], [stallX, yTopP + 0.02, bounds[0]], '#9aa2a6', 2.5);

  drawWetFloorSign3D(ctx, cam, 0.2, 3.2, yF);

  drawCeilingTube3D(ctx, cam, 0, c, 3.6, 0.6, 0.12, neonOn, '#d8f0ff');
  if (neonOn) {
    const tp = cam.p(0, c, 3.6);
    const fl = cam.p(0, yF, 3.6);
    drawLightCone(ctx, tp[0], tp[1] + 4, cam.s(0.3, 3.6), fl[1], cam.s(3.0, 3.6), '200,235,255', 0.07);
  } else {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);
  }
  drawRoomVignette(ctx, 0.6);
  ctx.restore();
}



// 4. CAM 3: ŠPAJZA S GAJBAMA PIVA (SUPPLY CLOSET) - PRAVA 3D PERSPEKTIVA
function paintBeerCrateFace(name, bg, accent, textCol = '#ffffff') {
  return (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, 0, w, h * 0.14);
    g.fillRect(0, h * 0.86, w, h * 0.14);
    // Ručka gajbe (izrez u plastici)
    g.fillStyle = '#0d0f12';
    g.beginPath();
    g.roundRect(w * 0.32, h * 0.17, w * 0.36, h * 0.14, 6);
    g.fill();
    // Središnja traka za brend
    g.fillStyle = accent;
    g.fillRect(8, h * 0.4, w - 16, h * 0.4);
    g.strokeStyle = 'rgba(0,0,0,0.45)';
    g.lineWidth = 3;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = textCol;
    fillTextFit(g, name, w / 2, h * 0.6, w * 0.82, h * 0.28);
  };
}

function paintCardboardBox(label) {
  return (g, w, h) => {
    g.fillStyle = '#7d5f3c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, 0, w, h * 0.12);
    g.strokeStyle = '#3f2e1c';
    g.lineWidth = 4;
    g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = 'rgba(215, 195, 145, 0.55)';
    g.fillRect(w * 0.42, 0, w * 0.16, h * 0.3);
    g.fillStyle = '#24180d';
    fillTextFit(g, label, w / 2, h * 0.58, w * 0.82, h * 0.24);
  };
}

function paintClosetClipboard(g, w, h) {
  g.fillStyle = '#5a3a1e';
  g.beginPath();
  g.roundRect(4, 12, w - 8, h - 16, 8);
  g.fill();
  g.fillStyle = '#9aa2a8';
  g.fillRect(w * 0.34, 4, w * 0.32, 18);
  g.save();
  g.translate(12, 26);
  paintAgedPaper(g, w - 24, h - 40, '#ece3cc');
  g.fillStyle = '#8a1414';
  fillTextFit(g, 'INVENTURA', (w - 24) / 2, 20, w - 36, 16);
  const rows = ['OŽUJSKO   24x', 'KARLOV.   18x', 'JELEN     12x', 'AJVAR     9x', 'KRASTAV.  6x'];
  g.fillStyle = '#222';
  rows.forEach((r, i) => {
    fillTextFit(g, r, (w - 24) / 2, 46 + i * 22, w - 38, 12);
  });
  g.restore();
}

function drawSupplyClosetCAM3(ctx) {
  const cam = makeRoomCam(450, 235, 520);
  const L = 1.95;
  const R = 1.95;
  const h = 2.3;
  const c = 0.7;
  const zn = 0.9;
  const zb = 6.2;
  const yF = -h;
  const now = Date.now();

  ctx.save();
  drawRoomShell(ctx, cam, {
    L, R, h, c, zn, zb,
    ceilNear: '#101418', ceilFar: '#06080a',
    floorNear: '#1a2026', floorFar: '#0a0d10',
    wallNear: '#20262e', wallFar: '#0c0f13',
    back: '#12161c'
  });

  // 1. Betonski zidovi s fugama i pod s pločama + centralni odvod
  drawSideWallGrid3D(ctx, cam, -L, zn, zb, yF, c, 0.65, 0.32, 'rgba(0,0,0,0.32)', 1);
  drawSideWallGrid3D(ctx, cam, R, zn, zb, yF, c, 0.65, 0.32, 'rgba(0,0,0,0.32)', 1);
  drawBackWallGrid3D(ctx, cam, zb, -L, R, yF, c, 0.35, 'rgba(0,0,0,0.3)', 1);
  drawTiledFloor3D(ctx, cam, -L, R, zn, zb, yF, 0.65, '#1d2329', '#171c21', '#0c0f12');

  // Vlažna mrlja i metalna rešetka odvoda u sredini poda
  const puddle = projDisc(cam, 0, yF + 0.002, 3.65, 0.62);
  drawLightPool(ctx, puddle.cx, puddle.cy, puddle.rx, puddle.ry, '110,165,195', 0.2);
  const drain = projDisc(cam, 0, yF + 0.004, 3.65, 0.22);
  ctx.fillStyle = '#07090b';
  ctx.beginPath();
  ctx.ellipse(drain.cx, drain.cy, drain.rx, drain.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#404850';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  for (let i = -3; i <= 3; i++) {
    const gx = drain.cx + (i / 4) * drain.rx;
    ctx.beginPath();
    ctx.moveTo(gx, drain.cy - drain.ry * 0.72);
    ctx.lineTo(gx, drain.cy + drain.ry * 0.72);
    ctx.stroke();
  }

  // 2. Stražnji zid: vodovodna cijev s ventilom, kapljica vode, inventura, metla i kanta
  const pipeY = 0.12;
  fillPoly3D(ctx, cam, [[-L, pipeY - 0.05, zb - 0.08], [R, pipeY - 0.05, zb - 0.08], [R, pipeY + 0.05, zb - 0.08], [-L, pipeY + 0.05, zb - 0.08]], '#52341c', '#241509', 1.2);
  line3D(ctx, cam, [-L, pipeY + 0.02, zb - 0.09], [R, pipeY + 0.02, zb - 0.09], 'rgba(255,190,140,0.2)', 1);
  // Crveni ventil na cijevi
  const vPos = cam.p(-0.95, pipeY, zb - 0.12);
  const vr = cam.s(0.11, zb - 0.12);
  ctx.strokeStyle = '#9c1c1c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(vPos[0], vPos[1], vr, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(vPos[0] - vr, vPos[1]); ctx.lineTo(vPos[0] + vr, vPos[1]);
  ctx.moveTo(vPos[0], vPos[1] - vr); ctx.lineTo(vPos[0], vPos[1] + vr);
  ctx.stroke();

  // Tabla s inventurom na stražnjem zidu
  const clipR = frontRect(cam, 0.25, -0.95, 0.9, -0.25, zb - 0.01);
  ctx.drawImage(getRoomTex('closet_clipboard', 160, 180, paintClosetClipboard), clipR.x, clipR.y, clipR.w, clipR.h);

  // Metla u stražnjem lijevom kutu i metalna kanta u desnom
  line3D(ctx, cam, [-0.88, yF + 0.18, 5.85], [-0.45, yF + 1.55, 6.08], '#6e4c2a', 3.5);
  fillPoly3D(ctx, cam, [[-1.08, yF, 5.85], [-0.68, yF, 5.85], [-0.76, yF + 0.2, 5.85], [-1.0, yF + 0.2, 5.85]], '#8c7238', '#3a2d12', 1);
  drawCylinder3D(ctx, cam, 0.8, 5.75, 0.2, yF, yF + 0.42, ['#3a424a', '#7c8792'], '#242a30', '#14181c');
  line3D(ctx, cam, [0.8, yF + 0.32, 5.75], [0.55, yF + 1.48, 6.05], '#7a5632', 3);

  // Kapljica vode koja pada s cijevi u odvod + valić na lokvi
  const dropCycle = ((now * 0.00055) % 1);
  if (dropCycle < 0.85) {
    const t = dropCycle / 0.85;
    const dropY = pipeY - 0.06 + (yF - (pipeY - 0.06)) * (t * t);
    const dp = cam.p(0, dropY, 3.65 + (zb - 3.65) * (1 - t * 0.45));
    ctx.fillStyle = '#8ad8ff';
    ctx.beginPath();
    ctx.ellipse(dp[0], dp[1], 2.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const rt = (dropCycle - 0.85) / 0.15;
    ctx.strokeStyle = `rgba(140, 220, 255, ${(1 - rt) * 0.55})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(drain.cx, drain.cy, drain.rx * (0.4 + rt * 1.4), drain.ry * (0.4 + rt * 1.4), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 3. Lijevi i desni 3D čelični regali s gajbama piva (donje 3 police) i teglama ajvara (gornja polica)
  const crateSpecs = [
    { key: 'ozujsko', name: 'OŽUJSKO', bg: '#d9a800', accent: '#9e1919', top: '#e8bd20', side: '#a67f00', bottle: '#4a2b12' },
    { key: 'karlov', name: 'KARLOVAČKO', bg: '#1e7a2f', accent: '#124a1c', top: '#2b943e', side: '#155821', bottle: '#1f4f22' },
    { key: 'jelen', name: 'JELEN', bg: '#b81d1d', accent: '#f2c200', top: '#d02a2a', side: '#801212', bottle: '#4a2b12', txt: '#1a1006' }
  ];
  const shelfYs = [yF + 0.14, yF + 0.72, yF + 1.30, yF + 1.88];
  const baysZ = [
    { z0: 4.35, z1: 5.2 },
    { z0: 3.05, z1: 3.9 },
    { z0: 1.75, z1: 2.6 }
  ];

  const drawRack3D = (isLeft) => {
    const xOuter = isLeft ? -1.92 : 1.08;
    const xInner = isLeft ? -1.08 : 1.92;
    const xFace = isLeft ? -1.08 : 1.08;

    // Stražnji i prednji stupovi regala
    [5.3, 4.05, 2.8, 1.55].forEach((pz) => {
      drawBox3D(ctx, cam, xOuter, xOuter + 0.06, yF, yF + 2.52, pz - 0.03, pz + 0.03, { front: '#2c343e', side: '#1e242c', edge: '#0d1014' });
      drawBox3D(ctx, cam, xInner - 0.06, xInner, yF, yF + 2.52, pz - 0.03, pz + 0.03, { front: '#363f4b', side: '#232a33', edge: '#0e1116' });
    });

    // Crtaj police od najdaljeg reda prema najbližem
    baysZ.forEach((bay, bi) => {
      shelfYs.forEach((sy, si) => {
        // Ploča police
        drawBox3D(ctx, cam, xOuter, xInner, sy - 0.04, sy, bay.z0 - 0.18, bay.z1 + 0.18, {
          front: '#313944', top: '#444e5c', side: '#262d36', edge: '#11151a'
        });

        if (si < 3) {
          // Gajba piva na polici
          const spec = crateSpecs[(bi + si + (isLeft ? 0 : 1)) % crateSpecs.length];
          const cX0 = isLeft ? xOuter + 0.08 : xInner - 0.78;
          const cX1 = isLeft ? xOuter + 0.78 : xInner - 0.08;
          const cY1 = sy + 0.38;
          drawBox3D(ctx, cam, cX0, cX1, sy, cY1, bay.z0 + 0.04, bay.z1 - 0.04, {
            front: spec.bg, side: spec.side, top: '#17191c', edge: '#0e1012'
          });
          // Dekal brenda na unutarnjoj strani gajbe (okrenutoj prema prolazu - u pravoj 3D perspektivi!)
          const tex = getRoomTex(`crate_${spec.key}`, 220, 120, paintBeerCrateFace(spec.name, spec.bg, spec.accent, spec.txt || '#ffffff'));
          if (isLeft) {
            drawWallDecal(ctx, cam, tex, [cX1 + 0.002, bay.z0 + 0.05], [cX1 + 0.002, bay.z1 - 0.05], sy + 0.01, cY1 - 0.01);
          } else {
            drawWallDecal(ctx, cam, tex, [cX0 - 0.002, bay.z1 - 0.05], [cX0 - 0.002, bay.z0 + 0.05], sy + 0.01, cY1 - 0.01);
          }
          // Grlići boca koji vire iz vrha gajbe
          for (let bz = 0; bz < 3; bz++) {
            const zz = bay.z0 + 0.18 + bz * 0.24;
            for (let bx = 0; bx < 2; bx++) {
              const xx = cX0 + 0.22 + bx * 0.26;
              drawCylinder3D(ctx, cam, xx, zz, 0.032, cY1 - 0.02, cY1 + 0.095, ['#1c1108', spec.bottle], '#c9a43a');
            }
          }
        } else {
          // Gornja polica: staklenke ajvara i kiselih krastavaca + kartonske kutije (nikad ne zaklanjaju gajbe!)
          if (bi === 0) {
            const bX0 = isLeft ? xOuter + 0.1 : xInner - 0.72;
            const bX1 = isLeft ? xOuter + 0.72 : xInner - 0.1;
            drawBox3D(ctx, cam, bX0, bX1, sy, sy + 0.42, bay.z0 + 0.06, bay.z1 - 0.06, {
              front: '#785a38', side: '#5a4227', top: '#8c6b45', edge: '#2a1d10'
            });
            const bTex = getRoomTex(isLeft ? 'box_salvete' : 'box_cackalice', 200, 120, paintCardboardBox(isLeft ? 'SALVETE' : 'ČAČKALICE'));
            if (isLeft) drawWallDecal(ctx, cam, bTex, [bX1 + 0.002, bay.z0 + 0.08], [bX1 + 0.002, bay.z1 - 0.08], sy + 0.02, sy + 0.4);
            else drawWallDecal(ctx, cam, bTex, [bX0 - 0.002, bay.z1 - 0.08], [bX0 - 0.002, bay.z0 + 0.08], sy + 0.02, sy + 0.4);
          } else {
            // Red staklenki ajvara (crvene) i krastavaca (zelene) s metalnim poklopcima
            for (let j = 0; j < 3; j++) {
              const jz = bay.z1 - 0.16 - j * 0.26;
              const jx = isLeft ? xFace - 0.22 : xFace + 0.22;
              const isAjvar = (j + bi) % 2 === 0;
              const jCol = isAjvar ? ['#7a1700', '#cc2d08'] : ['#1b3f18', '#3d7a36'];
              const jar = drawCylinder3D(ctx, cam, jx, jz, 0.075, sy, sy + 0.24, jCol, '#e2e6ea', '#222');
              // Bijela naljepnica na tegli
              const ly0 = cam.p(jx, sy + 0.16, jz)[1];
              const ly1 = cam.p(jx, sy + 0.07, jz)[1];
              ctx.fillStyle = '#f2ede0';
              ctx.fillRect(jar.top.cx - jar.top.rx * 0.72, ly0, jar.top.rx * 1.44, ly1 - ly0);
              // Metalni poklopac
              drawCylinder3D(ctx, cam, jx, jz, 0.065, sy + 0.24, sy + 0.275, ['#9aa2aa', '#e8edf2'], '#dce2e8', '#4a525a');
            }
          }
        }
      });
    });

    // Prednji okomiti rub regala uz prolaz (simetrično lijevo i desno)
    const fpX0 = isLeft ? xInner - 0.06 : xOuter;
    const fpX1 = isLeft ? xInner : xOuter + 0.06;
    drawBox3D(ctx, cam, fpX0, fpX1, yF, yF + 2.52, 1.52, 1.58, { front: '#3c4654', side: '#262d36', edge: '#0d1014' });
  };

  drawRack3D(true);
  drawRack3D(false);

  // 4. Viseća žarulja u žičanom kavezu koja se lagano njiše i baca konično svjetlo po podu
  const swing = Math.sin(now * 0.002) * 0.18;
  const bz = 3.55;
  const bTop = cam.p(0, c, bz);
  const bPos = cam.p(swing, -0.05, bz);
  ctx.strokeStyle = '#07080a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(bTop[0], bTop[1]);
  ctx.lineTo(bPos[0], bPos[1]);
  ctx.stroke();

  const floorSpot = projDisc(cam, swing * 1.5, yF, bz, 1.35);
  drawLightCone(ctx, bPos[0], bPos[1] + 6, 16, floorSpot.cy, floorSpot.rx * 1.65, '255,210,110', 0.13);
  drawLightPool(ctx, floorSpot.cx, floorSpot.cy, floorSpot.rx, floorSpot.ry, '255,210,110', 0.3);

  const br = cam.s(0.065, bz);
  ctx.save();
  ctx.fillStyle = '#ffd258';
  ctx.shadowColor = '#ffaa22';
  ctx.shadowBlur = 28;
  ctx.beginPath();
  ctx.arc(bPos[0], bPos[1] + br, br, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#2d3138';
  ctx.lineWidth = 1.2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.ellipse(bPos[0], bPos[1] + br, br * (1.35 - Math.abs(i) * 0.42), br * 1.45, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawRoomVignette(ctx, 0.65);
  ctx.restore();
}






// ============================================================================
// ANIMACIJA BJEŽANJA / SPRINTA FOXY TIPA (OMČO - CAM 1C & CAM 2A)
// ============================================================================

function triggerFoxySprintTest() {
  if (state.screen !== 'PLAYING') return;
  const omcoEnt = state.entities.omco;
  omcoEnt.stage = 3;
  omcoEnt.sprinting = true;
  omcoEnt.sprintTimer = 0;
  omcoEnt.stepTimer = 0;
  audio.playFoxySprintCry();
  audio.playFootsteps(true);
}

function spawnDoorSparks(x, y, count = 28) {
  if (!state.doorSparks) state.doorSparks = [];
  for (let i = 0; i < count; i++) {
    const angle = (0.15 + Math.random() * 0.7) * Math.PI;
    const speed = 140 + Math.random() * 320;
    state.doorSparks.push({
      x: x + (Math.random() - 0.5) * 45,
      y: y + Math.random() * 60,
      vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 80,
      vy: -Math.sin(angle) * speed * 0.45,
      life: 0.3 + Math.random() * 0.45,
      maxLife: 0.75,
      size: 2.5 + Math.random() * 3.5,
      color: Math.random() > 0.35 ? '#ffee44' : '#ffffff'
    });
  }
}

// Profilna silueta trčećeg Foxyja koji projuri pored lijevog prozora ureda prema vratima (s desna na lijevo!)
function drawFoxySilhouette(ctx, x, y, radius, runPhase = 0, omcoChar = null, isGhost = false) {
  const s = radius / 48;
  const stride = Math.sin(runPhase);
  const rimCol = isGhost ? 'rgba(255, 45, 25, 0.35)' : '#ff4b2b';
  const bodyCol = isGhost ? '#2b0608' : '#0b080d';
  const metalCol = isGhost ? '#4a1212' : '#586272';

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // Blagi naprijed nagnuti predatorski stav (trči ulijevo -> negativna rotacija!)
  ctx.rotate(-0.28 + Math.sin(runPhase * 2) * 0.04);

  // 1. NOGE U PUNOM TRKU (stražnja pa prednja, metalne potkoljenice)
  const drawProfileLeg = (ang, isBack) => {
    const hipX = isBack ? 6 : -2;
    const hipY = 26;
    const kneeX = hipX - Math.sin(ang) * 26;
    const kneeY = hipY + Math.cos(ang) * 26;
    const shinAng = ang - 0.75 - Math.max(0, -ang) * 0.5;
    const footX = kneeX - Math.sin(shinAng) * 26;
    const footY = kneeY + Math.cos(shinAng) * 26;

    ctx.lineCap = 'round';
    ctx.strokeStyle = isBack ? '#060408' : bodyCol;
    ctx.lineWidth = 11;
    ctx.beginPath(); ctx.moveTo(hipX, hipY); ctx.lineTo(kneeX, kneeY); ctx.stroke();

    ctx.strokeStyle = isBack ? '#2c3038' : metalCol;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.stroke();

    ctx.fillStyle = isBack ? '#1c2026' : '#8b96a8';
    ctx.beginPath(); ctx.arc(kneeX, kneeY, 4.5, 0, Math.PI * 2); ctx.fill();
  };
  drawProfileLeg(-stride * 0.95, true);
  drawProfileLeg(stride * 0.95, false);

  // 2. STRAŽNJA RUKA (pumping unatrag)
  const bArmA = 0.55 - stride * 0.7;
  const bElX = 12 + Math.sin(bArmA) * 20;
  const bElY = 0 + Math.cos(bArmA) * 20;
  ctx.strokeStyle = '#07050a';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(8, -8); ctx.lineTo(bElX, bElY); ctx.lineTo(bElX + 12, bElY + 12); ctx.stroke();

  // 3. TORZO S PODERANIM PRSIMA I CRVENIM POZADINSKIM RUBOM (RIM-LIGHT)
  ctx.fillStyle = bodyCol;
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(2, 6, 20, 26, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sjaj metalnih rebara kroz poderana prsa
  if (!isGhost) {
    ctx.strokeStyle = 'rgba(255, 110, 75, 0.5)';
    ctx.lineWidth = 2;
    for (let ry = -4; ry <= 10; ry += 5.5) {
      ctx.beginPath();
      ctx.moveTo(-12, ry);
      ctx.lineTo(4, ry + 1.5);
      ctx.stroke();
    }
  }

  // 4. PREDNJA RUKA ISPRUŽENA NAPRIJED S GUSARSKOM KUKOM!
  const fArmA = -0.75 + stride * 0.45;
  const fElX = -10 + Math.sin(fArmA) * 20;
  const fElY = -4 + Math.cos(fArmA) * 20;
  const fHandX = fElX - 20;
  const fHandY = fElY - 4 + stride * 5;

  ctx.strokeStyle = bodyCol;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, -8); ctx.lineTo(fElX, fElY); ctx.stroke();
  ctx.strokeStyle = metalCol;
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(fElX, fElY); ctx.lineTo(fHandX, fHandY); ctx.stroke();

  // Sjajna čelična kuka okrenuta prema vratima + trag brzine kuke!
  ctx.save();
  if (!isGhost) {
    ctx.strokeStyle = 'rgba(255, 220, 180, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fHandX + 12, fHandY - 5, 16, Math.PI * 0.7, Math.PI * 1.45);
    ctx.stroke();
    ctx.shadowColor = '#ffaa66';
    ctx.shadowBlur = 10;
  }
  ctx.strokeStyle = isGhost ? '#7a2222' : '#eef4fc';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(fHandX - 6, fHandY - 5, 11, Math.PI * 0.25, Math.PI * 1.65, true);
  ctx.stroke();
  ctx.restore();

  // 5. PREDATORSKA GLAVA U PROFILU (DVA ŠILJASTA UHA, NJUŠKA, ČELJUST SA ZUBIMA, UŽARENO OKO)
  ctx.save();
  ctx.translate(-8, -32);
  ctx.rotate(Math.sin(runPhase * 2) * 0.08);

  // Dva šiljasta lisičja uha zabačena unatrag od brzine
  ctx.fillStyle = bodyCol;
  ctx.strokeStyle = rimCol;
  ctx.lineWidth = 1.8;
  // Stražnje uho
  ctx.beginPath();
  ctx.moveTo(4, -12); ctx.lineTo(26, -34); ctx.lineTo(14, -4);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Prednje uho
  ctx.beginPath();
  ctx.moveTo(-4, -14); ctx.lineTo(14, -40); ctx.lineTo(8, -8);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // Glava (custom slika u crvenoj sjeni ILI oštra lisičja glava u profilu)
  if (omcoChar && omcoChar.customImg && !isGhost && drawCircularCoverImage(ctx, omcoChar.customImg, 0, 0, 21, '#240508', 'rgba(180, 15, 15, 0.48)')) {
    ctx.strokeStyle = '#ff3822';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 21, 0, Math.PI * 2); ctx.stroke();
  } else {
    // Lubanja + izdužena lisičja njuška ulijevo
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.arc(2, 0, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Gornja čeljust / njuška
    ctx.beginPath();
    ctx.moveTo(-6, -9);
    ctx.lineTo(-34, -2);
    ctx.lineTo(-30, 5);
    ctx.lineTo(-6, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Široko otvorena donja čeljust (snapping jaw)
    const jawAng = 0.25 + 0.28 * Math.abs(Math.sin(runPhase * 1.5));
    ctx.save();
    ctx.translate(-4, 7);
    ctx.rotate(-jawAng);
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-26, 4);
    ctx.lineTo(-24, 11);
    ctx.lineTo(4, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Oštri bijeli zubi donje čeljusti
    if (!isGhost) {
      ctx.fillStyle = '#f2ede0';
      for (let t = -22; t <= -6; t += 5.5) {
        ctx.beginPath();
        ctx.moveTo(t, 4); ctx.lineTo(t + 3, 4); ctx.lineTo(t + 1.5, -2);
        ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();

    // Oštri gornji zubi
    if (!isGhost) {
      ctx.fillStyle = '#f2ede0';
      for (let t = -28; t <= -10; t += 5.5) {
        ctx.beginPath();
        ctx.moveTo(t, 4); ctx.lineTo(t + 3, 4); ctx.lineTo(t + 1.5, 10);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  // Užareno crveno oko s dugim tragom svjetla unatrag
  if (!isGhost) {
    const trG = ctx.createLinearGradient(-8, -4, 34, -4);
    trG.addColorStop(0, 'rgba(255, 50, 20, 0.85)');
    trG.addColorStop(1, 'rgba(255, 30, 0, 0)');
    ctx.strokeStyle = trG;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(34, -2);
    ctx.stroke();
  }
  ctx.save();
  ctx.fillStyle = '#ff2200';
  if (!isGhost) {
    ctx.shadowColor = '#ff2200';
    ctx.shadowBlur = 14;
  }
  ctx.beginPath();
  ctx.arc(-8, -4, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3d6';
  ctx.beginPath();
  ctx.arc(-8.5, -4.5, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore(); // glava
  ctx.restore(); // cijela silueta
}

// 3D PERSPEKTIVNI FOXY SPRINT KROZ LIJEVI HODNIK (CAM 2A)
function drawFoxySprinter(ctx, omcoChar, omcoEnt, p, vx, vy, W, H) {
  // Max471 preset: ChromaKeyVideo Dex Rock CAM 2A sprint (dubina zaključana na napredak videa)
  if (state.activePreset === 'max471') {
    const vid = dexCam2AChromaVideo.sync(true, Boolean(state.cleanView));
    if (vid && vid.readyState >= 2 && vid.videoWidth > 0 && vid.videoHeight > 0) {
      const vidDur = vid.duration && isFinite(vid.duration) && vid.duration > 0 ? vid.duration : 4.0;
      const vidProg = Math.max(0, Math.min(1, (vid.currentTime || 0) / vidDur));

      const zoomP = Math.min(1, vidProg / 0.72);
      const depthEase = Math.pow(zoomP, 0.9);
      const isCloseUp = vidProg >= 0.55;
      const drawScale = isCloseUp ? 1.04 : (0.62 + (1.04 - 0.62) * depthEase);
      const bright = 0.58 + 0.36 * depthEase;

      const vRatio = vid.videoWidth / vid.videoHeight;
      const baseH = H * drawScale;
      const baseW = baseH * vRatio;
      const centerX = isCloseUp ? W / 2 : vx + (W / 2 - vx) * depthEase;
      const centerY = isCloseUp ? H / 2 : (vy + 90) + (H / 2 - (vy + 90)) * depthEase;

      dexCam2AChromaVideo.drawTinted(
        ctx,
        centerX - baseW / 2,
        centerY - baseH / 2,
        baseW,
        baseH,
        bright,
        1.14,
        `rgba(255, 28, 24, ${DEX_CAM2A_VIDEO_CONFIG.tintAlpha.toFixed(3)})`
      );
      return;
    }
  }

  const cam = makeRoomCam(450, 255, 520);
  const yF = -2.3;
  const runCycle = omcoEnt.sprintTimer * 34;

  const projectAt = (prog, cyc) => {
    const clamped = Math.max(0, Math.min(1, prog));
    // Prava 3D dubina niz hodnik: od Z = 8.9 (kraj hodnika) do Z = 1.48 (pred samom kamerom!)
    const Z = 8.9 - 7.42 * Math.pow(clamped, 0.86);
    const swayWorld = Math.sin(cyc) * 0.22;
    const bounceWorld = Math.abs(Math.sin(cyc)) * 0.09;
    const groundPt = cam.p(swayWorld, yF, Z);
    // Stopala modela u renderFoxyFrame su na ~86px -> 86/140 = 0.62m ispod centra tijela
    const bodyPt = cam.p(swayWorld, yF + 0.62 + bounceWorld, Z);
    const scale = cam.s(1.0, Z) / 140;
    return { Z, swayWorld, bounceWorld, groundPt, bodyPt, scale };
  };

  // 1. 3D Motion-blur afterimage duhovi koji kasne u dubini Z!
  for (let trail = 3; trail >= 1; trail--) {
    const tp = Math.max(0, p - trail * 0.042);
    const tc = runCycle - trail * 0.55;
    const tr = projectAt(tp, tc);
    ctx.save();
    ctx.globalAlpha = 0.26 / trail;
    renderFoxyFrame(ctx, omcoChar, tr.bodyPt[0], tr.bodyPt[1], tr.scale, tc, true);
    ctx.restore();
  }

  const cur = projectAt(p, runCycle);

  // 2. Realistična 3D projektirana sjena trkača na kariranom podu hodnika
  const sh = projDisc(cam, cur.swayWorld, yF + 0.005, cur.Z, 0.58);
  const shGrad = ctx.createRadialGradient(sh.cx, sh.cy, sh.rx * 0.1, sh.cx, sh.cy, sh.rx);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
  shGrad.addColorStop(0.65, 'rgba(0, 0, 0, 0.4)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(sh.cx, sh.cy, sh.rx, sh.ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Oblačić prašine i metalne iskre pri udaru čeličnog stopala o pločice
  if (cur.bounceWorld < 0.045) {
    const footSide = Math.sin(runCycle) > 0 ? -0.22 : 0.22;
    const fp = cam.p(cur.swayWorld + footSide, yF + 0.04, cur.Z);
    const dr = Math.max(4, cam.s(0.16, cur.Z));
    ctx.save();
    ctx.fillStyle = 'rgba(200, 175, 150, 0.34)';
    ctx.beginPath();
    ctx.arc(fp[0], fp[1], dr, 0, Math.PI * 2);
    ctx.arc(fp[0] + dr * 0.8, fp[1] - dr * 0.25, dr * 0.65, 0, Math.PI * 2);
    ctx.fill();
    // Metalne iskre
    ctx.strokeStyle = '#ffcc55';
    ctx.lineWidth = Math.max(1.2, cur.scale * 1.4);
    for (let sp = 0; sp < 4; sp++) {
      const ang = -Math.PI * (0.15 + sp * 0.23);
      const len = dr * (0.9 + (sp % 2) * 0.5);
      ctx.beginPath();
      ctx.moveTo(fp[0], fp[1]);
      ctx.lineTo(fp[0] + Math.cos(ang) * len, fp[1] + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4. Glavni 3D sjenčani model Foxy trkača
  renderFoxyFrame(ctx, omcoChar, cur.bodyPt[0], cur.bodyPt[1], cur.scale, runCycle, false);
}

function renderFoxyFrame(ctx, omcoChar, cx, cy, scale, cycle, isTrail) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const stride = Math.sin(cycle);
  const lean = 0.14 * stride + 0.08;
  ctx.rotate(lean);

  // Ako postoji realistična slika cijelog tijela (Max471 preset — Dex Rock)
  if (omcoChar && omcoChar.fullBodyImg && omcoChar.fullBodyImg.complete && omcoChar.fullBodyImg.naturalWidth > 0) {
    const img = omcoChar.fullBodyImg;
    const drawH = 190;
    const drawW = drawH * (img.naturalWidth / img.naturalHeight);
    const bobY = Math.abs(Math.cos(cycle)) * 10;
    ctx.save();
    if (isTrail) {
      ctx.globalAlpha = 0.28;
      ctx.filter = 'brightness(0.45) contrast(1.2)';
    }
    ctx.drawImage(img, -drawW / 2, -drawH * 0.54 - bobY, drawW, drawH);
    ctx.restore();
    ctx.restore();
    return;
  }

  const baseCol = isTrail ? '#4d080c' : (omcoChar.color || '#cc2e2e');
  const hiCol = isTrail ? '#6a0e12' : shadeHex(baseCol, 45);
  const loCol = isTrail ? '#2d0406' : shadeHex(baseCol, -52);
  const metalHi = isTrail ? '#382022' : '#b2bccb';
  const metalMid = isTrail ? '#251517' : '#636d7c';
  const darkMetal = isTrail ? '#1a0a0c' : '#1b1f26';

  const drawSeg = (ax, ay, bx, by, w, c1, c2) => {
    const ang = Math.atan2(by - ay, bx - ax);
    const len = Math.hypot(bx - ax, by - ay);
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    const g = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(0, -w / 2, len, w, w * 0.42);
    ctx.fill();
    if (!isTrail) {
      ctx.strokeStyle = '#0c080a';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  };

  // 1. 3D ZGLOBNE NOGE (gusarske hlače + ogoljene metalne endoskelet potkoljenice!)
  const drawSprintLeg = (hipX, phaseSign) => {
    const s = stride * phaseSign;
    const thighAng = s * 0.72;
    const lift = Math.max(0, s) * 18;
    const kneeX = hipX + Math.sin(thighAng) * 14;
    const kneeY = 24 + Math.cos(thighAng) * 28 - lift * 0.6;
    const footX = kneeX + Math.sin(thighAng * 0.45) * 12;
    const footY = kneeY + 34 - lift * 0.35;

    // Natkoljenica u smeđim poderanim gusarskim hlačama
    drawSeg(hipX, 20, kneeX, kneeY, 15, isTrail ? '#3a1414' : '#704428', isTrail ? '#200808' : '#2e180c');
    // Ogoljena metalna potkoljenica
    drawSeg(kneeX, kneeY, footX, footY, 7.5, metalHi, darkMetal);
    // Metalni koljenski zglob
    ctx.fillStyle = metalHi;
    ctx.beginPath(); ctx.arc(kneeX, kneeY, 6, 0, Math.PI * 2); ctx.fill();
    if (!isTrail) { ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.stroke(); }
    // Teško 3-prstno metalno stopalo
    ctx.fillStyle = darkMetal;
    ctx.beginPath(); ctx.ellipse(footX, footY + 3, 12, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    if (!isTrail) {
      ctx.fillStyle = metalMid;
      for (let t = -1; t <= 1; t++) {
        ctx.beginPath(); ctx.arc(footX + t * 7, footY + 5, 3, 0, Math.PI * 2); ctx.fill();
      }
    }
  };

  if (stride > 0) {
    drawSprintLeg(15, -1);
    drawSprintLeg(-15, 1);
  } else {
    drawSprintLeg(-15, 1);
    drawSprintLeg(15, -1);
  }

  // 2. ZDJELICA, KRALJEŽNICA I 3D SJENČANI TORZO S PODERANIM PRSIMA
  ctx.fillStyle = darkMetal;
  ctx.beginPath(); ctx.roundRect(-19, 12, 38, 13, 4); ctx.fill();
  ctx.fillStyle = metalMid;
  ctx.fillRect(-5, 0, 10, 16);

  const tG = ctx.createRadialGradient(-8, -18, 4, 0, -10, 34);
  tG.addColorStop(0, hiCol);
  tG.addColorStop(0.55, baseCol);
  tG.addColorStop(1, loCol);
  ctx.fillStyle = tG;
  ctx.beginPath();
  ctx.ellipse(0, -12, 28, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!isTrail) {
    ctx.strokeStyle = '#140608';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Crveni rim-light od bljeskajućih sirena hodnika
    ctx.strokeStyle = 'rgba(255, 80, 50, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -12, 27, Math.PI * 0.85, Math.PI * 1.45);
    ctx.stroke();
  }

  // Poderani otvor na prsima + metalna rebra endoskeleta
  ctx.fillStyle = '#0d0f14';
  ctx.beginPath();
  ctx.moveTo(-15, -22); ctx.lineTo(0, -26); ctx.lineTo(15, -20);
  ctx.lineTo(17, -4); ctx.lineTo(2, 1); ctx.lineTo(-16, -5);
  ctx.closePath();
  ctx.fill();
  for (let rib = -19; rib <= -7; rib += 5.5) {
    ctx.fillStyle = metalHi;
    ctx.fillRect(-13, rib, 26, 2.8);
  }
  ctx.fillStyle = metalMid;
  ctx.fillRect(-2.5, -23, 5, 22);

  // 3. DINAMIČNE RUKE U TRKU (LIJEVA KANDŽA + DESNA SJAJNA GUSARSKA KUKA!)
  const lElX = -32 - stride * 7;
  const lElY = -8 + stride * 12;
  const lHandX = lElX - 10 + stride * 10;
  const lHandY = lElY + 14 - stride * 14;
  drawSeg(-24, -22, lElX, lElY, 11, hiCol, loCol);
  drawSeg(lElX, lElY, lHandX, lHandY, 8, metalHi, darkMetal);
  ctx.fillStyle = darkMetal;
  ctx.beginPath(); ctx.arc(lHandX, lHandY, 6, 0, Math.PI * 2); ctx.fill();

  const rElX = 32 + stride * 7;
  const rElY = -8 - stride * 12;
  const rHandX = rElX + 10 - stride * 10;
  const rHandY = rElY + 12 + stride * 14;
  drawSeg(24, -22, rElX, rElY, 11, hiCol, loCol);
  drawSeg(rElX, rElY, rHandX, rHandY, 8, metalHi, darkMetal);
  ctx.fillStyle = metalHi;
  ctx.beginPath(); ctx.arc(rHandX, rHandY, 5.5, 0, Math.PI * 2); ctx.fill();

  // Velika sjajna gusarska kuka sa zamahom (motion-blur trag!)
  ctx.save();
  if (!isTrail) {
    ctx.strokeStyle = 'rgba(255, 235, 200, 0.42)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(rHandX + 5, rHandY - 7, 17, 0.2, Math.PI * 1.45);
    ctx.stroke();
    ctx.shadowColor = '#ffd0a0';
    ctx.shadowBlur = 10;
  }
  ctx.strokeStyle = isTrail ? '#6a1818' : '#eef5ff';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(rHandX + 5, rHandY - 6, 11.5, 0.35, Math.PI * 1.58, false);
  ctx.stroke();
  ctx.restore();

  // 4. GLAVA, ZABAČENE UŠI, ŠKLJOCAJUĆA ČELJUST I UŽARENE OČI
  const headY = -44 + Math.sin(cycle * 2) * 2.5;
  const headTilt = stride * 0.14;

  ctx.save();
  ctx.translate(0, headY);
  ctx.rotate(headTilt);

  // Dva velika lisičja uha s tamnom unutrašnjošću
  [-1, 1].forEach((side) => {
    ctx.fillStyle = baseCol;
    ctx.beginPath();
    ctx.moveTo(side * 16, -14);
    ctx.lineTo(side * 35, -36);
    ctx.lineTo(side * 9, -24);
    ctx.closePath();
    ctx.fill();
    if (!isTrail) {
      ctx.strokeStyle = '#140608';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#38090e';
      ctx.beginPath();
      ctx.moveTo(side * 17, -17);
      ctx.lineTo(side * 29, -31);
      ctx.lineTo(side * 12, -23);
      ctx.closePath();
      ctx.fill();
    }
  });

  // Otkačena škljocajuća čeljust s oštrim zubima
  const jawDrop = 9 + 14 * Math.abs(Math.sin(cycle * 1.5));
  ctx.fillStyle = '#140305';
  ctx.strokeStyle = baseCol;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 10 + jawDrop / 2, 17, 6 + jawDrop / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (!isTrail) {
    ctx.fillStyle = '#f2ede0';
    for (let tooth = -12; tooth <= 12; tooth += 4.8) {
      ctx.beginPath();
      ctx.moveTo(tooth - 2, 6); ctx.lineTo(tooth + 2, 6); ctx.lineTo(tooth, 12);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(tooth - 2, 14 + jawDrop); ctx.lineTo(tooth + 2, 14 + jawDrop); ctx.lineTo(tooth, 8 + jawDrop);
      ctx.closePath(); ctx.fill();
    }
  }

  // Glava (custom slika ili detaljna 3D Foxy glava)
  const usedCustomFoxyHead = omcoChar.customImg && drawCircularCoverImage(ctx, omcoChar.customImg, 0, -6, 23, '#1a0608', isTrail ? 'rgba(90,8,10,0.65)' : 'rgba(180,20,20,0.18)');
  if (usedCustomFoxyHead) {
    ctx.strokeStyle = isTrail ? '#4d080c' : '#ff2a1a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -6, 23, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    const hdG = ctx.createRadialGradient(-7, -14, 3, 0, -6, 24);
    hdG.addColorStop(0, hiCol);
    hdG.addColorStop(0.55, baseCol);
    hdG.addColorStop(1, loCol);
    ctx.fillStyle = hdG;
    ctx.beginPath();
    ctx.arc(0, -6, 23, 0, Math.PI * 2);
    ctx.fill();
    if (!isTrail) {
      ctx.strokeStyle = '#140608';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Lisičji obrazi i njuška
    ctx.fillStyle = shadeHex(baseCol, 28);
    ctx.beginPath();
    ctx.ellipse(0, 2, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0d0d10';
    ctx.beginPath();
    ctx.ellipse(0, -1, 5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Podignuti gusarski povez na čelu u žaru sprinta + demonske užarene oči
    const eyeX = 8.5;
    const eyeY = -9.5;
    ctx.fillStyle = '#040000';
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, 6, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeY, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.fillStyle = '#ff2a00';
    if (!isTrail) {
      ctx.shadowColor = '#ff2200';
      ctx.shadowBlur = 16;
    }
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, 3, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeY, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff5d0';
    ctx.beginPath();
    ctx.arc(-eyeX, eyeY, 1.2, 0, Math.PI * 2);
    ctx.arc(eyeX, eyeY, 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (!isTrail) {
      // Plameni trag očiju
      const eg = ctx.createLinearGradient(-eyeX, eyeY, -eyeX - 24, eyeY - 4);
      eg.addColorStop(0, 'rgba(255, 65, 10, 0.72)');
      eg.addColorStop(1, 'rgba(255, 30, 0, 0)');
      ctx.strokeStyle = eg;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-eyeX, eyeY); ctx.lineTo(-eyeX - 22, eyeY - 3);
      ctx.moveTo(eyeX, eyeY); ctx.lineTo(eyeX - 22, eyeY - 3);
      ctx.stroke();
    }
  }

  ctx.restore(); // glava
  ctx.restore(); // cijeli trkač
}

