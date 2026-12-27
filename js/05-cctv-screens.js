/**
 * js/05-cctv-screens.js — CCTV monitor, ekrani (Menu/Intro/Jumpscare/Victory/GameOver), Golden Freddy, kontrole miša/dodira/tipkovnice
 */
// ----------------------------------------------------------------------------
// 9. RENDERIRANJE CCTV MONITORA I SVIH 11 KAMERA
// ----------------------------------------------------------------------------
function renderCCTV() {
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = '#080b0a';
  ctx.fillRect(0, 0, W, H);

  const camId = state.currentCam;

  // --------------------------------------------------------------------------
  // VIZUALNI 3D PERSPEKTIVNI PRIKAZ SVIH 11 KAMERA (strogo odrezan unutar 900x720 prikaza)
  // --------------------------------------------------------------------------
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, ROOM_W, ROOM_H);
  ctx.clip();

  drawCameraRoomBackground(camId);

  // Ako je aktivan Dev Inspektor Soba: iscrtaj odabrane likove, a CCTV sučelje samo ako je uključeno
  if (state.cleanView) {
    if (state.devShowChars) {
      drawCharactersOnCamera(camId);
    }
    ctx.restore();
    if (!state.devShowCctvHud) {
      return;
    }
  } else {
    drawCharactersOnCamera(camId);
    ctx.restore();
  }

  // --------------------------------------------------------------------------
  // MEHANIKA KAZETOFONA / DONACIJSKE TRAKE (uvijek prikazana na CAM 5 + brzi bar)
  // --------------------------------------------------------------------------
  drawTapeMechanicUI();

  // --------------------------------------------------------------------------
  // INTERAKTIVNI TLOCRT SVIH 11 KAMERA (Desni donji kut)
  // --------------------------------------------------------------------------
  drawCCTVMap();

  // Zelena/Bijela CRT statika i okvir kamere
  for (let i = 0; i < 120; i++) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.08})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, Math.random() * 90, 2);
  }

  ctx.strokeStyle = '#aaa';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, W - 36, H - 36);

  // Crvena REC točka i naziv aktivne kamere
  if (Math.floor(Date.now() / 500) % 2 === 0) {
    ctx.fillStyle = '#ff2222';
    ctx.beginPath();
    ctx.arc(52, 54, 11, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px Courier New';
  ctx.textAlign = 'left';
  ctx.fillText(`REC // ${CAMERAS[camId].name}`, 75, 62);
}

// ----------------------------------------------------------------------------
// 3D PERSPEKTIVNE POZICIJE LIKOVA PO SOBAMA
// ----------------------------------------------------------------------------
const ROOM_SLOTS_3D = {
  '1A': [ // Show Stage: tri izvođača stoje na 3D drvenoj bini pod reflektorima
    { id: 'mudja', groundX: 450, groundY: 455, height: 230 },
    { id: 'baka', groundX: 295, groundY: 462, height: 215 },
    { id: 'choda', groundX: 605, groundY: 462, height: 215 }
  ],
  '1B': [ // Sala kafane: stoje u širokim prolazima među 3D stolovima
    { groundX: 330, groundY: 505, height: 195 },
    { groundX: 450, groundY: 415, height: 155 },
    { groundX: 570, groundY: 505, height: 195 }
  ],
  '2A': [ // Lijevi hodnik kad Baka vreba
    { groundX: 450, groundY: 535, height: 215 }
  ],
  '2B': [ // Lijevi slijepi kut - stoji pred vratima ureda (ne zaklanja plakat)
    { groundX: 465, groundY: 575, height: 275 }
  ],
  '3': [ // Špajza s pivom - stoji pod njihajućom žaruljom među gajbama
    { groundX: 450, groundY: 545, height: 215 }
  ],
  '4A': [ // Desni hodnik
    { groundX: 430, groundY: 425, height: 150 },
    { groundX: 520, groundY: 535, height: 215 }
  ],
  '4B': [ // Desni kut - krupni plan pred desnim vratima
    { groundX: 435, groundY: 575, height: 275 }
  ],
  '7': [ // Toaleti kafane - stoje u prolazu između WC kabina i umivaonika
    { groundX: 395, groundY: 495, height: 200 },
    { groundX: 540, groundY: 465, height: 185 }
  ]
};

function drawCameraRoomBackground(camId) {
  const hideChars = state.cleanView && !state.devShowChars;
  switch (camId) {
    case '1A': drawStageCAM1A(ctx); break;
    case '1B': drawDiningHallCAM1B(ctx); break;
    case '1C': drawGreenScreenCAM1C(ctx, getCharById('omco'), hideChars ? { stage: 0 } : state.entities.omco); break;
    case '2A': drawWestHallwayCAM2A(ctx, getCharById('omco'), hideChars ? { sprinting: false, sprintTimer: 0 } : state.entities.omco); break;
    case '2B': drawWestCornerCAM2B(ctx); break;
    case '3': drawSupplyClosetCAM3(ctx); break;
    case '4A': drawEastHallwayCAM4A(ctx); break;
    case '4B': drawEastCornerCAM4B(ctx); break;
    case '5': drawBackstageCAM5(ctx); break;
    case '6': drawKitchenCAM6(ctx, hideChars ? false : (state.entities.choda.loc === '6' || state.entities.mudja.loc === '6')); break;
    case '7': drawRestroomsCAM7(ctx); break;
    default:
      ctx.fillStyle = '#0a0d10';
      ctx.fillRect(0, 0, 900, 720);
      break;
  }
}

function drawCharactersOnCamera(camId) {
  if (camId === '1C' || camId === '5' || camId === '6') return;

  const present = [];
  ['mudja', 'baka', 'choda'].forEach(id => {
    if (state.entities[id].loc === camId) present.push(id);
  });
  if (present.length === 0) return;

  if (camId === '1A') {
    // Glavna bina - tri izvođača stoje uspravno na bini u 3D perspektivi
    // Dubinsko sortiranje (Z-sort) prema udaljenosti od kamere
    const sorted = present.map(id => ({
      id,
      ch: getCharById(id),
      slot: ROOM_SLOTS_3D['1A'].find(s => s.id === id)
    })).filter(item => item.slot).sort((a, b) => a.slot.groundY - b.slot.groundY);

    sorted.forEach(({ ch, slot }) => {
      // Kontaktna 3D eliptična sjena pod nogama na drvenom podu bine
      ctx.save();
      const shadowGrad = ctx.createRadialGradient(slot.groundX, slot.groundY - 3, 6, slot.groundX, slot.groundY - 3, slot.height * 0.28);
      shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
      shadowGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.35)');
      shadowGrad.addColorStop(1, 'transparent');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(slot.groundX, slot.groundY - 3, slot.height * 0.28, slot.height * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawFullBodyAnimatronic(ctx, ch, slot.groundX, slot.groundY, slot.height, 'stage', 1.0);
    });
    return;
  }

  // Ostale sobe - prirodna visina i položaj na podu u 3D perspektivi
  let slots = ROOM_SLOTS_3D[camId] || [{ groundX: 450, groundY: 480, height: 200 }];
  if (camId === '4B' && present.length > 1) {
    // Ako su i Choda i Muđa istodobno u desnom kutu 4B, stoje jedno uz drugo
    slots = [
      { groundX: 420, groundY: 575, height: 280 },
      { groundX: 580, groundY: 575, height: 280 }
    ];
  }
  present.forEach((id, index) => {
    const ch = getCharById(id);
    const slot = slots[Math.min(index, slots.length - 1)];
    const ambient = (camId === '3' || camId === '2B' || camId === '4B') ? 0.78 : 0.92;

    // Kontaktna sjena na podu
    ctx.save();
    const shadowGrad = ctx.createRadialGradient(slot.groundX, slot.groundY - 3, 5, slot.groundX, slot.groundY - 3, slot.height * 0.25);
    shadowGrad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
    shadowGrad.addColorStop(0.5, 'rgba(0, 0, 0, 0.3)');
    shadowGrad.addColorStop(1, 'transparent');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(slot.groundX, slot.groundY - 3, slot.height * 0.25, slot.height * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawFullBodyAnimatronic(ctx, ch, slot.groundX, slot.groundY, slot.height, 'room', ambient);
  });
}

function drawTapeMechanicUI() {
  const boxX = 45;
  const boxY = 535;
  const boxW = 390;
  const boxH = 115;

  ctx.fillStyle = 'rgba(12, 16, 22, 0.92)';
  ctx.strokeStyle = state.tapeCharge < 30 ? '#ff2222' : '#33ff55';
  ctx.lineWidth = 2;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px Courier New';
  ctx.textAlign = 'left';
  ctx.fillText(`📻 DONACIJSKA TRAKA (${getCharById('puppet').name}): ${Math.ceil(state.tapeCharge)}%`, boxX + 14, boxY + 26);

  // Progress bar trake
  ctx.fillStyle = '#222';
  ctx.fillRect(boxX + 14, boxY + 36, boxW - 28, 18);
  ctx.fillStyle = state.tapeCharge < 30 ? '#ff2222' : '#33ff55';
  ctx.fillRect(boxX + 14, boxY + 36, (boxW - 28) * (state.tapeCharge / 100), 18);

  // Gumb za premotavanje (radi na CAM 5, ili prebacuje na CAM 5 kad se klikne)
  const onCam5 = state.currentCam === '5';
  ctx.fillStyle = onCam5 ? (state.windingTape ? '#ffaa00' : '#1b4d26') : '#333842';
  ctx.fillRect(boxX + 14, boxY + 64, boxW - 28, 38);
  ctx.strokeStyle = '#fff';
  ctx.strokeRect(boxX + 14, boxY + 64, boxW - 28, 38);

  ctx.fillStyle = onCam5 && state.windingTape ? '#000' : '#fff';
  ctx.textAlign = 'center';
  const tapeBtnLabel = onCam5
    ? '⏪ DRŽI MIŠ: PREMATAJ TRAKU'
    : '👉 PREBACI NA CAM 5 (KAZETOFON)';
  fillTextFit(ctx, tapeBtnLabel, boxX + boxW / 2, boxY + 88, boxW - 48, 13);
}

function drawCCTVMap() {
  ctx.save();

  // 1. Suptilna tamna staklena podloga za tlocrt s taktičkim HUD kutovima
  const mapBackX = 890;
  const mapBackY = 330;
  const mapBackW = 370;
  const mapBackH = 355;

  ctx.fillStyle = 'rgba(6, 12, 18, 0.85)';
  ctx.fillRect(mapBackX, mapBackY, mapBackW, mapBackH);
  ctx.strokeStyle = 'rgba(50, 75, 100, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(mapBackX, mapBackY, mapBackW, mapBackH);

  // HUD kutne oznake
  const bLen = 12;
  ctx.strokeStyle = 'rgba(90, 150, 220, 0.8)';
  ctx.lineWidth = 2;
  // Gornji lijevi
  ctx.beginPath();
  ctx.moveTo(mapBackX, mapBackY + bLen); ctx.lineTo(mapBackX, mapBackY); ctx.lineTo(mapBackX + bLen, mapBackY);
  // Gornji desni
  ctx.moveTo(mapBackX + mapBackW - bLen, mapBackY); ctx.lineTo(mapBackX + mapBackW, mapBackY); ctx.lineTo(mapBackX + mapBackW, mapBackY + bLen);
  // Donji lijevi
  ctx.moveTo(mapBackX, mapBackY + mapBackH - bLen); ctx.lineTo(mapBackX, mapBackY + mapBackH); ctx.lineTo(mapBackX + bLen, mapBackY + mapBackH);
  // Donji desni
  ctx.moveTo(mapBackX + mapBackW - bLen, mapBackY + mapBackH); ctx.lineTo(mapBackX + mapBackW, mapBackY + mapBackH); ctx.lineTo(mapBackX + mapBackW, mapBackY + mapBackH - bLen);
  ctx.stroke();

  // Naslov tlocrta u FNaF terminal stilu
  ctx.fillStyle = 'rgba(120, 175, 230, 0.75)';
  ctx.font = 'bold 10px "Courier New", Courier, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('FACILITY MAP // CCTV', mapBackX + 14, mapBackY + 18);

  // 2. ISPUNA PODOVA (Blueprint poluprozirna plavkasto-tamna boja)
  ctx.fillStyle = 'rgba(18, 28, 42, 0.72)';

  // Glavne prostorije
  ctx.fillRect(1025, 350, 80, 48);   // 1A Bina
  ctx.fillRect(1045, 398, 40, 17);   // Bina -> Sala vrat
  ctx.fillRect(985, 415, 160, 60);   // 1B Sala
  ctx.fillRect(915, 405, 55, 50);    // 5 Backstage
  ctx.fillRect(970, 422, 15, 20);    // 5 -> Sala
  ctx.fillRect(915, 468, 55, 50);    // 1C Pirate Cove
  ctx.fillRect(970, 478, 15, 20);    // 1C -> Lijevi hodnik
  ctx.fillRect(915, 535, 55, 50);    // 3 Špajza
  ctx.fillRect(970, 545, 15, 20);    // 3 -> Lijevi hodnik
  ctx.fillRect(1160, 405, 55, 50);   // 7 Toaleti
  ctx.fillRect(1145, 422, 15, 20);   // 7 -> Sala
  ctx.fillRect(1175, 455, 25, 13);   // 7 -> 6 prolaz
  ctx.fillRect(1160, 468, 55, 50);   // 6 Kuhinja
  ctx.fillRect(1145, 478, 15, 20);   // 6 -> Desni hodnik
  ctx.fillRect(985, 475, 45, 125);   // Lijevi hodnik (2A i 2B)
  ctx.fillRect(985, 600, 47, 30);    // Lijevi hodnik zavoj u ured
  ctx.fillRect(1100, 475, 45, 125);  // Desni hodnik (4A i 4B)
  ctx.fillRect(1098, 600, 47, 30);   // Desni hodnik zavoj u ured
  ctx.fillRect(1032, 605, 66, 40);   // Ured (YOU)

  // 3. ARHITEKTONSKE BLUEPRINT LINIJE (Čiste svijetlosive/svijetloplave linije bez prekida)
  ctx.strokeStyle = '#d4e4f4';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'miter';

  ctx.beginPath();

  // --- SHOW STAGE (CAM 1A) ---
  ctx.moveTo(1045, 398);
  ctx.lineTo(1025, 398);
  ctx.lineTo(1025, 350);
  ctx.lineTo(1105, 350);
  ctx.lineTo(1105, 398);
  ctx.lineTo(1085, 398);
  // Prolaz 1A -> 1B
  ctx.moveTo(1045, 398); ctx.lineTo(1045, 415);
  ctx.moveTo(1085, 398); ctx.lineTo(1085, 415);

  // --- SALA (CAM 1B) GORNJI ZIDOVI ---
  ctx.moveTo(1045, 415); ctx.lineTo(985, 415);
  ctx.moveTo(1085, 415); ctx.lineTo(1145, 415);

  // --- BACKSTAGE (CAM 5) ---
  ctx.moveTo(985, 415);
  ctx.lineTo(985, 422);
  ctx.lineTo(970, 422);
  ctx.lineTo(970, 405);
  ctx.lineTo(915, 405);
  ctx.lineTo(915, 455);
  ctx.lineTo(970, 455);
  ctx.lineTo(970, 442);
  ctx.lineTo(985, 442);

  // Zid sale između Backstagea i Covea
  ctx.moveTo(985, 442); ctx.lineTo(985, 478);

  // --- PIRATE COVE (CAM 1C) ---
  ctx.moveTo(985, 478);
  ctx.lineTo(970, 478);
  ctx.lineTo(970, 468);
  ctx.lineTo(915, 468);
  ctx.lineTo(915, 518);
  ctx.lineTo(970, 518);
  ctx.lineTo(970, 498);
  ctx.lineTo(985, 498);

  // Zid lijevog hodnika između Covea i Špajze
  ctx.moveTo(985, 498); ctx.lineTo(985, 545);

  // --- ŠPAJZA (CAM 3) ---
  ctx.moveTo(985, 545);
  ctx.lineTo(970, 545);
  ctx.lineTo(970, 535);
  ctx.lineTo(915, 535);
  ctx.lineTo(915, 585);
  ctx.lineTo(970, 585);
  ctx.lineTo(970, 565);
  ctx.lineTo(985, 565);

  // Vanjski zid lijevog hodnika do ureda
  ctx.moveTo(985, 565);
  ctx.lineTo(985, 630);
  ctx.lineTo(1032, 630);

  // Unutrašnji zid lijevog hodnika (prema centralnom dvorištu)
  ctx.moveTo(1030, 475);
  ctx.lineTo(1030, 605);
  ctx.lineTo(1032, 605);

  // Donji zid sale između hodnika
  ctx.moveTo(1030, 475); ctx.lineTo(1100, 475);

  // --- TOALETI (CAM 7) ---
  ctx.moveTo(1145, 415);
  ctx.lineTo(1145, 422);
  ctx.lineTo(1160, 422);
  ctx.lineTo(1160, 405);
  ctx.lineTo(1215, 405);
  ctx.lineTo(1215, 455);
  ctx.lineTo(1200, 455);

  ctx.moveTo(1145, 442);
  ctx.lineTo(1160, 442);
  ctx.lineTo(1160, 455);
  ctx.lineTo(1175, 455);

  // Vratni prolaz 7 -> 6 (Kuhinja)
  ctx.moveTo(1175, 455); ctx.lineTo(1175, 468);
  ctx.moveTo(1200, 455); ctx.lineTo(1200, 468);

  // Zid sale između Toaleta i Kuhinje
  ctx.moveTo(1145, 442); ctx.lineTo(1145, 478);

  // --- KUHINJA (CAM 6) ---
  ctx.moveTo(1200, 468);
  ctx.lineTo(1215, 468);
  ctx.lineTo(1215, 518);
  ctx.lineTo(1160, 518);
  ctx.lineTo(1160, 498);
  ctx.lineTo(1145, 498);

  ctx.moveTo(1175, 468);
  ctx.lineTo(1160, 468);
  ctx.lineTo(1160, 478);
  ctx.lineTo(1145, 478);

  // Vanjski zid desnog hodnika do ureda
  ctx.moveTo(1145, 498);
  ctx.lineTo(1145, 630);
  ctx.lineTo(1098, 630);

  // Unutrašnji zid desnog hodnika
  ctx.moveTo(1100, 475);
  ctx.lineTo(1100, 605);
  ctx.lineTo(1098, 605);

  // --- URED (OFFICE / YOU) GORNJI I DONJI ZID ---
  ctx.moveTo(1032, 605); ctx.lineTo(1098, 605);
  ctx.moveTo(1032, 645); ctx.lineTo(1098, 645);
  ctx.moveTo(1032, 630); ctx.lineTo(1032, 645);
  ctx.moveTo(1098, 630); ctx.lineTo(1098, 645);

  ctx.stroke();

  // 4. VRATA UREDA (Ako su zatvorena, svijetli neonska crvena sigurnosna barijera!)
  if (state.leftDoorClosed) {
    ctx.strokeStyle = '#ff2233';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#ff2233';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(1032, 605); ctx.lineTo(1032, 630);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
  if (state.rightDoorClosed) {
    ctx.strokeStyle = '#ff2233';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#ff2233';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(1098, 605); ctx.lineTo(1098, 630);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // 5. OZNAKA "YOU" U UREDU (FNaF 1 autentični radar marker)
  const pulse = (Math.sin(Date.now() * 0.007) + 1) * 0.5;
  ctx.fillStyle = `rgba(50, 255, 90, ${0.5 + pulse * 0.5})`;
  ctx.shadowColor = '#32ff5a';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.arc(1065, 620, 3.5 + pulse * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 10px "Courier New", Courier, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('YOU', 1065, 637);

  // 6. DUGMAD KAMERA (Čisti hardverski FNaF gumbi bez natrpanih naziva soba)
  Object.values(CAMERAS).forEach(cam => {
    const isSelected = state.currentCam === cam.id;
    const bW = 40;
    const bH = 20;
    const bx = cam.x - bW / 2;
    const by = cam.y - bH / 2;

    if (isSelected) {
      ctx.fillStyle = '#2ee855';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#2ee855';
      ctx.shadowBlur = 10;
    } else {
      ctx.fillStyle = '#141923';
      ctx.strokeStyle = '#506478';
      ctx.lineWidth = 1.5;
      ctx.shadowBlur = 0;
    }

    ctx.fillRect(bx, by, bW, bH);
    ctx.strokeRect(bx, by, bW, bH);
    ctx.shadowBlur = 0;

    ctx.fillStyle = isSelected ? '#000000' : '#d4e0ee';
    ctx.font = 'bold 10px "Courier New", Courier, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`CAM ${cam.id}`, cam.x, by + 14);
  });

  ctx.restore();
}

// ----------------------------------------------------------------------------
// 10. GLAVNA RENDER PETLJA (Jumpscare, Victory, Game Over, Menu)
// ----------------------------------------------------------------------------
// Detaljni, jezoviti FNaF-stil animatronik u sredini glavnog menija (radi za Default i Max471/Custom!)
function renderMenuHeroAnimatronic(ctx, charCfg) {
  const W = canvas.width;
  const H = canvas.height;
  const now = Date.now();
  const cx = 602;
  const headY = 304;
  const headR = 104;

  // 1. Mrkli mrak + uski horor reflektor odozgo kroz prašinu i izmaglicu
  ctx.fillStyle = '#050508';
  ctx.fillRect(0, 0, W, H);

  // Volumetrijski snop svjetla odozgo na lika
  const beamG = ctx.createLinearGradient(0, 0, 0, H);
  beamG.addColorStop(0, 'rgba(210, 175, 130, 0.14)');
  beamG.addColorStop(0.42, 'rgba(155, 65, 50, 0.10)');
  beamG.addColorStop(0.82, 'rgba(30, 10, 12, 0.04)');
  beamG.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = beamG;
  ctx.beginPath();
  ctx.moveTo(cx - 85, 0);
  ctx.lineTo(cx + 85, 0);
  ctx.lineTo(cx + 275, H);
  ctx.lineTo(cx - 275, H);
  ctx.closePath();
  ctx.fill();

  // Jezovita crvena pozadinska aura iza ramena
  const halo = ctx.createRadialGradient(cx, headY + 45, 35, cx, headY + 75, 300);
  halo.addColorStop(0, 'rgba(175, 28, 28, 0.24)');
  halo.addColorStop(0.55, 'rgba(42, 12, 16, 0.14)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  // Plutajuće čestice prašine u svjetlu
  ctx.fillStyle = 'rgba(255, 225, 185, 0.22)';
  for (let m = 0; m < 18; m++) {
    const mx = cx + Math.sin(now * 0.00045 + m * 2.3) * 190;
    const my = ((m * 47 + now * 0.015) % (H - 80)) + 40;
    ctx.beginPath();
    ctx.arc(mx, my, 1 + (m % 2) * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // FNaF-1 nasumični horor trzaj glave i očiju
  const glitchBucket = Math.floor(now / 115);
  const glitchRand = prand(glitchBucket * 13.7);
  const isHorrorTwitch = glitchRand > 0.915;
  const isSevereGlitch = glitchRand > 0.968;
  const breath = Math.sin(now * 0.0022) * 4.5;
  const headSnap = isHorrorTwitch ? (prand(glitchBucket * 3.1) - 0.5) * 0.28 : Math.sin(now * 0.0014) * 0.025;
  const twitchX = isHorrorTwitch ? (prand(glitchBucket * 7.3) - 0.5) * 14 : 0;

  // Paleta prilagođena mračnoj horor rasvjeti
  const baseCol = charCfg.color || '#aa5522';
  const suitHi = shadeHex(baseCol, 16);
  const suitMid = shadeHex(baseCol, -24);
  const suitLo = shadeHex(baseCol, -68);
  const suitDeep = shadeHex(baseCol, -96);

  const metalGrad = (x0, x1) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#171a20');
    g.addColorStop(0.32, '#8b95a6');
    g.addColorStop(0.68, '#414854');
    g.addColorStop(1, '#0e1014');
    return g;
  };

  ctx.save();
  ctx.translate(0, breath);

  // 2. MASIVNA ARTIKULIRANA RAMENA I RUKE (LIJEVA U SJENI, DESNA DRŽI MIKROFON)
  // Tamne šupljine ramenih zglobova + čelični nosači i viseće žice
  [-1, 1].forEach((side) => {
    const sx = cx + side * 116;
    const sy = 486;
    ctx.fillStyle = '#090a0e';
    ctx.beginPath();
    ctx.arc(sx, sy, 34, 0, Math.PI * 2);
    ctx.fill();
    // Čelični zglob ramena
    const sg = ctx.createRadialGradient(sx - 6, sy - 6, 2, sx, sy, 24);
    sg.addColorStop(0, '#788294');
    sg.addColorStop(0.6, '#2d333e');
    sg.addColorStop(1, '#0d0f13');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, 22, 0, Math.PI * 2);
    ctx.fill();
    // Pokidane žice iz ramenih šupljina
    ctx.strokeStyle = side < 0 ? '#7a1216' : '#1b3d6e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(sx - side * 12, sy - 10);
    ctx.bezierCurveTo(sx + side * 6, sy + 28, sx - side * 18, sy + 46, sx + side * 4, sy + 72);
    ctx.stroke();
  });

  // Lijeva ruka visi teško uz tijelo u dubokoj sjeni
  ctx.save();
  const lArmG = ctx.createLinearGradient(cx - 178, 0, cx - 106, 0);
  lArmG.addColorStop(0, suitDeep);
  lArmG.addColorStop(0.45, suitLo);
  lArmG.addColorStop(1, '#090608');
  ctx.fillStyle = lArmG;
  ctx.beginPath();
  ctx.roundRect(cx - 166, 488, 58, 152, 26);
  ctx.fill();
  ctx.strokeStyle = '#090608';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Metalni zglob lakta i podlaktica prema dnu
  ctx.fillStyle = metalGrad(cx - 156, cx - 122);
  ctx.beginPath(); ctx.arc(cx - 137, 646, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lArmG;
  ctx.beginPath(); ctx.roundRect(cx - 160, 654, 50, 90, 22); ctx.fill();
  ctx.restore();

  // Desna nadlaktica (spušta se do lakta, podlaktica ide ISPRED torza do ruke s mikrofonom!)
  ctx.save();
  const rArmG = ctx.createLinearGradient(cx + 106, 0, cx + 178, 0);
  rArmG.addColorStop(0, suitLo);
  rArmG.addColorStop(0.35, suitMid);
  rArmG.addColorStop(1, suitDeep);
  ctx.fillStyle = rArmG;
  ctx.beginPath();
  ctx.roundRect(cx + 108, 488, 58, 138, 26);
  ctx.fill();
  ctx.strokeStyle = '#090608';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Zglob lakta
  ctx.fillStyle = metalGrad(cx + 120, cx + 154);
  ctx.beginPath(); ctx.arc(cx + 137, 626, 17, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 3. MASIVNI 3D TORZO ANIMATRONIKA S OGREBOTINAMA, ŠAVOVIMA, MAŠNOM I GUMBIMA
  const torsoG = ctx.createRadialGradient(cx - 32, 515, 22, cx, 575, 175);
  torsoG.addColorStop(0, suitHi);
  torsoG.addColorStop(0.42, suitMid);
  torsoG.addColorStop(0.78, suitLo);
  torsoG.addColorStop(1, suitDeep);
  ctx.fillStyle = torsoG;
  ctx.beginPath();
  ctx.moveTo(cx - 104, 464);
  ctx.bezierCurveTo(cx - 134, 510, cx - 126, 650, cx - 96, 725);
  ctx.lineTo(cx + 96, 725);
  ctx.bezierCurveTo(cx + 126, 650, cx + 134, 510, cx + 104, 464);
  ctx.quadraticCurveTo(cx, 434, cx - 104, 464);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#070609';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Suptilni crveni rim-light rub s desne strane torza
  ctx.strokeStyle = 'rgba(220, 45, 45, 0.25)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx + 102, 468);
  ctx.bezierCurveTo(cx + 128, 515, cx + 122, 620, cx + 102, 700);
  ctx.stroke();

  // Svjetliji prošiveni trbuh sa sjenama istrošenosti i prljavštine
  const bellyG = ctx.createRadialGradient(cx - 18, 555, 14, cx, 595, 118);
  bellyG.addColorStop(0, shadeHex(baseCol, 34));
  bellyG.addColorStop(0.55, shadeHex(baseCol, -8));
  bellyG.addColorStop(1, shadeHex(baseCol, -68));
  ctx.fillStyle = bellyG;
  ctx.beginPath();
  ctx.ellipse(cx, 592, 82, 108, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Istrošene mrlje, ogrebotine i napukli šav na prsima
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 66, 512); ctx.lineTo(cx - 42, 530); ctx.lineTo(cx - 50, 544);
  ctx.moveTo(cx + 58, 540); ctx.lineTo(cx + 76, 560);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx - 48, 575, 18, 12, 0.3, 0, Math.PI * 2);
  ctx.ellipse(cx + 42, 625, 22, 14, -0.2, 0, Math.PI * 2);
  ctx.fill();

  // Dva crna lakirana gumba na prsima
  [546, 596].forEach((by) => {
    ctx.fillStyle = '#090a0d';
    ctx.beginPath(); ctx.arc(cx, by, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2d323d'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.arc(cx - 3, by - 3, 2.8, 0, Math.PI * 2); ctx.fill();
  });

  // 4. DUBOKI MEHANIČKI OVRATNIK, HIDRAULIČNI CILINDRI VRATA I ŽICE
  ctx.fillStyle = '#050609';
  ctx.beginPath();
  ctx.ellipse(cx, 456, 62, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b1f27';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Čelični vrat i bočni hidraulični klipovi
  ctx.fillStyle = metalGrad(cx - 22, cx + 22);
  ctx.fillRect(cx - 20, 396, 40, 68);
  [-30, 30].forEach((ox) => {
    ctx.fillStyle = metalGrad(cx + ox - 7, cx + ox + 7);
    ctx.fillRect(cx + ox - 6, 408, 12, 52);
    ctx.fillStyle = '#161920';
    ctx.fillRect(cx + ox - 8, 428, 16, 6);
  });
  // Rebra na središnjem čeličnom stupu vrata
  ctx.fillStyle = '#12151b';
  for (let ry = 408; ry <= 448; ry += 10) ctx.fillRect(cx - 22, ry, 44, 3);
  // Izlazeće žice iz vrata
  ctx.strokeStyle = '#991818';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - 22, 418); ctx.quadraticCurveTo(cx - 46, 442, cx - 34, 464);
  ctx.stroke();
  ctx.strokeStyle = '#25528a';
  ctx.beginPath();
  ctx.moveTo(cx + 22, 422); ctx.quadraticCurveTo(cx + 44, 440, cx + 32, 462);
  ctx.stroke();

  // Velika 3D tamna baršunasta leptir-mašna ispod vrata
  ctx.save();
  const bowG = ctx.createLinearGradient(cx - 56, 462, cx + 56, 512);
  bowG.addColorStop(0, '#09090d');
  bowG.addColorStop(0.5, '#252730');
  bowG.addColorStop(1, '#060609');
  ctx.fillStyle = bowG;
  ctx.beginPath();
  ctx.moveTo(cx - 6, 486);
  ctx.lineTo(cx - 54, 462);
  ctx.quadraticCurveTo(cx - 62, 486, cx - 54, 510);
  ctx.closePath();
  ctx.moveTo(cx + 6, 486);
  ctx.lineTo(cx + 54, 462);
  ctx.quadraticCurveTo(cx + 62, 486, cx + 54, 510);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3a3e4a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#14161c';
  ctx.beginPath(); ctx.roundRect(cx - 12, 474, 24, 24, 6); ctx.fill(); ctx.stroke();
  ctx.restore();

  // Desna podlaktica savijena prema prsima + artikulirana šaka s mikrofonom!
  const handX = cx + 80;
  const handY = 568;
  ctx.save();
  const faAng = Math.atan2(handY - 626, handX - (cx + 137));
  const faLen = Math.hypot(handX - (cx + 137), handY - 626);
  ctx.translate(cx + 137, 626);
  ctx.rotate(faAng);
  const faG = ctx.createLinearGradient(0, -24, 0, 24);
  faG.addColorStop(0, suitHi);
  faG.addColorStop(0.5, suitMid);
  faG.addColorStop(1, suitDeep);
  ctx.fillStyle = faG;
  ctx.beginPath();
  ctx.roundRect(-14, -22, faLen + 20, 44, 20);
  ctx.fill();
  ctx.strokeStyle = '#090608';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Metalni prsten ručnog zgloba
  ctx.fillStyle = '#252a33';
  ctx.fillRect(faLen - 8, -16, 12, 32);
  ctx.restore();

  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(-0.22);
  // Drška mikrofona
  ctx.fillStyle = '#101217';
  ctx.fillRect(-5, -36, 10, 82);
  // Kromirana glava mikrofona s rešetkom
  const micG = ctx.createRadialGradient(-5, -48, 2, 0, -44, 20);
  micG.addColorStop(0, '#eef5ff');
  micG.addColorStop(0.45, '#8c96a6');
  micG.addColorStop(1, '#262b34');
  ctx.fillStyle = micG;
  ctx.beginPath(); ctx.arc(0, -44, 18, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#181b22'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(15,18,24,0.65)';
  ctx.lineWidth = 1.3;
  for (let mg = -54; mg <= -34; mg += 5) {
    ctx.beginPath(); ctx.moveTo(-14, mg); ctx.lineTo(14, mg); ctx.stroke();
  }
  // Animatronik prsti stisnuti oko mikrofona
  for (let f = 0; f < 4; f++) {
    ctx.fillStyle = f % 2 === 0 ? suitLo : suitDeep;
    ctx.beginPath();
    ctx.roundRect(-18, -14 + f * 12, 34, 10, 4);
    ctx.fill();
    ctx.strokeStyle = '#070609';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();

  // 5. DETALJNA, STRAŠNA 3D GLAVA ANIMATRONIKA (S TRZAJEM I KROMATSKIM GLITCHEM!)
  ctx.save();
  ctx.translate(cx + twitchX, headY);
  ctx.rotate(headSnap);

  // Medvjeđe uši na vidljivim čeličnim nosačima (prikazane u oba preseta!)
  [-1, 1].forEach((side) => {
    const ex = side * headR * 0.88;
    const ey = -headR * 0.78;
    ctx.fillStyle = metalGrad(ex - 7, ex + 7);
    ctx.fillRect(ex - 5, ey + 18, 10, 32);
    const eg = ctx.createRadialGradient(ex - 8, ey - 8, 3, ex, ey, 36);
    eg.addColorStop(0, suitHi);
    eg.addColorStop(0.65, suitMid);
    eg.addColorStop(1, suitDeep);
    ctx.fillStyle = eg;
    ctx.beginPath(); ctx.arc(ex, ey, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#08070a'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.fillStyle = shadeHex(baseCol, -72);
    ctx.beginPath(); ctx.arc(ex, ey, 17, 0, Math.PI * 2); ctx.fill();
  });

  // Visoki 3D crni cilindar (Top Hat) s crvenom vrpcom i sjenom
  ctx.save();
  ctx.translate(0, -headR * 0.98);
  ctx.rotate(-0.04);
  const hatG = ctx.createLinearGradient(-44, 0, 44, 0);
  hatG.addColorStop(0, '#07080b');
  hatG.addColorStop(0.32, '#2d323e');
  hatG.addColorStop(0.7, '#11131a');
  hatG.addColorStop(1, '#040507');
  ctx.fillStyle = hatG;
  ctx.beginPath(); ctx.ellipse(0, 0, 62, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1b1f28'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-40, 0); ctx.lineTo(-46, -78); ctx.lineTo(46, -78); ctx.lineTo(40, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#8e141c';
  ctx.fillRect(-41, -18, 82, 12);
  ctx.restore();

  // Slušalice (obruč + masivne tamnocrvene školjke sa sjajem)
  ctx.strokeStyle = '#14171f';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, headR * 1.07, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.strokeStyle = '#363d4c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, headR * 1.09, Math.PI * 1.18, Math.PI * 1.82);
  ctx.stroke();
  ctx.lineCap = 'butt';
  [-1, 1].forEach((side) => {
    const ex = side < 0 ? -headR * 1.18 : headR * 0.94;
    const cupG = ctx.createLinearGradient(ex, 0, ex + 26, 0);
    cupG.addColorStop(0, '#4a080c');
    cupG.addColorStop(0.45, '#b81a24');
    cupG.addColorStop(1, '#2d0407');
    ctx.fillStyle = cupG;
    ctx.beginPath(); ctx.roundRect(ex, -34, 25, 68, 9); ctx.fill();
    ctx.strokeStyle = '#090a0d'; ctx.lineWidth = 2; ctx.stroke();
  });

  if (charCfg.customImg && drawCircularCoverImage(ctx, charCfg.customImg, 0, 0, headR, '#0e1017', isSevereGlitch ? 'rgba(180, 15, 20, 0.38)' : null)) {
    // Horor rasvjeta odozgo + duboka sjena ruba da se custom lice sablasno uklopi u tijelo animatronika
    const fVig = ctx.createRadialGradient(-18, -26, headR * 0.35, 0, 0, headR);
    fVig.addColorStop(0, 'rgba(255, 210, 165, 0.05)');
    fVig.addColorStop(0.62, 'rgba(6, 7, 12, 0.25)');
    fVig.addColorStop(1, isHorrorTwitch ? 'rgba(125, 8, 12, 0.85)' : 'rgba(5, 6, 10, 0.88)');
    ctx.fillStyle = fVig;
    ctx.beginPath(); ctx.arc(0, 0, headR, 0, Math.PI * 2); ctx.fill();

    // Teški metalni okvir maske sa zakovicama
    ctx.strokeStyle = isHorrorTwitch ? '#aa1a1e' : '#262b36';
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.arc(0, 0, headR, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, headR - 3, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    // 6 metalnih zakovica po rubu maske
    ctx.fillStyle = '#5a6374';
    for (let rv = 0; rv < 6; rv++) {
      const a = (rv / 6) * Math.PI * 2 + 0.5;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * headR, Math.sin(a) * headR, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // DEFAULT HOROR VEKTORSKA GLAVA ANIMATRONIKA (FNaF 1 RAZINA DETALJA!)
    // A. Zglobna donja čeljust s tamnim razmakom i metalnim šarkama
    const jawDrop = isHorrorTwitch ? 18 : 5 + Math.sin(now * 0.0022) * 2;
    // Metalne šarke čeljusti s obje strane
    ctx.fillStyle = metalGrad(-68, 68);
    ctx.fillRect(-56, 36, 10, 38 + jawDrop);
    ctx.fillRect(46, 36, 10, 38 + jawDrop);

    // Mračna unutrašnjost usta + unutarnji čelični endoskelet zubi!
    ctx.fillStyle = '#040204';
    ctx.beginPath();
    ctx.roundRect(-52, 30, 104, 52 + jawDrop, 16);
    ctx.fill();
    ctx.fillStyle = '#687282';
    for (let et = -3; et <= 3; et++) {
      ctx.fillRect(et * 12 - 3.5, 42, 7, 10);
      ctx.fillRect(et * 12 - 3.5, 58 + jawDrop * 0.65, 7, 10);
    }

    // Donja čeljust odijela + požutjeli animatronik zubi
    const jG = ctx.createLinearGradient(-64, 62, 64, 108 + jawDrop);
    jG.addColorStop(0, suitMid);
    jG.addColorStop(0.55, suitLo);
    jG.addColorStop(1, suitDeep);
    ctx.fillStyle = jG;
    ctx.beginPath();
    ctx.roundRect(-58, 62 + jawDrop, 116, 44, 22);
    ctx.fill();
    ctx.strokeStyle = '#070609'; ctx.lineWidth = 2.5; ctx.stroke();

    for (let t = -3; t <= 3; t++) {
      const tx = t * 14.5;
      ctx.fillStyle = '#dcd4bc';
      ctx.beginPath(); ctx.roundRect(tx - 5.5, 51 + jawDrop, 11, 15, 3); ctx.fill();
      ctx.strokeStyle = '#2b2418'; ctx.lineWidth = 1; ctx.stroke();
    }

    // B. Gornja lubanja i teški obrazi animatronika
    const hdG = ctx.createRadialGradient(-26, -34, 12, 0, -4, headR * 1.1);
    hdG.addColorStop(0, suitHi);
    hdG.addColorStop(0.45, suitMid);
    hdG.addColorStop(0.82, suitLo);
    hdG.addColorStop(1, suitDeep);
    ctx.fillStyle = hdG;
    ctx.beginPath();
    ctx.ellipse(0, -10, headR * 0.94, headR * 0.86, 0, 0, Math.PI * 2);
    ctx.fill();
    // Širi donji obrazi (Freddy silueta)
    ctx.beginPath();
    ctx.ellipse(-52, 24, 48, 36, -0.18, 0, Math.PI * 2);
    ctx.ellipse(52, 24, 48, 36, 0.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#070609';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, -10, headR * 0.94, headR * 0.86, 0, Math.PI * 0.95, Math.PI * 2.05);
    ctx.stroke();

    // Ogrebotine, vertikalni šavovi maske i mrlje po licu
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -96); ctx.lineTo(0, -42);
    ctx.moveTo(-64, -36); ctx.lineTo(-42, -16);
    ctx.moveTo(58, -50); ctx.lineTo(44, -24);
    ctx.stroke();

    // C. Duboke crne šuplje očne duplje + jezovite oči
    const eyeSep = 37;
    const eyeY = -20;
    [-1, 1].forEach((side) => {
      const ex = side * eyeSep;
      // Uvučena crna rupa oka
      ctx.fillStyle = '#020204';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 26, 22, side * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();

      if (isHorrorTwitch) {
        // Horor "silver eyes" — crne duplje s ubojitim svijetlećim točkicama!
        ctx.save();
        ctx.fillStyle = isSevereGlitch ? '#ff2a2a' : '#ffffff';
        ctx.shadowColor = isSevereGlitch ? '#ff0000' : '#ffffff';
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(ex, eyeY, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        // Poluotvorene teške vjeđe + hladne staklaste oči koje zure u igrača
        const ebG = ctx.createRadialGradient(ex - 4, eyeY - 3, 2, ex, eyeY, 17);
        ebG.addColorStop(0, '#cfd8e6');
        ebG.addColorStop(0.6, '#6e7a8c');
        ebG.addColorStop(1, '#1a1e26');
        ctx.fillStyle = ebG;
        ctx.beginPath(); ctx.arc(ex, eyeY + 1, 16, 0, Math.PI * 2); ctx.fill();
        // Plavkasta šarenica i sitna zjenica
        ctx.fillStyle = '#3a78a8';
        ctx.beginPath(); ctx.arc(ex, eyeY + 1, 7.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#050608';
        ctx.beginPath(); ctx.arc(ex, eyeY + 1, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath(); ctx.arc(ex - 2.5, eyeY - 2, 2.2, 0, Math.PI * 2); ctx.fill();
        // Teški spušteni gornji kapak (daje sablasni polupospani izraz!)
        ctx.fillStyle = suitLo;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY - 12, 24, 12, side * 0.08, 0, Math.PI);
        ctx.fill();
        ctx.strokeStyle = '#070609'; ctx.lineWidth = 2; ctx.stroke();
      }
    });

    // Teške namrštene obrve koje bacaju sjenu na oči
    ctx.fillStyle = '#0c0806';
    ctx.beginPath();
    ctx.roundRect(-64, -52, 46, 12, 5);
    ctx.roundRect(18, -52, 46, 12, 5);
    ctx.fill();

    // D. 3D Njuška s pjegicama, gornjim zubima i sjajnim crnim nosom
    const muzG = ctx.createRadialGradient(-10, 14, 6, 0, 24, 62);
    muzG.addColorStop(0, shadeHex(baseCol, 34));
    muzG.addColorStop(0.6, shadeHex(baseCol, -8));
    muzG.addColorStop(1, shadeHex(baseCol, -62));
    ctx.fillStyle = muzG;
    ctx.beginPath();
    ctx.ellipse(-22, 24, 34, 24, 0, 0, Math.PI * 2);
    ctx.ellipse(22, 24, 34, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, 12); ctx.lineTo(0, 44);
    ctx.stroke();

    // Pjegice na njušci
    ctx.fillStyle = 'rgba(18, 10, 6, 0.72)';
    [[-34, 22], [-26, 30], [-18, 22], [18, 22], [26, 30], [34, 22]].forEach(([fx, fy]) => {
      ctx.beginPath(); ctx.arc(fx, fy, 2.3, 0, Math.PI * 2); ctx.fill();
    });

    // Sjajni tamni medvjeđi nos
    const noseG = ctx.createRadialGradient(-6, 4, 2, 0, 10, 22);
    noseG.addColorStop(0, '#444a56');
    noseG.addColorStop(0.45, '#12141a');
    noseG.addColorStop(1, '#040406');
    ctx.fillStyle = noseG;
    ctx.beginPath();
    ctx.ellipse(0, 10, 20, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore(); // restore glava
  ctx.restore(); // restore cijelo tijelo + breath

  // 6. DUBOKA SJENA / MAGLA NA DNU EKRANA (tijelo izranja iz tame bez oštrog reza!)
  const fogG = ctx.createLinearGradient(0, H - 155, 0, H);
  fogG.addColorStop(0, 'rgba(5, 5, 8, 0)');
  fogG.addColorStop(0.65, 'rgba(5, 5, 8, 0.78)');
  fogG.addColorStop(1, 'rgba(5, 5, 8, 0.99)');
  ctx.fillStyle = fogG;
  ctx.fillRect(0, H - 155, W, 155);

  // 7. POVREMENA HOROR CRT STATIKA PREKO LIKA PRI TRZAJU
  if (isHorrorTwitch) {
    ctx.fillStyle = isSevereGlitch ? 'rgba(255, 30, 30, 0.08)' : 'rgba(255, 255, 255, 0.06)';
    for (let gl = 0; gl < 9; gl++) {
      const gy = 140 + prand(glitchBucket + gl * 5) * 520;
      ctx.fillRect(cx - 210, gy, 420, 2 + (gl % 3) * 2);
    }
  }
}

function renderScreen() {
  if (state.fakeVideoJumpscareActive) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (state.screen === 'MENU') {
    renderMenuHeroAnimatronic(ctx, getCharById('mudja'));
    return;
  }

  if (state.screen === 'NIGHT_INTRO') {
    renderNightIntro(ctx);
    return;
  }

  if (state.screen === 'PLAYING') {
    if (state.monitorAnim >= 1.0) {
      renderCCTV();
      if (state.camStaticTimer > 0 && !state.cleanView) renderCamStaticGlitch(ctx);
    } else if (state.monitorAnim <= 0.0) {
      renderOffice();
      if (state.goldenFreddy && state.goldenFreddy.inOffice && !state.powerOut && !state.cleanView) {
        renderGoldenHallucinations(ctx);
      }
    } else {
      // Prijelazna animacija podizanja/spuštanja CCTV monitora
      renderOffice();
      renderMonitorFlip(ctx);
    }
    return;
  }

  if (state.screen === 'JUMPSCARE') {
    if (state.videoJumpscareActive) {
      renderMax471JumpscareRoom(ctx);
      renderMax471JumpscareVfx();
      return;
    }
    if (state.jumpscareChar && state.jumpscareChar.id === 'golden') {
      drawGoldenJumpscare(ctx);
      return;
    }
    drawHorrorJumpscare(ctx);
    return;
  }

  if (state.screen === 'CRASH') {
    renderCrashScreen(ctx);
    return;
  }

  if (state.screen === 'GAMEOVER') {
    ctx.fillStyle = '#070303';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = `rgba(255, 40, 40, ${Math.random() * 0.14})`;
      ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 60, 3);
    }

    ctx.fillStyle = '#ff2222';
    ctx.font = 'bold 64px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER // BANOVAN SI', canvas.width / 2, 230);

    ctx.fillStyle = '#eee';
    ctx.font = 'bold 22px Courier New';
    ctx.fillText(state.endReason, canvas.width / 2, 310);

    ctx.fillStyle = '#ffaa00';
    ctx.font = 'bold 20px Courier New';
    ctx.fillText('[ KLIKNI BILO GDJE ZA POVRATAK NA GLAVNI MENI ]', canvas.width / 2, 470);
    return;
  }

  if (state.screen === 'VICTORY') {
    ctx.fillStyle = '#061209';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#33ff55';
    ctx.font = 'bold 76px Courier New';
    ctx.textAlign = 'center';
    ctx.fillText('06:00 AM', canvas.width / 2, 210);

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 28px Courier New';
    ctx.fillText('SMJENA USPJEŠNO PREŽIVLJENA!', canvas.width / 2, 285);

    // Ček / Isplata od donacija
    ctx.fillStyle = '#f5eedc';
    ctx.strokeStyle = '#aa8833';
    ctx.lineWidth = 4;
    ctx.fillRect(360, 330, 560, 175);
    ctx.strokeRect(360, 330, 560, 175);

    ctx.fillStyle = '#111';
    ctx.font = 'bold 20px Courier New';
    ctx.fillText(state.activePreset === 'max471' ? 'FIVE NIGHTS AT MAX471 D.O.O.' : 'BALKANSKA STREAMING KAFANA D.O.O.', 640, 370);
    ctx.font = '18px Courier New';
    ctx.fillText(`ISPLATA ZA NOĆ ${state.selectedNight}:`, 640, 412);
    ctx.fillStyle = '#157728';
    ctx.font = 'bold 24px Courier New';
    ctx.fillText(state.earnedPay, 640, 452);
    ctx.fillStyle = '#444';
    ctx.font = 'italic 14px Courier New';
    ctx.fillText('Potpis: Gazda Wuks', 640, 488);

    if (state.justUnlockedText) {
      ctx.fillStyle = '#33ff77';
      ctx.font = 'bold 22px Courier New';
      ctx.fillText(state.justUnlockedText, canvas.width / 2, 545);
    }

    ctx.fillStyle = '#ffaa00';
    ctx.font = 'bold 20px Courier New';
    ctx.fillText('[ KLIKNI ZA NASTAVAK NA SLJEDEĆU NOĆ / MENI ]', canvas.width / 2, 595);
  }
}

// ----------------------------------------------------------------------------
// 10.A ANIMACIJE: NOĆNI INTRO (12:00 AM), MONITOR FLIP I HOROR JUMPSCAREOVI
// ----------------------------------------------------------------------------
function renderNightIntro(ctx) {
  const W = canvas.width;
  const H = canvas.height;
  const t = state.nightIntroTimer;

  // Duboka crna CRT pozadina
  ctx.fillStyle = '#020305';
  ctx.fillRect(0, 0, W, H);

  // Retro horizontalne CRT scanlines
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  for (let y = 0; y < H; y += 4) {
    ctx.fillRect(0, y, W, 2);
  }

  // Fade alpha: 0..0.4s fade-in, 0.4..1.8s full, 1.8..2.4s fade-out
  let alpha = 1.0;
  if (t < 0.4) {
    alpha = t / 0.4;
  } else if (t > 1.8) {
    alpha = Math.max(0, (2.4 - t) / 0.6);
  }

  ctx.save();
  ctx.globalAlpha = alpha;

  // Digitalni sat 12:00 AM sa suptilnim neonskim sjajem
  const showColon = Math.floor(t * 3.5) % 2 === 0;
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#66ccff';
  ctx.shadowBlur = 14;
  ctx.font = 'bold 76px "Courier New", Courier, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(showColon ? '12:00 AM' : '12 00 AM', W / 2, H / 2 - 35);
  ctx.shadowBlur = 0;

  // Naziv noći (1. Noć, 2. Noć...)
  let nightTitle = `${state.selectedNight}. NOĆ`;
  let engSub = `${state.selectedNight}st Night`;
  if (state.selectedNight === 2) engSub = '2nd Night';
  else if (state.selectedNight === 3) engSub = '3rd Night';
  else if (state.selectedNight === 4) engSub = '4th Night';
  else if (state.selectedNight === 5) engSub = '5th Night (FINAL SHIFT)';
  else if (state.selectedNight === 6) { nightTitle = 'CUSTOM NIGHT'; engSub = 'Custom Night'; }

  ctx.fillStyle = '#dddddd';
  ctx.font = 'bold 32px "Courier New", Courier, monospace';
  ctx.fillText(nightTitle, W / 2, H / 2 + 35);

  ctx.fillStyle = '#778899';
  ctx.font = '16px "Courier New", Courier, monospace';
  ctx.fillText(`[ ${engSub} ]`, W / 2, H / 2 + 70);

  // Donja diskretna uputa za nestrpljive igrače
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.font = '12px "Courier New", Courier, monospace';
  ctx.fillText('[ KLIKNI MIŠEM ZA PRESKAKANJE ]', W / 2, H - 42);

  ctx.restore();
}

function renderMonitorFlip(ctx) {
  const W = canvas.width;
  const H = canvas.height;
  const anim = state.monitorAnim || 0;
  const flipY = (1.0 - anim) * H;

  ctx.save();
  ctx.translate(0, flipY);

  // Monitor feed u pokretu
  renderCCTV();

  // Metalno oklopljeno kućište CRT monitora
  ctx.strokeStyle = '#14161b';
  ctx.lineWidth = 16;
  ctx.strokeRect(0, 0, W, H);

  ctx.fillStyle = '#242830';
  ctx.fillRect(0, 0, W, 22);
  ctx.fillRect(0, H - 22, W, 22);
  ctx.fillStyle = '#0a0c0f';
  ctx.fillRect(W / 2 - 90, 4, 180, 14);

  // Statički bljesak tijekom podizanja
  for (let i = 0; i < 50; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.22)' : 'rgba(51,255,85,0.18)';
    ctx.fillRect(Math.random() * W, Math.random() * H, Math.random() * 200, 2.5);
  }

  ctx.restore();
}

function renderCamStaticGlitch(ctx) {
  const W = canvas.width;
  const H = canvas.height;
  for (let i = 0; i < 75; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255, 255, 255, 0.45)' : 'rgba(51, 255, 85, 0.35)';
    ctx.fillRect(Math.random() * W, Math.random() * H, Math.random() * 260, Math.random() * 5 + 1);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(0, 0, W, H);
}

function drawHorrorJumpscare(ctx) {
  const W = canvas.width;
  const H = canvas.height;
  const t = state.jumpscareTimer;
  const ch = state.jumpscareChar || getCharById('mudja');

  // 1. Ekstremni stroboskop (crno, tamno crveno, krvavo crveno, povremena bijela munja)
  const flashCycle = Math.floor(t * 34) % 4;
  const colors = ['#050000', '#2d0004', '#000000', '#550008'];
  if (Math.sin(t * 50) > 0.94) {
    ctx.fillStyle = '#ffffff';
  } else {
    ctx.fillStyle = colors[flashCycle];
  }
  ctx.fillRect(0, 0, W, H);

  // 2. VHS film grain i scanlines
  for (let i = 0; i < 35; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255, 30, 30, 0.28)' : 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(0, Math.random() * H, W, Math.random() * 4 + 1);
  }

  // 3. Agresivni lunge (animatronik juri ravno u kameru prema licu igrača)
  const lunge = 1.15 + Math.min(1.25, t * 1.7);
  const shakeIntensity = 38 + t * 24;
  const shakeX = (Math.random() - 0.5) * shakeIntensity;
  const shakeY = (Math.random() - 0.5) * shakeIntensity;

  const headAngle = Math.sin(t * 40) * 0.22;
  const jawDrop = Math.abs(Math.sin(t * 34)) * 36; // 17 Hz snapping jaw!

  const cx = W / 2 + shakeX;
  const cy = H / 2 + shakeY - 15;
  const baseRadius = 140 * lunge;

  // 4. CHROMATIC ABERRATION (RGB 3D Split - crveni i cijan pomak)
  ctx.save();
  ctx.globalAlpha = 0.38;
  drawJumpscareFace(ctx, ch, cx - 18, cy, baseRadius, jawDrop, headAngle, '#ff1111');
  drawJumpscareFace(ctx, ch, cx + 18, cy, baseRadius, jawDrop, headAngle, '#00ffff');
  ctx.restore();

  // 5. Glavni visokodeteljan horor animatronik
  drawJumpscareFace(ctx, ch, cx, cy, baseRadius, jawDrop, headAngle, null);

  // 6. Subliminalni horor flash tekst
  if (Math.sin(t * 44) > 0.82) {
    ctx.save();
    ctx.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#ff0000';
    ctx.font = 'bold 36px Courier New';
    ctx.textAlign = 'center';
    const subWords = ['TO JE KRAJ!', 'NEMA SPAVANJA!', '1987', 'BANOVAN!', 'KAFANA'];
    ctx.fillText(subWords[Math.floor(Math.random() * subWords.length)], W / 2, 85);
    ctx.restore();
  }

  // 7. Krik lika na dnu
  ctx.fillStyle = '#ff2222';
  ctx.font = 'bold 34px Courier New';
  ctx.textAlign = 'center';
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 10;
  ctx.fillText(`"${ch.cry}"`, W / 2 + shakeX * 0.3, H - 55);
  ctx.shadowBlur = 0;
}

function drawJumpscareFace(ctx, ch, cx, cy, radius, jawDrop, headAngle, tintColor) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(headAngle);

  const mainColor = tintColor || ch.color;
  const hatColor = tintColor || ch.hatColor;

  // 1. Endoskeleton vrat i hidraulične cijevi
  ctx.fillStyle = tintColor || '#1a1c22';
  ctx.fillRect(-radius * 0.22, radius * 0.6, radius * 0.44, radius * 0.6);
  ctx.strokeStyle = tintColor || '#444b55';
  ctx.lineWidth = 3;
  ctx.strokeRect(-radius * 0.22, radius * 0.6, radius * 0.44, radius * 0.6);

  // Viseće žice na vratu
  if (!tintColor) {
    const wireColors = ['#ff2222', '#ffbb00', '#00ccff'];
    wireColors.forEach((wc, wi) => {
      ctx.strokeStyle = wc;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-radius * 0.15 + wi * (radius * 0.15), radius * 0.7);
      ctx.quadraticCurveTo(-radius * 0.2 + wi * (radius * 0.2), radius * 1.1, -radius * 0.1 + wi * (radius * 0.1), radius * 1.2);
      ctx.stroke();
    });
  }

  // 2. DONJA ČELJUST KOJA SE OTVARA I GRIZE (Snapping Jaw)
  ctx.save();
  ctx.translate(0, jawDrop * (radius / 140));

  // Šupljina otvorenih usta / ponor grla
  ctx.fillStyle = tintColor || '#020101';
  ctx.fillRect(-radius * 0.52, radius * 0.18, radius * 1.04, radius * 0.55);

  // Oštri donji endoskeleton zubi
  ctx.fillStyle = tintColor || '#d8dbe2';
  ctx.strokeStyle = tintColor || '#111';
  ctx.lineWidth = 1.5;
  const toothW = radius * 0.11;
  for (let tx = -radius * 0.44; tx <= radius * 0.35; tx += toothW) {
    ctx.beginPath();
    ctx.moveTo(tx, radius * 0.62);
    ctx.lineTo(tx + toothW / 2, radius * 0.38);
    ctx.lineTo(tx + toothW, radius * 0.62);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // Metalna vilica / brada
  ctx.fillStyle = mainColor;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(-radius * 0.5, radius * 0.55, radius * 1.0, radius * 0.35, 12);
  } else {
    ctx.rect(-radius * 0.5, radius * 0.55, radius * 1.0, radius * 0.35);
  }
  ctx.fill();
  ctx.strokeStyle = tintColor || '#0a0a0f';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // 3. GORNJA GLAVA (VLASTITA / PRESET SLIKA ILI VEKTORSKI HOROR ANIMATRONIK)
  if (ch.customImg && drawCircularCoverImage(ctx, ch.customImg, 0, -radius * 0.05, radius * 1.02, '#1f0205', tintColor)) {
    ctx.strokeStyle = tintColor || '#ff1111';
    ctx.lineWidth = 6;
    if (!tintColor) {
      ctx.shadowColor = '#ff0000';
      ctx.shadowBlur = 24;
    }
    ctx.beginPath();
    ctx.arc(0, -radius * 0.05, radius * 1.02, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();
    return;
  }

  ctx.fillStyle = mainColor;
  ctx.beginPath();
  ctx.arc(0, -radius * 0.05, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = tintColor || '#0a0a0f';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Oštri gornji endoskeleton zubi
  ctx.fillStyle = tintColor || '#e8ecf2';
  ctx.strokeStyle = tintColor || '#111';
  ctx.lineWidth = 1.5;
  for (let tx = -radius * 0.44; tx <= radius * 0.35; tx += toothW) {
    ctx.beginPath();
    ctx.moveTo(tx, radius * 0.22);
    ctx.lineTo(tx + toothW / 2, radius * 0.42);
    ctx.lineTo(tx + toothW, radius * 0.22);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  }

  // 4. OČNE ŠUPLJINE I TITRAJUĆE HOROR OČI
  const eyeOffX = radius * 0.38;
  const eyeY = -radius * 0.18;
  const eyeR = radius * 0.28;

  // Crne duboke šupljine
  ctx.fillStyle = tintColor || '#000000';
  ctx.beginPath();
  ctx.arc(-eyeOffX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.arc(eyeOffX, eyeY, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = tintColor || '#181010';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Krvave kapilare oko očiju
  if (!tintColor) {
    ctx.strokeStyle = 'rgba(255, 30, 30, 0.55)';
    ctx.lineWidth = 1.5;
    [-eyeOffX, eyeOffX].forEach(ex => {
      for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) {
        ctx.beginPath();
        ctx.moveTo(ex + Math.cos(a) * eyeR * 0.4, eyeY + Math.sin(a) * eyeR * 0.4);
        ctx.lineTo(ex + Math.cos(a) * eyeR * 0.95, eyeY + Math.sin(a) * eyeR * 0.95);
        ctx.stroke();
      }
    });
  }

  // Zjenice koje gore u tami
  const jitterX = (Math.random() - 0.5) * 4;
  const jitterY = (Math.random() - 0.5) * 4;
  const pupilR = radius * 0.08;

  if (tintColor) {
    ctx.fillStyle = tintColor;
  } else if (ch.id === 'golden') {
    ctx.fillStyle = '#ffffff';
  } else if (ch.id === 'omco') {
    ctx.fillStyle = '#ff0000';
  } else {
    ctx.fillStyle = Math.random() < 0.2 ? '#ffffff' : '#ff2222';
  }

  ctx.beginPath();
  ctx.arc(-eyeOffX + jitterX, eyeY + jitterY, pupilR, 0, Math.PI * 2);
  ctx.arc(eyeOffX + jitterX, eyeY + jitterY, pupilR, 0, Math.PI * 2);
  ctx.fill();

  // Sićušne bijele jezgre u zjenicama
  if (!tintColor) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-eyeOffX + jitterX, eyeY + jitterY, pupilR * 0.4, 0, Math.PI * 2);
    ctx.arc(eyeOffX + jitterX, eyeY + jitterY, pupilR * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. OBRVE / MRŠTENJE
  ctx.strokeStyle = tintColor || '#0a0a0d';
  ctx.lineWidth = radius * 0.1;
  ctx.beginPath();
  ctx.moveTo(-eyeOffX - eyeR * 0.8, eyeY - eyeR * 0.8);
  ctx.lineTo(-eyeOffX + eyeR * 0.7, eyeY - eyeR * 0.25);
  ctx.moveTo(eyeOffX + eyeR * 0.8, eyeY - eyeR * 0.8);
  ctx.lineTo(eyeOffX - eyeR * 0.7, eyeY - eyeR * 0.25);
  ctx.stroke();

  // 6. SPECIFIČNI DETALJI LIKOVA
  if (ch.id === 'mudja') {
    ctx.fillStyle = hatColor;
    ctx.fillRect(-radius * 0.32, -radius * 1.48, radius * 0.64, radius * 0.5);
    ctx.fillRect(-radius * 0.46, -radius * 1.02, radius * 0.92, radius * 0.12);
    ctx.fillStyle = mainColor;
    ctx.beginPath();
    ctx.arc(-radius * 0.75, -radius * 0.75, radius * 0.3, 0, Math.PI * 2);
    ctx.arc(radius * 0.75, -radius * 0.75, radius * 0.3, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  } else if (ch.id === 'baka') {
    const earWiggle = Math.sin(Date.now() * 0.04) * 0.15;
    ctx.save();
    ctx.rotate(earWiggle);
    ctx.fillStyle = mainColor;
    ctx.fillRect(-radius * 0.65, -radius * 1.85, radius * 0.28, radius * 0.95);
    ctx.fillRect(radius * 0.37, -radius * 1.85, radius * 0.28, radius * 0.95);
    ctx.fillStyle = tintColor || '#ff99cc';
    ctx.fillRect(-radius * 0.57, -radius * 1.75, radius * 0.12, radius * 0.75);
    ctx.fillRect(radius * 0.45, -radius * 1.75, radius * 0.12, radius * 0.75);
    ctx.restore();
  } else if (ch.id === 'choda') {
    ctx.fillStyle = tintColor || '#ff8800';
    ctx.beginPath();
    ctx.ellipse(0, radius * 0.15, radius * 0.36, radius * 0.22, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  } else if (ch.id === 'omco') {
    ctx.fillStyle = tintColor || '#111';
    ctx.beginPath();
    ctx.moveTo(-radius * 0.8, -radius * 0.6);
    ctx.lineTo(radius * 0.8, -radius * 0.6);
    ctx.lineTo(0, -radius * 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = tintColor || '#d0d0d8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(radius * 0.85, radius * 0.4, radius * 0.35, 0, Math.PI * 1.5);
    ctx.stroke();
  } else if (ch.id === 'puppet') {
    ctx.fillStyle = tintColor || '#7b1fa2';
    ctx.fillRect(-eyeOffX - 6, eyeY + 14, 12, radius * 0.7);
    ctx.fillRect(eyeOffX - 6, eyeY + 14, 12, radius * 0.7);
    ctx.fillStyle = tintColor || '#dd2c00';
    ctx.beginPath();
    ctx.arc(-radius * 0.65, radius * 0.25, radius * 0.18, 0, Math.PI * 2);
    ctx.arc(radius * 0.65, radius * 0.25, radius * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

// ----------------------------------------------------------------------------
// 10.B AUTENTIČNE MEHANIKE I VIZUALI ZA GOLDEN FREDDYJA (ZLATNI MUĐA)
// ----------------------------------------------------------------------------
function checkGoldenFreddyPoster() {
  if (!state.goldenFreddy || state.goldenFreddy.inOffice || state.goldenFreddy.posterActive) return;
  // Šansa za pojavu plakata Zlatnog Muđe na CAM 2B (~3.5% po prebacivanju, 6% na Noći 5 i Custom)
  const chance = state.selectedNight >= 5 ? 0.06 : 0.035;
  if (Math.random() < chance) {
    state.goldenFreddy.posterActive = true;
  }
}

function triggerGoldenJumpscare() {
  if (state.screen !== 'PLAYING') return;
  state.screen = 'JUMPSCARE';
  state.camOpen = false;
  state.windingTape = false;
  state.jumpscareChar = getCharById('golden') || {
    id: 'golden',
    name: 'Zlatni Muđa',
    cry: 'TO SAM JA! (IT\'S ME)',
    color: '#d4af37',
    hatColor: '#0a0b12',
    pitch: 110
  };
  state.jumpscareTimer = 0;
  const gfName = (state.jumpscareChar.name || 'Zlatni Muđa').toUpperCase();
  state.endReason = `${gfName} TE PREUZEO (NISI DIGAO MONITOR NA VRIJEME)`;
  document.getElementById('hud-layer').classList.add('hidden');
  document.getElementById('phone-box').classList.add('hidden');
  audio.stopPhoneSpeech();
  audio.updateContinuousAudio(false, false, false, false);

  if (isMax471VideoJumpscare('golden')) {
    state.monitorAnim = 0;
    state.monitorState = 'CLOSED';
    if (!startMax471VideoJumpscare(state.jumpscareChar)) {
      audio.playGoldenJumpscareScream();
    }
  } else {
    audio.playGoldenJumpscareScream();
  }

  if (state.devStats) {
    state.devStats.outcome = `PORAZ: ${gfName} (GOLDEN FREDDY)`;
    state.devStats.remainingPower = state.power;
    if (state.devStats.enabled) printDevSummary();
  }
}

function drawGoldenFreddySlumped(ctx, x, y, scale = 1.0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // 1. Duboka realistična kontaktna sjena (AO) na podlozi
  const aoOuter = ctx.createRadialGradient(0, 6, 18, 0, 10, 138);
  aoOuter.addColorStop(0, 'rgba(0, 0, 0, 0.94)');
  aoOuter.addColorStop(0.5, 'rgba(0, 0, 0, 0.62)');
  aoOuter.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aoOuter;
  ctx.beginPath();
  ctx.ellipse(0, 8, 138, 36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ako postoji realistična slika cijelog tijela (Max471 preset — Fiqo)
  const gfFullCfg = getCharById('golden');
  if (gfFullCfg && gfFullCfg.fullBodyImg && gfFullCfg.fullBodyImg.complete && gfFullCfg.fullBodyImg.naturalWidth > 0) {
    const img = gfFullCfg.fullBodyImg;
    const drawH = 365;
    const drawW = drawH * (img.naturalWidth / img.naturalHeight);
    ctx.save();
    ctx.filter = 'brightness(0.84) contrast(1.08)';
    ctx.drawImage(img, -drawW / 2, -drawH + 46, drawW, drawH);
    ctx.restore();
    ctx.restore();
    return;
  }

  const drawLimbGrad = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, '#c89a28');
    g.addColorStop(0.45, '#8f6914');
    g.addColorStop(0.85, '#473308');
    g.addColorStop(1, '#1e1504');
    return g;
  };

  // 2. Stražnje metalne žice i kablovi koji vire iz vrata / ramena
  ctx.save();
  ctx.strokeStyle = '#15171c';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-26, -86);
  ctx.bezierCurveTo(-48, -96, -54, -74, -44, -64);
  ctx.moveTo(22, -88);
  ctx.bezierCurveTo(48, -98, 60, -76, 48, -58);
  ctx.stroke();
  ctx.strokeStyle = '#5c1818';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-24, -84);
  ctx.bezierCurveTo(-44, -92, -48, -72, -39, -62);
  ctx.stroke();
  ctx.restore();

  // 3. Realistične noge ispružene / sklupčane naprijed na podu + metalni endoskeleton zglobovi
  [-1, 1].forEach(side => {
    ctx.save();
    // Bedro položeno na pod prema van
    ctx.fillStyle = drawLimbGrad(side * 28, -28, side * 88, 10);
    ctx.strokeStyle = '#1d1404';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(side * 58, -6, 42, 18, side * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Metalni endoskeleton koljenski zglob
    ctx.fillStyle = '#252932';
    ctx.beginPath();
    ctx.arc(side * 86, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#525a69';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Stopalo oslonjeno na pločice poda
    ctx.fillStyle = drawLimbGrad(side * 88, -16, side * 116, 18);
    ctx.strokeStyle = '#181003';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(side * 98, 4, 22, 16, side * -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Prsti na stopalu
    for (let t = -1; t <= 1; t++) {
      ctx.fillStyle = '#3b2906';
      ctx.beginPath();
      ctx.arc(side * (104 + t * 6), 12 + Math.abs(t) * 2, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });

  // 4. Masivni 3D iznošeni torzo s dubokim sjenama i pukotinama
  const torsoGrad = ctx.createRadialGradient(-8, -74, 12, 0, -48, 74);
  torsoGrad.addColorStop(0, '#d2a22a');
  torsoGrad.addColorStop(0.45, '#996f16');
  torsoGrad.addColorStop(0.8, '#4f3809');
  torsoGrad.addColorStop(1, '#1d1404');
  ctx.fillStyle = torsoGrad;
  ctx.strokeStyle = '#181103';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-48, -2);
  ctx.bezierCurveTo(-56, -42, -52, -88, -32, -96);
  ctx.quadraticCurveTo(0, -106, 32, -96);
  ctx.bezierCurveTo(52, -88, 56, -42, 48, -2);
  ctx.quadraticCurveTo(0, 12, -48, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Trbuh (svjetlija iznošena zlatno-bež zakrpa)
  const bellyGrad = ctx.createRadialGradient(-4, -56, 6, 0, -42, 42);
  bellyGrad.addColorStop(0, '#e0b94b');
  bellyGrad.addColorStop(0.6, '#b08622');
  bellyGrad.addColorStop(1, '#573e0c');
  ctx.fillStyle = bellyGrad;
  ctx.beginPath();
  ctx.ellipse(0, -42, 31, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(26, 18, 4, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Sitne ogrebotine / istrošenost odijela
  ctx.strokeStyle = 'rgba(20, 13, 3, 0.6)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-36, -68); ctx.lineTo(-22, -62);
  ctx.moveTo(28, -34); ctx.lineTo(39, -28);
  ctx.moveTo(-18, -18); ctx.lineTo(-6, -15);
  ctx.stroke();

  // Crni iznošeni leptir-mašna na vratu
  ctx.save();
  ctx.translate(0, -86);
  ctx.fillStyle = '#090a0e';
  ctx.strokeStyle = '#252832';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(-19, -10); ctx.lineTo(-21, 9); ctx.closePath();
  ctx.moveTo(0, 0); ctx.lineTo(19, -10); ctx.lineTo(21, 9); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#181a22';
  ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Metalni vratni nosač
  ctx.fillStyle = '#1b1e26';
  ctx.fillRect(-14, -106, 28, 16);
  ctx.fillStyle = '#3c4352';
  ctx.fillRect(-10, -104, 5, 12);
  ctx.fillRect(5, -104, 5, 12);

  // 5. Realistične ruke mlohavo spuštene na pod s metalnim zglobovima
  [-1, 1].forEach(side => {
    ctx.save();
    // Sjena ramena
    ctx.fillStyle = '#242933';
    ctx.beginPath();
    ctx.arc(side * 48, -76, 11, 0, Math.PI * 2);
    ctx.fill();
    // Nadlaktica (nagib prema van i dolje od ramena prema laktu)
    ctx.fillStyle = drawLimbGrad(side * 42, -82, side * 74, -30);
    ctx.strokeStyle = '#1a1203';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(side * 59, -53, 14, 30, -side * 0.44, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Lakatni metalni zglob
    ctx.fillStyle = '#282d38';
    ctx.beginPath();
    ctx.arc(side * 71, -30, 8.5, 0, Math.PI * 2);
    ctx.fill();
    // Podlaktica na stolu (od lakta prema van i dolje do šake)
    ctx.fillStyle = drawLimbGrad(side * 66, -34, side * 86, 8);
    ctx.beginPath();
    ctx.ellipse(side * 77, -11, 12.5, 23, -side * 0.24, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    // Šaka položena na pločice poda
    ctx.fillStyle = drawLimbGrad(side * 70, 0, side * 96, 14);
    ctx.beginPath();
    ctx.ellipse(side * 82, 8, 13, 9.5, side * -0.15, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  });

  // 6. Stari mikrofon položen na pod kraj desne šape
  ctx.save();
  ctx.translate(98, 9);
  ctx.rotate(0.14);
  ctx.fillStyle = '#1e2128';
  ctx.fillRect(-6, -3, 24, 6);
  const micG = ctx.createRadialGradient(20, -2, 1, 22, 0, 8.5);
  micG.addColorStop(0, '#a8b0bc');
  micG.addColorStop(1, '#323740');
  ctx.fillStyle = micG;
  ctx.beginPath();
  ctx.arc(22, 0, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#14171c';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();

  // 7. Glava nagnuta mlohavo u stranu
  ctx.save();
  ctx.translate(7, -122);
  ctx.rotate(0.32);

  // Metalni nosači ušiju + realistične medvjeđe uši
  [-1, 1].forEach(side => {
    ctx.strokeStyle = '#2b303a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(side * 28, -32);
    ctx.lineTo(side * 42, -46);
    ctx.stroke();

    ctx.fillStyle = drawLimbGrad(side * 30, -60, side * 56, -32);
    ctx.strokeStyle = '#1a1203';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(side * 44, -48, 16, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#181104';
    ctx.beginPath();
    ctx.arc(side * 44, -48, 8.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Vanjski obrub lubanje
  const gfCfg = getCharById('golden');
  const headR = 49;
  const skullGrad = ctx.createRadialGradient(-10, -14, 8, 0, 0, headR + 4);
  skullGrad.addColorStop(0, '#d8aa2d');
  skullGrad.addColorStop(0.55, '#966d15');
  skullGrad.addColorStop(0.9, '#443008');
  skullGrad.addColorStop(1, '#1a1203');

  if (gfCfg && gfCfg.customImg) {
    // Duboko uvučeni okvir za vlastitu sliku (bez ravnog žutog prstena)
    ctx.fillStyle = skullGrad;
    ctx.beginPath();
    ctx.arc(0, 0, headR + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#160f03';
    ctx.lineWidth = 3;
    ctx.stroke();

    drawCircularCoverImage(ctx, gfCfg.customImg, 0, 0, headR - 4, '#0c0903');

    // Tamna vinjeta i blago zatamnjenje da se fotografija stopi s horor uredom
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, headR - 4, 0, Math.PI * 2);
    ctx.clip();
    const photoVig = ctx.createRadialGradient(0, -4, headR * 0.25, 0, 0, headR);
    photoVig.addColorStop(0, 'rgba(20, 14, 4, 0.08)');
    photoVig.addColorStop(0.75, 'rgba(18, 12, 2, 0.42)');
    photoVig.addColorStop(1, 'rgba(5, 3, 0, 0.88)');
    ctx.fillStyle = photoVig;
    ctx.fillRect(-headR, -headR, headR * 2, headR * 2);
    ctx.restore();

    ctx.strokeStyle = 'rgba(185, 140, 38, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, headR - 4, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = skullGrad;
    ctx.beginPath();
    ctx.arc(0, 0, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1203';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    // Njuška
    const snoutG = ctx.createRadialGradient(0, 8, 4, 0, 14, 30);
    snoutG.addColorStop(0, '#e3be52');
    snoutG.addColorStop(1, '#7a5912');
    ctx.fillStyle = snoutG;
    ctx.beginPath();
    ctx.ellipse(-16, 13, 18, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(16, 13, 18, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#261a04';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Nos
    ctx.fillStyle = '#08090c';
    ctx.beginPath();
    ctx.ellipse(0, 7, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Otvorena čeljust s tamnim unutarnjim zglobovima i zubima
    ctx.fillStyle = '#050507';
    ctx.fillRect(-22, 24, 44, 18);
    for (let z = -16; z <= 16; z += 8) {
      ctx.fillStyle = '#b9b29a';
      ctx.fillRect(z - 2.5, 25, 5, 6);
    }

    // Duboke prazne očne šupljine
    ctx.fillStyle = '#020203';
    ctx.beginPath();
    ctx.arc(-19, -12, 13.5, 0, Math.PI * 2);
    ctx.arc(19, -12, 13.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#201604';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Sablasne sitne bijele točke u zjenicama
    if (Math.sin(Date.now() * 0.03) > -0.7) {
      ctx.fillStyle = '#f2fbff';
      ctx.shadowColor = '#70e8ff';
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.arc(-19, -12, 2.2, 0, Math.PI * 2);
      ctx.arc(19, -12, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  // Iznošeni crni cilindar s mjedenom trakom
  ctx.fillStyle = '#090a0e';
  ctx.fillRect(-28, -50, 56, 7);
  ctx.fillRect(-18, -79, 36, 29);
  ctx.fillStyle = '#8a6d1c';
  ctx.fillRect(-18, -54, 36, 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(-16, -77, 6, 23);

  ctx.restore(); // kraj glave
  ctx.restore(); // kraj Golden Freddyja
}

function renderGoldenHallucinations(ctx) {
  const W = canvas.width;
  const H = canvas.height;
  const t = Date.now() * 0.001;

  // Brzi bljeskovi teksta "IT'S ME" / "TO SAM JA!"
  const showText = Math.sin(t * 22) > 0.05;
  if (showText) {
    ctx.save();
    const words = ["IT'S ME", "TO SAM JA!", "1987", "IT'S ME", "TO SAM JA!"];
    const w = words[Math.floor(Math.random() * words.length)];
    ctx.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#ff2222';
    ctx.font = `bold ${Math.floor(32 + Math.random() * 32)}px Courier New`;
    ctx.textAlign = 'center';
    const rx = 150 + Math.random() * (W - 300);
    const ry = 100 + Math.random() * (H - 200);
    ctx.fillText(w, rx, ry);
    ctx.restore();
  }

  // Negativni kratki bljesak
  if (Math.sin(t * 37) > 0.88) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

function drawGoldenJumpscare(ctx) {
  const W = canvas.width;
  const H = canvas.height;
  const shakeX = (Math.random() - 0.5) * 45;
  const shakeY = (Math.random() - 0.5) * 45;

  ctx.fillStyle = Math.floor(state.jumpscareTimer * 24) % 2 === 0 ? '#1f1500' : '#050200';
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,215,0' : '255,0,0'}, ${Math.random() * 0.25})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, Math.random() * 200, Math.random() * 12);
  }

  const gfChar = getCharById('golden') || { color: '#d4af37', hatColor: '#0a0b12' };
  drawCharacterPortrait(ctx, gfChar, W / 2 + shakeX, H / 2 + shakeY - 10, 310, true);

  ctx.fillStyle = Math.random() < 0.5 ? '#ffff00' : '#ff1111';
  ctx.font = 'bold 44px Courier New';
  ctx.textAlign = 'center';
  ctx.fillText('IT\'S ME // TO SAM JA!', W / 2 + (Math.random() - 0.5) * 16, H - 45);
}

function renderCrashScreen(ctx) {
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = '#000005';
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 400; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(255,0,0,0.18)';
    ctx.fillRect(x, y, Math.random() * 80, 2);
  }

  ctx.fillStyle = '#ff2222';
  ctx.font = 'bold 36px Courier New';
  ctx.textAlign = 'center';
  ctx.fillText('FATAL EXCEPTION 1987: KAFANA.EXE CRASHED', W / 2, 260);

  ctx.fillStyle = '#eeddbb';
  ctx.font = '24px Courier New';
  ctx.fillText('*** TO SAM JA! (IT\'S ME) ***', W / 2, 330);

  ctx.fillStyle = '#888';
  ctx.font = '16px Courier New';
  ctx.fillText('A supernatural anomaly was detected in Office memory.', W / 2, 400);
  ctx.fillText(`Nisi podigao monitor na vrijeme i ${getCharById('golden')?.name || 'Zlatni Muđa'} je srušio igru.`, W / 2, 430);

  ctx.fillStyle = '#ffcc00';
  ctx.font = 'bold 18px Courier New';
  ctx.fillText('[ KLIKNI BILO GDJE ZA POVRATAK U GLAVNI MENI ]', W / 2, 540);
}

window.triggerGoldenFreddy = () => {
  if (state.screen !== 'PLAYING') return 'Moraš pokrenuti smjenu (PLAYING)!';
  state.goldenFreddy.posterActive = false;
  state.goldenFreddy.inOffice = true;
  state.goldenFreddy.timer = 0;
  audio.playGoldenLaugh();
  return '⚠️ Zlatni Muđa (Golden Freddy) se stvorio u uredu! Podigni monitor za obranu.';
};
window.triggerGoldenPoster = () => {
  if (!state.goldenFreddy) return 'Igra nije pokrenuta!';
  state.goldenFreddy.posterActive = true;
  return '⚠️ Plakat Zlatnog Muđe je aktivan na CAM 2B! Spusti monitor nakon gledanja za pojavu u uredu.';
};

// ----------------------------------------------------------------------------
// 11. KONTROLE MIŠA, DODIRA (MOBILNI LANDSCAPE) I TIPKOVNICE
// ----------------------------------------------------------------------------
function getCanvasCoordsFromClient(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return { x: 640, y: 360 };
  return {
    x: (clientX - rect.left) * (canvas.width / rect.width),
    y: (clientY - rect.top) * (canvas.height / rect.height)
  };
}

function getCanvasMousePos(e) {
  return getCanvasCoordsFromClient(e.clientX, e.clientY);
}

let lastTouchInteractionMs = 0;

function handleCanvasAction(pos, isTouch = false) {
  if (state.spectateMode) return;
  audio.init();

  if (state.screen === 'NIGHT_INTRO') {
    state.nightIntroTimer = state.nightIntroMax;
    return;
  }

  if (state.screen === 'GAMEOVER' || state.screen === 'CRASH') {
    stopMax471VideoJumpscare();
    state.screen = 'MENU';
    document.getElementById('menu-screen').classList.remove('hidden');
    document.getElementById('hud-layer').classList.add('hidden');
    document.getElementById('phone-box').classList.add('hidden');
    audio.updateContinuousAudio(false, false, false, false);
    audio.stopPhoneSpeech();
    syncTitleScreenVideo();
    return;
  }

  if (state.screen === 'VICTORY') {
    stopMax471PhoneCall(true);
    audio.stopPhoneSpeech();
    if (state.selectedNight < 5 && state.selectedNight + 1 <= state.maxUnlockedNight) {
      state.selectedNight++;
    }
    syncNightUnlockUI();
    state.screen = 'MENU';
    document.getElementById('menu-screen').classList.remove('hidden');
    syncTitleScreenVideo();
    return;
  }

  if (state.screen !== 'PLAYING') return;

  if (state.camOpen) {
    // Klik na plakat na CAM 2B ("HONK" Easter Egg + promjena plakata)
    if (state.currentCam === '2B' && pos.x >= 170 && pos.x <= 285 && pos.y >= 180 && pos.y <= 325) {
      audio.playHonk();
      if (state.goldenFreddy) {
        state.goldenFreddy.posterActive = !state.goldenFreddy.posterActive;
      }
      return;
    }

    if (!state.cleanView || state.devShowCctvHud) {
      // Provjeri klik na gumb kazetofona (CAM 5) — proširen hitbox na dodiru
      const tapePadX = isTouch ? 18 : 0;
      const tapePadY = isTouch ? 18 : 0;
      if (pos.x >= 59 - tapePadX && pos.x <= 421 + tapePadX && pos.y >= 599 - tapePadY && pos.y <= 637 + tapePadY) {
        if (state.currentCam !== '5') {
          state.currentCam = '5';
          state.camStaticTimer = 0.16;
          audio.playCamStaticBurst();
          audio.playCamBlip();
          if (state.cleanView) renderDevInspectorToolbar();
        } else {
          state.windingTape = true;
        }
        return;
      }

      // Provjeri klik na kamere na tlocrtu (na mobitelu bira najbližu kameru unutar proširenog radijusa)
      const camPadX = isTouch ? 34 : 22;
      const camPadY = isTouch ? 22 : 12;
      let bestCam = null;
      let bestDist = Infinity;
      for (const cam of Object.values(CAMERAS)) {
        if (pos.x >= cam.x - camPadX && pos.x <= cam.x + camPadX && pos.y >= cam.y - camPadY && pos.y <= cam.y + camPadY) {
          const d = Math.hypot(pos.x - cam.x, pos.y - cam.y);
          if (d < bestDist) {
            bestDist = d;
            bestCam = cam;
          }
        }
      }
      if (bestCam) {
        state.currentCam = bestCam.id;
        state.camStaticTimer = 0.16;
        state.windingTape = false;
        if (bestCam.id === '2B' && !state.cleanView) checkGoldenFreddyPoster();
        audio.playCamStaticBurst();
        audio.playCamBlip();
        if (state.cleanView) renderDevInspectorToolbar();
        return;
      }
    }
  } else {
    // U uredu: prilagodi klik za panoramski pomak (worldX)
    const worldX = pos.x + state.panX;
    const worldY = pos.y;
    const btnPadX = isTouch ? 18 : 0;
    const btnPadY = isTouch ? 8 : 0;

    // 1. Klik na nos na posteru ("HONK" Easter Egg!)
    if (Math.hypot(worldX - 900, worldY - 158) <= (isTouch ? 38 : 28)) {
      state.posterHonkTimer = 0.25;
      audio.playHonk();
      return;
    }

    // 2. Lijevi panel (DOOR & LIGHT)
    if (worldX >= 45 - btnPadX && worldX <= 103 + btnPadX && worldY >= 304 - btnPadY && worldY <= 356 + btnPadY) {
      toggleLeftDoor();
      return;
    }
    if (worldX >= 45 - btnPadX && worldX <= 103 + btnPadX && worldY >= 374 - btnPadY && worldY <= 426 + btnPadY) {
      toggleLeftLight();
      return;
    }

    // 3. Desni panel (DOOR & LIGHT)
    if (worldX >= 1705 - btnPadX && worldX <= 1763 + btnPadX && worldY >= 304 - btnPadY && worldY <= 356 + btnPadY) {
      toggleRightDoor();
      return;
    }
    if (worldX >= 1705 - btnPadX && worldX <= 1763 + btnPadX && worldY >= 374 - btnPadY && worldY <= 426 + btnPadY) {
      toggleRightLight();
      return;
    }

    // 4. Ventilacijska rešetka i gumb za svjetiljku (radi na hold / držanje)
    if (isPointInOfficeVentZone(worldX, worldY, isTouch ? 18 : 4)) {
      setVentFlashlight(true);
      return;
    }
  }
}

canvas.addEventListener('mousemove', e => {
  if (Date.now() - lastTouchInteractionMs < 600) return;
  state.inputMode = 'mouse';
  const pos = getCanvasMousePos(e);
  state.mouseX = pos.x;
  state.mouseY = pos.y;

  // Promijeni kursor u 'pointer' kad je miš iznad klikabilnih tipki
  if (state.screen === 'PLAYING') {
    let isClickable = false;
    if (state.camOpen) {
      if (pos.x >= 59 && pos.x <= 421 && pos.y >= 599 && pos.y <= 637) isClickable = true;
      if (state.currentCam === '2B' && pos.x >= 170 && pos.x <= 285 && pos.y >= 180 && pos.y <= 325) isClickable = true;
      for (const cam of Object.values(CAMERAS)) {
        if (pos.x >= cam.x - 22 && pos.x <= cam.x + 22 && pos.y >= cam.y - 12 && pos.y <= cam.y + 12) {
          isClickable = true;
          break;
        }
      }
    } else {
      const worldX = pos.x + state.panX;
      const worldY = pos.y;
      if (Math.hypot(worldX - 900, worldY - 158) <= 28) isClickable = true;
      if ((worldX >= 45 && worldX <= 103 && worldY >= 304 && worldY <= 426) ||
        (worldX >= 1705 && worldX <= 1763 && worldY >= 304 && worldY <= 426) ||
        isPointInOfficeVentZone(worldX, worldY, 4)) {
        isClickable = true;
      }
    }
    canvas.style.cursor = isClickable ? 'pointer' : 'default';
  } else {
    canvas.style.cursor = 'default';
  }
});

canvas.addEventListener('mousedown', e => {
  if (Date.now() - lastTouchInteractionMs < 600) return;
  state.inputMode = 'mouse';
  handleCanvasAction(getCanvasMousePos(e), false);
});

// Mobilne dodirne kontrole: povlačenje prstom za pogled po uredu + dodir na gumbe + držanje CAM 5 trake
const touchPanState = {
  active: false,
  touchId: null,
  startX: 0,
  startY: 0,
  startPanX: 0,
  moved: false,
  handledOnStart: false
};

canvas.addEventListener('touchstart', e => {
  if (!e.changedTouches || !e.changedTouches.length) return;
  e.preventDefault();
  lastTouchInteractionMs = Date.now();
  state.inputMode = 'touch';
  audio.init();

  const t = e.changedTouches[0];
  const pos = getCanvasCoordsFromClient(t.clientX, t.clientY);
  touchPanState.active = true;
  touchPanState.touchId = t.identifier;
  touchPanState.startX = pos.x;
  touchPanState.startY = pos.y;
  touchPanState.startPanX = state.panX;
  touchPanState.moved = false;
  touchPanState.handledOnStart = false;

  // Ako smo na CCTV monitoru i prst je na gumbu kazetofona (CAM 5), odmah pokreni premotavanje dok drži prst
  if (state.screen === 'PLAYING' && state.camOpen && (!state.cleanView || state.devShowCctvHud)) {
    if (pos.x >= 41 && pos.x <= 439 && pos.y >= 581 && pos.y <= 655) {
      handleCanvasAction(pos, true);
      touchPanState.handledOnStart = true;
    }
  } else if (state.screen === 'PLAYING' && !state.camOpen) {
    // Ako je prst pritisnuo ventilacijsku rešetku ili gumb svjetiljke, odmah upali svjetiljku dok drži prst
    const worldX = pos.x + state.panX;
    if (isPointInOfficeVentZone(worldX, pos.y, 18)) {
      setVentFlashlight(true);
      touchPanState.handledOnStart = true;
    }
  }
}, { passive: false });

canvas.addEventListener('touchmove', e => {
  if (!touchPanState.active) return;
  const t = Array.from(e.changedTouches).find(item => item.identifier === touchPanState.touchId);
  if (!t) return;
  e.preventDefault();
  lastTouchInteractionMs = Date.now();

  const pos = getCanvasCoordsFromClient(t.clientX, t.clientY);
  const dx = pos.x - touchPanState.startX;
  const dy = pos.y - touchPanState.startY;
  if (Math.hypot(dx, dy) > 10) {
    touchPanState.moved = true;
  }

  if (state.screen === 'PLAYING' && !state.camOpen && touchPanState.moved) {
    const maxPan = state.officeWidth - canvas.width;
    state.panX = Math.max(0, Math.min(maxPan, touchPanState.startPanX - dx * 1.45));
  }
}, { passive: false });

function finishCanvasTouch(e, triggerTap) {
  const t = Array.from(e.changedTouches || []).find(item => item.identifier === touchPanState.touchId);
  if (!t) return;
  lastTouchInteractionMs = Date.now();
  const pos = getCanvasCoordsFromClient(t.clientX, t.clientY);
  const shouldTap = triggerTap && !touchPanState.moved && !touchPanState.handledOnStart;

  touchPanState.active = false;
  touchPanState.touchId = null;
  state.windingTape = false;
  setVentFlashlight(false);

  if (shouldTap) {
    handleCanvasAction(pos, true);
  }
}

canvas.addEventListener('touchend', e => {
  e.preventDefault();
  finishCanvasTouch(e, true);
}, { passive: false });

canvas.addEventListener('touchcancel', e => {
  finishCanvasTouch(e, false);
}, { passive: false });

window.addEventListener('mouseup', () => {
  state.windingTape = false;
  setVentFlashlight(false);
});

window.addEventListener('blur', () => {
  state.windingTape = false;
  setVentFlashlight(false);
});

window.addEventListener('keyup', e => {
  if (e.key.toLowerCase() === 'f') {
    setVentFlashlight(false);
  }
});

// Poveži HUD gumb ventilacijske svjetiljke
(function wireVentFlashlightHudControl() {
  const flashBtn = document.getElementById('btn-vent-flashlight');
  if (flashBtn) {
    const startHold = (ev) => {
      ev.preventDefault();
      audio.init();
      setVentFlashlight(true);
    };
    const endHold = () => setVentFlashlight(false);
    flashBtn.addEventListener('pointerdown', startHold);
    flashBtn.addEventListener('pointerup', endHold);
    flashBtn.addEventListener('pointerleave', endHold);
    flashBtn.addEventListener('pointercancel', endHold);
    flashBtn.addEventListener('keydown', (ev) => {
      if ((ev.key === ' ' || ev.key === 'Enter') && !ev.repeat) {
        ev.preventDefault();
        audio.init();
        setVentFlashlight(true);
      }
    });
    flashBtn.addEventListener('keyup', (ev) => {
      if (ev.key === ' ' || ev.key === 'Enter') {
        ev.preventDefault();
        setVentFlashlight(false);
      }
    });
  }
})();

// Tipkovnica: kamere, monitor i prečaci
window.addEventListener('keydown', e => {
  // Prečac za Admin Panel (Ctrl + Shift + A ili F9) radi bilo kada
  if ((e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') || e.key === 'F9') {
    e.preventDefault();
    if (typeof window.openWuksAdminPanel === 'function') window.openWuksAdminPanel();
    return;
  }

  // Prečac za Dev Inspektor Soba (Ctrl + Shift + D ili F8)
  if ((e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'd') || e.key === 'F8') {
    e.preventDefault();
    window.cleanView(state.cleanView ? false : '1A');
    return;
  }

  // ESC izlazi iz Spectate moda ako nije otvoren Spectate Troll modal
  if (e.key === 'Escape' && state.spectateMode) {
    const spDlg = document.getElementById('spectate-troll-dialog');
    if (spDlg && spDlg.open) return;
    e.preventDefault();
    if (typeof window.stopAdminSpectate === 'function') window.stopAdminSpectate(true);
    return;
  }

  // ESC zatvara nesmetani chat s adminom ako je otvoren
  if (e.key === 'Escape' && fbCtx && fbCtx.playerChatOpen && typeof window.closePlayerAdminChat === 'function') {
    e.preventDefault();
    window.closePlayerAdminChat();
    return;
  }

  // Ignoriraj kontrole igre ako korisnik tipka u polje ili je otvoren modalni dialog (non-modal chat dopušta igranje kad fokus nije u inputu)
  if (e.target && e.target.closest && e.target.closest('input, textarea, select, dialog:modal')) {
    return;
  }

  if (state.spectateMode) {
    if (e.key.toLowerCase() === 't' && typeof window.openSpectateTrollModal === 'function') {
      e.preventDefault();
      window.openSpectateTrollModal();
    }
    return;
  }

  if (state.screen !== 'PLAYING') return;
  const key = e.key.toLowerCase();

  // Ako je aktivan Dev Inspektor Soba (cleanView), omogućavamo prečace za brzo kretanje i skrivanje trake
  if (state.cleanView) {
    if (e.key === 'Escape') {
      window.cleanView(false);
      return;
    }
    if (key === 'h') {
      const bar = document.getElementById('dev-inspector-bar');
      if (bar) {
        const min = bar.classList.toggle('minimized');
        const hBtn = document.getElementById('btn-dev-hide-ui');
        if (hBtn) hBtn.textContent = min ? '👁️ Prikaži [H]' : '👁️ Sakrij [H]';
      }
      return;
    }
    const allRooms = DEV_ROOMS_ORDER;
    if (e.key === 'ArrowRight' || e.key === ']') {
      const current = state.camOpen ? state.currentCam : 'OFFICE';
      const curIdx = allRooms.indexOf(current);
      const nextRoom = allRooms[(curIdx + 1) % allRooms.length];
      window.cleanView(nextRoom);
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === '[') {
      const current = state.camOpen ? state.currentCam : 'OFFICE';
      const curIdx = allRooms.indexOf(current);
      const prevRoom = allRooms[(curIdx - 1 + allRooms.length) % allRooms.length];
      window.cleanView(prevRoom);
      return;
    }
  }

  if (e.code === 'Space') {
    e.preventDefault();
    if (state.cleanView) {
      window.cleanView(state.camOpen ? 'OFFICE' : state.currentCam);
    } else {
      toggleCameraMonitor();
    }
  } else if (key === 'f' && !e.repeat) {
    // Drži tipku F za svjetiljku u ventilaciji
    audio.init();
    setVentFlashlight(true);
  } else if (['1', '2', '3', '4', '5', '6'].includes(key)) {
    const found = Object.values(CAMERAS).find(c => c.key === key);
    if (found) {
      if (state.cleanView) {
        window.cleanView(found.id);
      } else {
        if (!state.camOpen) toggleCameraMonitor();
        state.currentCam = found.id;
        state.camStaticTimer = 0.16;
        if (found.id === '2B') checkGoldenFreddyPoster();
        audio.playCamStaticBurst();
        audio.playCamBlip();
      }
    }
  }
});



