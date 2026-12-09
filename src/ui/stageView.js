/**
 * Home Stage View: Magazine Cover Feature, Paste-Up Foil Pack
 * with Tap & Drag-to-Tear physics, 2-Phase Rarity-Aware Tear Choreography,
 * R+ Deluxe & Limited Specialty styling, 10-Pull Contact Sheet Deal,
 * and On-Stage Horizontal Pack Selector Tray.
 */

import { bindImgWithRetry, resolvePackAsset } from '../data/assets.js?v=0.3.2';
import {
  PACK_BY_ID,
  getPackEffectiveMinRarity,
  makePackStackKey,
  parsePackStackKey,
} from '../data/packs.js?v=0.3.2';
import { RARITIES } from '../engine/rankMath.js?v=0.3.2';
import { fxEngine } from '../render/fxCanvas.js?v=0.3.2';
import { sfx } from '../audio/sfx.js?v=0.3.2';
import { renderFullCard, renderMiniCard } from './cardView.js?v=0.3.2';
import { openModal } from './modals.js?v=0.3.2';
import { prefersReducedMotion, triggerRarityFlash, triggerStageShake } from './motionFx.js?v=0.3.2';

function scheduleMaskedCommit({ minHoldMs, maxWaitMs, readyPromise, commit, registerTimer }) {
  let minElapsed = false;
  let assetsReady = false;
  let done = false;
  const tryCommit = () => {
    if (done) return;
    if (minElapsed && assetsReady) {
      done = true;
      commit();
    }
  };
  registerTimer(
    setTimeout(() => {
      minElapsed = true;
      tryCommit();
    }, minHoldMs)
  );
  registerTimer(
    setTimeout(() => {
      assetsReady = true;
      tryCommit();
    }, maxWaitMs)
  );
  Promise.resolve(readyPromise)
    .catch(() => false)
    .then(() => {
      assetsReady = true;
      tryCommit();
    });
}

