/**
 * js/11-mobile-boot.js — Mobilna landscape optimizacija, fullscreen i pokretanje glavne petlje igre (gameLoop)
 */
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
syncTitleMusic();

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
  if (telemetryCheckAccum >= 5.0) {
    telemetryCheckAccum = 0;
    if (typeof isWuksCurrentlyOnline === 'function' && isWuksCurrentlyOnline()) {
      syncPlayerTelemetry(false);
    }
  }

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
