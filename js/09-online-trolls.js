/**
 * js/09-online-trolls.js — Firestore konekcija, telemetrija, izvršavanje Live Troll komandi i Wuks poziv modal
 */
// ----------------------------------------------------------------------------
// 12. FIRESTORE SUSTAV: PRIJAVA (NICKNAME + PIN), PRESETI I LIVE ADMIN TROLL PANEL
// ----------------------------------------------------------------------------
// PRIVREMENO: prebačeno na v2 projekt (stari projekt five-nights-at-balkan je udario dnevni limit)
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDU2kuOzGaVzhaf0Uh34UpWDH-YPwHgRsQ",
  authDomain: "five-nights-at-balkan-v2.firebaseapp.com",
  projectId: "five-nights-at-balkan-v2",
  storageBucket: "five-nights-at-balkan-v2.firebasestorage.app",
  messagingSenderId: "402204896264",
  appId: "1:402204896264:web:e75caa911b0f157d4bb5bd"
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

const WUKS_HEARTBEAT_MS = 45000;      // Wuks osvježava svoju prisutnost svakih 45s (štedi readove kod svih igrača)
const WUKS_ONLINE_WINDOW_MS = 120000; // Igrači smatraju Wuksa online unutar 120s od zadnjeg pinga
const PLAYER_HEARTBEAT_MS = 35000;    // Live heartbeat igrača SAMO dok je Wuks online
const PLAYER_ONLINE_WINDOW_MS = 95000;// Admin smatra igrača online unutar 95s od zadnjeg pinga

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
  wuksOnlineActive: false,
  executedCmdIds: new Set(),
  sessionStartMs: Date.now(),
  lastSyncedSnapshot: '',
  lastEssentialSnapshot: '',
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
    await Promise.race([
      getDoc(doc(fbCtx.db, 'config', 'admin')),
      new Promise((_, reject) => setTimeout(() => reject(new Error('probe-timeout')), 5500))
    ]);
    fbCtx.ready = true;
    updateFirestoreStatusUI('connected');
    if (state.playerProfile) {
      if (typeof window.syncAdminChatPresenceHooks === 'function' && !fbCtx.wuksStatusUnsub && !fbCtx.adminPlayersUnsub) {
        window.syncAdminChatPresenceHooks();
      }
      if (typeof syncLiveAdminSessionState === 'function') {
        syncLiveAdminSessionState(false);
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
    if (!fbCtx.ready) await probeFirestorePermissions();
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

      const [appMod, fsMod] = await Promise.race([
        Promise.all([
          import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js'),
          import('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js')
        ]),
        new Promise((_, reject) => setTimeout(() => reject(new Error('firebase-sdk-timeout')), 7000))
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

// Ako se Firebase ES modul iz index.html učita nakon pokretanja skripti, odmah poveži i sinkroniziraj igrača!
window.addEventListener('fnab-firebase-ready', () => {
  if (!fbCtx.db && window.__FNAB_FIREBASE__ && window.__FNAB_FIREBASE__.db) {
    initFirestoreConnection().then(ok => {
      if (ok && state.playerProfile) {
        if (typeof window.syncAdminChatPresenceHooks === 'function') {
          window.syncAdminChatPresenceHooks();
        }
        syncLiveAdminSessionState(true);
      }
    }).catch(() => { });
  }
});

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

function isWuksCurrentlyOnline() {
  if (isCurrentUserWuks()) return true;
  const d = fbCtx.wuksStatusData;
  if (!d || d.online === false) return false;
  const lastMs = d.lastSeenMs || 0;
  return (Date.now() - lastMs) < WUKS_ONLINE_WINDOW_MS;
}

function isPlayerCurrentlyOnline(pData) {
  if (!pData || pData.online === false) return false;
  const lastMs = pData.lastSeenMs || 0;
  const windowMs = pData.id === 'wuks' ? WUKS_ONLINE_WINDOW_MS : PLAYER_ONLINE_WINDOW_MS;
  return (Date.now() - lastMs) < windowMs;
}

// NUŽNE POSTAVKE PO IGRAČU (uvijek se spremaju neovisno je li Wuks online: preset, otključana noć, zvuk poziva)
let essentialSyncInFlight = false;
async function syncPlayerEssentialSettings(force = false) {
  if (!state.playerProfile || !state.playerProfile.playerWriteKey) return;
  if (state.spectateMode) return;

  if (!fbCtx.ready || !fbCtx.db) {
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      initFirestoreConnection().catch(() => { });
    }
    return;
  }

  const essentialObj = {
    preset: state.activePreset,
    maxUnlockedNight: Math.max(1, Math.min(6, Math.floor(Number(state.maxUnlockedNight || 1)))),
    callAudioEnabled: (typeof readUserSettings === 'function' ? readUserSettings().callAudioEnabled : state.callAudioEnabled) !== false
  };
  const essentialKey = JSON.stringify(essentialObj);
  if (!force && essentialKey === fbCtx.lastEssentialSnapshot) return;
  if (essentialSyncInFlight && !force) return;

  essentialSyncInFlight = true;
  try {
    const { serverTimestamp } = fbCtx.fns;
    const includeLivePresence = isCurrentUserWuks() || isWuksCurrentlyOnline();
    await writeOwnPlayerDoc(state.playerProfile.id, state.playerProfile.playerWriteKey, {
      nickname: state.playerProfile.nickname,
      lockHash: state.playerProfile.lockHash,
      ...essentialObj,
      ...(includeLivePresence ? { online: true, lastSeenMs: Date.now(), lastSeen: serverTimestamp() } : { updatedAt: serverTimestamp() })
    }, true);
    fbCtx.lastEssentialSnapshot = essentialKey;
  } catch (_) {
    fbCtx.lastEssentialSnapshot = '';
  } finally {
    essentialSyncInFlight = false;
  }
}

let telemetryInFlight = false;
async function syncPlayerTelemetry(force = false) {
  if (!state.playerProfile || !state.playerProfile.playerWriteKey) return;
  if (state.spectateMode) return;

  const isWuks = isCurrentUserWuks();
  // ŠTEDNJA FIREBASE KVOTE: obični igrači NE pingaju live telemetriju (ekran/sat/struju/heartbeat) dok je Wuks offline!
  if (!isWuks && !isWuksCurrentlyOnline()) return;

  // Ako konekcija još nije inicijalizirana, pokušaj je pokrenuti u pozadini
  if (!fbCtx.ready || !fbCtx.db) {
    if (typeof navigator === 'undefined' || navigator.onLine !== false) {
      initFirestoreConnection().catch(() => { });
    }
    return;
  }

  const exactPower = Math.ceil(state.power);
  // Za Wuksa ne šaljemo svaku promjenu baterije/kamera da ne budi listener kod svih igrača;
  // za obične igrače grupiramo struju u korake od 10% (točan % se ionako šalje na svaku promjenu ekrana/sata i na heartbeat)
  const snapObj = isWuks
    ? {
      screen: state.screen,
      preset: state.activePreset,
      selectedNight: state.selectedNight,
      maxUnlockedNight: state.maxUnlockedNight,
      adminChatEnabled: fbCtx.adminChatEnabled,
      spectatingTargetId: fbCtx.spectatingTargetId || null,
      spectatingUntilMs: fbCtx.spectatingUntilMs || 0
    }
    : {
      screen: state.screen,
      preset: state.activePreset,
      selectedNight: state.selectedNight,
      maxUnlockedNight: state.maxUnlockedNight,
      currentHour: state.currentHour,
      powerBucket: Math.floor(exactPower / 10) * 10
    };
  const snapKey = JSON.stringify(snapObj);
  if (!force && snapKey === fbCtx.lastSyncedSnapshot) return;
  if (telemetryInFlight && !force) return;

  telemetryInFlight = true;
  try {
    const { serverTimestamp } = fbCtx.fns;
    const writePayload = isWuks
      ? {
        nickname: state.playerProfile.nickname,
        lockHash: state.playerProfile.lockHash,
        screen: state.screen,
        preset: state.activePreset,
        selectedNight: state.selectedNight,
        maxUnlockedNight: state.maxUnlockedNight,
        adminChatEnabled: fbCtx.adminChatEnabled,
        spectatingTargetId: fbCtx.spectatingTargetId || null,
        spectatingUntilMs: fbCtx.spectatingUntilMs || 0,
        online: true,
        lastSeenMs: Date.now(),
        lastSeen: serverTimestamp()
      }
      : {
        nickname: state.playerProfile.nickname,
        lockHash: state.playerProfile.lockHash,
        screen: state.screen,
        preset: state.activePreset,
        selectedNight: state.selectedNight,
        maxUnlockedNight: state.maxUnlockedNight,
        currentHour: state.currentHour,
        power: exactPower,
        camOpen: !!state.camOpen,
        online: true,
        lastSeenMs: Date.now(),
        lastSeen: serverTimestamp()
      };
    await writeOwnPlayerDoc(state.playerProfile.id, state.playerProfile.playerWriteKey, writePayload, true);
    fbCtx.lastSyncedSnapshot = snapKey;
    fbCtx.lastEssentialSnapshot = JSON.stringify({
      preset: state.activePreset,
      maxUnlockedNight: Math.max(1, Math.min(6, Math.floor(Number(state.maxUnlockedNight || 1)))),
      callAudioEnabled: (typeof readUserSettings === 'function' ? readUserSettings().callAudioEnabled : state.callAudioEnabled) !== false
    });
  } catch (_) {
    // Ako upis ne uspije, resetiraj zadnji snapshot da sljedeći ciklus ponovno pošalje
    fbCtx.lastSyncedSnapshot = '';
  } finally {
    telemetryInFlight = false;
  }
}

function stopPlayerTelemetryLoop() {
  if (fbCtx.heartbeatTimer) {
    clearInterval(fbCtx.heartbeatTimer);
    fbCtx.heartbeatTimer = null;
  }
}

function startPlayerTelemetryLoop() {
  stopPlayerTelemetryLoop();
  if (!state.playerProfile) return;
  const isWuks = isCurrentUserWuks();
  if (!isWuks && !isWuksCurrentlyOnline()) return;
  const intervalMs = isWuks ? WUKS_HEARTBEAT_MS : PLAYER_HEARTBEAT_MS;
  fbCtx.heartbeatTimer = setInterval(() => {
    if (!isCurrentUserWuks() && !isWuksCurrentlyOnline()) {
      stopPlayerTelemetryLoop();
      return;
    }
    syncPlayerTelemetry(true);
  }, intervalMs);
}

function unsubscribeFromPlayerCommands() {
  if (fbCtx.playerCmdUnsub) {
    fbCtx.playerCmdUnsub();
    fbCtx.playerCmdUnsub = null;
  }
}

// Uključuje live telemetriju i slušanje admin komandi ISKLJUČIVO kad je Wuks online (ili za samog Wuksa)
function syncLiveAdminSessionState(forcePushOnActivate = false) {
  if (!state.playerProfile || !fbCtx.ready || !fbCtx.db) {
    fbCtx.wuksOnlineActive = false;
    stopPlayerTelemetryLoop();
    unsubscribeFromPlayerCommands();
    return;
  }

  const shouldBeLive = isCurrentUserWuks() || isWuksCurrentlyOnline();
  const justActivated = shouldBeLive && !fbCtx.wuksOnlineActive;
  fbCtx.wuksOnlineActive = shouldBeLive;

  if (shouldBeLive) {
    if (!fbCtx.playerCmdUnsub) {
      subscribeToPlayerCommands(state.playerProfile.id);
    }
    if (!fbCtx.heartbeatTimer) {
      startPlayerTelemetryLoop();
    }
    if (justActivated || forcePushOnActivate) {
      syncPlayerTelemetry(true);
    }
  } else {
    stopPlayerTelemetryLoop();
    unsubscribeFromPlayerCommands();
    fbCtx.lastSyncedSnapshot = '';
  }
}

window.syncLiveAdminSessionState = syncLiveAdminSessionState;
window.syncPlayerEssentialSettings = syncPlayerEssentialSettings;
window.isWuksCurrentlyOnline = isWuksCurrentlyOnline;

window.addEventListener('pagehide', () => {
  if (fbCtx.playerSpectateStreamTimer) {
    clearInterval(fbCtx.playerSpectateStreamTimer);
    fbCtx.playerSpectateStreamTimer = null;
  }
  // Wuks uvijek šalje offline da svi igrači odmah ugase live pingove;
  // obični igrači šalju offline samo ako je Wuks trenutno online
  if (state.playerProfile && state.playerProfile.playerWriteKey && fbCtx.ready && fbCtx.db) {
    if (isCurrentUserWuks() || isWuksCurrentlyOnline()) {
      writeOwnPlayerDoc(state.playerProfile.id, state.playerProfile.playerWriteKey, {
        nickname: state.playerProfile.nickname,
        lockHash: state.playerProfile.lockHash,
        online: false,
        lastSeenMs: Date.now(),
        ...(isCurrentUserWuks() ? { spectatingTargetId: null, spectatingUntilMs: 0 } : {})
      }, true).catch(() => { });
    }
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
  stopTitleMusic(true);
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
      const callTitle = `☎️ DOLAZNI POZIV: ${(p.caller || 'WUKS').toUpperCase()}`;
      const callText = String(p.text || 'Alo majstore, Wuks ovdje! Netko ti stoji ispred vrata...');
      if (hud && state.screen === 'PLAYING') hud.classList.remove('hidden');
      if (phoneBox && textEl) {
        if (state.activePreset === 'max471') {
          startMax471PhoneCall({
            voiceKey: p.voiceKey || 'admin_call',
            subtitleText: callText,
            callerTitle: callTitle,
            delayMs: 0,
            isModalCall: false
          });
        } else {
          if (callerEl) callerEl.textContent = callTitle;
          textEl.textContent = callText;
          phoneBox.classList.remove('hidden');
          startPhoneVoice(p.voiceKey || 'admin_call');
        }
      } else {
        showTrollBanner(p.text || 'Alo majstore, Wuks zove!', 'terminal', 7, `☎️ POZIV: ${(p.caller || 'WUKS').toUpperCase()}`);
      }
      break;
    }

    case 'set_unlocked_night': {
      const targetMax = Math.max(1, Math.min(6, Math.floor(Number(p.maxUnlockedNight) || 1)));
      setMaxUnlockedNight(targetMax, true, true);
      if (state.screen === 'MENU') {
        state.selectedNight = Math.min(5, targetMax);
        syncNightUnlockUI();
      }
      const label = targetMax >= 6
        ? 'SVIH 5 NOĆI + CUSTOM NIGHT 🔥'
        : `NOĆ ${targetMax}`;
      showTrollBanner(
        `ADMIN WUKS TI JE POSTAVIO NAPREDAK: OTKLJUČANO DO ${label}!`,
        'gold',
        5.2,
        '🔓 NAPREDAK AŽURIRAN'
      );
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
          syncPlayerEssentialSettings(true);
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
  startPhoneVoice(activeQuestionCallConfig.voiceKey, {
    subtitleText: activeQuestionCallConfig.question,
    callerTitle: activeQuestionCallConfig.title,
    delayMs: 0,
    isModalCall: true
  });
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

