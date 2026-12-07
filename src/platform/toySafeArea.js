/**
 * Bilibili Toy platform adapter - safe-area adaptation.
 *
 * From 2026-12-14 the Toy detail page switches to a new layout whose chrome can
 * overlap the top of the content. The official SDK reports the usable area:
 *
 *   window.toy.getContainerState()      -> { safeArea:{top,right,bottom,left}, viewport, orientation, immersive }
 *   window.toy.onContainerChange(cb)    -> same shape, live updates
 *
 * We translate that into four CSS custom properties so the stylesheet can keep
 * the masthead and the bottom dock clear of the platform chrome:
 *
 *   --toy-safe-top / --toy-safe-right / --toy-safe-bottom / --toy-safe-left
 *
 * The SDK is only loaded on the Toy host (the /toy/ path or an injected
 * window.toy), so carsin3b.com is untouched. Every failure path degrades to
 * "no insets" - a broken SDK must never break the game.
 */

const SDK_URL = 'https://s1.hdslb.com/bfs/seed/toy/app/sdk/toy-sdk.js';
const SIDES = ['top', 'right', 'bottom', 'left'];
const VAR_BY_SIDE = {
  top: '--toy-safe-top',
  right: '--toy-safe-right',
  bottom: '--toy-safe-bottom',
  left: '--toy-safe-left',
};

let sdkPromise = null;

export function isToyHost() {
  if (typeof window === 'undefined') return false;
  if (window.toy) return true;
  try {
    return /\/toy\//.test(window.location.pathname);
  } catch (err) {
    return false;
  }
}

function toPx(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '0px';
  return `${Math.round(num)}px`;
}

/** Write the platform insets into CSS custom properties. Returns the applied values. */
export function applyToySafeArea(state) {
  if (typeof document === 'undefined') return null;
  const safe = (state && typeof state.safeArea === 'object' && state.safeArea) || {};
  const root = document.documentElement;
  const applied = {};
  for (const side of SIDES) {
    const value = toPx(safe[side]);
    applied[side] = value;
    root.style.setProperty(VAR_BY_SIDE[side], value);
  }
  return applied;
}

/** Snapshot the current inline insets so a test can restore them instead of zeroing. */
export function captureToySafeArea() {
  if (typeof document === 'undefined') return null;
  const root = document.documentElement;
  const snapshot = {};
  for (const side of SIDES) snapshot[side] = root.style.getPropertyValue(VAR_BY_SIDE[side]);
  return snapshot;
}

/** Restore a snapshot taken by captureToySafeArea(). */
export function restoreToySafeArea(snapshot) {
  if (!snapshot || typeof document === 'undefined') return null;
  const root = document.documentElement;
  for (const side of SIDES) root.style.setProperty(VAR_BY_SIDE[side], snapshot[side] || '0px');
  return snapshot;
}

/** Clear every inset (used when the platform reports no usable area). */
export function resetToySafeArea() {
  if (typeof document === 'undefined') return null;
  const root = document.documentElement;
  const cleared = {};
  for (const side of SIDES) {
    root.style.setProperty(VAR_BY_SIDE[side], '0px');
    cleared[side] = '0px';
  }
  return cleared;
}

function loadToySdk() {
  if (window.toy) return Promise.resolve(window.toy);
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise((resolve, reject) => {
    try {
      const script = document.createElement('script');
      script.src = SDK_URL;
      script.async = true;
      script.dataset.toySdk = '1';
      script.addEventListener('load', () => {
        if (window.toy) resolve(window.toy);
        else reject(new Error('toy sdk loaded but window.toy is missing'));
      });
      script.addEventListener('error', () => reject(new Error('toy sdk failed to load')));
      document.head.appendChild(script);
    } catch (err) {
      reject(err);
    }
  });
  return sdkPromise;
}

/**
 * Boot the Toy adapter. Safe to call anywhere: it is a no-op off the Toy host.
 */
export function initToySafeArea() {
  if (!isToyHost()) return Promise.resolve(null);
  return loadToySdk()
    .then(async (toy) => {
      try {
        document.documentElement.classList.add('toy-host');
      } catch (err) {
        /* marker only */
      }
      let state = null;
      try {
        state = await toy.getContainerState();
        if (state) applyToySafeArea(state);
      } catch (err) {
        // Preview pages have no container yet - keep the zero insets.
      }
      try {
        if (typeof toy.onContainerChange === 'function') {
          toy.onContainerChange((next) => {
            try {
              applyToySafeArea(next);
            } catch (err) {
              /* keep the last known insets */
            }
          });
        }
      } catch (err) {
        /* live updates are optional */
      }
      window.__cars3bToy = { sdk: true, state };
      return toy;
    })
    .catch(() => null);
}
