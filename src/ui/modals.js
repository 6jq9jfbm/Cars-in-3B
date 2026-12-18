/**
 * Print-Editorial Modal Manager & Dialog Templates.
 */

import { bindImgWithRetry, resolvePackAsset } from '../data/assets.js?v=0.3.2';
import { FIXED_TIER_DROP_RATES, RARITIES, formatPercent, getDropRates } from '../engine/rankMath.js?v=0.3.2';
import { PACK_BY_ID } from '../data/packs.js?v=0.3.2';
import { decodeShareCode } from '../engine/shareCode.js?v=0.3.2';
import { buildCard } from '../engine/generator.js?v=0.3.2';
import { downloadCardPoster } from '../render/exportImage.js?v=0.3.2';
import { exportSaveJson, getTodayDateStr, importSaveJson, clearSave } from '../engine/storage.js?v=0.3.2';
import { getPackCategoryBadge, getPackDisplayName, getPackEmblemSvg } from './stageView.js?v=0.3.2';

const backdrop = () => document.getElementById('modalBackdrop');
const dialog = () => document.getElementById('modalDialog');
let activeOnClose = null;
let activeOnOpen = null;
let closeTimer = 0;

export function initModals(options = {}) {
  activeOnOpen = typeof options.onOpen === 'function' ? options.onOpen : null;
  const bd = backdrop();
  bd.addEventListener('click', (e) => {
    if (e.target === bd) closeModal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && bd.classList.contains('open')) {
      closeModal();
    }
  });
}

export function closeModal() {
  const cb = activeOnClose;
  activeOnClose = null;
  if (cb) {
    try {
      cb();
    } catch (err) {
      console.warn('Modal onClose callback error:', err);
    }
  }
  const bd = backdrop();
  const dlg = dialog();
  bd.classList.remove('open');
  clearTimeout(closeTimer);
  closeTimer = setTimeout(() => {
    closeTimer = 0;
    if (!bd.classList.contains('open')) {
      dlg.innerHTML = '';
      dlg.classList.remove('wide');
    }
  }, 200);
}

export function openModal(title, bodyEl, options = {}) {
  clearTimeout(closeTimer);
  closeTimer = 0;
  if (activeOnOpen) {
    try {
      activeOnOpen();
    } catch (_e) {}
  }
  if (activeOnClose) {
    const prevCb = activeOnClose;
    activeOnClose = null;
    try {
      prevCb();
    } catch (_e) {}
  }
  activeOnClose = typeof options.onClose === 'function' ? options.onClose : null;

  const dlg = dialog();
  dlg.innerHTML = '';
  dlg.classList.toggle('wide', Boolean(options.wide));

  if (title) {
    const hdr = document.createElement('div');
    hdr.className = 'modal-header';
    hdr.innerHTML = `<h3 class="modal-title">${title}</h3>`;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'modal-close';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', closeModal);
    hdr.appendChild(closeBtn);
    dlg.appendChild(hdr);

    const wrap = document.createElement('div');
    wrap.className = 'modal-body-pad';
    wrap.appendChild(bodyEl);
    dlg.appendChild(wrap);
  } else {
    const floatClose = document.createElement('button');
    floatClose.type = 'button';
    floatClose.className = 'modal-close-float';
    floatClose.textContent = '✕';
    floatClose.setAttribute('aria-label', 'Close');
    floatClose.addEventListener('click', closeModal);
    dlg.appendChild(floatClose);
    dlg.appendChild(bodyEl);
  }

  backdrop().classList.add('open');
}

