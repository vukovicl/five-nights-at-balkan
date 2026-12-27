/**
 * js/06-animatronics-3d.js — Realistično 3D renderiranje cijelog tijela animatronika u prostorijama
 */
// ============================================================================
// 3D PERSPEKTIVNE PROSTORIJE (SVIH 11 KAMERA)
// ============================================================================


// ============================================================================
// REALISTIČNO 3D RENDERIRANJE CIJELOG TIJELA ANIMATRONIKA U SOBAMA
// ============================================================================

function drawFullBodyAnimatronic(ctx, charCfg, groundX, groundY, totalHeight, pose = 'room', ambient = 1.0) {
  const H = totalHeight;
  const X = groundX;
  const Y = groundY;
  const now = Date.now();
  const amb = Math.max(0.45, Math.min(1.15, ambient || 1.0));
  const breath = Math.sin(now * 0.0024 + groundX * 0.03) * (H * 0.004);

  ctx.save();

  // 1. REALISTIČNA 3D KONTAKTNA SJENA NA PODU (meka ambijentalna + oštrija sjena pod stopalima)
  const shG = ctx.createRadialGradient(X, Y, H * 0.03, X, Y, H * 0.26);
  shG.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
  shG.addColorStop(0.55, 'rgba(0, 0, 0, 0.46)');
  shG.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = shG;
  ctx.beginPath();
  ctx.ellipse(X, Y, H * 0.26, H * 0.075, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ako postoji realistična slika cijelog tijela bez zelene pozadine (Max471 preset)
  if (charCfg && charCfg.fullBodyImg && charCfg.fullBodyImg.complete && charCfg.fullBodyImg.naturalWidth > 0) {
    const img = charCfg.fullBodyImg;
    const drawH = H * 1.06;
    const drawW = drawH * (img.naturalWidth / img.naturalHeight);
    ctx.save();
    if (amb < 0.98) {
      ctx.filter = `brightness(${Math.max(0.45, amb).toFixed(2)}) contrast(1.06)`;
    }
    ctx.drawImage(img, X - drawW / 2, Y - drawH + H * 0.03 + breath * 0.6, drawW, drawH);
    ctx.restore();
    ctx.restore();
    return;
  }

  // Dimenzije tijela u prirodnim FNaF animatronik proporcijama
  const legH = H * 0.40;
  const hipSep = H * 0.088;
  const pelvisY = Y - legH + breath * 0.35;
  const torsoH = H * 0.32;
  const chestW = H * 0.26;
  const chestY = pelvisY - torsoH * 0.52 + breath;
  const shoulderY = pelvisY - torsoH * 0.95 + breath;
  const neckH = H * 0.055;
  const headR = H * 0.138;
  const headY = shoulderY - neckH - headR * 0.80;

  // 3D Paleta boja prilagođena ambijentalnom svjetlu prostorije
  const suitBase = charCfg.color || '#aa5522';
  const ambShift = Math.round((amb - 1.0) * 65);
  const suitHi = shadeHex(suitBase, 38 + ambShift);
  const suitMid = shadeHex(suitBase, ambShift);
  const suitLo = shadeHex(suitBase, -46 + ambShift);
  const suitDeep = shadeHex(suitBase, -78 + ambShift);
  const darkMetal = '#1b1f26';
  const jointMetal = '#6d7786';
  const lineW = Math.max(1.1, H * 0.008);

  // Pomoćnik za 3D cilindrični gradijent dijelova odijela
  const cylGrad = (x0, x1) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, suitLo);
    g.addColorStop(0.28, suitHi);
    g.addColorStop(0.65, suitMid);
    g.addColorStop(1, suitDeep);
    return g;
  };
  const metalGrad = (x0, x1) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#2a303a');
    g.addColorStop(0.35, '#9ea8b8');
    g.addColorStop(0.7, '#586170');
    g.addColorStop(1, '#1c2028');
    return g;
  };

  // Mikro-mehanički titraj glave
  const microTwitch = Math.sin(now * 0.0032 + groundX * 0.05) * 0.028 + (Math.sin(now * 0.019 + groundX) > 0.97 ? 0.06 : 0);

  // 2. 3D ANIMATRONIK NOGE, ENDOSKELET I STOPALA
  const drawAnimatronicLeg = (legX) => {
    const kneeY = Y - legH * 0.50 + breath * 0.15;
    const footY = Y - Math.max(3, H * 0.018);

    // Unutarnja čelična šipka endoskeleta (vidljiva u zglobovima)
    ctx.fillStyle = metalGrad(legX - H * 0.016, legX + H * 0.016);
    ctx.fillRect(legX - H * 0.014, pelvisY + 4, H * 0.028, footY - pelvisY - 4);

    // A. Metalno stopalo s 3 artikulirana prsta i metalnim kapicama
    ctx.fillStyle = darkMetal;
    ctx.beginPath();
    ctx.ellipse(legX, footY, H * 0.068, H * 0.025, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#090a0d';
    ctx.lineWidth = lineW;
    ctx.stroke();

    for (let t = -1; t <= 1; t++) {
      const tx = legX + t * (H * 0.038);
      const ty = footY + H * 0.006;
      const tg = ctx.createRadialGradient(tx - H * 0.005, ty - H * 0.006, 1, tx, ty, H * 0.019);
      tg.addColorStop(0, '#788394');
      tg.addColorStop(0.6, '#3a414d');
      tg.addColorStop(1, '#16191f');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(tx, ty, H * 0.017, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0c0d11';
      ctx.lineWidth = Math.max(0.8, lineW * 0.7);
      ctx.stroke();
    }

    // B. Potkoljenica (Omčo ima ogoljene metalne endoskelet noge, ostali 3D pliš/oklop!)
    if (charCfg.id === 'omco') {
      // Metalni hidraulični cilindri potkoljenice (Foxy stil)
      ctx.fillStyle = metalGrad(legX - H * 0.02, legX + H * 0.02);
      ctx.fillRect(legX - H * 0.018, kneeY + 4, H * 0.036, footY - kneeY - 10);
      ctx.strokeStyle = '#14171c';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(legX - H * 0.018, kneeY + 4, H * 0.036, footY - kneeY - 10);
      // Horizontalni prstenovi cijevi
      for (let r = 0.25; r <= 0.75; r += 0.25) {
        const ry = kneeY + (footY - kneeY) * r;
        ctx.fillStyle = '#252a32';
        ctx.fillRect(legX - H * 0.024, ry, H * 0.048, Math.max(2, H * 0.014));
      }
    } else {
      const sw = H * 0.076;
      ctx.fillStyle = cylGrad(legX - sw / 2, legX + sw / 2);
      ctx.beginPath();
      ctx.roundRect(legX - sw / 2, kneeY + H * 0.02, sw, footY - kneeY - H * 0.036, H * 0.02);
      ctx.fill();
      ctx.strokeStyle = '#0d0e12';
      ctx.lineWidth = lineW;
      ctx.stroke();
      // Suptilna linija šava oklopa
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(legX - sw * 0.45, kneeY + (footY - kneeY) * 0.52);
      ctx.lineTo(legX + sw * 0.45, kneeY + (footY - kneeY) * 0.52);
      ctx.stroke();
    }

    // Koljenski metalni zglob s vijkom
    const kg = ctx.createRadialGradient(legX - H * 0.007, kneeY - H * 0.007, 1, legX, kneeY, H * 0.027);
    kg.addColorStop(0, '#b5bfd0');
    kg.addColorStop(0.55, '#5b6473');
    kg.addColorStop(1, '#1d2129');
    ctx.fillStyle = kg;
    ctx.beginPath();
    ctx.arc(legX, kneeY, H * 0.026, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c0d11';
    ctx.lineWidth = lineW;
    ctx.stroke();
    ctx.fillStyle = '#20242c';
    ctx.beginPath();
    ctx.arc(legX, kneeY, H * 0.008, 0, Math.PI * 2);
    ctx.fill();

    // C. Natkoljenica (3D oklop prema zdjelici)
    const tw = H * 0.084;
    if (charCfg.id === 'omco') {
      // Smeđe gusarske kratke hlače (Foxy)
      const shG = ctx.createLinearGradient(legX - tw / 2, 0, legX + tw / 2, 0);
      shG.addColorStop(0, '#3a2214');
      shG.addColorStop(0.35, '#6e4228');
      shG.addColorStop(1, '#26140a');
      ctx.fillStyle = shG;
    } else {
      ctx.fillStyle = cylGrad(legX - tw / 2, legX + tw / 2);
    }
    ctx.beginPath();
    ctx.roundRect(legX - tw / 2, pelvisY + H * 0.024, tw, kneeY - pelvisY - H * 0.04, H * 0.024);
    ctx.fill();
    ctx.strokeStyle = '#0d0e12';
    ctx.lineWidth = lineW;
    ctx.stroke();
  };

  drawAnimatronicLeg(X - hipSep);
  drawAnimatronicLeg(X + hipSep);

  // 3. 3D ZDJELICA, HIDRAULIČNA KRALJEŽNICA I ŽICE
  const pelW = H * 0.19;
  const pelH = H * 0.068;
  const pelG = ctx.createLinearGradient(X - pelW / 2, 0, X + pelW / 2, 0);
  pelG.addColorStop(0, '#161920');
  pelG.addColorStop(0.32, '#3a414e');
  pelG.addColorStop(1, '#101217');
  ctx.fillStyle = pelG;
  ctx.beginPath();
  ctx.roundRect(X - pelW / 2, pelvisY - H * 0.01, pelW, pelH, H * 0.02);
  ctx.fill();
  ctx.strokeStyle = '#090a0d';
  ctx.lineWidth = lineW;
  ctx.stroke();

  // Čelična kralježnica i žice u struku
  ctx.fillStyle = metalGrad(X - H * 0.026, X + H * 0.026);
  ctx.fillRect(X - H * 0.026, pelvisY - torsoH * 0.24, H * 0.052, torsoH * 0.26);
  ctx.strokeStyle = '#cc2424';
  ctx.lineWidth = Math.max(1.2, H * 0.008);
  ctx.beginPath();
  ctx.moveTo(X - H * 0.052, pelvisY);
  ctx.quadraticCurveTo(X - H * 0.085, pelvisY - torsoH * 0.12, X - H * 0.022, pelvisY - torsoH * 0.22);
  ctx.stroke();
  ctx.strokeStyle = '#3268b8';
  ctx.beginPath();
  ctx.moveTo(X + H * 0.05, pelvisY);
  ctx.quadraticCurveTo(X + H * 0.075, pelvisY - torsoH * 0.1, X + H * 0.022, pelvisY - torsoH * 0.2);
  ctx.stroke();

  // 4. 3D PRSA I TORZO S AMBIJENTALNIM SJENČANJEM I DETALJIMA
  ctx.save();
  const tGrad = ctx.createRadialGradient(X - chestW * 0.18, chestY - torsoH * 0.18, chestW * 0.08, X, chestY, Math.max(chestW, torsoH) * 0.62);
  tGrad.addColorStop(0, suitHi);
  tGrad.addColorStop(0.5, suitMid);
  tGrad.addColorStop(0.86, suitLo);
  tGrad.addColorStop(1, suitDeep);
  ctx.fillStyle = tGrad;
  ctx.beginPath();
  ctx.ellipse(X, chestY, chestW * 0.52, torsoH * 0.49, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0b0c10';
  ctx.lineWidth = Math.max(1.6, lineW * 1.3);
  ctx.stroke();

  // Specifični detalji torza po liku
  if (charCfg.id === 'mudja') {
    const bG = ctx.createRadialGradient(X - chestW * 0.1, chestY, 2, X, chestY + torsoH * 0.06, chestW * 0.42);
    bG.addColorStop(0, shadeHex('#d49658', ambShift));
    bG.addColorStop(1, shadeHex('#8f5a2a', ambShift));
    ctx.fillStyle = bG;
    ctx.beginPath();
    ctx.ellipse(X, chestY + torsoH * 0.06, chestW * 0.36, torsoH * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Sjajni crni gumbi
    [0, torsoH * 0.14].forEach((offY) => {
      ctx.fillStyle = '#121318';
      ctx.beginPath();
      ctx.arc(X, chestY + offY, Math.max(2.2, H * 0.016), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.arc(X - 1, chestY + offY - 1, Math.max(0.8, H * 0.005), 0, Math.PI * 2);
      ctx.fill();
    });

    // Crna 3D leptir-mašna
    ctx.fillStyle = '#121317';
    ctx.beginPath();
    ctx.moveTo(X - H * 0.056, shoulderY + H * 0.028);
    ctx.lineTo(X + H * 0.056, shoulderY + H * 0.066);
    ctx.lineTo(X + H * 0.056, shoulderY + H * 0.028);
    ctx.lineTo(X - H * 0.056, shoulderY + H * 0.066);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#333842';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#252830';
    ctx.beginPath();
    ctx.arc(X, shoulderY + H * 0.047, Math.max(3, H * 0.018), 0, Math.PI * 2);
    ctx.fill();

  } else if (charCfg.id === 'baka') {
    const bG = ctx.createRadialGradient(X - chestW * 0.1, chestY, 2, X, chestY + torsoH * 0.06, chestW * 0.42);
    bG.addColorStop(0, shadeHex('#929be8', ambShift));
    bG.addColorStop(1, shadeHex('#535ba8', ambShift));
    ctx.fillStyle = bG;
    ctx.beginPath();
    ctx.ellipse(X, chestY + torsoH * 0.06, chestW * 0.36, torsoH * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Masivni 3D zlatni balkanski lanac i medaljon
    ctx.strokeStyle = '#996d08';
    ctx.lineWidth = Math.max(2.5, H * 0.018);
    ctx.beginPath();
    ctx.arc(X, shoulderY + H * 0.082, chestW * 0.33, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.strokeStyle = '#ffe158';
    ctx.lineWidth = Math.max(1.2, H * 0.008);
    ctx.beginPath();
    ctx.arc(X, shoulderY + H * 0.08, chestW * 0.32, 0.24, Math.PI - 0.24);
    ctx.stroke();
    const medG = ctx.createRadialGradient(X - 2, shoulderY + H * 0.155, 1, X, shoulderY + H * 0.16, Math.max(4, H * 0.028));
    medG.addColorStop(0, '#fff4a0');
    medG.addColorStop(0.5, '#f2c200');
    medG.addColorStop(1, '#8c6205');
    ctx.fillStyle = medG;
    ctx.beginPath();
    ctx.arc(X, shoulderY + H * 0.16, Math.max(4, H * 0.026), 0, Math.PI * 2);
    ctx.fill();

    // Crvena leptir mašna
    ctx.fillStyle = '#cc1828';
    ctx.beginPath();
    ctx.moveTo(X - H * 0.048, shoulderY + H * 0.028);
    ctx.lineTo(X + H * 0.048, shoulderY + H * 0.056);
    ctx.lineTo(X + H * 0.048, shoulderY + H * 0.028);
    ctx.lineTo(X - H * 0.048, shoulderY + H * 0.056);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff4a58';
    ctx.beginPath();
    ctx.arc(X, shoulderY + H * 0.042, Math.max(2.5, H * 0.014), 0, Math.PI * 2);
    ctx.fill();

  } else if (charCfg.id === 'choda') {
    const bG = ctx.createRadialGradient(X - chestW * 0.1, chestY, 2, X, chestY + torsoH * 0.06, chestW * 0.42);
    bG.addColorStop(0, shadeHex('#ffe46a', ambShift));
    bG.addColorStop(1, shadeHex('#cca21a', ambShift));
    ctx.fillStyle = bG;
    ctx.beginPath();
    ctx.ellipse(X, chestY + torsoH * 0.06, chestW * 0.36, torsoH * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bijeli 3D zaobljeni podbradak s blagom sjenom nabora
    const bibG = ctx.createLinearGradient(X - chestW * 0.4, shoulderY, X + chestW * 0.4, chestY + torsoH * 0.28);
    bibG.addColorStop(0, '#ffffff');
    bibG.addColorStop(0.7, '#f1ede2');
    bibG.addColorStop(1, '#cfc8b6');
    ctx.fillStyle = bibG;
    ctx.beginPath();
    ctx.moveTo(X - chestW * 0.44, shoulderY + H * 0.015);
    ctx.lineTo(X + chestW * 0.44, shoulderY + H * 0.015);
    ctx.quadraticCurveTo(X + chestW * 0.42, chestY + torsoH * 0.23, X, chestY + torsoH * 0.29);
    ctx.quadraticCurveTo(X - chestW * 0.42, chestY + torsoH * 0.23, X - chestW * 0.44, shoulderY + H * 0.015);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c49d20';
    ctx.lineWidth = Math.max(1, H * 0.007);
    ctx.stroke();

    const bibMaxW = chestW * 0.68;
    const bibPx = Math.max(4.5, Math.min(10.5, H * 0.042));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#cc1122';
    fillTextFit(ctx, 'VOLIM', X, chestY - torsoH * 0.04, bibMaxW, bibPx);
    ctx.fillStyle = '#8b14a6';
    fillTextFit(ctx, 'ĆEVAPE!', X, chestY + torsoH * 0.09, bibMaxW * 0.88, bibPx * 0.92);

  } else if (charCfg.id === 'omco') {
    // Poderani otvor na prsima s 3D metalnim rebrima i isprekidanim žicama
    ctx.fillStyle = '#0e1015';
    ctx.beginPath();
    ctx.moveTo(X - chestW * 0.30, chestY - torsoH * 0.16);
    ctx.lineTo(X - chestW * 0.06, chestY - torsoH * 0.22);
    ctx.lineTo(X + chestW * 0.28, chestY - torsoH * 0.14);
    ctx.lineTo(X + chestW * 0.33, chestY + torsoH * 0.14);
    ctx.lineTo(X + chestW * 0.05, chestY + torsoH * 0.20);
    ctx.lineTo(X - chestW * 0.32, chestY + torsoH * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#400c0e';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    for (let rib = -2; rib <= 2; rib++) {
      const ry = chestY + rib * (torsoH * 0.075);
      ctx.fillStyle = metalGrad(X - chestW * 0.26, X + chestW * 0.26);
      ctx.fillRect(X - chestW * 0.25, ry - 1.5, chestW * 0.50, Math.max(2, H * 0.012));
    }
    // Centralna šipka prsne kosti
    ctx.fillStyle = '#49525e';
    ctx.fillRect(X - H * 0.01, chestY - torsoH * 0.18, H * 0.02, torsoH * 0.36);
  }
  ctx.restore();

  // 5. 3D ZGLOBNE RUKE I DETALJNI REKVIZITI
  const drawArm = (armX, isLeft) => {
    const sX = armX;
    const sY = shoulderY + H * 0.04;
    const elbowX = isLeft ? (sX - H * 0.068) : (sX + H * 0.068);
    const elbowY = sY + H * 0.135;
    const handX = isLeft ? (elbowX + H * 0.022) : (elbowX - H * 0.022);
    const handY = elbowY + H * 0.118;

    // Metalna kugla ramena
    ctx.fillStyle = darkMetal;
    ctx.beginPath();
    ctx.arc(sX, sY, H * 0.032, 0, Math.PI * 2);
    ctx.fill();

    // Pomoćnik za crtanje 3D segmenta ruke između dvije točke
    const drawLimbSeg = (ax, ay, bx, by, w) => {
      const ang = Math.atan2(by - ay, bx - ax);
      const len = Math.hypot(bx - ax, by - ay);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(ang);
      const g = ctx.createLinearGradient(0, -w / 2, 0, w / 2);
      g.addColorStop(0, suitHi);
      g.addColorStop(0.55, suitMid);
      g.addColorStop(1, suitDeep);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(0, -w / 2, len, w, w * 0.42);
      ctx.fill();
      ctx.strokeStyle = '#0c0d11';
      ctx.lineWidth = Math.max(1, lineW * 0.9);
      ctx.stroke();
      ctx.restore();
    };

    drawLimbSeg(sX, sY, elbowX, elbowY, H * 0.062);

    // Zglob lakta
    const eg = ctx.createRadialGradient(elbowX - 2, elbowY - 2, 1, elbowX, elbowY, H * 0.025);
    eg.addColorStop(0, '#b5bfd0');
    eg.addColorStop(0.6, '#586170');
    eg.addColorStop(1, '#1c2028');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(elbowX, elbowY, H * 0.024, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c0d11';
    ctx.lineWidth = 1;
    ctx.stroke();

    drawLimbSeg(elbowX, elbowY, handX, handY, H * 0.054);

    // Šaka ili metalna manžeta za kuku (Omčo desna ruka)
    if (charCfg.id === 'omco' && !isLeft) {
      ctx.fillStyle = metalGrad(handX - H * 0.026, handX + H * 0.026);
      ctx.beginPath();
      ctx.arc(handX, handY, H * 0.026, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#111';
      ctx.stroke();
    } else {
      const hg = ctx.createRadialGradient(handX - 2, handY - 2, 1, handX, handY, H * 0.028);
      hg.addColorStop(0, '#5a6372');
      hg.addColorStop(1, '#171a20');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(handX, handY, H * 0.026, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#090a0d';
      ctx.stroke();
    }
    return { handX, handY };
  };

  drawArm(X - chestW * 0.45, true);
  const rightArm = drawArm(X + chestW * 0.45, false);

  // Detaljni 3D rekviziti u rukama
  if (charCfg.id === 'mudja') {
    const mX = rightArm.handX + H * 0.016;
    const mY = rightArm.handY - H * 0.032;
    ctx.fillStyle = '#14161b';
    ctx.fillRect(mX - H * 0.011, mY, H * 0.022, H * 0.085);
    const mhG = ctx.createRadialGradient(mX - 2, mY - H * 0.025, 1, mX, mY - H * 0.018, H * 0.032);
    mhG.addColorStop(0, '#f4f8ff');
    mhG.addColorStop(0.5, '#9ea8b8');
    mhG.addColorStop(1, '#343b46');
    ctx.fillStyle = mhG;
    ctx.beginPath();
    ctx.arc(mX, mY - H * 0.018, H * 0.029, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1f232a';
    ctx.lineWidth = 1;
    ctx.stroke();

  } else if (charCfg.id === 'baka') {
    ctx.save();
    const gX = X - H * 0.01;
    const gY = chestY + H * 0.075;
    const gs = H / 215;
    ctx.translate(gX, gY);
    ctx.rotate(-0.35);
    ctx.scale(gs, gs);
    // Tijelo crvene rock gitare s 3D sjajem
    const gtG = ctx.createLinearGradient(-26, -16, 26, 16);
    gtG.addColorStop(0, '#ff3040');
    gtG.addColorStop(0.55, '#b80e1c');
    gtG.addColorStop(1, '#5c050c');
    ctx.fillStyle = gtG;
    ctx.beginPath();
    ctx.roundRect(-26, -15, 52, 30, 9);
    ctx.fill();
    ctx.strokeStyle = '#140406';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f5f2ea';
    ctx.beginPath();
    ctx.roundRect(-12, -9, 22, 18, 3);
    ctx.fill();
    ctx.fillStyle = '#22262e';
    ctx.fillRect(-19, -8, 4, 16);
    // Vrat gitare i žice
    ctx.fillStyle = '#d49d5e';
    ctx.fillRect(22, -4.5, 44, 9);
    ctx.strokeStyle = '#3a2210';
    ctx.lineWidth = 1;
    ctx.strokeRect(22, -4.5, 44, 9);
    ctx.strokeStyle = 'rgba(240,245,255,0.5)';
    for (let st = -2.5; st <= 2.5; st += 2.5) {
      ctx.beginPath(); ctx.moveTo(-18, st); ctx.lineTo(66, st); ctx.stroke();
    }
    ctx.fillStyle = '#181a20';
    ctx.beginPath();
    ctx.roundRect(63, -7, 13, 14, 3);
    ctx.fill();
    ctx.restore();

  } else if (charCfg.id === 'choda') {
    const pX = rightArm.handX + H * 0.052;
    const pY = rightArm.handY - H * 0.022;
    const ps = H / 215;
    // Srebrni tanjur
    const plG = ctx.createLinearGradient(pX - 16 * ps, pY, pX + 16 * ps, pY);
    plG.addColorStop(0, '#78808a');
    plG.addColorStop(0.4, '#eef3f8');
    plG.addColorStop(1, '#58606a');
    ctx.fillStyle = plG;
    ctx.beginPath();
    ctx.ellipse(pX, pY, 15 * ps, 5.5 * ps, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Balkanska pljeskavica s tragovima roštilja
    ctx.fillStyle = '#5c2c11';
    ctx.beginPath();
    ctx.ellipse(pX, pY - 5 * ps, 11.5 * ps, 6.2 * ps, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2d1205';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(pX - 7 * ps, pY - 6 * ps); ctx.lineTo(pX + 7 * ps, pY - 6 * ps);
    ctx.moveTo(pX - 5 * ps, pY - 3 * ps); ctx.lineTo(pX + 5 * ps, pY - 3 * ps);
    ctx.stroke();
    // Svijeća i sjajni plamičak
    ctx.fillStyle = '#f2efe6';
    ctx.fillRect(pX - 1.5 * ps, pY - 14 * ps, 3 * ps, 7 * ps);
    ctx.save();
    ctx.shadowColor = '#ffaa00';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffe055';
    ctx.beginPath();
    ctx.ellipse(pX, pY - 17 * ps, 2.8 * ps, 4.5 * ps, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

  } else if (charCfg.id === 'omco') {
    // 3D Sjajna čelična gusarska kuka
    const hX = rightArm.handX;
    const hY = rightArm.handY;
    const hr = Math.max(7, H * 0.048);
    ctx.save();
    ctx.strokeStyle = '#1c2028';
    ctx.lineWidth = Math.max(4, H * 0.024);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(hX + hr * 0.35, hY - hr * 0.55, hr, 0.42, Math.PI * 1.58, false);
    ctx.stroke();
    ctx.strokeStyle = '#e2e9f2';
    ctx.lineWidth = Math.max(2.2, H * 0.014);
    ctx.beginPath();
    ctx.arc(hX + hr * 0.35, hY - hr * 0.55, hr, 0.45, Math.PI * 1.55, false);
    ctx.stroke();
    ctx.restore();
  }

  // 6. 3D VRAT, UŠI/ŠEŠIR I GLAVA ANIMATRONIKA
  ctx.save();
  ctx.translate(X, headY);
  ctx.rotate(microTwitch);

  // Metalni zglobni vrat s prstenovima
  ctx.fillStyle = metalGrad(-H * 0.026, H * 0.026);
  ctx.fillRect(-H * 0.024, headR * 0.65, H * 0.048, neckH * 1.32);
  ctx.fillStyle = '#1b1f26';
  ctx.fillRect(-H * 0.028, headR * 0.92, H * 0.056, Math.max(2, H * 0.012));

  // Uši / Kapa / Pera
  if (charCfg.id === 'mudja') {
    [-1, 1].forEach((side) => {
      const ex = side * headR * 0.85;
      const ey = -headR * 0.82;
      ctx.fillStyle = '#4e5664';
      ctx.fillRect(ex - 2, ey + headR * 0.18, 4, headR * 0.25);
      const eg = ctx.createRadialGradient(ex - headR * 0.08, ey - headR * 0.08, 1, ex, ey, headR * 0.36);
      eg.addColorStop(0, suitHi);
      eg.addColorStop(0.7, suitMid);
      eg.addColorStop(1, suitDeep);
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ex, ey, headR * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0d0e12';
      ctx.lineWidth = lineW;
      ctx.stroke();
      ctx.fillStyle = shadeHex(suitMid, -36);
      ctx.beginPath();
      ctx.arc(ex, ey, headR * 0.17, 0, Math.PI * 2);
      ctx.fill();
    });
    // 3D Crni cilindar s odsjajem i crvenom vrpcom
    const hatG = ctx.createLinearGradient(-headR * 0.4, 0, headR * 0.4, 0);
    hatG.addColorStop(0, '#0a0b0e');
    hatG.addColorStop(0.32, '#343944');
    hatG.addColorStop(1, '#08090c');
    ctx.fillStyle = hatG;
    ctx.beginPath();
    ctx.roundRect(-headR * 0.58, -headR * 1.07, headR * 1.16, headR * 0.19, 3);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-headR * 0.37, -headR * 1.85, headR * 0.74, headR * 0.82, 4);
    ctx.fill();
    ctx.fillStyle = '#cc1c24';
    ctx.fillRect(-headR * 0.37, -headR * 1.20, headR * 0.74, headR * 0.14);

  } else if (charCfg.id === 'baka') {
    const drawRabbitEar = (earX, angle, bent) => {
      ctx.save();
      ctx.translate(earX, -headR * 0.8);
      ctx.rotate(angle);
      const ew = headR * 0.36;
      ctx.fillStyle = cylGrad(-ew / 2, ew / 2);
      ctx.beginPath();
      ctx.roundRect(-ew / 2, -headR * 0.75, ew, headR * 0.75, 8);
      ctx.fill();
      ctx.strokeStyle = '#0c0d11';
      ctx.lineWidth = lineW;
      ctx.stroke();
      ctx.fillStyle = shadeHex(suitMid, 36);
      ctx.beginPath();
      ctx.roundRect(-ew * 0.24, -headR * 0.66, ew * 0.48, headR * 0.58, 5);
      ctx.fill();

      ctx.fillStyle = jointMetal;
      ctx.beginPath();
      ctx.arc(0, -headR * 0.75, Math.max(3, headR * 0.14), 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(0, -headR * 0.75);
      if (bent) ctx.rotate(0.32);
      const ew2 = headR * 0.32;
      ctx.fillStyle = cylGrad(-ew2 / 2, ew2 / 2);
      ctx.beginPath();
      ctx.roundRect(-ew2 / 2, -headR * 0.75, ew2, headR * 0.75, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = shadeHex(suitMid, 36);
      ctx.beginPath();
      ctx.roundRect(-ew2 * 0.22, -headR * 0.65, ew2 * 0.44, headR * 0.56, 4);
      ctx.fill();
      ctx.restore();
    };
    drawRabbitEar(-headR * 0.55, -0.1, false);
    drawRabbitEar(headR * 0.55, 0.15, true);

  } else if (charCfg.id === 'choda') {
    for (let f = -1; f <= 1; f++) {
      ctx.fillStyle = cylGrad(f * headR * 0.26 - 5, f * headR * 0.26 + 5);
      ctx.beginPath();
      ctx.ellipse(f * headR * 0.26, -headR * 1.16, headR * 0.14, headR * 0.48, f * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#181408';
      ctx.lineWidth = Math.max(0.8, lineW * 0.7);
      ctx.stroke();
    }

  } else if (charCfg.id === 'omco') {
    [-1, 1].forEach((side) => {
      ctx.fillStyle = cylGrad(side * headR * 0.3, side * headR * 1.3);
      ctx.beginPath();
      ctx.moveTo(side * headR * 0.8, -headR * 0.4);
      ctx.lineTo(side * headR * 1.32, -headR * 1.42);
      ctx.lineTo(side * headR * 0.28, -headR * 0.9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#0e0a0b';
      ctx.lineWidth = lineW;
      ctx.stroke();
      ctx.fillStyle = '#3a0c10';
      ctx.beginPath();
      ctx.moveTo(side * headR * 0.75, -headR * 0.55);
      ctx.lineTo(side * headR * 1.12, -headR * 1.18);
      ctx.lineTo(side * headR * 0.42, -headR * 0.85);
      ctx.closePath();
      ctx.fill();
    });
  }

  // GLAVA / LICE (CUSTOM SLIKA U 3D OKVIRU ILI 3D VEKTORSKA GLAVA)
  if (charCfg.customImg && drawCircularCoverImage(ctx, charCfg.customImg, 0, 0, headR, '#12151d')) {
    const faceVig = ctx.createRadialGradient(-headR * 0.15, -headR * 0.2, headR * 0.45, 0, 0, headR);
    faceVig.addColorStop(0, 'rgba(0,0,0,0)');
    faceVig.addColorStop(0.76, `rgba(0,0,0,${0.25 + (1 - amb) * 0.3})`);
    faceVig.addColorStop(1, 'rgba(6,8,12,0.72)');
    ctx.fillStyle = faceVig;
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#2c323e';
    ctx.lineWidth = Math.max(2.2, headR * 0.11);
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, headR - 1, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    // Slušalice iza glave
    ctx.strokeStyle = '#15181e';
    ctx.lineWidth = Math.max(3, headR * 0.17);
    ctx.beginPath();
    ctx.arc(0, 0, headR * 1.07, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();

    // 3D sferična glava animatronika
    const hG = ctx.createRadialGradient(-headR * 0.28, -headR * 0.32, headR * 0.1, 0, 0, headR * 1.05);
    hG.addColorStop(0, suitHi);
    hG.addColorStop(0.55, suitMid);
    hG.addColorStop(0.88, suitLo);
    hG.addColorStop(1, suitDeep);
    ctx.fillStyle = hG;
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0c0d11';
    ctx.lineWidth = Math.max(1.5, lineW * 1.2);
    ctx.stroke();

    // Bočne školjke slušalica s 3D odsjajem
    [-1, 1].forEach((side) => {
      const ex = side < 0 ? -headR * 1.16 : headR * 0.92;
      const ew = headR * 0.24;
      const eh = headR * 0.54;
      const cupG = ctx.createLinearGradient(ex, 0, ex + ew, 0);
      cupG.addColorStop(0, '#680c12');
      cupG.addColorStop(0.5, '#dd222a');
      cupG.addColorStop(1, '#4c080c');
      ctx.fillStyle = cupG;
      ctx.beginPath();
      ctx.roundRect(ex, -eh / 2, ew, eh, ew * 0.35);
      ctx.fill();
      ctx.strokeStyle = '#101116';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    });

    // Specifični detalji lica (njuška, naočale, kljun, povez)
    if (charCfg.id === 'mudja') {
      const mg = ctx.createRadialGradient(0, headR * 0.18, 2, 0, headR * 0.26, headR * 0.46);
      mg.addColorStop(0, shadeHex('#d49658', ambShift));
      mg.addColorStop(1, shadeHex('#8c5626', ambShift));
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(0, headR * 0.25, headR * 0.45, headR * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f1014';
      ctx.beginPath();
      ctx.ellipse(0, headR * 0.14, headR * 0.16, headR * 0.10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath();
      ctx.ellipse(-headR * 0.04, headR * 0.11, headR * 0.05, headR * 0.025, 0, 0, Math.PI * 2);
      ctx.fill();

    } else if (charCfg.id === 'choda') {
      const bkG = ctx.createLinearGradient(0, headR * 0.12, 0, headR * 0.52);
      bkG.addColorStop(0, '#ff9c28');
      bkG.addColorStop(1, '#b84c08');
      ctx.fillStyle = bkG;
      ctx.beginPath();
      ctx.moveTo(-headR * 0.32, headR * 0.15);
      ctx.lineTo(headR * 0.32, headR * 0.15);
      ctx.lineTo(0, headR * 0.52);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#4c1e04';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Duboke očne duplje i užarene zjenice
    const eyeSep = headR * 0.38;
    const eyeY = -headR * 0.16;
    ctx.fillStyle = '#040407';
    ctx.beginPath();
    ctx.arc(-eyeSep, eyeY, headR * 0.26, 0, Math.PI * 2);
    ctx.arc(eyeSep, eyeY, headR * 0.26, 0, Math.PI * 2);
    ctx.fill();

    const eyePulse = 0.8 + 0.2 * Math.sin(now * 0.007 + groundX);
    ctx.save();
    ctx.fillStyle = charCfg.id === 'omco' ? `rgba(255, 220, 90, ${eyePulse})` : `rgba(255, 255, 255, ${eyePulse})`;
    ctx.shadowColor = charCfg.id === 'omco' ? '#ffaa00' : '#ffffff';
    ctx.shadowBlur = Math.max(6, headR * 0.42);
    ctx.beginPath();
    ctx.arc(-eyeSep, eyeY, headR * 0.095, 0, Math.PI * 2);
    if (charCfg.id !== 'omco') ctx.arc(eyeSep, eyeY, headR * 0.095, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (charCfg.id === 'baka') {
      // Sunčane naočale s odsjajem
      ctx.fillStyle = 'rgba(10, 12, 18, 0.88)';
      ctx.beginPath();
      ctx.roundRect(-headR * 0.66, -headR * 0.30, headR * 0.56, headR * 0.32, 4);
      ctx.roundRect(headR * 0.10, -headR * 0.30, headR * 0.56, headR * 0.32, 4);
      ctx.fill();
      ctx.strokeStyle = '#485060';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = 'rgba(200,230,255,0.16)';
      ctx.fillRect(-headR * 0.58, -headR * 0.26, headR * 0.16, headR * 0.22);
      ctx.fillRect(headR * 0.18, -headR * 0.26, headR * 0.16, headR * 0.22);
    } else if (charCfg.id === 'omco') {
      // Gusarski povez preko oka
      ctx.fillStyle = '#0e0f13';
      ctx.beginPath();
      ctx.arc(eyeSep, eyeY, headR * 0.29, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#14151a';
      ctx.lineWidth = Math.max(2, headR * 0.09);
      ctx.beginPath();
      ctx.moveTo(-headR, -headR * 0.42);
      ctx.lineTo(headR, headR * 0.12);
      ctx.stroke();
    }

    // Mehanička čeljust sa sjenčanim zubima
    const mW = headR * 0.78;
    const mH = headR * 0.25;
    ctx.fillStyle = '#0d0305';
    ctx.beginPath();
    ctx.roundRect(-mW / 2, headR * 0.47, mW, mH, 3);
    ctx.fill();
    ctx.strokeStyle = '#1c1d24';
    ctx.lineWidth = 1;
    ctx.stroke();
    const toothW = mW / 8.5;
    for (let t = -3; t <= 3; t++) {
      ctx.fillStyle = '#ece7d8';
      ctx.fillRect(t * (mW * 0.125) - toothW / 2, headR * 0.48, toothW, mH * 0.52);
    }
  }

  ctx.restore(); // restore glava

  // Suptilno zatamnjenje prema ambijentu sobe kad je ambient < 0.95
  if (amb < 0.95) {
    ctx.fillStyle = `rgba(4, 6, 12, ${(1 - amb) * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(X, Y - H * 0.46, H * 0.26, H * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // restore cijelo tijelo

  // Oznaka imena lika ispod nogu s blagim tamnim obrisom za čitljivost
  ctx.save();
  ctx.font = 'bold 13px Courier New';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.strokeText(charCfg.name, X, Y + 17);
  ctx.fillStyle = '#ffbb22';
  ctx.fillText(charCfg.name, X, Y + 17);
  ctx.restore();
}

// 1. CAM 1A: GLAVNI STUDIO / BINA (SHOW STAGE) - PRAVA 3D PERSPEKTIVA
function paintStageMarquee(title, subtitle) {
  return (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#16070c');
    bg.addColorStop(1, '#080305');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#d4af37';
    g.lineWidth = 8;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.strokeStyle = '#7a5c14';
    g.lineWidth = 2;
    g.strokeRect(12, 12, w - 24, h - 24);
    for (let x = 22; x <= w - 22; x += 28) {
      g.fillStyle = '#ffe98a';
      g.beginPath();
      g.arc(x, 12, 2.6, 0, Math.PI * 2);
      g.arc(x, h - 12, 2.6, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#ffea77';
    g.shadowColor = '#ffaa00';
    g.shadowBlur = 14;
    fillTextFit(g, title, w / 2, h * 0.42, w * 0.88, h * 0.34);
    g.shadowBlur = 0;
    g.fillStyle = '#d9b54a';
    fillTextFit(g, subtitle, w / 2, h * 0.74, w * 0.88, h * 0.17);
  };
}

function paintAmpFront(brand) {
  return (g, w, h) => {
    g.fillStyle = '#141518';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#3b4048';
    g.lineWidth = 6;
    g.strokeRect(3, 3, w - 6, h - 6);
    g.fillStyle = '#1c1d22';
    g.fillRect(10, 10, w - 20, h * 0.18);
    g.fillStyle = '#e5c052';
    fillTextFit(g, brand, w * 0.45, 10 + h * 0.09, w * 0.64, h * 0.1);
    g.fillStyle = '#ff2a2a';
    g.beginPath();
    g.arc(w - 22, 10 + h * 0.09, 5, 0, Math.PI * 2);
    g.fill();
    const gy = 14 + h * 0.2;
    const gh = h - gy - 12;
    g.fillStyle = '#202226';
    g.fillRect(12, gy, w - 24, gh);
    g.strokeStyle = '#111215';
    g.lineWidth = 2;
    for (let y = gy + 4; y < gy + gh; y += 7) {
      g.beginPath();
      g.moveTo(12, y);
      g.lineTo(w - 12, y);
      g.stroke();
    }
    g.strokeStyle = '#b89432';
    g.lineWidth = 2;
    g.strokeRect(12, gy, w - 24, gh);
  };
}

function paintAccordionFront(g, w, h) {
  g.fillStyle = '#8e1120';
  g.beginPath();
  g.roundRect(4, 4, w - 8, h - 8, 10);
  g.fill();
  g.strokeStyle = '#d9b54a';
  g.lineWidth = 4;
  g.stroke();
  // Mjeh harmonike (sredina)
  g.fillStyle = '#e6dec8';
  g.fillRect(w * 0.3, 12, w * 0.4, h - 24);
  g.strokeStyle = '#3a2420';
  g.lineWidth = 3;
  for (let x = w * 0.34; x < w * 0.68; x += w * 0.065) {
    g.beginPath();
    g.moveTo(x, 12);
    g.lineTo(x, h - 12);
    g.stroke();
  }
  // Tipke (desna strana)
  g.fillStyle = '#f8f6f0';
  const kx = w * 0.72;
  const kw = w * 0.21;
  const nKeys = 9;
  const kh = (h - 24) / nKeys;
  for (let i = 0; i < nKeys; i++) {
    const ky = 12 + i * kh;
    g.fillStyle = '#f8f6f0';
    g.fillRect(kx, ky, kw, kh - 1.5);
    if (i < nKeys - 1 && i % 7 !== 2 && i % 7 !== 6) {
      g.fillStyle = '#141416';
      g.fillRect(kx, ky + kh * 0.62, kw * 0.62, kh * 0.56);
    }
  }
  // Bas gumbi (lijeva strana)
  g.fillStyle = '#f0ede4';
  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 3; c++) {
      g.beginPath();
      g.arc(w * 0.11 + c * w * 0.065, 22 + r * ((h - 44) / 5), 3.2, 0, Math.PI * 2);
      g.fill();
    }
  }
}

function drawStageCAM1A(ctx) {
  const cam = makeRoomCam(450, 230, 520);
  const L = 4.0;
  const R = 4.0;
  const h = 2.45;
  const c = 1.25;
  const zn = 1.0;
  const zb = 8.4;
  const yF = -h;
  const yS = -1.75; // Gornja ploha povišene bine
  const zStage = 3.55;
  const now = Date.now();

  ctx.save();
  drawRoomShell(ctx, cam, {
    L, R, h, c, zn, zb,
    ceilNear: '#120a0e', ceilFar: '#060305',
    floorNear: '#151216', floorFar: '#09070a',
    wallNear: '#271216', wallFar: '#0f070a',
    back: '#13080d'
  });

  // 1. Karirani pod kafane ispred bine (prava 3D perspektiva)
  drawTiledFloor3D(ctx, cam, -L, R, zn, zStage + 0.05, yF, 0.52, '#3c3835', '#131114', '#08070a');

  // Bočni zidovi dvorane s tapetom i drvenom oblogom
  const wallpaper = getRoomTex('kafana_wallpaper', 1000, 230, paintKafanaWallpaper);
  drawWallDecal(ctx, cam, wallpaper, [-L, zn], [-L, zb], yF + 1.05, c, 0.72);
  drawWallDecal(ctx, cam, wallpaper, [R, zb], [R, zn], yF + 1.05, c, 0.72);
  drawWainscot3D(ctx, cam, -L, zn, zb, yF, 1.05, '#2a150c', '#6a4422', 0.85, 'rgba(0,0,0,0.45)');
  drawWainscot3D(ctx, cam, R, zn, zb, yF, 1.05, '#2a150c', '#6a4422', 0.85, 'rgba(0,0,0,0.45)');

  // Zidne lampe na bočnim zidovima dvorane
  drawWallSconce3D(ctx, cam, -L, -0.35, 2.3, -1, '255,175,85');
  drawWallSconce3D(ctx, cam, R, -0.35, 2.3, 1, '255,175,85');

  // 2. Stražnji zid bine: drvene akustične letvice + pozadina
  const backW = frontRect(cam, -3.6, yS, 3.6, c, zb);
  const bwGrad = ctx.createLinearGradient(0, backW.y, 0, backW.y + backW.h);
  bwGrad.addColorStop(0, '#0c0408');
  bwGrad.addColorStop(0.55, '#1c0b12');
  bwGrad.addColorStop(1, '#11060a');
  ctx.fillStyle = bwGrad;
  ctx.fillRect(backW.x, backW.y, backW.w, backW.h);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = 2;
  for (let wx = -3.4; wx <= 3.4; wx += 0.24) {
    line3D(ctx, cam, [wx, yS, zb - 0.01], [wx, c, zb - 0.01], 'rgba(255,180,120,0.05)', 1.5);
    line3D(ctx, cam, [wx + 0.04, yS, zb - 0.01], [wx + 0.04, c, zb - 0.01], 'rgba(0,0,0,0.45)', 2);
  }

  // Zlatni reljefni natpis na stražnjem zidu bine
  const stageTitle = state.activePreset === 'max471' ? '★ MAX471 SHOW STAGE ★' : '★ BALKAN SHOW STAGE ★';
  const stageSub = `KAFANA LIVE  •  ${getCharById('mudja').name.toUpperCase()}, ${getCharById('baka').name.toUpperCase()} & ${getCharById('choda').name.toUpperCase()}`;
  const marqueeTex = getRoomTex(`stage_marquee_${stageTitle}_${stageSub}`, 760, 120, paintStageMarquee(stageTitle, stageSub));
  const mr = frontRect(cam, -2.5, 0.24, 2.5, 0.96, zb - 0.02);
  ctx.drawImage(marqueeTex, mr.x, mr.y, mr.w, mr.h);

  // Viseće zlatne zvjezdice iza bine
  const starT = now * 0.003;
  [[-2.2, 0.05, 0], [-1.55, -0.15, 1.2], [-0.9, 0.1, 2.4], [0.9, 0.08, 3.6], [1.55, -0.15, 4.7], [2.2, 0.05, 5.5]].forEach(([sx, sy, ph]) => {
    line3D(ctx, cam, [sx, c, zb - 0.1], [sx, sy, zb - 0.1], 'rgba(90,65,25,0.55)', 1);
    const sp = cam.p(sx, sy, zb - 0.1);
    const tw = 0.55 + 0.45 * Math.sin(starT + ph);
    const sr = cam.s(0.085 * (0.85 + 0.25 * tw), zb - 0.1);
    ctx.save();
    ctx.fillStyle = tw > 0.5 ? '#ffe777' : '#a88324';
    ctx.shadowColor = '#ffcc44';
    ctx.shadowBlur = 10 * tw;
    ctx.beginPath();
    ctx.arc(sp[0], sp[1], sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 3. Povišena 3D drvena bina (gornja ploha + prednja obloga)
  drawPlankFloor3D(ctx, cam, -3.55, 3.55, zStage, zb, yS, 0.26, '#432414', '#331a0d');
  // Sjena dubine na stražnjem dijelu plohe bine
  const dBack = cam.p(0, yS, zb)[1];
  const dFront = cam.p(0, yS, zStage)[1];
  const deckSh = ctx.createLinearGradient(0, dBack, 0, dFront);
  deckSh.addColorStop(0, 'rgba(0,0,0,0.58)');
  deckSh.addColorStop(0.45, 'rgba(0,0,0,0.12)');
  deckSh.addColorStop(1, 'rgba(255,190,110,0.06)');
  fillPoly3D(ctx, cam, [[-3.55, yS, zStage], [3.55, yS, zStage], [3.55, yS, zb], [-3.55, yS, zb]], deckSh);

  // Prednje vertikalno čelo bine (riser) s drvenim letvicama i mesinganim lajsnama
  const rf = frontRect(cam, -3.55, yF, 3.55, yS, zStage);
  const riserG = ctx.createLinearGradient(0, rf.y, 0, rf.y + rf.h);
  riserG.addColorStop(0, '#140a05');
  riserG.addColorStop(0.25, '#2b160b');
  riserG.addColorStop(0.85, '#201008');
  riserG.addColorStop(1, '#100703');
  ctx.fillStyle = riserG;
  ctx.fillRect(rf.x, rf.y, rf.w, rf.h);
  for (let x = -3.4; x <= 3.4; x += 0.26) {
    line3D(ctx, cam, [x, yF, zStage - 0.002], [x, yS, zStage - 0.002], '#100602', 2);
    line3D(ctx, cam, [x + 0.02, yF, zStage - 0.002], [x + 0.02, yS, zStage - 0.002], 'rgba(212,175,55,0.16)', 1);
  }
  // Zlatna gornja i donja lajsna bine
  fillPoly3D(ctx, cam, [[-3.58, yS - 0.04, zStage - 0.02], [3.58, yS - 0.04, zStage - 0.02], [3.58, yS + 0.02, zStage - 0.02], [-3.58, yS + 0.02, zStage - 0.02]], '#d4af37', '#5e4510', 1);
  fillPoly3D(ctx, cam, [[-3.58, yF, zStage - 0.02], [3.58, yF, zStage - 0.02], [3.58, yF + 0.045, zStage - 0.02], [-3.58, yF + 0.045, zStage - 0.02]], '#8a6b1b', '#2b1e06', 1);

  // Sjena bine na prednjem podu i audio kablovi u 3D
  const floorShadow = ctx.createLinearGradient(0, rf.y + rf.h, 0, rf.y + rf.h + 45);
  floorShadow.addColorStop(0, 'rgba(0,0,0,0.72)');
  floorShadow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = floorShadow;
  ctx.fillRect(0, rf.y + rf.h, ROOM_W, 45);

  ctx.save();
  ctx.strokeStyle = '#09090c';
  ctx.lineWidth = 7;
  const c1a = cam.p(-2.2, yF, zStage);
  const c1b = cam.p(-0.9, yF, 1.5);
  ctx.beginPath();
  ctx.moveTo(c1a[0], c1a[1]);
  ctx.bezierCurveTo(c1a[0] + 65, c1a[1] + 22, c1b[0] - 55, c1b[1] - 18, c1b[0], c1b[1]);
  ctx.stroke();
  const c2a = cam.p(2.1, yF, zStage);
  const c2b = cam.p(1.1, yF, 1.45);
  ctx.beginPath();
  ctx.moveTo(c2a[0], c2a[1]);
  ctx.bezierCurveTo(c2a[0] - 50, c2a[1] + 24, c2b[0] + 45, c2b[1] - 16, c2b[0], c2b[1]);
  ctx.stroke();
  ctx.restore();

  // 4. 3D Scenska oprema na bini (od stražnje prema prednjoj)
  // Lijevi PA stack "BALKAN" u 3D
  drawBox3D(ctx, cam, -2.55, -1.92, yS, yS + 1.05, 4.45, 5.1, { front: '#16171b', side: '#0d0e11', top: '#24262c', edge: '#08080a' });
  drawWallDecal(ctx, cam, getRoomTex(`stage_amp_${presetTag()}`, 180, 260, paintAmpFront(presetTag())), [-2.55, 4.448], [-1.92, 4.448], yS, yS + 1.05);

  // 3D Harmonika na drvenom stalku pokraj pojačala
  drawBox3D(ctx, cam, -1.8, -1.35, yS, yS + 0.16, 4.6, 5.0, { front: '#3a2212', side: '#26150a', top: '#4e2f19', edge: '#140a04' });
  drawBox3D(ctx, cam, -1.78, -1.37, yS + 0.16, yS + 0.64, 4.66, 4.94, { front: '#7a0e1b', side: '#4c0810', top: '#a61829', edge: '#240408' });
  drawWallDecal(ctx, cam, getRoomTex('stage_accordion', 180, 210, paintAccordionFront), [-1.78, 4.658], [-1.37, 4.658], yS + 0.16, yS + 0.64);

  // Desni visoki koncertni zvučnik + kosi podni wedge monitor
  drawBox3D(ctx, cam, 2.02, 2.62, yS, yS + 1.15, 4.65, 5.25, { front: '#121316', side: '#0b0c0e', top: '#1e2025', edge: '#060608' });
  drawWallDecal(ctx, cam, getRoomTex('speaker_front', 180, 400, paintSpeakerFront), [2.02, 4.648], [2.62, 4.648], yS, yS + 1.15);

  // Kosi 3D scenski monitor (wedge) s desne strane
  fillPoly3D(ctx, cam, [[1.55, yS, 3.85], [2.25, yS, 4.02], [2.18, yS + 0.28, 4.38], [1.48, yS + 0.28, 4.21]], '#21252d', '#0b0c10', 1.5);
  fillPoly3D(ctx, cam, [[1.55, yS, 3.85], [1.48, yS + 0.28, 4.21], [1.48, yS, 4.21]], '#101216', '#060708', 1);
  fillPoly3D(ctx, cam, [[2.25, yS, 4.02], [2.18, yS + 0.28, 4.38], [2.18, yS, 4.38]], '#14171c', '#060708', 1);
  const wSpk = cam.p(1.86, yS + 0.15, 4.12);
  ctx.fillStyle = '#0e1014';
  ctx.beginPath();
  ctx.ellipse(wSpk[0], wSpk[1], cam.s(0.14, 4.12), cam.s(0.08, 4.12), 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#404652';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 5. Volumetrijski reflektori i osvjetljenje bine (3 glavna spota za izvođače)
  const spots = [
    { xSrc: -1.6, xDst: -1.12, zDst: 3.72, rgb: '255,180,65' },
    { xSrc: 0.0, xDst: 0.0, zDst: 3.85, rgb: '255,235,165' },
    { xSrc: 1.6, xDst: 1.12, zDst: 3.72, rgb: '255,195,75' }
  ];
  spots.forEach((sp, si) => {
    const src = cam.p(sp.xSrc, 0.72, 3.8);
    const dst = cam.p(sp.xDst, yS, sp.zDst);
    const fl = projDisc(cam, sp.xDst, yS, sp.zDst, 0.85);
    drawLightPool(ctx, fl.cx, fl.cy, fl.rx, fl.ry, sp.rgb, 0.36);
    drawLightCone(ctx, (src[0] + dst[0]) * 0.5, src[1], 18, dst[1], fl.rx * 1.6, sp.rgb, 0.15);
    // Čestice scenske prašine u zraku
    const mt = now * 0.001;
    ctx.fillStyle = `rgba(${sp.rgb}, 0.52)`;
    for (let m = 0; m < 4; m++) {
      const mx = dst[0] + Math.sin(mt * 1.4 + si * 2 + m * 1.7) * fl.rx * 0.48;
      const my = src[1] + 35 + ((m * 70 + mt * 18) % Math.max(40, dst[1] - src[1] - 40));
      ctx.beginPath();
      ctx.arc(mx, my, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // 6. Vintage 3D mikrofoni na stalcima (prikazani kad izvođač nije na bini ili u praznom pregledu)
  const drawMic3D = (X, Z) => {
    const base = projDisc(cam, X, yS + 0.005, Z, 0.13);
    ctx.fillStyle = '#181a1f';
    ctx.beginPath();
    ctx.ellipse(base.cx, base.cy, base.rx, base.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#565d68';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    line3D(ctx, cam, [X, yS + 0.01, Z], [X, yS + 0.88, Z], '#cfd6de', Math.max(2, cam.s(0.022, Z)));
    const head = cam.p(X, yS + 0.96, Z);
    const hw = cam.s(0.065, Z);
    const hh = cam.s(0.11, Z);
    ctx.fillStyle = '#dde2e8';
    ctx.strokeStyle = '#555b64';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(head[0] - hw, head[1] - hh, hw * 2, hh * 2, hw * 0.7);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#25282e';
    ctx.lineWidth = 1;
    for (let g = -0.5; g <= 0.5; g += 0.35) {
      ctx.beginPath();
      ctx.moveTo(head[0] - hw * 0.8, head[1] + hh * g);
      ctx.lineTo(head[0] + hw * 0.8, head[1] + hh * g);
      ctx.stroke();
    }
    const cEnd = cam.p(X + 0.32, yS + 0.005, zStage);
    ctx.strokeStyle = '#0c0d10';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(base.cx, base.cy);
    ctx.quadraticCurveTo(base.cx + 18, base.cy + 10, cEnd[0], cEnd[1]);
    ctx.stroke();
  };
  const emptyView = state.cleanView && !state.devShowChars;
  if (emptyView || state.entities.baka.loc !== '1A') drawMic3D(-1.12, 3.72);
  if (emptyView || state.entities.mudja.loc !== '1A') drawMic3D(0.0, 3.85);
  if (emptyView || state.entities.choda.loc !== '1A') drawMic3D(1.12, 3.72);

  // 7. Mesingana podna rasvjeta duž prednjeg ruba bine (footlights)
  for (let i = 0; i <= 10; i++) {
    const fx = -3.1 + (6.2 * i) / 10;
    const fp = cam.p(fx, yS + 0.02, zStage + 0.04);
    const r = cam.s(0.06, zStage);
    const pulse = 0.8 + 0.2 * Math.sin(now * 0.007 + i);
    drawLightPool(ctx, fp[0], fp[1] - r, r * 3.2, r * 1.4, '255,205,95', 0.2 * pulse);
    ctx.fillStyle = '#2a2009';
    ctx.beginPath();
    ctx.arc(fp[0], fp[1] + 2, r, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 226, 130, ${pulse})`;
    ctx.beginPath();
    ctx.arc(fp[0], fp[1] - 1, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // 8. 3D Aluminijska rampa s PAR reflektorima i disko kuglom
  const zTruss = 3.75;
  line3D(ctx, cam, [-3.3, 0.92, zTruss], [3.3, 0.92, zTruss], '#5c6470', 3.5);
  line3D(ctx, cam, [-3.3, 0.76, zTruss], [3.3, 0.76, zTruss], '#454c57', 3);
  for (let tx = -3.2; tx < 3.2; tx += 0.32) {
    line3D(ctx, cam, [tx, 0.92, zTruss], [tx + 0.16, 0.76, zTruss], '#3c434d', 1.5);
    line3D(ctx, cam, [tx + 0.16, 0.76, zTruss], [tx + 0.32, 0.92, zTruss], '#3c434d', 1.5);
  }
  [-2.6, -1.0, 1.0, 2.6].forEach((cx) => line3D(ctx, cam, [cx, c, zTruss], [cx, 0.92, zTruss], '#242930', 2));
  [[-1.6, 0.18], [-0.28, 0.05], [0.28, -0.05], [1.6, -0.18]].forEach(([px, ang]) => {
    const pp = cam.p(px, 0.76, zTruss);
    ctx.save();
    ctx.translate(pp[0], pp[1]);
    ctx.rotate(ang);
    ctx.fillStyle = '#1b1f25';
    ctx.strokeStyle = '#404854';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-9, 0, 18, 22);
    ctx.strokeRect(-9, 0, 18, 22);
    ctx.fillStyle = '#ffebb0';
    ctx.fillRect(-7, 20, 14, 3.5);
    ctx.restore();
  });
  // Disko kugla
  line3D(ctx, cam, [0, c, 4.1], [0, 0.72, 4.1], '#464d56', 1.5);
  const disco = cam.p(0, 0.62, 4.1);
  const dr = cam.s(0.11, 4.1);
  const dg = ctx.createRadialGradient(disco[0] - dr * 0.3, disco[1] - dr * 0.3, 1, disco[0], disco[1], dr);
  dg.addColorStop(0, '#eef5ff');
  dg.addColorStop(0.6, '#8f9bad');
  dg.addColorStop(1, '#3b424d');
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.arc(disco[0], disco[1], dr, 0, Math.PI * 2);
  ctx.fill();
  const spPh = now * 0.005;
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(disco[0] + Math.cos(spPh + i * 1.6) * dr * 0.7 - 1.2, disco[1] + Math.sin(spPh + i * 1.6) * dr * 0.7 - 1.2, 2.4, 2.4);
  }

  // 9. Bogati grimizni baršunasti kazališni zastori (s pravim naborima i zlatnim užetom oko nabora)
  const drawStageCurtain = (isLeft) => {
    const xOut = isLeft ? -3.65 : 3.65;
    const xInTop = isLeft ? -2.15 : 2.15;
    const xTie = isLeft ? -2.55 : 2.55;
    const xInBot = isLeft ? -2.75 : 2.75;
    const zC = zStage - 0.05;
    const pOutTop = cam.p(xOut, 1.05, zC);
    const pInTop = cam.p(xInTop, 1.05, zC);
    const pTie = cam.p(xTie, -0.55, zC);
    const pInBot = cam.p(xInBot, yS + 0.02, zC);
    const pOutBot = cam.p(xOut, yS - 0.15, zC);
    const dir = isLeft ? 1 : -1;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pOutTop[0], pOutTop[1]);
    ctx.lineTo(pInTop[0], pInTop[1]);
    ctx.quadraticCurveTo(pInTop[0] - dir * 10, (pInTop[1] + pTie[1]) * 0.5, pTie[0], pTie[1]);
    ctx.quadraticCurveTo(pTie[0] - dir * 14, (pTie[1] + pInBot[1]) * 0.5, pInBot[0], pInBot[1]);
    ctx.lineTo(pOutBot[0], pOutBot[1]);
    ctx.closePath();

    const cg = ctx.createLinearGradient(pOutTop[0], 0, pInTop[0], 0);
    for (let i = 0; i <= 12; i++) {
      cg.addColorStop(i / 12, i % 2 === 0 ? '#2b050b' : '#7c1425');
    }
    ctx.fillStyle = cg;
    ctx.fill();
    const shade = ctx.createLinearGradient(0, pOutTop[1], 0, pInBot[1]);
    shade.addColorStop(0, 'rgba(0,0,0,0.45)');
    shade.addColorStop(0.35, 'rgba(255,180,190,0.06)');
    shade.addColorStop(1, 'rgba(0,0,0,0.52)');
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.strokeStyle = '#1a0307';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Zlatno uže koje obuhvaća nabor zastora + mala kićanka
    const pOuterTie = cam.p(xOut, -0.45, zC);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(pOuterTie[0], pOuterTie[1]);
    ctx.quadraticCurveTo((pOuterTie[0] + pTie[0]) * 0.5, pTie[1] + 14, pTie[0], pTie[1]);
    ctx.stroke();
    ctx.fillStyle = '#f2d36b';
    ctx.beginPath();
    ctx.moveTo(pTie[0] - 4, pTie[1] + 2);
    ctx.lineTo(pTie[0] + 4, pTie[1] + 2);
    ctx.lineTo(pTie[0] + 7, pTie[1] + 24);
    ctx.lineTo(pTie[0] - 7, pTie[1] + 24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawStageCurtain(true);
  drawStageCurtain(false);

  // Gornji ukrasni kazališni zastor (valance) sa zlatnim rubom
  const valY = cam.p(0, 1.05, zStage - 0.06)[1];
  const valTop = cam.p(0, 1.25, zStage - 0.06)[1];
  const valL = cam.p(-3.65, 1.05, zStage - 0.06)[0];
  const valR = cam.p(3.65, 1.05, zStage - 0.06)[0];
  const segW = (valR - valL) / 3;
  for (let s = 0; s < 3; s++) {
    const x1 = valL + s * segW;
    const x2 = x1 + segW;
    const mid = (x1 + x2) / 2;
    const sag = s === 1 ? 42 : 34;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x1, valTop);
    ctx.lineTo(x2, valTop);
    ctx.lineTo(x2, valY);
    ctx.quadraticCurveTo(mid, valY + sag, x1, valY);
    ctx.closePath();
    const vg = ctx.createLinearGradient(0, valTop, 0, valY + sag);
    vg.addColorStop(0, '#3a0710');
    vg.addColorStop(0.55, '#7a1425');
    vg.addColorStop(1, '#2a050b');
    ctx.fillStyle = vg;
    ctx.fill();
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(x1, valY);
    ctx.quadraticCurveTo(mid, valY + sag, x2, valY);
    ctx.stroke();
    ctx.restore();
  }

  drawRoomVignette(ctx, 0.52);
  ctx.restore();
}

