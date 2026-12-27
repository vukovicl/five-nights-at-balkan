/**
 * js/02-state-video.js — Balans/grafovi kretanja, ChromaKeyVideo (green/blue), jumpscare VFX, Title video/glazba, state
 */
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
  bokile: BOKILE_VENT_CONFIG.cry,
  golden: 'OBOŽAVAM SIJALICE, TO SAM JA - FIQO! (IT\'S ME)'
};

const max471ImageCache = {};
const MAX471_REALISTIC_FOLDER = 'custom-npcs/five-nights-at-max471/realistic-npcs';
const max471RealisticCache = {};
const max471WindowSilhouetteCache = {};

// Statična transparentna PNG slika za Bokilea u ventilaciji (učitava se za sve presete)
let bokileVentImage = null;
function preloadBokileAssets() {
  if (!bokileVentImage) {
    const img = new Image();
    img.onload = () => {
      bokileVentImage = img;
      max471RealisticCache.bokile = img;
      max471ImageCache.bokile = { name: BOKILE_VENT_CONFIG.name, img };
      const cfg = charConfigs.find(c => c.id === 'bokile');
      if (cfg) {
        if (!cfg.customImg) cfg.customImg = img;
        cfg.fullBodyImg = img;
      }
    };
    img.onerror = () => {
      console.warn('[Bokile] Nije uspjelo učitavanje ventilacijske slike:', BOKILE_VENT_CONFIG.imageSrc);
    };
    img.src = BOKILE_VENT_CONFIG.imageSrc;
  }
}
preloadBokileAssets();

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

  // Čekaj završetak učitavanja svih slika i silueta (uz 7s sigurnosni timeout da spora slika nikad ne zablokira prijavu)
  return Promise.race([
    Promise.all([
      ...promises,
      ...silhouettePromises
    ]),
    new Promise(resolve => setTimeout(resolve, 7000))
  ]);
}

