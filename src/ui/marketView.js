/**
 * Market View: Showroom Classifieds —
 *   1. Free 5-min Basic Pack x5 refill (never produces specialty; standard only)
 *   2. 5-min Rotating 4-Slot Showroom (SHELF_WINDOW_MS = 5 * 60 * 1000):
 *        - Slots 0..2: Regular Origin/Street/Era packs unlocked by Lv (12% each to upgrade to R+ Deluxe, rare-capable packs only),
 *                      or a 30% chance each of Global History Pack x3 (standard only)
 *        - Slot 3: "Specialty Counter" (Lv 6+): 5% chance of a Tier SSR+ Pack, 50% chance of
 *                  1 Limited Specialty Pack (18% of those are R+ Deluxe), otherwise a Niche
 *                  Street Pack or a Sold Out notice.
 */

import { bindImgWithRetry, resolvePackAsset } from '../data/assets.js?v=0.3.2';
import {
  NICHE_STREET_PACK_IDS,
  PACK_BY_ID,
  SPECIALTY_PACK_IDS,
  TIER_SSR_PACK_IDS,
  getUnlockedShelfPackIds,
  makePackStackKey,
} from '../data/packs.js?v=0.3.2';
import { createRng, hashString } from '../engine/prng.js?v=0.3.2';
import { getPackCategoryBadge, getPackDisplayName } from './stageView.js?v=0.3.2';

const BASIC_COOLDOWN_MS = 5 * 60 * 1000;
const SHELF_WINDOW_MS = 5 * 60 * 1000;
const GLOBAL_SLOT_CHANCE = 0.3; // per slot 0..2: Global History Pack x3 instead of a shelf pack
const GLOBAL_SLOT_QTY = 3;

