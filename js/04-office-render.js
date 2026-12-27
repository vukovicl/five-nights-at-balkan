/**
 * js/04-office-render.js — Portreti likova, panoramski 3D ured, vrata/prozori, 3D ventilacijska rešetka i svjetiljka
 */
// ----------------------------------------------------------------------------
// 7. CRTANJE LIKOVA (Vektorske karikature ili učitana custom slika lica)
// ----------------------------------------------------------------------------
function drawCircularCoverImage(g, img, cx, cy, radius, bgFill = '#141720', tintColor = null) {
  if (!img || img.complete === false || (img.naturalWidth === 0 && img.width === 0)) return false;
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.max((radius * 2) / iw, (radius * 2) / ih);
  const dw = iw * scale;
  const dh = ih * scale;

  g.save();
  g.beginPath();
  g.arc(cx, cy, radius, 0, Math.PI * 2);
  g.closePath();
  g.clip();

  if (bgFill) {
    g.fillStyle = bgFill;
    g.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }
  g.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);

  if (tintColor) {
    g.fillStyle = tintColor;
    g.globalAlpha = (g.globalAlpha || 1) * 0.55;
    g.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }
  g.restore();
  return true;
}

// Pomoćna funkcija za 3D posvjetljivanje/zatamnjivanje hex boje odijela lika
function shadeHex(hex, amt) {
  let c = String(hex || '#888888').replace('#', '');
  if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
  const n = parseInt(c, 16);
  if (Number.isNaN(n)) return hex || '#888888';
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((n >> 16) & 255) + amt);
  const g = clamp(((n >> 8) & 255) + amt);
  const b = clamp((n & 255) + amt);
  return `rgb(${r},${g},${b})`;
}

function drawRealisticWindowCharacter(ctx, charCfg, winX, winY, winW, winH, isLeft) {
  if (!charCfg) return;

  // MAX471 – posebne siluete za prozore
  if (state.activePreset === 'max471') {
    const silhouette = isLeft
      ? max471WindowSilhouetteCache.left
      : max471WindowSilhouetteCache.right;

    if (!silhouette || !silhouette.complete || !silhouette.naturalWidth) {
      return;
    }

    const now = Date.now();

    const swayX = Math.sin(now * 0.0045 + (isLeft ? 0 : 1.7)) * 3.5;
    const peekY = Math.sin(now * 0.003) * 4;

    const drawH = winH * 1.0;
    const drawW = drawH * (silhouette.naturalWidth / silhouette.naturalHeight);

    const drawX = winX + winW / 2 - drawW / 2 + swayX;
    const drawY = winY + 60 + peekY;

    ctx.save();

    ctx.beginPath();
    ctx.rect(winX, winY, winW, winH);
    ctx.clip();

    ctx.filter = 'brightness(0.85) contrast(1.2)';
    ctx.drawImage(silhouette, drawX, drawY, drawW, drawH);

    const bottomFade = ctx.createLinearGradient(
      0, winY + winH * 0.55,
      0, winY + winH
    );

    bottomFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
    bottomFade.addColorStop(1, 'rgba(0, 0, 0, 0.72)');

    ctx.filter = 'none';
    ctx.fillStyle = bottomFade;
    ctx.fillRect(winX, winY, winW, winH);

    ctx.restore();
    return;
  }

  // Ostali preseti – originalni prikaz karaktera
  const fullImg = charCfg.fullBodyImg;

  const hasRealistic =
    fullImg &&
    fullImg.complete &&
    fullImg.naturalWidth > 0;

  if (!hasRealistic) {
    drawCharacterPortrait(ctx, charCfg, winX + winW / 2, winY + winH * 0.54, 50);
    return;
  }

  const now = Date.now();
  const swayX = Math.sin(now * 0.0045 + (isLeft ? 0 : 1.7)) * 3.5;
  const peekY = Math.sin(now * 0.003) * 4;

  const drawH = winH * 1.62;
  const drawW = drawH * (fullImg.naturalWidth / fullImg.naturalHeight);
  const drawX = winX + winW / 2 - drawW / 2 + swayX;
  const drawY = winY + 14 + peekY;

  ctx.save();
  ctx.filter = 'brightness(0.92) contrast(1.12)';
  ctx.drawImage(fullImg, drawX, drawY, drawW, drawH);

  const bottomFade = ctx.createLinearGradient(
    0, winY + winH * 0.55,
    0, winY + winH
  );

  bottomFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  bottomFade.addColorStop(1, 'rgba(0, 0, 0, 0.72)');

  ctx.fillStyle = bottomFade;
  ctx.fillRect(winX, winY, winW, winH);

  ctx.restore();
}


