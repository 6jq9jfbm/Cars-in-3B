/**
 * Save-protection + PWA helpers.
 *
 * Goals, in order:
 *  1. Ask the browser to keep our storage (navigator.storage.persist)
 *     so the localStorage save is not evicted by cache cleanup or
 *     iOS Safari's 7-day rule for non-installed sites.
 *  2. Register the service worker (installability + offline shell).
 *  3. Capture beforeinstallprompt so the drawer can offer a quiet
 *     "Add to Home Screen" button instead of a nagging banner.
 *
 * Everything degrades silently: unsupported browsers, denied
 * permission, and embedded hosts (e.g. Bilibili Toy iframe) simply
 * skip the feature. Nothing here ever blocks or interrupts play.
 */

let persistState = 'unknown'; // 'persisted' | 'not-persisted' | 'unsupported' | 'unknown'
let deferredInstallPrompt = null;
let initialized = false;

function isEmbedded() {
  try {
    return window.top !== window.self;
  } catch (e) {
    // Cross-origin parent access throws: definitely embedded.
    return true;
  }
}

export function isStandalone() {
  try {
    return (
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true
    );
  } catch (e) {
    return false;
  }
}

export function isIOS() {
  const ua = window.navigator.userAgent || '';
  // iPadOS 13+ reports as MacIntel with touch points.
  return /iPhone|iPad|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
}

async function requestPersistentStorage() {
  try {
    if (!navigator.storage || typeof navigator.storage.persist !== 'function') {
      persistState = 'unsupported';
      return;
    }
    if (typeof navigator.storage.persisted === 'function' &&
        await navigator.storage.persisted()) {
      persistState = 'persisted';
      return;
    }
    const granted = await navigator.storage.persist();
    persistState = granted ? 'persisted' : 'not-persisted';
  } catch (e) {
    // Denied or errored: keep playing, save still works as before.
    if (persistState === 'unknown') persistState = 'not-persisted';
  }
}

function registerServiceWorker() {
  try {
    if (!('serviceWorker' in navigator)) return;
    const secure = window.location.protocol === 'https:' ||
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (!secure) return;
    // Relative path: scope follows wherever the game is served from.
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  } catch (e) { /* silent */ }
}

export function initPwa() {
  if (initialized) return;
  initialized = true;
  // Embedded hosts (Toy etc.): no SW, no install prompt. The save
  // there lives under the host's storage rules anyway.
  if (isEmbedded()) {
    persistState = 'unsupported';
    return;
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    // Suppress the browser's own mini-infobar; the drawer button
    // replays this event when the player asks for it.
    e.preventDefault();
    deferredInstallPrompt = e;
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
  });
  requestPersistentStorage();
  registerServiceWorker();
}

export function getPwaStatus() {
  return {
    persist: persistState,
    canInstall: !!deferredInstallPrompt && !isStandalone(),
    isIOS: isIOS(),
    standalone: isStandalone(),
    embedded: isEmbedded(),
  };
}

export async function promptInstall() {
  if (!deferredInstallPrompt) return false;
  const evt = deferredInstallPrompt;
  deferredInstallPrompt = null;
  try {
    evt.prompt();
    const choice = await evt.userChoice;
    return !!(choice && choice.outcome === 'accepted');
  } catch (e) {
    return false;
  }
}