function formatMs(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function getShelfWindowIndex(now = Date.now()) {
  return Math.floor(now / SHELF_WINDOW_MS);
}

/**
 * Computes the 4 deterministic showroom slots for a given 5-min window & player level.
 */
export function getShelfSlots(windowIdx, playerLevel = 1) {
  const rng = createRng(hashString(`cars3b_shelf_v3_${windowIdx}`));
  const unlockedPool = [...getUnlockedShelfPackIds(playerLevel)];
  const slots = [];

  // Slots 0..2: Regular Origin, Street or Era Packs (each independently 12%
  // chance of R+ Deluxe — rare-capable packs only; street packs are standard-only),
  // or a 30% chance each of Global History Pack x3 (standard only, never consumes
  // a pool pick, so the remaining shelf picks stay available for the other slots)
  for (let i = 0; i < 3; i++) {
    if (rng.chance(GLOBAL_SLOT_CHANCE)) {
      slots.push({
        slotIndex: i,
        kind: 'pack',
        packId: 'basic',
        grade: 'standard',
        quantity: GLOBAL_SLOT_QTY,
        isSpecialtyCounter: false,
      });
      continue;
    }
    const pid =
      unlockedPool.length > 0
        ? unlockedPool.splice(rng.int(0, unlockedPool.length - 1), 1)[0]
        : 'mfg_cn';
    const pack = PACK_BY_ID[pid];
    const isRare = Boolean(pack && pack.supportsRareGrade) && rng.chance(0.12);
    slots.push({
      slotIndex: i,
      kind: 'pack',
      packId: pid,
      grade: isRare ? 'rare' : 'standard',
      quantity: 1,
      isSpecialtyCounter: false,
    });
  }

  // Slot 3: Collector Specialty Counter (Lv 6+ only; 5% Tier SSR+ Pack, 50% Specialty Pack)
  const specRoll = rng.next();
  const nichePick = rng.pick(NICHE_STREET_PACK_IDS);
  const specPick = rng.pick(SPECIALTY_PACK_IDS);
  const ssrTierPick = rng.pick(TIER_SSR_PACK_IDS) || 'tier_ssr1';
  const showNicheFallback = rng.chance(0.5);

  if (playerLevel < 6) {
    slots.push({
      slotIndex: 3,
      kind: 'locked_specialty',
      unlockLevel: 6,
      isSpecialtyCounter: true,
    });
  } else if (specRoll < 0.05) {
    slots.push({
      slotIndex: 3,
      kind: 'pack',
      packId: ssrTierPick,
      grade: 'standard',
      quantity: 1,
      isSpecialtyCounter: true,
    });
  } else if (specRoll < 0.55) {
    const specIsRare = rng.chance(0.18);
    slots.push({
      slotIndex: 3,
      kind: 'pack',
      packId: specPick,
      grade: specIsRare ? 'rare' : 'standard',
      quantity: 1,
      isSpecialtyCounter: true,
    });
  } else if (showNicheFallback) {
    slots.push({
      slotIndex: 3,
      kind: 'pack',
      packId: nichePick,
      grade: 'standard',
      quantity: 1,
      isSpecialtyCounter: true,
      isNicheFallback: true,
    });
  } else {
    slots.push({
      slotIndex: 3,
      kind: 'sold_out',
      isSpecialtyCounter: true,
    });
  }

  return slots;
}

export function countAvailableMarketClaims(state, now = Date.now()) {
  if (!state.unlockedFlags.market) return 0;
  let count = 0;
  if (now >= (state.marketState.basicNextAt || 0)) count += 1;

  const winIdx = getShelfWindowIndex(now);
  const slots = getShelfSlots(winIdx, state.level);
  for (const slot of slots) {
    if (slot.kind !== 'pack') continue;
    const slotKey = `${winIdx}_${slot.slotIndex}`;
    const claimed = state.marketState.claimedSlotKeys;
    if (!claimed || !claimed[slotKey]) count += 1;
  }
  return count;
}

let marketTimer = null;

export function stopMarketTicker() {
  if (marketTimer) {
    clearInterval(marketTimer);
    marketTimer = null;
  }
}

export function renderMarketView(container, ctx) {
  stopMarketTicker();
  const { state, t, onClaimBasic, onClaimShelf } = ctx;
  const lang = state.lang;
  let renderedWindowIdx = -1;
  let renderedLevel = -1;

  let basicBtn;
  let shelfTimerEl;

  function buildFullDom(now) {
    const winIdx = getShelfWindowIndex(now);
    renderedWindowIdx = winIdx;
    renderedLevel = state.level;
    const slots = getShelfSlots(winIdx, state.level);

    container.innerHTML = '';
    const panel = document.createElement('div');
    panel.className = 'view-panel';

    // 1. Basic Pack x5 5-min Refill (standard only; the global pack has no R+ crit)
    const basicAsset = resolvePackAsset(PACK_BY_ID.basic);
    const refill = document.createElement('div');
    refill.className = 'market-refill-card';
    refill.innerHTML = `
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        ${
          basicAsset.url
            ? `<img class="market-refill-thumb" src="${basicAsset.url}" alt="${t('market.basicRefill')}" loading="eager" decoding="async" draggable="false" />`
            : ''
        }
        <div style="min-width:0;">
          <strong style="font-family:var(--font-condensed);font-size:14.5px;font-weight:900;">${t('market.basicRefill')}</strong>
          <div class="kicker" style="margin-top:2px;">${t('market.basicSub')}</div>
        </div>
      </div>
      <button type="button" class="btn-primary" id="claimBasicBtn"></button>
    `;
    basicBtn = refill.querySelector('#claimBasicBtn');
    const refillThumb = refill.querySelector('.market-refill-thumb');
    if (refillThumb && basicAsset.url) {
      bindImgWithRetry(refillThumb, basicAsset.url, {
        delays: [250, 700, 1400],
        onFail: () => refillThumb.remove(),
      });
    }
    basicBtn.addEventListener('click', () => {
      if (basicBtn.disabled) return;
      const sourceRect = refill.getBoundingClientRect();
      const res = onClaimBasic(Date.now() + BASIC_COOLDOWN_MS, sourceRect);
      if (res && res.claimed) {
        basicBtn.disabled = true;
        basicBtn.classList.remove('is-ready');
        basicBtn.textContent = formatMs(BASIC_COOLDOWN_MS);
        refill.classList.remove('just-claimed', 'just-claimed-crit');
        void refill.offsetWidth;
        refill.classList.add('just-claimed');
        if (res.isCrit) refill.classList.add('just-claimed-crit');

        refill.querySelectorAll('.claim-stamp-overlay').forEach((n) => n.remove());
        const stamp = document.createElement('div');
        stamp.className = `claim-stamp-overlay ${res.isCrit ? 'is-crit' : ''}`;
        stamp.textContent = res.isCrit ? '⚡ R+ ×5!' : `✓ ${t('market.claimedStamp')} ×5`;
        refill.appendChild(stamp);
      }
    });
    panel.appendChild(refill);

    // 2. Rotating 4-Slot Showroom Shelf
    const shelfHdr = document.createElement('div');
    shelfHdr.className = 'market-shelf-header';
    shelfHdr.innerHTML = `
      <span>${t('market.shelfTitle')}</span>
      <span id="shelfTimerEl" style="font-family:var(--font-mono);"></span>
    `;
    shelfTimerEl = shelfHdr.querySelector('#shelfTimerEl');
    panel.appendChild(shelfHdr);

    const grid = document.createElement('div');
    grid.className = 'market-shelf-grid';

    for (const slot of slots) {
      const card = document.createElement('div');

      if (slot.kind === 'locked_specialty') {
        card.className = 'shelf-item specialty-slot locked';
        card.innerHTML = `
          <div class="shelf-slot-head">
            <span class="pack-cat-badge cat-specialty">${t('market.specialtyCounter')}</span>
          </div>
          <div class="shelf-pack-banner shelf-empty-banner">
            <div style="font-family:var(--font-condensed);font-size:13.5px;font-weight:900;color:var(--ink);">
              🔒 ${t('market.specialtyLockedTitle')}
            </div>
            <div style="font-size:10.5px;color:var(--ink-soft);">${t('market.specialtyLockedSub')}</div>
          </div>
          <button type="button" class="btn-secondary" style="width:100%;padding:7px 10px;font-size:12px;" disabled>
            ${t('market.lockedLv', { lv: slot.unlockLevel })}
          </button>
        `;
        grid.appendChild(card);
        continue;
      }

      if (slot.kind === 'sold_out') {
        card.className = 'shelf-item specialty-slot sold-out';
        card.innerHTML = `
          <div class="shelf-slot-head">
            <span class="pack-cat-badge cat-specialty">${t('market.specialtyCounter')}</span>
          </div>
          <div class="shelf-pack-banner shelf-empty-banner">
            <div style="font-family:var(--font-condensed);font-size:13.5px;font-weight:900;color:var(--red);">
              ${t('market.soldOutTitle')}
            </div>
            <div style="font-size:10.5px;color:var(--ink-soft);">${t('market.soldOutSub')}</div>
          </div>
          <button type="button" class="btn-secondary" style="width:100%;padding:7px 10px;font-size:12px;" disabled>
            ${t('market.soldOutBtn')}
          </button>
        `;
        grid.appendChild(card);
        continue;
      }

      const pack = PACK_BY_ID[slot.packId];
      if (!pack) continue;
      const slotKey = `${winIdx}_${slot.slotIndex}`;
      const claimedMap = state.marketState.claimedSlotKeys;
      const isClaimed = Boolean(claimedMap && claimedMap[slotKey]);
      const pName = getPackDisplayName(pack, slot.grade, lang, t);
      const isRareSsr = slot.grade === 'rare' && pack.category === 'specialty';
      const pSub =
        isRareSsr
          ? t('pack.rareSsrSub')
          : slot.grade === 'rare'
          ? t('pack.rareSub')
          : lang === 'zh'
          ? pack.subZh
          : pack.subEn;
      const catBadge = getPackCategoryBadge(pack, slot.grade, t);
      const stackKey = makePackStackKey(pack.id, slot.grade);
      const packAsset = resolvePackAsset(pack);
      const hasPackArt = Boolean(packAsset.url);

      card.className = `shelf-item ${slot.grade === 'rare' ? 'is-rare' : ''} ${
        isRareSsr ? 'is-rare-ssr' : ''
      } ${slot.isSpecialtyCounter ? 'specialty-slot' : ''} ${
        pack.category === 'specialty' ? 'is-specialty' : ''
      }`;

      const fxCls = isRareSsr ? 'is-ssr-fx' : '';

      const bannerBody = hasPackArt
        ? `
          <div class="shelf-pack-banner has-pack-art ${slot.grade === 'rare' ? 'is-rare' : ''} ${
            isRareSsr ? 'is-rare-ssr' : ''
          } ${slot.grade === 'rare' && !isClaimed ? 'is-rare-sheen' : ''}">
            <div class="shelf-pack-art-wrap">
              <img class="shelf-pack-img" src="${packAsset.url}" alt="${pName}" loading="eager" decoding="async" draggable="false" />
              ${
                slot.grade === 'rare' && !isClaimed
                  ? `<div class="shelf-rare-sheen ${fxCls}" style="-webkit-mask-image:url('${packAsset.url}');mask-image:url('${packAsset.url}');"></div>`
                  : ''
              }
            </div>
            <div class="shelf-pack-caption">
              <div class="shelf-pack-title">${pName}</div>
              <div class="shelf-pack-sub">${pSub}</div>
            </div>
          </div>
        `
        : `
          <div class="shelf-pack-banner ${slot.grade === 'rare' ? 'is-rare' : ''} ${
            slot.grade === 'rare' && !isClaimed ? 'is-rare-sheen' : ''
          }" style="background:${pack.foilGradient};">
            <div style="font-family:var(--font-condensed);font-size:13.5px;font-weight:900;color:#fff;">${pName}</div>
            <div style="font-size:10.5px;opacity:0.88;">${pSub}</div>
          </div>
        `;

      card.innerHTML = `
        <div class="shelf-slot-head">
          <span class="pack-cat-badge ${catBadge.cls}">${catBadge.label}</span>
          ${slot.quantity > 1 ? `<span class="shelf-qty-badge">×${slot.quantity}</span>` : ''}
          ${slot.isSpecialtyCounter ? `<span class="kicker" style="color:var(--red);font-size:9.5px;">${t('market.counterTag')}</span>` : ''}
        </div>
        ${bannerBody}
        <button type="button" class="${isClaimed ? 'btn-secondary' : 'btn-primary is-ready'}" style="width:100%;padding:7px 10px;font-size:12px;" ${
          isClaimed ? 'disabled' : ''
        }>
          ${isClaimed ? t('market.claimed') : t('market.claim')}
        </button>
      `;
      const slotBtn = card.querySelector('button');
      const bannerEl = card.querySelector('.shelf-pack-banner');
      const shelfImg = card.querySelector('.shelf-pack-img');
      if (shelfImg && packAsset.url) {
        bindImgWithRetry(shelfImg, packAsset.url, {
          delays: [250, 700, 1400],
          onFail: () => {
            shelfImg.remove();
            if (bannerEl) bannerEl.classList.remove('has-pack-art');
            if (bannerEl) bannerEl.style.background = pack.foilGradient;
          },
        });
      }
      slotBtn.addEventListener('click', () => {
        if (slotBtn.disabled) return;
        const bannerRect = bannerEl.getBoundingClientRect();
        const res = onClaimShelf(stackKey, slotKey, bannerRect, slot.quantity || 1);
        if (res && res.claimed) {
          slotBtn.disabled = true;
          slotBtn.className = 'btn-secondary';
          slotBtn.textContent = t('market.claimed');
          bannerEl.classList.remove('is-rare-sheen');
          bannerEl.querySelectorAll('.shelf-limited-mini').forEach((n) => n.remove());

          card.classList.remove('just-claimed');
          void card.offsetWidth;
          card.classList.add('just-claimed');

          bannerEl.querySelectorAll('.claim-stamp-overlay').forEach((n) => n.remove());
          const stamp = document.createElement('div');
          stamp.className = `claim-stamp-overlay ${slot.grade === 'rare' ? 'is-crit' : ''}`;
          stamp.textContent = `✓ ${t('market.claimedStamp')}${slot.quantity > 1 ? ` ×${slot.quantity}` : ''}`;
          bannerEl.appendChild(stamp);
        }
      });
      grid.appendChild(card);
    }

    panel.appendChild(grid);
    container.appendChild(panel);
  }

  function tick() {
    const now = Date.now();
    const winIdx = getShelfWindowIndex(now);
    if (winIdx !== renderedWindowIdx || state.level !== renderedLevel) {
      buildFullDom(now);
    }

    const nextResetMs = (winIdx + 1) * SHELF_WINDOW_MS - now;
    const basicRemain = Math.max(0, (state.marketState.basicNextAt || 0) - now);

    if (basicBtn) {
      const ready = basicRemain <= 0;
      basicBtn.disabled = !ready;
      basicBtn.classList.toggle('is-ready', ready);
      basicBtn.textContent = ready ? t('market.claim') : formatMs(basicRemain);
    }

    if (shelfTimerEl) {
      shelfTimerEl.textContent = `${t('market.resetIn')} ${formatMs(nextResetMs)}`;
    }
  }

  buildFullDom(Date.now());
  tick();
  marketTimer = setInterval(tick, 1000);
}
