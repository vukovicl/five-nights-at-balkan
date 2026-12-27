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
  similarity: 0.16,
  smoothness: 0.06,
  spill: 0.58,
  playbackRate: 1.75,
  tintAlpha: 0.14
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

// Poruke Gazde Wuksa ("Balkanski Phone Guy") za svih 5 noći
const PHONE_MESSAGES = {
  1: 'Alo majstore, gazda Wuks ovdje! Dobrodošao u noćnu smjenu. Pazi mi na kilovate, agregat nam je star, popravljao ga je kum prošlog utorka. Ovi naši streameri vole hodati noću kad pukne internet... Ako čuješ da netko trči kroz lijevi hodnik, spuštaj roletnu odmah!',
  2: 'Alo legendo, preživio si prvu noć! Nego, pazi sad na dvije stvari: u Backstageu (CAM 5) imamo stari kazetofon s donacijama. Moraš redovito držati gumb PREMATAJ TRAKU inače izlazi Tajni Donator kojem ni čelična roletna ništa ne može! I provjeravaj Omču iza zavjese na CAM 1C!',
  3: 'E majstore, večeras su popili po tri turske kave i gajbu piva iz špajze. Choda stalno lupa tavama u kuhinji na CAM 6 – kamera tamo ne radi, ali čut ćeš roštilj kad je blizu desnog hodnika. Štedi struju!',
  4: 'Alo! Samo kratko, agregat nam troši ko Golf dvojka uzbrdo! Šef Muđa se večeras aktivno šulja kroz mrak. Ako ga vidiš na CAM 4B pred desnim vratima, spusti desnu roletnu prije nego što otvorim monitor!',
  5: 'Majstore... zadnja noć prije isplate! Svi su u punom gasu. Drži jedno oko na kazetofonu (CAM 5), drugo na zavjesi (CAM 1C) i slušaj korake. Ako preživiš do 06:00 ujutro, ide plaća i topli ćevapi u somunu!'
};

// ----------------------------------------------------------------------------
// MAX471 GLASOVNE LINIJE (MP3) ZA TELEFONSKE POZIVE GAZDE WUKSA
// ----------------------------------------------------------------------------
// Samo za "Five Nights At Max471" preset. Ubaci MP3 datoteke u mapu ispod s TOČNO
// ovim imenima. Ako MP3 ne postoji -> nema nikakvog govora (ni synth pištanja),
// ali tekstualni prompt / titl se i dalje prikazuje normalno.
const MAX471_VOICE_FOLDER = 'custom-npcs/five-nights-at-max471/audio';
const MAX471_VOICE_FILES = {
  night1: 'wuks-noc-1.mp3',          // PHONE_MESSAGES[1]
  night2: 'wuks-noc-2.mp3',          // PHONE_MESSAGES[2]
  night3: 'wuks-noc-3.mp3',          // PHONE_MESSAGES[3]
  night4: 'wuks-noc-4.mp3',          // PHONE_MESSAGES[4]
  night5: 'wuks-noc-5.mp3',          // PHONE_MESSAGES[5]
  custom: 'wuks-custom-night.mp3',   // Custom Night (noć 6)
  jaroslava_call: 'wuks-jaroslava-trudna.mp3', // Event "Dali je Jaroslava trudna?"
  admin_call: 'wuks-admin-poziv.mp3' // Lažni poziv iz Admin Panela (generički)
};
const MAX471_VOICE_VOLUME = 1.0;

const max471VoiceState = { audioEl: null, missing: new Set() };

function stopMax471Voice() {
  const el = max471VoiceState.audioEl;
  if (el) {
    try { el.pause(); el.currentTime = 0; } catch (_) { }
  }
  max471VoiceState.audioEl = null;
}

function playMax471Voice(voiceKey) {
  stopMax471Voice();
  const file = voiceKey ? MAX471_VOICE_FILES[voiceKey] : null;
  if (!file || max471VoiceState.missing.has(file)) return false; // nema MP3 -> tišina
  const el = new Audio(`${MAX471_VOICE_FOLDER}/${encodeURIComponent(file)}`);
  el.preload = 'auto';
  el.volume = MAX471_VOICE_VOLUME;
  el.addEventListener('error', () => {
    max471VoiceState.missing.add(file);
    if (max471VoiceState.audioEl === el) max471VoiceState.audioEl = null;
  }, { once: true });
  el.addEventListener('ended', () => {
    if (max471VoiceState.audioEl === el) max471VoiceState.audioEl = null;
  }, { once: true });
  max471VoiceState.audioEl = el;
  const p = el.play();
  if (p && typeof p.catch === 'function') p.catch(() => { });
  return true;
}

// Jedinstvena ulazna točka za govor telefona:
// - Max471 preset -> MP3 (ako postoji), inače tišina
// - Default preset -> postojeći retro synth govor
function startPhoneVoice(voiceKey) {
  if (state.activePreset === 'max471') {
    audio.stopPhoneSpeech();
    playMax471Voice(voiceKey);
    return;
  }
  audio.startPhoneSpeech();
}

// AI Težine po noćima (1-5)
const NIGHT_AI_PRESETS = {
  1: { mudja: 0, baka: 3, choda: 2, omco: 1, puppet: 1 },
  2: { mudja: 2, baka: 5, choda: 4, omco: 4, puppet: 4 },
  3: { mudja: 5, baka: 8, choda: 7, omco: 6, puppet: 7 },
  4: { mudja: 9, baka: 11, choda: 10, omco: 9, puppet: 10 },
  5: { mudja: 13, baka: 14, choda: 14, omco: 13, puppet: 13 }
};

// ----------------------------------------------------------------------------
// 3. STANJE IGRE I KONFIGURACIJA
// ----------------------------------------------------------------------------
// ============================================================================
// BALANS I ENERGETSKI MODEL IGRE (USKLAĐENA HIBRIDNA KONFIGURACIJA)
// ============================================================================
const OLD_BALANCE_CONFIG = {
  // Arhivirano radi usporedbe:
  baseDrainRate: 0.14,
  devDrainRate: 0.24,
  omcoDoorPenalty: 3.5,
  nightMultiplierFormula: '1 + (night - 1) * 0.06',
  omcoPausedOnlyOnCam1c: true
};

const BALANCE_CONFIG = {
  // 1. Potrošnja struje ureda i uređaja
  baseDrainRate: 0.11, // Bazna potrošnja agregata (1 crtica - ured i ventilator)
  devDrainRate: 0.20,  // Potrošnja po dodatnom uređaju (vrata, svjetlo, kamera)

  // 2. Množitelji potrošnje po noćima (Noć 1 do Noć 5, Noć 6 / Custom Night)
  // Noć 1: 1.00, Noć 2: 1.03, Noć 3: 1.06, Noć 4: 1.09, Noć 5: 1.12, Noć 6 (Custom): 1.15
  nightMultipliers: [1.00, 1.03, 1.06, 1.09, 1.12, 1.15],

  // 3. Omčo mehanika
  omcoDoorPenalty: 1.5,   // Gubitak energije pri blokiranom udarcu u lijeva vrata (-1.5%)
  omcoPauseOnAnyCam: true, // Monitor otvoren na bilo kojoj kameri pauzira Omčin normalni napredak

  // 4. Nelinearni model kretanja za Baku i Chodu (graf soba s grananjima i povlačenjima)
  useGraphMovement: true
};

// ============================================================================
// TABLICE PRIJELAZA (GRAFOVI KRETANJA ZA BAKU I CHODU)
// ============================================================================
// Baka (Bonnie tip - lijeva strana restorana):
const BAKA_TRANSITIONS = {
  '1A': [
    { target: '1B', weight: 0.60 },
    { target: '5', weight: 0.40 }
  ],
  '5': [
    { target: '1B', weight: 1.00 } // Ne vraća se na binu 1A!
  ],
  '1B': [
    { target: '2A', weight: 0.55 },
    { target: '3', weight: 0.25 },
    { target: '5', weight: 0.20 }
  ],
  '3': [
    { target: '2A', weight: 0.60 },
    { target: '1B', weight: 0.40 } // Apstraktni povratak kroz prolaz u salu
  ],
  '2A': [
    { target: '2B', weight: 0.60 },
    { target: '3', weight: 0.20 },
    { target: '1B', weight: 0.20 }
  ],
  '2B': [
    { target: 'LEFT_DOOR', weight: 0.80 },
    { target: '2A', weight: 0.20 }
  ]
};

// Choda (Chica tip - desna strana restorana):
const CHODA_TRANSITIONS = {
  '1A': [
    { target: '1B', weight: 1.00 } // Uvijek silazi u salu
  ],
  '1B': [
    { target: '4A', weight: 0.40 },
    { target: '6', weight: 0.35 },
    { target: '7', weight: 0.25 }
  ],
  '7': [
    { target: '6', weight: 0.60 },
    { target: '1B', weight: 0.40 }
  ],
  '6': [
    { target: '4A', weight: 0.60 },
    { target: '7', weight: 0.20 },
    { target: '1B', weight: 0.20 }
  ],
  '4A': [
    { target: '4B', weight: 0.65 },
    { target: '6', weight: 0.20 },
    { target: '1B', weight: 0.15 }
  ],
  '4B': [
    { target: 'RIGHT_DOOR', weight: 0.80 },
    { target: '4A', weight: 0.20 }
  ]
};

function getNextGraphLocation(graph, currentLoc) {
  const transitions = graph[currentLoc];
  if (!transitions || transitions.length === 0) return currentLoc;
  const r = Math.random();
  let acc = 0;
  for (const t of transitions) {
    acc += t.weight;
    if (r <= acc) return t.target;
  }
  return transitions[transitions.length - 1].target;
}

function getNightMultiplier(nightNum) {
  const mults = BALANCE_CONFIG.nightMultipliers;
  const idx = Math.max(1, Math.min(mults.length, nightNum)) - 1;
  return mults[idx] !== undefined ? mults[idx] : 1.0;
}

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let charConfigs = DEFAULT_CHARACTERS.map(c => ({
  ...c,
  name: c.defaultName,
  cry: c.defaultCry,
  customImg: null,
  aiLevel: 5
}));

// Spremnik za korisničke (Custom Creator) izmjene unutar Default preseta
let userCustomBackup = DEFAULT_CHARACTERS.map(c => ({
  id: c.id,
  name: c.defaultName,
  cry: c.defaultCry,
  customImg: null
}));

// Popis slika u custom-npcs/five-nights-at-max471 (ime prije '-' = ime lika, poslije '-' = tip iz original igre)
const MAX471_PRESET_FOLDER = 'custom-npcs/five-nights-at-max471';
const MAX471_PRESET_FILES = [
  'Max471 - Freddy tip.png',
  'Foxara - Bonnie tip.png',
  'Jaroslava - Chica tip.png',
  'Dex Rock - Foxy tip.png',
  'Elena - Puppet tip.png',
  'Fiqo - Golden Freddy.png'
];

const MAX471_CRIES = {
  mudja: 'I GDE STE BRAĆO DOBRODOŠLI, MAX471 GASI STRUJU!',
  baka: 'POZDRAV SVIMA LJUDI JA SAM FOXARA! OTVARAJ VRATA!',
  choda: 'JAROSLAVA JE ISPRED UREDA ČEKA SVOJ LIPTON!',
  omco: 'DEX ROCK U SPRINTU PO ROCKFAM MERCH! OTVARAJ!',
  puppet: 'NISI PREMOTAO TRAKU! ELENA DOLAZI!',
  golden: 'OBOŽAVAM SIJALICE, TO SAM JA - FIQO! (IT\'S ME)'
};

const max471ImageCache = {};
const MAX471_REALISTIC_FOLDER = 'custom-npcs/five-nights-at-max471/realistic-npcs';
const max471RealisticCache = {};
const max471WindowSilhouetteCache = {};

function parsePresetNpcFilename(filename) {
  const withoutExt = filename.replace(/\.[^/.]+$/, '');
  const dashIdx = withoutExt.indexOf('-');
  const charName = (dashIdx !== -1 ? withoutExt.slice(0, dashIdx) : withoutExt).trim();
  const rolePart = (dashIdx !== -1 ? withoutExt.slice(dashIdx + 1) : '').trim().toLowerCase();

  let targetId = null;
  if (rolePart.includes('golden')) targetId = 'golden';
  else if (rolePart.includes('freddy')) targetId = 'mudja';
  else if (rolePart.includes('bonnie')) targetId = 'baka';
  else if (rolePart.includes('chica')) targetId = 'choda';
  else if (rolePart.includes('foxy')) targetId = 'omco';
  else if (rolePart.includes('puppet')) targetId = 'puppet';

  return { charName, rolePart, targetId };
}


function preloadMax471Images() {
  // Učitavanje silueta prozora
  const silhouetteFiles = {
    left: 'Lijevi prozor silueta.png',
    right: 'Desni prozor silueta.png'
  };

  const silhouettePromises = Object.entries(silhouetteFiles).map(([side, file]) => {
    // Ako je slika već uspješno učitana, ne učitavaj je ponovno
    if (max471WindowSilhouetteCache[side]?.complete &&
      max471WindowSilhouetteCache[side]?.naturalWidth > 0) {
      return Promise.resolve();
    }

    return new Promise(resolve => {
      const img = new Image();

      img.onload = () => {
        max471WindowSilhouetteCache[side] = img;
        resolve();
      };

      img.onerror = () => {
        max471WindowSilhouetteCache[side] = null;
        resolve();
      };

      img.src = `${MAX471_REALISTIC_FOLDER}/${encodeURIComponent(file)}`;
    });
  });

  // Učitavanje postojećih slika karaktera
  const promises = MAX471_PRESET_FILES.map(file => {
    const parsed = parsePresetNpcFilename(file);
    if (!parsed.targetId) return Promise.resolve();

    if (
      max471ImageCache[parsed.targetId]?.img?.complete &&
      max471RealisticCache[parsed.targetId]?.complete
    ) {
      return Promise.resolve();
    }

    const portraitP = new Promise(resolve => {
      if (max471ImageCache[parsed.targetId]?.img?.complete) {
        resolve();
        return;
      }

      const img = new Image();

      img.onload = () => {
        max471ImageCache[parsed.targetId] = {
          name: parsed.charName,
          img
        };
        resolve();
      };

      img.onerror = () => {
        console.warn('[Preset Max471] Nije uspjelo učitavanje slike:', file);
        max471ImageCache[parsed.targetId] = {
          name: parsed.charName,
          img: null
        };
        resolve();
      };

      img.src = `${MAX471_PRESET_FOLDER}/${encodeURIComponent(file)}`;
    });

    const realisticP = new Promise(resolve => {
      if (max471RealisticCache[parsed.targetId]?.complete) {
        resolve();
        return;
      }

      const fullImg = new Image();

      fullImg.onload = () => {
        max471RealisticCache[parsed.targetId] = fullImg;
        resolve();
      };

      fullImg.onerror = () => {
        console.warn('[Preset Max471] Nije uspjelo učitavanje realističnog tijela:', file);
        max471RealisticCache[parsed.targetId] = null;
        resolve();
      };

      fullImg.src = `${MAX471_REALISTIC_FOLDER}/${encodeURIComponent(file)}`;
    });

    return Promise.all([portraitP, realisticP]);
  });

  // Učitavanje videa
  preloadMax471JumpscareVideo();
  preloadCam2ADexRockVideo();
  preloadOfficeDexRockVideos();

  // Čekaj završetak učitavanja svih slika i silueta
  return Promise.all([
    ...promises,
    ...silhouettePromises
  ]);
}

// ============================================================================
// REUSABLE KOMPONENTA: ChromaKeyVideo (.webm direct alpha | .mp4 WebGL shader)
// ============================================================================
class ChromaKeyVideo {
  constructor(videoElId, config) {
    this.videoElId = videoElId;
    this.config = config || {};
    this.isPlaying = false;
    this.rafId = null;
    this.glCanvas = null;
    this.gl = null;
    this.program = null;
    this.buffer = null;
    this.texture = null;
    this.uniforms = null;
    this.tintCanvas = null;
    this.tintCtx = null;
  }

  getVideo() {
    return document.getElementById(this.videoElId);
  }

  isWebmDirect() {
    return /\.webm(\?|#|$)/i.test(this.config.videoSrc || '');
  }

  preload() {
    const v = this.getVideo();
    if (!v || !this.config.videoSrc) return;
    if (v.dataset.loadedSrc !== this.config.videoSrc) {
      v.preload = 'auto';
      v.muted = true;
      v.playsInline = true;
      v.loop = false;
      v.src = this.config.videoSrc;
      v.dataset.loadedSrc = this.config.videoSrc;
      try { v.load(); } catch (_) { }
    }
  }

  _ensureGL(width, height) {
    if (this.gl && this.program) {
      if (this.glCanvas.width !== width || this.glCanvas.height !== height) {
        this.glCanvas.width = width;
        this.glCanvas.height = height;
      }
      return true;
    }
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    let gl = null;
    try {
      gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
    } catch (_) {
      gl = null;
    }
    if (!gl) return false;

    const vsSrc = `
      attribute vec2 a_pos; attribute vec2 a_uv; varying vec2 v_uv;
      void main() { gl_Position = vec4(a_pos, 0.0, 1.0); v_uv = a_uv; }
    `;
    const fsSrc = `
      precision mediump float;
      uniform sampler2D u_tex; uniform float u_sim; uniform float u_smooth; uniform float u_spill;
      varying vec2 v_uv;
      vec2 toCbCr(vec3 c) {
        return vec2(0.5 - 0.168736*c.r - 0.331264*c.g + 0.5*c.b,
                    0.5 + 0.5*c.r - 0.418688*c.g - 0.081312*c.b);
      }
      void main() {
        vec3 rgb = texture2D(u_tex, v_uv).rgb;
        float dist = distance(toCbCr(rgb), toCbCr(vec3(0.0, 1.0, 0.0)));
        float greenDom = rgb.g - max(rgb.r, rgb.b);
        float a = smoothstep(u_sim, u_sim + max(0.001, u_smooth), dist);
        if (greenDom > 0.14 && rgb.g > 0.28) a = min(a, 1.0 - smoothstep(0.14, 0.34, greenDom));
        rgb.g -= max(0.0, greenDom) * u_spill;
        gl_FragColor = vec4(clamp(rgb, 0.0, 1.0) * a, a);
      }
    `;
    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null;
    };
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return false;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, 1, -1, 1, 1, -1, 1, 0, 0, 1, 1, 1, 0]), gl.STATIC_DRAW);
    const pL = gl.getAttribLocation(prog, 'a_pos');
    const uL = gl.getAttribLocation(prog, 'a_uv');
    gl.enableVertexAttribArray(pL); gl.vertexAttribPointer(pL, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(uL); gl.vertexAttribPointer(uL, 2, gl.FLOAT, false, 16, 8);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.clearColor(0, 0, 0, 0);

    this.glCanvas = c;
    this.gl = gl;
    this.program = prog;
    this.buffer = buf;
    this.texture = tex;
    this.uniforms = {
      sim: gl.getUniformLocation(prog, 'u_sim'),
      smooth: gl.getUniformLocation(prog, 'u_smooth'),
      spill: gl.getUniformLocation(prog, 'u_spill')
    };
    return true;
  }

  _disposeGL() {
    if (this.gl) {
      try {
        if (this.texture) this.gl.deleteTexture(this.texture);
        if (this.buffer) this.gl.deleteBuffer(this.buffer);
        if (this.program) this.gl.deleteProgram(this.program);
      } catch (_) { }
    }
    this.gl = null;
    this.program = null;
    this.buffer = null;
    this.texture = null;
    this.uniforms = null;
    this.glCanvas = null;
  }

  sync(shouldPlay, loopMode = false) {
    const v = this.getVideo();
    if (!v) return null;
    if (shouldPlay) {
      this.preload();
      v.loop = Boolean(loopMode);
      v.playbackRate = this.config.playbackRate || 1.0;
      if (!this.isPlaying) {
        this.isPlaying = true;
        try { v.currentTime = 0; } catch (_) { }
        const pp = v.play();
        if (pp && typeof pp.catch === 'function') pp.catch(() => { });
      } else if (v.paused && !v.ended) {
        const pp = v.play();
        if (pp && typeof pp.catch === 'function') pp.catch(() => { });
      }
    } else if (this.isPlaying || !v.paused) {
      this.pauseAndReset();
    }
    return v;
  }

  pauseAndReset() {
    this.isPlaying = false;
    if (this.rafId != null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    const v = this.getVideo();
    if (v) {
      v.pause();
      try { v.currentTime = 0; } catch (_) { }
    }
    this._disposeGL();
  }

  getDrawable() {
    const v = this.getVideo();
    if (!v || v.readyState < 2 || v.videoWidth <= 0 || v.videoHeight <= 0) return null;
    if (this.isWebmDirect()) return v;
    if (this._ensureGL(v.videoWidth, v.videoHeight)) {
      const gl = this.gl;
      gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
      gl.uniform1f(this.uniforms.sim, this.config.similarity ?? 0.16);
      gl.uniform1f(this.uniforms.smooth, this.config.smoothness ?? 0.06);
      gl.uniform1f(this.uniforms.spill, this.config.spill ?? 0.58);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return this.glCanvas;
    }
    return v;
  }

  drawTinted(ctx, dx, dy, dw, dh, bright = 0.88, contrast = 1.15, tintRgba = null) {
    const src = this.getDrawable();
    if (!src) return false;
    ctx.save();
    ctx.filter = `brightness(${bright.toFixed(2)}) contrast(${contrast.toFixed(2)})`;
    ctx.drawImage(src, dx, dy, dw, dh);
    ctx.restore();
    if (tintRgba) {
      if (!this.tintCanvas) {
        this.tintCanvas = document.createElement('canvas');
        this.tintCtx = this.tintCanvas.getContext('2d');
      }
      const tw = Math.max(1, Math.round(dw));
      const th = Math.max(1, Math.round(dh));
      if (this.tintCanvas.width !== tw || this.tintCanvas.height !== th) {
        this.tintCanvas.width = tw;
        this.tintCanvas.height = th;
      }
      const tCtx = this.tintCtx;
      tCtx.globalCompositeOperation = 'source-over';
      tCtx.clearRect(0, 0, tw, th);
      tCtx.drawImage(src, 0, 0, tw, th);
      tCtx.globalCompositeOperation = 'source-atop';
      tCtx.fillStyle = tintRgba;
      tCtx.fillRect(0, 0, tw, th);
      ctx.drawImage(this.tintCanvas, dx, dy, dw, dh);
    }
    return true;
  }
}

const dexOfficeChromaVideo = new ChromaKeyVideo('office-dexrock-video', DEX_OFFICE_VIDEO_CONFIG);
const dexCam2AChromaVideo = new ChromaKeyVideo('cam2a-dexrock-video', DEX_CAM2A_VIDEO_CONFIG);

function preloadCam2ADexRockVideo() {
  dexCam2AChromaVideo.preload();
}

function syncCam2ADexRockVideo(shouldPlay) {
  return dexCam2AChromaVideo.sync(shouldPlay, false);
}

function preloadOfficeDexRockVideos() {
  dexOfficeChromaVideo.preload();
}

function syncOfficeDexRockVideos(playOffice) {
  return dexOfficeChromaVideo.sync(playOffice, Boolean(state.cleanView));
}

function preloadMax471JumpscareVideo(charId = 'mudja') {
  const video = document.getElementById('max471-jumpscare-video');
  if (!video) return;
  const targetSrc = MAX471_JUMPSCARE_VIDEOS[charId] || MAX471_JUMPSCARE_CONFIG.videoSrc;
  if (video.dataset.loadedSrc !== targetSrc) {
    video.preload = 'auto';
    video.src = targetSrc;
    video.dataset.loadedSrc = targetSrc;
    try { video.load(); } catch (_) { }
  }
}

function isMax471VideoJumpscare(charId) {
  return state.activePreset === 'max471' && Boolean(MAX471_JUMPSCARE_VIDEOS[charId]);
}

const max471Vfx = {
  phase: 'IDLE', // 'IDLE' | 'PRECUT' | 'ATTACK' | 'STATIC'
  videoStarted: false,
  staticStarted: false,
  charCfg: null,
  offCanvas: null,
  offCtx: null,
  rgbCanvas: null,
  rgbCtx: null,
  roomCanvas: null,
  roomCtx: null,
  roomCaptured: false,
  scanlineCanvas: null,
  noiseCanvas: null,
  noiseCtx: null,
  noiseImgData: null,
  strobeState: {
    mode: 'dark',
    intensity: 0,
    r: 0,
    g: 0,
    b: 0,
    shakeX: 0,
    shakeY: 0,
    rotRad: 0,
    lungeScale: 1.0,
    impactBlack: false,
    impactFlash: false,
    rgbShift: 0
  }
};

function ensureMax471VfxBuffers() {
  if (!max471Vfx.offCanvas) {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 360;
    max471Vfx.offCanvas = c;
    max471Vfx.offCtx = c.getContext('2d');
  }
  if (!max471Vfx.rgbCanvas) {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 360;
    max471Vfx.rgbCanvas = c;
    max471Vfx.rgbCtx = c.getContext('2d');
  }
  if (!max471Vfx.roomCanvas) {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 360;
    max471Vfx.roomCanvas = c;
    max471Vfx.roomCtx = c.getContext('2d');
  }
  if (!max471Vfx.scanlineCanvas) {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 360;
    const sCtx = c.getContext('2d');
    sCtx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    for (let y = 0; y < c.height; y += 3) {
      sCtx.fillRect(0, y, c.width, 1);
    }
    max471Vfx.scanlineCanvas = c;
  }
  if (!max471Vfx.noiseCanvas) {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 180;
    max471Vfx.noiseCanvas = c;
    max471Vfx.noiseCtx = c.getContext('2d');
    max471Vfx.noiseImgData = max471Vfx.noiseCtx.createImageData(320, 180);
  }
}

function captureMax471BlurredRoom() {
  ensureMax471VfxBuffers();
  renderOffice();
  const rCtx = max471Vfx.roomCtx;
  rCtx.save();
  rCtx.clearRect(0, 0, max471Vfx.roomCanvas.width, max471Vfx.roomCanvas.height);
  rCtx.filter = 'blur(3px) brightness(0.46) contrast(1.15)';
  rCtx.drawImage(canvas, 0, 0, max471Vfx.roomCanvas.width, max471Vfx.roomCanvas.height);
  rCtx.filter = 'none';
  rCtx.restore();
  max471Vfx.roomCaptured = true;
}

function getMax471Timings() {
  return {
    preCut: Math.max(0.05, MAX471_JUMPSCARE_CONFIG.preCutDuration ?? 0.13),
    attackDur: Math.max(0.5, MAX471_JUMPSCARE_CONFIG.duration ?? 1.35),
    staticDur: Math.max(0.2, MAX471_JUMPSCARE_CONFIG.staticDuration ?? 0.8)
  };
}