export function showDropRatesModal(level, t) {
  const cur = getDropRates(level);
  const nxt = getDropRates(level + 1);
  const rareCur = getDropRates(level, { minRarity: 'R' });
  const srTier = FIXED_TIER_DROP_RATES.SR;
  const ssrTier = FIXED_TIER_DROP_RATES.SSR;
  const urTier = FIXED_TIER_DROP_RATES.UR;
  const div = document.createElement('div');
  div.innerHTML = `
    <p style="font-size:12.5px;color:var(--ink-soft);margin:0 0 10px;line-height:1.5;">${t('modals.dropRatesDesc')}</p>
    <table class="sheet-table">
      <thead>
        <tr>
          <th>${t('modals.rarity')}</th>
          <th>${t('modals.currentRate')}</th>
          <th>${t('modals.rareRate')}</th>
          <th>${t('modals.nextRate', { lv: level + 1 })}</th>
        </tr>
      </thead>
      <tbody>
        ${RARITIES.map(
          (r) => `
          <tr>
            <td><span class="r-badge r-${r}">${r}</span></td>
            <td style="font-family:var(--font-mono);font-weight:900;">${formatPercent(cur[r] * 100)}</td>
            <td style="font-family:var(--font-mono);font-weight:900;color:var(--cobalt);">${
              r === 'N' ? '0.00%' : formatPercent(rareCur[r] * 100)
            }</td>
            <td style="font-family:var(--font-mono);color:var(--red);font-weight:700;">${formatPercent(nxt[r] * 100)}</td>
          </tr>`
        ).join('')}
      </tbody>
    </table>
    <div class="kicker" style="margin:12px 0 6px;color:var(--ink);">${t('modals.fixedTierRatesTitle')}</div>
    <table class="sheet-table">
      <thead>
        <tr>
          <th>${t('modals.rarity')}</th>
          <th><span class="r-badge r-SR">SR</span></th>
          <th><span class="r-badge r-SSR">SSR</span></th>
          <th><span class="r-badge r-UR">UR</span></th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="font-weight:800;">${t('modals.rateTierSr')}</td>
          <td style="font-family:var(--font-mono);font-weight:800;">${(srTier.SR * 100).toFixed(0)}%</td>
          <td style="font-family:var(--font-mono);font-weight:800;">${(srTier.SSR * 100).toFixed(0)}%</td>
          <td style="font-family:var(--font-mono);font-weight:800;">${(srTier.UR * 100).toFixed(0)}%</td>
        </tr>
        <tr>
          <td style="font-weight:800;">${t('modals.rateTierSsr')}</td>
          <td style="font-family:var(--font-mono);color:var(--muted);">0%</td>
          <td style="font-family:var(--font-mono);font-weight:800;color:var(--red);">${(ssrTier.SSR * 100).toFixed(0)}%</td>
          <td style="font-family:var(--font-mono);font-weight:800;color:var(--red);">${(ssrTier.UR * 100).toFixed(0)}%</td>
        </tr>
        <tr>
          <td style="font-weight:800;">${t('modals.rateTierUr')}</td>
          <td style="font-family:var(--font-mono);color:var(--muted);">0%</td>
          <td style="font-family:var(--font-mono);color:var(--muted);">0%</td>
          <td style="font-family:var(--font-mono);font-weight:900;color:var(--cobalt);">${(urTier.UR * 100).toFixed(0)}%</td>
        </tr>
      </tbody>
    </table>
  `;
  openModal(t('modals.dropRatesTitle', { lv: level }), div);
}

