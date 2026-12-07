/**
 * Shared Motion Choreography Helper:
 *   - Rarity-aware screen flashes & scoped stage shake
 *   - HUD stamp/badge pop pulses
 *   - Bezier pack flight from Market/Modal/Trophy to Home dock tab
 *   - R+ Deluxe crit editorial slam banner
 */

import {
  bindImgWithRetry,
  isArtworkEnabled,
  resolveCarAsset,
  resolveCarFallbackSilhouette,
  resolveEraBackground,
  resolvePackAsset,
} from '../data/assets.js?v=0.3.2';
import { sfx } from '../audio/sfx.js?v=0.3.2';
import { fxEngine } from '../render/fxCanvas.js?v=0.3.2';
import { getPackEmblemSvg } from './stageView.js?v=0.3.2';

let flashTimerA = null;
let flashTimerB = null;
let shakeTimer = null;
let activeShowcase = null;

export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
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
  const isSpec = Boolean(pack && pack.category === 'specialty');
  const isRareSsr = isRare && isSpec;
  const isTierSsr = Boolean(pack && pack.category === 'tier' && pack.filter && pack.filter.minRarity === 'SSR');
  const isTierUr = Boolean(pack && pack.category === 'tier' && pack.filter && pack.filter.minRarity === 'UR');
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
  const isSpec = Boolean(pack && pack.category === 'specialty');
  const isRareSsr = isRare && isSpec;
  const isTierSsr = Boolean(pack && pack.category === 'tier' && pack.filter && pack.filter.minRarity === 'SSR');
  const isTierUr = Boolean(pack && pack.category === 'tier' && pack.filter && pack.filter.minRarity === 'UR');
  const foilBg = (pack && pack.foilGradient) || 'linear-gradient(145deg, #21282e 0%, #37434d 100%)';
  const accent = (pack && pack.accentColor) || '#F2B705';
  const emblemSvg = getPackEmblemSvg(pack && pack.emblem);
  const packAsset = resolvePackAsset(pack);

  for (let i = 0; i < flyers; i++) {
    const flyer = document.createElement('div');
    flyer.className = `fly-pack ${isRare ? 'is-rare' : ''} ${isSpec ? 'is-specialty' : ''} ${
      isRareSsr ? 'is-rare-ssr' : ''
    } ${isTierSsr ? 'is-tier-ssr' : ''} ${isTierUr ? 'is-tier-ur' : ''} ${
      packAsset.url ? 'has-pack-art' : ''
    }`;
    if (packAsset.url) {
      const flyImg = document.createElement('img');
      flyImg.className = 'fly-pack-img';
      flyImg.alt = '';
      flyImg.draggable = false;
      bindImgWithRetry(flyImg, packAsset.url, {
        delays: [250, 700],
        onFail: () => {
          flyImg.remove();
          flyer.classList.remove('has-pack-art');
          flyer.style.background = foilBg;
          flyer.innerHTML = `
            <div class="fly-pack-crimp"></div>
            <div class="fly-pack-emblem" style="color:${accent};">${emblemSvg}</div>
            <div class="fly-pack-crimp"></div>
          `;
        },
      });
      flyer.appendChild(flyImg);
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

// The active dismiss handler, wired to the single persistent click listener below.
let showcaseDismiss = null;
const showcaseClickBound = new WeakSet();

function bindShowcaseClick(el) {
  if (!el || showcaseClickBound.has(el) || typeof el.addEventListener !== 'function') return;
  showcaseClickBound.add(el);
  // One listener for the lifetime of the overlay: re-triggering only swaps the
  // dismiss handler, so repeated SSR/UR pulls never stack click handlers.
  el.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (showcaseDismiss) showcaseDismiss();
  });
}

function getOrCreateShowcaseEl() {
  let el = document.getElementById('rarityShowcase');
  if (!el && typeof document !== 'undefined' && document.body) {
    el = document.createElement('div');
    el.id = 'rarityShowcase';
    el.className = 'rarity-showcase';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
  }
  // The element normally ships in index.html, so binding must not depend on creating it.
  bindShowcaseClick(el);
  return el;
}

export function clearRarityShowcase() {
  showcaseDismiss = null;
  if (activeShowcase) {
    for (const tid of activeShowcase.timers) {
      clearTimeout(tid);
    }
    if (activeShowcase.onKeyDown && typeof window !== 'undefined') {
      window.removeEventListener('keydown', activeShowcase.onKeyDown);
    }
    const cb = activeShowcase.onComplete;
    activeShowcase = null;
    if (cb) {
      try {
        cb();
      } catch (_e) {}
    }
  }
  const el = typeof document !== 'undefined' ? document.getElementById('rarityShowcase') : null;
  if (el) {
    el.className = 'rarity-showcase';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '';
  }
}