function drawCharacterPortrait(g, charCfg, cx, cy, radius, isJumpscare = false) {
  g.save();
  const baseCol = charCfg.color || '#aa5522';
  const hiCol = shadeHex(baseCol, 42);
  const loCol = shadeHex(baseCol, -56);
  const deepCol = shadeHex(baseCol, -88);

  // 1. 3D Sjenčana ramena i gornji dio torza
  const shGrad = g.createLinearGradient(cx - radius * 1.15, cy + radius * 0.4, cx + radius * 1.15, cy + radius * 1.25);
  shGrad.addColorStop(0, hiCol);
  shGrad.addColorStop(0.45, baseCol);
  shGrad.addColorStop(1, deepCol);
  g.fillStyle = shGrad;
  g.strokeStyle = '#0c0d11';
  g.lineWidth = Math.max(2, radius * 0.06);
  g.beginPath();
  g.ellipse(cx, cy + radius * 1.16, radius * 1.16, radius * 0.76, 0, Math.PI, 0, false);
  g.fill();
  g.stroke();

  // Metalni ovratnik / prsten vrata
  g.fillStyle = '#252a33';
  g.beginPath();
  g.ellipse(cx, cy + radius * 0.88, radius * 0.34, radius * 0.14, 0, 0, Math.PI * 2);
  g.fill();

  // Karakteristični detalj na prsima (lanac / podbradak / mašna / rebra)
  if (charCfg.id === 'baka') {
    g.strokeStyle = '#b8860b';
    g.lineWidth = Math.max(3, radius * 0.1);
    g.beginPath();
    g.arc(cx, cy + radius * 0.65, radius * 0.56, 0.22, Math.PI - 0.22);
    g.stroke();
    g.strokeStyle = '#ffe15a';
    g.lineWidth = Math.max(1.5, radius * 0.045);
    g.beginPath();
    g.arc(cx, cy + radius * 0.64, radius * 0.55, 0.28, Math.PI - 0.28);
    g.stroke();
  } else if (charCfg.id === 'choda') {
    const bibG = g.createLinearGradient(cx, cy + radius * 0.58, cx, cy + radius * 1.12);
    bibG.addColorStop(0, '#ffffff');
    bibG.addColorStop(1, '#d8d2c0');
    g.fillStyle = bibG;
    g.beginPath();
    g.moveTo(cx - radius * 0.56, cy + radius * 0.62);
    g.lineTo(cx + radius * 0.56, cy + radius * 0.62);
    g.quadraticCurveTo(cx + radius * 0.45, cy + radius * 1.05, cx, cy + radius * 1.12);
    g.quadraticCurveTo(cx - radius * 0.45, cy + radius * 1.05, cx - radius * 0.56, cy + radius * 0.62);
    g.closePath();
    g.fill();
    g.strokeStyle = '#c5a028';
    g.lineWidth = 1.5;
    g.stroke();
  } else if (charCfg.id === 'mudja' || charCfg.id === 'golden') {
    g.fillStyle = '#141518';
    g.beginPath();
    g.moveTo(cx - radius * 0.34, cy + radius * 0.78);
    g.lineTo(cx + radius * 0.34, cy + radius * 1.02);
    g.lineTo(cx + radius * 0.34, cy + radius * 0.78);
    g.lineTo(cx - radius * 0.34, cy + radius * 1.02);
    g.closePath();
    g.fill();
  }

  // 2. GLAVA (custom slika u 3D animatronik okviru ILI detaljna 3D vektorska glava)
  if (charCfg.customImg && drawCircularCoverImage(g, charCfg.customImg, cx, cy, radius, isJumpscare ? '#240004' : '#12151d')) {
    // Suptilna unutarnja horor sjena da se fotografija uklopi u mračni ambijent
    const inVig = g.createRadialGradient(cx, cy - radius * 0.1, radius * 0.45, cx, cy, radius);
    inVig.addColorStop(0, 'rgba(0,0,0,0)');
    inVig.addColorStop(0.75, 'rgba(0,0,0,0.22)');
    inVig.addColorStop(1, isJumpscare ? 'rgba(120,0,0,0.62)' : 'rgba(6,8,12,0.68)');
    g.fillStyle = inVig;
    g.beginPath();
    g.arc(cx, cy, radius, 0, Math.PI * 2);
    g.fill();

    // 3D metalni okvir maske oko lica
    g.strokeStyle = isJumpscare ? '#ff1a1a' : '#2f3542';
    g.lineWidth = isJumpscare ? Math.max(4, radius * 0.09) : Math.max(3, radius * 0.075);
    if (isJumpscare) {
      g.shadowColor = '#ff0000';
      g.shadowBlur = 18;
    }
    g.beginPath();
    g.arc(cx, cy, radius, 0, Math.PI * 2);
    g.stroke();
    g.shadowBlur = 0;

    // Gornji metalni odsjaj ruba okvira
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(cx, cy, radius - 1, Math.PI * 1.15, Math.PI * 1.85);
    g.stroke();
  } else {
    // Slušalice (stražnji obruč s podstavom)
    g.strokeStyle = '#181b21';
    g.lineWidth = Math.max(4, radius * 0.17);
    g.lineCap = 'round';
    g.beginPath();
    g.arc(cx, cy, radius * 1.07, Math.PI * 1.08, Math.PI * 1.92);
    g.stroke();
    g.strokeStyle = '#3c4350';
    g.lineWidth = Math.max(1.5, radius * 0.05);
    g.beginPath();
    g.arc(cx, cy, radius * 1.09, Math.PI * 1.18, Math.PI * 1.82);
    g.stroke();
    g.lineCap = 'butt';

    // Sferično 3D sjenčanje glave animatronika
    const hGrad = g.createRadialGradient(cx - radius * 0.3, cy - radius * 0.34, radius * 0.1, cx, cy, radius * 1.05);
    hGrad.addColorStop(0, hiCol);
    hGrad.addColorStop(0.52, baseCol);
    hGrad.addColorStop(0.86, loCol);
    hGrad.addColorStop(1, deepCol);
    g.fillStyle = hGrad;
    g.beginPath();
    g.arc(cx, cy, radius, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#0b0c10';
    g.lineWidth = Math.max(2, radius * 0.055);
    g.stroke();

    // Bočne školjke slušalica s 3D odsjajem i LED rubom
    [-1, 1].forEach((side) => {
      const ex = side < 0 ? cx - radius * 1.16 : cx + radius * 0.92;
      const ew = radius * 0.24;
      const eh = radius * 0.56;
      const ey = cy - radius * 0.26;
      const cupG = g.createLinearGradient(ex, ey, ex + ew, ey);
      cupG.addColorStop(0, '#6e0d12');
      cupG.addColorStop(0.5, '#d92228');
      cupG.addColorStop(1, '#52090d');
      g.fillStyle = cupG;
      g.beginPath();
      g.roundRect(ex, ey, ew, eh, ew * 0.35);
      g.fill();
      g.strokeStyle = '#121318';
      g.lineWidth = 1.5;
      g.stroke();
      g.fillStyle = 'rgba(255, 200, 120, 0.35)';
      g.fillRect(ex + ew * 0.35, ey + eh * 0.16, ew * 0.22, eh * 0.68);
    });

    // Njuška ili obrazi za dubinu lica
    if (charCfg.id === 'mudja' || charCfg.id === 'golden' || charCfg.id === 'baka') {
      const muzCol = charCfg.id === 'baka' ? shadeHex(baseCol, 34) : shadeHex(baseCol, 38);
      const muzG = g.createRadialGradient(cx, cy + radius * 0.14, radius * 0.05, cx, cy + radius * 0.22, radius * 0.48);
      muzG.addColorStop(0, shadeHex(muzCol, 24));
      muzG.addColorStop(1, shadeHex(muzCol, -24));
      g.fillStyle = muzG;
      g.beginPath();
      g.ellipse(cx, cy + radius * 0.22, radius * 0.44, radius * 0.26, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#101014';
      g.beginPath();
      g.ellipse(cx, cy + radius * 0.08, radius * 0.14, radius * 0.09, 0, 0, Math.PI * 2);
      g.fill();
    } else if (charCfg.id === 'choda') {
      const bkG = g.createLinearGradient(cx, cy + radius * 0.02, cx, cy + radius * 0.36);
      bkG.addColorStop(0, '#ff9824');
      bkG.addColorStop(1, '#b84908');
      g.fillStyle = bkG;
      g.beginPath();
      g.moveTo(cx - radius * 0.26, cy + radius * 0.08);
      g.lineTo(cx + radius * 0.26, cy + radius * 0.08);
      g.lineTo(cx, cy + radius * 0.34);
      g.closePath();
      g.fill();
    }

    // Duboke očne duplje s unutarnjim prstenom sjene
    const eyeOffX = radius * 0.36;
    const eyeY = cy - radius * 0.15;
    const isGolden = charCfg.id === 'golden';
    [-1, 1].forEach((side) => {
      const ex = cx + side * eyeOffX;
      g.fillStyle = '#040407';
      g.beginPath();
      g.arc(ex, eyeY, radius * 0.25, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.65)';
      g.lineWidth = Math.max(1.5, radius * 0.045);
      g.stroke();

      // Metalna očna jabučica ili mračna duplja
      if (!isJumpscare && !isGolden) {
        const ebG = g.createRadialGradient(ex - radius * 0.04, eyeY - radius * 0.04, 1, ex, eyeY, radius * 0.17);
        ebG.addColorStop(0, '#eef4ff');
        ebG.addColorStop(0.65, '#8c96a6');
        ebG.addColorStop(1, '#262a33');
        g.fillStyle = ebG;
        g.beginPath();
        g.arc(ex, eyeY, radius * 0.16, 0, Math.PI * 2);
        g.fill();
      }
      // Užarena zjenica
      const pupilCol = isGolden ? '#ffffff' : (isJumpscare ? '#ff2424' : '#101218');
      g.save();
      if (isGolden || isJumpscare) {
        g.shadowColor = isGolden ? '#ffffff' : '#ff1a1a';
        g.shadowBlur = Math.max(6, radius * 0.24);
      }
      g.fillStyle = pupilCol;
      g.beginPath();
      g.arc(ex, eyeY, isGolden ? radius * 0.055 : radius * 0.095, 0, Math.PI * 2);
      g.fill();
      g.restore();
      if (!isGolden) {
        g.fillStyle = 'rgba(255,255,255,0.85)';
        g.beginPath();
        g.arc(ex - radius * 0.035, eyeY - radius * 0.035, Math.max(1.2, radius * 0.032), 0, Math.PI * 2);
        g.fill();
      }
    });

    // Namrštene animatronik obrve
    g.strokeStyle = '#0e0f14';
    g.lineWidth = Math.max(3, radius * 0.11);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx - eyeOffX - radius * 0.22, eyeY - radius * 0.34);
    g.lineTo(cx - eyeOffX + radius * 0.22, eyeY - radius * 0.22);
    g.moveTo(cx + eyeOffX + radius * 0.22, eyeY - radius * 0.34);
    g.lineTo(cx + eyeOffX - radius * 0.22, eyeY - radius * 0.22);
    g.stroke();
    g.lineCap = 'butt';

    // Usta / mehanička čeljust sa zasebno sjenčanim zubima
    const mouthOpen = isJumpscare ? radius * 0.46 : radius * 0.24;
    const my = cy + radius * 0.34;
    g.fillStyle = '#0e0305';
    g.beginPath();
    g.roundRect(cx - radius * 0.46, my, radius * 0.92, mouthOpen, radius * 0.08);
    g.fill();
    g.strokeStyle = '#18181f';
    g.lineWidth = 1.5;
    g.stroke();
    const tw = radius * 0.11;
    const th = Math.min(mouthOpen * 0.46, radius * 0.14);
    for (let t = -3; t <= 3; t++) {
      const tx = cx + t * (radius * 0.125);
      g.fillStyle = '#ece8dc';
      g.beginPath();
      g.roundRect(tx - tw / 2, my + 1.5, tw, th, 1.5);
      g.fill();
      if (isJumpscare) {
        g.beginPath();
        g.roundRect(tx - tw / 2, my + mouthOpen - th - 1.5, tw, th, 1.5);
        g.fill();
      }
    }

    // 3D Kapa / cilindar / šilterica
    const hatCol = charCfg.hatColor || '#15151a';
    const hatG = g.createLinearGradient(cx - radius * 0.7, 0, cx + radius * 0.7, 0);
    hatG.addColorStop(0, shadeHex(hatCol, -35));
    hatG.addColorStop(0.35, shadeHex(hatCol, 32));
    hatG.addColorStop(1, shadeHex(hatCol, -48));
    g.fillStyle = hatG;
    g.beginPath();
    g.roundRect(cx - radius * 0.72, cy - radius * 1.15, radius * 1.44, radius * 0.32, radius * 0.08);
    g.fill();
    g.strokeStyle = '#0b0c10';
    g.lineWidth = 1.5;
    g.stroke();
  }

  g.restore();
}

// ----------------------------------------------------------------------------
// 8. RENDERIRANJE PANORAMSKOG 3D UREDA (1800x720)
// ----------------------------------------------------------------------------
function paintOfficeRulesPoster(g, w, h) {
  paintAgedPaper(g, w, h, '#e7dcc0');
  g.fillStyle = '#7a1216';
  g.fillRect(0, 0, w, h * 0.16);
  g.fillStyle = '#fff5d6';
  fillTextFit(g, 'PRAVILA SMJENE', w / 2, h * 0.085, w * 0.86, h * 0.1);
  const rules = [
    '1. ČUVAJ BATERIJU!',
    '2. PRATI CAM 1C!',
    '3. NAVIJAJ KAZETU!',
    '4. ZATVORI VRATA!',
    '5. NE SPAVAJ!'
  ];
  g.textAlign = 'left';
  rules.forEach((r, i) => {
    g.fillStyle = i === 4 ? '#a01218' : '#241b12';
    fillTextFit(g, r, w * 0.09, h * (0.28 + i * 0.135), w * 0.82, h * 0.082);
  });
  g.textAlign = 'center';
  paintTapeStrip(g, w * 0.15, h * 0.02, w * 0.28, -0.45);
  paintTapeStrip(g, w * 0.85, h * 0.02, w * 0.28, 0.45);
}

function drawPosterCharacter(ctx, charCfg, cx, topY, height) {
  if (!charCfg) return;

  const fullImg = charCfg.fullBodyImg;
  const hasRealistic =
    state.activePreset === 'max471' &&
    fullImg &&
    fullImg.complete &&
    fullImg.naturalWidth > 0;

  if (hasRealistic) {
    const drawW = height * (fullImg.naturalWidth / fullImg.naturalHeight);
    ctx.drawImage(fullImg, cx - drawW / 2, topY, drawW, height);
  } else {
    // Fallback za Default / Custom preset (originalni okrugli portret)
    drawCharacterPortrait(ctx, charCfg, cx, topY + height * 0.34, height * 0.24);
  }
}

function getPosterNoseY() {
  return state.activePreset === 'max471' ? 172 : 158;
}

function renderOffice() {
  ctx.save();

  // Efekt tresnje ureda pri udarcu Foxyja u metalna vrata
  let offX = -state.panX;
  let offY = 0;
  if (state.officeShake > 0) {
    offX += (Math.random() - 0.5) * state.officeShake * 22;
    offY += (Math.random() - 0.5) * state.officeShake * 18;
  }
  ctx.translate(offX, offY);

  const W = state.officeWidth; // 1800
  const H = canvas.height;     // 720
  const now = Date.now();
  const vpX = 900;
  const vpY = 265;
  const ceilY = 92;
  const floorY0 = 655; // Poravnato u piksel s pragom lijevih i desnih vrata (doorY 95 + doorH 560)
  const cornerL = 535;
  const cornerR = 1265;

  // 1. 3D ARHITEKTURA UREDA: BOČNI ZIDOVI + UVUČENI STRAŽNJI ZID + STROP
  const backGrad = ctx.createLinearGradient(0, ceilY, 0, floorY0);
  backGrad.addColorStop(0, '#101219');
  backGrad.addColorStop(0.55, '#1b1e28');
  backGrad.addColorStop(1, '#12141c');
  ctx.fillStyle = backGrad;
  ctx.fillRect(0, 0, W, H);

  // Lijevi bočni zid (blago tamniji za 3D dubinu kuta)
  const lwGrad = ctx.createLinearGradient(0, 0, cornerL, 0);
  lwGrad.addColorStop(0, '#1e222e');
  lwGrad.addColorStop(0.82, '#161923');
  lwGrad.addColorStop(1, '#0d0f15');
  ctx.fillStyle = lwGrad;
  ctx.fillRect(0, ceilY, cornerL, floorY0 - ceilY);

  // Desni bočni zid
  const rwGrad = ctx.createLinearGradient(W, 0, cornerR, 0);
  rwGrad.addColorStop(0, '#1e222e');
  rwGrad.addColorStop(0.82, '#161923');
  rwGrad.addColorStop(1, '#0d0f15');
  ctx.fillStyle = rwGrad;
  ctx.fillRect(cornerR, ceilY, W - cornerR, floorY0 - ceilY);

  // Suvremeni betonski vertikalni spojevi i sjene u kutovima sobe
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1.5;
  for (let wx = 60; wx < W; wx += 95) {
    ctx.beginPath();
    ctx.moveTo(wx, ceilY);
    ctx.lineTo(wx, floorY0);
    ctx.stroke();
  }
  // Vertikalni betonski stupovi na prijelazu u bočne zidove
  [cornerL, cornerR].forEach((cx) => {
    const sg = ctx.createLinearGradient(cx - 24, 0, cx + 24, 0);
    sg.addColorStop(0, 'rgba(0,0,0,0)');
    sg.addColorStop(0.5, 'rgba(0,0,0,0.52)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(cx - 24, ceilY, 48, floorY0 - ceilY);
  });

  // 2. 3D STROP S AKUSTIČNIM PLOČAMA, VENTILACIJSKIM KANALOM I NEONSKOM LAMPOM
  const ceilGrad = ctx.createLinearGradient(0, 0, 0, ceilY);
  ceilGrad.addColorStop(0, '#090b0f');
  ceilGrad.addColorStop(1, '#141720');
  ctx.fillStyle = ceilGrad;
  ctx.fillRect(0, 0, W, ceilY);

  // Perspektivne linije stropnih ploča koje konvergiraju prema centru (vpX, vpY)
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.lineWidth = 1.6;
  for (let i = -8; i <= 8; i++) {
    const bx = vpX + i * 115;
    const tx = vpX + (bx - vpX) * 1.48;
    ctx.beginPath();
    ctx.moveTo(tx, 0);
    ctx.lineTo(bx, ceilY);
    ctx.stroke();
  }
  [30, 62, ceilY].forEach((cy) => {
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(W, cy);
    ctx.stroke();
  });

  // Metalni ventilacijski kanal (HVAC) u gornjem dijelu
  ctx.fillStyle = '#242933';
  ctx.fillRect(540, 0, 150, 24);
  ctx.fillStyle = '#181c23';
  ctx.fillRect(540, 24, 150, 6);
  ctx.fillStyle = '#242933';
  ctx.fillRect(1110, 0, 150, 24);
  ctx.fillStyle = '#181c23';
  ctx.fillRect(1110, 24, 150, 6);

  // Viseća dvostruka industrijska neonska svjetiljka u sredini stropa
  const neonFlick = !state.powerOut && (state.power > 15 || Math.sin(now * 0.04) > -0.35);
  ctx.strokeStyle = '#111318';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(805, 0); ctx.lineTo(805, 22);
  ctx.moveTo(995, 0); ctx.lineTo(995, 22);
  ctx.stroke();
  // Kućište lampe u 3D
  ctx.fillStyle = '#2b303a';
  ctx.beginPath();
  ctx.moveTo(760, 20);
  ctx.lineTo(1040, 20);
  ctx.lineTo(1024, 42);
  ctx.lineTo(776, 42);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#474f5e';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  if (neonFlick) {
    // Volumetrijski stožac svjetla od neonke prema stolu i podu
    drawLightCone(ctx, 900, 42, 230, 560, 960, '205,232,255', 0.085);
    ctx.save();
    ctx.shadowColor = '#c8ebff';
    ctx.shadowBlur = 24;
    ctx.fillStyle = '#eef9ff';
    ctx.fillRect(788, 28, 224, 6);
    ctx.fillRect(796, 36, 208, 4);
    ctx.restore();
  } else {
    ctx.fillStyle = '#14171c';
    ctx.fillRect(788, 28, 224, 6);
  }

  // 3. PRAVI 3D PERSPEKTIVNI KARIRANI POD UREDA (y: 655..720 — točno od praga vrata i lajsne!)
  // Tamnija donja obloga zida (wainscot / betonski dado) između zidne trake i poda (y: 350..655)
  const dadoGrad = ctx.createLinearGradient(0, 350, 0, floorY0);
  dadoGrad.addColorStop(0, '#13161f');
  dadoGrad.addColorStop(0.55, '#171b26');
  dadoGrad.addColorStop(1, '#0e1017');
  ctx.fillStyle = dadoGrad;
  ctx.fillRect(0, 350, W, floorY0 - 350);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1.5;
  for (let wx = 60; wx < W; wx += 95) {
    ctx.beginPath();
    ctx.moveTo(wx, 350);
    ctx.lineTo(wx, floorY0);
    ctx.stroke();
  }
  [cornerL, cornerR].forEach((cx) => {
    const sg = ctx.createLinearGradient(cx - 24, 0, cx + 24, 0);
    sg.addColorStop(0, 'rgba(0,0,0,0)');
    sg.addColorStop(0.5, 'rgba(0,0,0,0.52)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(cx - 24, 350, 48, floorY0 - 350);
  });

  // Karirani 3D pod u perspektivi ispred zida i vrata (y: 655..720)
  const floorBg = ctx.createLinearGradient(0, floorY0, 0, H);
  floorBg.addColorStop(0, '#090a0e');
  floorBg.addColorStop(1, '#151822');
  ctx.fillStyle = floorBg;
  ctx.fillRect(0, floorY0, W, H - floorY0);

  const numRows = 4;
  const colStep = 74;
  for (let r = 0; r < numRows; r++) {
    const t0 = Math.pow(r / numRows, 1.32);
    const t1 = Math.pow((r + 1) / numRows, 1.32);
    const y0 = floorY0 + (H - floorY0) * t0;
    const y1 = floorY0 + (H - floorY0) * t1;
    const scale0 = (y0 - vpY) / (floorY0 - vpY);
    const scale1 = (y1 - vpY) / (floorY0 - vpY);
    for (let cI = -16; cI < 16; cI++) {
      const bx0 = cI * colStep;
      const bx1 = (cI + 1) * colStep;
      const x00 = vpX + bx0 * scale0;
      const x10 = vpX + bx1 * scale0;
      const x11 = vpX + bx1 * scale1;
      const x01 = vpX + bx0 * scale1;
      if (x11 < -20 || x01 > W + 20) continue;
      const isLight = ((cI + r) & 1) === 0;
      ctx.fillStyle = isLight ? '#1f2430' : '#0d1016';
      ctx.beginPath();
      ctx.moveTo(x00, y0);
      ctx.lineTo(x10, y0);
      ctx.lineTo(x11, y1);
      ctx.lineTo(x01, y1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(4,5,8,0.75)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  // Odsjaj neonskog svjetla na sredini poda
  if (neonFlick) {
    drawLightPool(ctx, 900, 688, 420, 42, '190,220,255', 0.1);
  }
  // Tamna sjena na spoju zida i poda + masivna drvena lajsna točno u ravnini s pragom vrata
  const wallFloorSh = ctx.createLinearGradient(0, floorY0, 0, floorY0 + 22);
  wallFloorSh.addColorStop(0, 'rgba(0,0,0,0.7)');
  wallFloorSh.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = wallFloorSh;
  ctx.fillRect(0, floorY0, W, 22);
  ctx.fillStyle = '#241710';
  ctx.fillRect(0, floorY0 - 11, W, 12);
  ctx.fillStyle = '#3d281b';
  ctx.fillRect(0, floorY0 - 12, W, 2);
  ctx.fillStyle = '#090604';
  ctx.fillRect(0, floorY0 + 1, W, 2);

  // 4. FNAF BALKAN CRVENO-BIJELO-CRNA ZIDNA TRAKA S DUBINSKIM RUBOVIMA
  ctx.fillStyle = '#3d0f11';
  ctx.fillRect(0, 306, W, 44);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0, 304, W, 3);
  ctx.fillRect(0, 350, W, 5);
  for (let x = 0; x < W; x += 36) {
    const even = (x / 36) % 2 === 0;
    ctx.fillStyle = even ? '#d9d5c9' : '#111216';
    ctx.fillRect(x, 310, 18, 12);
    ctx.fillStyle = even ? '#111216' : '#d9d5c9';
    ctx.fillRect(x, 322, 18, 12);
    ctx.fillStyle = even ? '#d9d5c9' : '#111216';
    ctx.fillRect(x + 18, 322, 18, 12);
    ctx.fillStyle = even ? '#111216' : '#d9d5c9';
    ctx.fillRect(x + 18, 310, 18, 12);
  }

  // --------------------------------------------------------------------------
  // LIJEVA I DESNA VRATA, PROZORI I 3D KONTROLNI PANELI
  // --------------------------------------------------------------------------
  drawDoorwayAndControls(true);
  drawDoorwayAndControls(false);

  // --------------------------------------------------------------------------
  // SREDINA UREDA: ZIDNI REKVIZITI (OGLASNA PLOČA, SAT, PRAVILA) + VENTILACIJA + POSTER
  // --------------------------------------------------------------------------
  // Lijevo od postera: oglasna ploča s bilješkama (x: 555..695, y: 120..248) + okrugli zidni sat iznad nje
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(560, 126, 140, 124);
  ctx.drawImage(getRoomTex('corkboard', 320, 220, paintCorkboard), 555, 120, 140, 124);

  const clkX = 625, clkY = 76, clkR = 24;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.arc(clkX + 3, clkY + 4, clkR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#252932';
  ctx.beginPath();
  ctx.arc(clkX, clkY, clkR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8e4d8';
  ctx.beginPath();
  ctx.arc(clkX, clkY, clkR - 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b1d22';
  ctx.lineWidth = 2;
  const secAng = ((now / 1000) % 60) / 60 * Math.PI * 2 - Math.PI / 2;
  ctx.beginPath();
  ctx.moveTo(clkX, clkY); ctx.lineTo(clkX, clkY - 13);
  ctx.moveTo(clkX, clkY); ctx.lineTo(clkX + 10, clkY + 4);
  ctx.stroke();
  ctx.strokeStyle = '#cc2222';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(clkX, clkY);
  ctx.lineTo(clkX + Math.cos(secAng) * 16, clkY + Math.sin(secAng) * 16);
  ctx.stroke();

  // Pravila smjene premještena na desni zid ispod desnog prozora (čisto mjesto za ventilaciju iznad desne strane stola!)
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(1322, 452, 104, 118);
  ctx.drawImage(getRoomTex('office_rules', 200, 230, paintOfficeRulesPoster), 1318, 448, 104, 118);

  // Desno od postera (ispod stropnog HVAC kanala): 3D VENTILACIJSKA REŠETKA + SVJETILJKA ZA BOKILEA
  drawOfficeVentAndFlashlight(ctx, now);

  // SREDNJI POSTER S KLIKABILNIM NOSOM (x: 730..1070, y: 65..280, NOS TOČNO NA 900, 158!)
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.fillRect(737, 72, 340, 215);
  const pBg = ctx.createRadialGradient(900, 165, 25, 900, 165, 220);
  pBg.addColorStop(0, '#1e2130');
  pBg.addColorStop(1, '#090b10');
  ctx.fillStyle = pBg;
  ctx.fillRect(730, 65, 340, 215);
  // Zlatni reljefni okvir postera
  ctx.strokeStyle = '#b99335';
  ctx.lineWidth = 5;
  ctx.strokeRect(730, 65, 340, 215);
  ctx.strokeStyle = '#5a4312';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(736, 71, 328, 203);
  // Selotejp trake na kutovima postera
  ctx.save();
  ctx.fillStyle = 'rgba(235, 226, 185, 0.45)';
  ctx.translate(736, 72); ctx.rotate(-0.55); ctx.fillRect(-16, -5, 32, 10);
  ctx.restore();
  ctx.save();
  ctx.fillStyle = 'rgba(235, 226, 185, 0.45)';
  ctx.translate(1064, 72); ctx.rotate(0.55); ctx.fillRect(-16, -5, 32, 10);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#ffd24c';
  ctx.shadowColor = '#ff9900';
  ctx.shadowBlur = 8;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fillTextFit(ctx, state.activePreset === 'max471' ? '★ FIVE NIGHTS AT MAX471 ★' : '★ BALKAN STREAM SQUAD ★', 900, 90, 310, 17);
  ctx.restore();

  // Likovi na posteru (srednji lik centriran tako da je nos TOČNO na 900, 158)
  ctx.save();
  ctx.beginPath();
  ctx.rect(738, 102, 324, 146);
  ctx.clip();

  drawPosterCharacter(ctx, getCharById('baka'), 802, 114, 245);
  drawPosterCharacter(ctx, getCharById('mudja'), 900, 104, 275);
  drawPosterCharacter(ctx, getCharById('choda'), 998, 114, 245);

  ctx.restore();

  // Crveni klaunski nos na srednjem liku (klik na njega radi HONK!)
  const noseY = getPosterNoseY();
  const noseScale = state.posterHonkTimer > 0 ? 1.45 : 1.0;
  const nr = 8 * noseScale;
  const ng = ctx.createRadialGradient(898, noseY - 2, 1, 900, noseY, nr);
  ng.addColorStop(0, '#ff6666');
  ng.addColorStop(0.55, '#ee1111');
  ng.addColorStop(1, '#7a0505');
  ctx.fillStyle = ng;
  ctx.beginPath();
  ctx.arc(900, noseY, nr, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d4d0c2';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fillTextFit(ctx, 'SLUŽBENI SPONZOR: ĆEVABDŽINICA "KOD WUKSA"', 900, 263, 314, 12);

  // Viseći kablovi sa stropa s blagim odsjajem
  ctx.save();
  ctx.strokeStyle = '#07080b';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(490, 0); ctx.quadraticCurveTo(640, 105, 790, 0);
  ctx.moveTo(1010, 0); ctx.quadraticCurveTo(1180, 92, 1340, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(130, 150, 180, 0.14)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(490, 2); ctx.quadraticCurveTo(640, 107, 790, 2);
  ctx.moveTo(1010, 2); ctx.quadraticCurveTo(1180, 94, 1340, 2);
  ctx.stroke();
  ctx.restore();

  // --------------------------------------------------------------------------
  // 3D MASIVNI RADNI STOL S LADICAMA, CRT MONITOROM, VENTILATOROM, KAVOM I TELEFONOM
  // --------------------------------------------------------------------------
  // 1. Duboka sjena stola na podu
  ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
  ctx.beginPath();
  ctx.ellipse(900, 702, 465, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Prednja konstrukcija stola (ormarići s urezanim ladicama i duboki prostor za noge)
  ctx.fillStyle = '#180f0a';
  ctx.fillRect(492, 586, 816, 134);
  // Srednji prostor za noge s kablovima u sjeni
  const kneeG = ctx.createLinearGradient(0, 588, 0, 720);
  kneeG.addColorStop(0, '#040201');
  kneeG.addColorStop(1, '#0e0906');
  ctx.fillStyle = kneeG;
  ctx.fillRect(688, 594, 424, 126);
  ctx.strokeStyle = '#1d1c22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(715, 594); ctx.quadraticCurveTo(735, 675, 795, 716);
  ctx.moveTo(745, 594); ctx.quadraticCurveTo(760, 665, 835, 720);
  ctx.stroke();

  // Lijevi i desni ladičar s reljefnim frontama i mesinganim ručkicama
  [506, 1122].forEach((dx) => {
    ctx.fillStyle = '#24150d';
    ctx.fillRect(dx, 594, 172, 124);
    for (let d = 0; d < 3; d++) {
      const dy = 600 + d * 39;
      const dg = ctx.createLinearGradient(0, dy, 0, dy + 33);
      dg.addColorStop(0, '#341f13');
      dg.addColorStop(1, '#1f120b');
      ctx.fillStyle = dg;
      ctx.fillRect(dx + 5, dy, 162, 33);
      ctx.strokeStyle = '#0e0804';
      ctx.lineWidth = 2;
      ctx.strokeRect(dx + 5, dy, 162, 33);
      ctx.strokeStyle = 'rgba(255,195,130,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(dx + 9, dy + 4, 154, 25);
      // Mesingana ručkica s odsjajem
      ctx.fillStyle = '#5e4310';
      ctx.fillRect(dx + 68, dy + 13, 36, 8);
      ctx.fillStyle = '#deb542';
      ctx.fillRect(dx + 70, dy + 14, 32, 5);
    }
  });

  // 3. Gornja ploha radnog stola u 3D perspektivi (trapezoid y: 468..586)
  const deskTopPoly = new Path2D();
  deskTopPoly.moveTo(532, 468);
  deskTopPoly.lineTo(1268, 468);
  deskTopPoly.lineTo(1316, 586);
  deskTopPoly.lineTo(484, 586);
  deskTopPoly.closePath();

  ctx.save();
  ctx.clip(deskTopPoly);
  const deskGrad = ctx.createLinearGradient(0, 468, 0, 586);
  deskGrad.addColorStop(0, '#22130b');
  deskGrad.addColorStop(0.5, '#3b2214');
  deskGrad.addColorStop(1, '#52301c');
  ctx.fillStyle = deskGrad;
  ctx.fillRect(480, 468, 840, 122);

  // Perspektivni godovi drveta i fuge dasaka plohe
  for (let dw = 505; dw < 1295; dw += 38) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(dw, 468);
    ctx.lineTo(dw + (dw - 900) * 0.14, 586);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 200, 140, 0.08)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(dw + 2, 468);
    ctx.lineTo(dw + 2 + (dw - 900) * 0.14, 586);
    ctx.stroke();
  }
  // Odsjaj neonskog svjetla na sredini plohe stola
  if (neonFlick) {
    drawLightPool(ctx, 900, 515, 290, 55, '255,235,200', 0.12);
  }
  ctx.restore();

  // Masivni prednji zaobljeni rub ploče stola + donja sjena
  ctx.fillStyle = '#6b4024';
  ctx.fillRect(482, 582, 836, 5);
  ctx.fillStyle = '#382011';
  ctx.fillRect(482, 587, 836, 5);
  ctx.fillStyle = 'rgba(0,0,0,0.65)';
  ctx.fillRect(492, 592, 816, 8);

  // 4. BAKIN HEKLANI MILJE (detaljna čipka u 3D perspektivi s ušicama i sjenom)
  ctx.save();
  ctx.translate(900, 510);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 152, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(244, 240, 226, 0.9)';
  ctx.strokeStyle = '#d6ceb8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  const petals = 24;
  for (let i = 0; i < petals; i++) {
    const a1 = (i / petals) * Math.PI * 2;
    const aMid = ((i + 0.5) / petals) * Math.PI * 2;
    const rOut = 152;
    const rIn = 136;
    if (i === 0) ctx.moveTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn * 0.27);
    ctx.quadraticCurveTo(Math.cos(aMid) * rOut, Math.sin(aMid) * rOut * 0.27, Math.cos(((i + 1) / petals) * Math.PI * 2) * rIn, Math.sin(((i + 1) / petals) * Math.PI * 2) * rIn * 0.27);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Heklane rupice / uzorak čipke
  ctx.fillStyle = '#3c2416';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 112, Math.sin(a) * 112 * 0.27, 5, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(185, 175, 150, 0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 92, 24, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 5. 3D RETRO CRT MONITOR NA STOLU (x: 588..778)
  // Sjena monitora + postolje
  ctx.fillStyle = 'rgba(0,0,0,0.52)';
  ctx.beginPath();
  ctx.ellipse(684, 496, 88, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#24272c';
  ctx.fillRect(646, 476, 76, 18);
  ctx.fillStyle = '#30343b';
  ctx.beginPath();
  ctx.ellipse(684, 492, 54, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Stražnja 3D dubina kućišta CRT-a (gornja i lijeva bočna ploha)
  ctx.fillStyle = '#2a2e34';
  ctx.beginPath();
  ctx.moveTo(594, 336);
  ctx.lineTo(612, 322);
  ctx.lineTo(762, 322);
  ctx.lineTo(776, 336);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1e2126';
  ctx.beginPath();
  ctx.moveTo(594, 336);
  ctx.lineTo(612, 322);
  ctx.lineTo(612, 464);
  ctx.lineTo(594, 480);
  ctx.closePath();
  ctx.fill();
  // Prednja maska CRT monitora
  const crtG = ctx.createLinearGradient(594, 336, 776, 480);
  crtG.addColorStop(0, '#4a4e57');
  crtG.addColorStop(1, '#2b2e35');
  ctx.fillStyle = crtG;
  ctx.beginPath();
  ctx.roundRect(594, 336, 182, 144, 8);
  ctx.fill();
  ctx.strokeStyle = '#17191d';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Uvučeni zaobljeni CRT ekran
  ctx.fillStyle = '#090b0d';
  ctx.beginPath();
  ctx.roundRect(606, 348, 158, 112, 10);
  ctx.fill();
  const scrG = ctx.createRadialGradient(685, 404, 10, 685, 404, 95);
  if (state.powerOut) {
    scrG.addColorStop(0, '#0a0c0b');
    scrG.addColorStop(1, '#030404');
  } else {
    scrG.addColorStop(0, '#183c24');
    scrG.addColorStop(1, '#0a1a10');
  }
  ctx.fillStyle = scrG;
  ctx.beginPath();
  ctx.roundRect(610, 352, 150, 104, 8);
  ctx.fill();
  if (!state.powerOut) {
    // Zelena telemetrija + CRT scanline linije + zeleni odsjaj po stolu
    drawLightPool(ctx, 685, 515, 110, 28, '60,255,110', 0.14);
    ctx.fillStyle = '#3cff66';
    ctx.font = 'bold 11px Courier New';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(state.activePreset === 'max471' ? 'MAX471-OS v1.9' : 'BALKAN-OS v1.9', 620, 374);
    ctx.fillText(`CAM: ${state.currentCam}`, 620, 394);
    ctx.fillText(`BATERIJA: ${Math.ceil(state.power)}%`, 620, 414);
    ctx.fillText('STATUS: AKTIVAN', 620, 434);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let sy = 354; sy < 454; sy += 3) ctx.fillRect(610, sy, 150, 1);
    // Stakleni odsjaj ekrana
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.beginPath();
    ctx.moveTo(615, 354); ctx.lineTo(660, 354); ctx.lineTo(628, 452); ctx.lineTo(612, 452);
    ctx.closePath();
    ctx.fill();
  }
  // Zelena LED lampica napajanja i gumbi ispod ekrana
  ctx.fillStyle = state.powerOut ? '#222' : '#33ff55';
  ctx.beginPath();
  ctx.arc(754, 469, 3.2, 0, Math.PI * 2);
  ctx.fill();
  for (let b = 0; b < 3; b++) {
    ctx.fillStyle = '#1b1e23';
    ctx.fillRect(614 + b * 14, 465, 10, 7);
  }

  // 6. 3D METALNI STOLNI VENTILATOR S KAVEZOM (x: 900, y: 395)
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(900, 505, 58, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Baza ventilatora s tipkama brzine
  const fbG = ctx.createLinearGradient(852, 484, 948, 506);
  fbG.addColorStop(0, '#363c44');
  fbG.addColorStop(1, '#181b20');
  ctx.fillStyle = fbG;
  ctx.beginPath();
  ctx.ellipse(900, 496, 48, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#111316';
  ctx.lineWidth = 2;
  ctx.stroke();
  [884, 895, 906].forEach((bx, bi) => {
    ctx.fillStyle = bi === 1 && !state.powerOut ? '#ddd' : '#58606a';
    ctx.fillRect(bx, 494, 7, 5);
  });
  // Vrat i stražnje kućište motora
  ctx.fillStyle = '#252a30';
  ctx.fillRect(888, 444, 24, 50);
  ctx.fillStyle = '#14171c';
  ctx.beginPath();
  ctx.arc(900, 395, 62, 0, Math.PI * 2);
  ctx.fill();

  // Lopatice ventilatora koje se vrte
  ctx.save();
  ctx.translate(900, 395);
  if (!state.powerOut) ctx.rotate(state.fanAngle);
  if (!state.powerOut) {
    ctx.fillStyle = 'rgba(130, 145, 165, 0.14)';
    ctx.beginPath();
    ctx.arc(0, 0, 53, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    const blG = ctx.createLinearGradient(-12, -52, 12, -8);
    blG.addColorStop(0, '#6a7480');
    blG.addColorStop(0.5, '#414852');
    blG.addColorStop(1, '#262b32');
    ctx.fillStyle = blG;
    ctx.beginPath();
    ctx.ellipse(0, -30, 13, 24, 0.18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Prednji zaštitni žičani kavez ventilatora (koncentrični krugovi + žbice + grb)
  ctx.save();
  ctx.strokeStyle = '#6a737f';
  ctx.lineWidth = 1.4;
  [22, 42, 60].forEach((r, idx) => {
    ctx.lineWidth = idx === 2 ? 3.5 : 1.3;
    ctx.beginPath();
    ctx.arc(900, 395, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.lineWidth = 1.2;
  for (let s = 0; s < 12; s++) {
    const a = (s / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(900 + Math.cos(a) * 14, 395 + Math.sin(a) * 14);
    ctx.lineTo(900 + Math.cos(a) * 60, 395 + Math.sin(a) * 60);
    ctx.stroke();
  }
  ctx.fillStyle = '#2d323a';
  ctx.beginPath();
  ctx.arc(900, 395, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b89432';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();

  // 7. 3D BAKRENA DŽEZVA I FILDŽAN TURSKE KAVE S TANJURIĆEM I PAROM (x: 1015..1115)
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(1042, 505, 29, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(1096, 504, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Drvena drška džezve
  ctx.strokeStyle = '#3a1d0e';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(1024, 462);
  ctx.lineTo(986, 444);
  ctx.stroke();
  ctx.strokeStyle = '#703d1f';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.lineCap = 'butt';
  // Tijelo bakrene džezve s metalnim odsjajem
  const dzG = ctx.createLinearGradient(1014, 0, 1070, 0);
  dzG.addColorStop(0, '#6a2e10');
  dzG.addColorStop(0.35, '#df8444');
  dzG.addColorStop(0.7, '#a84c1c');
  dzG.addColorStop(1, '#4c1e09');
  ctx.fillStyle = dzG;
  ctx.beginPath();
  ctx.moveTo(1016, 502);
  ctx.lineTo(1026, 454);
  ctx.lineTo(1058, 454);
  ctx.lineTo(1068, 502);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2d1205';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Otvor džezve i pjena kave
  ctx.fillStyle = '#2d160b';
  ctx.beginPath();
  ctx.ellipse(1042, 454, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e59a5c';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Tanjurić i porculanski fildžan
  ctx.fillStyle = '#d8d4c8';
  ctx.beginPath();
  ctx.ellipse(1096, 501, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  const cupG = ctx.createLinearGradient(1080, 0, 1112, 0);
  cupG.addColorStop(0, '#c8c4b8');
  cupG.addColorStop(0.4, '#ffffff');
  cupG.addColorStop(1, '#b0aca0');
  ctx.fillStyle = cupG;
  ctx.beginPath();
  ctx.arc(1096, 484, 16, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#706c62';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#2b1409';
  ctx.beginPath();
  ctx.ellipse(1096, 484, 16, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Animirani pramenovi pare iz kave
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1.8;
  for (let st = 0; st < 2; st++) {
    const sw = Math.sin(now * 0.004 + st * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(1092 + st * 8, 476);
    ctx.quadraticCurveTo(1088 + st * 8 + sw, 454, 1096 + st * 6 - sw * 0.6, 430);
    ctx.stroke();
  }
  ctx.restore();

  // 8. 3D RETRO CRVENI ROTACIJSKI TELEFON ZA GAZDU WUKSA (x: 1138..1238)
  ctx.fillStyle = 'rgba(0,0,0,0.48)';
  ctx.beginPath();
  ctx.ellipse(1188, 505, 52, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Spiralni kabel telefona
  ctx.strokeStyle = '#180606';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(1148, 492);
  ctx.bezierCurveTo(1128, 515, 1152, 530, 1134, 548);
  ctx.stroke();
  // Konturirano Bakelite tijelo telefona
  const phG = ctx.createLinearGradient(1142, 460, 1234, 502);
  phG.addColorStop(0, '#c82020');
  phG.addColorStop(0.5, '#961212');
  phG.addColorStop(1, '#580808');
  ctx.fillStyle = phG;
  ctx.beginPath();
  ctx.moveTo(1148, 464);
  ctx.lineTo(1228, 464);
  ctx.lineTo(1236, 500);
  ctx.lineTo(1140, 500);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#320505';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  // Metalne vilice nosača i zaobljena slušalica
  ctx.fillStyle = '#c8cfd6';
  ctx.fillRect(1162, 454, 6, 12);
  ctx.fillRect(1208, 454, 6, 12);
  const hsG = ctx.createLinearGradient(0, 440, 0, 462);
  hsG.addColorStop(0, '#e53535');
  hsG.addColorStop(1, '#850d0d');
  ctx.fillStyle = hsG;
  ctx.beginPath();
  ctx.roundRect(1134, 444, 108, 16, 8);
  ctx.fill();
  ctx.strokeStyle = '#3a0606';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Rotacijski brojčanik s rupicama
  ctx.fillStyle = '#f2ede0';
  ctx.beginPath();
  ctx.arc(1188, 483, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3a3630';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222';
  for (let hI = 0; hI < 8; hI++) {
    const ha = -0.3 + hI * 0.55;
    ctx.beginPath();
    ctx.arc(1188 + Math.cos(ha) * 9, 483 + Math.sin(ha) * 9, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e5dcc4';
  ctx.beginPath();
  ctx.arc(1188, 483, 5, 0, Math.PI * 2);
  ctx.fill();

  // Suptilna vinjeta rubova ureda (prati vidno polje kamere)
  const vig = ctx.createRadialGradient(state.panX + 640, 360, 220, state.panX + 640, 360, 760);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.46)');
  ctx.fillStyle = vig;
  ctx.fillRect(state.panX, 0, 1280, H);

  // Ako je nestalo struje, zamrači cijeli ured!
  if (state.powerOut) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.93)';
    ctx.fillRect(0, 0, W, H);

    // Treperave Muđine oči na lijevim vratima uz Balkanski Toreador
    if (state.powerOutEyesBlink && state.powerOutTimer < 9.5) {
      drawCharacterPortrait(ctx, getCharById('mudja'), 230, 340, 58, true);
    }
  }

  // Renderiranje iskri od udarca u metalna lijeva vrata
  if (state.doorSparks && state.doorSparks.length > 0) {
    state.doorSparks.forEach(sp => {
      const alpha = Math.max(0, sp.life / sp.maxLife);
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(sp.x, sp.y, sp.size, sp.size);
      ctx.globalAlpha = 1.0;
    });
  }

  // Obavijest na vrhu ekrana u uredu
  if (state.doorImpactNoticeTimer > 0 && !state.cleanView) {
    ctx.save();
    ctx.fillStyle = 'rgba(20, 0, 0, 0.88)';
    ctx.fillRect(state.panX + canvas.width / 2 - 280, 75, 560, 42);
    ctx.strokeStyle = '#ff3333';
    ctx.lineWidth = 2;
    ctx.strokeRect(state.panX + canvas.width / 2 - 280, 75, 560, 42);
    ctx.fillStyle = '#ffcc00';
    ctx.font = 'bold 15px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText(state.doorImpactNotice, state.panX + canvas.width / 2, 102);
    ctx.restore();
  }

  // Zlatni Muđa (Golden Freddy) sklupčan na stolu ispred CRT monitora
  if (state.goldenFreddy && state.goldenFreddy.inOffice && !state.powerOut && (!state.cleanView || state.devShowChars)) {
    drawGoldenFreddySlumped(ctx, 640, 538, 1.02);
  }

  ctx.restore();
}

function drawDoorwayAndControls(isLeft) {
  const doorX = isLeft ? 120 : 1460;
  const doorW = 220;
  const doorY = 95;
  const doorH = 560;

  const winX = isLeft ? 375 : 1285;
  const winW = 135;
  const winY = 175;
  const winH = 235;

  const panelX = isLeft ? 45 : 1705;
  const panelY = 290;

  const lightOn = isLeft ? state.leftLightOn : state.rightLightOn;
  const doorAnim = isLeft ? state.leftDoorAnim : state.rightDoorAnim;
  const openRatio = Math.max(0, 1 - doorAnim);

  // 1. 3D Podni svjetlosni snop kad je upaljeno hodničko svjetlo (zatvorena vrata ga blokiraju)
  if (lightOn && !state.powerOut && openRatio > 0.02) {
    ctx.save();
    const beamFloor = new Path2D();
    if (isLeft) {
      beamFloor.moveTo(doorX, doorY + doorH);
      beamFloor.lineTo(doorX + doorW, doorY + doorH);
      beamFloor.lineTo(doorX + doorW + 135, 720);
      beamFloor.lineTo(doorX - 60, 720);
    } else {
      beamFloor.moveTo(doorX, doorY + doorH);
      beamFloor.lineTo(doorX + doorW, doorY + doorH);
      beamFloor.lineTo(doorX + doorW + 60, 720);
      beamFloor.lineTo(doorX - 135, 720);
    }
    beamFloor.closePath();

    const lightFloorGrad = ctx.createLinearGradient(0, doorY + doorH, 0, 720);
    lightFloorGrad.addColorStop(0, `rgba(255, 235, 175, ${(0.34 * openRatio).toFixed(3)})`);
    lightFloorGrad.addColorStop(0.55, `rgba(255, 215, 130, ${(0.13 * openRatio).toFixed(3)})`);
    lightFloorGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = lightFloorGrad;
    ctx.fill(beamFloor);
    ctx.restore();
  }

  // 2. 3D Armirani okvir vrata s dubinom špaleta i hidrauličnim vodilicama (dno točno na podu y = 655!)
  ctx.fillStyle = '#252a34';
  ctx.fillRect(doorX - 16, doorY - 18, doorW + 32, doorH + 18);
  ctx.strokeStyle = '#0d0f14';
  ctx.lineWidth = 3;
  ctx.strokeRect(doorX - 16, doorY - 18, doorW + 32, doorH + 18);
  // Metalni prag vrata u ravnini s podom
  ctx.fillStyle = '#3a414e';
  ctx.fillRect(doorX - 16, doorY + doorH - 2, doorW + 32, 6);
  ctx.fillStyle = '#0e1015';
  ctx.fillRect(doorX - 16, doorY + doorH + 4, doorW + 32, 2);
  // Gornja kutija mehanizma roletne
  ctx.fillStyle = '#1b1f27';
  ctx.fillRect(doorX - 12, doorY - 26, doorW + 24, 18);
  ctx.strokeStyle = '#3b4250';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(doorX - 12, doorY - 26, doorW + 24, 18);

  // Unutrašnjost vrata: hodnik u mraku ili osvijetljen s 3D dubinom zida i poda
  ctx.save();
  ctx.beginPath();
  ctx.rect(doorX, doorY, doorW, doorH);
  ctx.clip();

  if (lightOn && !state.powerOut && doorAnim < 0.98) {
    const hallG = ctx.createLinearGradient(0, doorY, 0, doorY + doorH);
    hallG.addColorStop(0, '#141820');
    hallG.addColorStop(0.48, '#323947');
    hallG.addColorStop(0.82, '#222732');
    hallG.addColorStop(1, '#12151c');
    ctx.fillStyle = hallG;
    ctx.fillRect(doorX, doorY, doorW, doorH);
    // Perspektivni pod i zid hodnika iza vrata
    ctx.fillStyle = '#191d26';
    ctx.beginPath();
    ctx.moveTo(doorX, doorY + doorH);
    ctx.lineTo(doorX + doorW, doorY + doorH);
    ctx.lineTo(doorX + doorW - 32, doorY + doorH - 95);
    ctx.lineTo(doorX + 32, doorY + doorH - 95);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.48)';
    ctx.lineWidth = 1.5;
    for (let hl = 1; hl <= 4; hl++) {
      const hy = doorY + doorH - hl * 22;
      ctx.beginPath();
      ctx.moveTo(doorX, hy);
      ctx.lineTo(doorX + doorW, hy);
      ctx.stroke();
    }
    // Blagi stožasti odsjaj hodničke lampe odozgo (bez žute crte preko vrata)
    const bulbGlow = ctx.createRadialGradient(doorX + doorW / 2, doorY + 45, 10, doorX + doorW / 2, doorY + 180, 260);
    bulbGlow.addColorStop(0, 'rgba(255, 232, 175, 0.16)');
    bulbGlow.addColorStop(0.55, 'rgba(180, 195, 220, 0.05)');
    bulbGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bulbGlow;
    ctx.fillRect(doorX, doorY, doorW, doorH);
    // Tamni spoj poda i zida u hodniku
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.fillRect(doorX + 32, doorY + doorH - 98, doorW - 64, 5);
  } else {
    const darkG = ctx.createLinearGradient(0, doorY, 0, doorY + doorH);
    darkG.addColorStop(0, '#030406');
    darkG.addColorStop(1, '#090b10');
    ctx.fillStyle = darkG;
    ctx.fillRect(doorX, doorY, doorW, doorH);
  }

  // 3D dubina betonskog špaleta (unutarnji zid prolaza)
  if (isLeft) {
    const jg = ctx.createLinearGradient(doorX + doorW - 36, 0, doorX + doorW, 0);
    jg.addColorStop(0, 'rgba(0,0,0,0)');
    jg.addColorStop(1, 'rgba(0,0,0,0.8)');
    ctx.fillStyle = jg;
    ctx.fillRect(doorX + doorW - 36, doorY, 36, doorH);
  } else {
    const jg = ctx.createLinearGradient(doorX, 0, doorX + 36, 0);
    jg.addColorStop(0, 'rgba(0,0,0,0.8)');
    jg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = jg;
    ctx.fillRect(doorX, doorY, 36, doorH);
  }

  // Sloj 2 (Dex kontinuirani video u lijevim vratima — ispred pozadine, iza metalnih vrata DOOR!)
  if (isLeft && state.entities.omco.sprinting && !state.powerOut) {
    const p = Math.min(1.0, state.entities.omco.sprintTimer / 2.25);
    const alarmA = 0.14 + 0.22 * Math.abs(Math.sin(state.entities.omco.sprintTimer * 24));
    ctx.fillStyle = `rgba(255, 25, 25, ${alarmA})`;
    ctx.fillRect(doorX, doorY, doorW, doorH);
    if (!state.cleanView || state.devShowChars) {
      if (state.activePreset === 'max471') {
        const cfg = DEX_OFFICE_VIDEO_CONFIG;
        const drawH = 1280 * cfg.scale;
        const drawW = 720 * cfg.scale;
        dexOfficeChromaVideo.sync(true, Boolean(state.cleanView));
        dexOfficeChromaVideo.drawTinted(
          ctx,
          cfg.offsetX,
          cfg.offsetY,
          drawW,
          drawH,
          0.84,
          1.16,
          `rgba(255, 32, 24, ${(cfg.tintAlpha * (0.65 + 0.35 * Math.abs(Math.sin(state.entities.omco.sprintTimer * 24)))).toFixed(3)})`
        );
      } else if (p >= 0.78) {
        const doorProg = (p - 0.78) / 0.22;
        const lungeScale = 1.65 + doorProg * 1.45;
        const lungeX = doorX + doorW * (0.95 - doorProg * 0.45);
        const lungeY = doorY + doorH * 0.56 + Math.sin(state.entities.omco.sprintTimer * 36) * 10;
        ctx.save();
        renderFoxyFrame(ctx, getCharById('omco'), lungeX, lungeY, lungeScale, state.entities.omco.sprintTimer * 38, false);
        ctx.restore();
      }
    }
  }

  // Ako je upaljeno svjetlo i streamer je pred vratima – prikaži realistični model na ulazu!
  if (lightOn && !state.powerOut && (!state.cleanView || state.devShowChars)) {
    const doorIsClosed = isLeft
      ? state.leftDoorClosed
      : state.rightDoorClosed;

    if (!doorIsClosed) {
      if (isLeft && state.entities.baka.loc === 'LEFT_DOOR') {
        drawFullBodyAnimatronic(ctx, getCharById('baka'), doorX + 110, doorY + doorH - 25, 410, 'door', 1.0);

        ctx.fillStyle = '#ff4444';
        ctx.font = 'bold 15px Courier New';
        ctx.textAlign = 'center';
        ctx.fillText('"OTVARAJ, IDE GAS!"', doorX + 110, doorY + 80);
      }

      if (!isLeft && (state.entities.choda.loc === 'RIGHT_DOOR' || state.entities.mudja.loc === 'RIGHT_DOOR')) {
        const chId = state.entities.mudja.loc === 'RIGHT_DOOR' ? 'mudja' : 'choda';
        drawFullBodyAnimatronic(ctx, getCharById(chId), doorX + 110, doorY + doorH - 25, 410, 'door', 1.0);
      }
    }
  }

  // 3. TEŠKA ARMIRANA METALNA ROLETNA (spušta se od vrha prema dnu)
  if (doorAnim > 0) {
    const currentH = doorH * doorAnim;
    const dGrad = ctx.createLinearGradient(doorX, 0, doorX + doorW, 0);
    dGrad.addColorStop(0, '#363b44');
    dGrad.addColorStop(0.25, '#59616e');
    dGrad.addColorStop(0.55, '#474e59');
    dGrad.addColorStop(1, '#2b3038');
    ctx.fillStyle = dGrad;
    ctx.fillRect(doorX, doorY, doorW, currentH);

    // Rebra i zakovice čelične roletne
    for (let y = doorY + 26; y < doorY + currentH - 26; y += 30) {
      ctx.fillStyle = '#20242b';
      ctx.fillRect(doorX, y, doorW, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(doorX, y + 4, doorW, 2);
      ctx.fillStyle = '#262b33';
      ctx.beginPath();
      ctx.arc(doorX + 12, y - 12, 2.5, 0, Math.PI * 2);
      ctx.arc(doorX + doorW - 12, y - 12, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Dijagonalne crno-žute trake upozorenja na dnu roletne
    const stripY = doorY + currentH - 26;
    ctx.fillStyle = '#f2c200';
    ctx.fillRect(doorX, stripY, doorW, 26);
    ctx.fillStyle = '#151515';
    for (let sx = doorX - 26; sx < doorX + doorW + 26; sx += 30) {
      ctx.beginPath();
      ctx.moveTo(sx, stripY + 26);
      ctx.lineTo(sx + 15, stripY + 26);
      ctx.lineTo(sx + 28, stripY);
      ctx.lineTo(sx + 13, stripY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#0e1014';
    ctx.fillRect(doorX, stripY - 3, doorW, 3);
  }
  ctx.restore();

  // Čelični okvir vrata s unutarnjom sjenom
  ctx.strokeStyle = '#333945';
  ctx.lineWidth = 10;
  ctx.strokeRect(doorX, doorY, doorW, doorH);
  ctx.strokeStyle = '#111419';
  ctx.lineWidth = 2;
  ctx.strokeRect(doorX + 4, doorY + 4, doorW - 8, doorH - 8);

  // 4. 3D UREDNI PROZOR S DUBOKIM OKVIROM, VENECIJANERIMA I ODSJAJEM
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(winX - 6, winY - 4, winW + 20, winH + 22);
  ctx.fillStyle = '#242933';
  ctx.fillRect(winX - 10, winY - 10, winW + 20, winH + 20);
  ctx.strokeStyle = '#0e1016';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(winX - 10, winY - 10, winW + 20, winH + 20);
  // Donja prozorska klupčica u 3D
  ctx.fillStyle = '#3c4350';
  ctx.fillRect(winX - 14, winY + winH + 6, winW + 28, 9);
  ctx.fillStyle = '#191d24';
  ctx.fillRect(winX - 14, winY + winH + 15, winW + 28, 4);

  ctx.save();
  ctx.beginPath();
  ctx.rect(winX, winY, winW, winH);
  ctx.clip();

  const wBg = ctx.createLinearGradient(0, winY, 0, winY + winH);
  if (lightOn && !state.powerOut) {
    wBg.addColorStop(0, '#1f2530');
    wBg.addColorStop(1, '#313947');
  } else {
    wBg.addColorStop(0, '#050609');
    wBg.addColorStop(1, '#0b0d14');
  }
  ctx.fillStyle = wBg;
  ctx.fillRect(winX, winY, winW, winH);

  // Efekt sprinta kroz lijevi prozor dok Omčo / Foxy juri hodnikom prema vratima!
  if (isLeft && state.entities.omco.sprinting) {
    const tS = state.entities.omco.sprintTimer;
    const p = Math.min(1.0, tS / 2.25);
    const flashAlpha = 0.24 + 0.34 * Math.abs(Math.sin(tS * 24));
    const redGlow = ctx.createLinearGradient(winX + winW, winY, winX, winY + winH);
    redGlow.addColorStop(0, `rgba(255, 45, 25, ${flashAlpha + 0.15})`);
    redGlow.addColorStop(1, `rgba(120, 8, 8, ${flashAlpha})`);
    ctx.fillStyle = redGlow;
    ctx.fillRect(winX, winY, winW, winH);

    // Linije brzine preko stakla prozora
    ctx.strokeStyle = 'rgba(255, 200, 170, 0.22)';
    ctx.lineWidth = 1.5;
    for (let sl = 0; sl < 5; sl++) {
      const sy = winY + 35 + sl * 42;
      const sx = winX + ((1 - ((tS * 5.2 + sl * 0.23) % 1)) * (winW + 50)) - 25;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 38, sy + 4);
      ctx.stroke();
    }

    // Sloj 2 (isti kontinuirani Dex video u otvoru prozora — zid između prozora i vrata ga prirodno sakrije!)
    if (state.activePreset === 'max471') {
      const cfg = DEX_OFFICE_VIDEO_CONFIG;
      const drawH = 1280 * cfg.scale;
      const drawW = 720 * cfg.scale;
      ctx.save();
      ctx.beginPath();
      ctx.rect(winX, winY, winW, winH);
      ctx.clip();
      dexOfficeChromaVideo.sync(true, Boolean(state.cleanView));
      dexOfficeChromaVideo.drawTinted(
        ctx,
        cfg.offsetX,
        cfg.offsetY,
        drawW,
        drawH,
        0.84,
        1.16,
        `rgba(255, 32, 24, ${(cfg.tintAlpha * (0.65 + 0.35 * Math.abs(Math.sin(tS * 24)))).toFixed(3)})`
      );
      ctx.restore();
    } else if (p >= 0.48 && p <= 0.94) {
      const winProg = Math.min(1, (p - 0.48) / 0.44);
      const runPhase = tS * 34;
      const silX = (winX + winW + 54) - winProg * (winW + 118);
      const bobY = Math.abs(Math.sin(runPhase)) * 9;
      const silY = winY + 126 - bobY;
      const omcoCh = getCharById('omco');
      // 2 motion-blur duha iza trkača
      for (let tr = 2; tr >= 1; tr--) {
        ctx.save();
        ctx.globalAlpha = 0.28 / tr;
        drawFoxySilhouette(ctx, silX + tr * 19, silY + tr * 2, 46, runPhase - tr * 0.55, omcoCh, true);
        ctx.restore();
      }
      drawFoxySilhouette(ctx, silX, silY, 46, runPhase, omcoCh, false);
    }
  }

  // Portret lika koji viri kroz prozor kad je upaljeno svjetlo
  // Prikaz karaktera na prozoru kada su vrata ZATVORENA
  if (lightOn && !state.powerOut && (!state.cleanView || state.devShowChars)) {

    if (isLeft && state.entities.baka.loc === 'LEFT_DOOR') {
      drawRealisticWindowCharacter(
        ctx,
        getCharById('baka'),
        winX, winY, winW, winH,
        true
      );
    }

    if (!isLeft && (
      state.entities.choda.loc === 'RIGHT_DOOR' ||
      state.entities.mudja.loc === 'RIGHT_DOOR'
    )) {
      const chId = state.entities.mudja.loc === 'RIGHT_DOOR'
        ? 'mudja'
        : 'choda';

      drawRealisticWindowCharacter(
        ctx,
        getCharById(chId),
        winX, winY, winW, winH,
        false
      );
    }
  }

  // Podignuti metalni venecijaneri na vrhu prozora
  for (let bl = 0; bl < 4; bl++) {
    ctx.fillStyle = bl % 2 === 0 ? '#2b313c' : '#1e232c';
    ctx.fillRect(winX, winY + bl * 6, winW, 5);
  }
  // Dijagonalni stakleni odsjaj na prozoru
  ctx.fillStyle = 'rgba(210, 235, 255, 0.065)';
  ctx.beginPath();
  ctx.moveTo(winX + 18, winY);
  ctx.lineTo(winX + 54, winY);
  ctx.lineTo(winX + 22, winY + winH);
  ctx.lineTo(winX - 14, winY + winH);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#323845';
  ctx.lineWidth = 8;
  ctx.strokeRect(winX, winY, winW, winH);

  // 5. 3D INDUSTRIJSKI KONTROLNI PANEL (TOČNO NA HITBOXU panelX: 45/1705, panelY: 290!)
  // Metalna cijev kabela koja vodi od panela prema stropu
  ctx.fillStyle = '#2b313a';
  ctx.fillRect(panelX + 25, 92, 8, panelY - 92);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(panelX + 27, 92, 2, panelY - 92);

  // Kućište kontrolne kutije s 3D sjenom i rubom
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(panelX + 4, panelY + 5, 58, 155);
  const pBoxG = ctx.createLinearGradient(panelX, panelY, panelX + 58, panelY + 155);
  pBoxG.addColorStop(0, '#323742');
  pBoxG.addColorStop(1, '#191c22');
  ctx.fillStyle = pBoxG;
  ctx.beginPath();
  ctx.roundRect(panelX, panelY, 58, 155, 5);
  ctx.fill();
  ctx.strokeStyle = '#576070';
  ctx.lineWidth = 2;
  ctx.stroke();
  // 4 vijka na kutovima kontrolne kutije
  ctx.fillStyle = '#788292';
  [[panelX + 6, panelY + 6], [panelX + 52, panelY + 6], [panelX + 6, panelY + 149], [panelX + 52, panelY + 149]].forEach(([vx, vy]) => {
    ctx.beginPath();
    ctx.arc(vx, vy, 2, 0, Math.PI * 2);
    ctx.fill();
  });

  // Gumb DOOR (hitbox: panelX..panelX+58, y: 304..356)
  const doorClosed = isLeft ? state.leftDoorClosed : state.rightDoorClosed;
  ctx.save();
  ctx.fillStyle = '#0d0f13';
  ctx.fillRect(panelX + 7, panelY + 12, 44, 56);
  const dBtnG = ctx.createLinearGradient(0, panelY + 14, 0, panelY + 66);
  if (doorClosed) {
    dBtnG.addColorStop(0, '#38eb64');
    dBtnG.addColorStop(1, '#178a34');
    ctx.shadowColor = '#22ee55';
    ctx.shadowBlur = 14;
  } else {
    dBtnG.addColorStop(0, '#eb3636');
    dBtnG.addColorStop(1, '#8c1414');
    ctx.shadowColor = '#ff2222';
    ctx.shadowBlur = 10;
  }
  ctx.fillStyle = dBtnG;
  ctx.beginPath();
  ctx.roundRect(panelX + 9, panelY + 14, 40, 52, 4);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(panelX + 10, panelY + 15, 38, 50);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px Courier New';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DOOR', panelX + 29, panelY + 41);

  // Gumb LIGHT (hitbox: panelX..panelX+58, y: 374..426)
  ctx.save();
  ctx.fillStyle = '#0d0f13';
  ctx.fillRect(panelX + 7, panelY + 82, 44, 56);
  const lBtnG = ctx.createLinearGradient(0, panelY + 84, 0, panelY + 136);
  if (lightOn) {
    lBtnG.addColorStop(0, '#fff480');
    lBtnG.addColorStop(1, '#d4a818');
    ctx.shadowColor = '#ffea55';
    ctx.shadowBlur = 16;
  } else {
    lBtnG.addColorStop(0, '#5a6374');
    lBtnG.addColorStop(1, '#323844');
  }
  ctx.fillStyle = lBtnG;
  ctx.beginPath();
  ctx.roundRect(panelX + 9, panelY + 84, 40, 52, 4);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(panelX + 10, panelY + 85, 38, 50);
  ctx.fillStyle = lightOn ? '#111111' : '#eef2f6';
  ctx.font = 'bold 11px Courier New';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('LIGHT', panelX + 29, panelY + 111);
}

// ============================================================================
// 3D VENTILACIJSKA REŠETKA + OBRANA SVJETILJKOM U UREDU (BOKILE - MANGLE TIP)
// ============================================================================
const OFFICE_VENT_RECT = { x: 1102, y: 102, w: 154, h: 168 };
const OFFICE_VENT_BTN = { x: 1110, y: 277, w: 138, h: 28 };

function isPointInOfficeVentZone(worldX, worldY, pad = 0) {
  const v = OFFICE_VENT_RECT;
  const b = OFFICE_VENT_BTN;
  const inGrate = worldX >= v.x - pad && worldX <= v.x + v.w + pad && worldY >= v.y - pad && worldY <= v.y + v.h + pad;
  const inBtn = worldX >= b.x - pad && worldX <= b.x + b.w + pad && worldY >= b.y - pad && worldY <= b.y + b.h + pad;
  return inGrate || inBtn;
}

function drawOfficeVentAndFlashlight(ctx, now) {
  const v = OFFICE_VENT_RECT;
  const btn = OFFICE_VENT_BTN;
  const b = state.entities.bokile || createInitialBokileState();
  const flashOn = Boolean(state.ventFlashlightOn && !state.powerOut);
  const showBokile = (!state.cleanView || state.devShowChars) && (b.phase === 2 || b.retreating);

  // 1. Vertikalni 3D limeni HVAC kanal koji povezuje stropni kanal (y:24) s ventilacijskom rešetkom
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.fillRect(v.x + 12, 24, v.w - 14, v.y - 24);
  const ductG = ctx.createLinearGradient(v.x + 8, 0, v.x + v.w - 8, 0);
  ductG.addColorStop(0, '#1b2029');
  ductG.addColorStop(0.28, '#303846');
  ductG.addColorStop(0.68, '#232934');
  ductG.addColorStop(1, '#12151b');
  ctx.fillStyle = ductG;
  ctx.fillRect(v.x + 10, 24, v.w - 20, v.y - 24);
  ctx.strokeStyle = '#0b0d12';
  ctx.lineWidth = 2;
  ctx.strokeRect(v.x + 10, 24, v.w - 20, v.y - 24);
  // Spojna prirubnica (flange) i zakovice na cijevi
  ctx.fillStyle = '#3a4352';
  ctx.fillRect(v.x + 4, 60, v.w - 8, 9);
  ctx.fillStyle = '#12151c';
  ctx.fillRect(v.x + 4, 69, v.w - 8, 3);
  ctx.restore();

  // 2. Masivni 3D čelični okvir ventilacijskog otvora sa sjenom i vijcima
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.62)';
  ctx.fillRect(v.x - 6, v.y - 4, v.w + 18, v.h + 18);
  const frameG = ctx.createLinearGradient(v.x - 10, v.y - 10, v.x + v.w + 10, v.y + v.h + 10);
  frameG.addColorStop(0, '#3e4654');
  frameG.addColorStop(0.5, '#272d38');
  frameG.addColorStop(1, '#161a22');
  ctx.fillStyle = frameG;
  ctx.fillRect(v.x - 10, v.y - 10, v.w + 20, v.h + 20);
  ctx.strokeStyle = '#0c0e13';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(v.x - 10, v.y - 10, v.w + 20, v.h + 20);
  // 4 kutna vijka okvira
  ctx.fillStyle = '#6f7a8c';
  [
    [v.x - 5, v.y - 5], [v.x + v.w + 5, v.y - 5],
    [v.x - 5, v.y + v.h + 5], [v.x + v.w + 5, v.y + v.h + 5]
  ].forEach(([bx, by]) => {
    ctx.beginPath();
    ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
    ctx.fill();
  });
  // Mala pločica "VENT-02" na gornjem rubu okvira
  ctx.fillStyle = '#111419';
  ctx.fillRect(v.x + v.w / 2 - 34, v.y - 9, 68, 9);
  ctx.fillStyle = '#d9a938';
  ctx.font = 'bold 8px Courier New';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VENT-02', v.x + v.w / 2, v.y - 4.5);
  ctx.restore();

  // 3. UNUTRAŠNJOST VENTILACIJSKOG TUNELA (CLIPPED)
  ctx.save();
  ctx.beginPath();
  ctx.rect(v.x, v.y, v.w, v.h);
  ctx.clip();

  const cx = v.x + v.w / 2;
  const cy = v.y + v.h / 2;

  if (flashOn) {
    // Osvijetljena unutrašnjost 3D limenog tunela pod snopom svjetiljke
    const innerG = ctx.createRadialGradient(cx, cy - 6, 8, cx, cy, v.w * 0.88);
    innerG.addColorStop(0, '#5a687c');
    innerG.addColorStop(0.42, '#283140');
    innerG.addColorStop(0.82, '#11161f');
    innerG.addColorStop(1, '#06080d');
    ctx.fillStyle = innerG;
    ctx.fillRect(v.x, v.y, v.w, v.h);

    // 3D perspektivni zidovi cijevi koji se sužavaju u dubinu
    const insetX = 36;
    const insetY = 38;
    ctx.strokeStyle = 'rgba(180, 210, 240, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(v.x, v.y); ctx.lineTo(v.x + insetX, v.y + insetY);
    ctx.moveTo(v.x + v.w, v.y); ctx.lineTo(v.x + v.w - insetX, v.y + insetY);
    ctx.moveTo(v.x, v.y + v.h); ctx.lineTo(v.x + insetX, v.y + v.h - insetY);
    ctx.moveTo(v.x + v.w, v.y + v.h); ctx.lineTo(v.x + v.w - insetX, v.y + v.h - insetY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150, 185, 220, 0.22)';
    ctx.strokeRect(v.x + insetX, v.y + insetY, v.w - insetX * 2, v.h - insetY * 2);
    ctx.fillStyle = '#04060a';
    ctx.fillRect(v.x + insetX + 1, v.y + insetY + 1, v.w - insetX * 2 - 2, v.h - insetY * 2 - 2);
  } else {
    // Mrak u ventilaciji kad je svjetiljka ugašena
    const darkG = ctx.createLinearGradient(v.x, v.y, v.x, v.y + v.h);
    darkG.addColorStop(0, '#020305');
    darkG.addColorStop(1, '#06080d');
    ctx.fillStyle = darkG;
    ctx.fillRect(v.x, v.y, v.w, v.h);
  }

  // 4. BOKILE U VENTILACIJI (Faza 2 ili povlačenje)
  if (showBokile) {
    const retreatProg = b.retreating
      ? Math.min(1, b.retreatTimer / Math.max(0.05, BOKILE_VENT_CONFIG.retreatDuration))
      : 0;

    if (flashOn) {
      // OSVIJETLJEN SVJETILJKOM: statični prozirni PNG + disanje (scaleY) + mikro-trzaj + povlačenje
      const breatheScaleY = 1.0 + Math.sin(now * 0.0034) * 0.032;
      const flashRatio = b.retreating
        ? 1.0
        : Math.min(1, (b.flashHeldTime || 0) / Math.max(0.1, BOKILE_VENT_CONFIG.flashDurationToRepel));
      const recoilJitterX = (!b.retreating && flashRatio > 0.1) ? (Math.random() - 0.5) * (2.5 + flashRatio * 5.0) : 0;
      const recoilJitterY = (!b.retreating && flashRatio > 0.1) ? (Math.random() - 0.5) * (1.8 + flashRatio * 3.5) : 0;

      // Pri povlačenju: glatko smanji scale i brightness prema 0!
      const retreatScale = 1.0 - retreatProg * 0.88;
      const brightnessVal = Math.max(0.0, (1.08 + flashRatio * 0.18) * (1.0 - retreatProg));
      const alphaVal = Math.max(0.0, 1.0 - Math.pow(retreatProg, 1.6));

      ctx.save();
      ctx.globalAlpha = alphaVal;
      ctx.translate(
        cx + (b.twitchOx || 0) + recoilJitterX,
        v.y + v.h * 0.56 + (b.twitchOy || 0) + recoilJitterY - retreatProg * 14
      );
      ctx.rotate((b.twitchRot || 0) + (flashRatio > 0.35 && !b.retreating ? Math.sin(now * 0.06) * 0.03 : 0));
      ctx.scale(retreatScale, retreatScale * breatheScaleY);

      if (bokileVentImage && bokileVentImage.complete && bokileVentImage.naturalWidth > 0) {
        const aspect = bokileVentImage.naturalWidth / bokileVentImage.naturalHeight;
        const drawH = v.h * 1.18;
        const drawW = drawH * aspect;
        ctx.filter = `brightness(${brightnessVal.toFixed(2)}) contrast(1.12)`;
        ctx.drawImage(bokileVentImage, -drawW / 2, -drawH * 0.48, drawW, drawH);
        ctx.filter = 'none';
      } else {
        // Sigurnosni fallback dok se PNG još učitava
        ctx.fillStyle = `rgba(94, 201, 59, ${brightnessVal.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(0, -10, 34, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Hladni svjetlosni odsjaj svjetiljke na zraku/prašini u cijevi
      const beamInner = ctx.createRadialGradient(cx, cy - 10, 4, cx, cy, v.w * 0.72);
      beamInner.addColorStop(0, 'rgba(235, 248, 255, 0.24)');
      beamInner.addColorStop(0.55, 'rgba(185, 225, 255, 0.08)');
      beamInner.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = beamInner;
      ctx.fillRect(v.x, v.y, v.w, v.h);
    } else if (!b.retreating) {
      // SVJETILJKA UGAŠENA: samo jedva primjetne bijele točkice očiju u dubokom mraku
      const flicker = 0.13 + 0.07 * Math.sin(now * 0.0055);
      const blinkOff = Math.sin(now * 0.0019) > 0.96;
      if (!blinkOff) {
        const eyeY = v.y + v.h * 0.43 + (b.twitchOy || 0) * 0.5;
        const eyeSpread = 12;
        [cx - eyeSpread, cx + eyeSpread].forEach((ex) => {
          const eg = ctx.createRadialGradient(ex, eyeY, 0.5, ex, eyeY, 6.5);
          eg.addColorStop(0, `rgba(255, 255, 255, ${(flicker * 1.45).toFixed(3)})`);
          eg.addColorStop(0.45, `rgba(210, 235, 255, ${(flicker * 0.55).toFixed(3)})`);
          eg.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = eg;
          ctx.beginPath();
          ctx.arc(ex, eyeY, 6.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(255, 255, 255, ${(flicker * 1.6).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(ex, eyeY, 1.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }
    }
  } else if (flashOn) {
    // Prazna osvijetljena cijev: sitne čestice prašine u snopu svjetiljke
    ctx.fillStyle = 'rgba(220, 240, 255, 0.28)';
    for (let d = 0; d < 7; d++) {
      const dx = v.x + 20 + ((d * 29 + now * 0.012) % (v.w - 40));
      const dy = v.y + 18 + ((d * 41 + Math.sin(now * 0.002 + d) * 14 + v.h) % (v.h - 36));
      ctx.fillRect(dx, dy, 1.8, 1.8);
    }
  }

  // 5. METALNE REŠETKE / LAMELE ISPRED BOKILEA (daju pravi 3D efekt dubine)
  const slatCount = 7;
  const slatStep = v.h / (slatCount + 1);
  for (let sI = 1; sI <= slatCount; sI++) {
    const sy = v.y + sI * slatStep;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(v.x, sy + 2.5, v.w, 4.5);
    ctx.fillStyle = flashOn ? '#505b6d' : '#202630';
    ctx.fillRect(v.x, sy, v.w, 3.2);
    ctx.fillStyle = flashOn ? 'rgba(225, 242, 255, 0.45)' : 'rgba(130, 150, 175, 0.14)';
    ctx.fillRect(v.x, sy, v.w, 1);
  }
  // Središnja vertikalna prečka rešetke
  ctx.fillStyle = flashOn ? '#3f4857' : '#1b2029';
  ctx.fillRect(cx - 2.5, v.y, 5, v.h);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(cx + 2.5, v.y, 2, v.h);

  // Unutarnja dubinska vinjeta otvora
  const holeVig = ctx.createRadialGradient(cx, cy, v.w * 0.24, cx, cy, v.w * 0.72);
  holeVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  holeVig.addColorStop(1, flashOn ? 'rgba(0, 0, 0, 0.42)' : 'rgba(0, 0, 0, 0.85)');
  ctx.fillStyle = holeVig;
  ctx.fillRect(v.x, v.y, v.w, v.h);
  ctx.restore();

  // 6. Volumetrijski snop svjetiljke izvana kad igrač drži svjetiljku
  if (flashOn) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const outerBeam = ctx.createRadialGradient(cx, cy, 18, cx, cy, 145);
    outerBeam.addColorStop(0, 'rgba(215, 242, 255, 0.26)');
    outerBeam.addColorStop(0.55, 'rgba(160, 210, 255, 0.10)');
    outerBeam.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = outerBeam;
    ctx.fillRect(v.x - 65, v.y - 55, v.w + 130, v.h + 115);
    ctx.restore();
  }

  // Traka napretka tjeranja na donjem rubu rešetke dok svijetliš Bokileu
  if (flashOn && b.phase === 2 && !b.retreating && b.flashHeldTime > 0.02) {
    const p = Math.min(1, b.flashHeldTime / Math.max(0.1, BOKILE_VENT_CONFIG.flashDurationToRepel));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
    ctx.fillRect(v.x + 6, v.y + v.h - 10, v.w - 12, 6);
    ctx.fillStyle = p > 0.75 ? '#33ff77' : '#ffe45e';
    ctx.fillRect(v.x + 7, v.y + v.h - 9, (v.w - 14) * p, 4);
  }

  // 7. INTERAKTIVNI 3D PREKIDAČ SVJETILJKE ISPOD REŠETKE (DRŽI KLIK ILI TIPKU F)
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
  ctx.fillRect(btn.x + 2, btn.y + 3, btn.w, btn.h);
  const swG = ctx.createLinearGradient(btn.x, btn.y, btn.x, btn.y + btn.h);
  if (flashOn) {
    swG.addColorStop(0, '#fff488');
    swG.addColorStop(1, '#d9a91e');
    ctx.shadowColor = '#ffea66';
    ctx.shadowBlur = 14;
  } else {
    swG.addColorStop(0, '#3b4454');
    swG.addColorStop(1, '#202630');
  }
  ctx.fillStyle = swG;
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 4);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = flashOn ? '#fff8b5' : '#657287';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 4);
  ctx.stroke();

  ctx.fillStyle = flashOn ? '#111216' : '#eef4fc';
  ctx.font = 'bold 11px Courier New';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(flashOn ? '🔦 SVIJETLI...' : '🔦 SVJETILJKA [F]', btn.x + btn.w / 2, btn.y + btn.h / 2 + 0.5);
}