export function showLevelUpModal(oldLevel, newLevel, t, bonusInfo = null, lang = 'zh', options = {}) {
  const oldRates = getDropRates(oldLevel);
  const newRates = getDropRates(newLevel);
  const bonusPack = bonusInfo && bonusInfo.bonusPackId ? PACK_BY_ID[bonusInfo.bonusPackId] : null;
  const bonusPackName = bonusPack ? getPackDisplayName(bonusPack, 'rare', lang, t) : null;
  const bonusPackAsset = bonusPack ? resolvePackAsset(bonusPack) : null;
  const milestonePacks = bonusInfo && Array.isArray(bonusInfo.milestonePacks) ? bonusInfo.milestonePacks : [];

  const milestoneHtml = milestonePacks
    .map((mp) => {
      const mPack = PACK_BY_ID[mp.packId];
      if (!mPack) return '';
      const mName = getPackDisplayName(mPack, mp.grade || 'standard', lang, t);
      const mAsset = resolvePackAsset(mPack);
      const mBadge = getPackCategoryBadge(mPack, mp.grade || 'standard', t);
      const mText =
        mp.milestone === 'lv50'
          ? t('modals.levelUpMilestoneLv50', { lv: newLevel, name: mName })
          : t('modals.levelUpMilestoneLv20', { lv: newLevel, name: mName });
      return `<div class="levelup-bonus-wrap" style="border-left-color:var(--red);">
        ${
          mAsset && mAsset.url
            ? `<div class="levelup-bonus-pack is-rare has-pack-art">
                 <img class="levelup-bonus-img" src="${mAsset.url}" alt="${mName}" draggable="false" />
               </div>`
            : `<div class="levelup-bonus-pack is-rare" style="background:${mPack.foilGradient};">
                 <div class="fly-pack-crimp"></div>
                 <div class="fly-pack-emblem" style="color:${mPack.accentColor};">${getPackEmblemSvg(mPack.emblem)}</div>
                 <div class="fly-pack-crimp"></div>
               </div>`
        }
        <div style="flex:1;min-width:0;">
          <div class="pack-cat-badge ${mBadge.cls}" style="margin-bottom:4px;">${mBadge.label}</div>
          <div style="font-size:12.5px;font-weight:900;line-height:1.35;">★ ${mText}</div>
        </div>
      </div>`;
    })
    .join('');

  const ratesChanged = RARITIES.some((r) => oldRates[r] !== newRates[r]);
  const div = document.createElement('div');
  div.innerHTML = `
    <div class="levelup-stamp-row">
      <span class="stamp" style="color:var(--ink);">LV.${String(oldLevel).padStart(2, '0')}</span>
      <span class="levelup-arrow">➔</span>
      <span class="stamp levelup-new-stamp" style="color:var(--red);background:var(--yellow);">LV.${String(newLevel).padStart(2, '0')}</span>
    </div>
    <p style="font-size:13.5px;color:var(--ink);font-weight:700;margin:0 0 10px;">${ratesChanged ? t('modals.levelUpSub', { lv: newLevel }) : t('modals.levelUpSubNoRate', { lv: newLevel })}</p>
    ${milestoneHtml}
    ${
      bonusPack
        ? `<div class="levelup-bonus-wrap">
             ${
               bonusPackAsset && bonusPackAsset.url
                 ? `<div class="levelup-bonus-pack is-rare has-pack-art">
                      <img class="levelup-bonus-img" src="${bonusPackAsset.url}" alt="${bonusPackName}" draggable="false" />
                    </div>`
                 : `<div class="levelup-bonus-pack is-rare" style="background:${bonusPack.foilGradient};">
                      <div class="fly-pack-crimp"></div>
                      <div class="fly-pack-emblem" style="color:${bonusPack.accentColor};">${getPackEmblemSvg(bonusPack.emblem)}</div>
                      <div class="fly-pack-crimp"></div>
                    </div>`
             }
             <div style="flex:1;min-width:0;">
               <div style="font-size:12.5px;font-weight:800;line-height:1.35;">★ ${t('modals.levelUpRarePack', { name: bonusPackName })}</div>
             </div>
           </div>`
        : ''
    }
    ${ratesChanged
      ? `<table class="sheet-table">
      <tbody>
        ${RARITIES.map(
          (r) => `
          <tr>
            <td><span class="r-badge r-${r}">${r}</span></td>
            <td style="font-family:var(--font-mono);text-align:right;">${formatPercent(oldRates[r] * 100)} → <strong style="color:var(--red);">${formatPercent(
            newRates[r] * 100
          )}</strong></td>
          </tr>`
        ).join('')}
      </tbody>
    </table>`
      : ''}
    <div style="margin-top:12px;text-align:right;">
      <button type="button" class="btn-primary" id="lvOkBtn">OK</button>
    </div>
  `;
  const bonusPackEl = div.querySelector('.levelup-bonus-pack');
  div.querySelector('#lvOkBtn').addEventListener('click', closeModal);
  openModal(t('modals.levelUpTitle'), div, {
    onClose: () => {
      if (options.onClose) {
        const rect = bonusPackEl ? bonusPackEl.getBoundingClientRect() : null;
        options.onClose(rect);
      }
    },
  });
  div.querySelectorAll('.levelup-bonus-img').forEach((img) => {
    bindImgWithRetry(img, '', { delays: [250, 700] });
  });
}