// ============================================================================
// REUSABLE KOMPONENTA: ChromaKeyVideo (.webm direct alpha | .mp4 WebGL shader)
// Podržava keyColor: 'green' (default) | 'blue' (#0000FF + despill zaštita tirkiza)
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

  setConfig(newConfig) {
    this.config = newConfig || {};
  }

  getVideo() {
    return document.getElementById(this.videoElId);
  }

  isWebmDirect() {
    const src = this.config.videoSrc || this.getVideo()?.dataset?.loadedSrc || this.getVideo()?.currentSrc || '';
    return /\.webm(\?|#|$)/i.test(src);
  }

  _resolveKeyParams() {
    const cfg = this.config || {};
    const rawColor = String(cfg.keyColor ?? cfg.chromaKeyColor ?? 'green').toLowerCase();
    const isBlue = rawColor === 'blue' || rawColor === '#0000ff' || rawColor === '0000ff';
    const normalizeRgb = (arr, fallback) => {
      if (!Array.isArray(arr) || arr.length < 3) return fallback;
      const maxVal = Math.max(arr[0], arr[1], arr[2]);
      const div = maxVal > 1.0 ? 255.0 : 1.0;
      return [arr[0] / div, arr[1] / div, arr[2] / div];
    };
    const keyRgb = isBlue
      ? normalizeRgb(cfg.keyRgb || cfg.chromaKeyRgb, [0.0, 0.0, 1.0])
      : normalizeRgb(cfg.keyRgb || cfg.chromaKeyRgb, [0.0, 1.0, 0.0]);
    const keyRgb2 = isBlue
      ? normalizeRgb(cfg.keyRgbSecondary || cfg.chromaKeyRgbSecondary, [17 / 255, 90 / 255, 237 / 255])
      : keyRgb;

    return {
      mode: isBlue ? 1.0 : 0.0,
      keyRgb,
      keyRgb2,
      similarity: cfg.similarity ?? (isBlue ? 0.13 : 0.16),
      smoothness: cfg.smoothness ?? (isBlue ? 0.065 : 0.06),
      spill: cfg.spill ?? (isBlue ? 0.65 : 0.58),
      spillFloor: cfg.spillFloor ?? (isBlue ? 0.22 : 0.0)
    };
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
      uniform sampler2D u_tex;
      uniform float u_mode;
      uniform vec3 u_keyRgb;
      uniform vec3 u_keyRgb2;
      uniform float u_sim;
      uniform float u_smooth;
      uniform float u_spill;
      uniform float u_spillFloor;
      varying vec2 v_uv;
      vec2 toCbCr(vec3 c) {
        return vec2(0.5 - 0.168736*c.r - 0.331264*c.g + 0.5*c.b,
                    0.5 + 0.5*c.r - 0.418688*c.g - 0.081312*c.b);
      }
      float distToSegment(vec2 p, vec2 a, vec2 b) {
        vec2 ab = b - a;
        float lenSq = dot(ab, ab);
        if (lenSq < 0.00001) return distance(p, a);
        float t = clamp(dot(p - a, ab) / lenSq, 0.0, 1.0);
        return distance(p, a + ab * t);
      }
      void main() {
        vec3 rgb = texture2D(u_tex, v_uv).rgb;
        vec2 cc = toCbCr(rgb);
        float a = 1.0;
        if (u_mode < 0.5) {
          // GREEN CHROMA KEY (zadani mod)
          float dist = distance(cc, toCbCr(u_keyRgb));
          float greenDom = rgb.g - max(rgb.r, rgb.b);
          a = smoothstep(u_sim, u_sim + max(0.001, u_smooth), dist);
          if (greenDom > 0.14 && rgb.g > 0.28) {
            a = min(a, 1.0 - smoothstep(0.14, 0.34, greenDom));
          }
          rgb.g -= max(0.0, greenDom - u_spillFloor) * u_spill;
        } else {
          // BLUE CHROMA KEY (#0000FF + bluescreen raspon, čuva tirkizne detalje)
          float dist = distToSegment(cc, toCbCr(u_keyRgb), toCbCr(u_keyRgb2));
          float blueDom = rgb.b - max(rgb.r, rgb.g);
          a = smoothstep(u_sim, u_sim + max(0.001, u_smooth), dist);
          // Reže samo jako dominantnu plavu pozadinu (tirkiz ima blueDom <= 0.24 i ostaje 100% solidan)
          if (blueDom > 0.34 && rgb.b > 0.48) {
            a = min(a, 1.0 - smoothstep(0.34, 0.52, blueDom));
          }
          // Selektivni blue despill samo iznad praga tirkiza
          rgb.b -= max(0.0, blueDom - u_spillFloor) * u_spill;
        }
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
      mode: gl.getUniformLocation(prog, 'u_mode'),
      keyRgb: gl.getUniformLocation(prog, 'u_keyRgb'),
      keyRgb2: gl.getUniformLocation(prog, 'u_keyRgb2'),
      sim: gl.getUniformLocation(prog, 'u_sim'),
      smooth: gl.getUniformLocation(prog, 'u_smooth'),
      spill: gl.getUniformLocation(prog, 'u_spill'),
      spillFloor: gl.getUniformLocation(prog, 'u_spillFloor')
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
        try { v.currentTime = this.config.startTime || 0; } catch (_) { }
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
      try { v.currentTime = this.config.startTime || 0; } catch (_) { }
    }
    this._disposeGL();
  }

  getDrawable() {
    const v = this.getVideo();
    if (!v || v.readyState < 2 || v.videoWidth <= 0 || v.videoHeight <= 0) return null;
    if (this.isWebmDirect()) return v;
    if (this._ensureGL(v.videoWidth, v.videoHeight)) {
      const gl = this.gl;
      const kp = this._resolveKeyParams();
      try {
        gl.viewport(0, 0, this.glCanvas.width, this.glCanvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, v);
        gl.uniform1f(this.uniforms.mode, kp.mode);
        gl.uniform3f(this.uniforms.keyRgb, kp.keyRgb[0], kp.keyRgb[1], kp.keyRgb[2]);
        gl.uniform3f(this.uniforms.keyRgb2, kp.keyRgb2[0], kp.keyRgb2[1], kp.keyRgb2[2]);
        gl.uniform1f(this.uniforms.sim, kp.similarity);
        gl.uniform1f(this.uniforms.smooth, kp.smoothness);
        gl.uniform1f(this.uniforms.spill, kp.spill);
        gl.uniform1f(this.uniforms.spillFloor, kp.spillFloor);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        return this.glCanvas;
      } catch (_) {
        return v;
      }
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
const jumpscareChromaVideo = new ChromaKeyVideo('max471-jumpscare-video', MAX471_JUMPSCARE_CONFIG);

function getActiveJumpscareConfig(charId = null) {
  const id = charId || max471Vfx.charCfg?.id || state.jumpscareChar?.id || 'mudja';
  if (id === 'bokile') {
    return {
      ...MAX471_JUMPSCARE_CONFIG,
      videoSrc: BOKILE_VENT_CONFIG.videoSrc,
      keyColor: BOKILE_VENT_CONFIG.chromaKeyColor || 'blue',
      chromaKeyColor: BOKILE_VENT_CONFIG.chromaKeyColor || 'blue',
      keyRgb: BOKILE_VENT_CONFIG.chromaKeyRgb,
      keyRgbSecondary: BOKILE_VENT_CONFIG.chromaKeyRgbSecondary,
      similarity: BOKILE_VENT_CONFIG.similarity,
      smoothness: BOKILE_VENT_CONFIG.smoothness,
      spill: BOKILE_VENT_CONFIG.spill,
      spillFloor: BOKILE_VENT_CONFIG.spillFloor,
      startTime: BOKILE_VENT_CONFIG.startTime,
      endTime: BOKILE_VENT_CONFIG.endTime,
      playbackRate: BOKILE_VENT_CONFIG.playbackRate,
      scale: BOKILE_VENT_CONFIG.scale,
      preCutDuration: BOKILE_VENT_CONFIG.preCutDuration,
      staticDuration: BOKILE_VENT_CONFIG.staticDuration,
      muted: BOKILE_VENT_CONFIG.muted,
      strobeStyle: BOKILE_VENT_CONFIG.strobeStyle,
      shakeIntensity: BOKILE_VENT_CONFIG.shakeIntensity
    };
  }
  return {
    ...MAX471_JUMPSCARE_CONFIG,
    videoSrc: MAX471_JUMPSCARE_VIDEOS[id] || MAX471_JUMPSCARE_CONFIG.videoSrc,
    keyColor: 'green'
  };
}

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
  if (charId === 'bokile') return Boolean(BOKILE_VENT_CONFIG.videoSrc);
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

function getMax471Timings(charId = null) {
  const cfg = getActiveJumpscareConfig(charId);
  const rate = Math.max(0.25, cfg.playbackRate || 1.35);
  const startT = Math.max(0, cfg.startTime || 0);
  const computedDur = (typeof cfg.endTime === 'number' && cfg.endTime > startT)
    ? (cfg.endTime - startT) / rate
    : (cfg.duration ?? 1.35);
  return {
    preCut: Math.max(0.05, cfg.preCutDuration ?? 0.13),
    attackDur: Math.max(0.5, computedDur),
    staticDur: Math.max(0.2, cfg.staticDuration ?? 0.8)
  };
}

function startMax471VideoJumpscare(charCfg) {
  const overlay = document.getElementById('video-jumpscare-overlay');
  const video = document.getElementById('max471-jumpscare-video');
  const vfxCanvas = document.getElementById('max471-jumpscare-vfx');
  if (!overlay || !video || !vfxCanvas) return false;

  const charId = charCfg?.id || 'mudja';
  const jsCfg = getActiveJumpscareConfig(charId);
  jumpscareChromaVideo.setConfig(jsCfg);
  preloadMax471JumpscareVideo(charId);
  ensureMax471VfxBuffers();

  // Odmah sakrij sav HUD / UI sloj i prekini eventualni poziv
  stopMax471PhoneCall(true);
  audio.stopPhoneSpeech();
  document.body.classList.add('jumpscare-hide-ui');
  document.getElementById('hud-layer')?.classList.add('hidden');
  document.getElementById('phone-box')?.classList.add('hidden');
  document.getElementById('tape-warning')?.classList.add('hidden');

  const rate = jsCfg.playbackRate || 1.35;
  const startTime = Math.max(0, jsCfg.startTime || 0);
  const useMuted = Boolean(jsCfg.muted);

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
  const jsCfg = getActiveJumpscareConfig(charCfg?.id);
  const useMuted = Boolean(jsCfg.muted);
  const startTime = Math.max(0, jsCfg.startTime || 0);

  video.playbackRate = jsCfg.playbackRate || 1.35;
  video.muted = useMuted;
  const seekToStart = () => {
    try {
      if (startTime > 0 && Math.abs((video.currentTime || 0) - startTime) > 0.05) {
        video.currentTime = startTime;
      }
    } catch (_) { }
  };
  if (video.readyState >= 1) {
    seekToStart();
  } else {
    video.addEventListener('loadedmetadata', seekToStart, { once: true });
  }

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
  const prevCfg = getActiveJumpscareConfig(max471Vfx.charCfg?.id);
  state.videoJumpscareActive = false;
  max471Vfx.phase = 'IDLE';
  max471Vfx.videoStarted = false;
  max471Vfx.staticStarted = false;
  max471Vfx.roomCaptured = false;
  max471Vfx.charCfg = null;
  jumpscareChromaVideo._disposeGL();

  document.body.classList.remove('jumpscare-hide-ui');
  audio.stopStaticCutSound();

  const overlay = document.getElementById('video-jumpscare-overlay');
  const video = document.getElementById('max471-jumpscare-video');
  const vfxCanvas = document.getElementById('max471-jumpscare-vfx');
  if (overlay) overlay.classList.add('hidden');
  if (video) {
    video.pause();
    try {
      video.currentTime = Math.max(0, prevCfg.startTime || 0);
    } catch (_) { }
  }
  if (vfxCanvas) {
    const vCtx = vfxCanvas.getContext('2d');
    if (vCtx) vCtx.clearRect(0, 0, vfxCanvas.width, vfxCanvas.height);
  }
}

function computeMax471StrobeAndShake(t) {
  const jsCfg = getActiveJumpscareConfig();
  const { preCut, attackDur } = getMax471Timings();
  const s = max471Vfx.strobeState;
  const baseScale = jsCfg.scale || 1.08;
  const shakeMul = jsCfg.shakeIntensity ?? 1.0;
  const strobeStyle = jsCfg.strobeStyle || 'mixed';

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
    const drawable = jumpscareChromaVideo.getDrawable() || video;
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
    offCtx.drawImage(drawable, -drawW / 2, -drawH / 2, drawW, drawH);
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
  stopTitleMusic(true);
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

// ============================================================================
// TITLE SCREEN POZADINSKA GLAZBA (assets/music/title-music.mp3)
// ============================================================================
const titleMusicState = {
  audioEl: null,
  wantPlaying: false,
  fadeRaf: null,
  unlockBound: false
};

function _cancelTitleMusicFade() {
  if (titleMusicState.fadeRaf != null) {
    cancelAnimationFrame(titleMusicState.fadeRaf);
    titleMusicState.fadeRaf = null;
  }
}

function _ensureTitleMusicAudio() {
  if (!titleMusicState.audioEl) {
    const el = new Audio(TITLE_MUSIC_CONFIG.src);
    el.loop = true;
    el.preload = 'auto';
    el.volume = 0;
    titleMusicState.audioEl = el;
  }
  return titleMusicState.audioEl;
}

function _fadeTitleMusicTo(targetVol, durationMs, onDone = null) {
  const el = titleMusicState.audioEl;
  if (!el) {
    if (onDone) onDone();
    return;
  }
  _cancelTitleMusicFade();
  const startVol = el.volume;
  const clampedTarget = Math.max(0, Math.min(1, targetVol));
  if (durationMs <= 16 || Math.abs(clampedTarget - startVol) < 0.002) {
    el.volume = clampedTarget;
    if (onDone) onDone();
    return;
  }
  const startTime = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - startTime) / durationMs);
    el.volume = Math.max(0, Math.min(1, startVol + (clampedTarget - startVol) * p));
    if (p < 1) {
      titleMusicState.fadeRaf = requestAnimationFrame(step);
    } else {
      titleMusicState.fadeRaf = null;
      if (onDone) onDone();
    }
  };
  titleMusicState.fadeRaf = requestAnimationFrame(step);
}

function _bindTitleMusicAutoplayUnlock() {
  if (titleMusicState.unlockBound) return;
  titleMusicState.unlockBound = true;
  const tryUnlock = () => {
    if (!titleMusicState.wantPlaying) return;
    startTitleMusic();
  };
  ['pointerdown', 'keydown', 'touchstart', 'click'].forEach((evt) => {
    window.addEventListener(evt, tryUnlock, { passive: true });
  });
}

function startTitleMusic() {
  titleMusicState.wantPlaying = true;
  _bindTitleMusicAutoplayUnlock();
  const el = _ensureTitleMusicAudio();
  const targetVol = TITLE_MUSIC_CONFIG.volume ?? 0.24;

  if (!el.paused) {
    if (Math.abs(el.volume - targetVol) > 0.01) {
      _fadeTitleMusicTo(targetVol, TITLE_MUSIC_CONFIG.fadeInMs ?? 900);
    }
    return;
  }

  el.volume = 0;
  const playPromise = el.play();
  if (playPromise && typeof playPromise.then === 'function') {
    playPromise
      .then(() => {
        if (!titleMusicState.wantPlaying) {
          el.pause();
          el.volume = 0;
          return;
        }
        _fadeTitleMusicTo(targetVol, TITLE_MUSIC_CONFIG.fadeInMs ?? 900);
      })
      .catch(() => {
        // Browser blokirao autoplay prije prve interakcije — tryUnlock će pokrenuti čim igrač klikne/pritisne tipku
      });
  } else {
    _fadeTitleMusicTo(targetVol, TITLE_MUSIC_CONFIG.fadeInMs ?? 900);
  }
}

function stopTitleMusic(immediate = false) {
  titleMusicState.wantPlaying = false;
  const el = titleMusicState.audioEl;
  if (!el) return;
  if (immediate) {
    _cancelTitleMusicFade();
    el.pause();
    el.volume = 0;
    try { el.currentTime = 0; } catch (_) { }
    return;
  }
  _fadeTitleMusicTo(0, TITLE_MUSIC_CONFIG.fadeOutMs ?? 350, () => {
    if (!titleMusicState.wantPlaying && titleMusicState.audioEl) {
      titleMusicState.audioEl.pause();
      try { titleMusicState.audioEl.currentTime = 0; } catch (_) { }
    }
  });
}

function syncTitleMusic() {
  if (typeof state === 'undefined' || !state.bootReady) return;
  const menuEl = document.getElementById('menu-screen');
  const menuVisible = menuEl && !menuEl.classList.contains('hidden');
  if (state.screen === 'MENU' && menuVisible && !state.cleanView && !state.spectateMode) {
    startTitleMusic();
  } else {
    stopTitleMusic(false);
  }
}

function syncTitleScreenVideo() {
  if (typeof state === 'undefined' || !state.bootReady) return;
  const menuEl = document.getElementById('menu-screen');
  const menuVisible = menuEl && !menuEl.classList.contains('hidden');
  if (state.screen === 'MENU' && menuVisible && state.activePreset === 'max471') {
    startTitleScreenVideo();
  } else {
    stopTitleScreenVideo();
  }
  syncTitleMusic();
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
  if (normalized !== 'max471') {
    stopMax471PhoneCall(true);
  }

  if (normalized === 'max471') {
    const loaderScreen = document.getElementById('fnab-loading-screen');
    const entryDlgOpen = Boolean(document.getElementById('entry-dialog')?.open);
    const needSubtleLoader = Boolean(!entryDlgOpen && state.bootReady && loaderScreen && loaderScreen.classList.contains('is-done'));
    const allCached = MAX471_PRESET_FILES.every(file => {
      const parsed = parsePresetNpcFilename(file);
      return !parsed.targetId || (max471ImageCache[parsed.targetId]?.img?.complete && max471RealisticCache[parsed.targetId]?.complete);
    });
    if (needSubtleLoader && !allCached && window.__FNAB_LOADER__) {
      window.__FNAB_LOADER__.showSubtle('Učitavanje Five Nights At Max471 resursa...');
    } else if (!entryDlgOpen && window.__FNAB_LOADER__) {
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
    const bokileCfg = charConfigs.find(c => c.id === 'bokile');
    if (bokileCfg && bokileVentImage) {
      bokileCfg.customImg = bokileVentImage;
      bokileCfg.fullBodyImg = bokileVentImage;
    }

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
  bootReady: false, // Postaje true tek kada su profil, preset i napredak u potpunosti učitani
  activePreset: 'default', // 'default' | 'max471'
  callAudioEnabled: readUserSettings().callAudioEnabled, // Default: true (i za nove i za postojeće korisnike)
  playerProfile: null, // { id, nickname, preset }
  selectedNight: 1,
  maxUnlockedNight: 1, // 1..5 za noći, 6 = otključan i Custom Night nakon prolaska 5. noći
  justUnlockedText: '',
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
  ventFlashlightOn: false, // Drži svjetiljku uperenu u ventilaciju (Bokile obrana)
  camOpen: false,
  camContinuousOpenSec: 0,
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
    puppet: { released: false, attackTimer: 0 },
    bokile: {
      phase: 0,              // 0: idle/ulaz, 1: sredina cijevi, 2: na rešetki, 3: jumpscare
      phaseTimer: 0,
      phaseDuration: 12.0,
      flashHeldTime: 0,
      retreating: false,
      retreatTimer: 0,
      crawlAudioTimer: 0,
      breathAudioTimer: 0,
      twitchCooldown: 1.5,
      twitchActive: 0,
      twitchOx: 0,
      twitchOy: 0,
      twitchRot: 0
    }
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

