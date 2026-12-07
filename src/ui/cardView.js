/**
 * Spec-Sheet Full Card & Magazine Catalog Grid Card Components.
 */

import {
  isArtworkEnabled,
  resolveCarAsset,
  resolveCarFallbackSilhouette,
  resolveEraBackground,
} from '../data/assets.js?v=0.3.2';
import { PACK_BY_ID } from '../data/packs.js?v=0.3.2';
import { ARCHIVE_FIGURE, ARCHIVE_PLATE, ARCHIVE_SERIES, resolveCarArt } from '../data/carArt.js?v=0.3.2';
import { renderCarDiorama } from '../render/dioramaCanvas.js?v=0.3.2';
import { createRadarWidget } from '../render/radarSvg.js?v=0.3.2';
import { showGlobalRankModal, showTraitModal } from './modals.js?v=0.3.2';

const ART_SEARCH_BASE = 'https://www.bing.com/search?q=';

/**
 * 80s yearbook archive plate, anchored to the top-left of the illustration frame.
 * Full mode prints the whole label, micro mode prints the tiny `PLATE` / `FIG.` mark
 * (series stays silent in the dense catalogue grid).
 */
export function renderArchiveBadge(arch, t, mode = 'full') {
  const kind = arch && arch.kind;
  if (!kind) return null;

  const el = document.createElement('div');

  if (mode === 'micro') {
    if (kind === ARCHIVE_SERIES) return null;
    el.className = `archive-badge archive-badge-micro archive-${kind}`;
    el.textContent = kind === ARCHIVE_PLATE ? 'PLATE' : 'FIG.';
    return el;
  }

  el.className = `archive-badge archive-${kind}`;
  if (kind === ARCHIVE_PLATE) {
    el.textContent = t('card.archivePlateFull');
  } else if (kind === ARCHIVE_SERIES) {
    el.textContent = t('card.archiveSeriesFull');
  } else {
    el.textContent = t('card.archiveFigureFull', { fig: arch.figId || 'FIG.--' });
  }
  return el;
}

function buildArtSearchUrl(card) {
  const brand = String((card && (card.make || card.brand)) || '').trim();
  const nameEn = String((card && (card.baseNameEn || card.nameEn)) || '').trim();
  const yearStart = (card && (card.year || card.yearStart)) || '';
  // Avoid "MG MG ZS" style duplication when the model name already carries the marque.
  const needsBrand = brand && !nameEn.toLowerCase().startsWith(brand.toLowerCase());
  const query = [needsBrand ? brand : '', nameEn, yearStart]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `${ART_SEARCH_BASE}${encodeURIComponent(query)}`;
}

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