function buildChestGuaranteeHtml(level, t) {
  const curLv = Math.max(1, Number(level) || 1);
  const nextSsrLv = (Math.floor(curLv / 20) + 1) * 20;
  const ssrLeft = nextSsrLv - curLv;
  const nextUrLv = (Math.floor(curLv / 50) + 1) * 50;
  const urLeft = nextUrLv - curLv;

  return `
    <div class="chest-guarantee-box">
      <div class="chest-guarantee-title">${t('modals.chestGuaranteeTitle')}</div>
      <div class="chest-guarantee-row">
        <span class="r-badge r-SSR">SSR+</span>
        <div class="chest-guarantee-info">
          <div class="chest-guarantee-rule">${t('modals.chestGuaranteeSsrRule')}</div>
          <div class="chest-guarantee-prog">${t('modals.chestMilestoneProgress', {
            lv: curLv,
            nextLv: nextSsrLv,
            left: ssrLeft,
          })}</div>
        </div>
      </div>
      <div class="chest-guarantee-row">
        <span class="r-badge r-UR">UR</span>
        <div class="chest-guarantee-info">
          <div class="chest-guarantee-rule">${t('modals.chestGuaranteeUrRule')}</div>
          <div class="chest-guarantee-prog">${t('modals.chestMilestoneProgress', {
            lv: curLv,
            nextLv: nextUrLv,
            left: urLeft,
          })}</div>
        </div>
      </div>
    </div>
  `;
}

