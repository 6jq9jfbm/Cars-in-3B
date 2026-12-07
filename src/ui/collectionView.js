/**
 * Collection View: Garage Catalog Grid (Origin + Service Region filters, sorting, favorites) + Icons Codex.
 */

import { RARITIES } from '../engine/rankMath.js?v=0.3.2';
import { ERAS } from '../data/eras.js?v=0.3.2';
import { ORIGINS, SERVICE_REGIONS, normalizeOriginCode } from '../data/regions.js?v=0.3.2';
import { LEGENDS } from '../data/legends.js?v=0.3.2';
import { ARCHIVE_PLATE, countPlateCards, resolveCarArt } from '../data/carArt.js?v=0.3.2';
import { buildCard } from '../engine/generator.js?v=0.3.2';
import { sfx } from '../audio/sfx.js?v=0.3.2';
import { renderMiniCard, renderFullCard, syncMiniCardFavorite } from './cardView.js?v=0.3.2';
import { openModal } from './modals.js?v=0.3.2';

let garageRenderToken = 0;
let garageRenderRaf = 0;
let garageRenderTimer = 0;

export function renderCollectionView(container, ctx) {
  garageRenderToken += 1;
  const currentRenderToken = garageRenderToken;
  if (garageRenderRaf) {
    cancelAnimationFrame(garageRenderRaf);
    garageRenderRaf = 0;
  }
  if (garageRenderTimer) {
    clearTimeout(garageRenderTimer);
    garageRenderTimer = 0;
  }

  const { state, t, colFilters, onToggleFavorite, onShare } = ctx;
  const lang = state.lang;
  container.innerHTML = '';

  const panel = document.createElement('div');
  panel.className = 'view-panel';

  // Subtabs: Garage vs Icons Codex
  const subBar = document.createElement('div');
  subBar.className = 'subtab-bar';
  const discoveredCount = state.discoveredLegends.length;

  const btnGarage = document.createElement('button');
  btnGarage.type = 'button';
  btnGarage.className = `subtab-btn ${colFilters.subTab === 'garage' ? 'active' : ''}`;
  btnGarage.textContent = `${t('collection.tabGarage')} (${state.cards.length})`;
  btnGarage.addEventListener('click', () => {
    colFilters.subTab = 'garage';
    renderCollectionView(container, ctx);
  });

  const btnCodex = document.createElement('button');
  btnCodex.type = 'button';
  btnCodex.className = `subtab-btn ${colFilters.subTab === 'codex' ? 'active' : ''}`;
  btnCodex.textContent = `${t('collection.tabCodex')} (${discoveredCount}/${LEGENDS.length})`;
  btnCodex.addEventListener('click', () => {
    colFilters.subTab = 'codex';
    renderCollectionView(container, ctx);
  });

  subBar.appendChild(btnGarage);
  subBar.appendChild(btnCodex);
  panel.appendChild(subBar);

  function openCardModal(card) {
    sfx.playCardFlip({ gain: 0.65 });
    const full = renderFullCard(card, {
      state,
      t,
      mode: 'detail',
      onToggleFavorite: (c, favBtn) => {
        onToggleFavorite(c, favBtn);
        if (colFilters.favOnly && !c.favorite) {
          renderCollectionView(container, ctx);
        } else {
          syncMiniCardFavorite(container, c);
          const sumEl = container.querySelector('.col-summary');
          if (sumEl) {
            const nextFavCount = state.cards.filter((item) => item.favorite).length;
            sumEl.textContent = t('collection.summary', {
              total: state.cards.length,
              fav: nextFavCount,
            });
          }
        }
      },
      onShare,
    });
    openModal(null, full, { wide: true });
  }

  function showCodexRules() {
    const lang = state.lang;
    const rows = [
      ['plate', t('collection.codexRulesPlateName'), t('collection.codexRulesPlateDesc')],
      ['series', t('collection.codexRulesSeriesName'), t('collection.codexRulesSeriesDesc')],
      ['figure', t('collection.codexRulesFigureName'), t('collection.codexRulesFigureDesc')],
    ];
    const body = document.createElement('div');
    body.className = 'codex-rules-body';
    body.innerHTML = `
      <p class="codex-rules-intro">${t('collection.codexRulesIntro')}</p>
      ${rows
        .map(
          ([kind, name, desc]) => `
        <div class="codex-rule-row">
          <span class="archive-badge archive-${kind} codex-rule-badge">${name}</span>
          <span class="codex-rule-desc">${desc}</span>
        </div>`
        )
        .join('')}
    `;
    openModal(t('collection.codexRulesTitle'), body);
  }

  // Yearbook archive bar: standalone-plate count + plate-only filter + filing rules.
  // Sits directly under the tabs so both Garage and Codex share the same header.
  const plateOwned = countPlateCards(state.cards, lang);
  const archiveBar = document.createElement('div');
  archiveBar.className = 'archive-bar';
  archiveBar.innerHTML = `
    <span class="archive-count">${t('collection.plateCount', {
      n: plateOwned,
      total: state.cards.length,
    })}</span>
  `;

  const plateChip = document.createElement('button');
  plateChip.type = 'button';
  plateChip.className = `filter-chip ${colFilters.onlyPlates ? 'active' : ''}`;
  plateChip.textContent = t('collection.onlyPlates');
  plateChip.addEventListener('click', () => {
    colFilters.onlyPlates = !colFilters.onlyPlates;
    renderCollectionView(container, ctx);
  });
  archiveBar.appendChild(plateChip);

  const rulesBtn = document.createElement('button');
  rulesBtn.type = 'button';
  rulesBtn.className = 'archive-rules-btn';
  rulesBtn.textContent = t('collection.codexRulesBtn');
  rulesBtn.addEventListener('click', showCodexRules);
  archiveBar.appendChild(rulesBtn);

  panel.appendChild(archiveBar);

  if (colFilters.subTab === 'codex') {
    const summary = document.createElement('div');
    summary.className = 'kicker';
    summary.textContent = t('collection.codexSummary', { found: discoveredCount, total: LEGENDS.length });
    panel.appendChild(summary);

    const grid = document.createElement('div');
    grid.className = 'binder-grid';
    const codexFrag = document.createDocumentFragment();

    const ownedById = new Map();
    for (const c of state.cards) {
      if (c.id && !ownedById.has(c.id)) ownedById.set(c.id, c);
    }
    const discoveredSet = new Set(state.discoveredLegends);
    let codexIdx = 0;
    for (const legend of LEGENDS) {
      if (discoveredSet.has(legend.id)) {
        const owned = ownedById.get(legend.id);
        const card =
          owned ||
          buildCard({
            version: 2,
            packIndex: 25,
            rarityIndex: RARITIES.indexOf(legend.rarity),
            legendIndex: legend.index,
            seed: legend.index * 7919,
          });
        if (colFilters.onlyPlates && resolveCarArt(card, lang).kind !== ARCHIVE_PLATE) continue;
        codexFrag.appendChild(renderMiniCard(card, lang, () => openCardModal(card), { eager: codexIdx < 8 }));
        codexIdx += 1;
      } else {
        if (colFilters.onlyPlates) continue;
        const locked = document.createElement('div');
        locked.className = 'codex-locked';
        locked.innerHTML = `
          <div class="codex-silhouette">
            <span>?</span>
            <span class="stamp" style="color:var(--red);font-size:9px;">${t('collection.classified')}</span>
          </div>
          <div class="mini-name" style="color:var(--muted);">${legend.year} · ${legend.origin || legend.country}</div>
          <div class="mini-foot">
            <span class="r-badge r-${legend.rarity}" style="font-size:10px;padding:1px 5px;opacity:0.5;">${legend.rarity}</span>
            <span class="mini-foot-mid">${t('collection.undiscovered')}</span>
          </div>
        `;
        codexFrag.appendChild(locked);
      }
    }
    grid.appendChild(codexFrag);
    panel.appendChild(grid);
    container.appendChild(panel);
    return;
  }

  // Garage Filters
  const favCount = state.cards.filter((c) => c.favorite).length;
  const summary = document.createElement('div');
  summary.className = 'kicker col-summary';
  summary.textContent = t('collection.summary', { total: state.cards.length, fav: favCount });
  panel.appendChild(summary);

  const filterBar = document.createElement('div');
  filterBar.className = 'filter-bar';

  const allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.className = `filter-chip ${!colFilters.favOnly ? 'active' : ''}`;
  allBtn.textContent = t('collection.all');
  allBtn.addEventListener('click', () => {
    colFilters.favOnly = false;
    renderCollectionView(container, ctx);
  });

  const favBtn = document.createElement('button');
  favBtn.type = 'button';
  favBtn.className = `filter-chip ${colFilters.favOnly ? 'active' : ''}`;
  favBtn.textContent = `★ ${t('collection.favorites')}`;
  favBtn.addEventListener('click', () => {
    colFilters.favOnly = true;
    renderCollectionView(container, ctx);
  });

  filterBar.appendChild(allBtn);
  filterBar.appendChild(favBtn);

  for (const r of RARITIES) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `filter-chip ${colFilters.rarity === r ? 'active' : ''}`;
    chip.textContent = r;
    chip.addEventListener('click', () => {
      colFilters.rarity = colFilters.rarity === r ? 'ALL' : r;
      renderCollectionView(container, ctx);
    });
    filterBar.appendChild(chip);
  }
  panel.appendChild(filterBar);

  const selectBar = document.createElement('div');
  selectBar.className = 'filter-bar';

  const eraSel = document.createElement('select');
  eraSel.className = 'filter-select';
  eraSel.innerHTML =
    `<option value="ALL">${t('collection.allEras')}</option>` +
    ERAS.map(
      (e) =>
        `<option value="${e.id}" ${colFilters.era === e.id ? 'selected' : ''}>${
          lang === 'zh' ? e.nameZh : e.nameEn
        }</option>`
    ).join('');
  eraSel.addEventListener('change', (e) => {
    colFilters.era = e.target.value;
    renderCollectionView(container, ctx);
  });

  const countrySel = document.createElement('select');
  countrySel.className = 'filter-select';
  countrySel.innerHTML =
    `<option value="ALL">${t('collection.allCountries')}</option>` +
    ORIGINS.map(
      (r) =>
        `<option value="${r.id}" ${colFilters.country === r.id ? 'selected' : ''}>${
          lang === 'zh' ? r.nameZh : r.nameEn
        }</option>`
    ).join('');
  countrySel.addEventListener('change', (e) => {
    colFilters.country = e.target.value;
    renderCollectionView(container, ctx);
  });

  const serviceSel = document.createElement('select');
  serviceSel.className = 'filter-select';
  serviceSel.innerHTML =
    `<option value="ALL">${t('collection.allServiceRegions')}</option>` +
    SERVICE_REGIONS.map(
      (r) =>
        `<option value="${r.id}" ${colFilters.serviceRegion === r.id ? 'selected' : ''}>${
          lang === 'zh' ? r.nameZh : r.nameEn
        }</option>`
    ).join('');
  serviceSel.addEventListener('change', (e) => {
    colFilters.serviceRegion = e.target.value;
    renderCollectionView(container, ctx);
  });

  const sortSel = document.createElement('select');
  sortSel.className = 'filter-select';
  const sortOpts = [
    ['newest', t('collection.sortNewest')],
    ['overall', t('collection.sortOverall')],
    ['year', t('collection.sortYear')],
    ['mileage', t('collection.sortMileage')],
    ['speed', t('stats.speed')],
    ['handling', t('stats.handling')],
    ['reliability', t('stats.reliability')],
    ['comfort', t('stats.comfort')],
    ['design', t('stats.design')],
    ['heritage', t('stats.heritage')],
  ];
  sortSel.innerHTML = sortOpts
    .map(([v, lbl]) => `<option value="${v}" ${colFilters.sort === v ? 'selected' : ''}>${lbl}</option>`)
    .join('');
  sortSel.addEventListener('change', (e) => {
    colFilters.sort = e.target.value;
    renderCollectionView(container, ctx);
  });

  selectBar.appendChild(eraSel);
  selectBar.appendChild(countrySel);
  selectBar.appendChild(serviceSel);
  selectBar.appendChild(sortSel);
  panel.appendChild(selectBar);

  let list = state.cards.filter((c) => {
    if (colFilters.favOnly && !c.favorite) return false;
    if (colFilters.onlyPlates && resolveCarArt(c, lang).kind !== ARCHIVE_PLATE) return false;
    if (colFilters.rarity !== 'ALL' && c.rarity !== colFilters.rarity) return false;
    if (colFilters.era !== 'ALL' && c.eraId !== colFilters.era) return false;
    if (colFilters.country !== 'ALL' && normalizeOriginCode(c.origin || c.country) !== colFilters.country) {
      return false;
    }
    if (colFilters.serviceRegion && colFilters.serviceRegion !== 'ALL' && c.serviceRegion !== colFilters.serviceRegion) {
      return false;
    }
    return true;
  });

  list = [...list].sort((a, b) => {
    switch (colFilters.sort) {
      case 'overall':
        return b.overallScore - a.overallScore;
      case 'year':
        return a.year - b.year;
      case 'mileage':
        return b.totalKm - a.totalKm;
      case 'speed':
      case 'handling':
      case 'reliability':
      case 'comfort':
      case 'design':
      case 'heritage':
        return b.stats[colFilters.sort] - a.stats[colFilters.sort];
      case 'newest':
      default:
        return (b.obtainedAt || 0) - (a.obtainedAt || 0);
    }
  });

  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = t('collection.empty');
    panel.appendChild(empty);
  } else {
    const grid = document.createElement('div');
    grid.className = 'binder-grid';
    const CHUNK_SIZE = 16;
    const firstEnd = Math.min(CHUNK_SIZE, list.length);
    const firstFrag = document.createDocumentFragment();
    for (let i = 0; i < firstEnd; i++) {
      const card = list[i];
      firstFrag.appendChild(renderMiniCard(card, lang, () => openCardModal(card), { eager: i < 8 }));
    }
    grid.appendChild(firstFrag);
    panel.appendChild(grid);

    if (firstEnd < list.length) {
      let idx = firstEnd;
      const appendChunk = () => {
        if (currentRenderToken !== garageRenderToken || !grid.isConnected) {
          garageRenderRaf = 0;
          return;
        }
        const end = Math.min(idx + CHUNK_SIZE, list.length);
        const frag = document.createDocumentFragment();
        for (; idx < end; idx++) {
          const card = list[idx];
          frag.appendChild(renderMiniCard(card, lang, () => openCardModal(card)));
        }
        grid.appendChild(frag);
        if (idx < list.length) {
          garageRenderTimer = setTimeout(() => {
            garageRenderTimer = 0;
            if (currentRenderToken === garageRenderToken && grid.isConnected) {
              garageRenderRaf = requestAnimationFrame(appendChunk);
            }
          }, 32);
        } else {
          garageRenderRaf = 0;
        }
      };
      garageRenderTimer = setTimeout(() => {
        garageRenderTimer = 0;
        if (currentRenderToken === garageRenderToken && grid.isConnected) {
          garageRenderRaf = requestAnimationFrame(appendChunk);
        }
      }, 32);
    }
  }

  container.appendChild(panel);
}
