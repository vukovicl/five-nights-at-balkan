/**
 * js/03-gameplay-ai.js — Meni UI, zaključavanje noći, startNight, vrata/svjetla/svjetiljka, Dev Inspektor, updateGame & AI
 */
// ----------------------------------------------------------------------------
// 4. INICIJALIZACIJA UI MODALA (CUSTOM CREATOR & CUSTOM NIGHT)
// ----------------------------------------------------------------------------
function buildCreatorUI() {
  const grid = document.getElementById('creator-grid');
  grid.innerHTML = '';

  charConfigs.forEach((ch, index) => {
    const card = document.createElement('div');
    card.className = 'char-card';

    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = 80;
    previewCanvas.height = 80;
    previewCanvas.className = 'char-preview';
    drawCharacterPortrait(previewCanvas.getContext('2d'), ch, 40, 46, 30);

    card.innerHTML = `
      <h4>${ch.role}</h4>
      <div class="char-role">ID: ${ch.id.toUpperCase()}</div>
      <div class="preview-slot"></div>
      <label>Ime Streamera:</label>
      <input type="text" data-idx="${index}" class="inp-name" value="${ch.name}" maxlength="22">
      <label>Jumpscare Krik:</label>
      <input type="text" data-idx="${index}" class="inp-cry" value="${ch.cry}" maxlength="42">
      <label>Vlastita slika lica (opcionalno):</label>
      <input type="file" data-idx="${index}" class="inp-file" accept="image/*">
    `;

    card.querySelector('.preview-slot').appendChild(previewCanvas);
    grid.appendChild(card);
  });

  grid.querySelectorAll('.inp-name').forEach(inp => {
    inp.addEventListener('input', e => {
      const idx = +e.target.dataset.idx;
      charConfigs[idx].name = e.target.value || charConfigs[idx].defaultName;
    });
  });

  grid.querySelectorAll('.inp-cry').forEach(inp => {
    inp.addEventListener('input', e => {
      const idx = +e.target.dataset.idx;
      charConfigs[idx].cry = e.target.value || charConfigs[idx].defaultCry;
    });
  });

  grid.querySelectorAll('.inp-file').forEach(inp => {
    inp.addEventListener('change', e => {
      const idx = +e.target.dataset.idx;
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => {
          charConfigs[idx].customImg = img;
          buildCreatorUI();
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  });
}

function buildCustomNightUI() {
  const grid = document.getElementById('cn-grid');
  grid.innerHTML = '';

  // Prikazujemo glavne aktivne animatronike (Golden Freddy je skriveni misterij)
  charConfigs.filter(ch => ch.id !== 'golden').forEach((ch) => {
    const card = document.createElement('div');
    card.className = 'char-card';

    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = 72;
    previewCanvas.height = 72;
    previewCanvas.className = 'char-preview';
    drawCharacterPortrait(previewCanvas.getContext('2d'), ch, 36, 42, 26);

    card.innerHTML = `
      <h4>${ch.name}</h4>
      <div class="char-role">${ch.role}</div>
      <div class="preview-slot"></div>
      <label>AI Težina: <b id="cn-val-${ch.id}" style="color:var(--crt-amber);">${ch.aiLevel}</b> / 20</label>
      <input type="range" min="0" max="20" value="${ch.aiLevel}" data-char-id="${ch.id}" class="cn-slider">
    `;

    card.querySelector('.preview-slot').appendChild(previewCanvas);
    grid.appendChild(card);
  });

  grid.querySelectorAll('.cn-slider').forEach(sl => {
    sl.addEventListener('input', e => {
      const charId = e.target.dataset.charId;
      const cfg = getCharById(charId);
      if (cfg) {
        cfg.aiLevel = +e.target.value;
        const valEl = document.getElementById(`cn-val-${charId}`);
        if (valEl) valEl.textContent = cfg.aiLevel;
      }
    });
  });
}

// Napredak otključanih noći po igraču (NOĆ 1 -> NOĆ 2 -> ... -> NOĆ 5 -> CUSTOM NIGHT)
const FNAB_PROGRESS_KEY = 'fnab_progress_v1';
let nightLockHintTimer = null;

function readLocalUnlockedNight(playerId) {
  if (!playerId) return 1;
  try {
    const raw = localStorage.getItem(FNAB_PROGRESS_KEY);
    if (!raw) return 1;
    const map = JSON.parse(raw) || {};
    const val = Number(map[playerId]?.maxUnlockedNight || 1);
    return Number.isFinite(val) ? Math.max(1, Math.min(6, Math.floor(val))) : 1;
  } catch (_) {
    return 1;
  }
}

function saveLocalUnlockedNight(playerId, maxNight, forceExact = false) {
  if (!playerId) return;
  const clamped = Math.max(1, Math.min(6, Math.floor(Number(maxNight) || 1)));
  try {
    const raw = localStorage.getItem(FNAB_PROGRESS_KEY);
    const map = raw ? (JSON.parse(raw) || {}) : {};
    const prev = Number(map[playerId]?.maxUnlockedNight || 1);
    map[playerId] = { maxUnlockedNight: forceExact ? clamped : Math.max(prev, clamped), updatedAt: Date.now() };
    localStorage.setItem(FNAB_PROGRESS_KEY, JSON.stringify(map));
  } catch (_) { }
}

function showNightLockFeedback(msg, shakeEl = null) {
  const hintEl = document.getElementById('night-lock-hint');
  if (hintEl) {
    hintEl.textContent = msg;
    if (nightLockHintTimer) clearTimeout(nightLockHintTimer);
    nightLockHintTimer = setTimeout(() => {
      hintEl.textContent = '';
    }, 3400);
  }
  if (shakeEl) {
    shakeEl.classList.remove('is-lock-shake');
    void shakeEl.offsetWidth;
    shakeEl.classList.add('is-lock-shake');
  }
}

function syncNightUnlockUI() {
  const maxUnlocked = Math.max(1, Math.min(6, Math.floor(Number(state.maxUnlockedNight) || 1)));
  state.maxUnlockedNight = maxUnlocked;

  const maxPlayableNight = Math.min(5, maxUnlocked);
  if (state.selectedNight < 1 || state.selectedNight > maxPlayableNight) {
    state.selectedNight = maxPlayableNight;
  }

  document.querySelectorAll('.night-pill').forEach(pill => {
    const n = +pill.dataset.night;
    const locked = n > maxUnlocked;
    pill.classList.toggle('is-locked', locked);
    pill.classList.toggle('active', !locked && n === state.selectedNight);
    pill.setAttribute('aria-disabled', locked ? 'true' : 'false');
    pill.replaceChildren();
    if (locked) {
      const ico = document.createElement('span');
      ico.className = 'pill-lock';
      ico.setAttribute('aria-hidden', 'true');
      ico.textContent = '🔒';
      pill.appendChild(ico);
    }
    pill.appendChild(document.createTextNode(`NOĆ ${n}`));
    pill.title = locked
      ? `Prvo preživi NOĆ ${n - 1} da otključaš NOĆ ${n}!`
      : `Odaberi NOĆ ${n}`;
  });

  const startBtn = document.getElementById('btn-start-night');
  if (startBtn) {
    startBtn.textContent = `▶ POKRENI SMJENU (NOĆ ${state.selectedNight})`;
  }

  const cnBtn = document.getElementById('btn-custom-night');
  if (cnBtn) {
    const cnLocked = maxUnlocked < 6;
    cnBtn.classList.toggle('is-locked', cnLocked);
    cnBtn.setAttribute('aria-disabled', cnLocked ? 'true' : 'false');
    cnBtn.textContent = cnLocked
      ? '🔒 CUSTOM NIGHT (PROĐI NOĆ 5)'
      : '⚙️ CUSTOM NIGHT (AI TEŽINA 0-20)';
    cnBtn.title = cnLocked
      ? 'Preživi svih 5 noći (NOĆ 5) da otključaš Custom Night!'
      : 'Otvori Custom Night (AI težina 0-20)';
  }
}

function setMaxUnlockedNight(val, persist = true, forceExact = false) {
  const clamped = Math.max(1, Math.min(6, Math.floor(Number(val) || 1)));
  state.maxUnlockedNight = forceExact ? clamped : Math.max(state.maxUnlockedNight || 1, clamped);
  if (persist && state.playerProfile && state.playerProfile.id) {
    saveLocalUnlockedNight(state.playerProfile.id, state.maxUnlockedNight, forceExact);
    if (typeof saveAuthSession === 'function') {
      saveAuthSession({ ...state.playerProfile, maxUnlockedNight: state.maxUnlockedNight });
    }
    if (typeof syncPlayerEssentialSettings === 'function') {
      syncPlayerEssentialSettings(true);
    }
  }
  syncNightUnlockUI();
}

// Event Listeneri za Meni
document.querySelectorAll('.night-pill').forEach(pill => {
  pill.addEventListener('click', () => {
    const targetNight = +pill.dataset.night;
    if (targetNight > state.maxUnlockedNight) {
      showNightLockFeedback(`🔒 Prvo preživi NOĆ ${targetNight - 1} da otključaš NOĆ ${targetNight}!`, pill);
      return;
    }
    const hintEl = document.getElementById('night-lock-hint');
    if (hintEl) hintEl.textContent = '';
    state.selectedNight = targetNight;
    syncNightUnlockUI();
  });
});

document.getElementById('btn-start-night').addEventListener('click', () => {
  audio.init();
  const safeNight = Math.max(1, Math.min(Math.min(5, state.maxUnlockedNight), state.selectedNight));
  startNight(safeNight, false);
});

document.getElementById('btn-custom-creator').addEventListener('click', () => {
  buildCreatorUI();
  document.getElementById('creator-modal').classList.remove('hidden');
});

document.getElementById('btn-close-creator').addEventListener('click', () => {
  if (state.activePreset === 'default') {
    userCustomBackup = charConfigs.map(c => ({
      id: c.id,
      name: c.name,
      cry: c.cry,
      customImg: c.customImg
    }));
    const hintFoxy = document.getElementById('hint-foxy-name');
    const hintPuppet = document.getElementById('hint-puppet-name');
    if (hintFoxy) hintFoxy.textContent = getCharById('omco')?.name || 'Omču';
    if (hintPuppet) hintPuppet.textContent = getCharById('puppet')?.name || 'Tajni Donator';
  }
  document.getElementById('creator-modal').classList.add('hidden');
});

document.getElementById('btn-reset-chars').addEventListener('click', () => {
  charConfigs.forEach(c => {
    c.name = c.defaultName;
    c.cry = c.defaultCry;
    c.customImg = null;
  });
  userCustomBackup = charConfigs.map(c => ({
    id: c.id,
    name: c.name,
    cry: c.cry,
    customImg: null
  }));
  buildCreatorUI();
});

document.getElementById('btn-custom-night').addEventListener('click', (e) => {
  if (state.maxUnlockedNight < 6) {
    showNightLockFeedback('🔒 Preživi svih 5 noći (NOĆ 5) da otključaš Custom Night!', e.currentTarget);
    return;
  }
  buildCustomNightUI();
  document.getElementById('custom-night-modal').classList.remove('hidden');
});

document.getElementById('btn-close-cn').addEventListener('click', () => {
  document.getElementById('custom-night-modal').classList.add('hidden');
});

document.getElementById('btn-20202020').addEventListener('click', () => {
  charConfigs.forEach(c => c.aiLevel = 20);
  buildCustomNightUI();
});

document.getElementById('btn-start-cn').addEventListener('click', () => {
  audio.init();

  // FNaF 1 EASTER EGG: 1-9-8-7 triggerira Golden Freddy jumpscare!
  const mAI = charConfigs.find(c => c.id === 'mudja')?.aiLevel || 0;
  const bAI = charConfigs.find(c => c.id === 'baka')?.aiLevel || 0;
  const cAI = charConfigs.find(c => c.id === 'choda')?.aiLevel || 0;
  const oAI = charConfigs.find(c => c.id === 'omco')?.aiLevel || 0;

  document.getElementById('custom-night-modal').classList.add('hidden');

  if (mAI === 1 && bAI === 9 && cAI === 8 && oAI === 7) {
    startNight(6, true);
    triggerGoldenJumpscare();
    return;
  }

  startNight(6, true);
});

document.getElementById('btn-speed-toggle').addEventListener('click', e => {
  state.hourDurationSec = state.hourDurationSec === 60 ? 30 : 60;
  e.target.textContent = state.hourDurationSec === 60
    ? '⏱️ TRAJANJE SATA: 60s (REALNO)'
    : '⏱️ TRAJANJE SATA: 30s (BRZI MOD)';
});

document.getElementById('btn-mute-call').addEventListener('click', () => {
  stopMax471PhoneCall(true);
  audio.stopPhoneSpeech();
  document.getElementById('phone-box').classList.add('hidden');
});

document.getElementById('btn-wuks-call-mute')?.addEventListener('click', () => {
  stopMax471PhoneCall(false);
  audio.stopPhoneSpeech();
});


let lastCamToggleTime = 0;
const camToggleBarEl = document.getElementById('cam-toggle-bar');
camToggleBarEl.addEventListener('mouseenter', () => {
  // Hover otvaranje monitora radi samo na mišu (ne na mobitelima / dodiru)
  const hasFineHover = !window.matchMedia || window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!hasFineHover || state.inputMode === 'touch') return;
  const now = Date.now();
  if (now - lastCamToggleTime > 320 && state.screen === 'PLAYING') {
    lastCamToggleTime = now;
    toggleCameraMonitor();
  }
});

camToggleBarEl.addEventListener('click', () => {
  const now = Date.now();
  if (now - lastCamToggleTime > 150) {
    lastCamToggleTime = now;
    toggleCameraMonitor();
  }
});

// ----------------------------------------------------------------------------
// 5. POKRETANJE NOĆI I UPRAVLJANJE AI-JEM
// ----------------------------------------------------------------------------
function getCharById(id) {
  return charConfigs.find(c => c.id === id);
}

function randRange(min, max) {
  return min + Math.random() * Math.max(0, max - min);
}

function getBokileNightConfig() {
  const night = state.selectedNight || 1;
  const base = BOKILE_VENT_CONFIG.nightBehavior[night] || BOKILE_VENT_CONFIG.nightBehavior[5];
  const cfg = getCharById('bokile');
  const aiLevel = cfg ? (cfg.aiLevel ?? 5) : 5;
  const hourScale = Math.max(0.45, Math.min(1.5, (state.hourDurationSec || 60) / 60));

  // Custom Night (Noć 6): glatko skaliraj učestalost i pauze prema AI slideru (0 - 20)
  if (night === 6) {
    const t = Math.max(0, Math.min(1, aiLevel / 20));
    const maxEnc = aiLevel <= 0 ? 0 : Math.max(1, Math.round(1.5 + t * 5.5)); // AI 1->2, AI 5->3, AI 10->4, AI 20->7
    const initMin = (110 - t * 80) * hourScale;
    const initMax = (145 - t * 98) * hourScale;
    const p0Min = (145 - t * 112) * hourScale;
    const p0Max = (185 - t * 135) * hourScale;
    const p1Min = (13 - t * 6) * hourScale;
    const p1Max = (17 - t * 7.5) * hourScale;
    return {
      active: aiLevel > 0,
      canAttack: true,
      maxEncounters: maxEnc,
      initialDelay: [Math.max(16, initMin), Math.max(24, initMax)],
      phase0: [Math.max(22, p0Min), Math.max(32, p0Max)],
      phase1: [Math.max(5.5, p1Min), Math.max(8.0, p1Max)],
      attackWindow: Math.max(3.2, 4.7 - t * 1.4)
    };
  }

  const initArr = base.initialDelay || [BOKILE_VENT_CONFIG.phase0DurationMin, BOKILE_VENT_CONFIG.phase0DurationMax];
  const p0Arr = base.phase0 || [BOKILE_VENT_CONFIG.phase0DurationMin, BOKILE_VENT_CONFIG.phase0DurationMax];
  const p1Arr = base.phase1 || [BOKILE_VENT_CONFIG.phase1DurationMin, BOKILE_VENT_CONFIG.phase1DurationMax];
  return {
    active: Boolean(base.active) && aiLevel > 0,
    canAttack: Boolean(base.canAttack),
    maxEncounters: base.maxEncounters ?? 2,
    initialDelay: [initArr[0] * hourScale, initArr[1] * hourScale],
    phase0: [p0Arr[0] * hourScale, p0Arr[1] * hourScale],
    phase1: [p1Arr[0] * hourScale, p1Arr[1] * hourScale],
    attackWindow: base.attackWindow ?? BOKILE_VENT_CONFIG.attackWindow
  };
}

function createInitialBokileState() {
  const nCfg = getBokileNightConfig();
  return {
    phase: 0, // 0: Idle / Ulaz u ventilaciju, 1: Sredina cijevi, 2: Na rešetki, 3: Jumpscare
    phaseTimer: 0,
    phaseDuration: randRange(nCfg.initialDelay[0], nCfg.initialDelay[1]),
    encountersThisNight: 0,
    flashHeldTime: 0,
    retreating: false,
    retreatTimer: 0,
    crawlAudioTimer: 0,
    breathAudioTimer: 0,
    twitchCooldown: randRange(1.0, 2.4),
    twitchActive: 0,
    twitchOx: 0,
    twitchOy: 0,
    twitchRot: 0
  };
}

function setVentFlashlight(isOn) {
  const next = Boolean(isOn) && state.screen === 'PLAYING' && !state.powerOut && !state.camOpen && state.monitorState === 'CLOSED';
  if (next !== state.ventFlashlightOn) {
    state.ventFlashlightOn = next;
    audio.playFlashlightClick(next);
    const hudBtn = document.getElementById('btn-vent-flashlight');
    if (hudBtn) {
      hudBtn.classList.toggle('is-active', next);
      hudBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
    }
  }
}

function debugForceBokileToVent() {
  audio.init();
  preloadBokileAssets();
  if (state.screen !== 'PLAYING') {
    startNight(state.selectedNight || 1, false);
    state.nightIntroTimer = state.nightIntroMax;
    state.screen = 'PLAYING';
    document.getElementById('hud-layer')?.classList.remove('hidden');
  }
  if (state.camOpen) {
    state.camOpen = false;
    state.monitorAnim = 0;
    state.monitorState = 'CLOSED';
  }
  if (!state.entities.bokile) state.entities.bokile = createInitialBokileState();
  const b = state.entities.bokile;
  const nightCfg = getBokileNightConfig();
  b.phase = 2;
  b.phaseTimer = 0;
  b.phaseDuration = Math.max(
    BOKILE_VENT_CONFIG.attackWindowMin,
    Math.min(BOKILE_VENT_CONFIG.attackWindowMax, nightCfg.attackWindow)
  );
  b.flashHeldTime = 0;
  b.retreating = false;
  b.retreatTimer = 0;
  b.breathAudioTimer = 0;
  state.panX = Math.max(240, Math.min(state.officeWidth - canvas.width, 320));
  audio.playVentArrive();
  if (state.cleanView) {
    state.devShowChars = true;
    renderDevInspectorToolbar();
  }
}

function debugTriggerBokileJumpscare() {
  audio.init();
  preloadBokileAssets();
  preloadMax471JumpscareVideo('bokile');
  debugTriggerCharacterJumpscare('bokile');
}

function startNight(nightNum, isCustomNight = false) {
  // Zaštita na razini enginea: blokiraj zaključane noći ako prethodne nisu prošle
  if (!state.cleanView) {
    if (isCustomNight && state.maxUnlockedNight < 6) {
      showNightLockFeedback('🔒 Preživi svih 5 noći (NOĆ 5) da otključaš Custom Night!');
      return;
    }
    if (!isCustomNight && nightNum > state.maxUnlockedNight) {
      nightNum = Math.max(1, Math.min(5, state.maxUnlockedNight));
    }
  }
  stopMax471VideoJumpscare();
  stopMax471PhoneCall(true);
  audio.stopPhoneSpeech();
  preloadBokileAssets();
  state.selectedNight = nightNum;
  state.justUnlockedText = '';
  state.nightTimeElapsed = 0;
  state.currentHour = 0;
  state.panX = 260;

  state.leftDoorClosed = false;
  state.rightDoorClosed = false;
  state.leftDoorAnim = 0;
  state.rightDoorAnim = 0;
  state.leftLightOn = false;
  state.rightLightOn = false;
  state.ventFlashlightOn = false;
  state.camOpen = false;
  state.camContinuousOpenSec = 0;
  state.currentCam = '1A';
  const hudFlashBtn = document.getElementById('btn-vent-flashlight');
  if (hudFlashBtn) {
    hudFlashBtn.classList.remove('is-active');
    hudFlashBtn.setAttribute('aria-pressed', 'false');
  }

  state.power = 100.0;
  state.usageLevel = 1;
  state.powerOut = false;
  state.powerOutTimer = 0;

  state.tapeCharge = 100.0;
  state.windingTape = false;

  // Postavi AI razine ako nije Custom Night
  if (!isCustomNight) {
    const preset = NIGHT_AI_PRESETS[nightNum] || NIGHT_AI_PRESETS[5];
    charConfigs.forEach(c => {
      c.aiLevel = preset[c.id];
    });
  }

  // Resetiraj pozicije streamera
  state.entities = {
    mudja: { loc: '1A', moveTimer: 0, doorWait: 0 },
    baka: { loc: '1A', moveTimer: 0, doorWait: 0 },
    choda: { loc: '1A', moveTimer: 0, doorWait: 0, kitchenNoiseTimer: 0 },
    omco: { stage: 0, progress: 0, sprinting: false, sprintTimer: 0, stepTimer: 0 },
    puppet: { released: false, attackTimer: 0 },
    bokile: createInitialBokileState()
  };
  state.officeShake = 0;
  state.doorSparks = [];
  state.doorImpactNotice = '';
  state.doorImpactNoticeTimer = 0;

  // Resetiraj stanje Golden Freddyja
  state.goldenFreddy = {
    posterActive: false,
    inOffice: false,
    timer: 0,
    hallucinationTimer: 0,
    checkCooldown: 0
  };

  // Resetiraj animacije monitora i intro ekrana
  state.screen = 'NIGHT_INTRO';
  state.nightIntroTimer = 0;
  state.nightIntroMax = 2.4;
  state.monitorAnim = 0;
  state.monitorState = 'CLOSED';
  state.camStaticTimer = 0;

  // Razvojna statistika smjene
  const isDevUrl = typeof window !== 'undefined' && window.location && new URLSearchParams(window.location.search).get('dev') === '1';
  state.devStats = {
    enabled: state.devStats ? state.devStats.enabled : isDevUrl,
    camSeconds: 0,
    leftDoorSeconds: 0,
    rightDoorSeconds: 0,
    leftLightSeconds: 0,
    rightLightSeconds: 0,
    basePowerDrained: 0,
    devicesPowerDrained: 0,
    omcoHits: 0,
    omcoPenalTotal: 0,
    powerOutTime: null,
    remainingPower: 100.0,
    outcome: null
  };

  document.getElementById('menu-screen').classList.add('hidden');
  stopTitleScreenVideo();
  stopTitleMusic(false);
  document.getElementById('hud-layer').classList.add('hidden');
  document.getElementById('phone-box').classList.add('hidden');
  const callerTitle = document.getElementById('phone-caller-title');
  if (callerTitle) callerTitle.textContent = '☎️ DOLAZNI POZIV: GAZDA WUKS';
  const warnEl = document.getElementById('tape-warning');
  warnEl.textContent = '⚠️ DONACIJSKA TRAKA PRI KRAJU (CAM 5)!';
  warnEl.classList.add('hidden');

  audio.playNightIntroChime(nightNum);
  if (typeof syncPlayerTelemetry === 'function') syncPlayerTelemetry(true);
}

function toggleCameraMonitor() {
  if (state.screen !== 'PLAYING' || state.powerOut) return;
  state.windingTape = false;

  if (state.camOpen || state.monitorState === 'OPENING') {
    // SPUŠTANJE MONITORA
    state.monitorState = 'CLOSING';
    state.camOpen = false;
    audio.playMonitorSwoosh(false);

    // Ako je plakat na CAM 2B bio viđen, stvara se u uredu!
    if (state.goldenFreddy && state.goldenFreddy.posterActive) {
      state.goldenFreddy.posterActive = false;
      state.goldenFreddy.inOffice = true;
      state.goldenFreddy.timer = 0;
      state.goldenFreddy.hallucinationTimer = 0;
      audio.playGoldenLaugh();
    }
  } else {
    // PODIZANJE MONITORA
    state.monitorState = 'OPENING';
    state.leftLightOn = false;
    state.rightLightOn = false;
    setVentFlashlight(false);
    audio.playMonitorSwoosh(true);

    // DEFENSE PROTIV GOLDEN FREDDYJA: Podizanje monitora odmah ga tjera iz ureda!
    if (state.goldenFreddy && state.goldenFreddy.inOffice) {
      state.goldenFreddy.inOffice = false;
      state.goldenFreddy.timer = 0;
    }
    if (state.currentCam === '2B') checkGoldenFreddyPoster();
  }
}

function toggleLeftDoor() {
  if (state.screen !== 'PLAYING' || state.powerOut) return;
  state.leftDoorClosed = !state.leftDoorClosed;
  audio.playDoorSlam(state.leftDoorClosed);
}

function toggleRightDoor() {
  if (state.screen !== 'PLAYING' || state.powerOut) return;
  state.rightDoorClosed = !state.rightDoorClosed;
  audio.playDoorSlam(state.rightDoorClosed);
}

function toggleLeftLight() {
  if (state.screen !== 'PLAYING' || state.powerOut || state.camOpen) return;
  state.leftLightOn = !state.leftLightOn;
  if (state.leftLightOn) {
    state.rightLightOn = false;
    if (state.entities.baka.loc === 'LEFT_DOOR') audio.playWindowStinger();
  }
}

function toggleRightLight() {
  if (state.screen !== 'PLAYING' || state.powerOut || state.camOpen) return;
  state.rightLightOn = !state.rightLightOn;
  if (state.rightLightOn) {
    state.leftLightOn = false;
    if (state.entities.choda.loc === 'RIGHT_DOOR' || state.entities.mudja.loc === 'RIGHT_DOOR') {
      audio.playWindowStinger();
    }
  }
}

function triggerJumpscare(charId, reasonText) {
  // Pravilo 4: Kada ishod postane pobjeda ili poraz, drugi ishod se više ne može aktivirati
  if (state.screen !== 'PLAYING') return;
  setVentFlashlight(false);
  stopMax471PhoneCall(true);
  audio.stopPhoneSpeech();
  state.screen = 'JUMPSCARE';
  state.camOpen = false;
  state.windingTape = false;
  state.jumpscareChar = getCharById(charId);
  state.jumpscareTimer = 0;
  state.endReason = reasonText;

  document.getElementById('hud-layer').classList.add('hidden');
  audio.updateContinuousAudio(false, false, false, false);

  if (isMax471VideoJumpscare(charId)) {
    state.monitorAnim = 0;
    state.monitorState = 'CLOSED';
    if (!startMax471VideoJumpscare(state.jumpscareChar)) {
      audio.playJumpscareScream(state.jumpscareChar.pitch);
    }
  } else {
    audio.playJumpscareScream(state.jumpscareChar.pitch);
  }

  if (state.devStats) {
    state.devStats.outcome = `PORAZ (JUMPSCARE): ${reasonText}`;
    state.devStats.remainingPower = state.power;
    if (state.devStats.enabled) printDevSummary();
  }
}

function triggerVictory() {
  // Pravilo 4: Ako je već nastupio jumpscare, pobjeda se ne može naknadno aktivirati
  if (state.screen !== 'PLAYING') return;
  stopMax471PhoneCall(true);
  audio.stopPhoneSpeech();
  state.screen = 'VICTORY';
  state.camOpen = false;
  state.windingTape = false;
  document.getElementById('hud-layer').classList.add('hidden');
  audio.updateContinuousAudio(false, false, false, false);
  audio.playSixAmChime();

  const bonuses = ['120,00 € + Bon za 10 ćevapa', '150,00 € + Gajba piva', '185,50 € + Novi mikrofon', '240,00 € + Bakšiš od donacija', '500,00 € + Titula Glavnog Moda', '999,99 € + Vlasništvo nad Kafanom'];
  state.earnedPay = bonuses[(state.selectedNight - 1) % bonuses.length];

  // Otključaj sljedeću noć (ili Custom Night nakon 5. noći) i spremi napredak
  state.justUnlockedText = '';
  if (state.selectedNight >= 1 && state.selectedNight <= 5) {
    const nextUnlock = Math.min(6, Math.max(state.maxUnlockedNight, state.selectedNight + 1));
    if (nextUnlock > state.maxUnlockedNight) {
      state.justUnlockedText = nextUnlock === 6
        ? '🔥 OTKLJUČAN CUSTOM NIGHT (NOĆ 6)!'
        : `🔓 OTKLJUČANA NOĆ ${nextUnlock}!`;
      setMaxUnlockedNight(nextUnlock, true);
    }
  }

  if (state.devStats) {
    state.devStats.outcome = 'POBJEDA (06:00 AM)';
    state.devStats.remainingPower = state.power;
    if (state.devStats.enabled) printDevSummary();
  }
}

function printDevSummary() {
  if (!state.devStats) return;
  const s = state.devStats;
  const nightMult = getNightMultiplier(state.selectedNight);
  console.group('%c📊 RAZVOJNA STATISTIKA SMJENE (DEV STATS)', 'color: #ffaa00; font-size: 13px; font-weight: bold;');
  console.log(`Noć: ${state.selectedNight === 6 ? 'CUSTOM NIGHT' : 'NOĆ ' + state.selectedNight}`);
  console.log(`Ishod: %c${s.outcome}`, s.outcome && s.outcome.startsWith('POBJEDA') ? 'color:#22dd44;font-weight:bold;' : 'color:#ff3333;font-weight:bold;');
  console.log(`Preostala energija agregata: ${Math.max(0, s.remainingPower).toFixed(2)}%`);
  console.log(`Vrijeme nestanka struje: ${s.powerOutTime !== null ? s.powerOutTime.toFixed(1) + 's' : 'Struja izdržala (nije nestalo)'}`);
  console.log(`Broj Omčinih blokiranih udaraca: ${s.omcoHits} (ukupni penal: -${s.omcoPenalTotal.toFixed(1)}%)`);
  console.table({
    'Osnovno napajanje (Baza)': { 'Vrijeme': '360.0s', 'Potrošeno': s.basePowerDrained.toFixed(2) + '%' },
    'CCTV Monitor (Kamere)': { 'Vrijeme': s.camSeconds.toFixed(1) + 's', 'Potrošeno': ((s.camSeconds * BALANCE_CONFIG.devDrainRate) * nightMult).toFixed(2) + '%' },
    'Lijeva roletna (Vrata)': { 'Vrijeme': s.leftDoorSeconds.toFixed(1) + 's', 'Potrošeno': ((s.leftDoorSeconds * BALANCE_CONFIG.devDrainRate) * nightMult).toFixed(2) + '%' },
    'Desna roletna (Vrata)': { 'Vrijeme': s.rightDoorSeconds.toFixed(1) + 's', 'Potrošeno': ((s.rightDoorSeconds * BALANCE_CONFIG.devDrainRate) * nightMult).toFixed(2) + '%' },
    'Lijevo hodničko svjetlo': { 'Vrijeme': s.leftLightSeconds.toFixed(1) + 's', 'Potrošeno': ((s.leftLightSeconds * BALANCE_CONFIG.devDrainRate) * nightMult).toFixed(2) + '%' },
    'Desno hodničko svjetlo': { 'Vrijeme': s.rightLightSeconds.toFixed(1) + 's', 'Potrošeno': ((s.rightLightSeconds * BALANCE_CONFIG.devDrainRate) * nightMult).toFixed(2) + '%' },
    'Omčo udarci u vrata': { 'Vrijeme': '-', 'Potrošeno': '-' + s.omcoPenalTotal.toFixed(1) + '%' }
  });
  console.groupEnd();
}

window.getDevReport = () => printDevSummary();
window.toggleDevStats = (enable) => {
  if (!state.devStats) state.devStats = { enabled: true };
  state.devStats.enabled = enable !== undefined ? enable : !state.devStats.enabled;
  console.log('Dev stats logging is now:', state.devStats.enabled ? 'ENABLED' : 'DISABLED');
  return state.devStats.enabled;
};
window.toggleGraphMovement = (enable) => {
  BALANCE_CONFIG.useGraphMovement = enable !== undefined ? enable : !BALANCE_CONFIG.useGraphMovement;
  console.log('Nelinearni graf model kretanja (Baka/Choda) je sada:', BALANCE_CONFIG.useGraphMovement ? 'AKTIVAN (GRAPH)' : 'NEAKTIVAN (LINEAR)');
  return BALANCE_CONFIG.useGraphMovement;
};

// ============================================================================
// DEV MOD: INTERAKTIVNI INSPEKTOR SOBA I LIKOVA (PO STVARNIM PUTANJAMA LIKOVA)
// ============================================================================
const DEV_ROOMS_ORDER = ['1A', '1B', '1C', '2A', '2B', '3', '4A', '4B', '5', '6', '7', 'OFFICE'];

function getDevValidCharOptionsForRoom(roomKey) {
  const n = (id) => getCharById(id)?.name || id.toUpperCase();

  switch (roomKey) {
    case '1A':
    case '1B':
      return [
        {
          key: 'mudja',
          label: `🎩 ${n('mudja')} (Freddy)`,
          isActive: () => state.entities.mudja.loc === roomKey,
          toggle: () => { state.entities.mudja.loc = state.entities.mudja.loc === roomKey ? '__NONE__' : roomKey; }
        },
        {
          key: 'baka',
          label: `🐰 ${n('baka')} (Bonnie)`,
          isActive: () => state.entities.baka.loc === roomKey,
          toggle: () => { state.entities.baka.loc = state.entities.baka.loc === roomKey ? '__NONE__' : roomKey; }
        },
        {
          key: 'choda',
          label: `🐔 ${n('choda')} (Chica)`,
          isActive: () => state.entities.choda.loc === roomKey,
          toggle: () => { state.entities.choda.loc = state.entities.choda.loc === roomKey ? '__NONE__' : roomKey; }
        }
      ];

    case '1C':
      return [
        {
          key: 'omco_0',
          label: `🦊 ${n('omco')}: Faza 0 (Zavjesa)`,
          isActive: () => state.entities.omco.stage === 0,
          toggle: () => { state.entities.omco.stage = 0; state.entities.omco.sprinting = false; }
        },
        {
          key: 'omco_1',
          label: `🦊 ${n('omco')}: Faza 1 (Viri)`,
          isActive: () => state.entities.omco.stage === 1,
          toggle: () => { state.entities.omco.stage = 1; state.entities.omco.sprinting = false; }
        },
        {
          key: 'omco_2',
          label: `🦊 ${n('omco')}: Faza 2 (Spreman)`,
          isActive: () => state.entities.omco.stage === 2,
          toggle: () => { state.entities.omco.stage = 2; state.entities.omco.sprinting = false; }
        },
        {
          key: 'omco_3',
          label: `🦊 ${n('omco')}: Faza 3 (Pobjegao)`,
          isActive: () => state.entities.omco.stage === 3,
          toggle: () => { state.entities.omco.stage = 3; state.entities.omco.sprinting = false; }
        }
      ];

    case '2A':
      return [
        {
          key: 'baka',
          label: `🐰 ${n('baka')} (Bonnie u hodniku)`,
          isActive: () => state.entities.baka.loc === '2A',
          toggle: () => { state.entities.baka.loc = state.entities.baka.loc === '2A' ? '__NONE__' : '2A'; }
        },
        {
          key: 'omco_sprint',
          label: `🏃 ${n('omco')} (Foxy SPRINT animacija)`,
          isActive: () => !!state.entities.omco.sprinting,
          toggle: () => {
            state.entities.omco.sprinting = !state.entities.omco.sprinting;
            state.entities.omco.stage = state.entities.omco.sprinting ? 3 : 0;
            state.entities.omco.sprintTimer = 0;
          }
        }
      ];

    case '2B':
      return [
        {
          key: 'baka',
          label: `🐰 ${n('baka')} (Bonnie u kutu)`,
          isActive: () => state.entities.baka.loc === '2B',
          toggle: () => { state.entities.baka.loc = state.entities.baka.loc === '2B' ? '__NONE__' : '2B'; }
        },
        {
          key: 'golden_poster',
          label: `👑 ${n('golden')} (Plakat IT'S ME)`,
          isActive: () => !!state.goldenFreddy.posterActive,
          toggle: () => { state.goldenFreddy.posterActive = !state.goldenFreddy.posterActive; }
        }
      ];

    case '3':
      return [
        {
          key: 'baka',
          label: `🐰 ${n('baka')} (Bonnie u Špajzi)`,
          isActive: () => state.entities.baka.loc === '3',
          toggle: () => { state.entities.baka.loc = state.entities.baka.loc === '3' ? '__NONE__' : '3'; }
        }
      ];

    case '4A':
    case '4B':
    case '7':
      return [
        {
          key: 'mudja',
          label: `🎩 ${n('mudja')} (Freddy)`,
          isActive: () => state.entities.mudja.loc === roomKey,
          toggle: () => { state.entities.mudja.loc = state.entities.mudja.loc === roomKey ? '__NONE__' : roomKey; }
        },
        {
          key: 'choda',
          label: `🐔 ${n('choda')} (Chica)`,
          isActive: () => state.entities.choda.loc === roomKey,
          toggle: () => { state.entities.choda.loc = state.entities.choda.loc === roomKey ? '__NONE__' : roomKey; }
        }
      ];

    case '5':
      return [
        {
          key: 'baka',
          label: `🐰 ${n('baka')} (Bonnie u Backstageu)`,
          isActive: () => state.entities.baka.loc === '5',
          toggle: () => { state.entities.baka.loc = state.entities.baka.loc === '5' ? '__NONE__' : '5'; }
        },
        {
          key: 'puppet_peek',
          label: `🎭 ${n('puppet')} (Puppet viri - 30%)`,
          isActive: () => state.tapeCharge > 20 && state.tapeCharge < 55,
          toggle: () => {
            state.entities.puppet.released = false;
            state.tapeCharge = (state.tapeCharge > 20 && state.tapeCharge < 55) ? 100 : 32;
          }
        },
        {
          key: 'puppet_crit',
          label: `💀 ${n('puppet')} (Puppet izlazi - 10%)`,
          isActive: () => state.tapeCharge <= 20,
          toggle: () => {
            state.entities.puppet.released = false;
            state.tapeCharge = state.tapeCharge <= 20 ? 100 : 10;
          }
        }
      ];

    case '6':
      return [
        {
          key: 'choda',
          label: `🐔 ${n('choda')} (Chica za roštiljem)`,
          isActive: () => state.entities.choda.loc === '6',
          toggle: () => { state.entities.choda.loc = state.entities.choda.loc === '6' ? '__NONE__' : '6'; }
        },
        {
          key: 'mudja',
          label: `🎩 ${n('mudja')} (Freddy za roštiljem)`,
          isActive: () => state.entities.mudja.loc === '6',
          toggle: () => { state.entities.mudja.loc = state.entities.mudja.loc === '6' ? '__NONE__' : '6'; }
        }
      ];

    case 'OFFICE':
      return [
        {
          key: 'office_baka',
          label: `🐰 Lijeva vrata: ${n('baka')}`,
          isActive: () => state.entities.baka.loc === 'LEFT_DOOR' && state.leftLightOn,
          toggle: () => {
            const active = state.entities.baka.loc === 'LEFT_DOOR' && state.leftLightOn;
            state.entities.baka.loc = active ? '__NONE__' : 'LEFT_DOOR';
            state.leftLightOn = !active;
            if (!active) state.panX = 0; // Pomiče pogled prema lijevim vratima
          }
        },
        {
          key: 'office_omco',
          label: `🏃 Lijevi prozor: ${n('omco')} Sprint`,
          isActive: () => !!state.entities.omco.sprinting,
          toggle: () => {
            state.entities.omco.sprinting = !state.entities.omco.sprinting;
            state.entities.omco.sprintTimer = 1.45;
            if (state.entities.omco.sprinting) state.panX = 0;
          }
        },
        {
          key: 'office_mudja',
          label: `🎩 Desna vrata: ${n('mudja')}`,
          isActive: () => state.entities.mudja.loc === 'RIGHT_DOOR' && state.rightLightOn,
          toggle: () => {
            const active = state.entities.mudja.loc === 'RIGHT_DOOR' && state.rightLightOn;
            if (active) {
              state.entities.mudja.loc = '__NONE__';
              state.rightLightOn = false;
            } else {
              state.entities.choda.loc = '__NONE__';
              state.entities.mudja.loc = 'RIGHT_DOOR';
              state.rightLightOn = true;
              state.panX = state.officeWidth - canvas.width;
            }
          }
        },
        {
          key: 'office_choda',
          label: `🐔 Desna vrata: ${n('choda')}`,
          isActive: () => state.entities.choda.loc === 'RIGHT_DOOR' && state.rightLightOn,
          toggle: () => {
            const active = state.entities.choda.loc === 'RIGHT_DOOR' && state.rightLightOn;
            if (active) {
              state.entities.choda.loc = '__NONE__';
              state.rightLightOn = false;
            } else {
              state.entities.mudja.loc = '__NONE__';
              state.entities.choda.loc = 'RIGHT_DOOR';
              state.rightLightOn = true;
              state.panX = state.officeWidth - canvas.width;
            }
          }
        },
        {
          key: 'office_golden',
          label: `👑 Na podu: ${n('golden')}`,
          isActive: () => !!state.goldenFreddy.inOffice,
          toggle: () => {
            state.goldenFreddy.inOffice = !state.goldenFreddy.inOffice;
            state.goldenFreddy.timer = 0;
            if (state.goldenFreddy.inOffice) state.panX = 160;
          }
        },
        {
          key: 'office_bokile_vent',
          label: `🌀 Ventilacija (Faza 2): ${n('bokile')}`,
          isActive: () => state.entities.bokile?.phase === 2 && !state.entities.bokile?.retreating,
          toggle: () => {
            if (!state.entities.bokile) state.entities.bokile = createInitialBokileState();
            const isAtGrate = state.entities.bokile.phase === 2 && !state.entities.bokile.retreating;
            if (isAtGrate) {
              state.entities.bokile = createInitialBokileState();
            } else {
              debugForceBokileToVent();
            }
          }
        }
      ];

    default:
      return [];
  }
}

function clearAllCharactersInDevMode() {
  state.entities.mudja.loc = '__NONE__';
  state.entities.baka.loc = '__NONE__';
  state.entities.choda.loc = '__NONE__';
  state.entities.omco.stage = 0;
  state.entities.omco.sprinting = false;
  state.entities.omco.sprintTimer = 0;
  state.entities.puppet.released = false;
  state.entities.bokile = createInitialBokileState();
  state.tapeCharge = 100;
  state.goldenFreddy.posterActive = false;
  state.goldenFreddy.inOffice = false;
  state.leftLightOn = false;
  state.rightLightOn = false;
  setVentFlashlight(false);
}

function renderDevInspectorToolbar() {
  const bar = document.getElementById('dev-inspector-bar');
  if (!bar) return;
  if (!state.cleanView) {
    bar.classList.add('hidden');
    return;
  }
  bar.classList.remove('hidden');

  const currentRoom = state.camOpen ? state.currentCam : 'OFFICE';
  const titleEl = document.getElementById('dev-current-room-label');
  if (titleEl) {
    titleEl.textContent = currentRoom === 'OFFICE'
      ? '🏢 URED MODERATORA (Pomiči miš lijevo/desno za panoramu, klikaj DOOR/LIGHT)'
      : CAMERAS[currentRoom]?.name || `CAM ${currentRoom}`;
  }

  const presetBtn = document.getElementById('btn-dev-toggle-preset');
  if (presetBtn) {
    presetBtn.textContent = state.activePreset === 'max471' ? '🎭 Preset: Max471' : '🎭 Preset: Default';
    presetBtn.classList.toggle('active', state.activePreset === 'max471');
  }

  const cctvBtn = document.getElementById('btn-dev-toggle-cctv');
  if (cctvBtn) {
    cctvBtn.textContent = state.devShowCctvHud ? '📺 CCTV HUD: ON' : '📺 CCTV HUD: OFF';
    cctvBtn.classList.toggle('active', !!state.devShowCctvHud);
  }

  // Gumbi za svih 11 kamera + Ured
  const roomsWrap = document.getElementById('dev-room-buttons');
  if (roomsWrap) {
    roomsWrap.replaceChildren();
    DEV_ROOMS_ORDER.forEach(rk => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dev-room-btn' + (currentRoom === rk ? ' active' : '');
      btn.textContent = rk === 'OFFICE' ? '🏢 URED' : `CAM ${rk}`;
      btn.addEventListener('click', () => {
        window.cleanView(rk);
      });
      roomsWrap.appendChild(btn);
    });
  }

  // Gumbi za dodavanje/uklanjanje isključivo likova koji mogu ući u ovu sobu
  const charsWrap = document.getElementById('dev-char-buttons');
  if (charsWrap) {
    charsWrap.replaceChildren();
    const options = getDevValidCharOptionsForRoom(currentRoom);
    options.forEach(opt => {
      const chip = document.createElement('button');
      chip.type = 'button';
      const active = opt.isActive();
      chip.className = 'dev-char-chip' + (active ? ' spawned' : '');
      chip.textContent = `${active ? '✓ ' : '+ '}${opt.label}`;
      chip.addEventListener('click', () => {
        state.devShowChars = true;
        opt.toggle();
        renderDevInspectorToolbar();
      });
      charsWrap.appendChild(chip);
    });
  }

  // Gumbi za testiranje jumpscarea svakog od 6 likova
  const jsWrap = document.getElementById('dev-jumpscare-buttons');
  if (jsWrap) {
    jsWrap.replaceChildren();
    charConfigs.forEach(cfg => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dev-char-chip dev-jumpscare-chip';
      btn.textContent = `💀 ${cfg.name}`;
      btn.title = state.activePreset === 'max471'
        ? `Testiraj video jumpscare za ${cfg.name}`
        : `Testiraj jumpscare za ${cfg.name}`;
      btn.addEventListener('click', () => {
        debugTriggerCharacterJumpscare(cfg.id);
      });
      jsWrap.appendChild(btn);
    });

    // Test gumb za Wuks telefonski event (Five Nights At Max471 preset)
    if (state.activePreset === 'max471') {
      const callBtn = document.createElement('button');
      callBtn.type = 'button';
      callBtn.className = 'dev-char-chip';
      callBtn.textContent = '📞 Test: Jaroslava trudna?';
      callBtn.title = 'Testiraj event "Javi se Wuksu na telefon" (DA +15% / NE -15% struje)';
      callBtn.addEventListener('click', () => {
        triggerWuksJaroslavaCallEvent(true);
      });
      jsWrap.appendChild(callBtn);
    }
  }
}