export function showChestRewardModal(rewardsOrPack, lang, t, options = {}) {
  const list = Array.isArray(rewardsOrPack)
    ? rewardsOrPack.filter((r) => r && r.pack && r.count > 0)
    : rewardsOrPack
    ? [{ pack: rewardsOrPack, count: 1 }]
    : [];

  const totalCount = list.reduce((sum, item) => sum + item.count, 0);
  const isEmpty = list.length === 0;
  const isSingle = list.length === 1 && totalCount === 1;
  const div = document.createElement('div');
  const guaranteeHtml = buildChestGuaranteeHtml(options.level, t);

  if (isEmpty) {
    div.innerHTML = `
      <div class="chest-case-hero">
        <img class="chest-case-img" src="./public/assets/ui/atelier_chest_case.webp" alt="" decoding="async" draggable="false" />
      </div>
      <p style="font-size:13px;color:var(--ink);font-weight:700;margin:0 0 6px;line-height:1.5;">${t('modals.chestEmptyDesc')}</p>
      <p style="font-size:11.5px;color:var(--ink-soft);margin:0 0 10px;line-height:1.45;">${t('modals.chestOddsLine')}</p>
      ${guaranteeHtml}
    `;
  } else if (isSingle) {
    const pack = list[0].pack;
    const grade = list[0].grade === 'rare' ? 'rare' : 'standard';
    const isRare = grade === 'rare';
    const pName = getPackDisplayName(pack, grade, lang, t);
    const pSub = isRare ? t('pack.rareSub') : lang === 'zh' ? pack.subZh : pack.subEn;
    const catBadge = getPackCategoryBadge(pack, grade, t);
    const packAsset = resolvePackAsset(pack);
    const hasPackArt = Boolean(packAsset.url);
    const rareBadgeHtml = isRare
      ? `<span class="r-badge r-SSR" style="font-size:10px;padding:1px 5px;">R+</span>`
      : '';
    div.innerHTML = `
      <p style="font-size:13px;color:var(--ink-soft);margin:0 0 10px;">${t('modals.chestSub')}</p>
      <div class="chest-reveal-stage">
        <div class="chest-rays" aria-hidden="true"></div>
        ${
          hasPackArt
            ? `<div class="chest-pack-card has-pack-art ${isRare ? 'is-rare' : ''} ${pack.category === 'specialty' ? 'is-specialty' : ''}">
                 <img class="chest-pack-img" src="${packAsset.url}" alt="${pName}" draggable="false" />
                 <div class="chest-pack-caption">
                   <div style="display:flex;align-items:center;gap:4px;">
                     <span class="pack-cat-badge ${catBadge.cls}">${catBadge.label}</span>
                     ${rareBadgeHtml}
                   </div>
                   <div class="pack-title-pill" style="font-size:12.5px;">${pName}</div>
                   ${isRare ? `<div style="font-size:10.5px;color:var(--ink-soft);font-weight:700;">${pSub}</div>` : ''}
                 </div>
               </div>`
            : `<div class="chest-pack-card ${isRare ? 'is-rare' : ''} ${pack.category === 'specialty' ? 'is-specialty' : ''}" style="background:${pack.foilGradient};">
                 <div class="pack-crimp-top"></div>
                 <div class="chest-pack-inner">
                   <div style="display:flex;align-items:center;gap:4px;">
                     <span class="pack-cat-badge ${catBadge.cls}">${catBadge.label}</span>
                     ${rareBadgeHtml}
                   </div>
                   <div class="chest-pack-emblem" style="color:${pack.accentColor};">
                     ${getPackEmblemSvg(pack.emblem)}
                   </div>
                   <div class="pack-title-pill" style="font-size:13px;">${pName}</div>
                   <div style="font-size:10.5px;color:rgba(255,255,255,0.88);">${pSub}</div>
                 </div>
                 <div class="pack-crimp-bot"></div>
               </div>`
        }
      </div>
      ${guaranteeHtml}
    `;
  } else {
    div.innerHTML = `
      <p style="font-size:13px;color:var(--ink-soft);margin:0 0 10px;">${t('modals.chestMultiSub', { n: totalCount })}</p>
      <div class="chest-reveal-stage">
        <div class="chest-rays" aria-hidden="true"></div>
        <div class="chest-multi-grid">
          ${list
            .map(({ pack, grade = 'standard', count }) => {
              const isRare = grade === 'rare';
              const pName = getPackDisplayName(pack, grade, lang, t);
              const packAsset = resolvePackAsset(pack);
              const artHtml = packAsset.url
                ? `<img class="chest-multi-img" src="${packAsset.url}" alt="${pName}" draggable="false" />`
                : `<div class="chest-multi-fallback" style="background:${pack.foilGradient};color:${pack.accentColor};">${getPackEmblemSvg(pack.emblem)}</div>`;
              return `
                <div class="chest-multi-item ${isRare ? 'is-rare' : ''}">
                  ${isRare ? `<span class="chest-multi-rare">R+</span>` : ''}
                  <span class="chest-multi-qty">×${count}</span>
                  ${artHtml}
                  <div class="chest-multi-name">${pName}</div>
                </div>
              `;
            })
            .join('')}
        </div>
      </div>
      ${guaranteeHtml}
    `;
  }

  const actionsHtml = `
    <div style="margin-top:12px;display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap;">
      ${
        !isEmpty && options.onOpenNow
          ? `<button type="button" class="btn-secondary" id="chestOpenNowBtn">✂ ${t('modals.goOpenNow')}</button>`
          : ''
      }
      <button type="button" class="btn-primary" id="chestOkBtn">OK</button>
    </div>
  `;
  div.insertAdjacentHTML('beforeend', actionsHtml);

  const packCardEl = div.querySelector('.chest-pack-card, .chest-multi-grid');
  let goHomeAfterClose = false;
  const openNowBtn = div.querySelector('#chestOpenNowBtn');
  if (openNowBtn) {
    openNowBtn.addEventListener('click', () => {
      goHomeAfterClose = true;
      closeModal();
    });
  }
  div.querySelector('#chestOkBtn').addEventListener('click', closeModal);
  openModal(isEmpty ? t('modals.chestInfoTitle') : t('modals.chestTitle'), div, {
    onClose: () => {
      const rect = packCardEl ? packCardEl.getBoundingClientRect() : null;
      if (options.onClose) options.onClose(rect);
      if (goHomeAfterClose && options.onOpenNow) {
        options.onOpenNow();
      }
    },
  });
  div.querySelectorAll('.chest-pack-img, .chest-multi-img').forEach((img) => {
    bindImgWithRetry(img, '', { delays: [250, 700] });
  });
  const caseImg = div.querySelector('.chest-case-img');
  if (caseImg) {
    bindImgWithRetry(caseImg, '', {
      delays: [250, 700],
      onFail: () => {
        if (caseImg.parentElement) caseImg.parentElement.remove();
      },
    });
  }
}