function startMax471VideoJumpscare(charCfg) {
  const overlay = document.getElementById('video-jumpscare-overlay');
  const video = document.getElementById('max471-jumpscare-video');
  const vfxCanvas = document.getElementById('max471-jumpscare-vfx');
  if (!overlay || !video || !vfxCanvas) return false;

  preloadMax471JumpscareVideo(charCfg?.id || 'mudja');
  ensureMax471VfxBuffers();

  // Odmah sakrij sav HUD / UI sloj
  document.body.classList.add('jumpscare-hide-ui');
  document.getElementById('hud-layer')?.classList.add('hidden');
  document.getElementById('phone-box')?.classList.add('hidden');
  document.getElementById('tape-warning')?.classList.add('hidden');

  const rate = MAX471_JUMPSCARE_CONFIG.playbackRate || 1.35;
  const startTime = Math.max(0, MAX471_JUMPSCARE_CONFIG.startTime || 0);
  const useMuted = Boolean(MAX471_JUMPSCARE_CONFIG.muted);

  video.pause();
  video.playbackRate = rate;
  video.muted = useMuted;
  try {
    video.currentTime = startTime;
  } catch (_) { }

  const vCtx = vfxCanvas.getContext('2d');
  if (vCtx) vCtx.clearRect(0, 0, vfxCanvas.width, vfxCanvas.height);

  overlay.classList.remove('hidden');
  state.videoJumpscareActive = true;
  max471Vfx.phase = 'PRECUT';
  max471Vfx.videoStarted = false;
  max471Vfx.staticStarted = false;
  max471Vfx.roomCaptured = false;
  max471Vfx.charCfg = charCfg || null;

  // Faza 0 (PRECUT): nagli power-cut zvuk + kratka tišina prije samog skoka
  audio.stopStaticCutSound();
  audio.playPowerCutClick();
  return true;
}

function playMax471AttackVideo() {
  const video = document.getElementById('max471-jumpscare-video');
  if (!video) return;
  const charCfg = max471Vfx.charCfg;
  const useMuted = Boolean(MAX471_JUMPSCARE_CONFIG.muted);
  const startTime = Math.max(0, MAX471_JUMPSCARE_CONFIG.startTime || 0);

  video.playbackRate = MAX471_JUMPSCARE_CONFIG.playbackRate || 1.35;
  video.muted = useMuted;
  try {
    video.currentTime = startTime;
  } catch (_) { }

  if (useMuted) {
    audio.playJumpscareScream((charCfg && charCfg.pitch) || 280);
  }

  const playPromise = video.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      video.muted = true;
      video.play().catch(() => { });
      if (!useMuted) {
        audio.playJumpscareScream((charCfg && charCfg.pitch) || 280);
      }
    });
  }
}

function stopMax471VideoJumpscare() {
  state.videoJumpscareActive = false;
  max471Vfx.phase = 'IDLE';
  max471Vfx.videoStarted = false;
  max471Vfx.staticStarted = false;
  max471Vfx.roomCaptured = false;
  max471Vfx.charCfg = null;

  document.body.classList.remove('jumpscare-hide-ui');
  audio.stopStaticCutSound();

  const overlay = document.getElementById('video-jumpscare-overlay');
  const video = document.getElementById('max471-jumpscare-video');
  const vfxCanvas = document.getElementById('max471-jumpscare-vfx');
  if (overlay) overlay.classList.add('hidden');
  if (video) {
    video.pause();
    try {
      video.currentTime = Math.max(0, MAX471_JUMPSCARE_CONFIG.startTime || 0);
    } catch (_) { }
  }
  if (vfxCanvas) {
    const vCtx = vfxCanvas.getContext('2d');
    if (vCtx) vCtx.clearRect(0, 0, vfxCanvas.width, vfxCanvas.height);
  }
}

function computeMax471StrobeAndShake(t) {
  const { preCut, attackDur } = getMax471Timings();
  const s = max471Vfx.strobeState;
  const baseScale = MAX471_JUMPSCARE_CONFIG.scale || 1.08;
  const shakeMul = MAX471_JUMPSCARE_CONFIG.shakeIntensity ?? 1.0;
  const strobeStyle = MAX471_JUMPSCARE_CONFIG.strobeStyle || 'mixed';

  if (t < preCut) {
    const flicker = (t > 0.03 && t < 0.055) ? 0.35 : 0.0;
    s.mode = flicker > 0 ? 'cold' : 'dark';
    s.intensity = flicker;
    s.r = 160; s.g = 195; s.b = 255;
    s.shakeX = 0;
    s.shakeY = 0;
    s.rotRad = 0;
    s.lungeScale = baseScale;
    s.impactBlack = false;
    s.impactFlash = false;
    s.rgbShift = 0;
    return s;
  }

  const at = Math.max(0, t - preCut);
  const norm = Math.min(1, at / Math.max(0.1, attackDur));

  // Impact frameovi na samom početku skoka
  const impactBlack = at >= 0.03 && at < 0.065;
  const impactFlash = at >= 0.065 && at < 0.11;

  // Lunge & zoom-in (agresivni ease-out prvih 170 ms)
  if (at < 0.17) {
    const p = at / 0.17;
    const ease = 1 - Math.pow(1 - p, 3);
    s.lungeScale = baseScale * (0.76 + (1.24 - 0.76) * ease);
  } else {
    const pulse = Math.sin(at * 30) * 0.03 + Math.sin(at * 19) * 0.018;
    const microLunge = Math.max(0, Math.sin(at * 11)) * 0.03;
    s.lungeScale = baseScale * (1.24 + pulse + microLunge);
  }

  // Visokofrekventni camera shake (X/Y + brza mikro-rotacija ±2° do ±4°)
  const amp = (26 - norm * 10) * shakeMul;
  const jx = (Math.sin(at * 173.3) * 0.55 + (Math.random() - 0.5) * 0.9);
  const jy = (Math.cos(at * 191.7) * 0.55 + (Math.random() - 0.5) * 0.9);
  s.shakeX = jx * amp;
  s.shakeY = jy * amp;
  const rotDeg = (Math.sin(at * 97.1) * 2.4 + (Math.random() - 0.5) * 3.0) * Math.min(1.2, shakeMul);
  s.rotRad = Math.max(-4.2, Math.min(4.2, rotDeg)) * (Math.PI / 180);

  // Sinkronizirani stroboskop (~22-28 Hz nepravilno treperenje)
  s.impactBlack = impactBlack;
  s.impactFlash = impactFlash;

  if (impactBlack) {
    s.mode = 'dark';
    s.intensity = 0;
    s.r = 0; s.g = 0; s.b = 0;
  } else if (impactFlash) {
    s.mode = 'cold';
    s.intensity = 1.0;
    s.r = 195; s.g = 228; s.b = 255;
  } else {
    const tick = Math.floor(at * 25);
    const wave = Math.sin(at * 155) + Math.cos(at * 61);
    const isPeak = wave > 0.25 || tick % 3 === 0;
    if (!isPeak) {
      s.mode = 'dark';
      s.intensity = 0.08;
      s.r = 25; s.g = 30; s.b = 45;
    } else if (strobeStyle === 'cold') {
      s.mode = 'cold';
      s.intensity = 0.72 + Math.random() * 0.28;
      s.r = 175; s.g = 220; s.b = 255;
    } else if (strobeStyle === 'red') {
      s.mode = 'red';
      s.intensity = 0.74 + Math.random() * 0.26;
      s.r = 225; s.g = 32; s.b = 42;
    } else {
      const useRed = (tick % 5 === 1 || tick % 5 === 4);
      s.mode = useRed ? 'red' : 'cold';
      s.intensity = useRed ? (0.72 + Math.random() * 0.25) : (0.68 + Math.random() * 0.3);
      if (useRed) {
        s.r = 225; s.g = 32; s.b = 42;
      } else {
        s.r = 175; s.g = 220; s.b = 255;
      }
    }
  }

  const shakeMag = Math.hypot(s.shakeX, s.shakeY);
  s.rgbShift = (impactFlash || s.intensity > 0.55 || shakeMag > 14 * shakeMul)
    ? (10 + Math.random() * 12) * Math.min(1.4, Math.max(0.6, shakeMul))
    : 0;

  return s;
}

function renderMax471JumpscareRoom(targetCtx) {
  const W = canvas.width;
  const H = canvas.height;
  const t = state.jumpscareTimer;
  const s = computeMax471StrobeAndShake(t);

  if (max471Vfx.phase === 'STATIC') {
    targetCtx.fillStyle = '#000';
    targetCtx.fillRect(0, 0, W, H);
    return;
  }

  if (max471Vfx.phase === 'PRECUT') {
    targetCtx.save();
    renderOffice();
    targetCtx.fillStyle = s.intensity > 0 ? 'rgba(0, 0, 0, 0.58)' : 'rgba(0, 0, 0, 0.84)';
    targetCtx.fillRect(0, 0, W, H);
    targetCtx.restore();
    return;
  }

  // Faza ATTACK: keširana blurirana, zatamnjena pozadina s paralaks trešnjom i istim stroboskopom
  if (!max471Vfx.roomCaptured) {
    captureMax471BlurredRoom();
  }

  targetCtx.save();
  targetCtx.fillStyle = '#000';
  targetCtx.fillRect(0, 0, W, H);

  if (s.impactBlack) {
    targetCtx.restore();
    return;
  }

  targetCtx.translate(W / 2 + s.shakeX * 0.55, H / 2 + s.shakeY * 0.55);
  targetCtx.rotate(s.rotRad * 0.55);
  targetCtx.scale(1.06, 1.06);
  targetCtx.translate(-W / 2, -H / 2);

  targetCtx.drawImage(max471Vfx.roomCanvas, 0, 0, W, H);
  targetCtx.restore();

  // Sinkronizirani stroboskopski odsjaj na sobi
  if (s.intensity > 0.12) {
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'screen';
    targetCtx.fillStyle = `rgba(${s.r}, ${s.g}, ${s.b}, ${(s.intensity * 0.34).toFixed(3)})`;
    targetCtx.fillRect(0, 0, W, H);
    targetCtx.restore();
  }

  // Teška radijalna vinjeta na pozadinskoj sobi
  const vig = targetCtx.createRadialGradient(W / 2, H / 2, W * 0.14, W / 2, H / 2, W * 0.72);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0.08)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.82)');
  targetCtx.fillStyle = vig;
  targetCtx.fillRect(0, 0, W, H);
}

function renderMax471JumpscareVfx() {
  const vfxCanvas = document.getElementById('max471-jumpscare-vfx');
  const video = document.getElementById('max471-jumpscare-video');
  if (!vfxCanvas) return;
  ensureMax471VfxBuffers();

  const vCtx = vfxCanvas.getContext('2d');
  const W = vfxCanvas.width;
  const H = vfxCanvas.height;
  const s = max471Vfx.strobeState;

  if (max471Vfx.phase === 'PRECUT') {
    vCtx.clearRect(0, 0, W, H);
    // Lagane scanlines i tamna vinjeta dok struja pada
    vCtx.save();
    vCtx.globalAlpha = 0.78;
    vCtx.drawImage(max471Vfx.scanlineCanvas, 0, 0, W, H);
    vCtx.restore();
    const vig = vCtx.createRadialGradient(W / 2, H / 2, W * 0.18, W / 2, H / 2, W * 0.68);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0.0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.78)');
    vCtx.fillStyle = vig;
    vCtx.fillRect(0, 0, W, H);
    return;
  }

  if (max471Vfx.phase === 'STATIC') {
    const nc = max471Vfx.noiseCanvas;
    const nCtx = max471Vfx.noiseCtx;
    const img = max471Vfx.noiseImgData;
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      const hi = v > 128 ? Math.min(255, v + 32) : Math.max(0, v - 28);
      if (Math.random() < 0.018) {
        // Povremeni crveni / cijan analogni šum
        const isRed = Math.random() < 0.5;
        data[i] = isRed ? 255 : 40;
        data[i + 1] = isRed ? 35 : 230;
        data[i + 2] = isRed ? 45 : 255;
      } else {
        data[i] = hi;
        data[i + 1] = hi;
        data[i + 2] = hi;
      }
      data[i + 3] = 255;
    }
    nCtx.putImageData(img, 0, 0);

    vCtx.imageSmoothingEnabled = false;
    vCtx.drawImage(nc, 0, 0, W, H);
    vCtx.imageSmoothingEnabled = true;

    // 1-2 VHS tracking / tear trake
    const barCount = Math.random() < 0.5 ? 1 : 2;
    for (let b = 0; b < barCount; b++) {
      const by = ((state.jumpscareTimer * (420 + b * 190) + b * 155) % H);
      const bh = 12 + Math.random() * 19;
      vCtx.fillStyle = `rgba(255, 255, 255, ${(0.18 + Math.random() * 0.2).toFixed(2)})`;
      vCtx.fillRect(0, by, W, bh);
      vCtx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      vCtx.fillRect(0, by + bh * 0.65, W, bh * 0.35);
    }

    // Keširane scanlines i teška vinjeta
    vCtx.drawImage(max471Vfx.scanlineCanvas, 0, 0, W, H);
    const vig = vCtx.createRadialGradient(W / 2, H / 2, W * 0.2, W / 2, H / 2, W * 0.72);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0.05)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.85)');
    vCtx.fillStyle = vig;
    vCtx.fillRect(0, 0, W, H);
    return;
  }

  // Faza ATTACK
  vCtx.clearRect(0, 0, W, H);
  if (s.impactBlack) {
    vCtx.fillStyle = 'rgba(0, 0, 0, 0.92)';
    vCtx.fillRect(0, 0, W, H);
    return;
  }

  const offC = max471Vfx.offCanvas;
  const offCtx = max471Vfx.offCtx;
  offCtx.globalCompositeOperation = 'source-over';
  offCtx.clearRect(0, 0, W, H);

  if (video && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
    const vRatio = video.videoWidth / video.videoHeight;
    const cRatio = W / H;
    let drawW = W;
    let drawH = H;
    if (vRatio > cRatio) {
      drawH = H;
      drawW = H * vRatio;
    } else {
      drawW = W;
      drawH = W / vRatio;
    }

    offCtx.save();
    offCtx.translate(W / 2 + s.shakeX * 0.5, H / 2 + s.shakeY * 0.5);
    offCtx.rotate(s.rotRad);
    offCtx.scale(s.lungeScale, s.lungeScale);
    offCtx.drawImage(video, -drawW / 2, -drawH / 2, drawW, drawH);
    offCtx.restore();

    // Integracija svjetla direktno na piksele lika (source-atop)
    offCtx.save();
    offCtx.globalCompositeOperation = 'source-atop';

    // Donja sjena sobe da lik sjedne u prostor
    const botShadow = offCtx.createLinearGradient(0, H, 0, H * 0.35);
    botShadow.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
    botShadow.addColorStop(0.45, 'rgba(0, 0, 0, 0.38)');
    botShadow.addColorStop(1, 'rgba(0, 0, 0, 0.12)');
    offCtx.fillStyle = botShadow;
    offCtx.fillRect(0, 0, W, H);

    // Sinkronizirani stroboskopski color tint na liku
    if (s.intensity > 0.15) {
      offCtx.fillStyle = `rgba(${s.r}, ${s.g}, ${s.b}, ${(s.intensity * 0.42).toFixed(3)})`;
      offCtx.fillRect(0, 0, W, H);
    } else {
      offCtx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      offCtx.fillRect(0, 0, W, H);
    }
    offCtx.restore();

    // Dinamični RGB Chromatic Aberration na vrhuncima trešnje / bljeska
    if (s.rgbShift > 0.5) {
      const rgbC = max471Vfx.rgbCanvas;
      const rgbCtx = max471Vfx.rgbCtx;
      const shift = s.rgbShift * 0.67;

      vCtx.save();
      vCtx.globalCompositeOperation = 'screen';
      vCtx.globalAlpha = 0.38;

      // Crveni kanal lijevo
      rgbCtx.globalCompositeOperation = 'source-over';
      rgbCtx.clearRect(0, 0, W, H);
      rgbCtx.drawImage(offC, 0, 0);
      rgbCtx.globalCompositeOperation = 'source-in';
      rgbCtx.fillStyle = '#ff1a2a';
      rgbCtx.fillRect(0, 0, W, H);
      vCtx.drawImage(rgbC, -shift, 0);

      // Cijan kanal desno
      rgbCtx.globalCompositeOperation = 'source-over';
      rgbCtx.clearRect(0, 0, W, H);
      rgbCtx.drawImage(offC, 0, 0);
      rgbCtx.globalCompositeOperation = 'source-in';
      rgbCtx.fillStyle = '#00f0ff';
      rgbCtx.fillRect(0, 0, W, H);
      vCtx.drawImage(rgbC, shift, 0);

      vCtx.restore();
    }

    // Glavni osvijetljeni lik
    vCtx.drawImage(offC, 0, 0);
  }

  // Horizontalni glitch / screen tear (~35% frameova)
  if (Math.random() < 0.35) {
    const slices = 2 + ((Math.random() * 3) | 0);
    for (let i = 0; i < slices; i++) {
      const sy = (Math.random() * (H - 32)) | 0;
      const sh = (8 + Math.random() * 24) | 0;
      const dx = (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 25);
      vCtx.drawImage(vfxCanvas, 0, sy, W, sh, dx, sy, W, sh);
    }
  }

  // Impact flash frame (hladni bijelo-plavi bljesak)
  if (s.impactFlash) {
    vCtx.fillStyle = 'rgba(210, 235, 255, 0.45)';
    vCtx.fillRect(0, 0, W, H);
  }

  // Keširane VHS scanline linije
  vCtx.drawImage(max471Vfx.scanlineCanvas, 0, 0, W, H);

  // Teška pulsirajuća tamna vinjeta uz rubove ekrana
  const vigPulse = 0.72 + Math.abs(Math.sin(state.jumpscareTimer * 28)) * 0.18;
  const vig = vCtx.createRadialGradient(W / 2, H / 2, W * 0.16, W / 2, H / 2, W * 0.68);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0.0)');
  vig.addColorStop(1, `rgba(0, 0, 0, ${vigPulse.toFixed(3)})`);
  vCtx.fillStyle = vig;
  vCtx.fillRect(0, 0, W, H);
}

function debugTriggerCharacterJumpscare(charId = 'mudja') {
  stopTitleScreenVideo();
  audio.init();
  audio.stopPhoneSpeech();
  audio.updateContinuousAudio(false, false, false, false);

  const wasInDev = Boolean(state.cleanView);
  state.devJumpscareReturn = wasInDev ? {
    camOpen: state.camOpen,
    currentCam: state.currentCam,
    monitorAnim: state.monitorAnim,
    monitorState: state.monitorState
  } : null;

  document.getElementById('menu-screen')?.classList.add('hidden');
  document.getElementById('hud-layer')?.classList.add('hidden');
  document.getElementById('phone-box')?.classList.add('hidden');

  const cfg = getCharById(charId) || getCharById('mudja');
  state.screen = 'JUMPSCARE';
  state.camOpen = false;
  state.monitorAnim = 0;
  state.monitorState = 'CLOSED';
  state.windingTape = false;
  state.jumpscareChar = cfg;
  state.jumpscareTimer = 0;
  state.endReason = `DEV TEST JUMPSCARE: ${(cfg?.name || charId).toUpperCase()}`;

  stopMax471VideoJumpscare();
  if (isMax471VideoJumpscare(charId)) {
    if (!startMax471VideoJumpscare(cfg)) {
      if (charId === 'golden') audio.playGoldenJumpscareScream();
      else audio.playJumpscareScream(cfg?.pitch || 280);
    }
  } else {
    if (charId === 'golden') audio.playGoldenJumpscareScream();
    else audio.playJumpscareScream(cfg?.pitch || 280);
  }
}

// ============================================================================
// FNAF 1 TITLE SCREEN — WEBGL CHROMA KEY + DESPILL + CRT STATIC LOOP
// ============================================================================
const titleScreenVfx = {
  active: false,
  isWebmDirect: false,
  rafId: null,
  glitchTimer: null,
  glitchEndTimer: null,
  lastNoiseTime: 0,
  gl: null,
  program: null,
  buffer: null,
  texture: null,
  uniforms: null,
  noiseCtx: null,
  noiseImgData: null,
  fallback2dCtx: null,
  fallbackOffCanvas: null,
  fallbackOffCtx: null
};

function isWebmUrl(src) {
  return /\.webm(\?|#|$)/i.test(src || '');
}

function destroyTitleChromaKeyGL() {
  const gl = titleScreenVfx.gl;
  if (gl) {
    try {
      if (titleScreenVfx.texture) gl.deleteTexture(titleScreenVfx.texture);
      if (titleScreenVfx.buffer) gl.deleteBuffer(titleScreenVfx.buffer);
      if (titleScreenVfx.program) gl.deleteProgram(titleScreenVfx.program);
    } catch (_) { }
  }
  titleScreenVfx.gl = null;
  titleScreenVfx.program = null;
  titleScreenVfx.buffer = null;
  titleScreenVfx.texture = null;
  titleScreenVfx.uniforms = null;
}

function initTitleChromaKeyGL(canvasEl) {
  destroyTitleChromaKeyGL();
  let gl = null;
  try {
    gl = canvasEl.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      preserveDrawingBuffer: false
    }) || canvasEl.getContext('experimental-webgl', {
      alpha: true,
      premultipliedAlpha: true
    });
  } catch (_) {
    gl = null;
  }
  if (!gl) return false;

  const vsSource = `
    attribute vec2 a_position;
    attribute vec2 a_texCoord;
    varying vec2 v_texCoord;
    void main() {
      gl_Position = vec4(a_position, 0.0, 1.0);
      v_texCoord = a_texCoord;
    }
  `;

  // YCbCr chroma-key + green despill fragment shader (čisti rubovi oko kose i ušiju)
  const fsSource = `
    precision mediump float;
    uniform sampler2D u_texture;
    uniform float u_similarity;
    uniform float u_smoothness;
    uniform float u_spill;
    varying vec2 v_texCoord;

    vec2 rgbToCbCr(vec3 c) {
      float cb = 0.5 + (-0.168736 * c.r - 0.331264 * c.g + 0.5 * c.b);
      float cr = 0.5 + (0.5 * c.r - 0.418688 * c.g - 0.081312 * c.b);
      return vec2(cb, cr);
    }

    void main() {
      vec4 tex = texture2D(u_texture, v_texCoord);
      vec3 rgb = tex.rgb;

      // Referentna čista zelena (#00FF00) u CbCr prostoru
      vec2 keyCbCr = rgbToCbCr(vec3(0.0, 1.0, 0.0));
      vec2 pixCbCr = rgbToCbCr(rgb);
      float dist = distance(pixCbCr, keyCbCr);

      // Dodatna provjera zelene dominacije za rubove kompresije
      float maxRB = max(rgb.r, rgb.b);
      float greenDom = rgb.g - maxRB;

      float alpha = smoothstep(u_similarity, u_similarity + max(0.001, u_smoothness), dist);
      // Ukloni ostatke jarko zelenih rubnih piksela oko kose
      if (greenDom > 0.14 && rgb.g > 0.28) {
        float domFade = 1.0 - smoothstep(0.14, 0.34, greenDom);
        alpha = min(alpha, domFade);
      }

      // Green despill: priguši zeleni odsjaj iznad max(R, B)
      float spillAmt = max(0.0, greenDom) * u_spill;
      rgb.g -= spillAmt;
      rgb = clamp(rgb, 0.0, 1.0);

      // Premultiplied alpha bez tamne/zelene aureole
      float edgeTrim = mix(0.84, 1.0, alpha);
      rgb *= edgeTrim;
      gl_FragColor = vec4(rgb * alpha, alpha);
    }
  `;

  function compileShader(type, source) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, source);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('[Title ChromaKey] Shader greška:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  const vs = compileShader(gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl.FRAGMENT_SHADER, fsSource);
  if (!vs || !fs) return false;

  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    console.warn('[Title ChromaKey] Link greška:', gl.getProgramInfoLog(prog));
    return false;
  }
  gl.useProgram(prog);

  // Quad: x, y, u, v
  const verts = new Float32Array([
    -1, -1, 0, 1,
    1, -1, 1, 1,
    -1, 1, 0, 0,
    1, 1, 1, 0
  ]);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);

  const posLoc = gl.getAttribLocation(prog, 'a_position');
  const texLoc = gl.getAttribLocation(prog, 'a_texCoord');
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(texLoc);
  gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 16, 8);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  titleScreenVfx.gl = gl;
  titleScreenVfx.program = prog;
  titleScreenVfx.buffer = buf;
  titleScreenVfx.texture = tex;
  titleScreenVfx.uniforms = {
    similarity: gl.getUniformLocation(prog, 'u_similarity'),
    smoothness: gl.getUniformLocation(prog, 'u_smoothness'),
    spill: gl.getUniformLocation(prog, 'u_spill')
  };
  return true;
}

function renderTitleNoiseFrame(nowMs) {
  if (nowMs - titleScreenVfx.lastNoiseTime < 48) return; // ~20 fps lagani TV šum
  titleScreenVfx.lastNoiseTime = nowMs;

  const noiseCanvas = document.getElementById('title-crt-noise');
  if (!noiseCanvas) return;
  if (!titleScreenVfx.noiseCtx) {
    titleScreenVfx.noiseCtx = noiseCanvas.getContext('2d');
    titleScreenVfx.noiseImgData = titleScreenVfx.noiseCtx.createImageData(noiseCanvas.width, noiseCanvas.height);
  }
  const nCtx = titleScreenVfx.noiseCtx;
  const img = titleScreenVfx.noiseImgData;
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  nCtx.putImageData(img, 0, 0);
}

function scheduleNextTitleGlitch() {
  if (titleScreenVfx.glitchTimer) {
    clearTimeout(titleScreenVfx.glitchTimer);
    titleScreenVfx.glitchTimer = null;
  }
  if (!titleScreenVfx.active) return;

  const minMs = (TITLE_VIDEO_CONFIG.glitchMinSec || 3.0) * 1000;
  const maxMs = (TITLE_VIDEO_CONFIG.glitchMaxSec || 6.0) * 1000;
  const delay = minMs + Math.random() * Math.max(200, maxMs - minMs);

  titleScreenVfx.glitchTimer = setTimeout(() => {
    if (!titleScreenVfx.active) return;
    const menuEl = document.getElementById('menu-screen');
    const barEl = document.getElementById('title-crt-glitch-bar');
    if (menuEl) {
      const shiftX = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 14);
      menuEl.style.setProperty('--title-glitch-x', `${shiftX.toFixed(1)}px`);
      menuEl.classList.add('title-glitch-active');
      if (barEl) {
        barEl.style.top = `${(8 + Math.random() * 72).toFixed(1)}%`;
      }
      const dur = (TITLE_VIDEO_CONFIG.glitchMinMs || 80) + Math.random() * Math.max(10, (TITLE_VIDEO_CONFIG.glitchMaxMs || 150) - (TITLE_VIDEO_CONFIG.glitchMinMs || 80));
      titleScreenVfx.glitchEndTimer = setTimeout(() => {
        menuEl.classList.remove('title-glitch-active');
      }, dur);
    }
    scheduleNextTitleGlitch();
  }, delay);
}

function renderTitleVideoFrame2DFallback(video, canvasEl) {
  if (!titleScreenVfx.fallback2dCtx) {
    titleScreenVfx.fallback2dCtx = canvasEl.getContext('2d');
    const oc = document.createElement('canvas');
    oc.width = 480;
    oc.height = 270;
    titleScreenVfx.fallbackOffCanvas = oc;
    titleScreenVfx.fallbackOffCtx = oc.getContext('2d', { willReadFrequently: true });
  }
  const oc = titleScreenVfx.fallbackOffCanvas;
  const oCtx = titleScreenVfx.fallbackOffCtx;
  oCtx.drawImage(video, 0, 0, oc.width, oc.height);
  const frame = oCtx.getImageData(0, 0, oc.width, oc.height);
  const d = frame.data;
  const spill = TITLE_VIDEO_CONFIG.spill ?? 0.58;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const maxRB = Math.max(r, b);
    const excess = g - maxRB;
    if (excess > 42 && g > 95) {
      d[i + 3] = 0;
    } else if (excess > 18) {
      const a = 1 - (excess - 18) / 24;
      d[i + 3] = (d[i + 3] * Math.max(0, Math.min(1, a))) | 0;
      d[i + 1] = Math.max(0, g - excess * spill) | 0;
    }
  }
  oCtx.putImageData(frame, 0, 0);
  const outCtx = titleScreenVfx.fallback2dCtx;
  outCtx.clearRect(0, 0, canvasEl.width, canvasEl.height);
  outCtx.drawImage(oc, 0, 0, canvasEl.width, canvasEl.height);
}