window.cleanView = function (target) {
  if (target === false || target === 'off' || target === 'stop' || target === 'exit' || (target === undefined && state.cleanView)) {
    state.cleanView = false;
    document.getElementById('dev-inspector-bar')?.classList.add('hidden');
    document.querySelector('.crt-overlay')?.classList.remove('hidden');

    if (state.devBackup) {
      const b = state.devBackup;
      state.screen = b.screen;
      state.camOpen = b.camOpen;
      state.monitorAnim = b.monitorAnim;
      state.monitorState = b.monitorState;
      state.currentCam = b.currentCam;
      state.tapeCharge = b.tapeCharge;
      state.leftDoorClosed = b.leftDoorClosed;
      state.rightDoorClosed = b.rightDoorClosed;
      state.leftLightOn = b.leftLightOn;
      state.rightLightOn = b.rightLightOn;
      state.entities = JSON.parse(JSON.stringify(b.entities));
      state.goldenFreddy = JSON.parse(JSON.stringify(b.goldenFreddy));
      state.devBackup = null;

      if (state.screen === 'MENU') {
        document.getElementById('menu-screen')?.classList.remove('hidden');
        document.getElementById('hud-layer')?.classList.add('hidden');
        syncTitleScreenVideo();
      } else if (state.screen === 'PLAYING') {
        document.getElementById('menu-screen')?.classList.add('hidden');
        stopTitleScreenVideo();
        document.getElementById('hud-layer')?.classList.remove('hidden');
        document.getElementById('cam-toggle-bar')?.classList.remove('hidden');
      }
    } else {
      stopMax471VideoJumpscare();
      state.screen = 'MENU';
      document.getElementById('menu-screen')?.classList.remove('hidden');
      document.getElementById('hud-layer')?.classList.add('hidden');
      syncTitleScreenVideo();
    }

    console.log('%c[DEV INSPEKTOR] Zatvoren. Vraćena normalna igra.', 'color: #33ff55; font-weight: bold;');
    return false;
  }

  // Prvi ulazak u Dev Mod -> spremi stanje igre i očisti sobe da počne od čiste prostorije
  if (!state.cleanView) {
    state.devBackup = {
      screen: state.screen,
      camOpen: state.camOpen,
      monitorAnim: state.monitorAnim,
      monitorState: state.monitorState,
      currentCam: state.currentCam,
      tapeCharge: state.tapeCharge,
      leftDoorClosed: state.leftDoorClosed,
      rightDoorClosed: state.rightDoorClosed,
      leftLightOn: state.leftLightOn,
      rightLightOn: state.rightLightOn,
      entities: JSON.parse(JSON.stringify(state.entities)),
      goldenFreddy: JSON.parse(JSON.stringify(state.goldenFreddy))
    };
    clearAllCharactersInDevMode();
  }

  state.cleanView = true;
  state.devShowChars = true;
  state.powerOut = false;
  stopTitleMusic(true);

  const adminDlg = document.getElementById('admin-dialog');
  if (adminDlg && adminDlg.open) adminDlg.close();

  document.getElementById('hud-layer')?.classList.add('hidden');
  document.getElementById('cam-toggle-bar')?.classList.add('hidden');
  document.querySelector('.crt-overlay')?.classList.add('hidden');
  document.getElementById('phone-box')?.classList.add('hidden');
  document.getElementById('creator-modal')?.classList.add('hidden');
  document.getElementById('custom-night-modal')?.classList.add('hidden');
  if (typeof audio !== 'undefined' && audio.stopPhoneSpeech) audio.stopPhoneSpeech();
  if (typeof audio !== 'undefined' && audio.updateContinuousAudio) audio.updateContinuousAudio(false, false, false, false);

  if (state.screen !== 'PLAYING') {
    state.screen = 'PLAYING';
    document.getElementById('menu-screen')?.classList.add('hidden');
  }

  let room = null;
  if (typeof target === 'string') {
    room = target.trim().toUpperCase();
  } else if (typeof target === 'number') {
    const numMap = { 1: '1A', 2: '2A', 3: '3', 4: '4A', 5: '5', 6: '6', 7: '7' };
    room = numMap[target] || String(target);
  }

  if (room === 'OFFICE' || room === 'URED') {
    state.camOpen = false;
    state.monitorAnim = 0.0;
    state.monitorState = 'CLOSED';
  } else if (room && CAMERAS[room]) {
    state.camOpen = true;
    state.monitorAnim = 1.0;
    state.monitorState = 'OPEN';
    state.currentCam = room;
  } else if (room === null) {
    state.camOpen = true;
    state.monitorAnim = 1.0;
    state.monitorState = 'OPEN';
  }

  renderDevInspectorToolbar();
  return `Dev Inspektor: ${state.camOpen ? state.currentCam : 'OFFICE'}`;
};