export function showGlobalRankModal(label, valueText, rankInfo, t) {
  const { rank, percentile } = rankInfo;
  const beat = Math.max(0.0001, 100 - percentile).toFixed(percentile < 1 ? 4 : 2);
  const top = percentile.toFixed(percentile < 1 ? 4 : 2);
  const div = document.createElement('div');
  div.innerHTML = `
    <div style="text-align:center;padding:4px;">
      <div class="kicker">${label} · <strong>${valueText}</strong></div>
      <div class="big-figure">${t('modals.rankNum', { rank: rank.toLocaleString() })}</div>
      <div class="kicker" style="color:var(--muted);margin-bottom:10px;">${t('modals.rankOutOf')}</div>
      <div class="ruler-bar" style="margin-bottom:8px;">
        <div class="ruler-bar-fill" style="width:${Math.max(2, 100 - percentile)}%;"></div>
      </div>
      <div style="font-size:12.5px;color:var(--ink);font-weight:700;">
        ${t('modals.topPercent', { beat, top })}
      </div>
    </div>
  `;
  openModal(t('modals.rankTitle'), div);
}

export function showTraitModal(trait, lang, t) {
  const name = lang === 'zh' ? trait.nameZh : trait.nameEn;
  const desc = lang === 'zh' ? trait.descZh : trait.descEn;
  const ctxText = lang === 'zh' ? trait.contextZh : trait.contextEn;
  const div = document.createElement('div');
  div.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
      <span class="r-badge r-${trait.rarity}">${trait.rarity}</span>
      <strong style="font-family:var(--font-condensed);font-size:16px;">${name}</strong>
    </div>
    <p style="font-size:13.5px;line-height:1.5;margin:0 0 10px;color:var(--ink);">${desc}</p>
    <div class="kicker" style="background:var(--paper-2);border:var(--rule-thin);padding:7px 9px;">
      ${ctxText}
    </div>
  `;
  openModal(t('modals.traitTitle'), div);
}

export function showShareModal(card, state, t, onShared) {
  const div = document.createElement('div');
  div.innerHTML = `
    <p style="font-size:12.5px;color:var(--ink-soft);margin:0 0 10px;line-height:1.5;">${t('modals.shareHint')}</p>
    <div class="code-plate">${card.shareCode}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;">
      <button type="button" class="btn-secondary" id="copyCodeBtn" style="flex:1;">📋 ${t('modals.copyCode')}</button>
      <button type="button" class="btn-primary" id="savePosterBtn" style="flex:1;">🖼️ ${t('modals.savePoster')}</button>
    </div>
  `;

  div.querySelector('#copyCodeBtn').addEventListener('click', async (e) => {
    try {
      await navigator.clipboard.writeText(card.shareCode);
      e.target.textContent = `✓ ${t('modals.copied')}`;
    } catch (_e) {
      window.prompt(t('modals.copyCode'), card.shareCode);
    }
    if (onShared) onShared();
  });

  div.querySelector('#savePosterBtn').addEventListener('click', () => {
    downloadCardPoster(card, state.lang, t);
    if (onShared) onShared();
  });

  openModal(t('modals.shareTitle'), div);
}

export function showGiftsModal(state, t, onRedeemCard) {
  const today = getTodayDateStr();
  if (state.giftState.dateStr !== today) {
    state.giftState.dateStr = today;
    state.giftState.countToday = 0;
  }
  const left = Math.max(0, 3 - state.giftState.countToday);

  const div = document.createElement('div');
  div.innerHTML = `
    <p style="font-size:12.5px;color:var(--ink-soft);margin:0 0 10px;">${t('modals.giftsHint', { left })}</p>
    <div style="display:flex;gap:8px;">
      <input id="giftCodeInput" class="print-input" type="text" placeholder="${t('modals.giftsPlaceholder')}" />
      <button type="button" class="btn-primary" id="redeemGiftBtn" ${left <= 0 ? 'disabled' : ''}>${t('modals.redeem')}</button>
    </div>
    <div id="giftFeedback" style="margin-top:10px;font-size:12.5px;min-height:18px;font-weight:700;"></div>
  `;

  const input = div.querySelector('#giftCodeInput');
  const fb = div.querySelector('#giftFeedback');
  div.querySelector('#redeemGiftBtn').addEventListener('click', () => {
    if (state.giftState.countToday >= 3) {
      fb.style.color = 'var(--red)';
      fb.textContent = t('modals.giftLimit');
      return;
    }
    const raw = input.value.trim();
    const recipe = decodeShareCode(raw);
    if (!recipe) {
      fb.style.color = 'var(--red)';
      fb.textContent = t('modals.giftInvalid');
      return;
    }
    const card = buildCard(recipe);
    if (state.cards.some((c) => c.shareCode === card.shareCode)) {
      fb.style.color = 'var(--cobalt)';
      fb.textContent = t('modals.giftDuplicate');
      return;
    }
    onRedeemCard(card);
    closeModal();
  });

  openModal(t('modals.giftsTitle'), div);
}

export function showAboutModal(t) {
  const div = document.createElement('div');
  div.innerHTML = `
    <p style="font-size:13.5px;line-height:1.6;color:var(--ink);margin:0 0 12px;">${t('modals.aboutBody')}</p>
    <div style="display:flex;align-items:center;justify-content:space-between;border-top:var(--rule-thin);padding-top:10px;">
      <div class="barcode"></div>
      <span class="kicker">${t('masthead.brand')} // 3B</span>
    </div>
  `;
  openModal(t('modals.aboutTitle'), div);
}

export function exportSaveFile(state) {
  const json = exportSaveJson(state);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `cars3b-save-${getTodayDateStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function importSaveFile(file, t, onStateReplaced) {
  try {
    const text = await file.text();
    const nextState = importSaveJson(text);
    onStateReplaced(nextState, t('modals.importSuccess'));
  } catch (_e) {
    alert(t('modals.importError'));
  }
}

export function resetSaveWithConfirm(t, onStateReplaced) {
  if (window.confirm(t('modals.resetConfirm'))) {
    const fresh = clearSave();
    onStateReplaced(fresh);
  }
}

// Copy-text fallback for environments where Blob downloads are blocked
// (WeChat in-app browser, iOS Safari, Bilibili Toy webview). Three tiers:
// async clipboard API -> legacy execCommand -> manual-select modal.
export async function copySaveText(state, t) {
  // Compact (no indent) to keep the copied text small; file export stays pretty.
  const json = exportSaveJson(state, { compact: true });
  let copied = false;
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(json);
      copied = true;
    } catch (_e) { /* fall through */ }
  }
  if (!copied) {
    const ta = document.createElement('textarea');
    ta.value = json;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, json.length);
    try {
      copied = document.execCommand('copy');
    } catch (_e) {
      copied = false;
    }
    ta.remove();
  }
  if (copied) {
    alert(t('modals.copySaveSuccess'));
    return true;
  }
  showSaveTextModal(json, t);
  return false;
}