function titleScreenLoop(nowMs) {
  if (!titleScreenVfx.active) return;

  renderTitleNoiseFrame(nowMs || 0);

  if (!titleScreenVfx.isWebmDirect) {
    const video = document.getElementById('title-char-video');
    const canvasEl = document.getElementById('title-char-canvas');
    if (video && canvasEl && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      const gl = titleScreenVfx.gl;
      if (gl && titleScreenVfx.program) {
        if (canvasEl.width !== video.videoWidth || canvasEl.height !== video.videoHeight) {
          canvasEl.width = video.videoWidth;
          canvasEl.height = video.videoHeight;
        }
        gl.viewport(0, 0, canvasEl.width, canvasEl.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindTexture(gl.TEXTURE_2D, titleScreenVfx.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, video);
        gl.uniform1f(titleScreenVfx.uniforms.similarity, TITLE_VIDEO_CONFIG.similarity ?? 0.36);
        gl.uniform1f(titleScreenVfx.uniforms.smoothness, TITLE_VIDEO_CONFIG.smoothness ?? 0.09);
        gl.uniform1f(titleScreenVfx.uniforms.spill, TITLE_VIDEO_CONFIG.spill ?? 0.58);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else {
        renderTitleVideoFrame2DFallback(video, canvasEl);
      }
    }
  }

  titleScreenVfx.rafId = requestAnimationFrame(titleScreenLoop);
}

function startTitleScreenVideo() {
  const menuEl = document.getElementById('menu-screen');
  const stageEl = document.getElementById('title-char-stage');
  const crtEl = document.getElementById('title-crt-overlay');
  const video = document.getElementById('title-char-video');
  const canvasEl = document.getElementById('title-char-canvas');
  if (!menuEl || !stageEl || !crtEl || !video || !canvasEl) return;

  if (titleScreenVfx.active) return;

  const src = TITLE_VIDEO_CONFIG.videoSrc;
  const webmDirect = isWebmUrl(src);
  titleScreenVfx.isWebmDirect = webmDirect;

  if (video.dataset.loadedSrc !== src) {
    video.src = src;
    video.dataset.loadedSrc = src;
  }
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.autoplay = true;
  video.preload = 'auto';

  if (webmDirect) {
    video.classList.add('direct-alpha');
    canvasEl.classList.add('hidden');
    destroyTitleChromaKeyGL();
  } else {
    video.classList.remove('direct-alpha');
    canvasEl.classList.remove('hidden');
    initTitleChromaKeyGL(canvasEl);
  }

  menuEl.classList.add('fnaf1-title-active');
  stageEl.classList.remove('hidden');
  crtEl.classList.remove('hidden');

  titleScreenVfx.active = true;
  titleScreenVfx.lastNoiseTime = 0;

  const pp = video.play();
  if (pp && typeof pp.catch === 'function') pp.catch(() => { });

  scheduleNextTitleGlitch();
  titleScreenVfx.rafId = requestAnimationFrame(titleScreenLoop);
}

function stopTitleScreenVideo() {
  titleScreenVfx.active = false;
  if (titleScreenVfx.rafId != null) {
    cancelAnimationFrame(titleScreenVfx.rafId);
    titleScreenVfx.rafId = null;
  }
  if (titleScreenVfx.glitchTimer) {
    clearTimeout(titleScreenVfx.glitchTimer);
    titleScreenVfx.glitchTimer = null;
  }
  if (titleScreenVfx.glitchEndTimer) {
    clearTimeout(titleScreenVfx.glitchEndTimer);
    titleScreenVfx.glitchEndTimer = null;
  }

  const menuEl = document.getElementById('menu-screen');
  const stageEl = document.getElementById('title-char-stage');
  const crtEl = document.getElementById('title-crt-overlay');
  const video = document.getElementById('title-char-video');
  const canvasEl = document.getElementById('title-char-canvas');

  if (menuEl) {
    menuEl.classList.remove('fnaf1-title-active', 'title-glitch-active');
  }
  if (stageEl) stageEl.classList.add('hidden');
  if (crtEl) crtEl.classList.add('hidden');
  if (video) {
    video.pause();
    video.classList.remove('direct-alpha');
  }
  if (canvasEl && titleScreenVfx.gl) {
    const gl = titleScreenVfx.gl;
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  destroyTitleChromaKeyGL();
}

function syncTitleScreenVideo() {
  if (typeof state === 'undefined') return;
  const menuEl = document.getElementById('menu-screen');
  const menuVisible = menuEl && !menuEl.classList.contains('hidden');
  if (state.screen === 'MENU' && menuVisible && state.activePreset === 'max471') {
    startTitleScreenVideo();
  } else {
    stopTitleScreenVideo();
  }
}

// Video jumpscare se učitava lijeno tek kad igrač odabere Max471 preset (štedi bandwidth na učitavanju stranice)

async function applyGamePreset(presetKey) {
  const normalized = presetKey === 'max471' ? 'max471' : 'default';

  // Ako prelazimo s Default preseta na Max471, sačuvaj eventualne Custom Creator izmjene igrača
  if (state.activePreset === 'default' && normalized === 'max471') {
    userCustomBackup = charConfigs.map(c => ({
      id: c.id,
      name: c.name,
      cry: c.cry,
      customImg: c.customImg
    }));
  }

  state.activePreset = normalized;

  if (normalized === 'max471') {
    const loaderScreen = document.getElementById('fnab-loading-screen');
    const needSubtleLoader = Boolean(loaderScreen && loaderScreen.classList.contains('is-done'));
    const allCached = MAX471_PRESET_FILES.every(file => {
      const parsed = parsePresetNpcFilename(file);
      return !parsed.targetId || (max471ImageCache[parsed.targetId]?.img?.complete && max471RealisticCache[parsed.targetId]?.complete);
    });
    if (needSubtleLoader && !allCached && window.__FNAB_LOADER__) {
      window.__FNAB_LOADER__.showSubtle('Učitavanje Five Nights At Max471 resursa...');
    } else if (window.__FNAB_LOADER__) {
      window.__FNAB_LOADER__.set(84, 'Učitavanje Max471 likova i tekstura...');
    }
    await preloadMax471Images();
    if (needSubtleLoader && !allCached && window.__FNAB_LOADER__) {
      window.__FNAB_LOADER__.finish('Five Nights At Max471 spreman!');
    }
    MAX471_PRESET_FILES.forEach(file => {
      const { charName, targetId } = parsePresetNpcFilename(file);
      const cfg = charConfigs.find(c => c.id === targetId);
      if (cfg) {
        const cached = max471ImageCache[targetId];
        cfg.name = cached?.name || charName;
        cfg.cry = MAX471_CRIES[targetId] || `${cfg.name.toUpperCase()} TE UHVATIO!`;
        cfg.customImg = cached?.img || null;
        cfg.fullBodyImg = max471RealisticCache[targetId] || null;
      }
    });

    document.title = 'Five Nights At Max471';
    const titleEl = document.getElementById('main-game-title');
    const subEl = document.getElementById('main-game-subtitle');
    if (titleEl) titleEl.textContent = 'Five Nights At Max471';
    if (subEl) subEl.textContent = 'Max471 Edition // Kafana & Studio CCTV';

    const creatorBtn = document.getElementById('btn-custom-creator');
    if (creatorBtn) {
      creatorBtn.disabled = true;
      creatorBtn.textContent = '🎭 VERZIJA: FIVE NIGHTS AT MAX471 (AKTIVNA)';
    }
  } else {
    charConfigs.forEach(c => {
      const saved = userCustomBackup.find(b => b.id === c.id);
      c.name = saved ? saved.name : c.defaultName;
      c.cry = saved ? saved.cry : c.defaultCry;
      c.customImg = saved ? saved.customImg : null;
      c.fullBodyImg = null;
    });

    document.title = 'Five Nights at Balkan: Streamer Edition';
    const titleEl = document.getElementById('main-game-title');
    const subEl = document.getElementById('main-game-subtitle');
    if (titleEl) titleEl.textContent = 'Five Nights at Balkan';
    if (subEl) subEl.textContent = 'Streamer Edition // Kafana & Studio CCTV';

    const creatorBtn = document.getElementById('btn-custom-creator');
    if (creatorBtn) {
      creatorBtn.disabled = false;
      creatorBtn.textContent = '🎭 CUSTOM STREAMER CREATOR (SLIKE/IMENA)';
    }
  }

  const presetBadgeEl = document.getElementById('menu-preset-name');
  if (presetBadgeEl) {
    presetBadgeEl.textContent = normalized === 'max471' ? 'Five Nights At Max471' : 'Klasična / Vlastita';
  }

  const hintFoxy = document.getElementById('hint-foxy-name');
  const hintPuppet = document.getElementById('hint-puppet-name');
  if (hintFoxy) hintFoxy.textContent = getCharById('omco')?.name || 'Omču';
  if (hintPuppet) hintPuppet.textContent = getCharById('puppet')?.name || 'Tajni Donator';
  syncTitleScreenVideo();
}

let state = {
  screen: 'MENU', // MENU, PLAYING, JUMPSCARE, VICTORY, GAMEOVER
  activePreset: 'default', // 'default' | 'max471'
  playerProfile: null, // { id, nickname, preset }
  selectedNight: 1,
  hourDurationSec: 60, // 60 sekundi po satu (6 minuta noć)
  nightTimeElapsed: 0,
  currentHour: 0, // 0 = 12 AM ... 6 = 6 AM

  // Ured i Panorama (širina ureda 1800px na 1280px platnu)
  officeWidth: 1800,
  panX: 260, // Trenutni pomak kamere ureda (0 do 520)
  mouseX: 640,
  mouseY: 360,
  inputMode: 'mouse', // 'mouse' | 'touch'
  pausedForRotate: false, // Pauza kad je mobitel okrenut okomito
  fanAngle: 0,
  posterHonkTimer: 0,

  // Vrata, svjetla i monitor
  leftDoorClosed: false,
  rightDoorClosed: false,
  leftDoorAnim: 0, // 0 = otvoreno, 1 = spuštena roletna
  rightDoorAnim: 0,
  leftLightOn: false,
  rightLightOn: false,
  camOpen: false,
  currentCam: '1A',
  cleanView: false, // Dev Inspektor Soba (zamrznut AI/sat uz prikaz prostorija i dodavanje likova)
  devShowChars: true,
  devShowCctvHud: false,
  devBackup: null,
  spectateMode: false, // Admin Live Spectate način rada (bez lokalnog AI-a/struje)
  spectateTargetPanX: 260,
  spectateBackup: null,
  fakeVideoJumpscareActive: false,
  fakeJumpscareCry: '',

  // Agregat i struja
  power: 100.0,
  usageLevel: 1,
  powerOut: false,
  powerOutTimer: 0,
  powerOutEyesBlink: false,

  // Kazetofon / Donacijska traka (Puppet mehanika na CAM 5)
  tapeCharge: 100.0,
  windingTape: false,

  // Pozicije i stanja likova
  entities: {
    mudja: { loc: '1A', moveTimer: 0, doorWait: 0 },
    baka: { loc: '1A', moveTimer: 0, doorWait: 0 },
    choda: { loc: '1A', moveTimer: 0, doorWait: 0, kitchenNoiseTimer: 0 },
    omco: { stage: 0, progress: 0, sprinting: false, sprintTimer: 0, stepTimer: 0 }, // 0: zavjesa, 1: viri, 2: vani, 3: SPRINT!
    puppet: { released: false, attackTimer: 0 }
  },

  // Efekti tresnje i iskri pri udarcu Foxyja u vrata
  officeShake: 0,
  doorSparks: [],
  doorImpactNotice: '',
  doorImpactNoticeTimer: 0,

  // Jumpscare i završnica
  jumpscareChar: null,
  jumpscareTimer: 0,
  videoJumpscareActive: false,
  endReason: '',
  earnedPay: '125,00 €',

  // Golden Freddy (Zlatni Muđa - autentične FNaF 1 mehanike)
  goldenFreddy: {
    posterActive: false,      // Je li plakat na CAM 2B zamijenjen Zlatnim Muđom
    inOffice: false,          // Sjedi li Zlatni Muđa sklupčan na podu ureda
    timer: 0,                 // Koliko dugo sjedi u uredu (nakon 2.6s -> jumpscare)
    hallucinationTimer: 0,    // Tajmer za "IT'S ME / TO SAM JA" i brze negativne bljeskove
    checkCooldown: 0          // Cooldown između provjera plakata na CAM 2B
  },

  // Noćni intro & animacije monitora
  nightIntroTimer: 0,
  nightIntroMax: 2.4,
  monitorAnim: 0,         // 0.0 = ured, 1.0 = CCTV monitor potpuno podignut
  monitorState: 'CLOSED', // 'CLOSED', 'OPENING', 'OPEN', 'CLOSING'
  camStaticTimer: 0,      // CRT glitch/wipe kad se prebaci kamera
  radarScanY: 0           // Scanline radar na minimapi
};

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

  // Prikazujemo 5 glavnih aktivnih animatronika (Golden Freddy je skriveni misterij)
  charConfigs.filter(ch => ch.id !== 'golden').forEach((ch, index) => {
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
      <label>AI Težina: <b id="cn-val-${index}" style="color:var(--crt-amber);">${ch.aiLevel}</b> / 20</label>
      <input type="range" min="0" max="20" value="${ch.aiLevel}" data-idx="${index}" class="cn-slider">
    `;

    card.querySelector('.preview-slot').appendChild(previewCanvas);
    grid.appendChild(card);
  });

  grid.querySelectorAll('.cn-slider').forEach(sl => {
    sl.addEventListener('input', e => {
      const idx = +e.target.dataset.idx;
      charConfigs[idx].aiLevel = +e.target.value;
      document.getElementById(`cn-val-${idx}`).textContent = charConfigs[idx].aiLevel;
    });
  });
}

// Event Listeneri za Meni
document.querySelectorAll('.night-pill').forEach(pill => {
  pill.addEventListener('click', () => {
    document.querySelectorAll('.night-pill').forEach(p => p.classList.remove('active'));
    pill.classList.add('active');
    state.selectedNight = +pill.dataset.night;
    document.getElementById('btn-start-night').textContent = `▶ POKRENI SMJENU (NOĆ ${state.selectedNight})`;
  });
});

document.getElementById('btn-start-night').addEventListener('click', () => {
  audio.init();
  startNight(state.selectedNight, false);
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

document.getElementById('btn-custom-night').addEventListener('click', () => {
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
  audio.stopPhoneSpeech();
  document.getElementById('phone-box').classList.add('hidden');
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

function startNight(nightNum, isCustomNight = false) {
  stopMax471VideoJumpscare();
  state.selectedNight = nightNum;
  state.nightTimeElapsed = 0;
  state.currentHour = 0;
  state.panX = 260;

  state.leftDoorClosed = false;
  state.rightDoorClosed = false;
  state.leftDoorAnim = 0;
  state.rightDoorAnim = 0;
  state.leftLightOn = false;
  state.rightLightOn = false;
  state.camOpen = false;
  state.currentCam = '1A';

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
    puppet: { released: false, attackTimer: 0 }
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
  document.getElementById('hud-layer').classList.add('hidden');
  document.getElementById('phone-box').classList.add('hidden');
  const callerTitle = document.getElementById('phone-caller-title');
  if (callerTitle) callerTitle.textContent = '☎️ DOLAZNI POZIV: GAZDA WUKS';
  const warnEl = document.getElementById('tape-warning');
  warnEl.textContent = '⚠️ DONACIJSKA TRAKA PRI KRAJU (CAM 5)!';
  warnEl.classList.add('hidden');

  audio.playNightIntroChime(nightNum);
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
  state.screen = 'VICTORY';
  state.camOpen = false;
  state.windingTape = false;
  document.getElementById('hud-layer').classList.add('hidden');
  audio.updateContinuousAudio(false, false, false, false);
  audio.playSixAmChime();

  const bonuses = ['120,00 € + Bon za 10 ćevapa', '150,00 € + Gajba piva', '185,50 € + Novi mikrofon', '240,00 € + Bakšiš od donacija', '500,00 € + Titula Glavnog Moda', '999,99 € + Vlasništvo nad Kafanom'];
  state.earnedPay = bonuses[(state.selectedNight - 1) % bonuses.length];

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
  state.tapeCharge = 100;
  state.goldenFreddy.posterActive = false;
  state.goldenFreddy.inOffice = false;
  state.leftLightOn = false;
  state.rightLightOn = false;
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
      const msg = PHONE_MESSAGES[state.selectedNight] || 'Alo majstore! Custom Night je u tijeku – svi streameri su na maksimumu, nek ti je sa srećom!';
      document.getElementById('phone-text').textContent = msg;
      document.getElementById('phone-box').classList.remove('hidden');
      startPhoneVoice(state.selectedNight >= 1 && state.selectedNight <= 5 ? `night${state.selectedNight}` : 'custom');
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
      const { preCut, attackDur, staticDur } = getMax471Timings();
      const t = state.jumpscareTimer;

      if (t < preCut) {
        max471Vfx.phase = 'PRECUT';
      } else if (t < preCut + attackDur) {
        max471Vfx.phase = 'ATTACK';
        if (!max471Vfx.videoStarted) {
          max471Vfx.videoStarted = true;
          playMax471AttackVideo();
        }
      } else if (t < preCut + attackDur + staticDur) {
        max471Vfx.phase = 'STATIC';
        if (!max471Vfx.staticStarted) {
          max471Vfx.staticStarted = true;
          const vid = document.getElementById('max471-jumpscare-video');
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
    // U Dev Inspektor načinu rada zamrzavamo sat, agregat i AI napade, ali vrtimo Foxy sprint petlju ako je upaljena
    if (state.devShowChars && state.entities.omco.sprinting) {
      state.entities.omco.sprintTimer = (state.entities.omco.sprintTimer + dt) % 2.25;
    }
    return;
  }
  state.nightTimeElapsed += dt;
  state.currentHour = Math.floor(state.nightTimeElapsed / state.hourDurationSec);

  if (state.currentHour >= 6) {
    triggerVictory();
    return;
  }

  // Automatski ugasi telefonski poziv nakon 32 sekunde
  if (state.nightTimeElapsed > 32 && !document.getElementById('phone-box').classList.contains('hidden')) {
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
    state.camOpen = false;
    state.windingTape = false;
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

  updateHUD();
}

function updateHUD() {
  const displayHour = state.currentHour === 0 ? 12 : state.currentHour;
  document.getElementById('hud-clock').textContent = `${String(displayHour).padStart(2, '0')}:00 AM`;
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
  // SREDINA UREDA: ZIDNI REKVIZITI (OGLASNA PLOČA, PRAVILA, SAT) + POSTER
  // --------------------------------------------------------------------------
  // Lijevo od postera: oglasna ploča s bilješkama (x: 555..695, y: 120..248)
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(560, 126, 140, 124);
  ctx.drawImage(getRoomTex('corkboard', 320, 220, paintCorkboard), 555, 120, 140, 124);

  // Desno od postera: Pravila smjene + zidni sat (x: 1105..1245)
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fillRect(1110, 146, 128, 144);
  ctx.drawImage(getRoomTex('office_rules', 200, 230, paintOfficeRulesPoster), 1105, 140, 128, 144);

  // Okrugli zidni sat iznad pravila
  const clkX = 1170, clkY = 98, clkR = 26;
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
  ctx.moveTo(clkX, clkY); ctx.lineTo(clkX, clkY - 14);
  ctx.moveTo(clkX, clkY); ctx.lineTo(clkX + 11, clkY + 4);
  ctx.stroke();
  ctx.strokeStyle = '#cc2222';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(clkX, clkY);
  ctx.lineTo(clkX + Math.cos(secAng) * 18, clkY + Math.sin(secAng) * 18);
  ctx.stroke();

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
    if (state.selectedNight < 5) state.selectedNight++;
    document.querySelectorAll('.night-pill').forEach(p => {
      p.classList.toggle('active', +p.dataset.night === state.selectedNight);
    });
    document.getElementById('btn-start-night').textContent = `▶ POKRENI SMJENU (NOĆ ${state.selectedNight})`;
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
        (worldX >= 1705 && worldX <= 1763 && worldY >= 304 && worldY <= 426)) {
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
});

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

// ----------------------------------------------------------------------------
// 12. FIRESTORE SUSTAV: PRIJAVA (NICKNAME + PIN), PRESETI I LIVE ADMIN TROLL PANEL
// ----------------------------------------------------------------------------
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCM9qLtMN-yue8KYZk5tFchjlTuZWQqodc",
  authDomain: "five-nights-at-balkan.firebaseapp.com",
  projectId: "five-nights-at-balkan",
  storageBucket: "five-nights-at-balkan.firebasestorage.app",
  messagingSenderId: "788153210848",
  appId: "1:788153210848:web:362e537af6589a28b37d85"
};

// Dvostruki SHA-256 lockHash za početnu tajnu admin šifru (ključ nikad nije zapisan u kodu)
const INITIAL_ADMIN_LOCK_HASH = 'ae876c12a89a6bc9e926b8c33c9ba77b1cb4a1509940364340d4e2f62e6830fd';

// Deterministički SHA-256 u čistom JS-u (radi i na https://, localhost, LAN http:// i file://)
function sha256Hex(asciiInput) {
  const bytes = new TextEncoder().encode(String(asciiInput));
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  let H0 = 0x6a09e667, H1 = 0xbb67ae85, H2 = 0x3c6ef372, H3 = 0xa54ff53a;
  let H4 = 0x510e527f, H5 = 0x9b05688c, H6 = 0x1f83d9ab, H7 = 0x5be0cd19;

  const bitLen = bytes.length * 8;
  const totalLen = (((bytes.length + 9 + 63) >> 6) << 6);
  const padded = new Uint8Array(totalLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(totalLen - 8, Math.floor(bitLen / 0x100000000), false);
  dv.setUint32(totalLen - 4, bitLen >>> 0, false);

  const W = new Int32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));

  for (let off = 0; off < totalLen; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = dv.getInt32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
    }

    let a = H0, b = H1, c = H2, d = H3, e = H4, f = H5, g = H6, h = H7;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ ((~e) & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) | 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;

      h = g; g = f; f = e;
      e = (d + temp1) | 0;
      d = c; c = b; b = a;
      a = (temp1 + temp2) | 0;
    }
    H0 = (H0 + a) | 0; H1 = (H1 + b) | 0; H2 = (H2 + c) | 0; H3 = (H3 + d) | 0;
    H4 = (H4 + e) | 0; H5 = (H5 + f) | 0; H6 = (H6 + g) | 0; H7 = (H7 + h) | 0;
  }

  return [H0, H1, H2, H3, H4, H5, H6, H7]
    .map(v => (v >>> 0).toString(16).padStart(8, '0'))
    .join('');
}

function normalizePlayerId(nickname) {
  return nickname
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9čćžšđ_-]/gi, '')
    .slice(0, 28) || 'igrac';
}

const fbCtx = {
  ready: false,
  db: null,
  fns: null,
  initPromise: null,
  playerCmdUnsub: null,
  adminPlayersUnsub: null,
  wuksStatusUnsub: null,
  wuksFreshnessTimer: null,
  wuksStatusData: null,
  executedCmdIds: new Set(),
  sessionStartMs: Date.now(),
  lastSyncedSnapshot: '',
  heartbeatTimer: null,
  adminUnlocked: false,
  adminWriteKey: null,
  adminChatEnabled: true,
  adminPlayersCache: [],
  adminChatHistory: {}, // playerId -> [{ id, from: 'admin', text, sentAtMs }]
  adminReadChatMs: {},  // playerId -> zadnje pročitano vrijeme poruke igrača
  adminSeenMsgIds: new Set(),
  adminSeenAnswerIds: new Set(),
  adminActivityLog: [],
  adminLogFilter: 'all',
  adminIncomingToastPlayerId: null,
  adminIncomingToastTimer: null,
  spectatingTargetId: null,
  spectatingUntilMs: 0,
  spectateLeaseTimer: null,
  playerSpectateStreamTimer: null,
  lastSpectateFrameHash: '',
  lastSpectateFrameSentMs: 0,
  playerChatLog: [],    // [{ id, from: 'player'|'admin', text, sentAtMs }]
  playerChatUnread: 0,
  playerChatOpen: false,
  playerChatLastSentMs: 0,
  playerChatToastTimer: null,
  selectedTargetId: null, // playerId ili '__ALL_ONLINE__'
  uploadedJumpImgDataUrl: null
};

function isCurrentUserWuks() {
  return Boolean(state.playerProfile && state.playerProfile.id === 'wuks');
}

function updateFirestoreStatusUI(status, detailMsg = '') {
  const dot = document.getElementById('firestore-status-dot');
  const banner = document.getElementById('entry-firestore-banner');

  if (status === 'connected') {
    if (dot) {
      dot.classList.remove('offline');
      dot.classList.add('connected');
      dot.title = 'Konekcija aktivna';
    }
    if (banner) {
      banner.className = 'firestore-diag-banner is-ok';
      banner.textContent = detailMsg || '🟢 Konekcija aktivna';
    }
  } else if (status === 'permission-denied') {
    if (dot) {
      dot.classList.remove('connected');
      dot.classList.add('offline');
      dot.title = 'Pristup poslužitelju odbijen';
    }
    if (banner) {
      banner.className = 'firestore-diag-banner is-blocked';
      banner.textContent = '🔴 Konekcija odbijena (sigurnosna pravila poslužitelja nisu ažurirana).';
    }
  } else {
    if (dot) {
      dot.classList.remove('connected');
      dot.classList.add('offline');
      dot.title = 'Konekcija nije aktivna';
    }
    if (banner) {
      banner.className = 'firestore-diag-banner is-blocked';
      banner.textContent = detailMsg || '🟠 Konekcija nije aktivna — provjeri internet vezu.';
    }
  }
}

async function probeFirestorePermissions() {
  if (!fbCtx.db || !fbCtx.fns) return false;
  try {
    const { doc, getDoc } = fbCtx.fns;
    await getDoc(doc(fbCtx.db, 'config', 'admin'));
    fbCtx.ready = true;
    updateFirestoreStatusUI('connected');
    if (state.playerProfile) {
      if (!fbCtx.playerCmdUnsub) subscribeToPlayerCommands(state.playerProfile.id);
      if (typeof window.syncAdminChatPresenceHooks === 'function' && !fbCtx.wuksStatusUnsub && !fbCtx.adminPlayersUnsub) {
        window.syncAdminChatPresenceHooks();
      }
    }
    return true;
  } catch (err) {
    if (err && (err.code === 'permission-denied' || String(err.message || '').includes('Missing or insufficient permissions'))) {
      fbCtx.ready = true;
      updateFirestoreStatusUI('permission-denied');
      return false;
    }
    return fbCtx.ready;
  }
}

async function initFirestoreConnection() {
  if (fbCtx.db && fbCtx.fns) {
    await probeFirestorePermissions();
    return fbCtx.ready;
  }
  if (fbCtx.initPromise) return fbCtx.initPromise;

  fbCtx.initPromise = (async () => {
    try {
      if (window.__FNAB_FIREBASE__ && window.__FNAB_FIREBASE__.db) {
        fbCtx.db = window.__FNAB_FIREBASE__.db;
        fbCtx.fns = window.__FNAB_FIREBASE__.fns;
        fbCtx.ready = true;
        await probeFirestorePermissions();
        return true;
      }

      const [appMod, fsMod] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js')
      ]);
      const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(FIREBASE_CONFIG);
      const isFileProtocol = window.location.protocol === 'file:';
      let db;
      try {
        db = fsMod.initializeFirestore(app, {
          experimentalAutoDetectLongPolling: true,
          ...(isFileProtocol ? { experimentalForceLongPolling: true } : {})
        });
      } catch (_) {
        db = fsMod.getFirestore(app);
      }
      fbCtx.db = db;
      fbCtx.fns = fsMod;
      fbCtx.ready = true;
      await probeFirestorePermissions();
      return true;
    } catch (err) {
      fbCtx.ready = false;
      updateFirestoreStatusUI('offline', '🟠 Konekcija trenutno nije aktivna.');
      return false;
    } finally {
      fbCtx.initPromise = null;
    }
  })();
  return fbCtx.initPromise;
}

// Atomski kriptografski potpisani upis vlastitog profila (svaki igrač može pisati isključivo u svoj dokument)
async function writeOwnPlayerDoc(playerId, playerWriteKey, dataObj, merge = true) {
  if (!fbCtx.ready || !fbCtx.db || !playerWriteKey) return;
  const { writeBatch, doc } = fbCtx.fns;
  const batch = writeBatch(fbCtx.db);
  const seq = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  batch.set(doc(fbCtx.db, 'player_auth', playerId), {
    key: playerWriteKey,
    seq
  });
  batch.set(doc(fbCtx.db, 'players', playerId), dataObj, merge ? { merge: true } : {});
  await batch.commit();
}

function isPlayerCurrentlyOnline(pData) {
  if (!pData || pData.online === false) return false;
  const lastMs = pData.lastSeenMs || 0;
  return (Date.now() - lastMs) < 45000;
}

async function syncPlayerTelemetry(force = false) {
  if (!state.playerProfile || !state.playerProfile.playerWriteKey || !fbCtx.ready || !fbCtx.db) return;
  if (state.spectateMode) return;
  const snapObj = {
    screen: state.screen,
    preset: state.activePreset,
    selectedNight: state.selectedNight,
    currentHour: state.currentHour,
    power: Math.ceil(state.power),
    camOpen: !!state.camOpen,
    ...(isCurrentUserWuks() ? {
      adminChatEnabled: fbCtx.adminChatEnabled,
      spectatingTargetId: fbCtx.spectatingTargetId || null,
      spectatingUntilMs: fbCtx.spectatingUntilMs || 0
    } : {})
  };
  const snapKey = JSON.stringify(snapObj);
  if (!force && snapKey === fbCtx.lastSyncedSnapshot) return;
  fbCtx.lastSyncedSnapshot = snapKey;

  try {
    const { serverTimestamp } = fbCtx.fns;
    await writeOwnPlayerDoc(state.playerProfile.id, state.playerProfile.playerWriteKey, {
      nickname: state.playerProfile.nickname,
      lockHash: state.playerProfile.lockHash,
      ...snapObj,
      online: true,
      lastSeenMs: Date.now(),
      lastSeen: serverTimestamp()
    }, true);
  } catch (_) { }
}

function startPlayerTelemetryLoop() {
  if (fbCtx.heartbeatTimer) clearInterval(fbCtx.heartbeatTimer);
  fbCtx.heartbeatTimer = setInterval(() => {
    syncPlayerTelemetry(true);
  }, 20000);
}

window.addEventListener('pagehide', () => {
  if (fbCtx.playerSpectateStreamTimer) {
    clearInterval(fbCtx.playerSpectateStreamTimer);
    fbCtx.playerSpectateStreamTimer = null;
  }
  if (state.playerProfile && state.playerProfile.playerWriteKey && fbCtx.ready && fbCtx.db) {
    writeOwnPlayerDoc(state.playerProfile.id, state.playerProfile.playerWriteKey, {
      lockHash: state.playerProfile.lockHash,
      online: false,
      lastSeenMs: Date.now(),
      ...(isCurrentUserWuks() ? { spectatingTargetId: null, spectatingUntilMs: 0 } : {})
    }, true).catch(() => { });
  }
});

function subscribeToPlayerCommands(playerId) {
  if (fbCtx.playerCmdUnsub) {
    fbCtx.playerCmdUnsub();
    fbCtx.playerCmdUnsub = null;
  }
  if (!fbCtx.ready || !fbCtx.db) return;

  const { collection, onSnapshot, deleteDoc } = fbCtx.fns;
  const cmdCol = collection(fbCtx.db, 'players', playerId, 'commands');

  fbCtx.playerCmdUnsub = onSnapshot(cmdCol, snapshot => {
    snapshot.docChanges().forEach(change => {
      if (change.type !== 'added') return;
      const cmdDoc = change.doc;
      if (fbCtx.executedCmdIds.has(cmdDoc.id)) return;
      fbCtx.executedCmdIds.add(cmdDoc.id);

      const data = cmdDoc.data() || {};
      const ageMs = Date.now() - (data.sentAtMs || 0);

      // Izbriši komandu iz subkolekcije odmah da se nikad ne ponovi pri refreshu
      deleteDoc(cmdDoc.ref).catch(() => { });

      // Izvrši samo svježe komande (poslane unutar zadnjih 60s ili nakon prijave)
      if (ageMs < 60000 || (data.sentAtMs || 0) >= fbCtx.sessionStartMs - 5000) {
        executeIncomingTrollCommand(data);
      }
    });
  }, () => { });
}

// ----------------------------------------------------------------------------
// IZVRŠAVANJE LIVE TROLL KOMANDI NA KLIJENTU IGRAČA
// ----------------------------------------------------------------------------
const trollTimers = {
  banner: null,
  camHack: null,
  fakeCrash: null,
  flip: null,
  drunk: null,
  crazyDoors: null,
  fakeBlackout: null,
  fakeJsAnim: null,
  fakeVideoRaf: null
};

function resolveMax471JumpscareSrc(charId = 'mudja', explicitSrc = null) {
  return explicitSrc || MAX471_JUMPSCARE_VIDEOS[charId] || MAX471_JUMPSCARE_CONFIG.videoSrc;
}

function waitForVideoReady(video, maxWaitMs = 750) {
  return new Promise(resolve => {
    if (!video || video.readyState >= 2) return resolve(true);
    let done = false;
    const finish = ok => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('canplay', onReady);
      video.removeEventListener('error', onErr);
      resolve(ok);
    };
    const onReady = () => finish(true);
    const onErr = () => finish(false);
    video.addEventListener('loadeddata', onReady, { once: true });
    video.addEventListener('canplay', onReady, { once: true });
    video.addEventListener('error', onErr, { once: true });
    const timer = setTimeout(() => finish(video.readyState >= 2), maxWaitMs);
  });
}

function showTrollBanner(message, style = 'horror', durationSec = 6, tagText = '⚠️ PORUKA ADMINA (WUKS)') {
  const banner = document.getElementById('troll-text-banner');
  const tagEl = document.getElementById('troll-banner-tag');
  const msgEl = document.getElementById('troll-banner-msg');
  if (!banner || !msgEl) return;

  banner.classList.remove('hidden', 'style-gold', 'style-terminal', 'style-subliminal');
  if (style === 'gold') banner.classList.add('style-gold');
  else if (style === 'terminal') banner.classList.add('style-terminal');
  else if (style === 'subliminal') banner.classList.add('style-subliminal');

  if (tagEl) tagEl.textContent = tagText;
  msgEl.textContent = String(message || 'GLEDAM TE...');

  audio.init();
  if (style === 'gold') audio.playCamBlip();
  else if (style === 'terminal') audio.playCamStaticBurst();
  else audio.playWindowStinger();

  if (trollTimers.banner) clearTimeout(trollTimers.banner);
  trollTimers.banner = setTimeout(() => {
    banner.classList.add('hidden');
  }, Math.max(1.5, Math.min(20, Number(durationSec) || 6)) * 1000);
}

function loadSafeCustomTrollImage(src) {
  return new Promise(resolve => {
    if (!src || typeof src !== 'string') return resolve(null);
    const trimmed = src.trim();
    if (!/^(https?:\/\/|data:image\/)/i.test(trimmed)) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => {
      const fallbackImg = new Image();
      fallbackImg.onload = () => resolve(fallbackImg);
      fallbackImg.onerror = () => resolve(null);
      fallbackImg.src = trimmed;
    };
    img.src = trimmed;
  });
}

async function runFakeTrollJumpscare(payload = {}) {
  const wrap = document.getElementById('troll-fake-jumpscare');
  const jsCanvas = document.getElementById('trollJumpscareCanvas');
  if (!wrap || !jsCanvas) return;

  const baseChar = getCharById(payload.charId || 'mudja') || getCharById('mudja');
  let customImg = baseChar.customImg;
  const imgSrc = payload.customImgSrc || payload.imageUrl || '';
  if (imgSrc) {
    const loaded = await loadSafeCustomTrollImage(imgSrc);
    if (loaded) customImg = loaded;
  }

  const fakeChar = {
    ...baseChar,
    cry: (payload.cry && String(payload.cry).trim()) ? String(payload.cry).trim() : baseChar.cry,
    customImg
  };

  audio.init();
  if (fakeChar.id === 'golden') audio.playGoldenJumpscareScream();
  else audio.playJumpscareScream(fakeChar.pitch || 420);

  wrap.classList.remove('hidden');
  const g = jsCanvas.getContext('2d');
  const startMs = performance.now();
  const durationSec = 1.85;

  if (trollTimers.fakeJsAnim) cancelAnimationFrame(trollTimers.fakeJsAnim);

  const step = (now) => {
    const t = (now - startMs) / 1000;
    if (t >= durationSec) {
      wrap.classList.add('hidden');
      g.clearRect(0, 0, jsCanvas.width, jsCanvas.height);
      return;
    }

    const W = jsCanvas.width;
    const H = jsCanvas.height;
    const flashCycle = Math.floor(t * 34) % 4;
    const colors = ['#050000', '#2d0004', '#000000', '#550008'];
    g.fillStyle = Math.sin(t * 50) > 0.94 ? '#ffffff' : colors[flashCycle];
    g.fillRect(0, 0, W, H);

    for (let i = 0; i < 32; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255, 30, 30, 0.28)' : 'rgba(255, 255, 255, 0.18)';
      g.fillRect(0, Math.random() * H, W, Math.random() * 4 + 1);
    }

    const lunge = 1.15 + Math.min(1.25, t * 1.75);
    const shakeIntensity = 38 + t * 24;
    const shakeX = (Math.random() - 0.5) * shakeIntensity;
    const shakeY = (Math.random() - 0.5) * shakeIntensity;
    const headAngle = Math.sin(t * 40) * 0.22;
    const jawDrop = Math.abs(Math.sin(t * 34)) * 36;
    const cx = W / 2 + shakeX;
    const cy = H / 2 + shakeY - 15;
    const baseRadius = 140 * lunge;

    g.save();
    g.globalAlpha = 0.38;
    drawJumpscareFace(g, fakeChar, cx - 18, cy, baseRadius, jawDrop, headAngle, '#ff1111');
    drawJumpscareFace(g, fakeChar, cx + 18, cy, baseRadius, jawDrop, headAngle, '#00ffff');
    g.restore();

    drawJumpscareFace(g, fakeChar, cx, cy, baseRadius, jawDrop, headAngle, null);

    g.fillStyle = '#ff2222';
    g.font = 'bold 34px Courier New';
    g.textAlign = 'center';
    g.shadowColor = '#000';
    g.shadowBlur = 10;
    g.fillText(`"${fakeChar.cry}"`, W / 2 + shakeX * 0.3, H - 55);
    g.shadowBlur = 0;

    trollTimers.fakeJsAnim = requestAnimationFrame(step);
  };

  trollTimers.fakeJsAnim = requestAnimationFrame(step);
}

async function runLethalTrollJumpscare(payload = {}) {
  const baseChar = getCharById(payload.charId || 'mudja') || getCharById('mudja');
  const hasCustomOverrideImg = Boolean(payload.customImgSrc && String(payload.customImgSrc).trim());
  let customImg = baseChar.customImg;
  if (hasCustomOverrideImg) {
    const loaded = await loadSafeCustomTrollImage(payload.customImgSrc);
    if (loaded) customImg = loaded;
  }

  const customCry = (payload.cry && String(payload.cry).trim()) ? String(payload.cry).trim() : baseChar.cry;

  // Ako igrač nije u aktivnoj noći (npr. u meniju je), zatvori meni i pokreni pravi jumpscare u Game Over!
  stopTitleScreenVideo();
  document.getElementById('menu-screen')?.classList.add('hidden');
  document.getElementById('creator-modal')?.classList.add('hidden');
  document.getElementById('custom-night-modal')?.classList.add('hidden');
  document.getElementById('hud-layer')?.classList.add('hidden');

  state.screen = 'JUMPSCARE';
  state.camOpen = false;
  state.windingTape = false;
  state.jumpscareChar = {
    ...baseChar,
    cry: customCry,
    customImg
  };
  state.jumpscareTimer = 0;
  state.endReason = `TROLL JUMPSCARE OD ADMINA: "${customCry}"`;

  audio.init();
  audio.updateContinuousAudio(false, false, false, false);
  stopMax471VideoJumpscare();

  if (state.activePreset === 'max471' && !hasCustomOverrideImg && isMax471VideoJumpscare(baseChar.id)) {
    const video = document.getElementById('max471-jumpscare-video');
    const targetSrc = resolveMax471JumpscareSrc(baseChar.id, payload.videoSrc || null);
    if (video && targetSrc && video.dataset.loadedSrc !== targetSrc) {
      video.preload = 'auto';
      video.src = targetSrc;
      video.dataset.loadedSrc = targetSrc;
      try { video.load(); } catch (_) { }
    }
    await waitForVideoReady(video, 700);
    if (startMax471VideoJumpscare(state.jumpscareChar)) {
      return;
    }
  }

  if (baseChar.id === 'golden' && !hasCustomOverrideImg) audio.playGoldenJumpscareScream();
  else audio.playJumpscareScream(baseChar.pitch || 420);
}

async function triggerFakeJumpscare(payload = {}) {
  const charId = payload.charId || 'mudja';
  const cfg = getCharById(charId) || getCharById('mudja');
  const cryText = (payload.cry && String(payload.cry).trim()) ? String(payload.cry).trim() : '';
  const customImgUrl = (payload.customImgSrc || payload.imageUrl || '').trim();

  // Za Five Nights At Max471 preset (bez custom slike): koristi nove WebM video animacije!
  if (state.activePreset === 'max471' && !customImgUrl && isMax471VideoJumpscare(charId)) {
    const video = document.getElementById('max471-jumpscare-video');
    const targetSrc = resolveMax471JumpscareSrc(charId, payload.videoSrc || null);
    if (video && targetSrc && video.dataset.loadedSrc !== targetSrc) {
      video.preload = 'auto';
      video.src = targetSrc;
      video.dataset.loadedSrc = targetSrc;
      try { video.load(); } catch (_) { }
    }

    await waitForVideoReady(video, 800);

    if (trollTimers.fakeVideoRaf) {
      cancelAnimationFrame(trollTimers.fakeVideoRaf);
      trollTimers.fakeVideoRaf = null;
    }
    stopMax471VideoJumpscare();

    const prevScreen = state.screen;
    const prevTimer = state.jumpscareTimer;
    const prevChar = state.jumpscareChar;
    const menuWasVisible = !document.getElementById('menu-screen')?.classList.contains('hidden');

    state.jumpscareChar = { ...cfg, cry: cryText || cfg?.cry || '' };
    state.jumpscareTimer = 0;
    state.fakeVideoJumpscareActive = true;
    state.fakeJumpscareCry = cryText;

    if (startMax471VideoJumpscare(state.jumpscareChar)) {
      const { preCut, attackDur, staticDur } = getMax471Timings();
      const totalMs = (preCut + attackDur + staticDur) * 1000;
      const startMs = performance.now();

      const fakeLoop = (nowMs) => {
        if (!state.fakeVideoJumpscareActive) return;
        const elapsedSec = (nowMs - startMs) / 1000;
        state.jumpscareTimer = elapsedSec;

        if (elapsedSec < preCut) {
          max471Vfx.phase = 'PRECUT';
        } else if (elapsedSec < preCut + attackDur) {
          max471Vfx.phase = 'ATTACK';
          if (!max471Vfx.videoStarted) {
            max471Vfx.videoStarted = true;
            playMax471AttackVideo();
          }
        } else if (elapsedSec < preCut + attackDur + staticDur) {
          max471Vfx.phase = 'STATIC';
          if (!max471Vfx.staticStarted) {
            max471Vfx.staticStarted = true;
            const vid = document.getElementById('max471-jumpscare-video');
            if (vid) vid.pause();
            audio.playStaticCutSound(staticDur);
          }
        }

        renderMax471JumpscareRoom(ctx);
        renderMax471JumpscareVfx();

        // Ako je admin upisao custom krik za fake jumpscare, ispiši ga preko VFX canvasa u fazi napada
        if (cryText && max471Vfx.phase === 'ATTACK') {
          const vfxCanvas = document.getElementById('max471-jumpscare-vfx');
          const vCtx = vfxCanvas?.getContext('2d');
          if (vCtx) {
            vCtx.save();
            vCtx.fillStyle = '#ff2a2a';
            vCtx.font = 'bold 24px Courier New';
            vCtx.textAlign = 'center';
            vCtx.shadowColor = '#000';
            vCtx.shadowBlur = 8;
            vCtx.fillText(`"${cryText}"`, vfxCanvas.width / 2, vfxCanvas.height - 26);
            vCtx.restore();
          }
        }

        if (nowMs - startMs < totalMs) {
          trollTimers.fakeVideoRaf = requestAnimationFrame(fakeLoop);
        } else {
          trollTimers.fakeVideoRaf = null;
          state.fakeVideoJumpscareActive = false;
          state.fakeJumpscareCry = '';
          stopMax471VideoJumpscare();
          state.screen = prevScreen;
          state.jumpscareTimer = prevTimer;
          state.jumpscareChar = prevChar;
          if (prevScreen === 'PLAYING' && !state.cleanView && !state.spectateMode) {
            document.getElementById('hud-layer')?.classList.remove('hidden');
          }
          if (menuWasVisible && prevScreen === 'MENU') {
            document.getElementById('menu-screen')?.classList.remove('hidden');
          }
        }
      };

      trollTimers.fakeVideoRaf = requestAnimationFrame(fakeLoop);
      return;
    }
    state.fakeVideoJumpscareActive = false;
  }

  // Default preset ili kad je admin poslao vlastitu sliku -> legacy canvas fake jumpscare
  runFakeTrollJumpscare({
    charId,
    cry: cryText || cfg?.cry || 'TO JE KRAJ!',
    customImgSrc: customImgUrl
  });
}

window.triggerFakeJumpscare = triggerFakeJumpscare;

function executeIncomingTrollCommand(cmd) {
  if (!cmd || !cmd.type) return;
  const p = cmd.payload || {};
  audio.init();

  switch (cmd.type) {
    case 'admin_chat_reply': {
      if (typeof window.receiveAdminChatReply === 'function') {
        window.receiveAdminChatReply(p);
      }
      break;
    }

    case 'custom_text': {
      const sender = (p.caller || p.callerName || p.sender || 'WUKS').toString().trim().toUpperCase();
      const tagMap = {
        horror: `🚨 PORUKA IZ MRAKA // ${sender}`,
        gold: `💰 DONACIJA UŽIVO // ${sender} ALERT`,
        terminal: `💻 SYSTEM OVERRIDE // ${sender}`,
        subliminal: `👁️ TO SAM JA // ${sender}`
      };
      showTrollBanner(
        p.text || 'PAZI IZA SEBE!',
        p.style || 'horror',
        p.duration || 7,
        tagMap[p.style] || tagMap.horror
      );
      break;
    }

    case 'phone_call': {
      const hud = document.getElementById('hud-layer');
      const phoneBox = document.getElementById('phone-box');
      const callerEl = document.getElementById('phone-caller-title');
      const textEl = document.getElementById('phone-text');
      if (hud && state.screen === 'PLAYING') hud.classList.remove('hidden');
      if (phoneBox && textEl) {
        if (callerEl) callerEl.textContent = `☎️ DOLAZNI POZIV: ${(p.caller || 'WUKS').toUpperCase()}`;
        textEl.textContent = String(p.text || 'Alo majstore, Wuks ovdje! Netko ti stoji ispred vrata...');
        phoneBox.classList.remove('hidden');
        startPhoneVoice(p.voiceKey || 'admin_call');
      } else {
        showTrollBanner(p.text || 'Alo majstore, Wuks zove!', 'terminal', 7, `☎️ POZIV: ${(p.caller || 'WUKS').toUpperCase()}`);
      }
      break;
    }

    case 'switch_preset': {
      const targetPreset = p.preset === 'max471' ? 'max471' : 'default';
      (async () => {
        await applyGamePreset(targetPreset);
        if (state.playerProfile) {
          state.playerProfile.preset = targetPreset;
          saveAuthSession({
            id: state.playerProfile.id,
            nickname: state.playerProfile.nickname,
            playerWriteKey: state.playerProfile.playerWriteKey,
            lockHash: state.playerProfile.lockHash,
            preset: targetPreset
          });
          syncPlayerTelemetry(true);
        }
        const label = targetPreset === 'max471' ? 'FIVE NIGHTS AT MAX471 🔥' : 'FIVE NIGHTS AT BALKAN (KLASIČNA)';
        showTrollBanner(
          `ADMIN WUKS TE PREBACIO NA VERZIJU: ${label}!`,
          targetPreset === 'max471' ? 'gold' : 'terminal',
          5.5,
          '🎭 PROMJENA VERZIJE IGRE'
        );
      })();
      break;
    }

    case 'custom_question_call': {
      triggerCustomQuestionCallEvent(p);
      break;
    }

    case 'fake_jumpscare': {
      const charId = p.charId || 'mudja';
      if (typeof window.triggerFakeJumpscare === 'function') {
        window.triggerFakeJumpscare({
          charId,
          cry: p.cry,
          customImgSrc: p.customImgSrc || p.imageUrl || ''
        });
      } else if (typeof runFakeTrollJumpscare === 'function') {
        runFakeTrollJumpscare(p);
      }
      break;
    }

    case 'lethal_jumpscare':
      runLethalTrollJumpscare(p);
      break;

    case 'quick_troll': {
      const action = p.action;
      const wrapper = document.getElementById('game-wrapper');

      if (action === 'fake_sprint') {
        audio.playFoxySprintCry();
        audio.playFootsteps(true);
        setTimeout(() => {
          audio.playDoorBang();
          state.officeShake = 1.25;
          state.doorImpactNoticeTimer = 3.0;
          state.doorImpactNotice = `⚡ NETKO LUPA PO LIJEVIM VRATIMA!`;
          if (typeof spawnDoorSparks === 'function') spawnDoorSparks(230, 320, 34);
        }, 1250);

      } else if (action === 'fake_blackout') {
        if (state.screen === 'PLAYING' && !state.powerOut) {
          const prevLeft = state.leftDoorClosed;
          const prevRight = state.rightDoorClosed;
          state.powerOut = true;
          state.powerOutTimer = 0;
          state.camOpen = false;
          state.monitorAnim = 0;
          state.monitorState = 'CLOSED';
          audio.playPowerDownAndToreador();
          if (trollTimers.fakeBlackout) clearTimeout(trollTimers.fakeBlackout);
          trollTimers.fakeBlackout = setTimeout(() => {
            if (state.screen === 'PLAYING' && state.power > 0) {
              state.powerOut = false;
              state.powerOutTimer = 0;
              state.leftDoorClosed = prevLeft;
              state.rightDoorClosed = prevRight;
              audio.stopToreador();
              showTrollBanner('STRUJA VRAĆENA — SAMO ŠALA! ⚡', 'gold', 3, '🔌 AGREGAT RESTARTAN');
            }
          }, 5000);
        } else {
          showTrollBanner('⚡ KRATKI SPOJ U AGREGATU!', 'horror', 4);
        }

      } else if (action === 'crazy_doors') {
        if (trollTimers.crazyDoors) clearInterval(trollTimers.crazyDoors);
        let ticks = 0;
        trollTimers.crazyDoors = setInterval(() => {
          ticks++;
          if (state.screen === 'PLAYING' && !state.powerOut) {
            state.leftDoorClosed = !state.leftDoorClosed;
            state.rightDoorClosed = ticks % 2 === 0 ? !state.rightDoorClosed : state.leftDoorClosed;
            audio.playDoorSlam(state.leftDoorClosed);
          } else {
            audio.playDoorSlam(ticks % 2 === 0);
          }
          if (ticks >= 11) {
            clearInterval(trollTimers.crazyDoors);
            trollTimers.crazyDoors = null;
          }
        }, 440);

      } else if (action === 'open_doors') {
        state.leftDoorClosed = false;
        state.rightDoorClosed = false;
        audio.playDoorSlam(false);
        showTrollBanner('🔓 ADMIN TI JE OTVORIO OBJE ROLETNE!', 'horror', 4);

      } else if (action === 'flip_screen') {
        if (wrapper) {
          wrapper.classList.add('troll-flipped');
          audio.playWindowStinger();
          if (trollTimers.flip) clearTimeout(trollTimers.flip);
          trollTimers.flip = setTimeout(() => wrapper.classList.remove('troll-flipped'), 8000);
        }

      } else if (action === 'drunk_mode') {
        if (wrapper) {
          wrapper.classList.add('troll-drunk');
          showTrollBanner('🥴 PREVIŠE RAKIJE U ŠPAJZI (10s)!', 'gold', 3.5);
          if (trollTimers.drunk) clearTimeout(trollTimers.drunk);
          trollTimers.drunk = setTimeout(() => wrapper.classList.remove('troll-drunk'), 10000);
        }

      } else if (action === 'cam_hack') {
        const hackEl = document.getElementById('troll-cam-hack');
        if (hackEl) {
          hackEl.classList.remove('hidden');
          audio.playCamStaticBurst();
          if (trollTimers.camHack) clearTimeout(trollTimers.camHack);
          trollTimers.camHack = setTimeout(() => hackEl.classList.add('hidden'), 6000);
        }

      } else if (action === 'spawn_golden') {
        if (state.screen === 'PLAYING') {
          state.camOpen = false;
          state.monitorAnim = 0;
          state.monitorState = 'CLOSED';
          state.goldenFreddy.posterActive = false;
          state.goldenFreddy.inOffice = true;
          state.goldenFreddy.timer = 0;
          audio.playGoldenLaugh();
        } else {
          runFakeTrollJumpscare({ charId: 'golden' });
        }

      } else if (action === 'drain_tape') {
        if (state.screen === 'PLAYING') {
          state.tapeCharge = Math.min(state.tapeCharge, 15);
          document.getElementById('tape-warning')?.classList.remove('hidden');
          audio.playWindowStinger();
          showTrollBanner('📼 KAZETOFON NA CAM 5 JE SKORO PRAZAN (15%)!', 'horror', 4);
        }

      } else if (action === 'honk_spam') {
        for (let i = 0; i < 10; i++) {
          setTimeout(() => audio.playHonk(), i * 210);
        }

      } else if (action === 'power_minus') {
        if (state.screen === 'PLAYING') {
          state.power = Math.max(3, state.power - 25);
          updateHUD();
          showTrollBanner('🪫 AGREGAT IZGUBIO -25% STRUJE!', 'horror', 4);
        }

      } else if (action === 'power_1pct') {
        if (state.screen === 'PLAYING') {
          state.power = 1.4;
          updateHUD();
          showTrollBanner('⚡ KRITIČNO: STRUJA AGREGATA NA 1%!', 'horror', 4.5);
        }

      } else if (action === 'power_plus') {
        if (state.screen === 'PLAYING') {
          state.power = Math.min(100, state.power + 25);
          updateHUD();
          showTrollBanner('🔋 DONACIJA OD WUKSA: +25% STRUJE!', 'terminal', 4.5, '⚡ BONUS ENERGIJA');
        }

      } else if (action === 'fake_crash') {
        const crashEl = document.getElementById('troll-fake-crash');
        if (crashEl) {
          crashEl.classList.remove('hidden');
          audio.playCamStaticBurst();
          if (trollTimers.fakeCrash) clearTimeout(trollTimers.fakeCrash);
          trollTimers.fakeCrash = setTimeout(() => {
            crashEl.classList.add('hidden');
            showTrollBanner('SAMO ŠALA OD WUKSA — IGRAJ DALJE! 😂', 'gold', 3.5);
          }, 4000);
        }

      } else if (action === 'instant_win') {
        if (state.screen === 'PLAYING') {
          triggerVictory();
        } else {
          showTrollBanner('🏆 WUKS TI ŠALJE ČESTITKU!', 'gold', 4);
        }

      } else if (action === 'wuks_jaroslava_call') {
        triggerWuksJaroslavaCallEvent(false);
      }
      break;
    }
  }
}

let activeQuestionCallConfig = null;

function openQuestionCallModal(cfg) {
  const modal = document.getElementById('wuks-call-event');
  const titleEl = document.getElementById('wuks-call-title');
  const msgEl = document.getElementById('wuks-call-msg');
  const btn1 = document.getElementById('btn-wuks-call-yes');
  const btn2 = document.getElementById('btn-wuks-call-no');
  if (!modal) return;

  activeQuestionCallConfig = {
    id: cfg.id || `q_${Date.now()}`,
    title: cfg.title || '☎️ JAVI SE WUKSU NA TELEFON',
    question: cfg.question || 'Dali je Jaroslava trudna?',
    opt1: cfg.opt1 || '✅ DA',
    opt2: cfg.opt2 || '❌ NE',
    correct: cfg.correct || '1', // '1' | '2' | 'both' | 'none'
    reward: cfg.reward || 'power_15', // 'power_15' | 'power_25' | 'none'
    penalty: cfg.penalty || 'power_15', // 'power_15' | 'power_25' | 'fake_js' | 'none'
    voiceKey: cfg.voiceKey || 'admin_call'
  };

  if (titleEl) titleEl.textContent = activeQuestionCallConfig.title;
  if (msgEl) msgEl.textContent = activeQuestionCallConfig.question;
  if (btn1) btn1.textContent = activeQuestionCallConfig.opt1;
  if (btn2) btn2.textContent = activeQuestionCallConfig.opt2;

  audio.init();
  modal.classList.remove('hidden');
  startPhoneVoice(activeQuestionCallConfig.voiceKey);
}

function triggerWuksJaroslavaCallEvent(isDevTest = false) {
  if (state.activePreset !== 'max471') {
    showTrollBanner('📞 Ovaj event je dostupan samo za Five Nights At Max471 preset!', 'gold', 3.5);
    return;
  }
  openQuestionCallModal({
    id: `jaroslava_${Date.now()}`,
    title: '☎️ JAVI SE WUKSU NA TELEFON',
    question: '"Dobro veće moderatore, odlično obavljaš posao za sada, imam važno pitanje za tebe. Dali je Jaroslava trudna?"',
    opt1: '✅ DA',
    opt2: '❌ NE',
    correct: '1',
    reward: 'power_15',
    penalty: 'power_15',
    voiceKey: 'jaroslava_call'
  });
  if (isDevTest) {
    showTrollBanner('📞 TEST POZIV: Javi se Wuksu na telefon!', 'terminal', 2.8, 'DEV TEST');
  }
}

function triggerCustomQuestionCallEvent(payload = {}) {
  openQuestionCallModal({
    id: payload.id || `q_${Date.now()}`,
    title: payload.title || '☎️ POZIV OD WUKSA',
    question: payload.question || 'Imaš li pitanje od admina?',
    opt1: payload.opt1 || '✅ DA',
    opt2: payload.opt2 || '❌ NE',
    correct: payload.correct || '1',
    reward: payload.reward || 'power_15',
    penalty: payload.penalty || 'power_15',
    voiceKey: 'admin_call'
  });
}

function resolveWuksJaroslavaCall(choseOption1) {
  const modal = document.getElementById('wuks-call-event');
  if (modal) modal.classList.add('hidden');
  if (typeof audio !== 'undefined' && audio.stopPhoneSpeech) audio.stopPhoneSpeech();

  const cfg = activeQuestionCallConfig || {
    id: `q_${Date.now()}`,
    question: 'Dali je Jaroslava trudna?',
    opt1: '✅ DA',
    opt2: '❌ NE',
    correct: '1',
    reward: 'power_15',
    penalty: 'power_15'
  };
  activeQuestionCallConfig = null;

  const chosenNum = choseOption1 ? '1' : '2';
  const chosenLabel = choseOption1 ? cfg.opt1 : cfg.opt2;
  const isCorrect = cfg.correct === 'both' || cfg.correct === chosenNum;

  if (isCorrect) {
    if (cfg.reward === 'power_25') {
      state.power = Math.min(100, state.power + 25);
      updateHUD();
      showTrollBanner(`✅ TOČAN ODGOVOR (${chosenLabel})! Wuks ti daje +25% struje!`, 'terminal', 4.5, '🔋 +25% STRUJE');
    } else if (cfg.reward === 'power_15') {
      state.power = Math.min(100, state.power + 15);
      updateHUD();
      showTrollBanner(`✅ TOČAN ODGOVOR (${chosenLabel})! Wuks ti daje +15% struje!`, 'terminal', 4.5, '⚡ +15% STRUJE');
    } else {
      showTrollBanner(`✅ TOČAN ODGOVOR: ${chosenLabel}!`, 'terminal', 4.0, '📞 POZIV ZAVRŠEN');
    }
  } else {
    if (cfg.penalty === 'power_25') {
      state.power = Math.max(0, state.power - 25);
      updateHUD();
      showTrollBanner(`❌ KRIVI ODGOVOR (${chosenLabel})! Wuks ti skida -25% struje!`, 'horror', 4.5, '🪫 -25% STRUJE');
    } else if (cfg.penalty === 'power_15') {
      state.power = Math.max(0, state.power - 15);
      updateHUD();
      showTrollBanner(`❌ KRIVI ODGOVOR (${chosenLabel})! Wuks ti skida -15% struje!`, 'horror', 4.5, '🪫 -15% STRUJE');
    } else if (cfg.penalty === 'fake_js') {
      showTrollBanner(`❌ KRIVI ODGOVOR (${chosenLabel})!`, 'horror', 2.5, '👻 KAZNA');
      setTimeout(() => {
        if (typeof window.triggerFakeJumpscare === 'function') {
          window.triggerFakeJumpscare({ charId: 'mudja', cry: `KRIVI ODGOVOR: ${chosenLabel}!` });
        }
      }, 320);
    } else {
      showTrollBanner(`❌ KRIVI ODGOVOR: ${chosenLabel}!`, 'horror', 4.0, '📞 POZIV ZAVRŠEN');
    }
  }

  // Prijavi igračev odgovor natrag u njegov Firestore dokument da ga Wuks vidi u Admin Logu
  if (state.playerProfile && state.playerProfile.playerWriteKey && fbCtx.ready && fbCtx.db) {
    writeOwnPlayerDoc(state.playerProfile.id, state.playerProfile.playerWriteKey, {
      nickname: state.playerProfile.nickname,
      lockHash: state.playerProfile.lockHash,
      lastQuestionAnswer: {
        id: cfg.id,
        question: String(cfg.question || '').slice(0, 140),
        chosenLabel: String(chosenLabel || '').slice(0, 32),
        isCorrect,
        answeredAtMs: Date.now()
      }
    }, true).catch(() => { });
  }
}

// ----------------------------------------------------------------------------
// UI LOGIKA ZA ENTRY DIALOG (NICKNAME + KRATKI PIN + PRESET)
// ----------------------------------------------------------------------------
const AUTH_SESSION_KEY = 'fnab_auth_session_v2';

function saveAuthSession(sessionObj) {
  const payload = JSON.stringify({
    id: sessionObj.id,
    nickname: sessionObj.nickname,
    playerWriteKey: sessionObj.playerWriteKey,
    lockHash: sessionObj.lockHash,
    preset: sessionObj.preset || 'default',
    savedAt: Date.now()
  });
  try {
    localStorage.setItem(AUTH_SESSION_KEY, payload);
    localStorage.setItem('fnab_last_nickname', sessionObj.nickname);
    localStorage.setItem('fnab_last_preset', sessionObj.preset || 'default');
  } catch (_) { }
  try {
    document.cookie = `${AUTH_SESSION_KEY}=${encodeURIComponent(payload)}; max-age=2592000; path=/; SameSite=Lax`;
  } catch (_) { }
}

function readAuthSession() {
  try {
    const rawLocal = localStorage.getItem(AUTH_SESSION_KEY);
    if (rawLocal) {
      const parsed = JSON.parse(rawLocal);
      if (parsed && parsed.id && parsed.nickname && parsed.playerWriteKey && parsed.lockHash) return parsed;
    }
  } catch (_) { }

  try {
    const match = document.cookie
      .split('; ')
      .find(row => row.startsWith(`${AUTH_SESSION_KEY}=`));
    if (match) {
      const val = decodeURIComponent(match.split('=').slice(1).join('='));
      const parsed = JSON.parse(val);
      if (parsed && parsed.id && parsed.nickname && parsed.playerWriteKey && parsed.lockHash) return parsed;
    }
  } catch (_) { }
  return null;
}

function clearAuthSession() {
  try {
    localStorage.removeItem(AUTH_SESSION_KEY);
    localStorage.removeItem('fnab_auth_session');
  } catch (_) { }
  try {
    document.cookie = `${AUTH_SESSION_KEY}=; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
    document.cookie = `fnab_auth_session=; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax`;
  } catch (_) { }
}

function setupEntryAndAdminUI() {
  const entryDialog = document.getElementById('entry-dialog');
  const entryForm = document.getElementById('entry-form');
  const nickInput = document.getElementById('player-nickname');
  const pinInput = document.getElementById('player-pin');
  const togglePinBtn = document.getElementById('btn-toggle-pin');
  const entryStatus = document.getElementById('entry-status-msg');
  const cancelEntryBtn = document.getElementById('btn-cancel-entry');
  const dialogLogoutBtn = document.getElementById('btn-dialog-logout');
  const menuLogoutBtn = document.getElementById('btn-logout-player');
  const submitEntryBtn = document.getElementById('btn-submit-entry');
  const entryLoadingOverlay = document.getElementById('entry-loading-overlay');
  const entryLoadingTitle = document.getElementById('entry-loading-title');
  const entryLoadingSub = document.getElementById('entry-loading-sub');
  const selectedVersionBar = document.getElementById('entry-selected-version-bar');
  const selectedVersionName = document.getElementById('entry-selected-version-name');

  function syncSelectedVersionUI() {
    const chosen = entryForm.querySelector('input[name="preset"]:checked')?.value === 'max471' ? 'max471' : 'default';
    const defPill = entryForm.querySelector('[data-version-pill="default"]');
    const maxPill = entryForm.querySelector('[data-version-pill="max471"]');
    if (defPill) defPill.textContent = chosen === 'default' ? '✔ ODABRANO' : '👆 KLIKNI ZA ODABIR';
    if (maxPill) maxPill.textContent = chosen === 'max471' ? '✔ ODABRANO' : '👆 KLIKNI ZA ODABIR';

    if (selectedVersionBar) {
      selectedVersionBar.classList.toggle('is-max471', chosen === 'max471');
    }
    if (selectedVersionName) {
      selectedVersionName.textContent = chosen === 'max471'
        ? 'Five Nights At Max471 🔥'
        : 'Five Nights at Balkan (Klasična)';
    }
    if (submitEntryBtn && !submitEntryBtn.classList.contains('is-loading')) {
      submitEntryBtn.textContent = chosen === 'max471'
        ? '▶ UĐI U: FIVE NIGHTS AT MAX471 🔥'
        : '▶ UĐI U: FIVE NIGHTS AT BALKAN';
    }
  }

  function setEntryLoading(active, titleMsg = 'PRIJAVA U TIJEKU...', subMsg = 'Povezivanje s poslužiteljem...') {
    if (entryLoadingOverlay) {
      entryLoadingOverlay.classList.toggle('hidden', !active);
    }
    if (active) {
      if (entryLoadingTitle) entryLoadingTitle.textContent = titleMsg;
      if (entryLoadingSub) entryLoadingSub.textContent = subMsg;
      if (submitEntryBtn) {
        submitEntryBtn.disabled = true;
        submitEntryBtn.classList.add('is-loading');
        submitEntryBtn.textContent = `⏳ ${titleMsg}`;
      }
    } else if (submitEntryBtn) {
      submitEntryBtn.disabled = false;
      submitEntryBtn.classList.remove('is-loading');
      syncSelectedVersionUI();
    }
  }

  entryForm.querySelectorAll('input[name="preset"]').forEach(radio => {
    radio.addEventListener('change', syncSelectedVersionUI);
  });

  // Spriječi zatvaranje na Esc ako korisnik još nije prijavljen prilikom ulaska u igru
  entryDialog.addEventListener('cancel', e => {
    if (!state.playerProfile) {
      e.preventDefault();
      entryStatus.textContent = '⚠️ Za ulazak u igru upiši svoj Nickname, kratki PIN i odaberi verziju igre.';
      entryStatus.className = 'form-status-msg is-error';
    }
  });

  togglePinBtn.addEventListener('click', () => {
    const showing = pinInput.type === 'text';
    pinInput.type = showing ? 'password' : 'text';
    togglePinBtn.setAttribute('aria-pressed', String(!showing));
    togglePinBtn.textContent = showing ? '👁️ PRIKAŽI' : '🙈 SAKRIJ';
  });

  [nickInput, pinInput].forEach(inp => {
    inp.addEventListener('input', () => {
      inp.removeAttribute('aria-invalid');
      inp.setCustomValidity('');
      if (entryStatus.classList.contains('is-error')) {
        entryStatus.textContent = '';
        entryStatus.className = 'form-status-msg';
      }
    });
  });

  const adminOpenBtn = document.getElementById('btn-open-admin');

  function updateAuthMenuButtons() {
    if (menuLogoutBtn) {
      menuLogoutBtn.classList.toggle('hidden', !state.playerProfile);
    }
    // Gumb za Admin prikazuje se ISKLJUČIVO dok je prijavljen korisnik s nicknameom "Wuks"
    if (adminOpenBtn) {
      adminOpenBtn.classList.toggle('hidden', !isCurrentUserWuks());
    }
  }

  function openEntryModal(allowCancel = false) {
    setEntryLoading(false);
    if (allowCancel && state.playerProfile) {
      cancelEntryBtn.classList.remove('hidden');
      if (dialogLogoutBtn) dialogLogoutBtn.classList.remove('hidden');
      entryDialog.setAttribute('closedby', 'closerequest');
      nickInput.value = state.playerProfile.nickname;
      pinInput.value = '';
      pinInput.placeholder = 'Prijavljen si (ostavi prazno za promjenu verzije igre)';
      document.getElementById(state.activePreset === 'max471' ? 'preset-max471' : 'preset-default').checked = true;
    } else {
      cancelEntryBtn.classList.add('hidden');
      if (dialogLogoutBtn) dialogLogoutBtn.classList.add('hidden');
      entryDialog.setAttribute('closedby', 'none');
      pinInput.placeholder = '';

      try {
        const savedNick = localStorage.getItem('fnab_last_nickname');
        const savedPreset = localStorage.getItem('fnab_last_preset');
        if (savedNick && !nickInput.value) nickInput.value = savedNick;
        if (savedPreset === 'default') {
          document.getElementById('preset-default').checked = true;
        } else {
          // Po defaultu je uvijek odabrana Five Nights At Max471 verzija
          document.getElementById('preset-max471').checked = true;
        }
      } catch (_) {
        document.getElementById('preset-max471').checked = true;
      }
    }

    syncSelectedVersionUI();

    if (!entryDialog.open) {
      entryDialog.showModal();
      if (typeof window.syncMobileRotateLock === 'function') {
        window.syncMobileRotateLock();
      }
    }
  }

  async function logoutCurrentPlayer(customNotice = '') {
    const prevProfile = state.playerProfile;
    if (fbCtx.playerCmdUnsub) {
      fbCtx.playerCmdUnsub();
      fbCtx.playerCmdUnsub = null;
    }
    if (fbCtx.adminPlayersUnsub) {
      fbCtx.adminPlayersUnsub();
      fbCtx.adminPlayersUnsub = null;
    }
    if (fbCtx.wuksStatusUnsub) {
      fbCtx.wuksStatusUnsub();
      fbCtx.wuksStatusUnsub = null;
    }
    if (fbCtx.wuksFreshnessTimer) {
      clearInterval(fbCtx.wuksFreshnessTimer);
      fbCtx.wuksFreshnessTimer = null;
    }
    if (fbCtx.playerSpectateStreamTimer) {
      clearInterval(fbCtx.playerSpectateStreamTimer);
      fbCtx.playerSpectateStreamTimer = null;
    }
    if (state.spectateMode && typeof window.stopAdminSpectate === 'function') {
      await window.stopAdminSpectate(false);
    }
    if (typeof window.closePlayerAdminChat === 'function') {
      window.closePlayerAdminChat();
    }
    document.getElementById('admin-chat-dock')?.classList.add('hidden');
    document.getElementById('admin-incoming-toast')?.classList.add('hidden');
    fbCtx.playerChatLog = [];
    fbCtx.playerChatUnread = 0;
    if (fbCtx.heartbeatTimer) {
      clearInterval(fbCtx.heartbeatTimer);
      fbCtx.heartbeatTimer = null;
    }
    fbCtx.adminUnlocked = false;
    fbCtx.adminWriteKey = null;
    const admDlg = document.getElementById('admin-dialog');
    if (admDlg && admDlg.open) admDlg.close();

    if (prevProfile && prevProfile.playerWriteKey && fbCtx.ready && fbCtx.db) {
      try {
        await writeOwnPlayerDoc(prevProfile.id, prevProfile.playerWriteKey, {
          lockHash: prevProfile.lockHash,
          online: false,
          lastSeenMs: Date.now()
        }, true);
      } catch (_) { }
    }

    clearAuthSession();
    state.playerProfile = null;
    fbCtx.lastSyncedSnapshot = '';

    const playerNameEl = document.getElementById('menu-player-name');
    if (playerNameEl) playerNameEl.textContent = 'Gost';
    updateAuthMenuButtons();

    pinInput.value = '';
    entryStatus.textContent = customNotice || '👋 Uspješno si odjavljen. Prijavi se s Nicknameom i PIN-om za nastavak.';
    entryStatus.className = 'form-status-msg';
    openEntryModal(false);
  }

  window.logoutPlayer = logoutCurrentPlayer;

  cancelEntryBtn.addEventListener('click', () => {
    if (state.playerProfile) entryDialog.close();
  });

  if (menuLogoutBtn) {
    menuLogoutBtn.addEventListener('click', () => {
      logoutCurrentPlayer();
    });
  }
  if (dialogLogoutBtn) {
    dialogLogoutBtn.addEventListener('click', () => {
      logoutCurrentPlayer();
    });
  }

  document.getElementById('btn-change-preset').addEventListener('click', () => {
    openEntryModal(true);
  });

  entryForm.addEventListener('submit', async e => {
    e.preventDefault();
    const rawNick = nickInput.value.trim();
    const rawPin = pinInput.value.trim();
    const chosenPreset = entryForm.querySelector('input[name="preset"]:checked')?.value || 'max471';

    if (rawNick.length < 2 || rawNick.length > 20) {
      nickInput.setAttribute('aria-invalid', 'true');
      entryStatus.textContent = '❌ Nickname mora imati između 2 i 20 znakova.';
      entryStatus.className = 'form-status-msg is-error';
      nickInput.focus();
      return;
    }

    const playerId = normalizePlayerId(rawNick);
    const reusingActiveSession = Boolean(
      state.playerProfile &&
      state.playerProfile.id === playerId &&
      state.playerProfile.playerWriteKey &&
      state.playerProfile.lockHash &&
      rawPin.length === 0
    );

    if (!reusingActiveSession && (rawPin.length < 3 || rawPin.length > 8)) {
      pinInput.setAttribute('aria-invalid', 'true');
      entryStatus.textContent = '❌ Kratki PIN mora imati između 3 i 8 znamenki/znakova.';
      entryStatus.className = 'form-status-msg is-error';
      pinInput.focus();
      return;
    }

    const versionTitle = chosenPreset === 'max471' ? 'Five Nights At Max471' : 'Five Nights at Balkan';
    setEntryLoading(true, 'PRIJAVLJIVANJE...', 'Povezivanje s poslužiteljem i provjera profila...');
    entryStatus.textContent = `⏳ Provjera profila i priprema verzije ${versionTitle}...`;
    entryStatus.className = 'form-status-msg';

    const playerWriteKey = reusingActiveSession
      ? state.playerProfile.playerWriteKey
      : sha256Hex(`fnab_pkey_v2:${playerId}:${rawPin}`);
    const lockHash = reusingActiveSession
      ? state.playerProfile.lockHash
      : sha256Hex(playerWriteKey);
    const legacyPinHash = reusingActiveSession
      ? null
      : sha256Hex(`fnab_pin_v1:${playerId}:${rawPin}`);

    try {
      await initFirestoreConnection();

      let restoredNight = null;

      if (fbCtx.ready && fbCtx.db) {
        try {
          setEntryLoading(true, 'PROVJERA PROFILA...', `Provjeravamo nickname "${rawNick}"...`);
          const { doc, getDoc, serverTimestamp } = fbCtx.fns;
          const pRef = doc(fbCtx.db, 'players', playerId);
          const snap = await getDoc(pRef);

          if (snap.exists()) {
            const existing = snap.data();
            const hasLock = Boolean(existing.lockHash);
            const validOwner = hasLock
              ? (existing.lockHash === lockHash)
              : (!existing.pinHash || existing.pinHash === legacyPinHash);

            if (!validOwner) {
              pinInput.setAttribute('aria-invalid', 'true');
              entryStatus.textContent = `❌ Nickname "${existing.nickname || rawNick}" već postoji, a uneseni PIN nije točan!`;
              entryStatus.className = 'form-status-msg is-error';
              setEntryLoading(false);
              pinInput.focus();
              return;
            }
            if (existing.selectedNight >= 1 && existing.selectedNight <= 5) {
              restoredNight = existing.selectedNight;
            }
            setEntryLoading(true, 'PRIJAVA U TIJEKU...', `Dobrodošao natrag, ${existing.nickname || rawNick}!`);
            await writeOwnPlayerDoc(playerId, playerWriteKey, {
              nickname: existing.nickname || rawNick,
              lockHash,
              preset: chosenPreset,
              online: true,
              screen: state.screen,
              lastSeenMs: Date.now(),
              lastSeen: serverTimestamp()
            }, true);
          } else {
            setEntryLoading(true, 'REGISTRACIJA PROFILA...', `Kreiranje novog profila "${rawNick}"...`);
            await writeOwnPlayerDoc(playerId, playerWriteKey, {
              nickname: rawNick,
              lockHash,
              preset: chosenPreset,
              online: true,
              screen: 'MENU',
              selectedNight: state.selectedNight,
              currentHour: 0,
              power: 100,
              camOpen: false,
              lastSeenMs: Date.now(),
              lastSeen: serverTimestamp(),
              createdAt: serverTimestamp()
            }, false);
          }
          updateFirestoreStatusUI('connected');
        } catch (err) {
          if (err && (err.code === 'permission-denied' || String(err.message || '').includes('Missing or insufficient permissions'))) {
            updateFirestoreStatusUI('permission-denied');
            entryStatus.textContent = '❌ Poslužitelj je odbio spremanje profila (provjeri sigurnosna pravila ili PIN).';
            entryStatus.className = 'form-status-msg is-error';
            setEntryLoading(false);
            return;
          }
        }
      } else {
        // Lokalni fallback ako nema interneta
        try {
          const localUsers = JSON.parse(localStorage.getItem('fnab_local_pins') || '{}');
          if (localUsers[playerId] && localUsers[playerId] !== lockHash) {
            pinInput.setAttribute('aria-invalid', 'true');
            entryStatus.textContent = '❌ Taj nickname već postoji lokalno s drugim PIN-om!';
            entryStatus.className = 'form-status-msg is-error';
            setEntryLoading(false);
            pinInput.focus();
            return;
          }
          localUsers[playerId] = lockHash;
          localStorage.setItem('fnab_local_pins', JSON.stringify(localUsers));
        } catch (_) { }
      }

      // Uspješna prijava i učitavanje odabrane verzije igre
      setEntryLoading(true, 'UČITAVANJE VERZIJE...', `Pokretanje verzije: ${versionTitle}...`);
      await applyGamePreset(chosenPreset);

      state.playerProfile = {
        id: playerId,
        nickname: rawNick,
        playerWriteKey,
        lockHash,
        preset: chosenPreset
      };
      fbCtx.sessionStartMs = Date.now();

      // Ako se korisnik prebacio na bilo koji nickname koji NIJE Wuks, zaključaj admin sesiju
      if (!isCurrentUserWuks()) {
        fbCtx.adminUnlocked = false;
        fbCtx.adminWriteKey = null;
        if (fbCtx.adminPlayersUnsub) {
          fbCtx.adminPlayersUnsub();
          fbCtx.adminPlayersUnsub = null;
        }
      }

      if (restoredNight) {
        state.selectedNight = restoredNight;
        document.querySelectorAll('.night-pill').forEach(p => {
          p.classList.toggle('active', +p.dataset.night === state.selectedNight);
        });
        document.getElementById('btn-start-night').textContent = `▶ POKRENI SMJENU (NOĆ ${state.selectedNight})`;
      }

      const playerNameEl = document.getElementById('menu-player-name');
      if (playerNameEl) playerNameEl.textContent = rawNick;
      updateAuthMenuButtons();

      saveAuthSession({
        id: playerId,
        nickname: rawNick,
        playerWriteKey,
        lockHash,
        preset: chosenPreset
      });

      subscribeToPlayerCommands(playerId);
      startPlayerTelemetryLoop();
      syncPlayerTelemetry(true);
      if (typeof window.syncAdminChatPresenceHooks === 'function') {
        window.syncAdminChatPresenceHooks();
      }

      entryStatus.textContent = `✅ Dobrodošao, ${rawNick}! (${versionTitle})`;
      entryStatus.className = 'form-status-msg is-ok';
      setEntryLoading(false);
      entryDialog.close();
    } catch (_) {
      setEntryLoading(false);
      entryStatus.textContent = '❌ Došlo je do greške pri prijavi. Pokušaj ponovno.';
      entryStatus.className = 'form-status-msg is-error';
    }
  });

  // --------------------------------------------------------------------------
  // ADMIN PANEL LOGIKA (TAJNA ŠIFRA + LIVE LISTA IGRAČA + TROLL KOMANDE)
  // --------------------------------------------------------------------------
  const adminDialog = document.getElementById('admin-dialog');
  const adminLoginView = document.getElementById('admin-login-view');
  const adminDashView = document.getElementById('admin-dashboard-view');
  const adminAuthForm = document.getElementById('admin-auth-form');
  const adminPassInput = document.getElementById('admin-secret-pass');
  const adminAuthErr = document.getElementById('admin-auth-error');
  const toggleAdminPassBtn = document.getElementById('btn-toggle-admin-pass');
  const feedbackBar = document.getElementById('admin-action-feedback');

  function setAdminFeedback(msg, isError = false) {
    if (feedbackBar) {
      feedbackBar.textContent = msg;
      feedbackBar.style.borderLeftColor = isError ? '#ff3333' : '#33ff55';
      feedbackBar.style.color = isError ? '#ff8888' : '#b8ffca';
    }
    const spFb = document.getElementById('spectate-troll-feedback');
    if (spFb) {
      spFb.textContent = msg;
      spFb.style.borderLeftColor = isError ? '#ff3333' : '#33ff55';
      spFb.style.color = isError ? '#ff8888' : '#b8ffca';
    }
  }

  window.openWuksAdminPanel = async function () {
    // Admin panel može otvoriti ISKLJUČIVO prijavljeni korisnik s nicknameom "Wuks"
    if (!isCurrentUserWuks()) {
      return;
    }
    await initFirestoreConnection();
    if (!adminDialog.open) {
      adminDialog.showModal();
    }
    if (fbCtx.adminUnlocked && fbCtx.adminWriteKey) {
      adminLoginView.classList.add('hidden');
      adminDashView.classList.remove('hidden');
      startAdminPlayersWatcher();
    } else {
      adminLoginView.classList.remove('hidden');
      adminDashView.classList.add('hidden');
      adminPassInput.focus();
    }
  };

  document.getElementById('btn-open-admin').addEventListener('click', () => {
    window.openWuksAdminPanel();
  });

  document.getElementById('btn-close-admin').addEventListener('click', () => {
    adminDialog.close();
  });

  // Gumbi za Dev Inspektor Soba i Likova
  document.getElementById('btn-open-dev-inspector').addEventListener('click', () => {
    adminDialog.close();
    window.cleanView('1A');
  });

  document.getElementById('btn-dev-exit').addEventListener('click', () => {
    window.cleanView(false);
  });

  document.getElementById('btn-dev-clear-chars').addEventListener('click', () => {
    clearAllCharactersInDevMode();
    renderDevInspectorToolbar();
  });

  document.getElementById('btn-dev-toggle-cctv').addEventListener('click', () => {
    state.devShowCctvHud = !state.devShowCctvHud;
    renderDevInspectorToolbar();
  });

  document.getElementById('btn-dev-toggle-preset').addEventListener('click', async () => {
    const nextPreset = state.activePreset === 'max471' ? 'default' : 'max471';
    await applyGamePreset(nextPreset);
    renderDevInspectorToolbar();
  });

  document.getElementById('btn-dev-hide-ui').addEventListener('click', e => {
    const bar = document.getElementById('dev-inspector-bar');
    if (bar) {
      const min = bar.classList.toggle('minimized');
      e.currentTarget.textContent = min ? '👁️ Prikaži [H]' : '👁️ Sakrij [H]';
    }
  });

  toggleAdminPassBtn.addEventListener('click', () => {
    const showing = adminPassInput.type === 'text';
    adminPassInput.type = showing ? 'password' : 'text';
    toggleAdminPassBtn.setAttribute('aria-pressed', String(!showing));
    toggleAdminPassBtn.textContent = showing ? '👁️ PRIKAŽI' : '🙈 SAKRIJ';
  });

  adminPassInput.addEventListener('input', () => {
    adminPassInput.removeAttribute('aria-invalid');
    adminAuthErr.textContent = '';
  });

  adminAuthForm.addEventListener('submit', async e => {
    e.preventDefault();
    if (!isCurrentUserWuks()) {
      adminAuthErr.textContent = '❌ Pristup dopušten isključivo korisniku Wuks.';
      adminAuthErr.className = 'form-status-msg is-error';
      return;
    }
    const entered = adminPassInput.value;
    if (!entered) {
      adminPassInput.setAttribute('aria-invalid', 'true');
      adminAuthErr.textContent = '❌ Unesi tajnu admin šifru.';
      adminAuthErr.className = 'form-status-msg is-error';
      adminPassInput.focus();
      return;
    }

    const candidateWriteKey = sha256Hex(`wuks_admin_key_v2:${entered}`);
    const candidateLockHash = sha256Hex(candidateWriteKey);
    let expectedLockHash = INITIAL_ADMIN_LOCK_HASH;

    await initFirestoreConnection();
    if (fbCtx.ready && fbCtx.db) {
      try {
        const { doc, getDoc } = fbCtx.fns;
        const cfgSnap = await getDoc(doc(fbCtx.db, 'config', 'admin'));
        if (cfgSnap.exists() && cfgSnap.data()?.adminLockHash) {
          expectedLockHash = cfgSnap.data().adminLockHash;
        }
      } catch (_) { }
    }

    if (candidateLockHash !== expectedLockHash) {
      adminPassInput.setAttribute('aria-invalid', 'true');
      adminAuthErr.textContent = '❌ Netočna tajna admin šifra! Pristup odbijen.';
      adminAuthErr.className = 'form-status-msg is-error';
      adminPassInput.select();
      return;
    }

    fbCtx.adminUnlocked = true;
    fbCtx.adminWriteKey = candidateWriteKey;
    adminPassInput.value = '';
    adminAuthErr.textContent = '';
    adminLoginView.classList.add('hidden');
    adminDashView.classList.remove('hidden');
    startAdminPlayersWatcher();
  });

  // Promjena tajne admin šifre (potpisano trenutnim tajnim ključem)
  document.getElementById('admin-change-pass-form').addEventListener('submit', async e => {
    e.preventDefault();
    if (!isCurrentUserWuks() || !fbCtx.adminUnlocked || !fbCtx.adminWriteKey) return;
    const newPassInp = document.getElementById('admin-new-pass');
    const newPass = newPassInp.value;
    if (!newPass || newPass.length < 4) {
      setAdminFeedback('❌ Nova admin šifra mora imati barem 4 znaka.', true);
      return;
    }
    if (!fbCtx.ready || !fbCtx.db) {
      setAdminFeedback('❌ Konekcija nije aktivna — nije moguće spremiti novu šifru.', true);
      return;
    }
    try {
      const { writeBatch, doc, serverTimestamp } = fbCtx.fns;
      const newWriteKey = sha256Hex(`wuks_admin_key_v2:${newPass}`);
      const newLockHash = sha256Hex(newWriteKey);
      const seq = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const batch = writeBatch(fbCtx.db);
      batch.set(doc(fbCtx.db, 'admin_nonces', 'cfg_admin'), {
        key: fbCtx.adminWriteKey,
        seq
      });
      batch.set(doc(fbCtx.db, 'config', 'admin'), {
        adminLockHash: newLockHash,
        updatedAt: serverTimestamp()
      }, { merge: true });
      await batch.commit();
      fbCtx.adminWriteKey = newWriteKey;
      newPassInp.value = '';
      setAdminFeedback('✅ Nova tajna admin šifra je uspješno spremljena!');
    } catch (err) {
      setAdminFeedback(`❌ Greška pri spremanju šifre: ${err.message}`, true);
    }
  });

  function formatChatTime(ms) {
    try {
      const d = new Date(ms || Date.now());
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    } catch (_) {
      return '';
    }
  }

  function getUnreadChatCountForPlayer(p) {
    if (!p || !Array.isArray(p.chatInbox) || p.chatInbox.length === 0) return 0;
    const readMs = fbCtx.adminReadChatMs[p.id] || fbCtx.sessionStartMs - 60000;
    return p.chatInbox.filter(m => m && (m.sentAtMs || 0) > readMs).length;
  }

  function markPlayerChatRead(playerId) {
    const p = fbCtx.adminPlayersCache.find(item => item.id === playerId);
    if (!p || !Array.isArray(p.chatInbox) || p.chatInbox.length === 0) return;
    const maxMs = p.chatInbox.reduce((acc, m) => Math.max(acc, m?.sentAtMs || 0), 0);
    if (maxMs > (fbCtx.adminReadChatMs[playerId] || 0)) {
      fbCtx.adminReadChatMs[playerId] = maxMs;
    }
  }

  function updateAdminChatToggleUI() {
    const toggleBtn = document.getElementById('btn-admin-chat-toggle');
    const pill = document.getElementById('admin-chat-status-pill');
    if (toggleBtn) {
      toggleBtn.textContent = fbCtx.adminChatEnabled ? '💬 CHAT: AKTIVAN' : '🔇 CHAT: ISKLJUČEN';
      toggleBtn.classList.toggle('btn-accent', fbCtx.adminChatEnabled);
      toggleBtn.classList.toggle('btn-danger', !fbCtx.adminChatEnabled);
    }
    if (pill) {
      pill.textContent = fbCtx.adminChatEnabled ? '🟢 IGRAČI MOGU PISATI' : '🔴 CHAT PRIVREMENO ISKLJUČEN';
      pill.classList.toggle('is-off', !fbCtx.adminChatEnabled);
    }
  }

  function renderAdminChatThread() {
    const threadEl = document.getElementById('admin-chat-thread');
    const replyInp = document.getElementById('admin-chat-reply-input');
    if (!threadEl) return;
    threadEl.replaceChildren();

    if (!fbCtx.selectedTargetId) {
      const empty = document.createElement('div');
      empty.className = 'admin-chat-empty';
      empty.textContent = 'Odaberi igrača s lijeve strane za pregled poruka i dopisivanje.';
      threadEl.appendChild(empty);
      if (replyInp) replyInp.placeholder = 'Prvo odaberi igrača s lijeve strane...';
      return;
    }

    if (fbCtx.selectedTargetId === '__ALL_ONLINE__') {
      const empty = document.createElement('div');
      empty.className = 'admin-chat-empty';
      empty.textContent = '📢 Odabrani su SVI ONLINE IGRAČI — poruka ispod šalje se u chat svim aktivnim igračima.';
      threadEl.appendChild(empty);
      if (replyInp) replyInp.placeholder = 'Pošalji chat poruku svim online igračima...';
      return;
    }

    const sel = fbCtx.adminPlayersCache.find(p => p.id === fbCtx.selectedTargetId);
    const pName = sel?.nickname || fbCtx.selectedTargetId;
    if (replyInp) replyInp.placeholder = `Odgovori igraču ${pName}...`;

    const inbox = Array.isArray(sel?.chatInbox)
      ? sel.chatInbox.map(m => ({ id: m.id, from: 'player', text: m.text, sentAtMs: m.sentAtMs || 0 }))
      : [];
    const replies = Array.isArray(fbCtx.adminChatHistory[fbCtx.selectedTargetId])
      ? fbCtx.adminChatHistory[fbCtx.selectedTargetId]
      : [];

    const combined = [...inbox, ...replies].sort((a, b) => (a.sentAtMs || 0) - (b.sentAtMs || 0));
    if (combined.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'admin-chat-empty';
      empty.textContent = `Nema još poruka s igračem ${pName}. Možeš mu prvi poslati poruku ispod!`;
      threadEl.appendChild(empty);
      return;
    }

    combined.forEach(msg => {
      const bubble = document.createElement('div');
      bubble.className = `chat-msg-bubble ${msg.from === 'admin' ? 'from-admin' : 'from-player'}`;

      const meta = document.createElement('div');
      meta.className = 'chat-msg-meta';
      const who = document.createElement('span');
      who.textContent = msg.from === 'admin' ? 'WUKS (TI)' : pName;
      const tm = document.createElement('span');
      tm.textContent = formatChatTime(msg.sentAtMs);
      meta.append(who, tm);

      const body = document.createElement('div');
      body.textContent = String(msg.text || '');

      bubble.append(meta, body);
      threadEl.appendChild(bubble);
    });
    threadEl.scrollTop = threadEl.scrollHeight;
  }

  function showAdminIncomingMessageToast(playerObj, msgObj) {
    const toast = document.getElementById('admin-incoming-toast');
    const txt = document.getElementById('admin-incoming-text');
    if (!toast || !txt) return;
    fbCtx.adminIncomingToastPlayerId = playerObj.id;
    txt.textContent = `📩 ${playerObj.nickname || playerObj.id}: "${msgObj.text}"`;
    toast.classList.remove('hidden');
    audio.init();
    audio.playCamBlip();
    if (fbCtx.adminIncomingToastTimer) clearTimeout(fbCtx.adminIncomingToastTimer);
    fbCtx.adminIncomingToastTimer = setTimeout(() => {
      toast.classList.add('hidden');
    }, 9000);
  }

  document.getElementById('btn-dismiss-incoming-toast')?.addEventListener('click', () => {
    document.getElementById('admin-incoming-toast')?.classList.add('hidden');
  });

  document.getElementById('btn-open-chat-from-toast')?.addEventListener('click', async () => {
    document.getElementById('admin-incoming-toast')?.classList.add('hidden');
    if (fbCtx.adminIncomingToastPlayerId) {
      fbCtx.selectedTargetId = fbCtx.adminIncomingToastPlayerId;
      markPlayerChatRead(fbCtx.selectedTargetId);
    }
    await window.openWuksAdminPanel();
    renderAdminPlayersList();
    renderAdminChatThread();
    setTimeout(() => document.getElementById('admin-chat-reply-input')?.focus(), 80);
  });

  document.getElementById('btn-admin-chat-toggle')?.addEventListener('click', () => {
    fbCtx.adminChatEnabled = !fbCtx.adminChatEnabled;
    updateAdminChatToggleUI();
    syncPlayerTelemetry(true);
    setAdminFeedback(fbCtx.adminChatEnabled
      ? '💬 Chat za igrače je UKLJUČEN — igrači sada vide gumb "PIŠI ADMINU".'
      : '🔇 Chat za igrače je ISKLJUČEN — gumb za poruke je sakriven igračima.');
  });

  document.getElementById('admin-chat-reply-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!isCurrentUserWuks() || !fbCtx.adminUnlocked || !fbCtx.adminWriteKey) return;
    const inp = document.getElementById('admin-chat-reply-input');
    const text = (inp?.value || '').trim();
    if (!text) return;
    if (!fbCtx.selectedTargetId) {
      setAdminFeedback('⚠️ Prvo klikni na igrača s lijeve strane za odgovor u chatu!', true);
      return;
    }

    const msgId = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const sentAtMs = Date.now();
    const targets = fbCtx.selectedTargetId === '__ALL_ONLINE__'
      ? fbCtx.adminPlayersCache.filter(isPlayerCurrentlyOnline).map(p => p.id)
      : [fbCtx.selectedTargetId];

    targets.forEach(tid => {
      if (!fbCtx.adminChatHistory[tid]) fbCtx.adminChatHistory[tid] = [];
      fbCtx.adminChatHistory[tid].push({ id: msgId, from: 'admin', text, sentAtMs });
      if (fbCtx.adminChatHistory[tid].length > 40) {
        fbCtx.adminChatHistory[tid] = fbCtx.adminChatHistory[tid].slice(-40);
      }
    });

    if (inp) inp.value = '';
    renderAdminChatThread();
    await dispatchTrollToTarget('admin_chat_reply', { id: msgId, text, sender: 'WUKS', sentAtMs }, `Chat odgovor: "${text}"`);
  });

  // --------------------------------------------------------------------------
  // SCROLLABLE ADMIN LOG (CHAT PORUKE + POSLANE TROLL NAREDBE + ODGOVORI)
  // --------------------------------------------------------------------------
  const ADMIN_LOG_STORAGE_KEY = 'fnab_admin_activity_log_v1';

  function loadAdminLogFromStorage() {
    try {
      const raw = localStorage.getItem(ADMIN_LOG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) fbCtx.adminActivityLog = parsed.slice(-150);
      }
    } catch (_) { }
  }

  function saveAdminLogToStorage() {
    try {
      localStorage.setItem(ADMIN_LOG_STORAGE_KEY, JSON.stringify(fbCtx.adminActivityLog.slice(-150)));
    } catch (_) { }
  }

  function appendAdminLog(entry) {
    if (!entry || !entry.text) return;
    const item = {
      id: entry.id || `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type: entry.type || 'troll', // 'chat_in' | 'chat_out' | 'troll' | 'question_ans' | 'spectate'
      playerId: entry.playerId || null,
      playerName: entry.playerName || '',
      text: String(entry.text),
      ts: entry.ts || Date.now()
    };
    if (fbCtx.adminActivityLog.some(x => x.id === item.id)) return;
    fbCtx.adminActivityLog.push(item);
    if (fbCtx.adminActivityLog.length > 150) {
      fbCtx.adminActivityLog = fbCtx.adminActivityLog.slice(-150);
    }
    saveAdminLogToStorage();
    renderAdminActivityLog();
  }

  function renderAdminActivityLog() {
    const logEl = document.getElementById('admin-activity-log');
    if (!logEl) return;
    logEl.replaceChildren();

    const filter = fbCtx.adminLogFilter || 'all';
    const items = fbCtx.adminActivityLog.filter(item => {
      if (filter === 'all') return true;
      if (filter === 'chat') return item.type === 'chat_in' || item.type === 'chat_out';
      if (filter === 'troll') return item.type === 'troll' || item.type === 'spectate';
      if (filter === 'question') return item.type === 'question_ans';
      return true;
    });

    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'admin-chat-empty';
      empty.textContent = 'Još nema zabilježenih stavki za odabrani filter.';
      logEl.appendChild(empty);
      return;
    }

    const tagLabelMap = {
      chat_in: 'CHAT',
      chat_out: 'ODGOVOR',
      troll: 'TROLL',
      question_ans: 'ODG. PITANJE',
      spectate: 'SPECTATE'
    };

    items.forEach(item => {
      const row = document.createElement('div');
      const canSelectPlayer = Boolean(item.playerId && item.playerId !== '__ALL_ONLINE__');
      row.className = `admin-log-entry log-${item.type}` + (canSelectPlayer ? ' is-clickable' : '');
      if (canSelectPlayer) {
        row.title = `Klikni za odabir igrača ${item.playerName || item.playerId}`;
        row.addEventListener('click', () => {
          fbCtx.selectedTargetId = item.playerId;
          markPlayerChatRead(item.playerId);
          renderAdminPlayersList();
          renderAdminChatThread();
          setAdminFeedback(`🎯 Odabrana meta iz loga: ${item.playerName || item.playerId}`);
        });
      }

      const tm = document.createElement('span');
      tm.className = 'admin-log-time';
      tm.textContent = formatChatTime(item.ts);

      const tag = document.createElement('span');
      tag.className = 'admin-log-tag';
      tag.textContent = tagLabelMap[item.type] || 'INFO';

      const body = document.createElement('span');
      body.className = 'admin-log-body';
      body.textContent = item.text;

      row.append(tm, tag, body);
      logEl.appendChild(row);
    });
    logEl.scrollTop = logEl.scrollHeight;
  }

  document.querySelectorAll('.admin-log-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.admin-log-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      fbCtx.adminLogFilter = btn.dataset.logFilter || 'all';
      renderAdminActivityLog();
    });
  });

  document.getElementById('btn-clear-admin-log')?.addEventListener('click', () => {
    fbCtx.adminActivityLog = [];
    saveAdminLogToStorage();
    renderAdminActivityLog();
    setAdminFeedback('🧹 Admin log je očišćen.');
  });

  loadAdminLogFromStorage();
  renderAdminActivityLog();

  updateAdminChatToggleUI();

  function renderSpectateChatThread() {
    const spThread = document.getElementById('spectate-chat-thread');
    if (!spThread || !fbCtx.spectatingTargetId) return;
    spThread.replaceChildren();

    const sel = fbCtx.adminPlayersCache.find(p => p.id === fbCtx.spectatingTargetId);
    const pName = sel?.nickname || fbCtx.spectatingTargetId;
    const inbox = Array.isArray(sel?.chatInbox)
      ? sel.chatInbox.map(m => ({ id: m.id, from: 'player', text: m.text, sentAtMs: m.sentAtMs || 0 }))
      : [];
    const replies = Array.isArray(fbCtx.adminChatHistory[fbCtx.spectatingTargetId])
      ? fbCtx.adminChatHistory[fbCtx.spectatingTargetId]
      : [];
    const combined = [...inbox, ...replies].sort((a, b) => (a.sentAtMs || 0) - (b.sentAtMs || 0));

    if (combined.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'admin-chat-empty';
      empty.textContent = `Nema poruka s ${pName}. Napiši mu poruku ispod!`;
      spThread.appendChild(empty);
      return;
    }

    combined.slice(-20).forEach(msg => {
      const bubble = document.createElement('div');
      bubble.className = `chat-msg-bubble ${msg.from === 'admin' ? 'from-admin' : 'from-player'}`;
      const meta = document.createElement('div');
      meta.className = 'chat-msg-meta';
      const who = document.createElement('span');
      who.textContent = msg.from === 'admin' ? 'WUKS (TI)' : pName;
      const tm = document.createElement('span');
      tm.textContent = formatChatTime(msg.sentAtMs);
      meta.append(who, tm);
      const body = document.createElement('div');
      body.textContent = String(msg.text || '');
      bubble.append(meta, body);
      spThread.appendChild(bubble);
    });
    spThread.scrollTop = spThread.scrollHeight;
  }

  function renderAdminPlayersList() {
    const listEl = document.getElementById('admin-players-list');
    const countEl = document.getElementById('admin-online-count');
    const searchVal = (document.getElementById('admin-player-search')?.value || '').trim().toLowerCase();
    const broadcastBtn = document.getElementById('btn-select-all-online');
    const targetLabel = document.getElementById('admin-target-label');
    const targetDetails = document.getElementById('admin-target-details');
    const resetPinBtn = document.getElementById('btn-reset-user-pin');
    const spectateBtn = document.getElementById('btn-start-spectate');
    const setMaxBtn = document.getElementById('btn-admin-set-max471');
    const setDefBtn = document.getElementById('btn-admin-set-default');

    if (!listEl) return;
    listEl.replaceChildren();

    const sorted = [...fbCtx.adminPlayersCache].sort((a, b) => {
      const aUnread = getUnreadChatCountForPlayer(a) > 0 ? 1 : 0;
      const bUnread = getUnreadChatCountForPlayer(b) > 0 ? 1 : 0;
      if (aUnread !== bUnread) return bUnread - aUnread;
      const aOn = isPlayerCurrentlyOnline(a) ? 1 : 0;
      const bOn = isPlayerCurrentlyOnline(b) ? 1 : 0;
      if (aOn !== bOn) return bOn - aOn;
      return (b.lastSeenMs || 0) - (a.lastSeenMs || 0);
    });

    const onlinePlayers = sorted.filter(isPlayerCurrentlyOnline);
    if (countEl) countEl.textContent = `${onlinePlayers.length} online`;

    broadcastBtn.classList.toggle('active-target', fbCtx.selectedTargetId === '__ALL_ONLINE__');

    // Ažuriraj prikaz odabrane mete
    if (fbCtx.selectedTargetId === '__ALL_ONLINE__') {
      targetLabel.textContent = `📢 SVI ONLINE IGRAČI (${onlinePlayers.length})`;
      targetDetails.textContent = 'Troll komanda šalje se istovremeno svim aktivnim igračima.';
      resetPinBtn.classList.add('hidden');
      spectateBtn?.classList.add('hidden');
      setMaxBtn?.classList.remove('hidden');
      setDefBtn?.classList.remove('hidden');
    } else if (fbCtx.selectedTargetId) {
      const sel = fbCtx.adminPlayersCache.find(p => p.id === fbCtx.selectedTargetId);
      if (sel) {
        if (adminDialog && adminDialog.open && fbCtx.adminUnlocked) {
          markPlayerChatRead(sel.id);
        }
        const isOn = isPlayerCurrentlyOnline(sel);
        targetLabel.textContent = `${sel.nickname || sel.id} ${isOn ? '(ONLINE)' : '(OFFLINE)'}`;
        const presetTxt = sel.preset === 'max471' ? 'Five Nights At Max471' : 'Klasična / Vlastita';
        const stateTxt = sel.screen === 'PLAYING'
          ? `U igri: Noć ${sel.selectedNight || 1}, ${sel.currentHour === 0 ? 12 : (sel.currentHour || 12)}:00 AM, ${sel.power ?? 100}% struje`
          : `Ekran: ${sel.screen || 'MENU'}`;
        targetDetails.textContent = `Verzija: ${presetTxt} • ${stateTxt}`;
        resetPinBtn.classList.remove('hidden');
        setMaxBtn?.classList.remove('hidden');
        setDefBtn?.classList.remove('hidden');
        if (spectateBtn) {
          const canSpectate = sel.id !== 'wuks' && isOn;
          spectateBtn.classList.toggle('hidden', !canSpectate);
        }
      }
    } else {
      targetLabel.textContent = 'Nije odabran igrač';
      targetDetails.textContent = 'Klikni na igrača s lijeve strane za slanje troll komandi.';
      resetPinBtn.classList.add('hidden');
      spectateBtn?.classList.add('hidden');
      setMaxBtn?.classList.add('hidden');
      setDefBtn?.classList.add('hidden');
    }

    const filtered = sorted.filter(p => {
      if (!searchVal) return true;
      return (p.nickname || p.id || '').toLowerCase().includes(searchVal);
    });

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-players-note';
      empty.textContent = fbCtx.ready
        ? 'Nema pronađenih igrača.'
        : 'Konekcija nije aktivna — provjeri internet vezu.';
      listEl.appendChild(empty);
      renderAdminChatThread();
      return;
    }

    filtered.forEach(p => {
      const isOn = isPlayerCurrentlyOnline(p);
      const unreadCount = getUnreadChatCountForPlayer(p);
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'admin-player-item' + (fbCtx.selectedTargetId === p.id ? ' selected' : '');

      const topRow = document.createElement('div');
      topRow.className = 'ap-top';

      const nameWrap = document.createElement('span');
      nameWrap.textContent = `${isOn ? '🟢' : '⚫'} ${p.nickname || p.id}`;
      if (unreadCount > 0) {
        const badge = document.createElement('span');
        badge.className = 'ap-unread-badge';
        badge.textContent = `💬 ${unreadCount}`;
        nameWrap.appendChild(badge);
      }

      const presetTag = document.createElement('span');
      presetTag.className = 'ap-preset-tag';
      presetTag.textContent = p.preset === 'max471' ? 'MAX471' : 'DEFAULT';

      topRow.append(nameWrap, presetTag);

      const metaRow = document.createElement('div');
      metaRow.className = 'ap-meta';
      if (p.screen === 'PLAYING') {
        const hr = p.currentHour === 0 ? 12 : (p.currentHour || 12);
        metaRow.textContent = `🎮 U IGRI: Noć ${p.selectedNight || 1} • ${hr}:00 AM • ⚡${p.power ?? 100}%`;
      } else {
        metaRow.textContent = `📺 Status: ${p.screen || 'MENU'}`;
      }

      item.append(topRow, metaRow);
      item.addEventListener('click', () => {
        fbCtx.selectedTargetId = p.id;
        markPlayerChatRead(p.id);
        renderAdminPlayersList();
        renderAdminChatThread();
        setAdminFeedback(`🎯 Odabrana meta: ${p.nickname || p.id}`);
      });

      listEl.appendChild(item);
    });

    renderAdminChatThread();
  }

  function startAdminPlayersWatcher() {
    if (state.playerProfile && fbCtx.adminPlayersCache.length === 0) {
      fbCtx.adminPlayersCache = [{
        id: state.playerProfile.id,
        nickname: state.playerProfile.nickname,
        preset: state.activePreset,
        screen: state.screen,
        selectedNight: state.selectedNight,
        currentHour: state.currentHour,
        power: Math.ceil(state.power),
        online: true,
        lastSeenMs: Date.now()
      }];
      if (!fbCtx.selectedTargetId) fbCtx.selectedTargetId = state.playerProfile.id;
    }
    if (fbCtx.adminPlayersUnsub || !fbCtx.ready || !fbCtx.db) {
      renderAdminPlayersList();
      return;
    }
    const { collection, onSnapshot } = fbCtx.fns;
    fbCtx.adminPlayersUnsub = onSnapshot(collection(fbCtx.db, 'players'), snap => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (docs.length > 0) {
        fbCtx.adminPlayersCache = docs;
      }

      // Provjeri pristigle nove chat poruke i odgovore na pitanja od igrača prema Wuksu
      if (isCurrentUserWuks()) {
        docs.forEach(p => {
          if (p.id === 'wuks') return;

          if (Array.isArray(p.chatInbox)) {
            p.chatInbox.forEach(m => {
              if (!m || !m.id) return;
              const seenKey = `${p.id}:${m.id}`;
              if (fbCtx.adminSeenMsgIds.has(seenKey)) return;
              fbCtx.adminSeenMsgIds.add(seenKey);

              // Upiši svaku pristiglu poruku u Admin Log
              appendAdminLog({
                id: `chatin_${seenKey}`,
                type: 'chat_in',
                playerId: p.id,
                playerName: p.nickname || p.id,
                text: `${p.nickname || p.id}: "${m.text}"`,
                ts: m.sentAtMs || Date.now()
              });

              // Samo svježe poruke poslane tijekom ove sesije aktiviraju zvučnu / toast obavijest
              if ((m.sentAtMs || 0) >= fbCtx.sessionStartMs - 3000) {
                const panelOpenOnSamePlayer = Boolean(
                  (adminDialog && adminDialog.open && fbCtx.adminUnlocked && fbCtx.selectedTargetId === p.id) ||
                  (state.spectateMode && fbCtx.spectatingTargetId === p.id)
                );
                if (panelOpenOnSamePlayer) {
                  markPlayerChatRead(p.id);
                  audio.init();
                  audio.playCamBlip();
                } else {
                  showAdminIncomingMessageToast(p, m);
                }
              }
            });
          }

          // Evidentiraj odgovor igrača na Custom Pitanje u Admin Logu
          if (p.lastQuestionAnswer && p.lastQuestionAnswer.id) {
            const ans = p.lastQuestionAnswer;
            const ansKey = `${p.id}:${ans.id}:${ans.answeredAtMs || 0}`;
            if (!fbCtx.adminSeenAnswerIds.has(ansKey)) {
              fbCtx.adminSeenAnswerIds.add(ansKey);
              if ((ans.answeredAtMs || 0) >= fbCtx.sessionStartMs - 10000) {
                appendAdminLog({
                  id: `qans_${ansKey}`,
                  type: 'question_ans',
                  playerId: p.id,
                  playerName: p.nickname || p.id,
                  text: `${p.nickname || p.id} odgovorio "${ans.chosenLabel}" (${ans.isCorrect ? 'TOČNO ✅' : 'KRIVO ❌'}) na: "${ans.question}"`,
                  ts: ans.answeredAtMs || Date.now()
                });
                setAdminFeedback(`❓ ${p.nickname || p.id} je odgovorio "${ans.chosenLabel}" (${ans.isCorrect ? 'TOČNO' : 'KRIVO'})!`);
              }
            }
          }
        });
      }

      // Ako admin trenutno spectatea igrača, ažuriraj prikaz uživo čim stigne novi snapshot!
      if (state.spectateMode && fbCtx.spectatingTargetId) {
        const spTarget = docs.find(d => d.id === fbCtx.spectatingTargetId);
        if (spTarget && typeof window.applySpectatePlayerDoc === 'function') {
          window.applySpectatePlayerDoc(spTarget);
        }
        renderSpectateChatThread();
      }

      if (!fbCtx.selectedTargetId && state.playerProfile) {
        fbCtx.selectedTargetId = state.playerProfile.id;
      }
      renderAdminPlayersList();
    }, err => {
      setAdminFeedback(`❌ Greška konekcije: ${err.message}`, true);
      renderAdminPlayersList();
    });
  }

  document.getElementById('admin-player-search').addEventListener('input', () => {
    renderAdminPlayersList();
  });

  document.getElementById('btn-select-all-online').addEventListener('click', () => {
    fbCtx.selectedTargetId = '__ALL_ONLINE__';
    renderAdminPlayersList();
    setAdminFeedback('📢 Odabrano slanje svim trenutno ONLINE igračima!');
  });

  document.getElementById('btn-reset-user-pin').addEventListener('click', async () => {
    if (!isCurrentUserWuks() || !fbCtx.adminUnlocked || !fbCtx.adminWriteKey) return;
    if (!fbCtx.selectedTargetId || fbCtx.selectedTargetId === '__ALL_ONLINE__') return;
    if (!fbCtx.ready || !fbCtx.db) return;
    const targetId = fbCtx.selectedTargetId;
    const target = fbCtx.adminPlayersCache.find(p => p.id === targetId);
    const label = target?.nickname || targetId;
    try {
      const { writeBatch, doc } = fbCtx.fns;
      const seq = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      const batch = writeBatch(fbCtx.db);
      batch.set(doc(fbCtx.db, 'admin_nonces', `reset_${targetId}`), {
        key: fbCtx.adminWriteKey,
        seq,
        target: targetId
      });
      batch.delete(doc(fbCtx.db, 'players', targetId));
      batch.delete(doc(fbCtx.db, 'player_auth', targetId));
      await batch.commit();
      setAdminFeedback(`🗑️ Profil i PIN igrača "${label}" su resetirani. Sada može upisati novi PIN.`);
      fbCtx.selectedTargetId = null;
      renderAdminPlayersList();
    } catch (err) {
      setAdminFeedback(`❌ Greška pri resetiranju profila: ${err.message}`, true);
    }
  });

  // Kompresija učitane slike za custom jumpscare (kako bi stala u Firestore dokument < 150 KB)
  document.getElementById('troll-js-file').addEventListener('change', e => {
    const file = e.target.files?.[0];
    const statusEl = document.getElementById('troll-custom-img-status');
    if (!file) {
      fbCtx.uploadedJumpImgDataUrl = null;
      if (statusEl) statusEl.textContent = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = ev => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 280;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const cw = Math.max(1, Math.round(img.width * scale));
        const ch = Math.max(1, Math.round(img.height * scale));
        const off = document.createElement('canvas');
        off.width = cw;
        off.height = ch;
        off.getContext('2d').drawImage(img, 0, 0, cw, ch);
        fbCtx.uploadedJumpImgDataUrl = off.toDataURL('image/webp', 0.82);
        if (statusEl) statusEl.textContent = `✅ Učitana vlastita slika za jumpscare (${file.name})!`;
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });

  async function dispatchTrollToTarget(type, payload, description) {
    if (!isCurrentUserWuks() || !fbCtx.adminUnlocked || !fbCtx.adminWriteKey) return;
    if (!fbCtx.selectedTargetId) {
      setAdminFeedback('⚠️ Prvo klikni na igrača s lijeve strane (ili "SVI ONLINE IGRAČI")!', true);
      return;
    }

    if (!fbCtx.ready || !fbCtx.db) {
      if (state.playerProfile && fbCtx.selectedTargetId === state.playerProfile.id) {
        executeIncomingTrollCommand({ type, payload, sentAtMs: Date.now() });
        setAdminFeedback(`✅ (Lokalno) Izvršeno: ${description}`);
      } else {
        setAdminFeedback('❌ Konekcija nije aktivna!', true);
      }
      return;
    }

    const { writeBatch, collection, doc, serverTimestamp } = fbCtx.fns;
    let targetIds = [];
    if (fbCtx.selectedTargetId === '__ALL_ONLINE__') {
      targetIds = fbCtx.adminPlayersCache.filter(isPlayerCurrentlyOnline).map(p => p.id);
      if (targetIds.length === 0) {
        setAdminFeedback('⚠️ Trenutno nema nijednog ONLINE igrača.', true);
        return;
      }
    } else {
      targetIds = [fbCtx.selectedTargetId];
    }

    try {
      await Promise.all(targetIds.map(tid => {
        const batch = writeBatch(fbCtx.db);
        const cmdRef = doc(collection(fbCtx.db, 'players', tid, 'commands'));
        const seq = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        batch.set(doc(fbCtx.db, 'admin_nonces', cmdRef.id), {
          key: fbCtx.adminWriteKey,
          seq,
          target: tid
        });
        batch.set(cmdRef, {
          type,
          payload,
          sentAtMs: Date.now(),
          createdAt: serverTimestamp()
        });
        return batch.commit();
      }));
      const targetName = fbCtx.selectedTargetId === '__ALL_ONLINE__'
        ? `SVIM ONLINE IGRAČIMA (${targetIds.length})`
        : (fbCtx.adminPlayersCache.find(p => p.id === fbCtx.selectedTargetId)?.nickname || fbCtx.selectedTargetId);
      setAdminFeedback(`🚀 Poslano [${description}] -> ${targetName}!`);
      appendAdminLog({
        type: type === 'admin_chat_reply' ? 'chat_out' : 'troll',
        playerId: fbCtx.selectedTargetId,
        playerName: targetName,
        text: `${type === 'admin_chat_reply' ? 'Odgovor' : 'Poslano'} -> ${targetName}: ${description}`,
        ts: Date.now()
      });
    } catch (err) {
      if (state.playerProfile && targetIds.includes(state.playerProfile.id)) {
        executeIncomingTrollCommand({ type, payload, sentAtMs: Date.now() });
        setAdminFeedback(`⚠️ Poslužitelj odbio slanje (${err.code || 'greška'}), izvršeno lokalno na tvom ekranu!`, true);
      } else {
        setAdminFeedback(`❌ Greška pri slanju komande: ${err.message}`, true);
      }
    }
  }

  // Gumbi za slanje Custom Teksta i Lažnog Poziva
  document.getElementById('btn-send-text').addEventListener('click', () => {
    const text = document.getElementById('troll-custom-text').value.trim();
    if (!text) {
      setAdminFeedback('⚠️ Upiši tekst poruke koju želiš poslati igraču!', true);
      document.getElementById('troll-custom-text').focus();
      return;
    }
    const style = document.getElementById('troll-text-style').value;
    const duration = Number(document.getElementById('troll-text-dur').value) || 7;
    const caller = document.getElementById('troll-caller-name')?.value.trim() || 'WUKS';
    dispatchTrollToTarget('custom_text', { text, style, duration, caller }, `Tekst: "${text}"`);
  });

  document.getElementById('btn-send-phone').addEventListener('click', () => {
    const text = document.getElementById('troll-custom-text').value.trim();
    if (!text) {
      setAdminFeedback('⚠️ Upiši tekst poruke za lažni telefonski poziv!', true);
      document.getElementById('troll-custom-text').focus();
      return;
    }
    const caller = document.getElementById('troll-caller-name').value.trim() || 'WUKS';
    dispatchTrollToTarget('phone_call', { text, caller }, `Poziv od ${caller}`);
  });

  // Gumbi za Custom Jumpscare (Fake i Pravi)
  function collectJumpscarePayload() {
    const charId = document.getElementById('troll-js-char').value;
    const cry = document.getElementById('troll-js-cry').value.trim();
    const urlInp = document.getElementById('troll-js-img-url').value.trim();
    const customImgSrc = fbCtx.uploadedJumpImgDataUrl || urlInp || '';
    return { charId, cry, customImgSrc };
  }

  document.getElementById('btn-send-fake-js').addEventListener('click', () => {
    const payload = collectJumpscarePayload();
    dispatchTrollToTarget('fake_jumpscare', payload, `Fake Jumpscare (${payload.charId})`);
  });

  document.getElementById('btn-send-lethal-js').addEventListener('click', () => {
    const payload = collectJumpscarePayload();
    dispatchTrollToTarget('lethal_jumpscare', payload, `Pravi Jumpscare (${payload.charId})`);
  });

  // Brze 1-klik Troll opcije (radi i za Admin Panel i za Spectate Troll Modal!)
  document.querySelectorAll('.troll-qbtn').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.troll;
      const label = btn.textContent.trim();
      dispatchTrollToTarget('quick_troll', { action }, label);
    });
  });

  // Admin daljinska promjena verzije igre igraču (Max471 / Klasična)
  document.getElementById('btn-admin-set-max471')?.addEventListener('click', () => {
    dispatchTrollToTarget('switch_preset', { preset: 'max471' }, 'Promjena verzije -> Five Nights At Max471 🔥');
  });
  document.getElementById('btn-admin-set-default')?.addEventListener('click', () => {
    dispatchTrollToTarget('switch_preset', { preset: 'default' }, 'Promjena verzije -> Five Nights at Balkan (Klasična)');
  });
  document.getElementById('btn-sp-set-max471')?.addEventListener('click', () => {
    dispatchTrollToTarget('switch_preset', { preset: 'max471' }, 'Promjena verzije -> Five Nights At Max471 🔥');
  });
  document.getElementById('btn-sp-set-default')?.addEventListener('click', () => {
    dispatchTrollToTarget('switch_preset', { preset: 'default' }, 'Promjena verzije -> Five Nights at Balkan (Klasična)');
  });

  // Custom Poziv s Pitanjem (Admin Panel)
  document.getElementById('btn-send-custom-question')?.addEventListener('click', () => {
    const title = (document.getElementById('troll-q-title')?.value || '').trim() || '☎️ JAVI SE WUKSU NA TELEFON';
    const question = (document.getElementById('troll-q-text')?.value || '').trim();
    if (!question) {
      setAdminFeedback('⚠️ Upiši tekst pitanja koje želiš postaviti igraču!', true);
      document.getElementById('troll-q-text')?.focus();
      return;
    }
    const opt1 = (document.getElementById('troll-q-opt1')?.value || '').trim() || '✅ DA';
    const opt2 = (document.getElementById('troll-q-opt2')?.value || '').trim() || '❌ NE';
    const correct = document.getElementById('troll-q-correct')?.value || '1';
    const reward = document.getElementById('troll-q-reward')?.value || 'power_15';
    const penalty = document.getElementById('troll-q-penalty')?.value || 'power_15';
    const id = `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    dispatchTrollToTarget(
      'custom_question_call',
      { id, title, question, opt1, opt2, correct, reward, penalty },
      `Custom Pitanje: "${question}" (${opt1} / ${opt2})`
    );
  });

  // --------------------------------------------------------------------------
  // ADMIN LIVE SPECTATE SUSTAV (NULTI FIREBASE OVERHEAD KAD SE NE SPECTATEA)
  // --------------------------------------------------------------------------
  const spectateBarEl = document.getElementById('spectate-hud-bar');
  const spectateNameEl = document.getElementById('spectate-player-name');
  const spectateTelemetryEl = document.getElementById('spectate-telemetry-pill');
  const spectateStatusBannerEl = document.getElementById('spectate-status-banner');
  const spectateTrollDialog = document.getElementById('spectate-troll-dialog');

  async function publishWuksSpectateLease(targetId) {
    if (!isCurrentUserWuks() || !state.playerProfile?.playerWriteKey || !fbCtx.ready || !fbCtx.db) return;
    fbCtx.spectatingTargetId = targetId || null;
    fbCtx.spectatingUntilMs = targetId ? (Date.now() + 30000) : 0;
    try {
      const { serverTimestamp } = fbCtx.fns;
      await writeOwnPlayerDoc(state.playerProfile.id, state.playerProfile.playerWriteKey, {
        nickname: state.playerProfile.nickname,
        lockHash: state.playerProfile.lockHash,
        adminChatEnabled: fbCtx.adminChatEnabled,
        spectatingTargetId: fbCtx.spectatingTargetId,
        spectatingUntilMs: fbCtx.spectatingUntilMs,
        online: true,
        lastSeenMs: Date.now(),
        lastSeen: serverTimestamp()
      }, true);
    } catch (_) { }
  }

  async function applySpectatePlayerDoc(pDoc) {
    if (!state.spectateMode || !pDoc) return;
    const f = pDoc.spectateFrame || null;
    const pName = pDoc.nickname || pDoc.id;
    if (spectateNameEl) spectateNameEl.textContent = pName;

    const targetPreset = (f?.preset || pDoc.preset) === 'max471' ? 'max471' : 'default';
    if (state.activePreset !== targetPreset) {
      await applyGamePreset(targetPreset);
    }

    const pScreen = f?.screen || pDoc.screen || 'MENU';
    const isPlaying = pScreen === 'PLAYING';

    if (spectateStatusBannerEl) {
      if (!isPlayerCurrentlyOnline(pDoc)) {
        spectateStatusBannerEl.textContent = `⚫ ${pName} je trenutno OFFLINE.`;
        spectateStatusBannerEl.classList.remove('hidden');
      } else if (!isPlaying) {
        spectateStatusBannerEl.textContent = `📺 ${pName} je trenutno na ekranu: ${pScreen} (čim pokrene noć, prikazat će se uživo!)`;
        spectateStatusBannerEl.classList.remove('hidden');
      } else if (!f || (Date.now() - (f.ts || 0)) > 15000) {
        spectateStatusBannerEl.textContent = `📡 Spajanje na prijenos uživo igrača ${pName}...`;
        spectateStatusBannerEl.classList.remove('hidden');
      } else {
        spectateStatusBannerEl.classList.add('hidden');
      }
    }

    if (isPlaying && f) {
      state.screen = 'PLAYING';
      state.selectedNight = f.selectedNight ?? pDoc.selectedNight ?? 1;
      state.currentHour = f.currentHour ?? pDoc.currentHour ?? 0;
      state.power = typeof f.power === 'number' ? f.power : (pDoc.power ?? 100);
      state.usageLevel = f.usageLevel ?? 1;
      state.powerOut = Boolean(f.powerOut);
      state.tapeCharge = typeof f.tapeCharge === 'number' ? f.tapeCharge : 100;
      state.windingTape = Boolean(f.windingTape);
      state.spectateTargetPanX = typeof f.panX === 'number' ? f.panX : 260;
      state.camOpen = Boolean(f.camOpen);
      state.currentCam = f.currentCam || '1A';
      state.leftDoorClosed = Boolean(f.leftDoorClosed);
      state.rightDoorClosed = Boolean(f.rightDoorClosed);
      state.leftLightOn = Boolean(f.leftLightOn);
      state.rightLightOn = Boolean(f.rightLightOn);
      if (f.entities) {
        state.entities.mudja.loc = f.entities.mudja || '1A';
        state.entities.baka.loc = f.entities.baka || '1A';
        state.entities.choda.loc = f.entities.choda || '1A';
        state.entities.omco.stage = f.entities.omcoStage ?? 0;
        state.entities.omco.sprinting = Boolean(f.entities.omcoSprinting);
        state.entities.omco.sprintTimer = f.entities.omcoSprintTimer ?? 0;
        state.entities.puppet.released = Boolean(f.entities.puppetReleased);
      }
      if (f.goldenFreddy) {
        state.goldenFreddy.inOffice = Boolean(f.goldenFreddy.inOffice);
        state.goldenFreddy.posterActive = Boolean(f.goldenFreddy.posterActive);
      }

      document.getElementById('hud-layer')?.classList.remove('hidden');
      document.getElementById('hud-night').textContent = state.selectedNight === 6 ? 'CUSTOM NIGHT' : `NOĆ ${state.selectedNight}`;
      document.getElementById('hud-clock').textContent = `${state.currentHour === 0 ? 12 : state.currentHour}:00 AM`;
      updateHUD();
    } else if (isPlaying) {
      state.screen = 'PLAYING';
      state.selectedNight = pDoc.selectedNight ?? 1;
      state.currentHour = pDoc.currentHour ?? 0;
      state.power = pDoc.power ?? 100;
      state.camOpen = Boolean(pDoc.camOpen);
      document.getElementById('hud-layer')?.classList.remove('hidden');
      updateHUD();
    } else {
      state.screen = 'PLAYING';
      state.camOpen = false;
      state.monitorAnim = 0;
      document.getElementById('hud-layer')?.classList.add('hidden');
    }

    if (spectateTelemetryEl) {
      const hr = (f?.currentHour ?? pDoc.currentHour ?? 0) === 0 ? 12 : (f?.currentHour ?? pDoc.currentHour);
      const pwr = Math.ceil(f?.power ?? pDoc.power ?? 100);
      const viewLabel = isPlaying
        ? (state.camOpen ? `📹 CAM ${state.currentCam}` : '🏢 URED')
        : `📺 ${pScreen}`;
      const doorsLabel = isPlaying
        ? ` • L:${state.leftDoorClosed ? '🔒' : '🔓'} D:${state.rightDoorClosed ? '🔒' : '🔓'}`
        : '';
      spectateTelemetryEl.textContent = `Noć ${f?.selectedNight ?? pDoc.selectedNight ?? 1} • ${hr}:00 AM • ⚡${pwr}% • ${viewLabel}${doorsLabel}`;
    }
  }

  window.applySpectatePlayerDoc = applySpectatePlayerDoc;

  async function startAdminSpectate(targetId) {
    if (!isCurrentUserWuks() || !fbCtx.adminUnlocked || !targetId || targetId === '__ALL_ONLINE__' || targetId === 'wuks') return;
    if (state.cleanView && typeof window.cleanView === 'function') {
      window.cleanView(false);
    }

    if (!state.spectateMode) {
      state.spectateBackup = {
        screen: state.screen,
        activePreset: state.activePreset,
        selectedNight: state.selectedNight,
        currentHour: state.currentHour,
        power: state.power,
        usageLevel: state.usageLevel,
        powerOut: state.powerOut,
        panX: state.panX,
        camOpen: state.camOpen,
        monitorAnim: state.monitorAnim,
        monitorState: state.monitorState,
        currentCam: state.currentCam,
        tapeCharge: state.tapeCharge,
        windingTape: state.windingTape,
        leftDoorClosed: state.leftDoorClosed,
        rightDoorClosed: state.rightDoorClosed,
        leftLightOn: state.leftLightOn,
        rightLightOn: state.rightLightOn,
        entities: JSON.parse(JSON.stringify(state.entities)),
        goldenFreddy: JSON.parse(JSON.stringify(state.goldenFreddy))
      };
    }

    state.spectateMode = true;
    fbCtx.selectedTargetId = targetId;

    if (adminDialog && adminDialog.open) adminDialog.close();
    stopTitleScreenVideo();
    document.getElementById('menu-screen')?.classList.add('hidden');
    document.getElementById('cam-toggle-bar')?.classList.add('hidden');
    document.getElementById('phone-box')?.classList.add('hidden');
    if (typeof audio !== 'undefined' && audio.updateContinuousAudio) {
      audio.updateContinuousAudio(false, false, false, false);
    }

    spectateBarEl?.classList.remove('hidden');

    const pDoc = fbCtx.adminPlayersCache.find(p => p.id === targetId);
    const pName = pDoc?.nickname || targetId;
    if (spectateNameEl) spectateNameEl.textContent = pName;
    const modalTargetEl = document.getElementById('spectate-modal-target');
    if (modalTargetEl) modalTargetEl.textContent = pName;

    appendAdminLog({
      type: 'spectate',
      playerId: targetId,
      playerName: pName,
      text: `Pokrenut Spectate uživo -> ${pName}`,
      ts: Date.now()
    });

    await publishWuksSpectateLease(targetId);
    if (fbCtx.spectateLeaseTimer) clearInterval(fbCtx.spectateLeaseTimer);
    fbCtx.spectateLeaseTimer = setInterval(() => {
      if (state.spectateMode && fbCtx.spectatingTargetId) {
        publishWuksSpectateLease(fbCtx.spectatingTargetId);
      }
    }, 10000);

    if (pDoc) {
      await applySpectatePlayerDoc(pDoc);
    }
    renderSpectateChatThread();
  }

  async function stopAdminSpectate(reopenAdmin = false) {
    const prevTarget = fbCtx.spectatingTargetId;
    if (fbCtx.spectateLeaseTimer) {
      clearInterval(fbCtx.spectateLeaseTimer);
      fbCtx.spectateLeaseTimer = null;
    }
    if (spectateTrollDialog && spectateTrollDialog.open) {
      spectateTrollDialog.close();
    }
    spectateBarEl?.classList.add('hidden');
    spectateStatusBannerEl?.classList.add('hidden');

    state.spectateMode = false;
    await publishWuksSpectateLease(null);

    if (prevTarget) {
      const pDoc = fbCtx.adminPlayersCache.find(p => p.id === prevTarget);
      appendAdminLog({
        type: 'spectate',
        playerId: prevTarget,
        playerName: pDoc?.nickname || prevTarget,
        text: `Završen Spectate -> ${pDoc?.nickname || prevTarget}`,
        ts: Date.now()
      });
    }

    const b = state.spectateBackup;
    state.spectateBackup = null;
    if (b) {
      if (state.activePreset !== b.activePreset) {
        await applyGamePreset(b.activePreset);
      }
      state.screen = b.screen;
      state.selectedNight = b.selectedNight;
      state.currentHour = b.currentHour;
      state.power = b.power;
      state.usageLevel = b.usageLevel;
      state.powerOut = b.powerOut;
      state.panX = b.panX;
      state.camOpen = b.camOpen;
      state.monitorAnim = b.monitorAnim;
      state.monitorState = b.monitorState;
      state.currentCam = b.currentCam;
      state.tapeCharge = b.tapeCharge;
      state.windingTape = b.windingTape;
      state.leftDoorClosed = b.leftDoorClosed;
      state.rightDoorClosed = b.rightDoorClosed;
      state.leftLightOn = b.leftLightOn;
      state.rightLightOn = b.rightLightOn;
      state.entities = b.entities;
      state.goldenFreddy = b.goldenFreddy;
    } else {
      state.screen = 'MENU';
    }

    document.getElementById('cam-toggle-bar')?.classList.remove('hidden');
    if (state.screen === 'MENU') {
      document.getElementById('menu-screen')?.classList.remove('hidden');
      document.getElementById('hud-layer')?.classList.add('hidden');
      syncTitleScreenVideo();
    } else if (state.screen === 'PLAYING') {
      document.getElementById('menu-screen')?.classList.add('hidden');
      document.getElementById('hud-layer')?.classList.remove('hidden');
      updateHUD();
    }

    if (reopenAdmin && typeof window.openWuksAdminPanel === 'function') {
      window.openWuksAdminPanel();
    }
  }

  window.stopAdminSpectate = stopAdminSpectate;

  function openSpectateTrollModal(focusChat = false) {
    if (!state.spectateMode || !spectateTrollDialog) return;
    const pDoc = fbCtx.adminPlayersCache.find(p => p.id === fbCtx.spectatingTargetId);
    const modalTargetEl = document.getElementById('spectate-modal-target');
    if (modalTargetEl) modalTargetEl.textContent = pDoc?.nickname || fbCtx.spectatingTargetId || '-';
    renderSpectateChatThread();
    if (!spectateTrollDialog.open) {
      spectateTrollDialog.showModal();
    }
    if (focusChat) {
      setTimeout(() => document.getElementById('spectate-chat-input')?.focus(), 60);
    }
  }

  window.openSpectateTrollModal = openSpectateTrollModal;

  document.getElementById('btn-start-spectate')?.addEventListener('click', () => {
    if (fbCtx.selectedTargetId && fbCtx.selectedTargetId !== '__ALL_ONLINE__' && fbCtx.selectedTargetId !== 'wuks') {
      startAdminSpectate(fbCtx.selectedTargetId);
    }
  });

  document.getElementById('btn-spectate-open-trolls')?.addEventListener('click', () => {
    openSpectateTrollModal(false);
  });

  document.getElementById('btn-spectate-open-chat')?.addEventListener('click', () => {
    openSpectateTrollModal(true);
  });

  document.getElementById('btn-spectate-exit')?.addEventListener('click', () => {
    stopAdminSpectate(true);
  });

  document.getElementById('btn-close-spectate-trolls')?.addEventListener('click', () => {
    if (spectateTrollDialog?.open) spectateTrollDialog.close();
  });

  // Spectate Modal akcije (Chat, Tekst/Poziv, Jumpscare, Custom Pitanje)
  document.getElementById('spectate-chat-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!fbCtx.spectatingTargetId) return;
    const inp = document.getElementById('spectate-chat-input');
    const text = (inp?.value || '').trim();
    if (!text) return;
    fbCtx.selectedTargetId = fbCtx.spectatingTargetId;
    const msgId = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const sentAtMs = Date.now();
    if (!fbCtx.adminChatHistory[fbCtx.spectatingTargetId]) fbCtx.adminChatHistory[fbCtx.spectatingTargetId] = [];
    fbCtx.adminChatHistory[fbCtx.spectatingTargetId].push({ id: msgId, from: 'admin', text, sentAtMs });
    if (inp) inp.value = '';
    renderSpectateChatThread();
    renderAdminChatThread();
    await dispatchTrollToTarget('admin_chat_reply', { id: msgId, text, sender: 'WUKS', sentAtMs }, `Chat odgovor: "${text}"`);
  });

  document.getElementById('btn-sp-send-text')?.addEventListener('click', () => {
    const text = (document.getElementById('sp-troll-text')?.value || '').trim();
    if (!text) {
      setAdminFeedback('⚠️ Upiši tekst poruke za igrača!', true);
      return;
    }
    const style = document.getElementById('sp-troll-style')?.value || 'horror';
    dispatchTrollToTarget('custom_text', { text, style, duration: 7, caller: 'WUKS' }, `Tekst: "${text}"`);
  });

  document.getElementById('btn-sp-send-phone')?.addEventListener('click', () => {
    const text = (document.getElementById('sp-troll-text')?.value || '').trim();
    if (!text) {
      setAdminFeedback('⚠️ Upiši tekst za telefonski poziv!', true);
      return;
    }
    dispatchTrollToTarget('phone_call', { text, caller: 'WUKS' }, `Poziv od WUKS`);
  });

  document.getElementById('btn-sp-fake-js')?.addEventListener('click', () => {
    const charId = document.getElementById('sp-js-char')?.value || 'mudja';
    const cry = (document.getElementById('sp-js-cry')?.value || '').trim();
    dispatchTrollToTarget('fake_jumpscare', { charId, cry, customImgSrc: '' }, `Fake Jumpscare (${charId})`);
  });

  document.getElementById('btn-sp-lethal-js')?.addEventListener('click', () => {
    const charId = document.getElementById('sp-js-char')?.value || 'mudja';
    const cry = (document.getElementById('sp-js-cry')?.value || '').trim();
    dispatchTrollToTarget('lethal_jumpscare', { charId, cry, customImgSrc: '' }, `Pravi Jumpscare (${charId})`);
  });

  document.getElementById('btn-sp-send-question')?.addEventListener('click', () => {
    const question = (document.getElementById('sp-q-text')?.value || '').trim();
    if (!question) {
      setAdminFeedback('⚠️ Upiši tekst custom pitanja!', true);
      return;
    }
    const opt1 = (document.getElementById('sp-q-opt1')?.value || '').trim() || '✅ DA';
    const opt2 = (document.getElementById('sp-q-opt2')?.value || '').trim() || '❌ NE';
    const correct = document.getElementById('sp-q-correct')?.value || '1';
    const id = `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    dispatchTrollToTarget(
      'custom_question_call',
      { id, title: '☎️ JAVI SE WUKSU NA TELEFON', question, opt1, opt2, correct, reward: 'power_15', penalty: 'power_15' },
      `Custom Pitanje: "${question}" (${opt1} / ${opt2})`
    );
  });

  // Odgovori na Wuks telefonski event (DA / NE)
  document.getElementById('btn-wuks-call-yes')?.addEventListener('click', () => {
    resolveWuksJaroslavaCall(true);
  });
  document.getElementById('btn-wuks-call-no')?.addEventListener('click', () => {
    resolveWuksJaroslavaCall(false);
  });

  // --------------------------------------------------------------------------
  // NESMETANI IGRAČ -> ADMIN CHAT (AKTIVAN DOK JE WUKS ONLINE I CHAT UKLJUČEN)
  // --------------------------------------------------------------------------
  const chatDockEl = document.getElementById('admin-chat-dock');
  const chatFabBtn = document.getElementById('admin-chat-fab');
  const chatPanelEl = document.getElementById('admin-chat-panel');
  const chatCloseBtn = document.getElementById('btn-close-admin-chat');
  const chatFormEl = document.getElementById('player-chat-form');
  const chatInputEl = document.getElementById('player-chat-input');
  const chatMsgsEl = document.getElementById('player-chat-messages');
  const chatFeedbackEl = document.getElementById('player-chat-feedback');
  const chatUnreadBadgeEl = document.getElementById('admin-chat-unread-badge');
  const chatToastEl = document.getElementById('admin-chat-toast');

  function supportsNativePopover(el) {
    return Boolean(el && typeof el.showPopover === 'function' && typeof el.hidePopover === 'function');
  }

  function isAdminAvailableForPlayerChat() {
    if (!state.playerProfile || isCurrentUserWuks()) return false;
    if (!fbCtx.wuksStatusData) return false;
    return isPlayerCurrentlyOnline(fbCtx.wuksStatusData) && fbCtx.wuksStatusData.adminChatEnabled !== false;
  }

  function renderPlayerChatMessages() {
    if (!chatMsgsEl) return;
    chatMsgsEl.replaceChildren();
    if (fbCtx.playerChatLog.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'player-chat-empty';
      empty.textContent = 'Admin Wuks je aktivan! Napiši poruku ispod — igra ostaje potpuno aktivna.';
      chatMsgsEl.appendChild(empty);
      return;
    }

    fbCtx.playerChatLog.forEach(msg => {
      const bubble = document.createElement('div');
      bubble.className = `chat-msg-bubble ${msg.from === 'admin' ? 'from-admin' : 'from-player'}`;

      const meta = document.createElement('div');
      meta.className = 'chat-msg-meta';
      const who = document.createElement('span');
      who.textContent = msg.from === 'admin' ? (msg.sender || 'WUKS (ADMIN)') : 'TI';
      const tm = document.createElement('span');
      tm.textContent = formatChatTime(msg.sentAtMs);
      meta.append(who, tm);

      const body = document.createElement('div');
      body.textContent = String(msg.text || '');

      bubble.append(meta, body);
      chatMsgsEl.appendChild(bubble);
    });
    chatMsgsEl.scrollTop = chatMsgsEl.scrollHeight;
  }

  function updatePlayerChatUnreadUI() {
    if (!chatUnreadBadgeEl) return;
    if (fbCtx.playerChatUnread > 0) {
      chatUnreadBadgeEl.textContent = String(Math.min(99, fbCtx.playerChatUnread));
      chatUnreadBadgeEl.classList.remove('hidden');
    } else {
      chatUnreadBadgeEl.classList.add('hidden');
    }
  }

  function openPlayerAdminChat() {
    if (!chatPanelEl) return;
    fbCtx.playerChatOpen = true;
    fbCtx.playerChatUnread = 0;
    updatePlayerChatUnreadUI();
    chatToastEl?.classList.add('hidden');

    if (supportsNativePopover(chatPanelEl)) {
      try { chatPanelEl.showPopover(); } catch (_) { chatPanelEl.classList.add('is-open'); }
    } else {
      chatPanelEl.classList.add('is-open');
    }
    chatFabBtn?.setAttribute('aria-expanded', 'true');
    renderPlayerChatMessages();
    setTimeout(() => chatInputEl?.focus(), 40);
  }

  function closePlayerAdminChat() {
    if (!chatPanelEl) return;
    fbCtx.playerChatOpen = false;
    if (supportsNativePopover(chatPanelEl)) {
      try { chatPanelEl.hidePopover(); } catch (_) { }
    }
    chatPanelEl.classList.remove('is-open');
    chatFabBtn?.setAttribute('aria-expanded', 'false');
    chatInputEl?.blur();
  }

  window.closePlayerAdminChat = closePlayerAdminChat;

  function syncPlayerAdminChatVisibility() {
    const active = isAdminAvailableForPlayerChat();
    if (chatDockEl) {
      chatDockEl.classList.toggle('hidden', !active);
    }
    if (!active && fbCtx.playerChatOpen) {
      if (chatFeedbackEl) {
        chatFeedbackEl.textContent = 'Admin Wuks trenutno nije aktivan.';
      }
      closePlayerAdminChat();
    }
  }

  chatFabBtn?.addEventListener('click', () => {
    if (fbCtx.playerChatOpen) closePlayerAdminChat();
    else openPlayerAdminChat();
  });

  chatCloseBtn?.addEventListener('click', () => {
    closePlayerAdminChat();
  });

  chatToastEl?.addEventListener('click', () => {
    openPlayerAdminChat();
  });

  chatFormEl?.addEventListener('submit', async e => {
    e.preventDefault();
    if (!state.playerProfile || !state.playerProfile.playerWriteKey) return;
    const text = (chatInputEl?.value || '').trim();
    if (!text) return;

    const now = Date.now();
    if (now - fbCtx.playerChatLastSentMs < 1400) {
      if (chatFeedbackEl) chatFeedbackEl.textContent = '⏳ Pričekaj sekundu prije slanja sljedeće poruke.';
      return;
    }

    if (!isAdminAvailableForPlayerChat()) {
      if (chatFeedbackEl) chatFeedbackEl.textContent = '⚠️ Admin Wuks trenutno nije aktivan.';
      return;
    }

    fbCtx.playerChatLastSentMs = now;
    const msgId = `pl_${now}_${Math.random().toString(36).slice(2, 7)}`;
    const newMsg = { id: msgId, from: 'player', text, sentAtMs: now };
    fbCtx.playerChatLog.push(newMsg);
    if (fbCtx.playerChatLog.length > 40) {
      fbCtx.playerChatLog = fbCtx.playerChatLog.slice(-40);
    }

    if (chatInputEl) {
      chatInputEl.value = '';
      // Na mobitelu odmah spusti tipkovnicu nakon slanja da ne prekriva igru
      if (state.inputMode === 'touch') {
        chatInputEl.blur();
      }
    }
    if (chatFeedbackEl) chatFeedbackEl.textContent = '';
    renderPlayerChatMessages();

    // Zapiši zadnjih 25 poruka igrača u vlastiti Firestore dokument (radi s postojećim sigurnosnim pravilima!)
    const inboxPayload = fbCtx.playerChatLog
      .filter(m => m.from === 'player')
      .slice(-25)
      .map(m => ({ id: m.id, text: m.text, sentAtMs: m.sentAtMs }));

    try {
      await writeOwnPlayerDoc(state.playerProfile.id, state.playerProfile.playerWriteKey, {
        nickname: state.playerProfile.nickname,
        lockHash: state.playerProfile.lockHash,
        chatInbox: inboxPayload,
        lastChatMs: now,
        online: true,
        lastSeenMs: now
      }, true);
    } catch (_) {
      if (chatFeedbackEl) chatFeedbackEl.textContent = '⚠️ Poruka nije stigla do poslužitelja — provjeri vezu.';
    }
  });

  window.receiveAdminChatReply = function (payload = {}) {
    const text = String(payload.text || '').trim();
    if (!text) return;
    const id = payload.id || `adm_${Date.now()}`;
    if (fbCtx.playerChatLog.some(m => m.id === id)) return;

    fbCtx.playerChatLog.push({
      id,
      from: 'admin',
      sender: payload.sender || 'WUKS (ADMIN)',
      text,
      sentAtMs: payload.sentAtMs || Date.now()
    });
    if (fbCtx.playerChatLog.length > 40) {
      fbCtx.playerChatLog = fbCtx.playerChatLog.slice(-40);
    }

    renderPlayerChatMessages();
    audio.init();
    audio.playCamBlip();

    if (!fbCtx.playerChatOpen) {
      fbCtx.playerChatUnread++;
      updatePlayerChatUnreadUI();
      if (chatToastEl) {
        chatToastEl.textContent = `💬 WUKS: "${text}"`;
        chatToastEl.classList.remove('hidden');
        if (fbCtx.playerChatToastTimer) clearTimeout(fbCtx.playerChatToastTimer);
        fbCtx.playerChatToastTimer = setTimeout(() => {
          chatToastEl.classList.add('hidden');
        }, 6500);
      }
    }
  };

  function isMeCurrentlySpectated() {
    if (!state.playerProfile || isCurrentUserWuks() || !fbCtx.wuksStatusData) return false;
    return (
      fbCtx.wuksStatusData.spectatingTargetId === state.playerProfile.id &&
      (fbCtx.wuksStatusData.spectatingUntilMs || 0) > Date.now() &&
      isPlayerCurrentlyOnline(fbCtx.wuksStatusData)
    );
  }

  async function pushPlayerSpectateFrame(force = false) {
    if (!isMeCurrentlySpectated() || !state.playerProfile?.playerWriteKey || !fbCtx.ready || !fbCtx.db) {
      if (fbCtx.playerSpectateStreamTimer) {
        clearInterval(fbCtx.playerSpectateStreamTimer);
        fbCtx.playerSpectateStreamTimer = null;
      }
      return;
    }

    const frame = {
      screen: state.screen,
      preset: state.activePreset,
      selectedNight: state.selectedNight,
      currentHour: state.currentHour,
      power: Math.round(state.power * 10) / 10,
      usageLevel: state.usageLevel,
      powerOut: Boolean(state.powerOut),
      tapeCharge: Math.round(state.tapeCharge),
      windingTape: Boolean(state.windingTape),
      panX: Math.round(state.panX),
      camOpen: Boolean(state.camOpen),
      currentCam: state.currentCam,
      leftDoorClosed: Boolean(state.leftDoorClosed),
      rightDoorClosed: Boolean(state.rightDoorClosed),
      leftLightOn: Boolean(state.leftLightOn),
      rightLightOn: Boolean(state.rightLightOn),
      entities: {
        mudja: state.entities.mudja.loc,
        baka: state.entities.baka.loc,
        choda: state.entities.choda.loc,
        omcoStage: state.entities.omco.stage,
        omcoSprinting: Boolean(state.entities.omco.sprinting),
        omcoSprintTimer: Math.round((state.entities.omco.sprintTimer || 0) * 100) / 100,
        puppetReleased: Boolean(state.entities.puppet.released)
      },
      goldenFreddy: {
        inOffice: Boolean(state.goldenFreddy.inOffice),
        posterActive: Boolean(state.goldenFreddy.posterActive)
      }
    };

    const hash = JSON.stringify(frame);
    const now = Date.now();
    if (!force && hash === fbCtx.lastSpectateFrameHash && (now - fbCtx.lastSpectateFrameSentMs) < 4000) {
      return;
    }
    fbCtx.lastSpectateFrameHash = hash;
    fbCtx.lastSpectateFrameSentMs = now;
    frame.ts = now;

    try {
      await writeOwnPlayerDoc(state.playerProfile.id, state.playerProfile.playerWriteKey, {
        nickname: state.playerProfile.nickname,
        lockHash: state.playerProfile.lockHash,
        spectateFrame: frame,
        screen: state.screen,
        preset: state.activePreset,
        selectedNight: state.selectedNight,
        currentHour: state.currentHour,
        power: Math.ceil(state.power),
        camOpen: Boolean(state.camOpen),
        online: true,
        lastSeenMs: now
      }, true);
    } catch (_) { }
  }

  function syncPlayerSpectateStream() {
    if (isMeCurrentlySpectated()) {
      if (!fbCtx.playerSpectateStreamTimer) {
        pushPlayerSpectateFrame(true);
        fbCtx.playerSpectateStreamTimer = setInterval(() => {
          pushPlayerSpectateFrame(false);
        }, 680);
      }
    } else if (fbCtx.playerSpectateStreamTimer) {
      clearInterval(fbCtx.playerSpectateStreamTimer);
      fbCtx.playerSpectateStreamTimer = null;
      fbCtx.lastSpectateFrameHash = '';
    }
  }

  function syncAdminChatPresenceHooks() {
    if (fbCtx.wuksStatusUnsub) {
      fbCtx.wuksStatusUnsub();
      fbCtx.wuksStatusUnsub = null;
    }
    if (fbCtx.wuksFreshnessTimer) {
      clearInterval(fbCtx.wuksFreshnessTimer);
      fbCtx.wuksFreshnessTimer = null;
    }

    if (!state.playerProfile) {
      syncPlayerAdminChatVisibility();
      syncPlayerSpectateStream();
      return;
    }

    // Ako je prijavljen sam Wuks, odmah slušaj poruke igrača u pozadini da dobije obavijest i kad mu je Admin Panel zatvoren
    if (isCurrentUserWuks()) {
      syncPlayerAdminChatVisibility();
      syncPlayerSpectateStream();
      if (fbCtx.ready && fbCtx.db) {
        startAdminPlayersWatcher();
      }
      return;
    }

    if (!fbCtx.ready || !fbCtx.db) {
      syncPlayerAdminChatVisibility();
      syncPlayerSpectateStream();
      return;
    }

    const { doc, onSnapshot } = fbCtx.fns;
    fbCtx.wuksStatusUnsub = onSnapshot(doc(fbCtx.db, 'players', 'wuks'), snap => {
      fbCtx.wuksStatusData = snap.exists() ? snap.data() : null;
      syncPlayerAdminChatVisibility();
      syncPlayerSpectateStream();
    }, () => { });

    // Svakih 10 sekundi provjeri je li Wuks još unutar online vremenskog okvira i je li spectate još aktivan
    fbCtx.wuksFreshnessTimer = setInterval(() => {
      syncPlayerAdminChatVisibility();
      syncPlayerSpectateStream();
    }, 10000);
  }

  window.syncAdminChatPresenceHooks = syncAdminChatPresenceHooks;

  // Automatska obnova spremljene sesije iz localStorage / Cookieja (bez ponovnog upisivanja PIN-a)
  async function restoreSavedPlayerSession() {
    if (window.__FNAB_LOADER__) {
      window.__FNAB_LOADER__.set(66, 'Inicijalizacija sustava i profila...');
    }

    const saved = readAuthSession();
    if (!saved) {
      updateAuthMenuButtons();
      if (window.__FNAB_LOADER__) {
        window.__FNAB_LOADER__.set(82, 'Spajanje na poslužitelj...');
      }
      // Ne blokiraj učitavanje zauvijek ako je poslužitelj usporen
      await Promise.race([
        initFirestoreConnection(),
        new Promise(resolve => setTimeout(resolve, 3500))
      ]);
      if (window.__FNAB_LOADER__) {
        window.__FNAB_LOADER__.finish('Sustav spreman!');
        await new Promise(resolve => setTimeout(resolve, 320));
      }
      openEntryModal(false);
      return;
    }

    if (window.__FNAB_LOADER__) {
      window.__FNAB_LOADER__.set(76, `Učitavanje profila (${saved.nickname})...`);
    }

    // Odmah primijeni profil i preset da korisnik ne čeka
    await applyGamePreset(saved.preset || 'default');
    state.playerProfile = {
      id: saved.id,
      nickname: saved.nickname,
      playerWriteKey: saved.playerWriteKey,
      lockHash: saved.lockHash,
      preset: saved.preset || 'default'
    };
    fbCtx.sessionStartMs = Date.now();

    const playerNameEl = document.getElementById('menu-player-name');
    if (playerNameEl) playerNameEl.textContent = saved.nickname;
    updateAuthMenuButtons();

    if (window.__FNAB_LOADER__) {
      window.__FNAB_LOADER__.set(90, 'Sinkronizacija s poslužiteljem...');
    }

    await Promise.race([
      initFirestoreConnection(),
      new Promise(resolve => setTimeout(resolve, 4000))
    ]);

    if (fbCtx.ready && fbCtx.db) {
      try {
        const { doc, getDoc, serverTimestamp } = fbCtx.fns;
        const pRef = doc(fbCtx.db, 'players', saved.id);
        const snap = await getDoc(pRef);
        if (snap.exists()) {
          const existing = snap.data();
          if (existing.lockHash && existing.lockHash !== saved.lockHash) {
            if (window.__FNAB_LOADER__) window.__FNAB_LOADER__.finish('Potrebna ponovna prijava');
            await logoutCurrentPlayer('⚠️ PIN za ovaj profil je promijenjen — prijavi se ponovno.');
            return;
          }
          if (existing.selectedNight >= 1 && existing.selectedNight <= 5 && state.screen === 'MENU') {
            state.selectedNight = existing.selectedNight;
            document.querySelectorAll('.night-pill').forEach(p => {
              p.classList.toggle('active', +p.dataset.night === state.selectedNight);
            });
            document.getElementById('btn-start-night').textContent = `▶ POKRENI SMJENU (NOĆ ${state.selectedNight})`;
          }
          if (Array.isArray(existing.chatInbox) && existing.chatInbox.length > 0 && fbCtx.playerChatLog.length === 0) {
            fbCtx.playerChatLog = existing.chatInbox.slice(-20).map(m => ({
              id: m.id,
              from: 'player',
              text: m.text,
              sentAtMs: m.sentAtMs || 0
            }));
          }
          await writeOwnPlayerDoc(saved.id, saved.playerWriteKey, {
            nickname: existing.nickname || saved.nickname,
            lockHash: saved.lockHash,
            preset: saved.preset || 'default',
            online: true,
            screen: state.screen,
            lastSeenMs: Date.now(),
            lastSeen: serverTimestamp()
          }, true);
        } else {
          await writeOwnPlayerDoc(saved.id, saved.playerWriteKey, {
            nickname: saved.nickname,
            lockHash: saved.lockHash,
            preset: saved.preset || 'default',
            online: true,
            screen: state.screen,
            selectedNight: state.selectedNight,
            currentHour: 0,
            power: 100,
            camOpen: false,
            lastSeenMs: Date.now(),
            lastSeen: serverTimestamp(),
            createdAt: serverTimestamp()
          }, false);
        }
        updateFirestoreStatusUI('connected');
      } catch (_) { }
    }

    subscribeToPlayerCommands(saved.id);
    startPlayerTelemetryLoop();
    syncPlayerTelemetry(true);
    syncAdminChatPresenceHooks();

    if (window.__FNAB_LOADER__) {
      window.__FNAB_LOADER__.finish('CCTV sustav spreman!');
    }

    // Ako je URL otvoren s ?dev=1, automatski pokreni Dev Inspektor Soba
    try {
      if (new URLSearchParams(window.location.search).get('dev') === '1' && typeof window.devMode === 'function') {
        window.devMode('1A');
      }
    } catch (_) { }
  }

  restoreSavedPlayerSession();
}