function attachVisualWindow(win, card, compact, { eager = false } = {}) {
  const bg = resolveEraBackground(card);
  const carAsset = resolveCarAsset(card);
  const archive = resolveCarArt(card);
  const isFigure = archive.kind === ARCHIVE_FIGURE;
  // Artwork gate: when disabled we never request the WebP scene and fall back to the
  // Canvas diorama, so a low-bandwidth / offline build issues zero artwork requests.
  const useArtwork = isArtworkEnabled() && Boolean(bg.url) && Boolean(carAsset && carAsset.url);

  if (useArtwork) {
    const stage = document.createElement('div');
    stage.className = `car-scene-stage is-loading ${compact ? 'is-compact' : ''} ${
      bg.isDark ? 'is-dark' : ''
    } era-${bg.key} ${isFigure ? 'is-figure' : ''}`;

    const useEager = !compact || eager;

    const bgImg = document.createElement('img');
    bgImg.className = 'scene-bg-img';
    bgImg.alt = '';
    bgImg.width = 1280;
    bgImg.height = 720;
    bgImg.loading = useEager ? 'eager' : 'lazy';
    bgImg.decoding = 'async';
    bgImg.draggable = false;

    const shadow = document.createElement('div');
    shadow.className = 'scene-car-shadow';
    shadow.setAttribute('aria-hidden', 'true');

    const carImg = document.createElement('img');
    carImg.className = 'scene-car-img';
    carImg.alt = card.nameEn || card.id || 'Car';
    carImg.width = 800;
    carImg.height = 400;
    carImg.loading = useEager ? 'eager' : 'lazy';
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

    const RETRY_DELAYS = [250, 700, 1400];

    bgImg.addEventListener('error', () => {
      if (failed) return;
      if (bgRetries < 3) {
        const attempt = ++bgRetries;
        const rawDelay = RETRY_DELAYS[attempt - 1];
        const delay = (rawDelay != null ? rawDelay : 1400) + Math.round(Math.random() * 140);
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
      if (!compact) carImg.classList.add('is-loaded');
    };

    const handleCarError = () => {
      if (failed) return;
      if (!usingSilFallback && carRetries < 3) {
        const attempt = ++carRetries;
        const rawDelay = RETRY_DELAYS[attempt - 1];
        const delay = (rawDelay != null ? rawDelay : 1400) + Math.round(Math.random() * 140);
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
        if (silFallback && silFallback.url) {
          usingSilFallback = true;
          silRetries = 0;
          carImg.src = silFallback.url;
          return;
        }
      }

      if (usingSilFallback && silRetries < 1) {
        const attempt = ++silRetries;
        const silFallback = resolveCarFallbackSilhouette(card);
        if (silFallback && silFallback.url) {
          retryTimers.push(
            setTimeout(() => {
              if (failed || !stage.isConnected) return;
              carImg.src = withRetryParam(silFallback.url, attempt);
            }, 400)
          );
          return;
        }
      }

      triggerCanvasFallback();
    };

    carImg.addEventListener('load', markCarLoaded);
    carImg.addEventListener('error', handleCarError);

    // Bind listeners BEFORE assigning .src so cached hits/errors are never missed
    bgImg.src = bg.url;
    carImg.src = carAsset.url;

    if (carImg.complete) {
      if (carImg.naturalWidth > 0) {
        markCarLoaded();
      } else {
        handleCarError();
      }
    } else if (!compact) {
      stallTimer = setTimeout(() => {
        stallTimer = 0;
        if (failed || !stage.isConnected) return;
        if (!carImg.complete || carImg.naturalWidth === 0) {
          const fallbackSil = usingSilFallback ? resolveCarFallbackSilhouette(card) : null;
          const baseUrl = (fallbackSil && fallbackSil.url) || carAsset.url;
          carImg.src = withRetryParam(baseUrl, 's');
        }
      }, 3200);
    }

    stage.appendChild(bgImg);
    stage.appendChild(shadow);

    // figure tier: faint cartographer's 1px grid over the backdrop, so generic
    // silhouette pulls read as a printed type diagram rather than a street photo.
    if (isFigure) {
      const grid = document.createElement('div');
      grid.className = 'scene-blueprint-grid';
      grid.setAttribute('aria-hidden', 'true');
      stage.appendChild(grid);
    }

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

export function renderFullCard(card, { state, t, onToggleFavorite, onShare, mode = 'reveal' }) {
  const lang = state.lang;
  const el = document.createElement('article');
  el.className = `car-card rarity-${card.rarity}`;
  const archive = resolveCarArt(card, lang);
  const isDetail = mode === 'detail';

  if (
    (card.rarity === 'UR' || card.rarity === 'SSR' || card.rarity === 'SR') &&
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
  ) {
    let holoRaf = 0;
    let cachedCardRect = null;
    let lastClientX = 0;
    el.addEventListener('pointerenter', () => {
      cachedCardRect = el.getBoundingClientRect();
    });
    el.addEventListener(
      'pointermove',
      (e) => {
        lastClientX = e.clientX;
        if (holoRaf) return;
        holoRaf = requestAnimationFrame(() => {
          holoRaf = 0;
          const rect = cachedCardRect || el.getBoundingClientRect();
          cachedCardRect = rect;
          if (rect.width > 0) {
            const pct = ((lastClientX - rect.left) / rect.width - 0.5) * 90;
            el.style.setProperty('--holo-x', `${pct.toFixed(1)}%`);
          }
        });
      },
      { passive: true }
    );
    el.addEventListener('pointerleave', () => {
      cachedCardRect = null;
    });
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

  const archiveBadge = renderArchiveBadge(archive, t, 'full');
  if (archiveBadge) win.appendChild(archiveBadge);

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

  // 2.5 Archive caption — printed under the illustration frame.
  // Only `figure` shows it on the reveal card; the detail dialog also captions `series`
  // and gives both a "find the real photo" jump-out.
  const captionText =
    archive.kind === ARCHIVE_FIGURE
      ? t('card.archiveFigureCaption', { label: archive.figLabel })
      : archive.kind === ARCHIVE_SERIES
      ? t('card.archiveSeriesCaption')
      : '';
  const showLink = isDetail && (archive.kind === ARCHIVE_SERIES || archive.kind === ARCHIVE_FIGURE);
  const showCaption = archive.kind === ARCHIVE_FIGURE || (isDetail && archive.kind === ARCHIVE_SERIES);

  if (showCaption) {
    const caption = document.createElement('div');
    caption.className = `art-archive-caption archive-${archive.kind}`;
    const text = document.createElement('span');
    text.className = 'art-archive-caption-text';
    text.textContent = captionText;
    caption.appendChild(text);

    if (showLink) {
      const link = document.createElement('a');
      link.className = 'art-archive-link';
      link.href = buildArtSearchUrl(card);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = t('card.archiveFindPhoto');
      caption.appendChild(link);
    }
    el.appendChild(caption);
  }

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
  const scoreEl = header.querySelector('.score-block strong');
  if (
    mode === 'reveal' &&
    scoreEl &&
    typeof window !== 'undefined' &&
    !(typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  ) {
    const targetScore = Number(card.overallScore) || 0;
    const startScore = Math.max(0, Math.round(targetScore * 0.55));
    const startTs = performance.now();
    const duration = 320;
    const tickScore = (now) => {
      if (!scoreEl.isConnected) return;
      const tNorm = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - tNorm, 3);
      scoreEl.textContent = String(Math.round(startScore + (targetScore - startScore) * eased));
      if (tNorm < 1) {
        requestAnimationFrame(tickScore);
      } else {
        scoreEl.textContent = String(targetScore);
      }
    };
    requestAnimationFrame(tickScore);
  }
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

export function renderMiniCard(card, lang, onClick, options = {}) {
  const { eager = false } = options;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `mini-card rarity-${card.rarity}`;
  if (card.uid) btn.dataset.uid = card.uid;

  const win = document.createElement('div');
  win.className = 'mini-window';
  const canvas = attachVisualWindow(win, card, true, { eager });

  const originCode = card.origin || card.country || 'DE';
  const serviceCode = card.serviceRegion || originCode;
  const ovp = document.createElement('div');
  ovp.className = 'mini-ovp';
  ovp.innerHTML = `<span class="ovp-tag">${card.year}</span><span class="ovp-tag ovp-geo">${originCode}➔${serviceCode}</span>`;
  win.appendChild(ovp);

  // Dense catalogue grid: `plate` keeps a bare PLATE micro mark, `figure` keeps FIG.,
  // `series` stays silent so the binder grid does not turn into noise.
  const archiveBadge = renderArchiveBadge(resolveCarArt(card, lang), null, 'micro');
  if (archiveBadge) win.appendChild(archiveBadge);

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

export function syncMiniCardFavorite(container, card) {
  if (!container || !card || !card.uid) return;
  container.querySelectorAll('.mini-card').forEach((node) => {
    if (node.dataset.uid !== card.uid) return;
    const win = node.querySelector('.mini-window');
    if (!win) return;
    const existing = win.querySelector('.mini-fav');
    if (card.favorite && !existing) {
      const fav = document.createElement('span');
      fav.className = 'mini-fav';
      fav.textContent = '★';
      win.appendChild(fav);
    } else if (!card.favorite && existing) {
      existing.remove();
    }
  });
}
