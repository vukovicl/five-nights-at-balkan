/**
 * js/01-config-audio.js — Konfiguracije (Max471, Title, Dex, Bokile), BalkanAudioEngine, kamere, likovi, Phone Guy sustav
 */
/**
 * ============================================================================
 * FIVE NIGHTS AT BALKAN: STREAMER EDITION
 * Kompletan Engine: Web Audio API Sinteza + Panorama Ured + 11 Kamera + AI
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 0. KONFIGURACIJA VIDEO JUMPSCAREA ZA MAX471 (Freddy tip — test)
// ----------------------------------------------------------------------------
const MAX471_JUMPSCARE_VIDEOS = {
  mudja: 'custom-npcs/five-nights-at-max471/videos/Max471 - Freddy tip.webm',
  baka: 'custom-npcs/five-nights-at-max471/videos/Foxara - Bonnie tip.webm',
  choda: 'custom-npcs/five-nights-at-max471/videos/Jaroslava - Chica tip.webm',
  omco: 'custom-npcs/five-nights-at-max471/videos/Dex Rock - Foxy tip.webm',
  puppet: 'custom-npcs/five-nights-at-max471/videos/Elena - Puppet tip.webm',
  bokile: 'custom-npcs/five-nights-at-max471/videos/Bokile - Mangle tip.webm',
  golden: 'custom-npcs/five-nights-at-max471/videos/Fiqo - Golden Freddy.webm'
};

const MAX471_JUMPSCARE_CONFIG = {
  videoSrc: MAX471_JUMPSCARE_VIDEOS.mudja,
  startTime: 0,         // sekunde — početak isječka
  duration: 1.35,       // sekunde — trajanje punog napada (preporuka 1.1 - 1.5s)
  preCutDuration: 0.13, // sekunde — nagli power-cut mrak + tišina prije skoka (0.10 - 0.15s)
  staticDuration: 0.8,  // sekunde — rez u TV statiku prije Game Overa (0.6 - 1.0s)
  playbackRate: 1.35,   // brzina reprodukcije videa tijekom napada
  scale: 1.08,          // osnovni zoom da sakrije rubove
  muted: false,         // false = koristi zvuk videa; true = utišaj video i pusti synth krik
  strobeStyle: 'mixed', // 'mixed' (hladno plavo-bijelo + crveni alarm) | 'cold' | 'red'
  shakeIntensity: 1.0   // intenzitet camera shakea (0.5 - 1.5)
};

// ----------------------------------------------------------------------------
// 0.B KONFIGURACIJA FNAF 1 TITLE SCREEN VIDEA (Max471 loop na glavnom izborniku)
// ----------------------------------------------------------------------------
const TITLE_VIDEO_CONFIG = {
  // Transparentni VP9 .webm (bez zelene pozadine i bez WebGL CORS problema)
  videoSrc: 'custom-npcs/five-nights-at-max471/videos/max-title-loop.webm',
  similarity: 0.16,   // prag samo ako koristiš .mp4 s WebGL chroma keyjem
  smoothness: 0.06,   // mekoća rubova oko kovrčave kose i ušiju
  spill: 0.58,        // jačina green despilla (uklanja zeleni odsjaj)
  glitchMinSec: 3.0,  // min. razmak između CRT glitch bljeskova (s)
  glitchMaxSec: 6.0,  // max. razmak između CRT glitch bljeskova (s)
  glitchMinMs: 80,    // min. trajanje glitch bljeska (ms)
  glitchMaxMs: 150    // max. trajanje glitch bljeska (ms)
};

// Pozadinska glazba za Title Screen (glavni izbornik)
const TITLE_MUSIC_CONFIG = {
  src: 'assets/music/title-music.mp3',
  volume: 0.24,       // umjerena pozadinska glasnoća za glavni izbornik (0.0 - 1.0)
  fadeInMs: 900,      // blagi fade-in (ms)
  fadeOutMs: 350      // kratki fade-out pri ulasku u noć (ms)
};

// ----------------------------------------------------------------------------
// 0.C KONFIGURACIJA DEX ROCK (FOXY) VIDEO ANIMACIJA (URED + CAM 2A)
// ----------------------------------------------------------------------------
const DEX_OFFICE_VIDEO_CONFIG = {
  videoSrc: 'custom-npcs/five-nights-at-max471/videos/Dex Rock - Foxy tip CAM URED.webm',
  similarity: 0.16,    // samo ako koristiš .mp4 (WebGL ChromaKeyVideo shader)
  smoothness: 0.06,
  spill: 0.58,
  // Fino poravnanje kontinuiranog videa (prozor -> zid -> lijeva vrata) u koordinatama ureda
  offsetX: 125,        // X lijevi rub videa (lijeva vrata 120..340, prozor 375..510)
  offsetY: 16,         // Y gornji rub videa
  scale: 0.55,         // skaliranje na 1280px bazi (0.52 * 1280 ≈ 666px visine)
  playbackRate: 1.78,  // 4.0s -> ~2.25s (usklađeno s trajanjem sprinta)
  tintAlpha: 0.22      // crveni alarm tint preko lika
};

const DEX_CAM2A_VIDEO_CONFIG = {
  videoSrc: 'custom-npcs/five-nights-at-max471/videos/Dex Rock - Foxy tip CAM2A.webm',
  keyColor: 'green',
  similarity: 0.16,
  smoothness: 0.06,
  spill: 0.58,
  playbackRate: 1.75,
  tintAlpha: 0.14
};

// ----------------------------------------------------------------------------
// 0.D KONFIGURACIJA VENTILACIJSKOG LIKA: BOKILE (MANGLE TIP) + PLAVI CHROMA KEY
// ----------------------------------------------------------------------------
const BOKILE_VENT_CONFIG = {
  id: 'bokile',
  name: 'Bokile',
  role: 'MANGLE TIP (Ventilacija)',
  cry: 'ČUJEŠ LI NEŠTO U VENTILACIJI?! BOKILE JE OVDJE!',
  imageSrc: 'custom-npcs/five-nights-at-max471/realistic-npcs/Bokile - Mangle tip.png',
  // Transparentni VP9 .webm (unaprijed izrezana plava pozadina #0000FF + despill — radi i na file:// i na webu!)
  // Ako ikad vratiš na .mp4, ChromaKeyVideo helper automatski aktivira WebGL plavi chroma key ('blue')
  videoSrc: 'custom-npcs/five-nights-at-max471/videos/Bokile - Mangle tip.webm',

  // Jumpscare video + PLAVI chroma key (#0000FF) preko ChromaKeyVideo helpera
  chromaKeyColor: 'blue',                          // OBAVEZNO 'blue' (#0000FF) jer odijelo ima limeta-zelene dijelove
  chromaKeyRgb: [0.0, 0.0, 1.0],                   // Čista plava #0000FF
  chromaKeyRgbSecondary: [17 / 255, 90 / 255, 237 / 255], // Stvarni H.264 plavi ton pozadine videa
  similarity: 0.13,                                // Prag tolerancije (štiti tirkizne dijelove ruku/nogu)
  smoothness: 0.065,                               // Mekoća rubova oko kose i prstiju
  spill: 0.65,                                     // Jačina blue despilla
  spillFloor: 0.22,                                // Prag despilla — tirkiz ostaje netaknut
  startTime: 0.22,                                 // sekunde — početak isječka napada
  endTime: 2.35,                                   // sekunde — kraj isječka napada
  playbackRate: 1.45,                              // brzina reprodukcije videa
  scale: 1.18,                                     // osnovni zoom (skriva rubove i kutove)
  preCutDuration: 0.12,                            // sekunde — kratki power-cut mrak prije skoka
  staticDuration: 0.8,                             // sekunde — TV statika prije Game Overa
  muted: false,                                    // false = koristi AAC zvuk iz videa
  strobeStyle: 'mixed',
  shakeIntensity: 1.05,

  // Obrana svjetiljkom i tajmeri faza ventilacije
  flashDurationToRepel: 1.75,                      // sekunde držanja svjetiljke (1.5 - 2.0s) za tjeranje
  attackWindow: 4.5,                               // zadani prozor čekanja na rešetki u Fazi 2 (3 - 5s)
  attackWindowMin: 3.3,                            // donja granica prozora čekanja (Faza 2)
  attackWindowMax: 5.0,                            // gornja granica prozora čekanja (Faza 2)
  retreatDuration: 0.55,                           // trajanje animacije povlačenja (scale & brightness -> 0)

  // Tempo kretanja kroz cijev (baza za realnu noć od 360s; automatski se skalira ako je 30s brzi mod!)
  phase0DurationMin: 115.0,                        // fallback min. mirovanja u Fazi 0
  phase0DurationMax: 155.0,                        // fallback max. mirovanja u Fazi 0
  phase1DurationMin: 10.0,                         // fallback min. puzanja u Fazi 1 (zvuk struganja)
  phase1DurationMax: 14.0,                         // fallback max. puzanja u Fazi 1
  camOpenThresholdSec: 5.0,                        // tek nakon 5s neprekidnih kamera blago ubrzava
  camOpenSpeedMultiplier: 1.22,                    // umjereno ubrzanje dok igrač dugo gleda kamere (2.+ noć)

  // Balans i učestalost po noćima (na 360s noći):
  // - Noć 1: uvod/teaser (1-2 puta, nikad ne napada)
  // - Noć 2: min 1 do max 2 puta spreman za napad u cijeloj noći
  // - Noć 3: 2-3 puta | Noć 4: 3-4 puta | Noć 5: 4-5 puta | Custom Night: skalirano po AI 0-20
  nightBehavior: {
    1: {
      active: true, canAttack: false, maxEncounters: 2,
      initialDelay: [100, 135], phase0: [120, 160], phase1: [12, 16], attackWindow: 5.0
    },
    2: {
      active: true, canAttack: true, maxEncounters: 2,
      initialDelay: [90, 125], phase0: [125, 165], phase1: [12, 16], attackWindow: 4.6
    },
    3: {
      active: true, canAttack: true, maxEncounters: 3,
      initialDelay: [68, 98], phase0: [88, 120], phase1: [10, 14], attackWindow: 4.3
    },
    4: {
      active: true, canAttack: true, maxEncounters: 4,
      initialDelay: [52, 78], phase0: [66, 94], phase1: [9, 12], attackWindow: 3.9
    },
    5: {
      active: true, canAttack: true, maxEncounters: 5,
      initialDelay: [40, 62], phase0: [52, 76], phase1: [8, 11], attackWindow: 3.6
    },
    6: {
      active: true, canAttack: true, maxEncounters: 7,
      initialDelay: [36, 56], phase0: [44, 68], phase1: [7, 10], attackWindow: 3.4
    }
  }
};

// ----------------------------------------------------------------------------
// 1. WEB AUDIO API SINTETIZATOR ZVUKA (Bez vanjskih datoteka)
// ----------------------------------------------------------------------------
class BalkanAudioEngine {
  constructor() {
    this.ctx = null;
    this.ambientGain = null;
    this.fanOsc = null;
    this.staticGain = null;
    this.lightHumGain = null;
    this.toreadorInterval = null;
    this.phoneBeepTimer = null;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    // Kreiraj bijeli/ružičasti šum buffer za ventilator i CCTV statiku
    const bufferSize = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 0.35;
    }

    this.setupContinuousLoops();
  }

  setupContinuousLoops() {
    if (!this.ctx) return;

    // 1. Zujanje stolnog ventilatora
    const fanSource = this.ctx.createBufferSource();
    fanSource.buffer = this.noiseBuffer;
    fanSource.loop = true;

    const fanFilter = this.ctx.createBiquadFilter();
    fanFilter.type = 'lowpass';
    fanFilter.frequency.value = 240;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.0;

    fanSource.connect(fanFilter);
    fanFilter.connect(this.ambientGain);
    this.ambientGain.connect(this.ctx.destination);
    fanSource.start();

    // 2. Šum CCTV statike
    const staticSource = this.ctx.createBufferSource();
    staticSource.buffer = this.noiseBuffer;
    staticSource.loop = true;

    const staticFilter = this.ctx.createBiquadFilter();
    staticFilter.type = 'bandpass';
    staticFilter.frequency.value = 1400;

    this.staticGain = this.ctx.createGain();
    this.staticGain.gain.value = 0.0;

    staticSource.connect(staticFilter);
    staticFilter.connect(this.staticGain);
    this.staticGain.connect(this.ctx.destination);
    staticSource.start();

    // 3. Zujanje hodničke rasvjete (60Hz + 120Hz hum)
    this.lightOsc = this.ctx.createOscillator();
    this.lightOsc.type = 'sawtooth';
    this.lightOsc.frequency.value = 100;

    const lightFilter = this.ctx.createBiquadFilter();
    lightFilter.type = 'lowpass';
    lightFilter.frequency.value = 320;

    this.lightHumGain = this.ctx.createGain();
    this.lightHumGain.gain.value = 0.0;

    this.lightOsc.connect(lightFilter);
    lightFilter.connect(this.lightHumGain);
    this.lightHumGain.connect(this.ctx.destination);
    this.lightOsc.start();
  }

  updateContinuousAudio(inGame, powerOut, camOpen, lightActive) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const fanVol = (inGame && !powerOut) ? (camOpen ? 0.08 : 0.22) : 0.0;
    const statVol = (inGame && !powerOut && camOpen) ? 0.14 : 0.0;
    const lightVol = (inGame && !powerOut && lightActive && !camOpen) ? 0.06 : 0.0;

    this.ambientGain.gain.setTargetAtTime(fanVol, now, 0.05);
    this.staticGain.gain.setTargetAtTime(statVol, now, 0.05);
    this.lightHumGain.gain.setTargetAtTime(lightVol, now, 0.04);
  }

  // Metalni udarac spuštanja/dizanja roletne
  playDoorSlam(closed) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(closed ? 140 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.28);

    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);

    // Metalni šum roletne
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const nFilter = this.ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.value = 600;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(0.3, now);
    nGain.gain.exponentialRampToValueAtTime(0.01, now + 0.22);
    nSrc.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.ctx.destination);
    nSrc.start(now);
    nSrc.stop(now + 0.23);
  }

  // Tupi udarac u zatvorenu roletnu kad streamer poljubi vrata
  playDoorBang() {
    if (!this.ctx) return;
    for (let i = 0; i < 2; i++) {
      const t = this.ctx.currentTime + i * 0.22;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, t);
      osc.frequency.exponentialRampToValueAtTime(22, t + 0.18);
      gain.gain.setValueAtTime(0.8, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.21);
    }
  }

  // Klik kamere / monitora
  playCamBlip() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.setValueAtTime(1320, now + 0.03);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // Smiješni HONK zvuk na klik nosa na posteru
  playHonk() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(340, now);
    osc1.frequency.linearRampToValueAtTime(430, now + 0.09);
    osc1.frequency.linearRampToValueAtTime(310, now + 0.24);

    osc2.frequency.setValueAtTime(685, now);
    osc2.frequency.linearRampToValueAtTime(860, now + 0.09);
    osc2.frequency.linearRampToValueAtTime(620, now + 0.24);

    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.ctx.destination);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.27);
    osc2.stop(now + 0.27);
  }

  // Premotavanje kazetofona / donacijske trake
  playTapeWind() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(780, now + 0.06);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // Koraci i sprint Omče kroz lijevi hodnik
  playFootsteps(isSprint = false) {
    if (!this.ctx) return;
    const count = isSprint ? 8 : 2;
    const stepGap = isSprint ? 0.09 : 0.32;
    for (let i = 0; i < count; i++) {
      const t = this.ctx.currentTime + i * stepGap;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isSprint ? 95 : 68, t);
      osc.frequency.exponentialRampToValueAtTime(24, t + 0.08);
      gain.gain.setValueAtTime(isSprint ? 0.42 : 0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  // Foxy sprint krik pri kretanju u trk
  playFoxySprintCry() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.16);
    osc.frequency.linearRampToValueAtTime(170, now + 0.52);

    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc.connect(gain);
    if (panner) {
      panner.pan.setValueAtTime(-0.85, now);
      gain.connect(panner);
      panner.connect(this.ctx.destination);
    } else {
      gain.connect(this.ctx.destination);
    }
    osc.start(now);
    osc.stop(now + 0.62);
  }

  // Pojedinacni ritmicki teški korak sprinta kroz hodnik s lijevom stereo panoramom
  playSprintStep(progress = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95 + progress * 55, now);
    osc.frequency.exponentialRampToValueAtTime(26, now + 0.08);

    const vol = 0.28 + progress * 0.45;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    if (panner) {
      panner.pan.setValueAtTime(-0.85 + progress * 0.4, now);
      gain.connect(panner);
      panner.connect(this.ctx.destination);
    } else {
      gain.connect(this.ctx.destination);
    }
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // Zveckanje lonaca i tava u Kuhinji (CAM 6)
  playKitchenPots() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = [820, 1290, 1640, 2120];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f + Math.random() * 150, now + idx * 0.04);
      gain.gain.setValueAtTime(0.08, now + idx * 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.04 + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now + idx * 0.04);
      osc.stop(now + idx * 0.04 + 0.17);
    });
  }

  // Zvuk upozorenja kad netko stoji pred vratima i upališ svjetlo
  playWindowStinger() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.45);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.5);
  }

  // Nestanak struje + "Balkanski Toreador / Kolo" 8-bit glazbena kutija
  playPowerDownAndToreador() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 1.4);
    gain.gain.setValueAtTime(0.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.45);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 1.5);

    // Melodija: Balkanski Toreador u 8-bit harmonika/music-box stilu
    const notes = [
      { f: 523.25, d: 0.35 }, { f: 587.33, d: 0.35 }, { f: 523.25, d: 0.35 },
      { f: 440.00, d: 0.35 }, { f: 440.00, d: 0.35 }, { f: 415.30, d: 0.25 },
      { f: 440.00, d: 0.25 }, { f: 493.88, d: 0.35 }, { f: 440.00, d: 0.45 },
      { f: 349.23, d: 0.45 }, { f: 392.00, d: 0.45 }, { f: 329.63, d: 0.65 }
    ];
    let step = 0;
    clearInterval(this.toreadorInterval);
    this.toreadorInterval = setInterval(() => {
      if (!this.ctx) return;
      const n = notes[step % notes.length];
      const t = this.ctx.currentTime;
      const boxOsc = this.ctx.createOscillator();
      const boxGain = this.ctx.createGain();
      boxOsc.type = 'square';
      boxOsc.frequency.setValueAtTime(n.f, t);
      boxGain.gain.setValueAtTime(0.16, t);
      boxGain.gain.exponentialRampToValueAtTime(0.001, t + n.d);
      boxOsc.connect(boxGain);
      boxGain.connect(this.ctx.destination);
      boxOsc.start(t);
      boxOsc.stop(t + n.d + 0.02);
      step++;
    }, 390);
  }

  stopToreador() {
    clearInterval(this.toreadorInterval);
    this.toreadorInterval = null;
  }

  // Retro govor Gazde preko telefona
  startPhoneSpeech() {
    this.stopPhoneSpeech();
    if (!this.ctx) return;
    // Prvo 2 kratka zvona telefona
    for (let r = 0; r < 2; r++) {
      const t = this.ctx.currentTime + r * 0.45;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.setValueAtTime(1120, t + 0.08);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    }

    this.phoneBeepTimer = setInterval(() => {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190 + Math.random() * 140, t);
      g.gain.setValueAtTime(0.07, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    }, 110);
  }

  stopPhoneSpeech() {
    if (this.phoneBeepTimer) {
      clearInterval(this.phoneBeepTimer);
      this.phoneBeepTimer = null;
    }
    // Zaustavi i eventualni Max471 MP3 glas (ako svira)
    if (typeof stopMax471Voice === 'function') stopMax471Voice();
  }

  // Zastrašujući višeslojni JUMPSCARE krik (Sub-bass udarac + FNaF 1 FM shriek + crunch)
  playJumpscareScream(basePitch = 420) {
    this.stopToreador();
    this.stopPhoneSpeech();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Visceralni Sub-Bass udarac (65 Hz -> 22 Hz drop) koji trese zvučnike
    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(65, now);
    subOsc.frequency.exponentialRampToValueAtTime(22, now + 0.85);
    subGain.gain.setValueAtTime(0.85, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    subOsc.connect(subGain);
    subGain.connect(this.ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 0.9);

    // 2. Piercing visoki metalni vrisak (FNaF 1 screech: 2100Hz & 2550Hz sa 72Hz FM modulacijom)
    [2100, 2550].forEach(f => {
      const osc = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const master = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.68, now + 1.4);

      mod.type = 'square';
      mod.frequency.value = 72; // brza frekvencijska modulacija za agresivno deranje
      modGain.gain.value = 450;

      master.gain.setValueAtTime(0.42, now);
      master.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

      mod.connect(modGain);
      modGain.connect(osc.frequency);
      osc.connect(master);
      master.connect(this.ctx.destination);

      mod.start(now);
      osc.start(now);
      mod.stop(now + 1.45);
      osc.stop(now + 1.45);
    });

    // 3. Kaotično grleno režanje (srednji sloj glasa)
    const midOsc = this.ctx.createOscillator();
    const midMod = this.ctx.createOscillator();
    const midModGain = this.ctx.createGain();
    const midMaster = this.ctx.createGain();
    midOsc.type = 'sawtooth';
    midOsc.frequency.setValueAtTime(basePitch, now);
    midOsc.frequency.linearRampToValueAtTime(basePitch * 0.6, now + 1.5);
    midMod.type = 'sawtooth';
    midMod.frequency.value = 38;
    midModGain.gain.value = 220;
    midMaster.gain.setValueAtTime(0.55, now);
    midMaster.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    midMod.connect(midModGain);
    midModGain.connect(midOsc.frequency);
    midOsc.connect(midMaster);
    midMaster.connect(this.ctx.destination);
    midMod.start(now);
    midOsc.start(now);
    midMod.stop(now + 1.5);
    midOsc.stop(now + 1.5);

    // 4. Eksplozija drobljenja i bijelog šuma (crunch filter)
    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const nFilter = this.ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.setValueAtTime(1200, now);
      nFilter.Q.value = 1.8;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.85, now);
      nGain.gain.exponentialRampToValueAtTime(0.01, now + 1.4);
      nSrc.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(this.ctx.destination);
      nSrc.start(now);
      nSrc.stop(now + 1.45);
    }
  }

  // Uvodni elektronski digitalni sat i gong (12:00 AM - FNaF Night Intro)
  playNightIntroChime() {
    this.stopToreador();
    this.stopPhoneSpeech();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const beeps = [880, 1174, 1318];
    beeps.forEach((freq, idx) => {
      const t = now + idx * 0.32;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });

    const subOsc = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    subOsc.type = 'triangle';
    subOsc.frequency.setValueAtTime(110, now);
    subOsc.frequency.linearRampToValueAtTime(55, now + 2.2);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);
    subOsc.connect(subGain);
    subGain.connect(this.ctx.destination);
    subOsc.start(now);
    subOsc.stop(now + 2.2);
  }

  // Mehanički zvuk podizanja i spuštanja CCTV monitora
  playMonitorSwoosh(isOpen) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    if (isOpen) {
      osc.frequency.setValueAtTime(80, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.18);
    } else {
      osc.frequency.setValueAtTime(280, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.18);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.19);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.20);
  }

  // Kratki CRT glitch/static burst kad se promijeni kamera
  playCamStaticBurst() {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.15);
  }

  // Oštar mehanički klik / power-cut pad struje neposredno prije jumpscarea
  playPowerCutClick() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // 1. Sklopka / breaker clunk
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.085);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.10);

    // 2. Kratki električni zupčanik / relay snap
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1200, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.18, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
      src.connect(hp);
      hp.connect(ng);
      ng.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.04);
    }
  }

  // Glasni TV static / bijeli šum za oštar rez nakon jumpscarea
  playStaticCutSound(durationSec = 0.8) {
    this.stopStaticCutSound();
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const dur = Math.max(0.15, durationSec);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(300, now);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1800, now);
    bp.Q.setValueAtTime(0.7, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.34, now);
    gain.gain.setValueAtTime(0.34, now + Math.max(0.05, dur - 0.02));
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(hp);
    hp.connect(bp);
    bp.connect(gain);
    gain.connect(this.ctx.destination);

    src.start(now);
    src.stop(now + dur + 0.02);
    this.staticCutSrc = src;
    this.staticCutGain = gain;
  }

  stopStaticCutSound() {
    if (this.staticCutSrc) {
      try { this.staticCutSrc.stop(); } catch (_) { }
      try { this.staticCutSrc.disconnect(); } catch (_) { }
      this.staticCutSrc = null;
    }
    if (this.staticCutGain) {
      try { this.staticCutGain.disconnect(); } catch (_) { }
      this.staticCutGain = null;
    }
  }

  // Veseli jingle za pobjedu u 06:00 AM
  playSixAmChime() {
    this.stopToreador();
    this.stopPhoneSpeech();
    if (!this.ctx) return;
    const notes = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50];
    notes.forEach((f, idx) => {
      const t = this.ctx.currentTime + idx * 0.28;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.28, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  // Zastrašujući sablasni smijeh kada se Zlatni Muđa pojavi u uredu
  playGoldenLaugh() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 1.8);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 2.0);
  }

  // Zloglasni usporeni demonski jumpscare urlik Golden Freddyja
  playGoldenJumpscareScream() {
    this.stopToreador();
    this.stopPhoneSpeech();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const freqs = [82, 110, 148, 58];
    freqs.forEach((f) => {
      const osc = this.ctx.createOscillator();
      const mod = this.ctx.createOscillator();
      const modGain = this.ctx.createGain();
      const master = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.65, now + 2.2);

      mod.type = 'square';
      mod.frequency.value = 22;
      modGain.gain.value = 140;

      master.gain.setValueAtTime(0.52, now);
      master.gain.exponentialRampToValueAtTime(0.001, now + 2.3);

      mod.connect(modGain);
      modGain.connect(osc.frequency);
      osc.connect(master);
      master.connect(this.ctx.destination);

      mod.start(now);
      osc.start(now);
      mod.stop(now + 2.3);
      osc.stop(now + 2.3);
    });
  }

  // Klik prekidača ventilacijske svjetiljke
  playFlashlightClick(isOn) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(isOn ? 1180 : 760, now);
    osc.frequency.exponentialRampToValueAtTime(isOn ? 420 : 280, now + 0.032);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  // Faza 1 (Sredina ventilacijske cijevi): prigušeno metalno struganje / puzanje
  playVentCrawl() {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.24 + Math.random() * 0.05;
      // Prigušeno struganje metala
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520 + i * 110 + Math.random() * 90, t);
      bp.Q.setValueAtTime(5.2, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
      src.stop(t + 0.24);

      // Šuplji metalni odjek cijevi
      const clang = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      clang.type = 'triangle';
      clang.frequency.setValueAtTime(165 + i * 24, t);
      clang.frequency.exponentialRampToValueAtTime(92, t + 0.14);
      cg.gain.setValueAtTime(0.11, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      clang.connect(cg);
      cg.connect(this.ctx.destination);
      clang.start(t);
      clang.stop(t + 0.16);
    }
  }

  // Faza 2 (Dolazak na rešetku): škripa rešetke + tiho hrapavo disanje u mraku
  playVentArrive() {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    // Metalni udarac / zveckanje rešetke
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(112, now + 0.16);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(640, now);
    og.gain.setValueAtTime(0.15, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(lp);
    lp.connect(og);
    og.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);

    // Prigušeno jezivo disanje iza rešetke
    const breath = this.ctx.createBufferSource();
    breath.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(780, now + 0.12);
    bp.frequency.linearRampToValueAtTime(480, now + 0.72);
    bp.Q.setValueAtTime(3.2, now + 0.12);
    const bg = this.ctx.createGain();
    bg.gain.setValueAtTime(0.001, now + 0.1);
    bg.gain.linearRampToValueAtTime(0.13, now + 0.28);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
    breath.connect(bp);
    bp.connect(bg);
    bg.connect(this.ctx.destination);
    breath.start(now + 0.1);
    breath.stop(now + 0.8);
  }

  // Povlačenje u mrak ventilacije (fast = otjeran svjetiljkom, false = tiho skliznuo na 1. noći)
  playVentRetreat(fast = true) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const steps = fast ? 5 : 2;
    const stepGap = fast ? 0.085 : 0.18;

    for (let i = 0; i < steps; i++) {
      const t = now + i * stepGap;
      const decay = Math.max(0.22, 1 - i / (steps + 0.8));

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((fast ? 950 : 540) - i * 95, t);
      bp.Q.setValueAtTime(4.0, t);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime((fast ? 0.22 : 0.11) * decay, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (fast ? 0.09 : 0.17));

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(t);
      src.stop(t + (fast ? 0.1 : 0.19));

      if (fast) {
        const thud = this.ctx.createOscillator();
        const tg = this.ctx.createGain();
        thud.type = 'triangle';
        thud.frequency.setValueAtTime(220 - i * 26, t);
        thud.frequency.exponentialRampToValueAtTime(75, t + 0.075);
        tg.gain.setValueAtTime(0.14 * decay, t);
        tg.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
        thud.connect(tg);
        tg.connect(this.ctx.destination);
        thud.start(t);
        thud.stop(t + 0.085);
      }
    }
  }
}

const audio = new BalkanAudioEngine();

// ----------------------------------------------------------------------------
// 2. DEFINICIJA SVIH 11 ORIGINALNIH KAMERA I LIKOVA
// ----------------------------------------------------------------------------
const CAMERAS = {
  '1A': { id: '1A', name: 'CAM 1A - Glavni Studio / Bina', x: 1065, y: 374, key: '1' },
  '1B': { id: '1B', name: 'CAM 1B - Sala Kafane sa Stolovima', x: 1065, y: 445, key: null },
  '1C': { id: '1C', name: 'CAM 1C - Green Screen Kutak', x: 942, y: 493, key: '2' },
  '2A': { id: '2A', name: 'CAM 2A - Lijevi Hodnik', x: 1007, y: 512, key: '3' },
  '2B': { id: '2B', name: 'CAM 2B - Lijevi Kut pred Uredom', x: 1007, y: 570, key: null },
  '3': { id: '3', name: 'CAM 3 - Špajza s Gajbama Piva', x: 942, y: 560, key: null },
  '4A': { id: '4A', name: 'CAM 4A - Desni Hodnik', x: 1122, y: 512, key: '4' },
  '4B': { id: '4B', name: 'CAM 4B - Desni Kut pred Uredom', x: 1122, y: 570, key: null },
  '5': { id: '5', name: 'CAM 5 - Backstage & Kazetofon', x: 942, y: 430, key: '6' },
  '6': { id: '6', name: 'CAM 6 - Kuhinja & Roštilj [AUDIO]', x: 1187, y: 493, key: '5' },
  '7': { id: '7', name: 'CAM 7 - Toaleti Kafane', x: 1187, y: 430, key: null }
};

const DEFAULT_CHARACTERS = [
  {
    id: 'mudja',
    role: 'FREDDY TIP (Glavni Šef)',
    defaultName: 'Šef Muđa',
    defaultCry: 'ĐESTE LJUDI, GASIMO STRUJU!',
    color: '#c87d32',
    hatColor: '#222222',
    pitch: 280,
    path: ['1A', '1B', '7', '6', '4A', '4B', 'RIGHT_DOOR']
  },
  {
    id: 'baka',
    role: 'BONNIE TIP (Lijevi Agresivac)',
    defaultName: 'Baka Svinja',
    defaultCry: 'REŠI MODERATORA! IDE GAS!',
    color: '#8844cc',
    hatColor: '#ffaa00',
    pitch: 440,
    path: ['1A', '5', '1B', '3', '2A', '2B', 'LEFT_DOOR']
  },
  {
    id: 'choda',
    role: 'CHICA TIP (Gastro & Roštilj)',
    defaultName: 'Gastro Choda',
    defaultCry: 'GDJE SU MOJI ĆEVAPI?!',
    color: '#e6b800',
    hatColor: '#ffffff',
    pitch: 520,
    path: ['1A', '1B', '7', '6', '4A', '4B', 'RIGHT_DOOR']
  },
  {
    id: 'omco',
    role: 'FOXY TIP (Green Screen Sprinter)',
    defaultName: 'Ludi Omčo',
    defaultCry: 'KUKU MENI, OTVARAJ VRATA!',
    color: '#cc3333',
    hatColor: '#3366cc',
    pitch: 610,
    path: ['1C', '2A', 'LEFT_DOOR']
  },
  {
    id: 'puppet',
    role: 'PUPPET TIP (Kazetofon / Donacije)',
    defaultName: 'Tajni Donator',
    defaultCry: 'NISI PREMOTAO TRAKU, NEMA PLAĆE!',
    color: '#eeeeee',
    hatColor: '#aa0000',
    pitch: 740,
    path: ['5']
  },
  {
    id: 'bokile',
    role: BOKILE_VENT_CONFIG.role,
    defaultName: BOKILE_VENT_CONFIG.name,
    defaultCry: BOKILE_VENT_CONFIG.cry,
    color: '#5ec93b',
    hatColor: '#2aa4c8',
    pitch: 660,
    path: ['VENT_0', 'VENT_1', 'VENT_2']
  },
  {
    id: 'golden',
    role: 'GOLDEN FREDDY (Zlatni Misterij)',
    defaultName: 'Zlatni Muđa',
    defaultCry: 'TO SAM JA! (IT\'S ME)',
    color: '#d4af37',
    hatColor: '#0a0b12',
    pitch: 110,
    path: []
  }
];

// Poruke Gazde Wuksa ("Balkanski Phone Guy") za svih 5 noći — KLASIČNA VERZIJA
const PHONE_MESSAGES = {
  1: 'Alo majstore, gazda Wuks ovdje! Dobrodošao u noćnu smjenu. Pazi mi na kilovate, agregat nam je star, popravljao ga je kum prošlog utorka. Ovi naši streameri vole hodati noću kad pukne internet... Ako čuješ da netko trči kroz lijevi hodnik, spuštaj roletnu odmah!',
  2: 'Alo legendo, preživio si prvu noć! Nego, pazi sad na dvije stvari: u Backstageu (CAM 5) imamo stari kazetofon s donacijama. Moraš redovito držati gumb PREMATAJ TRAKU inače izlazi Tajni Donator kojem ni čelična roletna ništa ne može! I provjeravaj Omču iza zavjese na CAM 1C!',
  3: 'E majstore, večeras su popili po tri turske kave i gajbu piva iz špajze. Choda stalno lupa tavama u kuhinji na CAM 6 – kamera tamo ne radi, ali čut ćeš roštilj kad je blizu desnog hodnika. Štedi struju!',
  4: 'Alo! Samo kratko, agregat nam troši ko Golf dvojka uzbrdo! Šef Muđa se večeras aktivno šulja kroz mrak. Ako ga vidiš na CAM 4B pred desnim vratima, spusti desnu roletnu prije nego što otvorim monitor!',
  5: 'Majstore... zadnja noć prije isplate! Svi su u punom gasu. Drži jedno oko na kazetofonu (CAM 5), drugo na zavjesi (CAM 1C) i slušaj korake. Ako preživiš do 06:00 ujutro, ide plaća i topli ćevapi u somunu!'
};

// Poruke Gazde Wuksa usklađene s imenima likova i mehanikama za "Five Nights At Max471" preset
const MAX471_PHONE_MESSAGES = {
  1: 'Alo majstore, gazda Wuks ovdje! Dobrodošao u noćnu smjenu u Max471 studiju. Pazi mi na struju, agregat jedva drži. Foxara i ekipa vole šetati kad padne mrak, a ako čuješ da Dex Rock trči kroz lijevi hodnik — spuštaj lijevu roletnu odmah! I da, ako čuješ struganje u ventilaciji desno iznad stola, to je Bokile. Večeras samo proviruje, ali drži svjetiljku na F ili klikni na rešetku da ga otjeraš.',
  2: 'Alo legendo, preživio si prvu noć! Večeras pazi na tri stvari: u Backstageu na CAM 5 drži premotavanje trake da ne izađe Elena, jer nju roletne ne zaustavljaju! Provjeravaj Dex Rocka iza zavjese na CAM 1C... i pazi na ventilaciju! Bokile večeras više ne prašta — kad čuješ struganje i disanje na rešetki, drži svjetiljku oko dvije sekunde dok ne pobjegne nazad u mrak!',
  3: 'E majstore, večeras je ekipa skroz poludjela. Jaroslava stalno lupa po kuhinji na CAM 6 i traži svoj Lipton — kamera tamo ne radi, ali čut ćeš zvuk kad prilazi desnom hodniku. Foxara i Bokile su sve brži, pa slušaj i vrata i ventilaciju, i štedi struju!',
  4: 'Alo! Samo kratko, agregat nam troši ko Golf dvojka uzbrdo! Max471 se večeras aktivno šulja kroz mrak. Ako ga vidiš na CAM 4B pred desnim vratima, spusti desnu roletnu prije nego što digneš monitor! I nemoj predugo buljiti u kamere, jer Bokile tada još brže puzi kroz ventilaciju!',
  5: 'Majstore... zadnja noć prije isplate! Svi su u punom gasu — Max471, Foxara, Jaroslava, Dex Rock, Elena i Bokile u ventilaciji. Drži jedno oko na kazetofonu na CAM 5, drugo na zavjesi na CAM 1C i prst spreman na svjetiljci za ventilaciju. Ako preživiš do šest ujutro, ide plaća i topli ćevapi u somunu!',
  custom: 'Alo majstore! Custom Night u Max471 studiju je u tijeku — sam si namjestio težinu ekipe. Pazi na vrata, kamere, kazetofon i Bokilea u ventilaciji... nek ti je sa srećom!'
};

function getPhoneMessageForNight(nightNum) {
  if (state.activePreset === 'max471') {
    return MAX471_PHONE_MESSAGES[nightNum] || MAX471_PHONE_MESSAGES.custom;
  }
  return PHONE_MESSAGES[nightNum] || 'Alo majstore! Custom Night je u tijeku – svi streameri su na maksimumu, nek ti je sa srećom!';
}

// ----------------------------------------------------------------------------
// MAX471 PHONE GUY SUSTAV (RINGTONE + VOICELINE MP3 + SINKRONIZIRANI TITLOVI)
// ----------------------------------------------------------------------------
// Aktivira se ISKLJUČIVO za "Five Nights At Max471" preset (state.activePreset === 'max471').
// Na ostalim presetima ne mijenja postojeće ponašanje.
const FNAB_SETTINGS_KEY = 'fnab_user_settings_v1';

const MAX471_CALL_CONFIG = {
  ringtoneSrc: 'assets/sfx/telephone-ringtone.mp3',
  voiceFolder: 'custom-npcs/five-nights-at-max471/audio',
  nightStartDelayMs: 1700,     // 1.5 - 2.0s nakon ulaska u ured
  ringtoneDurationMs: 3800,    // 3.5 - 4.0s (~2 puna zvona), pa se automatski javlja
  ringtoneVolume: 0.45,
  voiceVolume: 0.95,
  subtitleFadeOutMs: 800,      // 0.8s glatki fade-out titlova nakon kraja audio datoteke
  silentCharsPerSec: 14,       // kad je zvuk poziva isključen: ~14 znakova/sekundi
  silentMinDurationMs: 5000    // minimalno 5 sekundi kad je zvuk poziva isključen
};

const MAX471_VOICE_FOLDER = MAX471_CALL_CONFIG.voiceFolder;
const MAX471_VOICE_FILES = {
  night1: 'wuks-noc-1.mp3',
  night2: 'wuks-noc-2.mp3',
  night3: 'wuks-noc-3.mp3',
  night4: 'wuks-noc-4.mp3',
  night5: 'wuks-noc-5.mp3',
  custom: 'wuks-custom-night.mp3',
  jaroslava_call: 'wuks-jaroslava-trudna.mp3',
  admin_call: 'wuks-admin-poziv.mp3'
};

function readUserSettings() {
  let parsed = {};
  try {
    const raw = localStorage.getItem(FNAB_SETTINGS_KEY);
    if (raw) parsed = JSON.parse(raw) || {};
  } catch (_) {
    parsed = {};
  }
  // Backward compatibility: stari korisnici bez ovog polja automatski dobivaju true (uključeno)
  let sessionFlag;
  try {
    if (typeof readAuthSession === 'function') {
      const s = readAuthSession();
      if (s && s.callAudioEnabled !== undefined) sessionFlag = s.callAudioEnabled;
    }
  } catch (_) { }
  const rawFlag = parsed.callAudioEnabled !== undefined ? parsed.callAudioEnabled : sessionFlag;
  return {
    ...parsed,
    callAudioEnabled: rawFlag !== false
  };
}

function saveUserSettings(patch = {}) {
  const cur = readUserSettings();
  const nextFlag = (patch.callAudioEnabled !== undefined ? patch.callAudioEnabled : cur.callAudioEnabled) !== false;
  const next = {
    ...cur,
    ...patch,
    callAudioEnabled: nextFlag
  };
  try {
    localStorage.setItem(FNAB_SETTINGS_KEY, JSON.stringify(next));
  } catch (_) { }
  if (typeof state !== 'undefined' && state) {
    state.callAudioEnabled = next.callAudioEnabled;
  }
  return next;
}

function isMax471CallAudioEnabled() {
  if (typeof state !== 'undefined' && state && state.callAudioEnabled !== undefined) {
    return state.callAudioEnabled !== false;
  }
  return readUserSettings().callAudioEnabled !== false;
}

function getEffectiveCallVolume(baseVol) {
  if (typeof window !== 'undefined' && window.FNAB_GLOBAL_MUTE) return 0;
  if (typeof state !== 'undefined' && state) {
    if (state.muted || state.globalMute) return 0;
    const master = typeof state.masterVolume === 'number' ? Math.max(0, Math.min(1, state.masterVolume)) : 1.0;
    return Math.max(0, Math.min(1, baseVol * master));
  }
  return Math.max(0, Math.min(1, baseVol));
}

function splitSubtitleSegments(fullText) {
  const cleaned = String(fullText || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  // Podijeli na prirodne rečenice / klauze čuvajući interpunkciju
  const rawParts = cleaned.match(/[^.!?]+(?:[.!?]+|$)/g) || [cleaned];
  const segments = [];
  for (const part of rawParts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    // Ako je rečenica preduga (> 115 znakova), podijeli je po crti ili zarezu na sredini
    if (trimmed.length > 115) {
      const mid = Math.floor(trimmed.length / 2);
      const splitCandidates = [];
      for (let i = 0; i < trimmed.length; i++) {
        if ((trimmed[i] === '—' || trimmed[i] === ',' || trimmed[i] === ';') && i > 25 && i < trimmed.length - 25) {
          splitCandidates.push(i);
        }
      }
      if (splitCandidates.length > 0) {
        splitCandidates.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
        const cut = splitCandidates[0] + 1;
        segments.push(trimmed.slice(0, cut).trim(), trimmed.slice(cut).trim());
        continue;
      }
    }
    if (segments.length > 0 && trimmed.length < 22) {
      segments[segments.length - 1] = `${segments[segments.length - 1]} ${trimmed}`;
    } else {
      segments.push(trimmed);
    }
  }
  return segments.length ? segments : [cleaned];
}

const max471CallState = {
  sessionId: 0,
  active: false,
  phase: 'IDLE', // 'IDLE' | 'DELAY' | 'RINGING' | 'SPEAKING' | 'SILENT_SUBS' | 'FADING'
  ringEl: null,
  voiceEl: null,
  missing: new Set(),
  startDelayTimer: null,
  ringtoneTimer: null,
  fadeTimer: null,
  subtitleInterval: null,
  subtitleTimers: [],
  isModalCall: false
};

function _clearMax471CallTimers() {
  if (max471CallState.startDelayTimer) {
    clearTimeout(max471CallState.startDelayTimer);
    max471CallState.startDelayTimer = null;
  }
  if (max471CallState.ringtoneTimer) {
    clearTimeout(max471CallState.ringtoneTimer);
    max471CallState.ringtoneTimer = null;
  }
  if (max471CallState.fadeTimer) {
    clearTimeout(max471CallState.fadeTimer);
    max471CallState.fadeTimer = null;
  }
  if (max471CallState.subtitleInterval) {
    clearInterval(max471CallState.subtitleInterval);
    max471CallState.subtitleInterval = null;
  }
  while (max471CallState.subtitleTimers.length > 0) {
    clearTimeout(max471CallState.subtitleTimers.pop());
  }
}

function _stopAndResetAudioEl(el) {
  if (!el) return;
  try { el.onended = null; } catch (_) { }
  try { el.onerror = null; } catch (_) { }
  try { el.ontimeupdate = null; } catch (_) { }
  try { el.onloadedmetadata = null; } catch (_) { }
  try { el.pause(); } catch (_) { }
  try { el.currentTime = 0; } catch (_) { }
}

function stopMax471PhoneCall(hidePhoneBox = true) {
  max471CallState.sessionId++;
  max471CallState.active = false;
  max471CallState.phase = 'IDLE';
  _clearMax471CallTimers();

  _stopAndResetAudioEl(max471CallState.ringEl);
  _stopAndResetAudioEl(max471CallState.voiceEl);
  max471CallState.ringEl = null;
  max471CallState.voiceEl = null;

  const modalMuteBtn = document.getElementById('btn-wuks-call-mute');
  if (modalMuteBtn) modalMuteBtn.classList.add('hidden');

  if (hidePhoneBox) {
    const phoneBox = document.getElementById('phone-box');
    if (phoneBox) {
      phoneBox.classList.add('hidden');
      phoneBox.classList.remove('is-fading-out', 'is-ringing');
    }
    const textEl = document.getElementById('phone-text');
    if (textEl) textEl.textContent = '';
  }
  max471CallState.isModalCall = false;
}

function stopMax471Voice() {
  stopMax471PhoneCall(false);
}

function _finishMax471SubtitlesWithFade(sid) {
  if (sid !== max471CallState.sessionId) return;
  max471CallState.phase = 'FADING';
  const phoneBox = document.getElementById('phone-box');
  const modalMuteBtn = document.getElementById('btn-wuks-call-mute');
  if (modalMuteBtn) modalMuteBtn.classList.add('hidden');

  if (max471CallState.isModalCall || !phoneBox || phoneBox.classList.contains('hidden')) {
    stopMax471PhoneCall(false);
    return;
  }

  phoneBox.classList.remove('is-ringing');
  phoneBox.classList.add('is-fading-out');
  max471CallState.fadeTimer = setTimeout(() => {
    if (sid !== max471CallState.sessionId) return;
    stopMax471PhoneCall(true);
  }, MAX471_CALL_CONFIG.subtitleFadeOutMs);
}

function _runMax471SilentSubtitles(sid, subtitleText, callerTitle) {
  if (sid !== max471CallState.sessionId) return;
  max471CallState.phase = 'SILENT_SUBS';

  if (max471CallState.isModalCall) {
    // Modal poziv (npr. Jaroslava DA/NE) već prikazuje tekst u modalu
    max471CallState.active = false;
    return;
  }

  const phoneBox = document.getElementById('phone-box');
  const callerEl = document.getElementById('phone-caller-title');
  const textEl = document.getElementById('phone-text');
  if (!phoneBox || !textEl) return;

  const segments = splitSubtitleSegments(subtitleText);
  if (!segments.length) {
    stopMax471PhoneCall(true);
    return;
  }

  const totalChars = Math.max(1, segments.reduce((sum, s) => sum + s.length, 0));
  const totalMs = Math.max(
    MAX471_CALL_CONFIG.silentMinDurationMs,
    Math.round((totalChars / Math.max(1, MAX471_CALL_CONFIG.silentCharsPerSec)) * 1000)
  );

  phoneBox.classList.remove('hidden', 'is-fading-out', 'is-ringing');
  if (callerEl) callerEl.textContent = callerTitle || '☎️ POZIV: GAZDA WUKS (TITLOVI)';

  let elapsedMs = 0;
  segments.forEach((seg, idx) => {
    const segMs = Math.max(1200, Math.round((seg.length / totalChars) * totalMs));
    const tId = setTimeout(() => {
      if (sid !== max471CallState.sessionId) return;
      textEl.textContent = seg;
    }, elapsedMs);
    max471CallState.subtitleTimers.push(tId);
    elapsedMs += segMs;
    if (idx === segments.length - 1) {
      const endId = setTimeout(() => {
        _finishMax471SubtitlesWithFade(sid);
      }, elapsedMs);
      max471CallState.subtitleTimers.push(endId);
    }
  });
}

function _beginMax471Voiceline(sid, voiceKey, subtitleText, callerTitle) {
  if (sid !== max471CallState.sessionId) return;
  max471CallState.phase = 'SPEAKING';

  const file = voiceKey ? MAX471_VOICE_FILES[voiceKey] : null;
  const phoneBox = document.getElementById('phone-box');
  const callerEl = document.getElementById('phone-caller-title');
  const textEl = document.getElementById('phone-text');
  const modalMuteBtn = document.getElementById('btn-wuks-call-mute');

  const segments = splitSubtitleSegments(subtitleText);
  const totalChars = Math.max(1, segments.reduce((sum, s) => sum + s.length, 0));
  const segBounds = [];
  let accChars = 0;
  segments.forEach((seg) => {
    const startFrac = accChars / totalChars;
    accChars += seg.length;
    const endFrac = accChars / totalChars;
    segBounds.push({ text: seg, startFrac, endFrac });
  });

  if (!max471CallState.isModalCall && phoneBox && textEl) {
    phoneBox.classList.remove('hidden', 'is-fading-out', 'is-ringing');
    if (callerEl) callerEl.textContent = callerTitle || '☎️ DOLAZNI POZIV: GAZDA WUKS';
    if (segBounds.length > 0) textEl.textContent = segBounds[0].text;
  } else if (max471CallState.isModalCall && modalMuteBtn) {
    modalMuteBtn.classList.remove('hidden');
  }

  // Ako MP3 datoteka ne postoji ili je prethodno javila grešku -> fallback na tihe titlove
  if (!file || max471CallState.missing.has(file)) {
    _runMax471SilentSubtitles(sid, subtitleText, callerTitle);
    return;
  }

  const voiceEl = new Audio(`${MAX471_VOICE_FOLDER}/${encodeURIComponent(file)}`);
  voiceEl.preload = 'auto';
  voiceEl.volume = getEffectiveCallVolume(MAX471_CALL_CONFIG.voiceVolume);
  max471CallState.voiceEl = voiceEl;

  let lastShownIdx = 0;
  const fallbackDurSec = Math.max(
    MAX471_CALL_CONFIG.silentMinDurationMs / 1000,
    totalChars / Math.max(1, MAX471_CALL_CONFIG.silentCharsPerSec)
  );

  const syncSubtitleToAudio = () => {
    if (sid !== max471CallState.sessionId || max471CallState.isModalCall || !textEl || !segBounds.length) return;
    const dur = (Number.isFinite(voiceEl.duration) && voiceEl.duration > 0.2) ? voiceEl.duration : fallbackDurSec;
    const frac = Math.max(0, Math.min(0.9999, (voiceEl.currentTime || 0) / dur));
    let activeIdx = segBounds.length - 1;
    for (let i = 0; i < segBounds.length; i++) {
      if (frac < segBounds[i].endFrac) {
        activeIdx = i;
        break;
      }
    }
    if (activeIdx !== lastShownIdx) {
      lastShownIdx = activeIdx;
      textEl.textContent = segBounds[activeIdx].text;
    }
  };

  voiceEl.onloadedmetadata = syncSubtitleToAudio;
  voiceEl.ontimeupdate = syncSubtitleToAudio;
  voiceEl.onerror = () => {
    if (sid !== max471CallState.sessionId) return;
    max471CallState.missing.add(file);
    if (max471CallState.subtitleInterval) {
      clearInterval(max471CallState.subtitleInterval);
      max471CallState.subtitleInterval = null;
    }
    max471CallState.voiceEl = null;
    _runMax471SilentSubtitles(sid, subtitleText, callerTitle);
  };
  voiceEl.onended = () => {
    if (sid !== max471CallState.sessionId) return;
    if (max471CallState.subtitleInterval) {
      clearInterval(max471CallState.subtitleInterval);
      max471CallState.subtitleInterval = null;
    }
    max471CallState.voiceEl = null;
    _finishMax471SubtitlesWithFade(sid);
  };

  max471CallState.subtitleInterval = setInterval(syncSubtitleToAudio, 120);

  const playP = voiceEl.play();
  if (playP && typeof playP.catch === 'function') {
    playP.catch(() => {
      if (sid !== max471CallState.sessionId) return;
      if (max471CallState.subtitleInterval) {
        clearInterval(max471CallState.subtitleInterval);
        max471CallState.subtitleInterval = null;
      }
      _stopAndResetAudioEl(voiceEl);
      max471CallState.voiceEl = null;
      _runMax471SilentSubtitles(sid, subtitleText, callerTitle);
    });
  }
}

function startMax471PhoneCall({
  voiceKey = 'night1',
  subtitleText = '',
  callerTitle = '☎️ DOLAZNI POZIV: GAZDA WUKS',
  delayMs = 0,
  isModalCall = false
} = {}) {
  // Strogo ograničenje: ovaj sustav radi ISKLJUČIVO za Max471 preset
  if (state.activePreset !== 'max471') return false;

  stopMax471PhoneCall(!isModalCall);
  const sid = max471CallState.sessionId;
  max471CallState.active = true;
  max471CallState.isModalCall = Boolean(isModalCall);

  const launch = () => {
    if (sid !== max471CallState.sessionId) return;
    if (state.activePreset !== 'max471' || (!isModalCall && state.screen !== 'PLAYING') || state.powerOut) {
      stopMax471PhoneCall(true);
      return;
    }

    const callAudioOn = isMax471CallAudioEnabled() && getEffectiveCallVolume(1.0) > 0;

    // Ako je zvuk poziva ISKLJUČEN -> preskoči ringtone i voiceline audio, prikaži samo titlove po duljini teksta
    if (!callAudioOn) {
      _runMax471SilentSubtitles(sid, subtitleText, callerTitle);
      return;
    }

    // Zvuk poziva UKLJUČEN: prvo pusti ringtone (3.5 - 4s) + odmah prikaži MUTE CALL gumb
    max471CallState.phase = 'RINGING';
    const phoneBox = document.getElementById('phone-box');
    const callerEl = document.getElementById('phone-caller-title');
    const textEl = document.getElementById('phone-text');
    const modalMuteBtn = document.getElementById('btn-wuks-call-mute');

    if (!isModalCall && phoneBox) {
      phoneBox.classList.remove('hidden', 'is-fading-out');
      phoneBox.classList.add('is-ringing');
      if (callerEl) callerEl.textContent = `${callerTitle} — ZVONI...`;
      if (textEl) textEl.textContent = '';
    } else if (isModalCall && modalMuteBtn) {
      modalMuteBtn.classList.remove('hidden');
    }

    const ringEl = new Audio(MAX471_CALL_CONFIG.ringtoneSrc);
    ringEl.loop = true;
    ringEl.preload = 'auto';
    ringEl.volume = getEffectiveCallVolume(MAX471_CALL_CONFIG.ringtoneVolume);
    max471CallState.ringEl = ringEl;

    const ringP = ringEl.play();
    if (ringP && typeof ringP.catch === 'function') {
      ringP.catch(() => { });
    }

    // Nakon 3.8s (cca 2 puna zvona) automatski prekini ringtone i pokreni voiceline + sinkronizirane titlove
    max471CallState.ringtoneTimer = setTimeout(() => {
      if (sid !== max471CallState.sessionId) return;
      _stopAndResetAudioEl(max471CallState.ringEl);
      max471CallState.ringEl = null;
      _beginMax471Voiceline(sid, voiceKey, subtitleText, callerTitle);
    }, MAX471_CALL_CONFIG.ringtoneDurationMs);
  };

  if (delayMs > 0) {
    max471CallState.phase = 'DELAY';
    max471CallState.startDelayTimer = setTimeout(launch, delayMs);
  } else {
    launch();
  }
  return true;
}

// Jedinstvena ulazna točka za govor telefona:
// - Max471 preset -> novi Phone Guy sustav (ringtone + MP3 + sinkronizirani titlovi)
// - Default preset -> postojeći retro synth govor bez izmjena
function startPhoneVoice(voiceKey, opts = {}) {
  if (state.activePreset === 'max471') {
    audio.stopPhoneSpeech();
    startMax471PhoneCall({
      voiceKey,
      subtitleText: opts.subtitleText ?? document.getElementById('phone-text')?.textContent ?? '',
      callerTitle: opts.callerTitle ?? document.getElementById('phone-caller-title')?.textContent ?? '☎️ DOLAZNI POZIV: GAZDA WUKS',
      delayMs: opts.delayMs ?? 0,
      isModalCall: Boolean(opts.isModalCall)
    });
    return;
  }
  audio.startPhoneSpeech();
}

// AI Težine po noćima (1-5)
const NIGHT_AI_PRESETS = {
  1: { mudja: 0, baka: 3, choda: 2, omco: 1, puppet: 1, bokile: 3 },
  2: { mudja: 2, baka: 5, choda: 4, omco: 4, puppet: 4, bokile: 5 },
  3: { mudja: 5, baka: 8, choda: 7, omco: 6, puppet: 7, bokile: 8 },
  4: { mudja: 9, baka: 11, choda: 10, omco: 9, puppet: 10, bokile: 11 },
  5: { mudja: 13, baka: 14, choda: 14, omco: 13, puppet: 13, bokile: 14 }
};