export function getPackEmblemSvg(emblem) {
  switch (emblem) {
    case 'crown':
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5">
        <path d="M10 46h44l4-24-14 10-12-16-12 16-14-10z" fill="rgba(255,241,193,0.22)"/>
        <path d="M12 52h40" stroke-linecap="round"/>
      </svg>`;
    case 'flag':
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.5">
        <path d="M14 54V12m0 4c10-6 18 6 28 0s12-4 12-4v22s-4 2-12 4-18-6-28 0"/>
      </svg>`;
    case 'street':
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.3">
        <path d="M18 54L26 10M46 54L38 10" stroke-linecap="round"/>
        <path d="M32 14v8M32 28v8M32 42v8" stroke-linecap="round"/>
      </svg>`;
    default:
      return `<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2">
        <circle cx="32" cy="32" r="22" fill="rgba(255,240,200,0.08)"/>
        <circle cx="32" cy="32" r="7"/>
        <path d="M12 32h13M39 32h13M32 39v14M20 18l8 9M44 18l-8 9"/>
      </svg>`;
  }
}

export function getPackCategoryBadge(pack, grade, t) {
  if (pack.category === 'tier') {
    return pack.filter && pack.filter.minRarity === 'UR'
      ? { label: t('pack.catTierUr'), cls: 'cat-tier-ur' }
      : { label: t('pack.catTierSsr'), cls: 'cat-tier-ssr' };
  }
  if (pack.category === 'origin') {
    return { label: t('pack.catOrigin'), cls: 'cat-origin' };
  }
  if (pack.category === 'street') {
    return { label: t('pack.catStreet'), cls: 'cat-street' };
  }
  if (pack.category === 'specialty') {
    return { label: t('pack.catSpecialty'), cls: 'cat-specialty' };
  }
  if (pack.category === 'era') {
    return { label: t('pack.catEra'), cls: 'cat-era' };
  }
  return { label: t('pack.catGlobal'), cls: 'cat-global' };
}

export function getPackDisplayName(pack, grade, lang) {
  return lang === 'zh' ? pack.nameZh : pack.nameEn;
}

function renderCssPackMarkup(pack, packName, packSub, t) {
  return `
    <div class="pack-top-cap">
      <div class="pack-crimp-top"></div>
      <div class="pack-tear-zone" aria-label="${t('stage.tearHint')}">
        <div class="pack-tear-progress"></div>
      </div>
    </div>
    <div class="pack-tear-slit"></div>
    <div class="pack-card-peek" style="border-top-color:${pack.accentColor};">
      <span>MOTOR ARCHIVE // SPEC</span>
    </div>
    <div class="pack-body-shell">
      <div class="pack-body">
        <div class="pack-emblem" style="color:${pack.accentColor};">
          ${getPackEmblemSvg(pack.emblem)}
        </div>
        <div class="pack-title-pill">${packName}</div>
        <div class="pack-sub-text">${packSub}</div>
      </div>
      <div class="pack-crimp-bot"></div>
    </div>
  `;
}

export function renderStageView(container, ctx) {
  const {
    state,
    t,
    packReady = true,
    revealQueue,
    revealIndex,
    revealMode = 'single',
    batchPackKey = 'basic',
    revealAnim = null,
    batchAnimate = false,
    stagePackAnim = null,
    highlightPackKey = null,
    onOpenPack,
    onNextReveal,
    onSelectPack,
    onNavigateMarket,
    onToggleFavorite,
    onShare,
    onPackPendingClick,
    modelsLoadFailed = false,
  } = ctx;
  const lang = state.lang;
  container.innerHTML = '';

  const stage = document.createElement('div');
  stage.className = 'stage-wrap';

  // Batch 10-Pull Contact Sheet Mode
  if (revealQueue && revealQueue.length > 0 && revealMode === 'batch') {
    let bestIdx = 0;
    for (const c of revealQueue) {
      if (c.rarityIndex > bestIdx) bestIdx = c.rarityIndex;
    }
    const bestRarity = RARITIES[bestIdx] || 'N';

    const hdr = document.createElement('div');
    hdr.className = 'batch-header';
    hdr.innerHTML = `
      <span class="batch-title">${t('stage.batchTitle', { n: revealQueue.length })}</span>
      <span class="r-badge r-${bestRarity}">${bestRarity}</span>
    `;
    stage.appendChild(hdr);

    const hint = document.createElement('div');
    hint.className = 'kicker';
    hint.style.width = '100%';
    hint.textContent = t('stage.batchHint');
    stage.appendChild(hint);

    const grid = document.createElement('div');
    grid.className = 'binder-grid';
    grid.style.width = '100%';
    const batchFrag = document.createDocumentFragment();

    revealQueue.forEach((card, i) => {
      const miniEl = renderMiniCard(
        card,
        lang,
        () => {
          sfx.playCardFlip({ gain: 0.7 });
          const full = renderFullCard(card, {
            state,
            t,
            mode: 'detail',
            onToggleFavorite: (c, favBtn) => {
              onToggleFavorite(c, favBtn);
              renderStageView(container, { ...ctx, batchAnimate: false });
            },
            onShare,
          });
          openModal(null, full, { wide: true });
        },
        { eager: true }
      );

      if (batchAnimate) {
        miniEl.classList.add('batch-deal-card');
        miniEl.style.setProperty('--deal-i', String(i));
        if (card.rarity === 'SR' || card.rarity === 'SSR' || card.rarity === 'UR') {
          miniEl.classList.add(`batch-highlight-${card.rarity}`);
        }
      }
      batchFrag.appendChild(miniEl);
    });
    grid.appendChild(batchFrag);
    stage.appendChild(grid);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn-primary reveal-next-btn';
    nextBtn.textContent = `${t('stage.nextPack')} →`;
    nextBtn.addEventListener('click', onNextReveal);

    const replayKey =
      (state.level || 1) >= 2
        ? state.packInventory[batchPackKey] >= 10
          ? batchPackKey
          : state.packInventory.basic >= 10
          ? 'basic'
          : null
        : null;

    let againBtn = null;
    if (replayKey) {
      againBtn = document.createElement('button');
      againBtn.type = 'button';
      againBtn.className = 'btn-ink reveal-bar-10-btn';
      againBtn.textContent = `⚡ ${t('stage.open10Again')}`;
      againBtn.addEventListener('click', (e) => {
        againBtn.disabled = true;
        sfx.unlock();
        const prep = onOpenPack(replayKey, e.clientX, e.clientY, 10);
        if (!prep) return;
        const { bestRarity: br, readyPromise, commit, registerTimer } = prep;
        againBtn.textContent = `⚡ ${t('stage.decodingBatch', { r: br })}`;
        sfx.playFoilTear(br, { isBatch: true });
        const cx = e.clientX || window.innerWidth / 2;
        const cy = e.clientY || window.innerHeight * 0.4;
        if (prefersReducedMotion()) {
          fxEngine.burst(br, cx, cy, { countScale: 0.4 });
          scheduleMaskedCommit({
            minHoldMs: 90,
            maxWaitMs: 900,
            readyPromise,
            commit,
            registerTimer,
          });
        } else {
          triggerRarityFlash(br);
          fxEngine.burst(br, cx, cy, { countScale: 1.45 });
          triggerStageShake(br === 'UR' || br === 'SSR' ? 'lg' : 'md');
          scheduleMaskedCommit({
            minHoldMs: 320,
            maxWaitMs: 1600,
            readyPromise,
            commit,
            registerTimer,
          });
        }
      });
    }

    // Inline stage action row (sits directly under the contact sheet, then sticks
    // to the bottom edge only when the grid is taller than the viewport).
    const row = document.createElement('div');
    row.className = 'stage-action-row';

    const barLeft = document.createElement('div');
    barLeft.className = 'reveal-bar-left';

    const counter = document.createElement('span');
    counter.className = 'reveal-counter';
    counter.textContent = `${revealQueue.length} / ${revealQueue.length}`;
    barLeft.appendChild(counter);

    if (againBtn) {
      barLeft.appendChild(againBtn);
    } else {
      const batchParsed = parsePackStackKey(batchPackKey);
      const batchPack = PACK_BY_ID[batchParsed.packId] || PACK_BY_ID.basic;
      const batchLbl = document.createElement('span');
      batchLbl.className = 'kicker reveal-pack-name';
      batchLbl.textContent = getPackDisplayName(batchPack, batchParsed.grade, lang, t);
      barLeft.appendChild(batchLbl);
    }

    row.appendChild(barLeft);
    row.appendChild(nextBtn);
    stage.appendChild(row);

    container.appendChild(stage);
    return;
  }

  // Single / Multi-Card Sequencer Reveal Mode
  if (revealQueue && revealQueue.length > 0) {
    const card = revealQueue[revealIndex];
    const total = revealQueue.length;
    const pInfo = PACK_BY_ID[card.packId] || PACK_BY_ID.basic;
    const pName = getPackDisplayName(pInfo, card.packGrade || 'standard', lang, t);

    const cardEl = renderFullCard(card, {
      state,
      t,
      onToggleFavorite,
      onShare,
    });
    if (revealAnim === 'open') {
      cardEl.classList.add('reveal-enter');
    } else if (revealAnim === 'next') {
      cardEl.classList.add('reveal-next');
    }
    stage.appendChild(cardEl);

    const barLeft = document.createElement('div');
    barLeft.className = 'reveal-bar-left';

    const counter = document.createElement('span');
    counter.className = 'reveal-counter';
    counter.textContent = `${revealIndex + 1} / ${total}`;
    barLeft.appendChild(counter);

    if (total > 1) {
      const dots = document.createElement('div');
      dots.className = 'reveal-dots';
      for (let i = 0; i < total; i++) {
        const d = document.createElement('span');
        const isActive = i === revealIndex;
        d.className = `reveal-dot ${isActive ? 'active' : ''} ${
          isActive && revealAnim === 'next' ? 'dot-pop' : ''
        }`;
        dots.appendChild(d);
      }
      barLeft.appendChild(dots);
    }

    const packLbl = document.createElement('span');
    packLbl.className = 'kicker reveal-pack-name';
    packLbl.textContent = pName;
    barLeft.appendChild(packLbl);

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn-primary reveal-next-btn';
    const isLast = revealIndex >= total - 1;
    nextBtn.textContent = isLast ? `${t('stage.nextPack')} →` : `${t('stage.nextCard')} →`;
    nextBtn.addEventListener('click', onNextReveal);

    const navRow = document.createElement('div');
    navRow.className = 'reveal-nav stage-action-row';
    navRow.appendChild(barLeft);
    navRow.appendChild(nextBtn);
    stage.appendChild(navRow);

    container.appendChild(stage);
    return;
  }

  // Empty Pack State
  const availableEntries = Object.entries(state.packInventory).filter(([, qty]) => qty > 0);
  if (availableEntries.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'cover';
    empty.innerHTML = `
      <div class="hazard"></div>
      <div class="cover-body" style="padding:26px 18px;text-align:center;">
        <h3 class="cover-headline">${t('stage.emptyTitle')}</h3>
        <p class="kicker" style="margin:6px 0 14px;line-height:1.5;">${t('stage.emptySub')}</p>
        <button type="button" class="btn-primary" id="goMarketBtn">${t('stage.goMarket')}</button>
      </div>
      <div class="hazard"></div>
    `;
    empty.querySelector('#goMarketBtn').addEventListener('click', onNavigateMarket);
    stage.appendChild(empty);
    container.appendChild(stage);
    return;
  }

  let activeKey = state.activePackId;
  if (!state.packInventory[activeKey] || state.packInventory[activeKey] <= 0) {
    activeKey = availableEntries[0][0];
    state.activePackId = activeKey;
  }

  const parsedActive = parsePackStackKey(activeKey);
  const pack = PACK_BY_ID[parsedActive.packId] || PACK_BY_ID.basic;
  const grade = parsedActive.grade;
  const qty = state.packInventory[activeKey] || 0;
  const packName = getPackDisplayName(pack, grade, lang, t);
  const isRareSsr = grade === 'rare' && pack.category === 'specialty';
  const packSub =
    isRareSsr
      ? t('pack.rareSsrSub')
      : grade === 'rare'
      ? t('pack.rareSub')
      : lang === 'zh'
      ? pack.subZh
      : pack.subEn;
  const catBadge = getPackCategoryBadge(pack, grade, t);

  const d = new Date();
  const dateStr = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(
    d.getDate()
  ).padStart(2, '0')}`;
  const issueNo = String((state.openedPacks || 0) + 1).padStart(4, '0');

  const minRar = getPackEffectiveMinRarity(pack, grade);
  const minRarIdx = Math.max(0, RARITIES.indexOf(minRar));
  const isTierSsr = pack.category === 'tier' && minRar === 'SSR';
  const isTierUr = pack.category === 'tier' && minRar === 'UR';

  const cover = document.createElement('section');
  cover.className = 'cover';
  cover.innerHTML = `
    <div class="hazard"></div>
    <div class="cover-body">
      <div class="cover-head">
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="pack-cat-badge ${catBadge.cls}">${catBadge.label}</span>
          <span class="kicker">${t('stage.coverKicker')}</span>
        </div>
        <div class="cover-issue">
          <span class="stamp" style="color:var(--red);">${t('masthead.issue', { n: issueNo })}</span>
          <span>${dateStr}</span>
        </div>
      </div>

      <div class="cover-headline-wrap">
        <h2 class="cover-headline">${packName}</h2>
        <div class="cover-sub">
          <span>${packSub}</span>
          <span class="kicker">${t('stage.cardUnit', { n: pack.cardCount })}</span>
        </div>
      </div>

      <div class="pack-stage">
        <div class="pack-stack ${stagePackAnim === 'swap' ? 'anim-swap' : ''} ${
    stagePackAnim === 'arrival' ? 'anim-arrival' : ''
  }" id="packStackSlot"></div>
      </div>

      <div class="cover-foot">
        <div class="pack-rarity-strip">
          ${RARITIES.map((r, idx) => {
            const disabled = idx < minRarIdx ? 'r-disabled' : '';
            return `<span class="r-badge r-${r} ${disabled}">${r}</span>`;
          }).join('')}
        </div>
        <div class="barcode"></div>
        <div class="stock-block">
          <small>${t('stage.remaining')}</small>
          <span>×${qty}</span>
        </div>
      </div>
    </div>
    <div class="hazard"></div>
  `;

  const stack = cover.querySelector('#packStackSlot');
  if (stagePackAnim === 'arrival') {
    const arrBadge = document.createElement('div');
    arrBadge.className = 'pack-arrival-badge';
    arrBadge.textContent = `★ ${t('stage.newArrival')}`;
    stack.appendChild(arrBadge);
  }

  const packAsset = resolvePackAsset(pack);
  const hasPackArt = Boolean(packAsset.url);

  const tierClass = `${isRareSsr ? 'is-rare-ssr' : ''} ${isTierSsr ? 'is-tier-ssr' : ''} ${
    isTierUr ? 'is-tier-ur' : ''
  }`;

  if (qty > 1) {
    const ghost = document.createElement('div');
    ghost.className = `pack-ghost ${grade === 'rare' ? 'is-rare' : ''} ${tierClass} ${
      hasPackArt ? 'has-pack-art' : ''
    }`;
    if (hasPackArt) {
      const ghostImg = document.createElement('img');
      ghostImg.className = 'pack-ghost-img';
      ghostImg.alt = '';
      ghostImg.decoding = 'async';
      ghostImg.draggable = false;
      bindImgWithRetry(ghostImg, packAsset.url, {
        delays: [300, 900],
        onFail: () => {
          ghostImg.remove();
          ghost.classList.remove('has-pack-art');
          ghost.style.background = pack.foilGradient;
        },
      });
      ghost.appendChild(ghostImg);
    } else {
      ghost.style.background = pack.foilGradient;
    }
    stack.appendChild(ghost);
  }

  let opened = false;
  let draggingTear = false;

  const foil = document.createElement('div');
  foil.className = `pack-foil ${grade === 'rare' ? 'is-rare' : ''} ${
    pack.category === 'specialty' ? 'is-specialty' : ''
  } ${tierClass} ${hasPackArt ? 'has-pack-art is-pack-loading' : ''}`;
  foil.dataset.packReady = packReady ? '1' : '0';

  if (hasPackArt) {
    const maskStyle = `-webkit-mask-image:url('${packAsset.url}');mask-image:url('${packAsset.url}');`;
    const hasSheen = grade === 'rare' || pack.category === 'tier';
    const sheenCls = isRareSsr || isTierUr ? 'is-ssr-fx' : '';
    foil.innerHTML = `
      <div class="pack-top-cap">
        <img class="pack-art-img pack-art-top" alt="" decoding="async" fetchpriority="high" draggable="false" />
        ${hasSheen ? `<div class="pack-rare-sheen ${sheenCls}" style="${maskStyle}"></div>` : ''}
        <div class="pack-tear-zone" aria-label="${t('stage.tearHint')}">
          <div class="pack-tear-progress"></div>
        </div>
      </div>
      <div class="pack-tear-slit"></div>
      <div class="pack-card-peek" style="border-top-color:${pack.accentColor};">
        <span>MOTOR ARCHIVE // SPEC</span>
      </div>
      <div class="pack-body-shell">
        <img class="pack-art-img pack-art-body" alt="${packName}" decoding="async" fetchpriority="high" draggable="false" />
        <div class="pack-pointer-glint" aria-hidden="true"><div class="pack-pointer-glint-band"></div></div>
        ${hasSheen ? `<div class="pack-rare-sheen is-body ${sheenCls}" style="${maskStyle}"></div>` : ''}
      </div>
    `;
    const topImg = foil.querySelector('.pack-art-top');
    const bodyImg = foil.querySelector('.pack-art-body');
    let loadedHalves = 0;
    let fellBackToCss = false;
    const onHalfLoad = () => {
      if (fellBackToCss) return;
      loadedHalves += 1;
      if (loadedHalves >= 2) {
        foil.classList.remove('is-pack-loading');
      }
    };
    const fallbackHeroToCss = () => {
      if (fellBackToCss || opened) return;
      fellBackToCss = true;
      foil.classList.remove('has-pack-art', 'is-pack-loading');
      foil.style.background = pack.foilGradient;
      foil.innerHTML = renderCssPackMarkup(pack, packName, packSub, t);
      const fbTearZone = foil.querySelector('.pack-tear-zone');
      if (fbTearZone) bindTearZoneEvents(fbTearZone);
    };
    bindImgWithRetry(topImg, packAsset.url, { onLoad: onHalfLoad, onFail: fallbackHeroToCss });
    bindImgWithRetry(bodyImg, packAsset.url, { onLoad: onHalfLoad, onFail: fallbackHeroToCss });
    // NOTE: no inline background here. The cover WebP is transparent, so any
    // background painted behind it shows through as a dark slab around the pack.
  } else {
    foil.style.background = pack.foilGradient;
    foil.innerHTML = renderCssPackMarkup(pack, packName, packSub, t);
  }

  const allowHoverFx =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    Boolean(window.matchMedia('(hover: hover) and (pointer: fine)').matches) &&
    !prefersReducedMotion();

  let tiltRaf = 0;
  let cachedRect = null;
  let targetRot = -1.2;
  let targetTx = 0;
  let targetLift = 0;
  let targetGx = 0;
  let targetGy = 0;
  let targetGo = 0;
  let curRot = -1.2;
  let curTx = 0;
  let curLift = 0;
  let curGx = 0;
  let curGy = 0;
  let curGo = 0;

  function stepTilt() {
    tiltRaf = 0;
    if (!foil.isConnected || opened || draggingTear) {
      return;
    }
    const k = 0.22;
    curRot += (targetRot - curRot) * k;
    curTx += (targetTx - curTx) * k;
    curLift += (targetLift - curLift) * k;
    curGx += (targetGx - curGx) * k;
    curGy += (targetGy - curGy) * k;
    curGo += (targetGo - curGo) * k;

    foil.style.setProperty('--rot', `${curRot.toFixed(2)}deg`);
    foil.style.setProperty('--tx', `${curTx.toFixed(2)}px`);
    foil.style.setProperty('--lift', `${curLift.toFixed(2)}px`);
    foil.style.setProperty('--gx', `${curGx.toFixed(1)}px`);
    foil.style.setProperty('--gy', `${curGy.toFixed(1)}px`);
    foil.style.setProperty('--go', curGo.toFixed(3));

    const settled =
      Math.abs(targetRot - curRot) < 0.04 &&
      Math.abs(targetTx - curTx) < 0.04 &&
      Math.abs(targetLift - curLift) < 0.04 &&
      Math.abs(targetGx - curGx) < 0.2 &&
      Math.abs(targetGy - curGy) < 0.2 &&
      Math.abs(targetGo - curGo) < 0.01;

    if (!settled) {
      tiltRaf = requestAnimationFrame(stepTilt);
    }
  }

  function scheduleTilt() {
    if (!tiltRaf && allowHoverFx && !opened && !draggingTear) {
      tiltRaf = requestAnimationFrame(stepTilt);
    }
  }

  if (allowHoverFx) {
    foil.addEventListener('pointerenter', () => {
      cachedRect = foil.getBoundingClientRect();
      targetLift = -4;
      targetRot = 0;
      targetGo = 0.85;
      scheduleTilt();
    });
    foil.addEventListener(
      'pointermove',
      (e) => {
        if (opened || draggingTear) return;
        const rect = cachedRect || foil.getBoundingClientRect();
        cachedRect = rect;
        if (rect.width > 0 && rect.height > 0) {
          const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
          targetRot = (nx - 0.5) * 3.6;
          targetTx = (nx - 0.5) * 4;
          targetGx = (nx - 0.5) * 85;
          targetGy = (ny - 0.5) * 28;
          targetLift = -4;
          targetGo = 0.9;
          foil.style.setProperty('--mx', `${(nx * 100).toFixed(1)}%`);
          foil.style.setProperty('--my', `${(ny * 100).toFixed(1)}%`);
          scheduleTilt();
        }
      },
      { passive: true }
    );
    foil.addEventListener('pointerleave', () => {
      cachedRect = null;
      targetRot = -1.2;
      targetTx = 0;
      targetLift = 0;
      targetGx = 0;
      targetGy = 0;
      targetGo = 0;
      scheduleTilt();
    });
  }

  // Action Buttons: rendered inline right under the cover — the mid-screen spot
  // the open button used before it was docked — and made sticky so it can never
  // scroll out of reach.
  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.className = 'btn-primary open-pack-btn';
  openBtn.textContent = packReady
    ? `✂ ${t('stage.openBtn')}`
    : modelsLoadFailed
    ? `↻ ${t('stage.retryLoadModels')}`
    : `⏳ ${t('stage.loadingModels')}`;
  openBtn.disabled = false;

  let open10Btn = null;
  if (pack.id === 'basic' && (state.level || 1) >= 2) {
    open10Btn = document.createElement('button');
    open10Btn.type = 'button';
    open10Btn.className = 'btn-ink open-10-btn';
    open10Btn.disabled = !packReady || qty < 10;
    open10Btn.textContent = `⚡ ${qty >= 10 ? t('stage.open10Btn') : t('stage.open10Need')}`;
  }

  const actionsRow = document.createElement('div');
  actionsRow.className = 'open-actions-row stage-action-row';

  const barLeft = document.createElement('div');
  barLeft.className = 'reveal-bar-left';

  const stockTag = document.createElement('span');
  stockTag.className = 'reveal-counter';
  stockTag.textContent = `×${qty}`;
  barLeft.appendChild(stockTag);

  actionsRow.appendChild(barLeft);
  if (open10Btn) actionsRow.appendChild(open10Btn);
  actionsRow.appendChild(openBtn);

  let startX = 0;
  let lastSparkDx = -20;

  function triggerOpen(e, count = 1) {
    if (opened || qty < count) return;
    if (foil.dataset.packReady !== '1') {
      if (onPackPendingClick) onPackPendingClick(count, openBtn);
      return;
    }
    opened = true;
    if (tiltRaf) {
      cancelAnimationFrame(tiltRaf);
      tiltRaf = 0;
    }
    foil.style.removeProperty('--rot');
    foil.style.removeProperty('--tx');
    foil.style.removeProperty('--lift');
    foil.style.removeProperty('--go');
    openBtn.disabled = true;
    if (open10Btn) open10Btn.disabled = true;
    sfx.unlock();

    const rect = foil.getBoundingClientRect();
    const ox = (e && e.clientX) || rect.left + rect.width / 2;
    const oy = (e && e.clientY) || rect.top + rect.height * 0.42;
    const seamY = rect.top + rect.height * (58 / 358);

    const prep = onOpenPack(activeKey, ox, oy, count);
    if (!prep) return;

    const { bestRarity, readyPromise, commit, registerTimer } = prep;
    foil.style.removeProperty('--tear-dx');
    foil.style.removeProperty('--tear-pct');
    foil.classList.add('tearing', `rarity-glow-${bestRarity}`);

    // Tear choreography is deliberately unhurried: the seal has to hold before the
    // card is allowed to land, so the pull reads as a reveal rather than a flicker.
    // SSR/UR get the longest build-up.
    const timings =
      bestRarity === 'SSR' || bestRarity === 'UR'
        ? { ripAt: 540, minHoldMs: 1320 }
        : bestRarity === 'SR'
        ? { ripAt: 430, minHoldMs: 1030 }
        : { ripAt: 300, minHoldMs: 780 };

    // Peek panel: paper cardstock + a scanning bar in the rarity's ink. No rarity
    // badge and no "SSR signal detected" wording — the colour is the only cue.
    // `pack-peek-rays` rides along inside the panel, so the upward-fading light and
    // the scanning bar always appear in the same frame.
    const peekEl = foil.querySelector('.pack-card-peek');
    if (peekEl) {
      peekEl.className = `pack-card-peek rarity-${bestRarity}`;
      peekEl.innerHTML =
        '<div class="pack-peek-bar"><div class="pack-peek-bar-fill"></div></div>' +
        '<div class="pack-peek-rays" aria-hidden="true"></div>';
    }

    if (prefersReducedMotion()) {
      foil.classList.add('ripped');
      sfx.playFoilTear(bestRarity, { isBatch: count > 1 });
      fxEngine.burst(bestRarity, ox, oy, { countScale: 0.4, accentColor: pack.accentColor });
      scheduleMaskedCommit({
        minHoldMs: 90,
        maxWaitMs: 900,
        readyPromise,
        commit,
        registerTimer,
      });
      return;
    }

    if (count > 1) {
      stack.classList.add('tearing-batch');
      if (open10Btn) open10Btn.textContent = `⚡ ${t('stage.opening10')}`;
      for (let g = 0; g < 3; g++) {
        const fan = document.createElement('div');
        fan.className = `pack-fan-ghost fan-${g} ${grade === 'rare' ? 'is-rare' : ''} ${
          hasPackArt ? 'has-pack-art' : ''
        }`;
        if (hasPackArt) {
          const fanImg = document.createElement('img');
          fanImg.className = 'pack-ghost-img';
          fanImg.alt = '';
          fanImg.decoding = 'async';
          fanImg.draggable = false;
          bindImgWithRetry(fanImg, packAsset.url, {
            delays: [250],
            onFail: () => {
              fanImg.remove();
              fan.classList.remove('has-pack-art');
              fan.style.background = pack.foilGradient;
            },
          });
          fan.appendChild(fanImg);
        } else {
          fan.style.background = pack.foilGradient;
        }
        stack.insertBefore(fan, foil);
      }
    }

    fxEngine.tearSparks(rect.left + 8, seamY, rect.right - 8, seamY, bestRarity, pack.accentColor);

    sfx.playPackCharge(bestRarity, timings.ripAt);

    const tRip = setTimeout(() => {
      foil.classList.add('ripped');
      sfx.playFoilTear(bestRarity, { isBatch: count > 1 });
      triggerRarityFlash(bestRarity);
      fxEngine.burst(bestRarity, ox, oy, {
        countScale: count > 1 ? 1.45 : 1,
        accentColor: pack.accentColor,
      });

      if (count > 1 || bestRarity === 'UR') {
        triggerStageShake('lg');
      } else if (bestRarity === 'SSR') {
        triggerStageShake('md');
      } else if (bestRarity === 'SR') {
        triggerStageShake('sm');
      }
    }, timings.ripAt);

    registerTimer(tRip);
    scheduleMaskedCommit({
      minHoldMs: timings.minHoldMs,
      maxWaitMs: timings.minHoldMs + 1400,
      readyPromise,
      commit,
      registerTimer,
    });
  }

  function resetDragState() {
    foil.classList.remove('is-dragging-tear');
    foil.classList.add('is-snapping-back');
    foil.style.setProperty('--tear-dx', '0px');
    foil.style.setProperty('--tear-pct', '0');
    setTimeout(() => {
      foil.classList.remove('is-snapping-back');
      foil.style.removeProperty('--tear-dx');
      foil.style.removeProperty('--tear-pct');
    }, 260);
  }

  function bindTearZoneEvents(tz) {
    if (!tz) return;
    tz.addEventListener('pointerdown', (e) => {
      if (opened || foil.dataset.packReady !== '1') return;
      e.stopPropagation();
      sfx.unlock();
      draggingTear = true;
      startX = e.clientX;
      lastSparkDx = -20;
      foil.classList.remove('is-snapping-back');
      foil.classList.add('is-dragging-tear');
      if (typeof tz.setPointerCapture === 'function') {
        try {
          tz.setPointerCapture(e.pointerId);
        } catch (_e) {}
      }
    });

    tz.addEventListener('pointermove', (e) => {
      if (!draggingTear || opened) return;
      const dx = Math.max(0, e.clientX - startX);
      const pct = Math.min(1, dx / 54);
      foil.style.setProperty('--tear-dx', `${Math.min(72, dx).toFixed(1)}px`);
      foil.style.setProperty('--tear-pct', pct.toFixed(3));

      if (dx - lastSparkDx >= 14 && dx > 6) {
        lastSparkDx = dx;
        sfx.playFoilDragTick(pct);
        const rect = foil.getBoundingClientRect();
        const sx = rect.left + Math.min(rect.width - 12, 16 + pct * (rect.width - 32));
        const sy = rect.top + rect.height * (58 / 358);
        fxEngine.tearSparks(sx - 6, sy, sx + 6, sy, grade === 'rare' ? 'SSR' : 'R', pack.accentColor);
      }

      if (dx >= 52) {
        draggingTear = false;
        foil.classList.remove('is-dragging-tear');
        triggerOpen(e, 1);
      }
    });

    tz.addEventListener('pointerup', (e) => {
      if (!draggingTear) return;
      const dx = Math.abs(e.clientX - startX);
      draggingTear = false;
      resetDragState();
      if (dx < 10) {
        triggerOpen(e, 1);
      }
    });

    tz.addEventListener('pointercancel', () => {
      if (!draggingTear) return;
      draggingTear = false;
      resetDragState();
    });
  }

  bindTearZoneEvents(foil.querySelector('.pack-tear-zone'));

  foil.addEventListener('click', (e) => {
    if (draggingTear || opened) return;
    triggerOpen(e, 1);
  });

  openBtn.addEventListener('click', (e) => triggerOpen(e, 1));
  if (open10Btn) {
    open10Btn.addEventListener('click', (e) => triggerOpen(e, 10));
  }

  stack.appendChild(foil);
  stage.appendChild(cover);
  stage.appendChild(actionsRow);

  const hint = document.createElement('div');
  hint.className = 'kicker pack-hint';
  hint.textContent = t('stage.tearHint');
  stage.appendChild(hint);

  // On-Stage Horizontal Pack Selector Tray (separate stacks for standard vs rare)
  const tray = document.createElement('div');
  tray.className = 'my-packs-tray';
  tray.innerHTML = `<div class="kicker">${t('stage.myPacks')}</div>`;
  const scroll = document.createElement('div');
  scroll.className = 'tray-scroll';

  let arrivalTrayBtn = null;
  const trayFrag = document.createDocumentFragment();
  let trayIdx = 0;
  for (const [sKey, pqty] of availableEntries) {
    const parsed = parsePackStackKey(sKey);
    const pInfo = PACK_BY_ID[parsed.packId];
    if (!pInfo) continue;
    const pTitle = getPackDisplayName(pInfo, parsed.grade, lang, t);
    const pCat = getPackCategoryBadge(pInfo, parsed.grade, t);
    const pAsset = resolvePackAsset(pInfo);
    const pMinRar = getPackEffectiveMinRarity(pInfo, parsed.grade);
    const pIsRareSsr = parsed.grade === 'rare' && pInfo.category === 'specialty';
    const pIsTierSsr = pInfo.category === 'tier' && pMinRar === 'SSR';
    const pIsTierUr = pInfo.category === 'tier' && pMinRar === 'UR';
    const trayMiniTag = pCat.label;
    const isNewArrival = highlightPackKey && sKey === highlightPackKey;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tray-pack-btn ${sKey === activeKey ? 'active' : ''} ${
      parsed.grade === 'rare' ? 'is-rare' : ''
    } ${pInfo.category === 'specialty' ? 'is-specialty' : ''} ${
      pIsRareSsr ? 'is-rare-ssr' : ''
    } ${pIsTierSsr ? 'is-tier-ssr' : ''} ${pIsTierUr ? 'is-tier-ur' : ''} ${
      pAsset.url ? 'has-pack-art' : ''
    } ${isNewArrival ? 'is-new-arrival' : ''}`;
    btn.title = pTitle;
    if (pAsset.url) {
      const catEl = document.createElement('span');
      catEl.className = `tray-cat-mini ${pCat.cls}`;
      catEl.textContent = trayMiniTag;

      const tImg = document.createElement('img');
      tImg.className = 'tray-pack-img';
      tImg.alt = pTitle;
      tImg.loading = trayIdx < 6 ? 'eager' : 'lazy';
      tImg.decoding = 'async';
      tImg.draggable = false;

      const nameEl = document.createElement('span');
      nameEl.className = 'tray-pack-name';
      nameEl.textContent = pTitle;

      const qtyEl = document.createElement('span');
      qtyEl.className = 'tray-pack-qty';
      qtyEl.textContent = `×${pqty}`;

      bindImgWithRetry(tImg, pAsset.url, {
        delays: [250, 700, 1400],
        onFail: () => {
          tImg.remove();
          btn.classList.remove('has-pack-art');
          btn.style.background = pInfo.foilGradient;
        },
      });

      btn.appendChild(catEl);
      btn.appendChild(tImg);
      btn.appendChild(nameEl);
      btn.appendChild(qtyEl);
    } else {
      btn.style.background = pInfo.foilGradient;
      btn.innerHTML = `
        <span class="tray-cat-mini ${pCat.cls}">${trayMiniTag}</span>
        <span class="tray-pack-name">${pTitle}</span>
        <span class="tray-pack-qty">×${pqty}</span>
      `;
    }
    trayIdx += 1;
    btn.addEventListener('click', () => {
      if (onSelectPack) onSelectPack(makePackStackKey(parsed.packId, parsed.grade));
    });
    if (isNewArrival) arrivalTrayBtn = btn;
    trayFrag.appendChild(btn);
  }

  scroll.appendChild(trayFrag);
  tray.appendChild(scroll);
  stage.appendChild(tray);
  container.appendChild(stage);

  if (arrivalTrayBtn) {
    requestAnimationFrame(() => {
      arrivalTrayBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    });
  }
}

export function unlockStagePackReady(container, { state, t }) {
  if (!container) return;
  const foil = container.querySelector('.pack-foil');
  if (foil) {
    foil.dataset.packReady = '1';
  }
  const openBtn = container.querySelector('.open-pack-btn');
  if (openBtn) {
    openBtn.disabled = false;
    openBtn.textContent = `✂ ${t('stage.openBtn')}`;
  }
  const open10Btn = container.querySelector('.open-10-btn');
  if (open10Btn && state) {
    const qty = (state.packInventory && state.packInventory[state.activePackId]) || 0;
    open10Btn.disabled = qty < 10;
  }
}