window.devMode = window.cleanView;
window.inspectRoom = window.cleanView;
window.testCleanRoom = window.cleanView;
window.cistaSoba = window.cleanView;

// ----------------------------------------------------------------------------
// 6. UPDATE PETLJA (Fizika, Potrošnja Struje, AI Streamera)
// ----------------------------------------------------------------------------
function updateGame(dt) {
  if (state.pausedForRotate) return;
  state.fanAngle = (state.fanAngle + dt * 18) % (Math.PI * 2);
  if (state.posterHonkTimer > 0) state.posterHonkTimer -= dt;

  // Animacija roletni
  const doorSpeed = 6.5 * dt;
  state.leftDoorAnim = state.leftDoorClosed
    ? Math.min(1, state.leftDoorAnim + doorSpeed)
    : Math.max(0, state.leftDoorAnim - doorSpeed);
  state.rightDoorAnim = state.rightDoorClosed
    ? Math.min(1, state.rightDoorAnim + doorSpeed)
    : Math.max(0, state.rightDoorAnim - doorSpeed);

  // U Admin Spectate načinu rada ne vrtimo lokalni AI/sat/struju — samo glatko animiramo primljeno stanje igrača
  if (state.spectateMode) {
    const panDiff = (state.spectateTargetPanX ?? state.panX) - state.panX;
    state.panX += panDiff * Math.min(1, dt * 8.5);
    const targetMon = state.camOpen ? 1.0 : 0.0;
    state.monitorAnim += (targetMon - state.monitorAnim) * Math.min(1, dt * 10);
    if (Math.abs(targetMon - state.monitorAnim) < 0.02) state.monitorAnim = targetMon;
    state.monitorState = state.camOpen ? 'OPEN' : 'CLOSED';
    const dexVideoShouldPlay =
      state.activePreset === 'max471' &&
      Boolean(state.entities?.omco?.sprinting) &&
      state.camOpen &&
      state.currentCam === '2A';
    syncCam2ADexRockVideo(dexVideoShouldPlay);
    const omcoSprintActive =
      state.activePreset === 'max471' &&
      Boolean(state.entities?.omco?.sprinting) &&
      !state.camOpen &&
      !state.powerOut;
    syncOfficeDexRockVideos(omcoSprintActive);
    return;
  }

  if (state.screen === 'NIGHT_INTRO') {
    state.nightIntroTimer += dt;
    if (state.nightIntroTimer >= state.nightIntroMax) {
      state.screen = 'PLAYING';
      document.getElementById('hud-layer').classList.remove('hidden');
      document.getElementById('hud-night').textContent = state.selectedNight === 6 ? 'CUSTOM NIGHT' : `NOĆ ${state.selectedNight}`;
      const msg = getPhoneMessageForNight(state.selectedNight);
      const voiceKey = state.selectedNight >= 1 && state.selectedNight <= 5 ? `night${state.selectedNight}` : 'custom';
      if (state.activePreset === 'max471') {
        // Max471 preset: poziv kreće 1.7s nakon ulaska u ured (ringtone 3.8s -> voiceline + sinkronizirani titlovi)
        startMax471PhoneCall({
          voiceKey,
          subtitleText: msg,
          callerTitle: '☎️ DOLAZNI POZIV: GAZDA WUKS',
          delayMs: MAX471_CALL_CONFIG.nightStartDelayMs,
          isModalCall: false
        });
      } else {
        // Klasični preset: postojeće ponašanje bez izmjena
        document.getElementById('phone-text').textContent = msg;
        document.getElementById('phone-box').classList.remove('hidden');
        startPhoneVoice(voiceKey);
      }
      if (typeof syncPlayerTelemetry === 'function') syncPlayerTelemetry(true);
    }
    return;
  }

  if (state.screen === 'JUMPSCARE') {
    state.jumpscareTimer += dt;
    const isGolden = state.jumpscareChar && state.jumpscareChar.id === 'golden';
    const finishJumpscare = () => {
      if (state.devJumpscareReturn) {
        const ret = state.devJumpscareReturn;
        state.devJumpscareReturn = null;
        state.screen = 'PLAYING';
        state.camOpen = ret.camOpen;
        state.currentCam = ret.currentCam;
        state.monitorAnim = ret.monitorAnim;
        state.monitorState = ret.monitorState;
        document.getElementById('hud-layer')?.classList.add('hidden');
        renderDevInspectorToolbar();
      } else if (isGolden) {
        state.screen = 'CRASH';
      } else {
        state.screen = 'GAMEOVER';
      }
    };

    if (state.videoJumpscareActive) {
      const jsCfg = getActiveJumpscareConfig();
      const { preCut, attackDur, staticDur } = getMax471Timings();
      const t = state.jumpscareTimer;
      const vid = document.getElementById('max471-jumpscare-video');
      const hitEndTime = Boolean(
        max471Vfx.videoStarted &&
        vid &&
        typeof jsCfg.endTime === 'number' &&
        jsCfg.endTime > (jsCfg.startTime || 0) &&
        vid.currentTime >= jsCfg.endTime
      );

      if (t < preCut) {
        max471Vfx.phase = 'PRECUT';
      } else if (t < preCut + attackDur && !hitEndTime) {
        max471Vfx.phase = 'ATTACK';
        if (!max471Vfx.videoStarted) {
          max471Vfx.videoStarted = true;
          max471Vfx.waitForFrameSec = 0;
          playMax471AttackVideo();
        } else if (vid && vid.readyState < 2 && (max471Vfx.waitForFrameSec || 0) < 1.5) {
          // Ne troši attackDur dok se prvi frame MP4 videa ne dekodira
          max471Vfx.waitForFrameSec = (max471Vfx.waitForFrameSec || 0) + dt;
          state.jumpscareTimer = Math.max(preCut, state.jumpscareTimer - dt);
        }
      } else if (t < preCut + attackDur + staticDur) {
        if (hitEndTime && t < preCut + attackDur) {
          state.jumpscareTimer = preCut + attackDur;
        }
        max471Vfx.phase = 'STATIC';
        if (!max471Vfx.staticStarted) {
          max471Vfx.staticStarted = true;
          if (vid) vid.pause();
          audio.playStaticCutSound(staticDur);
        }
      } else {
        stopMax471VideoJumpscare();
        finishJumpscare();
      }
      return;
    }
    const limit = isGolden ? 2.3 : 2.1;
    if (state.jumpscareTimer >= limit) {
      finishJumpscare();
    }
    return;
  }

  if (state.screen !== 'PLAYING') {
    syncCam2ADexRockVideo(false);
    syncOfficeDexRockVideos(false);
    audio.updateContinuousAudio(false, false, false, false);
    return;
  }

  // Upravljanje CAM 2A Dex Rock sprint videom (radi samo kad je sprint aktivan na CAM 2A)
  const dexVideoShouldPlay =
    state.activePreset === 'max471' &&
    Boolean(state.entities?.omco?.sprinting) &&
    state.camOpen &&
    state.currentCam === '2A';
  syncCam2ADexRockVideo(dexVideoShouldPlay);

  // Upravljanje kontinuiranim Ured Dex Rock videom (prozor -> zid -> lijeva vrata)
  const omcoSprintActive =
    state.activePreset === 'max471' &&
    Boolean(state.entities?.omco?.sprinting) &&
    !state.camOpen &&
    !state.powerOut;
  syncOfficeDexRockVideos(omcoSprintActive);

  // Animacija podizanja i spuštanja CCTV monitora
  if (state.monitorState === 'OPENING') {
    state.monitorAnim = Math.min(1.0, (state.monitorAnim || 0) + dt * 5.2);
    if (state.monitorAnim >= 1.0) {
      state.monitorAnim = 1.0;
      state.monitorState = 'OPEN';
      state.camOpen = true;
    }
  } else if (state.monitorState === 'CLOSING') {
    state.monitorAnim = Math.max(0.0, (state.monitorAnim || 0) - dt * 5.2);
    if (state.monitorAnim <= 0.0) {
      state.monitorAnim = 0.0;
      state.monitorState = 'CLOSED';
      state.camOpen = false;
    }
  }

  if (state.camStaticTimer > 0) {
    state.camStaticTimer -= dt;
  }

  // Panoramsko pomicanje pogleda mišem u uredu (samo za miša — na mobitelu se koristi povlačenje prstom)
  if (!state.camOpen && state.inputMode !== 'touch') {
    const maxPan = state.officeWidth - canvas.width; // 520px
    const leftThreshold = 520;
    const rightThreshold = canvas.width - leftThreshold; // 760

    if (state.mouseX < leftThreshold) {
      // Što je miš bliže lijevom rubu ekrana (0px), to je proximity veći (0.0 do 1.0)
      const proximity = Math.min(1.0, Math.max(0, (leftThreshold - state.mouseX) / leftThreshold));
      // Nelinearna krivulja ubrzanja: lagano uz sredinu (100 px/s) do munjevito brzo uz rub (1500 px/s)
      const speed = 100 + 1400 * Math.pow(proximity, 1.55);
      state.panX = Math.max(0, state.panX - speed * dt);
    } else if (state.mouseX > rightThreshold) {
      // Što je miš bliže desnom rubu ekrana (1280px), to je proximity veći (0.0 do 1.0)
      const proximity = Math.min(1.0, Math.max(0, (state.mouseX - rightThreshold) / (canvas.width - rightThreshold)));
      // Nelinearna krivulja ubrzanja
      const speed = 100 + 1400 * Math.pow(proximity, 1.55);
      state.panX = Math.min(maxPan, state.panX + speed * dt);
    }
  }

  // Prolazak vremena (00:00 -> 06:00)
  if (state.cleanView) {
    // U Dev Inspektor načinu rada zamrzavamo sat, agregat i AI napade, ali vrtimo Foxy sprint petlju i Bokile svjetiljku
    if (state.devShowChars && state.entities.omco.sprinting) {
      state.entities.omco.sprintTimer = (state.entities.omco.sprintTimer + dt) % 2.25;
    }
    updateBokileVentAI(dt, true);
    return;
  }
  state.nightTimeElapsed += dt;
  state.currentHour = Math.floor(state.nightTimeElapsed / state.hourDurationSec);

  if (state.currentHour >= 6) {
    triggerVictory();
    return;
  }

  // Automatski ugasi telefonski poziv nakon 32 sekunde (samo za klasični preset; Max471 koristi vlastiti sinkronizirani životni ciklus)
  if (state.activePreset !== 'max471' && state.nightTimeElapsed > 32 && !document.getElementById('phone-box').classList.contains('hidden')) {
    audio.stopPhoneSpeech();
    document.getElementById('phone-box').classList.add('hidden');
  }

  // Ako je nestalo struje -> sekvenca "Power Outage" s Balkanskim Toreadorom
  if (state.powerOut) {
    state.powerOutTimer += dt;
    state.powerOutEyesBlink = Math.sin(state.powerOutTimer * 14) > -0.2;
    audio.updateContinuousAudio(true, true, false, false);

    if (state.powerOutTimer > 9.5) {
      audio.stopToreador();
    }
    if (state.powerOutTimer > 11.5) {
      triggerJumpscare('mudja', `NESTALO JE STRUJE U AGREGATU (${getCharById('mudja').name.toUpperCase()})!`);
    }
    return;
  }

  // Izračun potrošnje struje (1 do 5 crtica)
  let usage = 1; // Bazna potrošnja (ured + ventilator)
  if (state.camOpen) usage++;
  if (state.leftLightOn) usage++;
  if (state.rightLightOn) usage++;
  if (state.ventFlashlightOn) usage++;
  if (state.leftDoorClosed) usage++;
  if (state.rightDoorClosed) usage++;
  state.usageLevel = Math.min(5, usage);

  // Brzina trošenja struje ovisno o crticama i noći
  const nightDrainMultiplier = getNightMultiplier(state.selectedNight);
  const baseDrain = BALANCE_CONFIG.baseDrainRate * nightDrainMultiplier * dt;
  const devDrain = ((state.usageLevel - 1) * BALANCE_CONFIG.devDrainRate) * nightDrainMultiplier * dt;
  const drainPerSec = (BALANCE_CONFIG.baseDrainRate + (state.usageLevel - 1) * BALANCE_CONFIG.devDrainRate) * nightDrainMultiplier;
  state.power = Math.max(0, state.power - drainPerSec * dt);

  // Akumulacija razvojne statistike
  if (state.devStats) {
    if (state.camOpen) state.devStats.camSeconds += dt;
    if (state.leftDoorClosed) state.devStats.leftDoorSeconds += dt;
    if (state.rightDoorClosed) state.devStats.rightDoorSeconds += dt;
    if (state.leftLightOn) state.devStats.leftLightSeconds += dt;
    if (state.rightLightOn) state.devStats.rightLightSeconds += dt;
    state.devStats.basePowerDrained += baseDrain;
    state.devStats.devicesPowerDrained += devDrain;
  }

  if (state.power <= 0) {
    state.power = 0;
    state.powerOut = true;
    if (state.devStats && state.devStats.powerOutTime === null) {
      state.devStats.powerOutTime = state.nightTimeElapsed;
    }
    state.leftDoorClosed = false;
    state.rightDoorClosed = false;
    state.leftLightOn = false;
    state.rightLightOn = false;
    setVentFlashlight(false);
    state.camOpen = false;
    state.windingTape = false;
    stopMax471PhoneCall(true);
    audio.playDoorSlam(false);
    audio.playPowerDownAndToreador();
    updateHUD();
    return;
  }

  audio.updateContinuousAudio(true, false, state.camOpen, state.leftLightOn || state.rightLightOn);

  // --------------------------------------------------------------------------
  // AI 1: KAZETOFON / PUPPET MEHANIKA (CAM 5)
  // --------------------------------------------------------------------------
  const puppetAI = getCharById('puppet').aiLevel;
  if (puppetAI > 0 && !state.entities.puppet.released) {
    if (state.windingTape && state.camOpen && state.currentCam === '5') {
      state.tapeCharge = Math.min(100, state.tapeCharge + 28 * dt);
      if (Math.random() < 0.25) audio.playTapeWind();
    } else {
      const tapeDrain = (1.1 + puppetAI * 0.19) * dt;
      state.tapeCharge = Math.max(0, state.tapeCharge - tapeDrain);
    }

    const warnEl = document.getElementById('tape-warning');
    if (state.tapeCharge < 28) {
      warnEl.classList.remove('hidden');
    } else {
      warnEl.classList.add('hidden');
    }

    if (state.tapeCharge <= 0) {
      state.entities.puppet.released = true;
      warnEl.textContent = `💀 ${getCharById('puppet').name.toUpperCase()} DOLAZI!`;
    }
  }

  if (state.entities.puppet.released) {
    state.entities.puppet.attackTimer += dt;
    if (state.entities.puppet.attackTimer >= 4.5) {
      triggerJumpscare('puppet', 'NISI PREMOTAO DONACIJSKU TRAKU NA CAM 5!');
      return;
    }
  }

  // Prigušenje trešnje ureda i obavijesti o udarcu
  if (state.officeShake > 0) {
    state.officeShake = Math.max(0, state.officeShake - dt * 2.8);
  }
  if (state.doorImpactNoticeTimer > 0) {
    state.doorImpactNoticeTimer = Math.max(0, state.doorImpactNoticeTimer - dt);
  }

  // Fizika iskri od udarca na vratima
  if (state.doorSparks && state.doorSparks.length > 0) {
    for (let i = state.doorSparks.length - 1; i >= 0; i--) {
      const sp = state.doorSparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 620 * dt;
      sp.life -= dt;
      if (sp.life <= 0) state.doorSparks.splice(i, 1);
    }
  }

  // --------------------------------------------------------------------------
  // AI 2: OMČO (Foxy tip - Green Screen CAM 1C -> Sprint CAM 2A -> Lijeva vrata)
  // --------------------------------------------------------------------------
  const omcoAI = getCharById('omco').aiLevel;
  const omcoEnt = state.entities.omco;
  if (omcoAI > 0 || omcoEnt.sprinting) {
    if (!omcoEnt.sprinting) {
      // Monitor otvoren na bilo kojoj kameri pauzira Omčin normalni napredak
      const watchingOmco = BALANCE_CONFIG.omcoPauseOnAnyCam ? state.camOpen : (state.camOpen && state.currentCam === '1C');
      if (!watchingOmco) {
        omcoEnt.progress += (0.55 + omcoAI * 0.16) * dt;
        if (omcoEnt.progress > 33 && omcoEnt.stage === 0) omcoEnt.stage = 1;
        if (omcoEnt.progress > 66 && omcoEnt.stage === 1) omcoEnt.stage = 2;
        if (omcoEnt.progress >= 100 && omcoEnt.stage === 2) {
          omcoEnt.stage = 3;
          omcoEnt.sprinting = true;
          omcoEnt.sprintTimer = 0;
          omcoEnt.stepTimer = 0;
          audio.playFoxySprintCry();
          audio.playFootsteps(true);
        }
      }
    } else {
      // Omčo trči kroz lijevi hodnik!
      omcoEnt.sprintTimer += dt;
      const sprintLimit = 2.25;

      // Ritmički koraci tijekom sprinta
      omcoEnt.stepTimer = (omcoEnt.stepTimer || 0) + dt;
      const stepInterval = Math.max(0.08, 0.14 - (omcoEnt.sprintTimer / sprintLimit) * 0.05);
      if (omcoEnt.stepTimer >= stepInterval) {
        omcoEnt.stepTimer = 0;
        audio.playSprintStep(omcoEnt.sprintTimer / sprintLimit);
      }

      if (omcoEnt.sprintTimer >= sprintLimit) {
        if (state.leftDoorClosed) {
          // Odbio se od zatvorena vrata!
          audio.playDoorBang();
          state.power = Math.max(0, state.power - BALANCE_CONFIG.omcoDoorPenalty);
          if (state.devStats) {
            state.devStats.omcoHits++;
            state.devStats.omcoPenalTotal += BALANCE_CONFIG.omcoDoorPenalty;
          }
          omcoEnt.sprinting = false;
          omcoEnt.stage = 0;
          omcoEnt.progress = Math.random() * 20;
          state.officeShake = 1.0;
          state.doorImpactNoticeTimer = 2.5;
          state.doorImpactNotice = `⚡ ${getCharById('omco').name.toUpperCase()} JE UDARIO U LIJEVA VRATA! (-${BALANCE_CONFIG.omcoDoorPenalty.toFixed(1)}% STRUJE)`;
          spawnDoorSparks(230, 320, 32);
        } else {
          triggerJumpscare('omco', `${getCharById('omco').name.toUpperCase()} TE UHVATIO U SPRINTU KROZ LIJEVI HODNIK!`);
          return;
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // AI 3: BAKA, CHODA I MUĐA (Standardno kretanje po kamerama i vratima)
  // --------------------------------------------------------------------------
  ['baka', 'choda', 'mudja'].forEach(id => {
    const cfg = getCharById(id);
    const ent = state.entities[id];
    if (cfg.aiLevel <= 0) return;

    // Zvuk posuđa i roštilja kad je Choda ili Muđa u kuhinji (CAM 6)
    if (ent.loc === '6') {
      ent.kitchenNoiseTimer = (ent.kitchenNoiseTimer || 0) + dt;
      if (ent.kitchenNoiseTimer > 4.2) {
        ent.kitchenNoiseTimer = 0;
        if (state.camOpen && state.currentCam === '6') {
          audio.playKitchenPots();
        } else if (Math.random() < 0.45) {
          audio.playKitchenPots();
        }
      }
    }

    // Ako stoji pred vratima ureda
    if (ent.loc === 'LEFT_DOOR' || ent.loc === 'RIGHT_DOOR') {
      ent.doorWait += dt;
      const isLeft = ent.loc === 'LEFT_DOOR';
      const doorClosed = isLeft ? state.leftDoorClosed : state.rightDoorClosed;

      if (ent.doorWait >= 4.8) {
        if (doorClosed) {
          // Vrata su zatvorena – streamer udara u roletnu i povlači se
          audio.playDoorBang();
          if (BALANCE_CONFIG.useGraphMovement && id === 'baka') {
            ent.loc = Math.random() < 0.70 ? '1B' : '2A';
          } else if (BALANCE_CONFIG.useGraphMovement && id === 'choda') {
            ent.loc = Math.random() < 0.60 ? '1B' : '4A';
          } else {
            ent.loc = '1B';
          }
          ent.doorWait = 0;
          ent.moveTimer = 0;
        } else {
          // Vrata su otvorena – napad kad igrač digne monitor ili nakon 7.5s
          if (state.camOpen || ent.doorWait >= 7.5) {
            triggerJumpscare(id, `${cfg.name.toUpperCase()} JE UŠAO KROZ ${isLeft ? 'LIJEVA' : 'DESNA'} VRATA!`);
          }
        }
      }
      return;
    }

    // Interval pokušaja pomicanja
    ent.moveTimer += dt;
    const interval = id === 'mudja' ? 5.2 : 4.4;
    if (ent.moveTimer >= interval) {
      ent.moveTimer = 0;
      // Muđa se sporije kreće ako ga gledaš na kameri
      const watchedOnCam = state.camOpen && state.currentCam === ent.loc;
      if (id === 'mudja' && watchedOnCam) return;

      const roll = Math.floor(Math.random() * 20) + 1;
      if (roll <= cfg.aiLevel) {
        if (BALANCE_CONFIG.useGraphMovement && (id === 'baka' || id === 'choda')) {
          // Nelinearni graf prijelaza (točno jedan prijelaz po intervalu!)
          const graph = id === 'baka' ? BAKA_TRANSITIONS : CHODA_TRANSITIONS;
          ent.loc = getNextGraphLocation(graph, ent.loc);
          ent.doorWait = 0;
          audio.playFootsteps(false);
        } else {
          // Postojeći linearni fallback
          const idx = cfg.path.indexOf(ent.loc);
          if (idx >= 0 && idx < cfg.path.length - 1) {
            ent.loc = cfg.path[idx + 1];
            ent.doorWait = 0;
            audio.playFootsteps(false);
          }
        }
      }
    }
  });

  // Povremena provjera plakata Zlatnog Muđe dok je igrač na CAM 2B
  if (state.camOpen && state.currentCam === '2B' && state.goldenFreddy) {
    state.goldenFreddy.checkCooldown = (state.goldenFreddy.checkCooldown || 0) + dt;
    if (state.goldenFreddy.checkCooldown >= 3.0) {
      state.goldenFreddy.checkCooldown = 0;
      checkGoldenFreddyPoster();
    }
  }

  // AI 4: GOLDEN FREDDY (Zlatni Muđa u uredu - igrač mora dići monitor unutar 2.6s)
  if (state.goldenFreddy && state.goldenFreddy.inOffice) {
    if (!state.camOpen) {
      state.goldenFreddy.timer += dt;
      state.goldenFreddy.hallucinationTimer += dt;

      // Ako igrač gleda u njega dulje od 2.6 sekundi bez dizanja monitora -> JUMPSCARE!
      if (state.goldenFreddy.timer >= 2.6) {
        triggerGoldenJumpscare();
        return;
      }
    } else {
      // Čim je monitor podignut, Zlatni Muđa nestaje!
      state.goldenFreddy.inOffice = false;
      state.goldenFreddy.timer = 0;
    }
  }

  // AI 5: BOKILE (MANGLE TIP — 4 faze ventilacije i obrana svjetiljkom)
  updateBokileVentAI(dt, false);

  updateHUD();
}

function updateBokileVentAI(dt, isDevPreview = false) {
  if (!state.entities.bokile) state.entities.bokile = createInitialBokileState();
  const b = state.entities.bokile;

  // Prati koliko dugo igrač kontinuirano drži otvorene kamere (ubrzava Bokilea od 2. noći nadalje)
  if (!isDevPreview) {
    if (state.camOpen) state.camContinuousOpenSec = (state.camContinuousOpenSec || 0) + dt;
    else state.camContinuousOpenSec = 0;
  }

  // Povremeni organski mikro-trzaj dok je Bokile na rešetki
  if (b.phase === 2 && !b.retreating) {
    if (b.twitchActive > 0) {
      b.twitchActive = Math.max(0, b.twitchActive - dt);
      if (b.twitchActive <= 0) {
        b.twitchOx = 0;
        b.twitchOy = 0;
        b.twitchRot = 0;
      }
    } else {
      b.twitchCooldown -= dt;
      if (b.twitchCooldown <= 0) {
        b.twitchCooldown = randRange(1.15, 2.65);
        b.twitchActive = randRange(0.06, 0.11);
        b.twitchOx = (Math.random() < 0.5 ? -1 : 1) * randRange(1.8, 4.2);
        b.twitchOy = (Math.random() < 0.5 ? -1 : 1) * randRange(1.0, 2.6);
        b.twitchRot = (Math.random() < 0.5 ? -1 : 1) * randRange(0.018, 0.042);
      }
    }
  } else {
    b.twitchOx = 0;
    b.twitchOy = 0;
    b.twitchRot = 0;
  }

  // Animacija povlačenja (scale & brightness -> 0) pa povratak na Fazu 0
  if (b.retreating) {
    b.retreatTimer += dt;
    if (b.retreatTimer >= BOKILE_VENT_CONFIG.retreatDuration) {
      const nCfg = getBokileNightConfig();
      b.retreating = false;
      b.retreatTimer = 0;
      b.phase = 0;
      b.phaseTimer = 0;
      b.flashHeldTime = 0;
      b.phaseDuration = randRange(nCfg.phase0[0], nCfg.phase0[1]);
      if (isDevPreview) renderDevInspectorToolbar();
    }
    return;
  }

  const flashlightActive = Boolean(state.ventFlashlightOn && !state.camOpen && !state.powerOut);

  // U Dev Inspektoru dopuštamo testiranje svjetiljke i tjeranja bez AI tajmera napada
  if (isDevPreview) {
    if (b.phase === 2) {
      if (flashlightActive) {
        b.flashHeldTime += dt;
        if (b.flashHeldTime >= BOKILE_VENT_CONFIG.flashDurationToRepel) {
          b.retreating = true;
          b.retreatTimer = 0;
          audio.playVentRetreat(true);
        }
      } else {
        b.flashHeldTime = Math.max(0, b.flashHeldTime - dt * 0.45);
      }
    }
    return;
  }

  const nightCfg = getBokileNightConfig();
  const camPenaltyMult = (nightCfg.canAttack && state.camContinuousOpenSec >= BOKILE_VENT_CONFIG.camOpenThresholdSec)
    ? BOKILE_VENT_CONFIG.camOpenSpeedMultiplier
    : 1.0;

  // FAZA 0: Idle / Ulaz u ventilaciju (poštuje maxEncounters po noći da ne bude prenaporno)
  if (b.phase === 0) {
    if (!nightCfg.active) return;
    if ((b.encountersThisNight || 0) >= nightCfg.maxEncounters) return;
    b.phaseTimer += dt * camPenaltyMult;
    if (b.phaseTimer >= b.phaseDuration) {
      b.phase = 1;
      b.phaseTimer = 0;
      b.crawlAudioTimer = 0;
      b.phaseDuration = randRange(nightCfg.phase1[0], nightCfg.phase1[1]);
      audio.playVentCrawl();
    }
    return;
  }

  // FAZA 1: Sredina cijevi (prigušeni zvuk struganja metala / puzanja)
  if (b.phase === 1) {
    b.phaseTimer += dt * camPenaltyMult;
    b.crawlAudioTimer += dt;
    if (b.crawlAudioTimer >= 4.5) {
      b.crawlAudioTimer = 0;
      audio.playVentCrawl();
    }
    if (b.phaseTimer >= b.phaseDuration) {
      b.phase = 2;
      b.encountersThisNight = (b.encountersThisNight || 0) + 1;
      b.phaseTimer = 0;
      b.flashHeldTime = 0;
      b.breathAudioTimer = 0;
      const baseWin = nightCfg.attackWindow ?? BOKILE_VENT_CONFIG.attackWindow;
      b.phaseDuration = Math.max(
        BOKILE_VENT_CONFIG.attackWindowMin,
        Math.min(BOKILE_VENT_CONFIG.attackWindowMax, baseWin + randRange(-0.25, 0.25))
      );
      audio.playVentArrive();
    }
    return;
  }

  // FAZA 2: Na rešetki u uredu (čeka 3 - 5s; svjetiljka 1.5 - 2s tjera ga natrag na Fazu 0)
  if (b.phase === 2) {
    if (flashlightActive) {
      b.flashHeldTime += dt;
      // Dok mu svijetliš u lice, značajno usporava napad da te ne ubije usred tjeranja
      b.phaseTimer += dt * 0.22;
      if (b.flashHeldTime >= BOKILE_VENT_CONFIG.flashDurationToRepel) {
        b.retreating = true;
        b.retreatTimer = 0;
        b.flashHeldTime = 0;
        audio.playVentRetreat(true);
        return;
      }
    } else {
      b.flashHeldTime = Math.max(0, b.flashHeldTime - dt * 0.45);
      // Ako igrač ignorira rešetku s otvorenim kamerama od 2. noći nadalje, prozor teče nešto brže
      const ignoreMult = (nightCfg.canAttack && state.camOpen) ? 1.18 : 1.0;
      b.phaseTimer += dt * ignoreMult;
      b.breathAudioTimer += dt;
      if (b.breathAudioTimer >= 2.2) {
        b.breathAudioTimer = 0;
        audio.playVentArrive();
      }
    }

    if (b.phaseTimer >= b.phaseDuration) {
      if (!nightCfg.canAttack) {
        // 1. noć (teaser / uvod): NIKAD ne napada — tiho sklizne natrag u mrak na Fazu 0!
        b.retreating = true;
        b.retreatTimer = 0;
        b.flashHeldTime = 0;
        audio.playVentRetreat(false);
      } else {
        // 2. noć i nadalje: FAZA 3 (Jumpscare s plavim chroma keyjem)
        b.phase = 3;
        setVentFlashlight(false);
        const bokileName = (getCharById('bokile')?.name || BOKILE_VENT_CONFIG.name).toUpperCase();
        triggerJumpscare('bokile', `NISI OSVIJETLIO VENTILACIJU NA VRIJEME (${bokileName})!`);
      }
    }
  }
}

function updateHUD() {
  const displayHour = state.currentHour === 0 ? 12 : state.currentHour;
  document.getElementById('hud-clock').textContent = `${String(displayHour).padStart(2, '0')}:00 AM`;
  const flashHudBtn = document.getElementById('btn-vent-flashlight');
  if (flashHudBtn) {
    flashHudBtn.classList.toggle('hidden', Boolean(state.camOpen || state.powerOut));
  }
  document.getElementById('hud-power').textContent = `${Math.ceil(state.power)}%`;

  const bars = document.querySelectorAll('#hud-usage-bars .u-bar');
  const colors = ['#22dd44', '#88ee22', '#ffbb00', '#ff6600', '#ff1111'];
  bars.forEach((b, idx) => {
    if (idx < state.usageLevel) {
      b.style.background = colors[idx];
      b.style.boxShadow = `0 0 6px ${colors[idx]}`;
    } else {
      b.style.background = '#1a1a1a';
      b.style.boxShadow = 'none';
    }
  });
}