// ----------------------------------------------------------------------------
// 12B. MOBILNA OPTIMIZACIJA: OBAVEZNA LANDSCAPE ORIJENTACIJA & FULLSCREEN
// ----------------------------------------------------------------------------
function setupMobileLandscapeSupport() {
  const rotateDialog = document.getElementById('rotate-device-dialog');
  const rotateFsBtn = document.getElementById('btn-rotate-fullscreen');
  const rotateHintEl = document.getElementById('rotate-dialog-hint');
  const menuFsBtn = document.getElementById('btn-mobile-fullscreen');
  const camToggleEl = document.getElementById('cam-toggle-bar');
  const controlsToggleBtn = document.getElementById('btn-toggle-controls-mobile');
  const controlsCardEl = document.getElementById('menu-controls-card');

  controlsToggleBtn?.addEventListener('click', () => {
    if (!controlsCardEl) return;
    const isOpen = controlsCardEl.classList.toggle('mobile-open');
    controlsToggleBtn.setAttribute('aria-expanded', String(isOpen));
    controlsToggleBtn.textContent = isOpen ? '📋 SAKRIJ UPUTE ▴' : '📋 UPUTE ▾';
  });

  function isMobileTouchDevice() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const touchCapable = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    const mobileUA = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
    const smallShortEdge = Math.min(window.screen?.width || window.innerWidth, window.screen?.height || window.innerHeight) <= 920;
    return (coarse && smallShortEdge) || (mobileUA && touchCapable);
  }

  function isPortraitViewport() {
    return window.innerHeight > window.innerWidth;
  }

  function applyTouchHints() {
    if (!isMobileTouchDevice()) return;
    if (camToggleEl && !camToggleEl.dataset.mobileUpdated) {
      camToggleEl.textContent = '[ DODIRNI ] CCTV MONITOR';
      camToggleEl.dataset.mobileUpdated = '1';
    }
    if (menuFsBtn) {
      menuFsBtn.classList.remove('hidden');
    }
    const controlsCard = document.querySelector('.controls-card');
    if (controlsCard && !controlsCard.dataset.mobileHintAdded) {
      const p = document.createElement('p');
      p.innerHTML = '• <b>MOBITEL (DODIR)</b>: Povuci prstom lijevo/desno za pogled po uredu, dodirni gumbe vrata/svjetla i drži CAM 5 za traku!';
      controlsCard.insertBefore(p, controlsCard.children[1] || null);
      controlsCard.dataset.mobileHintAdded = '1';
    }
  }

  function syncMobileRotateLock() {
    applyTouchHints();
    if (!rotateDialog) return;

    const shouldForceLandscape = isMobileTouchDevice() && isPortraitViewport();
    if (shouldForceLandscape) {
      state.pausedForRotate = true;
      // Uvijek otvori rotateDialog na samom vrhu top-layera (čak i iznad entry-dialoga)
      if (rotateDialog.open) {
        rotateDialog.close();
      }
      try {
        rotateDialog.showModal();
      } catch (_) { }
    } else {
      state.pausedForRotate = false;
      if (rotateDialog.open) {
        rotateDialog.close();
      }
    }
  }

  window.syncMobileRotateLock = syncMobileRotateLock;

  if (rotateDialog) {
    rotateDialog.addEventListener('cancel', e => {
      if (isMobileTouchDevice() && isPortraitViewport()) {
        e.preventDefault();
      }
    });
  }

  async function requestFullscreenAndLandscape() {
    const docEl = document.documentElement;
    try {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        if (docEl.requestFullscreen) {
          await docEl.requestFullscreen();
        } else if (docEl.webkitRequestFullscreen) {
          docEl.webkitRequestFullscreen();
        }
      }
    } catch (_) { }

    try {
      if (screen.orientation && typeof screen.orientation.lock === 'function') {
        await screen.orientation.lock('landscape');
      }
    } catch (_) {
      if (rotateHintEl) {
        rotateHintEl.textContent = '📱 Okreni mobitel bočno (uključi automatsku rotaciju na uređaju ako se zaslon ne okrene sam).';
      }
    }

    setTimeout(syncMobileRotateLock, 180);
  }

  rotateFsBtn?.addEventListener('click', () => {
    requestFullscreenAndLandscape();
  });

  menuFsBtn?.addEventListener('click', async () => {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      try {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } catch (_) { }
    } else {
      await requestFullscreenAndLandscape();
    }
  });

  document.addEventListener('fullscreenchange', () => {
    if (menuFsBtn) {
      menuFsBtn.textContent = document.fullscreenElement ? '⛶ IZLAZ' : '⛶ PUNI ZASLON';
    }
    syncMobileRotateLock();
  });

  window.addEventListener('resize', syncMobileRotateLock);
  window.addEventListener('orientationchange', () => {
    setTimeout(syncMobileRotateLock, 120);
  });
  if (window.matchMedia) {
    const orientMq = window.matchMedia('(orientation: portrait)');
    if (typeof orientMq.addEventListener === 'function') {
      orientMq.addEventListener('change', syncMobileRotateLock);
    }
  }

  syncMobileRotateLock();
}

setupEntryAndAdminUI();
setupMobileLandscapeSupport();

// ----------------------------------------------------------------------------
// 13. POKRETANJE GLAVNE PETLJE IGRE
// ----------------------------------------------------------------------------
let lastTimestamp = performance.now();
let telemetryCheckAccum = 0;
function gameLoop(timestamp) {
  const dt = Math.min(0.1, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;

  updateGame(dt);
  renderScreen();

  telemetryCheckAccum += dt;
  if (telemetryCheckAccum >= 2.5) {
    telemetryCheckAccum = 0;
    syncPlayerTelemetry(false);
  }

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