function showSaveTextModal(json, t) {
  const div = document.createElement('div');
  div.innerHTML = `
    <p style="font-size:12.5px;color:var(--ink-soft);margin:0 0 10px;line-height:1.5;">${t('modals.copySaveManual')}</p>
    <textarea id="saveTextArea" class="print-input" readonly rows="8" style="width:100%;box-sizing:border-box;font-size:11px;word-break:break-all;"></textarea>
  `;
  const ta = div.querySelector('#saveTextArea');
  ta.value = json;
  ta.addEventListener('focus', () => ta.select());
  openModal(t('modals.copySaveTitle'), div);
  setTimeout(() => { ta.focus(); ta.select(); }, 50);
}

export function showPasteImportModal(t, onStateReplaced) {
  const div = document.createElement('div');
  div.innerHTML = `
    <p style="font-size:12.5px;color:var(--ink-soft);margin:0 0 10px;line-height:1.5;">${t('modals.pasteImportHint')}</p>
    <textarea id="pasteSaveArea" class="print-input" rows="8" placeholder="${t('modals.pasteImportPlaceholder')}" style="width:100%;box-sizing:border-box;font-size:11px;word-break:break-all;"></textarea>
    <button type="button" class="btn-primary" id="pasteImportBtn" style="width:100%;margin-top:10px;">${t('modals.pasteImportConfirm')}</button>
    <div id="pasteImportFeedback" style="margin-top:10px;font-size:12.5px;min-height:18px;font-weight:700;"></div>
  `;
  const ta = div.querySelector('#pasteSaveArea');
  const fb = div.querySelector('#pasteImportFeedback');
  div.querySelector('#pasteImportBtn').addEventListener('click', () => {
    try {
      const nextState = importSaveJson(ta.value.trim());
      closeModal();
      onStateReplaced(nextState, t('modals.importSuccess'));
    } catch (_e) {
      fb.style.color = 'var(--red)';
      fb.textContent = t('modals.importError');
    }
  });
  openModal(t('modals.pasteImportSave'), div);
}
