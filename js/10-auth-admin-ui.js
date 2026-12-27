/**
 * js/10-auth-admin-ui.js — Prijava (Nickname+PIN+Preset), Admin Troll Panel, Live Spectate, Chat i restoreSavedPlayerSession
 */
// ----------------------------------------------------------------------------
// UI LOGIKA ZA ENTRY DIALOG (NICKNAME + KRATKI PIN + PRESET)
// ----------------------------------------------------------------------------
const AUTH_SESSION_KEY = 'fnab_auth_session_v2';

function saveAuthSession(sessionObj) {
  const effectiveCallAudio = (sessionObj.callAudioEnabled !== undefined
    ? sessionObj.callAudioEnabled
    : readUserSettings().callAudioEnabled) !== false;
  const effectiveUnlocked = Math.max(
    1,
    Math.min(6, Math.floor(Number(sessionObj.maxUnlockedNight || state?.maxUnlockedNight || 1)))
  );
  const payload = JSON.stringify({
    id: sessionObj.id,
    nickname: sessionObj.nickname,
    playerWriteKey: sessionObj.playerWriteKey,
    lockHash: sessionObj.lockHash,
    preset: sessionObj.preset || 'default',
    callAudioEnabled: effectiveCallAudio,
    maxUnlockedNight: effectiveUnlocked,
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
  const callAudioRow = document.getElementById('max471-call-audio-row');
  const callAudioToggle = document.getElementById('max471-call-audio-toggle');

  if (callAudioToggle) {
    callAudioToggle.checked = readUserSettings().callAudioEnabled !== false;
    callAudioToggle.addEventListener('change', () => {
      const enabled = Boolean(callAudioToggle.checked);
      saveUserSettings({ callAudioEnabled: enabled });
      if (!enabled) stopMax471PhoneCall(true);
      if (state.playerProfile) {
        saveAuthSession({ ...state.playerProfile, callAudioEnabled: enabled });
        if (typeof syncPlayerEssentialSettings === 'function') {
          syncPlayerEssentialSettings(true);
        }
      }
    });
  }

  function syncSelectedVersionUI() {
    const chosen = entryForm.querySelector('input[name="preset"]:checked')?.value === 'max471' ? 'max471' : 'default';
    const defPill = entryForm.querySelector('[data-version-pill="default"]');
    const maxPill = entryForm.querySelector('[data-version-pill="max471"]');
    if (defPill) defPill.textContent = chosen === 'default' ? '✔ ODABRANO' : '👆 KLIKNI ZA ODABIR';
    if (maxPill) maxPill.textContent = chosen === 'max471' ? '✔ ODABRANO' : '👆 KLIKNI ZA ODABIR';

    if (selectedVersionBar) {
      selectedVersionBar.classList.toggle('is-max471', chosen === 'max471');
    }
    if (callAudioRow) {
      callAudioRow.classList.toggle('hidden', chosen !== 'max471');
    }
    if (callAudioToggle) {
      callAudioToggle.checked = readUserSettings().callAudioEnabled !== false;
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
    fbCtx.wuksOnlineActive = false;
    const admDlg = document.getElementById('admin-dialog');
    if (admDlg && admDlg.open) admDlg.close();

    // Wuks uvijek javlja offline (da svi igrači odmah ugase live pingove);
    // obični igrači šalju offline samo dok je Wuks aktivan
    const shouldReportOffline = Boolean(prevProfile && (prevProfile.id === 'wuks' || (typeof isWuksCurrentlyOnline === 'function' && isWuksCurrentlyOnline())));
    if (prevProfile && prevProfile.playerWriteKey && fbCtx.ready && fbCtx.db && shouldReportOffline) {
      try {
        await Promise.race([
          writeOwnPlayerDoc(prevProfile.id, prevProfile.playerWriteKey, {
            nickname: prevProfile.nickname,
            lockHash: prevProfile.lockHash,
            online: false,
            lastSeenMs: Date.now(),
            ...(prevProfile.id === 'wuks' ? { spectatingTargetId: null, spectatingUntilMs: 0 } : {})
          }, true),
          new Promise(resolve => setTimeout(resolve, 2500))
        ]);
      } catch (_) { }
    }

    clearAuthSession();
    state.playerProfile = null;
    state.maxUnlockedNight = 1;
    state.selectedNight = 1;
    syncNightUnlockUI();
    fbCtx.lastSyncedSnapshot = '';
    fbCtx.lastEssentialSnapshot = '';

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
      const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (isOnlineNow) {
        await Promise.race([
          initFirestoreConnection(),
          new Promise(resolve => setTimeout(resolve, 6500))
        ]);
      }

      let restoredNight = null;
      let restoredUnlocked = readLocalUnlockedNight(playerId);

      if (fbCtx.ready && fbCtx.db) {
        try {
          setEntryLoading(true, 'PROVJERA PROFILA...', `Provjeravamo nickname "${rawNick}"...`);
          const { doc, getDoc, serverTimestamp } = fbCtx.fns;
          const pRef = doc(fbCtx.db, 'players', playerId);
          const snap = await Promise.race([
            getDoc(pRef),
            new Promise((_, reject) => setTimeout(() => reject(new Error('getdoc-timeout')), 7000))
          ]);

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
            const serverUnlocked = Number(existing.maxUnlockedNight || existing.selectedNight || 1);
            if (Number.isFinite(serverUnlocked)) {
              restoredUnlocked = Math.max(restoredUnlocked, Math.max(1, Math.min(6, Math.floor(serverUnlocked))));
            }
            if (existing.selectedNight >= 1 && existing.selectedNight <= 5) {
              restoredNight = Math.min(existing.selectedNight, Math.min(5, restoredUnlocked));
            }
            setEntryLoading(true, 'PRIJAVA U TIJEKU...', `Dobrodošao natrag, ${existing.nickname || rawNick}!`);
            const loginCallAudio = callAudioToggle ? Boolean(callAudioToggle.checked) : (readUserSettings().callAudioEnabled !== false);
            await Promise.race([
              writeOwnPlayerDoc(playerId, playerWriteKey, {
                nickname: existing.nickname || rawNick,
                lockHash,
                preset: chosenPreset,
                maxUnlockedNight: restoredUnlocked,
                callAudioEnabled: loginCallAudio,
                ...(playerId === 'wuks' ? { online: true, lastSeenMs: Date.now(), lastSeen: serverTimestamp() } : { updatedAt: serverTimestamp() }),
                screen: state.screen
              }, true),
              new Promise((_, reject) => setTimeout(() => reject(new Error('write-timeout')), 6500))
            ]);
          } else {
            setEntryLoading(true, 'REGISTRACIJA PROFILA...', `Kreiranje novog profila "${rawNick}"...`);
            const loginCallAudio = callAudioToggle ? Boolean(callAudioToggle.checked) : (readUserSettings().callAudioEnabled !== false);
            await Promise.race([
              writeOwnPlayerDoc(playerId, playerWriteKey, {
                nickname: rawNick,
                lockHash,
                preset: chosenPreset,
                maxUnlockedNight: restoredUnlocked,
                callAudioEnabled: loginCallAudio,
                online: playerId === 'wuks',
                screen: 'MENU',
                selectedNight: 1,
                currentHour: 0,
                power: 100,
                camOpen: false,
                ...(playerId === 'wuks' ? { lastSeenMs: Date.now(), lastSeen: serverTimestamp() } : { updatedAt: serverTimestamp() }),
                createdAt: serverTimestamp()
              }, false),
              new Promise((_, reject) => setTimeout(() => reject(new Error('write-timeout')), 6500))
            ]);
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
          console.warn('[Login] Poslužitelj usporen/nedostupan pri prijavi, nastavljam s prijavom:', err?.message || err);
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
      const chosenCallAudio = callAudioToggle ? Boolean(callAudioToggle.checked) : (readUserSettings().callAudioEnabled !== false);
      saveUserSettings({ callAudioEnabled: chosenCallAudio });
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

      state.maxUnlockedNight = Math.max(1, Math.min(6, restoredUnlocked));
      saveLocalUnlockedNight(playerId, state.maxUnlockedNight);
      state.selectedNight = restoredNight
        ? Math.max(1, Math.min(Math.min(5, state.maxUnlockedNight), restoredNight))
        : Math.min(5, state.maxUnlockedNight);
      syncNightUnlockUI();

      const playerNameEl = document.getElementById('menu-player-name');
      if (playerNameEl) playerNameEl.textContent = rawNick;
      updateAuthMenuButtons();

      saveAuthSession({
        id: playerId,
        nickname: rawNick,
        playerWriteKey,
        lockHash,
        preset: chosenPreset,
        maxUnlockedNight: state.maxUnlockedNight
      });

      fbCtx.lastEssentialSnapshot = JSON.stringify({
        preset: chosenPreset,
        maxUnlockedNight: state.maxUnlockedNight,
        callAudioEnabled: chosenCallAudio
      });

      if (typeof window.syncAdminChatPresenceHooks === 'function') {
        window.syncAdminChatPresenceHooks();
      }
      if (typeof syncLiveAdminSessionState === 'function') {
        syncLiveAdminSessionState(true);
      }

      entryStatus.textContent = `✅ Dobrodošao, ${rawNick}! (${versionTitle})`;
      entryStatus.className = 'form-status-msg is-ok';
      setEntryLoading(false);
      state.bootReady = true;
      document.body.classList.remove('fnab-booting');
      if (window.__FNAB_LOADER__) window.__FNAB_LOADER__.finish('Sustav spreman!');
      entryDialog.close();
      syncTitleScreenVideo();
    } catch (loginErr) {
      console.error('[Login] Greška pri prijavi:', loginErr);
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

    // Prikazuj najnovije poruke prve (na vrhu loga)
    const orderedItems = [...items].reverse();
    orderedItems.forEach(item => {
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
    logEl.scrollTop = 0;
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
    const setNightWrap = document.getElementById('admin-set-night-wrap');
    const setNightSelect = document.getElementById('admin-set-night-select');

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
      setNightWrap?.classList.remove('hidden');
    } else if (fbCtx.selectedTargetId) {
      const sel = fbCtx.adminPlayersCache.find(p => p.id === fbCtx.selectedTargetId);
      if (sel) {
        if (adminDialog && adminDialog.open && fbCtx.adminUnlocked) {
          markPlayerChatRead(sel.id);
        }
        const isOn = isPlayerCurrentlyOnline(sel);
        targetLabel.textContent = `${sel.nickname || sel.id} ${isOn ? '(ONLINE)' : '(OFFLINE)'}`;
        const presetTxt = sel.preset === 'max471' ? 'Five Nights At Max471' : 'Klasična / Vlastita';
        const unlockedN = Math.max(1, Math.min(6, Number(sel.maxUnlockedNight || sel.selectedNight || 1)));
        const unlockedTxt = unlockedN >= 6 ? 'Sve + Custom' : `Noć ${unlockedN}`;
        const stateTxt = sel.screen === 'PLAYING'
          ? `U igri: Noć ${sel.selectedNight || 1}, ${sel.currentHour === 0 ? 12 : (sel.currentHour || 12)}:00 AM, ${sel.power ?? 100}% struje`
          : (sel.screen === 'NIGHT_INTRO'
            ? `Ulazi u Noć ${sel.selectedNight || 1}...`
            : `Ekran: ${sel.screen || 'MENU'}`);
        targetDetails.textContent = `Verzija: ${presetTxt} • Otključano: ${unlockedTxt} • ${stateTxt}`;
        resetPinBtn.classList.remove('hidden');
        setMaxBtn?.classList.remove('hidden');
        setDefBtn?.classList.remove('hidden');
        setNightWrap?.classList.remove('hidden');
        if (setNightSelect && setNightSelect.dataset.lastTarget !== sel.id) {
          setNightSelect.value = String(unlockedN);
          setNightSelect.dataset.lastTarget = sel.id;
        }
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
      setNightWrap?.classList.add('hidden');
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
      } else if (p.screen === 'NIGHT_INTRO') {
        metaRow.textContent = `🎮 ULAZI U NOĆ ${p.selectedNight || 1}...`;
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

  // Admin daljinsko postavljanje otključane noći igraču (Noć 1..5 ili Sve + Custom Night)
  document.getElementById('btn-admin-set-night')?.addEventListener('click', () => {
    const val = Math.max(1, Math.min(6, parseInt(document.getElementById('admin-set-night-select')?.value || '1', 10) || 1));
    const lbl = val >= 6 ? 'Sve + Custom Night 🔥' : `Noć ${val}`;
    dispatchTrollToTarget('set_unlocked_night', { maxUnlockedNight: val }, `Postavljena otključana noć -> ${lbl}`);
  });
  document.getElementById('btn-sp-set-night')?.addEventListener('click', () => {
    const val = Math.max(1, Math.min(6, parseInt(document.getElementById('sp-set-night-select')?.value || '1', 10) || 1));
    const lbl = val >= 6 ? 'Sve + Custom Night 🔥' : `Noć ${val}`;
    dispatchTrollToTarget('set_unlocked_night', { maxUnlockedNight: val }, `Postavljena otključana noć -> ${lbl}`);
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
    fbCtx.spectatingUntilMs = targetId ? (Date.now() + 45000) : 0;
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
    stopTitleMusic(true);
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
    }, 20000);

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
        }, 900);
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
      if (typeof syncLiveAdminSessionState === 'function') syncLiveAdminSessionState(false);
      return;
    }

    // Ako je prijavljen sam Wuks, odmah slušaj poruke igrača u pozadini da dobije obavijest i kad mu je Admin Panel zatvoren
    if (isCurrentUserWuks()) {
      syncPlayerAdminChatVisibility();
      syncPlayerSpectateStream();
      if (typeof syncLiveAdminSessionState === 'function') syncLiveAdminSessionState(false);
      if (fbCtx.ready && fbCtx.db) {
        startAdminPlayersWatcher();
      }
      return;
    }

    if (!fbCtx.ready || !fbCtx.db) {
      syncPlayerAdminChatVisibility();
      syncPlayerSpectateStream();
      if (typeof syncLiveAdminSessionState === 'function') syncLiveAdminSessionState(false);
      return;
    }

    const { doc, onSnapshot } = fbCtx.fns;
    fbCtx.wuksStatusUnsub = onSnapshot(doc(fbCtx.db, 'players', 'wuks'), snap => {
      fbCtx.wuksStatusData = snap.exists() ? snap.data() : null;
      syncPlayerAdminChatVisibility();
      syncPlayerSpectateStream();
      if (typeof syncLiveAdminSessionState === 'function') syncLiveAdminSessionState(false);
    }, () => { });

    // Lokalna provjera svakih 15s (0 Firestore readova) je li Wuks još unutar online vremenskog okvira
    fbCtx.wuksFreshnessTimer = setInterval(() => {
      syncPlayerAdminChatVisibility();
      syncPlayerSpectateStream();
      if (typeof syncLiveAdminSessionState === 'function') syncLiveAdminSessionState(false);
    }, 15000);
  }

  window.syncAdminChatPresenceHooks = syncAdminChatPresenceHooks;

  // Automatska obnova spremljene sesije iz localStorage / Cookieja i sinkronizacija s poslužiteljem
  // PRIJE prikaza Title Screena (sprječava bljeskanje "Gost" / krivog preseta dok je poslužitelj spor)
  async function restoreSavedPlayerSession() {
    state.bootReady = false;
    if (window.__FNAB_LOADER__) {
      if (typeof window.__FNAB_LOADER__.markEngineBooting === 'function') {
        window.__FNAB_LOADER__.markEngineBooting('Učitavanje profila i stanja igre...');
      } else {
        window.__FNAB_LOADER__.set(66, 'Učitavanje profila i stanja igre...');
      }
    }

    const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;
    const saved = readAuthSession();

    if (!saved) {
      state.maxUnlockedNight = 1;
      state.selectedNight = 1;
      syncNightUnlockUI();
      updateAuthMenuButtons();
      if (window.__FNAB_LOADER__) {
        window.__FNAB_LOADER__.set(80, 'Spajanje na poslužitelj...');
      }
      if (isOnline) {
        await Promise.race([
          initFirestoreConnection(),
          new Promise(resolve => setTimeout(resolve, 8000))
        ]);
      }
      // Otvori modal prijave PRIJE uklanjanja loading screena i zadrži Title Screen skriven dok se igrač ne prijavi
      openEntryModal(false);
      if (window.__FNAB_LOADER__) {
        window.__FNAB_LOADER__.finish('Prijava spremna!', true);
      }
      return;
    }

    if (window.__FNAB_LOADER__) {
      window.__FNAB_LOADER__.set(70, `Spajanje na poslužitelj (${saved.nickname})...`);
    }

    // 1. Pričekaj spajanje na poslužitelj PRIJE nego prikažemo Title Screen
    if (isOnline) {
      await Promise.race([
        initFirestoreConnection(),
        new Promise(resolve => setTimeout(resolve, 10000))
      ]);
    }

    let finalPreset = saved.preset === 'default' ? 'default' : 'max471';
    let finalNickname = saved.nickname;
    let finalUnlocked = Math.max(
      1,
      Math.min(6, Math.max(readLocalUnlockedNight(saved.id), Number(saved.maxUnlockedNight || 1)))
    );
    let finalSelectedNight = Math.min(5, finalUnlocked);
    let existingServerDoc = null;

    // 2. Dohvati najnovije stanje korisnika s poslužitelja (preset, otključane noći, PIN lockHash)
    if (fbCtx.ready && fbCtx.db) {
      if (window.__FNAB_LOADER__) {
        window.__FNAB_LOADER__.set(80, `Dohvaćanje podataka za ${saved.nickname}...`);
      }
      try {
        const { doc, getDoc } = fbCtx.fns;
        const pRef = doc(fbCtx.db, 'players', saved.id);
        const snap = await Promise.race([
          getDoc(pRef),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 9000))
        ]);
        if (snap && snap.exists()) {
          existingServerDoc = snap.data();
          if (existingServerDoc.lockHash && existingServerDoc.lockHash !== saved.lockHash) {
            await logoutCurrentPlayer('⚠️ PIN za ovaj profil je promijenjen — prijavi se ponovno.');
            if (window.__FNAB_LOADER__) window.__FNAB_LOADER__.finish('Potrebna ponovna prijava', true);
            return;
          }
          if (existingServerDoc.nickname) finalNickname = existingServerDoc.nickname;
          if (existingServerDoc.preset === 'max471' || existingServerDoc.preset === 'default') {
            finalPreset = existingServerDoc.preset;
          }
          const srvUnlocked = Number(existingServerDoc.maxUnlockedNight || existingServerDoc.selectedNight || 1);
          if (Number.isFinite(srvUnlocked)) {
            finalUnlocked = Math.max(finalUnlocked, Math.max(1, Math.min(6, Math.floor(srvUnlocked))));
          }
          if (existingServerDoc.selectedNight >= 1 && existingServerDoc.selectedNight <= 5) {
            finalSelectedNight = Math.min(existingServerDoc.selectedNight, Math.min(5, finalUnlocked));
          }
          if (typeof existingServerDoc.callAudioEnabled === 'boolean') {
            saveUserSettings({ callAudioEnabled: existingServerDoc.callAudioEnabled });
          }
          if (Array.isArray(existingServerDoc.chatInbox) && existingServerDoc.chatInbox.length > 0 && fbCtx.playerChatLog.length === 0) {
            fbCtx.playerChatLog = existingServerDoc.chatInbox.slice(-20).map(m => ({
              id: m.id,
              from: 'player',
              text: m.text,
              sentAtMs: m.sentAtMs || 0
            }));
          }
        }
        updateFirestoreStatusUI('connected');
      } catch (_) { }
    }

    // 3. Učitaj SVE resurse odabranog preseta (slike, teksture) PRIJE otkrivanja Title Screena
    if (window.__FNAB_LOADER__) {
      window.__FNAB_LOADER__.set(88, `Učitavanje verzije (${finalPreset === 'max471' ? 'Max471' : 'Klasična'})...`);
    }
    state.callAudioEnabled = readUserSettings().callAudioEnabled !== false;
    await applyGamePreset(finalPreset);

    // 4. Primijeni kompletan profil, otključane noći i UI elemente
    state.playerProfile = {
      id: saved.id,
      nickname: finalNickname,
      playerWriteKey: saved.playerWriteKey,
      lockHash: saved.lockHash,
      preset: finalPreset
    };
    state.maxUnlockedNight = finalUnlocked;
    state.selectedNight = finalSelectedNight;
    saveLocalUnlockedNight(saved.id, finalUnlocked);
    saveAuthSession({
      ...state.playerProfile,
      callAudioEnabled: state.callAudioEnabled,
      maxUnlockedNight: finalUnlocked
    });
    fbCtx.sessionStartMs = Date.now();

    const playerNameEl = document.getElementById('menu-player-name');
    if (playerNameEl) playerNameEl.textContent = finalNickname;
    updateAuthMenuButtons();
    syncNightUnlockUI();

    fbCtx.lastEssentialSnapshot = JSON.stringify({
      preset: finalPreset,
      maxUnlockedNight: finalUnlocked,
      callAudioEnabled: state.callAudioEnabled !== false
    });

    // 5. Zapiši u bazu SAMO ako dokument još ne postoji, ako je lokalni napredak noviji od servera, ili ako je prijavljen Wuks
    const needsEssentialPush = Boolean(
      !existingServerDoc ||
      finalUnlocked > Number(existingServerDoc.maxUnlockedNight || 1) ||
      existingServerDoc.preset !== finalPreset
    );
    let didBootWrite = false;
    if (fbCtx.ready && fbCtx.db && (needsEssentialPush || isCurrentUserWuks())) {
      if (window.__FNAB_LOADER__) {
        window.__FNAB_LOADER__.set(95, 'Završna sinkronizacija profila...');
      }
      try {
        const { serverTimestamp } = fbCtx.fns;
        await Promise.race([
          writeOwnPlayerDoc(saved.id, saved.playerWriteKey, {
            nickname: finalNickname,
            lockHash: saved.lockHash,
            preset: finalPreset,
            maxUnlockedNight: finalUnlocked,
            selectedNight: finalSelectedNight,
            callAudioEnabled: state.callAudioEnabled !== false,
            screen: state.screen,
            ...(isCurrentUserWuks() ? {
              adminChatEnabled: fbCtx.adminChatEnabled,
              spectatingTargetId: null,
              spectatingUntilMs: 0,
              online: true,
              lastSeenMs: Date.now(),
              lastSeen: serverTimestamp()
            } : { updatedAt: serverTimestamp() }),
            ...(existingServerDoc ? {} : { currentHour: 0, power: 100, camOpen: false, createdAt: serverTimestamp() })
          }, Boolean(existingServerDoc)),
          new Promise(resolve => setTimeout(resolve, 4000))
        ]);
        didBootWrite = true;
      } catch (_) { }
    }

    if (isCurrentUserWuks() && didBootWrite) {
      fbCtx.wuksOnlineActive = true;
    }
    syncAdminChatPresenceHooks();
    if (typeof syncLiveAdminSessionState === 'function') {
      syncLiveAdminSessionState(isCurrentUserWuks() && !didBootWrite);
    }

    // 6. Tek SADA je cijelo stanje učitano -> otključaj Title Screen, pokreni title video/glazbu i makni loader!
    state.bootReady = true;
    syncTitleScreenVideo();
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