export function triggerRarityShowcase(
  card,
  { state = null, t = (k) => k, isBatch = false, onComplete = null } = {}
) {
  if (!card || (card.rarity !== 'SSR' && card.rarity !== 'UR')) return false;
  if (typeof document === 'undefined') return false;

  clearRarityShowcase();

  // Never cover or fight an already-open modal (e.g. Lv 20/50 milestone level-up modal)
  const modalBackdrop = document.getElementById('modalBackdrop');
  if (modalBackdrop && modalBackdrop.classList.contains('open')) {
    return false;
  }

  const rarity = card.rarity;
  const isUr = rarity === 'UR';

  if (prefersReducedMotion()) {
    fxEngine.burst(rarity, window.innerWidth / 2, window.innerHeight * 0.4, {
      countScale: 0.4,
    });
    return false;
  }

  const root = getOrCreateShowcaseEl();
  if (!root) return false;

  const lang = state && state.lang === 'en' ? 'en' : 'zh';
  const carName = (lang === 'zh' ? card.nameZh : card.nameEn) || card.nameEn || card.id || '';
  const trimName = (lang === 'zh' ? card.trimZh : card.trimEn) || card.trimEn || '';
  const originCode = card.origin || card.country || 'DE';
  const serviceCode = card.serviceRegion || originCode;
  const artEnabled = isArtworkEnabled();
  const bgAsset = artEnabled ? resolveEraBackground(card) : null;
  const carAsset = artEnabled ? resolveCarAsset(card) : null;

  const timers = [];
  let exiting = false;

  const dismiss = () => {
    if (exiting || !activeShowcase || activeShowcase.root !== root) return;
    exiting = true;
    for (const tid of activeShowcase.timers) {
      clearTimeout(tid);
    }
    activeShowcase.timers.length = 0;
    root.classList.add('is-exiting');
    const cleanupTimer = setTimeout(() => {
      clearRarityShowcase();
    }, 300);
    activeShowcase.timers.push(cleanupTimer);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      dismiss();
    }
  };

  activeShowcase = {
    root,
    timers,
    onKeyDown,
    onComplete,
  };

  window.addEventListener('keydown', onKeyDown);

  root.className = `rarity-showcase is-active is-${rarity.toLowerCase()}`;
  root.setAttribute('aria-hidden', 'false');
  root.innerHTML = '';

  const backdrop = document.createElement('div');
  backdrop.className = 'showcase-backdrop';
  root.appendChild(backdrop);

  const rays = document.createElement('div');
  rays.className = 'showcase-rays';
  root.appendChild(rays);

  const speedlines = document.createElement('div');
  speedlines.className = 'showcase-speedlines';
  root.appendChild(speedlines);

  const topTape = document.createElement('div');
  topTape.className = 'showcase-tape showcase-tape-top';
  topTape.textContent = isUr ? t('stage.showcaseTapeUR') : t('stage.showcaseTapeSSR');
  root.appendChild(topTape);

  const stage = document.createElement('div');
  stage.className = 'showcase-stage';

  if (isBatch) {
    const batchPill = document.createElement('div');
    batchPill.className = 'showcase-batch-pill';
    batchPill.textContent = t('stage.showcaseBatchHit');
    stage.appendChild(batchPill);
  }

  const crestWrap = document.createElement('div');
  crestWrap.className = 'showcase-crest-wrap';

  const crest = document.createElement('div');
  crest.className = `showcase-rarity-crest showcase-crest-${rarity.toLowerCase()}`;
  crest.textContent = rarity;
  crestWrap.appendChild(crest);

  const sub = document.createElement('div');
  sub.className = 'showcase-sub';
  sub.textContent = isUr ? t('stage.showcaseSubUR') : t('stage.showcaseSubSSR');
  crestWrap.appendChild(sub);

  stage.appendChild(crestWrap);

  const plate = document.createElement('div');
  plate.className = 'showcase-car-plate';

  const plateHead = document.createElement('div');
  plateHead.className = 'showcase-plate-head';

  const metaLeft = document.createElement('span');
  metaLeft.className = 'showcase-plate-meta';
  metaLeft.textContent = `${card.year || ''} · ${originCode} ➔ ${serviceCode}`;
  plateHead.appendChild(metaLeft);

  const metaRight = document.createElement('div');
  metaRight.className = 'showcase-plate-right';
  if (card.isLegend) {
    const legStamp = document.createElement('span');
    legStamp.className = 'showcase-legend-tag';
    legStamp.textContent = t('card.legendTag');
    metaRight.appendChild(legStamp);
  }
  const scoreBadge = document.createElement('span');
  scoreBadge.className = 'showcase-score-pill';
  scoreBadge.textContent = `${card.overallScore || 0} PTS`;
  metaRight.appendChild(scoreBadge);
  plateHead.appendChild(metaRight);

  plate.appendChild(plateHead);

  const carStage = document.createElement('div');
  carStage.className = 'showcase-car-stage';

  const renderFallbackBadge = () => {
    carStage.innerHTML = '';
    const fb = document.createElement('div');
    fb.className = 'showcase-emblem-fallback';
    const fbYear = document.createElement('span');
    fbYear.className = 'showcase-fb-year';
    fbYear.textContent = String(card.year || '');
    const fbBrand = document.createElement('span');
    fbBrand.className = 'showcase-fb-brand';
    fbBrand.textContent = card.make || 'ARCHIVE';
    fb.appendChild(fbYear);
    fb.appendChild(fbBrand);
    carStage.appendChild(fb);
  };

  if (artEnabled && carAsset && carAsset.url) {
    if (bgAsset && bgAsset.url) {
      const bgImg = document.createElement('img');
      bgImg.className = 'showcase-bg-img';
      bgImg.alt = '';
      bgImg.decoding = 'async';
      bgImg.draggable = false;
      bindImgWithRetry(bgImg, bgAsset.url, {
        delays: [250, 700],
        onFail: () => bgImg.remove(),
      });
      carStage.appendChild(bgImg);
    }

    const spotlight = document.createElement('div');
    spotlight.className = 'showcase-spotlight';
    carStage.appendChild(spotlight);

    const shadow = document.createElement('div');
    shadow.className = 'showcase-car-shadow';
    carStage.appendChild(shadow);

    const carImg = document.createElement('img');
    carImg.className = 'showcase-car-img';
    carImg.alt = carName;
    carImg.decoding = 'async';
    carImg.draggable = false;
    bindImgWithRetry(carImg, carAsset.url, {
      delays: [250, 700],
      onFail: () => {
        const silFallback = carAsset.kind === 'car' ? resolveCarFallbackSilhouette(card) : null;
        if (silFallback && silFallback.url) {
          bindImgWithRetry(carImg, silFallback.url, {
            delays: [350],
            onFail: renderFallbackBadge,
          });
        } else {
          renderFallbackBadge();
        }
      },
    });
    carStage.appendChild(carImg);
  } else {
    renderFallbackBadge();
  }

  plate.appendChild(carStage);

  const plateFoot = document.createElement('div');
  plateFoot.className = 'showcase-plate-foot';

  const nameEl = document.createElement('div');
  nameEl.className = 'showcase-car-name';
  nameEl.textContent = carName;
  plateFoot.appendChild(nameEl);

  if (trimName) {
    const trimEl = document.createElement('div');
    trimEl.className = 'showcase-car-trim';
    trimEl.textContent = trimName;
    plateFoot.appendChild(trimEl);
  }

  plate.appendChild(plateFoot);
  stage.appendChild(plate);
  root.appendChild(stage);

  const botTape = document.createElement('div');
  botTape.className = 'showcase-tape showcase-tape-bot';
  botTape.textContent = isUr ? t('stage.showcaseTapeUR') : t('stage.showcaseTapeSSR');
  root.appendChild(botTape);

  const skipHint = document.createElement('div');
  skipHint.className = 'showcase-skip-hint';
  skipHint.textContent = t('stage.showcaseSkipHint');
  root.appendChild(skipHint);

  showcaseDismiss = dismiss;

  // Immediate screen flash & stage shake on entry
  triggerRarityFlash(rarity);
  triggerStageShake(isUr ? 'lg' : 'md');

  // Synced shockwave + star burst + audio slam as the crest lands (slow, deliberate build-up)
  timers.push(
    setTimeout(() => {
      if (!activeShowcase || exiting) return;
      const cx = window.innerWidth / 2;
      const cy = window.innerHeight * 0.42;
      fxEngine.rarityShowcaseBurst(rarity, cx, cy);
      sfx.playShowcaseSlam(rarity);
    }, 280)
  );

  // Secondary prismatic burst for UR
  if (isUr) {
    timers.push(
      setTimeout(() => {
        if (!activeShowcase || exiting) return;
        fxEngine.rarityShowcaseBurst('UR', window.innerWidth / 2, window.innerHeight * 0.46, {
          secondary: true,
        });
      }, 700)
    );
  }

  const autoDismissMs = isUr ? 2650 : 2100;
  timers.push(setTimeout(dismiss, autoDismissMs));
  return true;
}
