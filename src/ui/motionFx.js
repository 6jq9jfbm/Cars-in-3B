/**
 * Shared Motion Choreography Helper:
 *   - Rarity-aware screen flashes & scoped stage shake
 *   - HUD stamp/badge pop pulses
 *   - Bezier pack flight from Market/Modal/Trophy to Home dock tab
 *   - R+ Deluxe crit editorial slam banner
 */

import { resolvePackAsset } from '../data/assets.js';
import { fxEngine } from '../render/fxCanvas.js';
import { getPackEmblemSvg } from './stageView.js';

let flashTimerA = null;
let flashTimerB = null;
let shakeTimer = null;

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)
  );
}

export function triggerRarityFlash(rarity = 'N') {
  const overlay = document.getElementById('flashOverlay');
  if (!overlay || prefersReducedMotion()) return;

  if (flashTimerA) clearTimeout(flashTimerA);
  if (flashTimerB) clearTimeout(flashTimerB);

  const map = {
    N: {
      bg: 'radial-gradient(circle, rgba(240,232,216,0.68) 0%, transparent 70%)',
      dur: 240,
    },
    R: {
      bg: 'radial-gradient(circle, rgba(91,147,235,0.75) 0%, transparent 72%)',
      dur: 280,
    },
    SR: {
      bg: 'radial-gradient(circle, rgba(217,43,30,0.8) 0%, rgba(242,183,5,0.22) 48%, transparent 74%)',
      dur: 320,
    },
    SSR: {
      bg: 'radial-gradient(circle, rgba(242,210,122,0.92) 0%, rgba(154,107,22,0.38) 52%, transparent 76%)',
      dur: 380,
    },
    UR: {
      bg: 'radial-gradient(circle, rgba(255,143,184,0.92) 0%, rgba(123,227,200,0.45) 45%, rgba(255,231,133,0.35) 64%, transparent 80%)',
      dur: 220,
    },
  };

  const cfg = map[rarity] || map.N;
  overlay.style.background = cfg.bg;
  overlay.classList.remove('go');
  void overlay.offsetWidth;
  overlay.classList.add('go');

  if (rarity === 'UR') {
    flashTimerA = setTimeout(() => {
      overlay.classList.remove('go');
      flashTimerB = setTimeout(() => {
        overlay.classList.add('go');
        flashTimerA = setTimeout(() => overlay.classList.remove('go'), 240);
      }, 65);
    }, 150);
  } else {
    flashTimerA = setTimeout(() => {
      overlay.classList.remove('go');
    }, cfg.dur);
  }
}

export function triggerStageShake(intensity = 'sm') {
  const main = document.getElementById('appMain');
  if (!main || prefersReducedMotion()) return;

  const cls =
    intensity === 'lg' ? 'fx-shake-lg' : intensity === 'md' ? 'fx-shake-md' : 'fx-shake-sm';
  main.classList.remove('fx-shake-sm', 'fx-shake-md', 'fx-shake-lg');
  void main.offsetWidth;
  main.classList.add(cls);

  if (shakeTimer) clearTimeout(shakeTimer);
  const dur = intensity === 'lg' ? 440 : intensity === 'md' ? 340 : 260;
  shakeTimer = setTimeout(() => {
    main.classList.remove('fx-shake-sm', 'fx-shake-md', 'fx-shake-lg');
  }, dur);
}

export function pulseHudElement(el) {
  if (!el || prefersReducedMotion()) return;
  el.classList.remove('hud-pop');
  void el.offsetWidth;
  el.classList.add('hud-pop');
  setTimeout(() => el.classList.remove('hud-pop'), 420);
}

function triggerDockReceive(targetEl, badgeText, grade, pack) {
  if (!targetEl) return;

  if (!prefersReducedMotion()) {
    targetEl.classList.remove('dock-receive-pulse');
    void targetEl.offsetWidth;
    targetEl.classList.add('dock-receive-pulse');
    setTimeout(() => targetEl.classList.remove('dock-receive-pulse'), 420);
  }

  const layer = document.getElementById('motionLayer');
  if (!layer || !badgeText) return;

  const rect = targetEl.getBoundingClientRect();
  const delta = document.createElement('div');
  const isRare = grade === 'rare';
  const isSpec = pack?.category === 'specialty';
  const isRareSsr = isRare && isSpec;
  const isTierSsr = pack?.category === 'tier' && pack?.filter?.minRarity === 'SSR';
  const isTierUr = pack?.category === 'tier' && pack?.filter?.minRarity === 'UR';
  delta.className = `dock-float-delta ${isRare ? 'is-rare' : ''} ${isSpec ? 'is-specialty' : ''} ${
    isRareSsr ? 'is-rare-ssr' : ''
  } ${isTierSsr ? 'is-tier-ssr' : ''} ${isTierUr ? 'is-tier-ur' : ''}`;
  delta.textContent = badgeText;
  delta.style.left = `${rect.left + rect.width / 2}px`;
  delta.style.top = `${Math.max(12, rect.top - 6)}px`;
  layer.appendChild(delta);
  setTimeout(() => delta.remove(), 920);
}

