/**
 * Spec-Sheet Full Card & Magazine Catalog Grid Card Components.
 */

import {
  isArtworkEnabled,
  resolveCarAsset,
  resolveCarFallbackSilhouette,
  resolveEraBackground,
} from '../data/assets.js';
import { PACK_BY_ID } from '../data/packs.js';
import { renderCarDiorama } from '../render/dioramaCanvas.js';
import { createRadarWidget } from '../render/radarSvg.js';
import { showGlobalRankModal, showTraitModal } from './modals.js';

function createFallbackCanvas(win, card, compact, immediate = false) {
  const canvas = document.createElement('canvas');
  win.appendChild(canvas);
  if (!compact || immediate) {
    requestAnimationFrame(() =>
      renderCarDiorama(
        canvas,
        card,
        compact ? { compact: true } : { width: 520, height: 240, compact: false, overlay: false }
      )
    );
  }
  return canvas;
}

function withRetryParam(url, attempt) {
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}_r=${attempt}`;
}

function attachVisualWindow(win, card, compact) {
  const bg = resolveEraBackground(card);
  const carAsset = resolveCarAsset(card);
  // Artwork gate: when disabled we never request the WebP scene and fall back to the
  // Canvas diorama, so a low-bandwidth / offline build issues zero artwork requests.
  const useArtwork = isArtworkEnabled() && Boolean(bg.url) && Boolean(carAsset?.url);

  if (useArtwork) {
    const stage = document.createElement('div');
    stage.className = `car-scene-stage is-loading ${compact ? 'is-compact' : ''} ${
      bg.isDark ? 'is-dark' : ''
    } era-${bg.key}`;

    const bgImg = document.createElement('img');
    bgImg.className = 'scene-bg-img';
    bgImg.src = bg.url;
    bgImg.alt = '';
    bgImg.width = 1280;
    bgImg.height = 720;
    bgImg.loading = compact ? 'lazy' : 'eager';
    bgImg.decoding = 'async';
    bgImg.draggable = false;

    const shadow = document.createElement('div');
    shadow.className = 'scene-car-shadow';
    shadow.setAttribute('aria-hidden', 'true');

    const carImg = document.createElement('img');
    carImg.className = 'scene-car-img';
    carImg.src = carAsset.url;
    carImg.alt = card.nameEn || card.id || 'Car';
    carImg.width = 800;
    carImg.height = 400;
    carImg.loading = compact ? 'lazy' : 'eager';
    if (!compact) carImg.fetchPriority = 'high';
    carImg.decoding = 'async';
    carImg.draggable = false;

    let failed = false;
    let bgRetries = 0;
    let carRetries = 0;
    let usingSilFallback = false;
    let silRetries = 0;
    let stallTimer = 0;
    const retryTimers = [];

    const clearAllTimers = () => {
      if (stallTimer) {
        clearTimeout(stallTimer);
        stallTimer = 0;
      }
      while (retryTimers.length > 0) {
        clearTimeout(retryTimers.pop());
      }
    };

    const triggerCanvasFallback = () => {
      if (failed) return;
      failed = true;
      clearAllTimers();
      stage.remove();
      createFallbackCanvas(win, card, compact, true);
    };

    const RETRY_DELAYS = [350, 900, 1800];

    bgImg.addEventListener('error', () => {
      if (failed) return;
      if (bgRetries < 3) {
        const attempt = ++bgRetries;
        const delay = (RETRY_DELAYS[attempt - 1] ?? 1800) + Math.round(Math.random() * 200);
        retryTimers.push(
          setTimeout(() => {
            if (failed || !stage.isConnected) return;
            bgImg.src = withRetryParam(bg.url, attempt);
          }, delay)
        );
        return;
      }
      triggerCanvasFallback();
    });

    const markCarLoaded = () => {
      if (stallTimer) {
        clearTimeout(stallTimer);
        stallTimer = 0;
      }
      stage.classList.remove('is-loading');
    };

    carImg.addEventListener('load', markCarLoaded);
    if (carImg.complete && carImg.naturalWidth > 0) {
      markCarLoaded();
    } else if (!compact) {
      stallTimer = setTimeout(() => {
        stallTimer = 0;
        if (failed || !stage.isConnected) return;
        if (!carImg.complete || carImg.naturalWidth === 0) {
          const baseUrl = usingSilFallback
            ? resolveCarFallbackSilhouette(card)?.url || carAsset.url
            : carAsset.url;
          carImg.src = withRetryParam(baseUrl, 's');
        }
      }, 8000);
    }

    carImg.addEventListener('error', () => {
      if (failed) return;
      if (!usingSilFallback && carRetries < 3) {
        const attempt = ++carRetries;
        const delay = (RETRY_DELAYS[attempt - 1] ?? 1800) + Math.round(Math.random() * 200);
        retryTimers.push(
          setTimeout(() => {
            if (failed || !stage.isConnected) return;
            carImg.src = withRetryParam(carAsset.url, attempt);
          }, delay)
        );
        return;
      }

      if (!usingSilFallback && carAsset.kind === 'car') {
        const silFallback = resolveCarFallbackSilhouette(card);
        if (silFallback?.url) {
          usingSilFallback = true;
          silRetries = 0;
          carImg.src = silFallback.url;
          return;
        }
      }

      if (usingSilFallback && silRetries < 1) {
        const attempt = ++silRetries;
        const silFallback = resolveCarFallbackSilhouette(card);
        if (silFallback?.url) {
          retryTimers.push(
            setTimeout(() => {
              if (failed || !stage.isConnected) return;
              carImg.src = withRetryParam(silFallback.url, attempt);
            }, 450)
          );
          return;
        }
      }

      triggerCanvasFallback();
    });

    stage.appendChild(bgImg);
    stage.appendChild(shadow);

    if (bg.isDark) {
      const cone = document.createElement('div');
      cone.className = 'scene-headlight-cone';
      cone.setAttribute('aria-hidden', 'true');
      stage.appendChild(cone);
    }

    stage.appendChild(carImg);

    if (bg.isDark) {
      const glow = document.createElement('div');
      glow.className = 'scene-headlight-glow';
      glow.setAttribute('aria-hidden', 'true');
      stage.appendChild(glow);
    }

    win.appendChild(stage);
    return null;
  }

  return createFallbackCanvas(win, card, compact, false);
}

export function renderFullCard(card, { state, t, onToggleFavorite, onShare }) {
  const lang = state.lang;
  const el = document.createElement('article');
  el.className = `car-card rarity-${card.rarity}`;

  if (card.rarity === 'UR' || card.rarity === 'SSR') {
    let holoRaf = 0;
    let lastClientX = 0;
    el.addEventListener(
      'pointermove',
      (e) => {
        lastClientX = e.clientX;
        if (holoRaf) return;
        holoRaf = requestAnimationFrame(() => {
          holoRaf = 0;
          const rect = el.getBoundingClientRect();
          if (rect.width > 0) {
            const pct = ((lastClientX - rect.left) / rect.width - 0.5) * 90;
            el.style.setProperty('--holo-x', `${pct.toFixed(1)}%`);
          }
        });
      },
      { passive: true }
    );
  }

  // 1. Spec-Sheet Black Header Strip
  const sheetHead = document.createElement('div');
  sheetHead.className = 'sheet-head';
  sheetHead.innerHTML = `
    <span class="sheet-head-title">${t('card.specSheet')}</span>
    <span class="sheet-head-right">
      <span>${card.serialText} · ${card.shareCode}</span>
    </span>
  `;
  el.appendChild(sheetHead);

  // 2. Framed Vehicle Window
  const win = document.createElement('div');
  win.className = 'sheet-window';
  attachVisualWindow(win, card, false);

  const ovp = document.createElement('div');
  ovp.className = 'ovp-tags';
  ovp.innerHTML = `<span class="ovp-tag">${card.year}</span>`;
  win.appendChild(ovp);

  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = `card-fav-btn ${card.favorite ? 'active' : ''}`;
  favBtn.textContent = card.favorite ? '★' : '☆';
  favBtn.title = 'Favorite';
  favBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (onToggleFavorite) onToggleFavorite(card, favBtn);
  });
  win.appendChild(favBtn);
  el.appendChild(win);

  // 3. Title + Rarity Stamp + Inline Legend/Gift Stamp + Black Score Block
  const titleName = lang === 'zh' ? card.nameZh : card.nameEn;
  const inlineStamps = [
    card.isLegend ? `<span class="stamp sheet-inline-stamp" style="color:var(--red);">${t('card.legendTag')}</span>` : '',
    card.legendId && !card.isLegend
      ? `<span class="stamp sheet-inline-stamp" style="color:var(--gold-a);">${t('card.legendModelTag')}</span>`
      : '',
    card.isGift ? `<span class="stamp sheet-inline-stamp" style="color:var(--cobalt);">${t('card.giftTag')}</span>` : '',
  ]
    .filter(Boolean)
    .join('');

  const header = document.createElement('div');
  header.className = 'sheet-title';
  header.innerHTML = `
    <div class="sheet-title-left">
      <span class="r-badge r-${card.rarity} sheet-r-stamp">${card.rarity}</span>
      <h2 class="card-title">${titleName}</h2>
      ${inlineStamps}
    </div>
    <div class="sheet-title-right">
      <button type="button" class="btn-share-inline" title="${t('card.share')}">↗ ${t('card.share')}</button>
      <div class="score-block">
        <strong>${card.overallScore}</strong>
        <span>PTS</span>
      </div>
    </div>
  `;
  header.querySelector('.btn-share-inline').addEventListener('click', (e) => {
    e.stopPropagation();
    if (onShare) onShare(card);
  });
  el.appendChild(header);

  // 3.5 Retro Dual-Geography Nameplate
  const originName =
    lang === 'zh'
      ? card.originNameZh || card.countryNameZh
      : card.originNameEn || card.countryNameEn;
  const serviceName =
    lang === 'zh'
      ? card.serviceRegionNameZh || originName
      : card.serviceRegionNameEn || originName;
  const factory = lang === 'zh' ? card.factoryZh : card.factoryEn;

  const geoPlate = document.createElement('div');
  geoPlate.className = 'geo-plate';
  geoPlate.innerHTML = `
    <span class="geo-chip geo-mfg">${t('card.geoMfg')}: <strong>${originName}</strong> · ${factory}</span>
    <span class="geo-arrow">➔</span>
    <span class="geo-chip geo-road">${t('card.geoRoad')}: <strong>${serviceName}</strong></span>
  `;
  el.appendChild(geoPlate);

  // 4. Compact 3-Column Specification Strip
  const eraName = lang === 'zh' ? card.eraNameZh : card.eraNameEn;
  const engine = lang === 'zh' ? card.engineZh : card.engineEn;
  const fuelName = t(`fuel.${card.fuel}`);

  const specTable = document.createElement('div');
  specTable.className = 'spec-table spec-compact';
  specTable.innerHTML = `
    <div class="spec-cell">
      <span class="kicker">${t('card.make')}</span>
      <span class="spec-val">${card.make}</span>
    </div>
    <div class="spec-cell">
      <span class="kicker">${t('card.engine')}</span>
      <span class="spec-val">${engine} · ${fuelName}</span>
    </div>
    <div class="spec-cell">
      <span class="kicker">${t('card.era')}</span>
      <span class="spec-val">${eraName}</span>
    </div>
  `;
  el.appendChild(specTable);

  // 5. Compact Service Log & Longevity Rank
  const lifeBox = document.createElement('div');
  lifeBox.className = 'service-log compact';
  const pctUsed = card.isPreserved
    ? 100
    : Math.min(100, Math.max(4, Math.round((card.ageAtDraw / Math.max(1, card.totalLifeYears)) * 100)));
  const kmStr = `${(card.kmAtDraw / 1000).toFixed(1)}k km`;
  const totalKmStr = `${(card.totalKm / 1000).toFixed(0)}k km`;

  lifeBox.innerHTML = `
    <div class="life-row">
      <span>${t('card.ageAtDraw')} <strong>${card.ageAtDraw}/${card.totalLifeYears}${t('card.yearsUnit')}</strong> · ${kmStr}${card.isPreserved ? ` · ${t('card.preservedShort')}` : ''}</span>
      <button type="button" class="life-rank-btn">${t('card.lifespanRank')} #${card.lifespanRank.rank.toLocaleString()}</button>
    </div>
    <div class="life-track"><div class="life-fill" style="width:${pctUsed}%"></div></div>
  `;

  lifeBox.querySelector('.life-rank-btn').addEventListener('click', () => {
    showGlobalRankModal(
      t('card.lifespanRank'),
      `${card.totalLifeYears} ${t('card.yearsUnit')} · ${totalKmStr}`,
      card.lifespanRank,
      t
    );
  });
  el.appendChild(lifeBox);

  // 6. Compact Road Note
  const story = document.createElement('div');
  story.className = 'road-note';
  story.textContent = `“${lang === 'zh' ? card.storyZh : card.storyEn}”`;
  el.appendChild(story);

  // 7. 2-Column Lower Split: Interactive 6-Axis Radar + Traits
  const lowerSplit = document.createElement('div');
  lowerSplit.className = 'card-lower-split';

  const radar = createRadarWidget(card, t, (statKey) => {
    showGlobalRankModal(
      t(`stats.${statKey}`),
      String(card.stats[statKey]),
      card.statRanks[statKey],
      t
    );
  });
  lowerSplit.appendChild(radar);

  const traitsSec = document.createElement('div');
  traitsSec.className = 'traits-section';
  traitsSec.innerHTML = `<div class="kicker">${t('card.traits')}</div>`;
  const traitsList = document.createElement('div');
  traitsList.className = 'traits-list';

  if (!card.traits || card.traits.length === 0) {
    const noneSpan = document.createElement('span');
    noneSpan.style.fontSize = '11.5px';
    noneSpan.style.color = 'var(--muted)';
    noneSpan.textContent = t('card.noTraits');
    traitsList.appendChild(noneSpan);
  } else {
    for (const tr of card.traits) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'trait-chip';
      chip.innerHTML = `<span class="mini-r r-${tr.rarity}">${tr.rarity}</span><span>${
        lang === 'zh' ? tr.nameZh : tr.nameEn
      }</span>`;
      chip.addEventListener('click', () => showTraitModal(tr, lang, t));
      traitsList.appendChild(chip);
    }
  }
  traitsSec.appendChild(traitsList);
  lowerSplit.appendChild(traitsSec);
  el.appendChild(lowerSplit);

  return el;
}

// Shared IntersectionObserver for smooth lazy mini-card rendering
let miniObserver = null;
const pendingCanvases = new WeakMap();

function getMiniObserver() {
  if (miniObserver) return miniObserver;
  if (typeof IntersectionObserver === 'undefined') return null;
  miniObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const canvas = entry.target;
          const card = pendingCanvases.get(canvas);
          if (card) {
            renderCarDiorama(canvas, card, { compact: true });
            pendingCanvases.delete(canvas);
          }
          miniObserver.unobserve(canvas);
        }
      }
    },
    { rootMargin: '120px' }
  );
  return miniObserver;
}

export function renderMiniCard(card, lang, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `mini-card rarity-${card.rarity}`;

  const win = document.createElement('div');
  win.className = 'mini-window';
  const canvas = attachVisualWindow(win, card, true);

  const originCode = card.origin || card.country || 'DE';
  const serviceCode = card.serviceRegion || originCode;
  const ovp = document.createElement('div');
  ovp.className = 'mini-ovp';
  ovp.innerHTML = `<span class="ovp-tag">${card.year}</span><span class="ovp-tag ovp-geo">${originCode}➔${serviceCode}</span>`;
  win.appendChild(ovp);

  if (card.favorite) {
    const fav = document.createElement('span');
    fav.className = 'mini-fav';
    fav.textContent = '★';
    win.appendChild(fav);
  }
  btn.appendChild(win);

  const title = document.createElement('div');
  title.className = 'mini-name';
  title.textContent = lang === 'zh' ? card.nameZh : card.nameEn;
  btn.appendChild(title);

  const foot = document.createElement('div');
  foot.className = 'mini-foot';
  foot.innerHTML = `
    <span class="r-badge r-${card.rarity}" style="font-size:10px;padding:1px 5px;">${card.rarity}</span>
    <span class="mini-foot-mid">${card.make}</span>
    <span class="score-block sm"><strong>${card.overallScore}</strong></span>
  `;
  btn.appendChild(foot);

  if (canvas) {
    const obs = getMiniObserver();
    if (obs) {
      pendingCanvases.set(canvas, card);
      obs.observe(canvas);
    } else {
      requestAnimationFrame(() => renderCarDiorama(canvas, card, { compact: true }));
    }
  }

  btn.addEventListener('click', () => onClick(card));
  return btn;
}