export function flyPacksToDock({
  pack,
  grade = 'standard',
  count = 1,
  fromRect = null,
  targetEl = null,
  badgeText = '+1',
}) {
  const resolvedTarget = targetEl || document.querySelector('.dock-tab[data-tab="home"]');
  if (!resolvedTarget) return;

  const layer = document.getElementById('motionLayer');
  if (!layer || prefersReducedMotion() || !fromRect || (fromRect.width === 0 && fromRect.height === 0)) {
    triggerDockReceive(resolvedTarget, badgeText, grade, pack);
    return;
  }

  const toRect = resolvedTarget.getBoundingClientRect();
  const startX = fromRect.left + fromRect.width / 2;
  const startY = fromRect.top + fromRect.height / 2;
  const endX = toRect.left + toRect.width / 2;
  const endY = toRect.top + toRect.height / 2;

  const flyers = Math.min(Math.max(1, count), 5);
  const isRare = grade === 'rare';
  const isSpec = pack?.category === 'specialty';
  const isRareSsr = isRare && isSpec;
  const isTierSsr = pack?.category === 'tier' && pack?.filter?.minRarity === 'SSR';
  const isTierUr = pack?.category === 'tier' && pack?.filter?.minRarity === 'UR';
  const foilBg = pack?.foilGradient || 'linear-gradient(145deg, #21282e 0%, #37434d 100%)';
  const accent = pack?.accentColor || '#F2B705';
  const emblemSvg = getPackEmblemSvg(pack?.emblem);
  const packAsset = resolvePackAsset(pack);

  for (let i = 0; i < flyers; i++) {
    const flyer = document.createElement('div');
    flyer.className = `fly-pack ${isRare ? 'is-rare' : ''} ${isSpec ? 'is-specialty' : ''} ${
      isRareSsr ? 'is-rare-ssr' : ''
    } ${isTierSsr ? 'is-tier-ssr' : ''} ${isTierUr ? 'is-tier-ur' : ''} ${
      packAsset.url ? 'has-pack-art' : ''
    }`;
    if (packAsset.url) {
      flyer.innerHTML = `<img class="fly-pack-img" src="${packAsset.url}" alt="" draggable="false" />`;
    } else {
      flyer.style.background = foilBg;
      flyer.innerHTML = `
        <div class="fly-pack-crimp"></div>
        <div class="fly-pack-emblem" style="color:${accent};">${emblemSvg}</div>
        <div class="fly-pack-crimp"></div>
      `;
    }
    layer.appendChild(flyer);

    const spreadX = (i - (flyers - 1) / 2) * 18;
    const sx = startX + spreadX;
    const sy = startY + (i % 2 === 0 ? -4 : 6);
    const midX = (sx + endX) / 2 + spreadX * 1.4;
    const midY = Math.min(sy, endY) - 78 - i * 10;
    const rotStart = -8 + i * 4;
    const rotEnd = 8 - i * 3;
    const delay = i * 65;
    const duration = 520;
    let t0 = null;

    const step = (ts) => {
      if (t0 === null) t0 = ts + delay;
      const elapsed = ts - t0;
      if (elapsed < 0) {
        flyer.style.opacity = '0';
        requestAnimationFrame(step);
        return;
      }

      const rawT = Math.min(1, elapsed / duration);
      const u = 1 - Math.pow(1 - rawT, 3);
      const inv = 1 - u;

      const x = inv * inv * sx + 2 * inv * u * midX + u * u * endX;
      const y = inv * inv * sy + 2 * inv * u * midY + u * u * endY;
      const scale = rawT < 0.35 ? 0.75 + (rawT / 0.35) * 0.3 : 1.05 - ((rawT - 0.35) / 0.65) * 0.63;
      const rot = rotStart + (rotEnd - rotStart) * u;

      flyer.style.opacity = rawT > 0.88 ? String(Math.max(0, (1 - rawT) / 0.12)) : '1';
      flyer.style.transform = `translate3d(${x - 24}px, ${y - 31}px, 0) rotate(${rot}deg) scale(${scale})`;

      if (rawT < 1) {
        requestAnimationFrame(step);
      } else {
        flyer.remove();
        if (i === 0) {
          triggerDockReceive(resolvedTarget, badgeText, grade, pack);
        }
        if (i === flyers - 1) {
          fxEngine.claimBurst(endX, endY, {
            isRare,
            isSpecialty: isSpec,
            accentColor: accent,
            scale: 0.48,
          });
        }
      }
    };

    requestAnimationFrame(step);
  }
}

export function showCritBanner(title, subtitle = '') {
  const layer = document.getElementById('motionLayer');
  if (!layer) return;

  layer.querySelectorAll('.crit-banner').forEach((node) => node.remove());

  const banner = document.createElement('div');
  banner.className = 'crit-banner';
  banner.innerHTML = `
    <div class="crit-banner-title">${title}</div>
    ${subtitle ? `<div class="crit-banner-sub">${subtitle}</div>` : ''}
  `;
  layer.appendChild(banner);

  const ttl = prefersReducedMotion() ? 950 : 1450;
  setTimeout(() => {
    banner.remove();
  }, ttl);
}
