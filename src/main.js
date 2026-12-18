/**
 * Main Application Entry: Async Model Loader Bootstrap, State Orchestration,
 * Dual-Geo Progression, R+ Deluxe Grades, and Extended Self-Test Suite.
 */

import { createTranslator } from './i18n/index.js?v=0.3.2';
import {
  addExpAndCheckLevelUp,
  createInitialState,
  dehydrateState,
  hasLocalSave,
  hydrateStateCards,
  loadStateShell,
  migrateState,
  saveState,
} from './engine/storage.js?v=0.3.2';
import {
  STARTER_TIER_RECIPES,
  buildCard,
  createStarterCardsForFirstVisit,
  deriveVehicleProfile,
  isTraitEligibleForProfile,
  openPackCards,
  rollCardRecipe,
} from './engine/generator.js?v=0.3.2';
import { FIXED_TIER_DROP_RATES, RARITIES, RARITY_EXP, expForLevel, getDropRates } from './engine/rankMath.js?v=0.3.2';
import { decodeShareCode, encodeShareCode } from './engine/shareCode.js?v=0.3.2';
import { createRng, randomSeed } from './engine/prng.js?v=0.3.2';
import {
  PACKS,
  PACK_BY_ID,
  getUnlockedShelfPackIds,
  makePackStackKey,
  parsePackStackKey,
} from './data/packs.js?v=0.3.2';
import { MODELS, MODELS_BY_ORIGIN, loadModels } from './data/models.js?v=0.3.2';
import {
  BG_SET,
  CAR_SET,
  PACK_SET,
  SIL_SET,
  isArtworkEnabled,
  isAssetManifestLoaded,
  loadAssetManifest,
  resolveCarAsset,
  resolveEraBackground,
  resolvePackAsset,
} from './data/assets.js?v=0.3.2';
import { LEGENDS } from './data/legends.js?v=0.3.2';
import { ORIGINS, SERVICE_REGIONS } from './data/regions.js?v=0.3.2';
import { TRAIT_MAP } from './data/traits.js?v=0.3.2';
import { evaluateTrophies } from './data/trophies.js?v=0.3.2';
import { fxEngine } from './render/fxCanvas.js?v=0.3.2';
import { sfx } from './audio/sfx.js?v=0.3.2';
import { getPackDisplayName, renderStageView, unlockStagePackReady } from './ui/stageView.js?v=0.3.2';
import {
  clearRarityShowcase,
  flyPacksToDock,
  pulseHudElement,
  showCritBanner,
  triggerRarityFlash,
  triggerRarityShowcase,
  triggerStageShake,
} from './ui/motionFx.js?v=0.3.2';
import { renderCollectionView } from './ui/collectionView.js?v=0.3.2';
import { renderTrophiesView } from './ui/trophiesView.js?v=0.3.2';
import { countAvailableMarketClaims, renderMarketView, stopMarketTicker } from './ui/marketView.js?v=0.3.2';
import { initDrawer, openDrawer, refreshDrawer } from './ui/drawer.js?v=0.3.2';
import {
  copySaveText,
  exportSaveFile,
  importSaveFile,
  showPasteImportModal,
  initModals,
  resetSaveWithConfirm,
  showAboutModal,
  showChestRewardModal,
  showDropRatesModal,
  showGiftsModal,
  showLevelUpModal,
  showShareModal,
} from './ui/modals.js?v=0.3.2';
import { applyToySafeArea, captureToySafeArea, initToySafeArea, restoreToySafeArea } from './platform/toySafeArea.js?v=0.3.2';
import { getPwaStatus, initPwa, promptInstall } from './engine/pwa.js?v=0.3.2';

// Bilibili Toy platform adapter (safe area). No-op off the Toy host.
initToySafeArea();

// Save protection + PWA (persistent storage, service worker, install
// prompt capture). Silent no-op in embedded/unsupported environments.
initPwa();

let state = null;
const t = createTranslator(() => (state ? state.lang : 'zh'));

// Legend discovery is keyed by EXACT identity.
// Every card carries `legendId` when it is a curated legend card, or when it is the
// exact model counterpart of one (`legend.modelId` in data/legends.js).
// Sprite ids are deliberately NOT used as a fallback: many legendary cars share a
// generic silhouette template (tpl_vintage_1930s40s, tpl_supercar_modern, ...) with
// unrelated models, which used to light up the codex by accident and left
// mazda_787b_1991 permanently unreachable.

const preloadedPromises = new Map();
const inflightPreloads = new Set();

function preloadImageUrl(url) {
  if (!isArtworkEnabled() || !url || typeof Image === 'undefined') {
    return Promise.resolve(false);
  }
  if (preloadedPromises.has(url)) {
    return preloadedPromises.get(url);
  }
  if (preloadedPromises.size >= 250) {
    const first = preloadedPromises.keys().next().value;
    if (first !== undefined) preloadedPromises.delete(first);
  }
  const promise = new Promise((resolve) => {
    const img = new Image();
    inflightPreloads.add(img);
    img.decoding = 'async';
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      inflightPreloads.delete(img);
      if (!ok) {
        preloadedPromises.delete(url);
      }
      resolve(ok);
    };
    img.addEventListener('load', () => {
      if (typeof img.decode === 'function') {
        img.decode().then(() => finish(true), () => finish(true));
      } else {
        finish(true);
      }
    });
    img.addEventListener('error', () => finish(false));
    img.src = url;
    if (img.complete && img.naturalWidth > 0) {
      finish(true);
    }
  });
  preloadedPromises.set(url, promise);
  return promise;
}

function preloadCardImages(cards) {
  if (!isArtworkEnabled()) return Promise.resolve([]);
  if (!Array.isArray(cards) || cards.length === 0) return Promise.resolve([]);
  const promises = [];
  const limit = Math.min(cards.length, 12);
  for (let i = 0; i < limit; i++) {
    const card = cards[i];
    const bg = resolveEraBackground(card);
    if (bg && bg.url) promises.push(preloadImageUrl(bg.url));
    const car = resolveCarAsset(card);
    if (car && car.url) promises.push(preloadImageUrl(car.url));
  }
  return Promise.all(promises);
}

let isStarterSession = false;
let starterCards = [];
const prerollCache = new Map();

/**
 * The magazine cover / pack tray render from localStorage + pack metadata alone, so the
 * first paint never has to wait for the 10 vehicle shards (~2 MB raw). Until they land,
 * `modelsReady` stays false and every draw path refuses to roll (the open button is
 * disabled with a "loading data" label instead of silently producing empty cards).
 */
let modelsReady = false;
let modelsLoadFailed = false;
let pendingAutoOpenCount = 0;

function initStarterSession(hadSave) {
  prerollCache.clear();
  // Curated starter cards need the vehicle database; if a save is imported/reset while
  // the shards are still streaming in, stay out of the way — bootstrap re-runs this
  // once the models are ready.
  if (!modelsReady) {
    isStarterSession = false;
    starterCards = [];
    return;
  }
  isStarterSession = !hadSave && state.openedPacks === 0 && state.cards.length === 0;
  if (isStarterSession) {
    starterCards = createStarterCardsForFirstVisit();
    preloadCardImages(starterCards);
  } else {
    starterCards = [];
  }
}

function getBestRarityForCards(cards) {
  let bestRarityIdx = 0;
  for (const c of cards) {
    if (c && c.rarityIndex > bestRarityIdx) bestRarityIdx = c.rarityIndex;
  }
  return RARITIES[bestRarityIdx] || 'N';
}

function ensurePreroll(stackKey, count = 1) {
  if (!modelsReady) return null;
  if (!state || !stackKey || count <= 0) return null;
  const qty = state.packInventory[stackKey] || 0;
  if (qty < count) return null;

  const cacheKey = `${stackKey}::${count}`;
  const starterIdx = state.openedPacks;
  const existing = prerollCache.get(cacheKey);
  if (existing && existing.level === state.level && existing.starterIdx === starterIdx) {
    return existing;
  }

  let cards;
  if (isStarterSession && stackKey === 'basic' && count === 1 && starterIdx < starterCards.length) {
    const templateCard = starterCards[starterIdx];
    cards = [templateCard ? { ...templateCard } : createStarterCardsForFirstVisit()[0]];
  } else {
    const parsed = parsePackStackKey(stackKey);
    const excludeIds = new Set();
    cards = [];
    for (let k = 0; k < count; k++) {
      cards.push(...openPackCards(parsed.packId, state.level, { grade: parsed.grade, excludeIds }));
    }
  }

  const bestRarity = getBestRarityForCards(cards);
  const readyPromise = preloadCardImages(cards);
  const entry = {
    stackKey,
    count,
    level: state.level,
    starterIdx,
    cards,
    bestRarity,
    readyPromise,
  };
  prerollCache.set(cacheKey, entry);
  return entry;
}

function invalidatePrerollForPack(stackKey) {
  for (const k of [...prerollCache.keys()]) {
    if (k.startsWith(`${stackKey}::`)) {
      prerollCache.delete(k);
    }
  }
}

function schedulePrerollForActivePack() {
  if (!state) return;
  let activeKey = state.activePackId;
  if (!activeKey || !state.packInventory[activeKey] || state.packInventory[activeKey] <= 0) {
    const first = Object.entries(state.packInventory).find(([, q]) => q > 0);
    activeKey = first ? first[0] : null;
  }
  if (!activeKey) return;

  ensurePreroll(activeKey, 1);
  if (activeKey === 'basic' && (state.level || 1) >= 2 && (state.packInventory.basic || 0) >= 10) {
    ensurePreroll('basic', 10);
  }
}

let activeTab = 'home';
const tabScrollTop = { home: 0, collection: 0, trophies: 0, market: 0 };
let revealQueue = [];
let revealIndex = 0;
let revealMode = 'single';
let batchPackKey = 'basic';
let revealAnim = null;
let batchAnimate = false;
let stagePackAnim = null;
let highlightPackKey = null;
let pendingOpen = null;

const colFilters = {
  subTab: 'garage',
  favOnly: false,
  onlyPlates: false,
  rarity: 'ALL',
  era: 'ALL',
  country: 'ALL',
  serviceRegion: 'ALL',
  sort: 'newest',
};

const els = {
  mastheadTitle: document.getElementById('mastheadTitle'),
  themeBtn: document.getElementById('themeBtn'),
  menuBtn: document.getElementById('menuBtn'),
  hudRow: document.getElementById('hudRow'),
  lvPill: document.getElementById('lvPill'),
  expSegments: document.getElementById('expSegments'),
  expNum: document.getElementById('expNum'),
  chestBtn: document.getElementById('chestBtn'),
  chestBadge: document.getElementById('chestBadge'),
  appMain: document.getElementById('appMain'),
  bottomDock: document.getElementById('bottomDock'),
  marketTabBtn: document.getElementById('marketTabBtn'),
  marketBadge: document.getElementById('marketBadge'),
  dropRatesBtn: document.getElementById('dropRatesBtn'),
  flashOverlay: document.getElementById('flashOverlay'),
  toastStack: document.getElementById('toastStack'),
};

function showToast(msg, isCrit = false) {
  const stack = els.toastStack;
  if (!stack) return;
  while (stack.children.length >= 3) {
    if (stack.firstElementChild) stack.firstElementChild.remove();
    else break;
  }
  const item = document.createElement('div');
  item.className = `toast-item ${isCrit ? 'crit-toast' : ''}`;
  item.textContent = msg;
  stack.appendChild(item);
  setTimeout(() => {
    item.classList.add('is-leaving');
    setTimeout(() => item.remove(), 200);
  }, isCrit ? 4400 : 3200);
}

function applyTheme(theme) {
  const resolved = theme === 'newsprint' ? 'newsprint' : 'atelier';
  document.documentElement.dataset.theme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', resolved === 'newsprint' ? '#F3EFE6' : '#F3F5F8');
  }
}

function flushPendingOpen(shouldRender = false) {
  clearRarityShowcase();
  if (!pendingOpen) return;
  const active = pendingOpen;
  pendingOpen = null;
  for (const tid of active.timers) {
    clearTimeout(tid);
  }
  active.commit(shouldRender);
}

function renderChrome() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  document.title = t('app.title');
  applyTheme(state.theme);
  els.mastheadTitle.innerHTML = `<span class="mh-brand-full">${t('masthead.brand')} </span><em>// 3B</em>`;
  if (els.themeBtn) {
    const isNewsprint = state.theme === 'newsprint';
    els.themeBtn.textContent = isNewsprint ? '◧' : '◐';
    els.themeBtn.title = t('masthead.themeToggle');
    els.themeBtn.setAttribute('aria-label', t('masthead.themeToggle'));
  }

  const appShell = document.querySelector('.app-shell');
  if (appShell) appShell.classList.toggle('has-dock', Boolean(state.unlockedFlags.nav));
  els.hudRow.classList.toggle('visible', Boolean(state.unlockedFlags.nav));
  els.bottomDock.classList.toggle('visible', Boolean(state.unlockedFlags.nav));
  els.marketTabBtn.classList.toggle('hidden', !state.unlockedFlags.market);

  els.lvPill.textContent = `LV.${String(state.level).padStart(2, '0')}`;
  const req = expForLevel(state.level);
  const pct = Math.min(100, Math.max(0, Math.round((state.exp / Math.max(1, req)) * 100)));
  els.expSegments.innerHTML = `<div class="exp-fill" style="width:${pct}%"></div>`;
  els.expNum.textContent = `${state.exp}/${req}`;

  els.chestBtn.classList.toggle('has-chest', state.chests > 0);
  if (state.chests > 0) {
    els.chestBadge.style.display = 'flex';
    els.chestBadge.textContent = String(state.chests);
  } else {
    els.chestBadge.style.display = 'none';
  }

  const marketAvail = countAvailableMarketClaims(state);
  if (marketAvail > 0 && state.unlockedFlags.market) {
    els.marketBadge.style.display = 'flex';
    els.marketBadge.textContent = String(marketAvail);
  } else {
    els.marketBadge.style.display = 'none';
  }

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    node.textContent = t(node.getAttribute('data-i18n'));
  });

  document.querySelectorAll('.dock-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
  });

  refreshDrawer(state, t);
}

function processProgression(expGain) {
  const newTrophies = evaluateTrophies(state);
  let totalExp = expGain;
  if (newTrophies.length > 0) {
    sfx.playTrophyUnlock();
  }
  for (const tr of newTrophies) {
    totalExp += tr.expReward;
    const tName = state.lang === 'zh' ? tr.nameZh : tr.nameEn;
    showToast(`🏆 ${tName} (+${tr.expReward} EXP)`);
    if (tr.packReward && PACK_BY_ID[tr.packReward]) {
      const rp = PACK_BY_ID[tr.packReward];
      state.packInventory[tr.packReward] = (state.packInventory[tr.packReward] || 0) + 1;
      highlightPackKey = tr.packReward;
      stagePackAnim = 'arrival';
      const pName = state.lang === 'zh' ? rp.nameZh : rp.nameEn;
      showToast(t('trophies.packRewardToast', { name: pName }), true);
      fxEngine.burst('SSR');
      flyPacksToDock({
        pack: rp,
        grade: 'standard',
        count: 1,
        fromRect: {
          left: window.innerWidth / 2 - 20,
          top: 64,
          width: 40,
          height: 40,
        },
        badgeText: '+1 LTD',
      });
    }
  }

  const levelUps = addExpAndCheckLevelUp(state, totalExp);
  saveState(state);
  renderChrome();

  if (levelUps.length > 0) {
    const firstOld = levelUps[0].oldLevel;
    const finalNew = levelUps[levelUps.length - 1].newLevel;
    const allMilestones = levelUps.reduce((acc, lu) => acc.concat(lu.milestonePacks || []), []);
    const topMilestone =
      allMilestones.find((m) => m.packId === 'tier_ur') || allMilestones[allMilestones.length - 1] || null;
    pulseHudElement(els.lvPill);
    pulseHudElement(els.chestBtn);
    if (topMilestone) {
      highlightPackKey = topMilestone.stackKey;
      stagePackAnim = 'arrival';
    }

    const crossedFiveMilestone = Math.floor((finalNew - 1) / 5) > Math.floor((firstOld - 1) / 5);
    if (crossedFiveMilestone || allMilestones.length > 0) {
      fxEngine.burst(allMilestones.length > 0 ? 'UR' : 'SSR');
      sfx.playRaritySting(allMilestones.length > 0 ? 'UR' : 'SSR');
      showLevelUpModal(
        firstOld,
        finalNew,
        t,
        { milestonePacks: allMilestones },
        state.lang,
        {
          onClose: (packRect) => {
            for (const mp of allMilestones) {
              const mObj = PACK_BY_ID[mp.packId];
              if (mObj) {
                flyPacksToDock({
                  pack: mObj,
                  grade: mp.grade || 'standard',
                  count: 1,
                  fromRect: packRect,
                  badgeText: mObj.filter && mObj.filter.minRarity === 'UR' ? '+1 UR' : '+1 SSR+',
                });
              }
            }
          },
        }
      );
    }
  }
}

function handleToggleFavorite(card, favBtn) {
  card.favorite = !card.favorite;
  sfx.playFavToggle(card.favorite);
  if (favBtn) {
    favBtn.classList.toggle('active', card.favorite);
    favBtn.textContent = card.favorite ? '★' : '☆';
  }
  processProgression(0);
}

function handleShare(card) {
  showShareModal(card, state, t, () => {
    state.unlockedFlags.gifts = true;
    state.shareCount = (state.shareCount || 0) + 1;
    processProgression(0);
  });
}

function handleOpenPack(stackKey, ox, oy, count = 1) {
  if (!modelsReady) return null;
  const qty = state.packInventory[stackKey] || 0;
  if (qty < count || count <= 0) return null;
  flushPendingOpen(false);

  const prerolled = ensurePreroll(stackKey, count);
  const cards = prerolled ? prerolled.cards : [];
  const readyPromise = prerolled ? prerolled.readyPromise : preloadCardImages(cards);
  invalidatePrerollForPack(stackKey);

  state.packInventory[stackKey] -= count;
  if (state.packInventory[stackKey] <= 0) {
    delete state.packInventory[stackKey];
  }
  state.openedPacks += count;
  state.unlockedFlags.nav = true;

  const now = Date.now();
  let expGain = 0;
  let bestRarityIdx = 0;

  for (let i = 0; i < cards.length; i++) {
    const c = cards[i];
    c.uid = `${c.shareCode}_${now}_${i}`;
    c.obtainedAt = now + i;
    c.favorite = false;
    c.isGift = false;
    state.cards.push(c);

    if (c.legendId && !state.discoveredLegends.includes(c.legendId)) {
      state.discoveredLegends.push(c.legendId);
    }

    expGain += RARITY_EXP[c.rarity] || 1;
    if (c.rarityIndex > bestRarityIdx) bestRarityIdx = c.rarityIndex;
  }

  const bestRarity = RARITIES[bestRarityIdx] || 'N';
  saveState(state);

  let committed = false;
  const timers = [];
  const commit = (shouldRender = true) => {
    if (committed) return;
    committed = true;
    if (pendingOpen && pendingOpen.commit === commit) {
      pendingOpen = null;
    }
    revealQueue = cards;
    revealIndex = 0;
    revealMode = count > 1 ? 'batch' : 'single';
    batchPackKey = stackKey;
    revealAnim = 'open';
    batchAnimate = count > 1;
    highlightPackKey = null;
    processProgression(expGain);
    schedulePrerollForActivePack();
    if (count > 1) {
      sfx.playBatchDeal(cards.length, bestRarity);
    } else if (cards[0]) {
      sfx.playCardFlip();
      sfx.playRaritySting(cards[0].rarity);
    }
    if (shouldRender) {
      renderActiveView();
      if (count > 1 && (bestRarity === 'SSR' || bestRarity === 'UR')) {
        const featured = [...cards].sort(
          (a, b) =>
            (b.rarityIndex || 0) - (a.rarityIndex || 0) ||
            (b.isLegend ? 1 : 0) - (a.isLegend ? 1 : 0) ||
            (b.overallScore || 0) - (a.overallScore || 0)
        )[0];
        if (featured) {
          triggerRarityShowcase(featured, { state, t, isBatch: true });
        }
      } else if (count === 1 && cards[0] && (cards[0].rarity === 'SSR' || cards[0].rarity === 'UR')) {
        triggerRarityShowcase(cards[0], { state, t, isBatch: false });
      }
    }
  };

  pendingOpen = { commit, timers };
  return {
    bestRarity,
    cards,
    readyPromise,
    commit,
    registerTimer: (tid) => timers.push(tid),
  };
}

function renderActiveView(options = {}) {
  const { preserveScroll = false, animateEnter = false } = options;
  if (activeTab !== 'market') {
    stopMarketTicker();
  }
  const prevScroll = preserveScroll ? els.appMain.scrollTop : tabScrollTop[activeTab] || 0;
  els.appMain.scrollTop = 0;

  if (activeTab === 'home') {
    const hadHighlight = Boolean(highlightPackKey);
    renderStageView(els.appMain, {
      state,
      t,
      packReady: modelsReady,
      revealQueue,
      revealIndex,
      revealMode,
      batchPackKey,
      revealAnim,
      batchAnimate,
      stagePackAnim,
      highlightPackKey,
      onOpenPack: handleOpenPack,
      onNextReveal: () => {
        if (revealMode === 'batch') {
          revealQueue = [];
          revealIndex = 0;
          revealMode = 'single';
          stagePackAnim = 'swap';
        } else if (revealIndex < revealQueue.length - 1) {
          revealIndex += 1;
          revealAnim = 'next';
        } else {
          revealQueue = [];
          revealIndex = 0;
          revealMode = 'single';
          stagePackAnim = 'swap';
        }
        const justSteppedNext = revealAnim === 'next';
        renderActiveView();

        if (justSteppedNext && revealQueue[revealIndex]) {
          const nextCard = revealQueue[revealIndex];
          sfx.playCardFlip({ pitchOffset: revealIndex * 0.03 });
          sfx.playRaritySting(nextCard.rarity);
          if (nextCard.rarityIndex >= 1) {
            fxEngine.burst(
              nextCard.rarity,
              window.innerWidth / 2,
              window.innerHeight * 0.34,
              { countScale: nextCard.rarityIndex >= 3 ? 0.95 : 0.6 }
            );
          }
          if (nextCard.rarityIndex >= 2) {
            triggerRarityFlash(nextCard.rarity);
          }
          if (nextCard.rarityIndex >= 3) {
            triggerStageShake(nextCard.rarity === 'UR' ? 'md' : 'sm');
            triggerRarityShowcase(nextCard, { state, t, isBatch: false });
          }
        } else if (!justSteppedNext) {
          sfx.playPackSwap();
          schedulePrerollForActivePack();
        }
      },
      onSelectPack: (pid) => {
        sfx.playPackSwap();
        state.activePackId = pid;
        stagePackAnim = 'swap';
        highlightPackKey = null;
        saveState(state);
        schedulePrerollForActivePack();
        renderActiveView();
      },
      onNavigateMarket: () => {
        flushPendingOpen(false);
        tabScrollTop[activeTab] = els.appMain.scrollTop;
        activeTab = 'market';
        renderChrome();
        renderActiveView({ animateEnter: true });
      },
      onToggleFavorite: handleToggleFavorite,
      onShare: handleShare,
      modelsLoadFailed,
      onPackPendingClick: (count, openBtnEl) => {
        if (modelsLoadFailed) {
          retryLoadModels();
          return;
        }
        pendingAutoOpenCount = count || 1;
        if (openBtnEl) {
          openBtnEl.textContent = `⏳ ${t('stage.loadingModels')}`;
          pulseHudElement(openBtnEl);
        }
      },
    });
    revealAnim = null;
    batchAnimate = false;
    stagePackAnim = null;
    if (hadHighlight && revealQueue.length === 0) {
      highlightPackKey = null;
    }
  } else if (activeTab === 'collection') {
    renderCollectionView(els.appMain, {
      state,
      t,
      colFilters,
      onToggleFavorite: handleToggleFavorite,
      onShare: handleShare,
      modelsLoadFailed,
      onPackPendingClick: (count, openBtnEl) => {
        if (modelsLoadFailed) {
          retryLoadModels();
          return;
        }
        pendingAutoOpenCount = count || 1;
        if (openBtnEl) {
          openBtnEl.textContent = `⏳ ${t('stage.loadingModels')}`;
          pulseHudElement(openBtnEl);
        }
      },
    });
  } else if (activeTab === 'trophies') {
    renderTrophiesView(els.appMain, { state, t });
  } else if (activeTab === 'market') {
    renderMarketView(els.appMain, {
      state,
      t,
      onClaimBasic: (nextAt, sourceRect) => {
        state.marketState.basicNextAt = nextAt;
        // No R+ crit on the free refill: the global pack is standard-only,
        // so a crit roll here would show an R+ banner while granting standard packs.
        const isCrit = false;
        const key = makePackStackKey('basic', 'standard');
        state.packInventory[key] = (state.packInventory[key] || 0) + 5;
        state.activePackId = key;
        state.marketClaims = (state.marketClaims || 0) + 1;
        highlightPackKey = key;
        stagePackAnim = 'arrival';

        const cx = sourceRect ? sourceRect.left + sourceRect.width / 2 : window.innerWidth / 2;
        const cy = sourceRect ? sourceRect.top + sourceRect.height / 2 : window.innerHeight * 0.35;
        const basicPack = PACK_BY_ID.basic;

        if (isCrit) {
          triggerRarityFlash('SSR');
          triggerStageShake('md');
          fxEngine.burst('SSR', cx, cy, { accentColor: basicPack.accentColor });
          sfx.playChestClaim({ isCrit: true });
          showCritBanner(t('market.critBannerTitle'), t('market.critBannerSub'));
          showToast(t('market.basicCritToast'), true);
        } else {
          fxEngine.claimBurst(cx, cy, { accentColor: basicPack.accentColor });
          sfx.playChestClaim({ isCrit: false });
          showToast(t('market.addedToast', { name: t('market.basicRefill') }));
        }

        flyPacksToDock({
          pack: basicPack,
          grade: isCrit ? 'rare' : 'standard',
          count: 5,
          fromRect: sourceRect,
          badgeText: isCrit ? '+5 R+!' : '+5',
        });

        processProgression(0);
        schedulePrerollForActivePack();
        pulseHudElement(els.marketBadge);
        return { claimed: true, isCrit };
      },
      onClaimShelf: (stackKey, slotKey, sourceRect, qty = 1) => {
        if (!state.marketState.claimedSlotKeys) state.marketState.claimedSlotKeys = {};
        state.marketState.claimedSlotKeys[slotKey] = true;
        const claimQty = Math.max(1, qty | 0);
        state.packInventory[stackKey] = (state.packInventory[stackKey] || 0) + claimQty;
        state.activePackId = stackKey;
        state.marketClaims = (state.marketClaims || 0) + 1;
        highlightPackKey = stackKey;
        stagePackAnim = 'arrival';

        const parsed = parsePackStackKey(stackKey);
        const p = PACK_BY_ID[parsed.packId] || PACK_BY_ID.basic;
        const isRare = parsed.grade === 'rare';
        const isSpec = p.category === 'specialty';
        const isRareSsr = isRare && isSpec;
        const pName = getPackDisplayName(p, parsed.grade, state.lang, t);

        const cx = sourceRect ? sourceRect.left + sourceRect.width / 2 : window.innerWidth / 2;
        const cy = sourceRect ? sourceRect.top + sourceRect.height / 2 : window.innerHeight * 0.5;
        fxEngine.claimBurst(cx, cy, {
          isRare,
          isSpecialty: isSpec,
          accentColor: p.accentColor,
        });
        sfx.playChestClaim({ isCrit: isRare });
        if (isRareSsr) triggerRarityFlash('UR');
        else if (isRare) triggerRarityFlash('SSR');
        else if (isSpec) triggerRarityFlash('SR');

        flyPacksToDock({
          pack: p,
          grade: parsed.grade,
          count: claimQty,
          fromRect: sourceRect,
          badgeText: isRareSsr ? `+${claimQty} SSR+` : isRare ? `+${claimQty} R+` : isSpec ? `+${claimQty} LTD` : `+${claimQty}`,
        });

        showToast(t('market.addedToast', { name: claimQty > 1 ? `${pName} ×${claimQty}` : pName }), isRare || isSpec);
        processProgression(0);
        schedulePrerollForActivePack();
        pulseHudElement(els.marketBadge);
        return { claimed: true };
      },
    });
  }
  if (els.appMain) {
    els.appMain.classList.toggle('has-stage-action', Boolean(els.appMain.querySelector('.stage-action-row')));
  }
  if (animateEnter && els.appMain.firstElementChild) {
    const enterEl = els.appMain.firstElementChild;
    enterEl.classList.add('view-enter');
    enterEl.addEventListener('animationend', () => enterEl.classList.remove('view-enter'), { once: true });
  }
  if (preserveScroll || prevScroll > 0) {
    requestAnimationFrame(() => {
      els.appMain.scrollTop = prevScroll;
    });
  }
}

function handleSetTheme(theme) {
  state.theme = theme === 'newsprint' ? 'newsprint' : 'atelier';
  applyTheme(state.theme);
  saveState(state);
  renderChrome();
}

function handleSetLang(lang) {
  state.lang = lang === 'en' ? 'en' : 'zh';
  saveState(state);
  renderChrome();
  renderActiveView();
  refreshDrawer(state, t);
}

function handleSetSound(enabled) {
  state.soundEnabled = Boolean(enabled);
  sfx.setEnabled(state.soundEnabled);
  saveState(state);
  renderChrome();
  if (state.soundEnabled) {
    sfx.unlock();
    sfx.playCardFlip({ gain: 0.45 });
  }
}

function handleOpenGifts() {
  showGiftsModal(state, t, (card) => {
    card.uid = `${card.shareCode}_${Date.now()}_gift`;
    card.obtainedAt = Date.now();
    card.favorite = false;
    card.isGift = true;
    state.cards.push(card);
    if (card.legendId && !state.discoveredLegends.includes(card.legendId)) {
      state.discoveredLegends.push(card.legendId);
    }
    state.giftState.countToday += 1;
    state.giftsClaimedTotal = (state.giftsClaimedTotal || 0) + 1;
    const cName = state.lang === 'zh' ? card.nameZh : card.nameEn;
    showToast(t('modals.giftSuccess', { name: cName }));
    processProgression(0);
    renderActiveView();
  });
}

function handleStateReplaced(newState, toastMsg) {
  clearRarityShowcase();
  flushPendingOpen(false);
  const hadSaveAfterReplace = hasLocalSave();
  state = newState;
  applyTheme(state.theme);
  sfx.setEnabled(state.soundEnabled !== false);
  initStarterSession(hadSaveAfterReplace);
  saveState(state);
  revealQueue = [];
  revealIndex = 0;
  revealMode = 'single';
  revealAnim = null;
  batchAnimate = false;
  stagePackAnim = null;
  highlightPackKey = null;
  activeTab = 'home';
  schedulePrerollForActivePack();
  renderChrome();
  renderActiveView();
  if (toastMsg) showToast(toastMsg);
}

function bindEvents() {
  fxEngine.attach(document.getElementById('fxCanvas'));
  window.addEventListener('pointerdown', () => sfx.unlock(), { once: true, passive: true });
  window.addEventListener('keydown', () => sfx.unlock(), { once: true, passive: true });
  initModals({ onOpen: clearRarityShowcase });
  initDrawer({
    onSetLang: handleSetLang,
    onSetTheme: handleSetTheme,
    onSetSound: handleSetSound,
    onOpenGifts: handleOpenGifts,
    onOpenDropRates: () => showDropRatesModal(state.level, t),
    onOpenAbout: () => showAboutModal(t),
    onExport: () => exportSaveFile(state),
    onCopySave: async (btn) => {
      const ok = await copySaveText(state, t);
      if (ok && btn) {
        const original = btn.textContent;
        btn.textContent = `✓ ${t('modals.copied')}`;
        setTimeout(() => { btn.textContent = original; }, 2000);
      }
    },
    onImportFile: (file) => importSaveFile(file, t, handleStateReplaced),
    onPasteImport: () => showPasteImportModal(t, handleStateReplaced),
    onReset: () => resetSaveWithConfirm(t, handleStateReplaced),
    getPwaStatus,
    onInstallApp: () => { promptInstall(); },
  });

  if (els.themeBtn) {
    els.themeBtn.addEventListener('click', () => {
      handleSetTheme(state.theme === 'newsprint' ? 'atelier' : 'newsprint');
    });
  }

  document.querySelectorAll('.dock-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      if (!target) return;
      flushPendingOpen(false);
      tabScrollTop[activeTab] = els.appMain.scrollTop;
      const changed = target !== activeTab;
      activeTab = target;
      if (target === 'home') schedulePrerollForActivePack();
      renderChrome();
      renderActiveView({ animateEnter: changed });
    });
  });

  els.menuBtn.addEventListener('click', () => {
    clearRarityShowcase();
    openDrawer(state, t);
  });

  els.dropRatesBtn.addEventListener('click', () => {
    showDropRatesModal(state.level, t);
  });

  els.chestBtn.addEventListener('click', () => {
    const totalChests = state.chests;
    if (totalChests <= 0) {
      showChestRewardModal([], state.lang, t, { level: state.level });
      return;
    }
    state.chests = 0;

    const rng = createRng((Date.now() ^ ((state.openedPacks + 1) * 2654435761)) >>> 0);
    const pool = getUnlockedShelfPackIds(state.level);
    // Rare-capable shelf packs only (origin + era): the global pack and all
    // street packs are standard-only, so a rare roll must never land on them.
    const rarePool = pool.filter((pid) => {
      const p = PACK_BY_ID[pid];
      return p && p.supportsRareGrade;
    });
    const countsByStackKey = {};
    for (let i = 0; i < totalChests; i++) {
      // Chest drop table: 80% basic, 12% unlocked shelf standard (even),
      // 8% unlocked origin/era R+ (even). Rare total is 8% (was 23%).
      const roll = rng.next();
      let pid;
      let grade;
      if (roll < 0.8) {
        pid = 'basic';
        grade = 'standard';
      } else if (roll < 0.92) {
        pid = rng.pick(pool) || 'mfg_cn';
        grade = 'standard';
      } else {
        pid = rng.pick(rarePool) || 'mfg_cn';
        grade = 'rare';
      }
      const stackKey = makePackStackKey(pid, grade);
      state.packInventory[stackKey] = (state.packInventory[stackKey] || 0) + 1;
      countsByStackKey[stackKey] = (countsByStackKey[stackKey] || 0) + 1;
    }

    const rewards = Object.entries(countsByStackKey)
      .map(([stackKey, count]) => {
        const parsed = parsePackStackKey(stackKey);
        return {
          pack: PACK_BY_ID[parsed.packId],
          grade: parsed.grade,
          stackKey,
          count,
        };
      })
      .filter((r) => r.pack)
      .sort((a, b) => (b.grade === 'rare' ? 1 : 0) - (a.grade === 'rare' ? 1 : 0) || b.count - a.count);

    const leadReward = rewards[0] || {
      pack: PACK_BY_ID.basic,
      grade: 'standard',
      stackKey: 'basic',
      count: 1,
    };
    const leadPack = leadReward.pack;
    const hasRare = rewards.some((r) => r.grade === 'rare');
    state.activePackId = leadReward.stackKey;
    highlightPackKey = leadReward.stackKey;
    stagePackAnim = 'arrival';
    saveState(state);
    schedulePrerollForActivePack();
    renderChrome();

    const chestRect = els.chestBtn.getBoundingClientRect();
    const cx = chestRect.left + chestRect.width / 2;
    const cy = chestRect.top + chestRect.height / 2;
    triggerRarityFlash(hasRare ? 'SSR' : 'SR');
    fxEngine.burst(hasRare ? 'SSR' : 'SR', cx, cy, { accentColor: leadPack.accentColor });
    sfx.playChestClaim({ isCrit: hasRare, isMulti: totalChests > 1 });

    showChestRewardModal(rewards, state.lang, t, {
      level: state.level,
      onClose: (packRect) => {
        flyPacksToDock({
          pack: leadPack,
          grade: leadReward.grade,
          count: Math.min(totalChests, 5),
          fromRect: packRect,
          badgeText: leadReward.grade === 'rare' && totalChests === 1 ? '+1 R+' : `+${totalChests}`,
        });
      },
      onOpenNow:
        activeTab !== 'home'
          ? () => {
              flushPendingOpen(false);
              activeTab = 'home';
              renderChrome();
              renderActiveView();
            }
          : null,
    });
    if (activeTab === 'home' && revealQueue.length === 0) renderActiveView();
  });
}

// Keep market badge synced every 30s when tab is visible
setInterval(() => {
  if (!document.hidden && state && state.unlockedFlags && state.unlockedFlags.market) renderChrome();
}, 30000);

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state && state.unlockedFlags && state.unlockedFlags.market) renderChrome();
});

// Automated verification self-test helper (Phase 2 extended suite)
window.__cars3bSelfTest = function () {
  const rng = createRng(20261203);
  const counts = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 };
  let serialOutOfBounds = 0;
  let shareMismatch = 0;

  // 1. Baseline 5,000 draws + v2 & v1 shareCode roundtrip
  for (let i = 0; i < 5000; i++) {
    const recipe = rollCardRecipe('basic', 1, rng);
    counts[RARITIES[recipe.rarityIndex]] += 1;
    if (i < 60) {
      const c1 = buildCard(recipe);
      if (c1.serial < 1 || c1.serial > 3000000000) serialOutOfBounds += 1;
      const code = encodeShareCode(recipe);
      const dec = decodeShareCode(code);
      if (!dec) {
        shareMismatch += 1;
      } else {
        const c2 = buildCard(dec);
        if (
          c1.nameEn !== c2.nameEn ||
          c1.serial !== c2.serial ||
          c1.overallScore !== c2.overallScore ||
          c1.origin !== c2.origin ||
          c1.serviceRegion !== c2.serviceRegion ||
          c1.traits.length !== c2.traits.length
        ) {
          shareMismatch += 1;
        }
      }
    }
  }

  // Test v1 share code backward compatibility + v2 rare & tier share code roundtrip
  // + v3 era-pack roundtrip (6-bit packIndex, 6-bit legendIndex)
  const v1Code = encodeShareCode({ version: 1, packIndex: 0, rarityIndex: 1, legendIndex: 0, seed: 1234567 });
  const v1Dec = decodeShareCode(v1Code);
  const v2RareRecipe = rollCardRecipe('mfg_jp', 5, rng, { grade: 'rare' });
  const v2RareCode = encodeShareCode(v2RareRecipe);
  const v2RareDec = decodeShareCode(v2RareCode);
  const specRareRecipe = rollCardRecipe('spec_wangan', 6, rng, { grade: 'rare' });
  const specRareDec = decodeShareCode(encodeShareCode(specRareRecipe));
  const tierSsr1Dec = decodeShareCode(encodeShareCode(rollCardRecipe('tier_ssr1', 20, rng)));
  const tierSsr2Dec = decodeShareCode(encodeShareCode(rollCardRecipe('tier_ssr2', 20, rng)));
  const tierUrDec = decodeShareCode(encodeShareCode(rollCardRecipe('tier_ur', 50, rng)));
  const v3RareDec = decodeShareCode(encodeShareCode(rollCardRecipe('era_contemporary', 5, rng, { grade: 'rare' })));
  const v3StdDec = decodeShareCode(encodeShareCode(rollCardRecipe('era_brass', 5, rng)));
  if (
    !v1Dec ||
    v1Dec.version !== 1 ||
    !v2RareDec ||
    v2RareDec.grade !== 'rare' ||
    !specRareDec ||
    specRareDec.grade !== 'rare' ||
    !tierSsr1Dec ||
    tierSsr1Dec.packIndex !== 29 ||
    !tierSsr2Dec ||
    tierSsr2Dec.packIndex !== 30 ||
    !tierUrDec ||
    tierUrDec.packIndex !== 31 ||
    !v3RareDec ||
    v3RareDec.version !== 3 ||
    v3RareDec.packIndex !== 37 ||
    v3RareDec.grade !== 'rare' ||
    !v3StdDec ||
    v3StdDec.version !== 3 ||
    v3StdDec.packIndex !== 32 ||
    v3StdDec.grade !== 'standard'
  ) {
    shareMismatch += 1;
  }

  // 2. Rare Grade Test: 500 R+ Deluxe draws -> strictly 0 N cards
  // (only origin packs are used: the global pack and street packs are standard-only)
  const rareCounts = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 };
  const rarePacks = ['mfg_jp', 'mfg_de', 'mfg_us', 'mfg_cn'];
  for (let i = 0; i < 500; i++) {
    const pid = rarePacks[i % rarePacks.length];
    const recipe = rollCardRecipe(pid, 3, rng, { grade: 'rare' });
    const card = buildCard(recipe);
    rareCounts[card.rarity] += 1;
  }

  // 3. All 38 Packs Test: zero empty pools & zero errors
  let emptyPools = 0;
  let packErrors = 0;
  const originShardCounts = Object.entries(MODELS_BY_ORIGIN).reduce((acc, [k, v]) => {
    acc[k] = v.length;
    return acc;
  }, {});
  const specialtyPoolCounts = {};

  for (const pack of PACKS) {
    try {
      if (pack.category === 'specialty') {
        const tag = pack.filter.packTag;
        specialtyPoolCounts[pack.id] = MODELS.filter((m) => (m.packTags || []).includes(tag)).length;
        if (specialtyPoolCounts[pack.id] === 0) emptyPools += 1;
      }
      const cards = openPackCards(pack.id, 6);
      if (!cards || cards.length !== pack.cardCount) emptyPools += 1;
      for (const c of cards) {
        if (!c.origin || !c.serviceRegion || !c.trimEn) packErrors += 1;
      }
    } catch (_e) {
      packErrors += 1;
    }
  }

  // 4. Anti-Monoculture Test: 1,000 pulls each across Global, NA, EU, AF
  function samplePoolDist(packId, n = 1000) {
    const freq = {};
    for (let i = 0; i < n; i++) {
      const r = rollCardRecipe(packId, 2, rng);
      const c = buildCard(r);
      freq[c.id] = (freq[c.id] || 0) + 1;
    }
    const sorted = Object.entries(freq).sort((a, b) => b[1] - a[1]);
    const top3 = sorted.slice(0, 3).map(([id, cnt]) => ({
      id,
      pct: Number(((cnt / n) * 100).toFixed(2)),
    }));
    return {
      uniqueModels: sorted.length,
      maxModelId: (top3[0] && top3[0].id) || '',
      maxPct: (top3[0] && top3[0].pct) || 0,
      top3,
    };
  }

  const antiMonoculture = {
    basic: samplePoolDist('basic', 1000),
    street_na: samplePoolDist('street_na', 1000),
    street_eu: samplePoolDist('street_eu', 1000),
    street_af: samplePoolDist('street_af', 1000),
  };

  const maxSharePass = Object.values(antiMonoculture).every((d) => d.maxPct <= 10);
  const top3Key = (d) => d.top3.map((x) => x.id).join(',');
  const distinctRegionalTop3 =
    new Set([
      top3Key(antiMonoculture.street_na),
      top3Key(antiMonoculture.street_eu),
      top3Key(antiMonoculture.street_af),
    ]).size === 3;

  // 5. Legacy Save Migration Test
  const sampleV1 = {
    version: 1,
    lang: 'zh',
    level: 3,
    exp: 4,
    packInventory: { basic: 3, jdm_90s: 2, italian_stallion: 1 },
    activePackId: 'italian_stallion',
    cards: [{ uid: 'legacy_1', shareCode: v1Code, favorite: true, obtainedAt: 1700000000000 }],
  };
  const migrated = migrateState(sampleV1);
  const migrationPass =
    migrated.version === 2 &&
    migrated.packInventory.spec_wangan === 2 &&
    migrated.packInventory.mfg_it === 1 &&
    migrated.activePackId === 'mfg_it' &&
    migrated.cards.length === 1 &&
    Boolean(migrated.cards[0].origin) &&
    Boolean(migrated.cards[0].serviceRegion) &&
    Boolean(migrated.cards[0].trimEn);

  // 6. Asset Manifest & Zero-404 Resolution Test
  let unresolvedPacks = 0;
  for (const p of PACKS) {
    const pa = resolvePackAsset(p);
    if (!pa || !pa.url) unresolvedPacks += 1;
  }
  let unresolvedModels = 0;
  let missingV2Fields = 0;
  let legacyColorUrls = 0;
  const legacyColorSuffixRe = /_(white|silver|black|red)\.webp$/i;

  for (const m of MODELS) {
    if (
      !m.rarity ||
      !Number.isFinite(Number(m.rarity_score)) ||
      !m.sprite_tier ||
      !m.sprite_id ||
      !m.fallback_tpl
    ) {
      missingV2Fields += 1;
    }
    const resolved = resolveCarAsset(m);
    const bgRes = resolveEraBackground(m);
    if (!resolved || !resolved.url || !bgRes || !bgRes.url) unresolvedModels += 1;
    if (resolved && resolved.url && legacyColorSuffixRe.test(resolved.url)) legacyColorUrls += 1;
  }

  let unresolvedLegends = 0;
  for (const l of LEGENDS) {
    const resolved = resolveCarAsset(l);
    const bgRes = resolveEraBackground(l);
    if (!resolved || !resolved.url || !bgRes || !bgRes.url) unresolvedLegends += 1;
    if (resolved && resolved.url && legacyColorSuffixRe.test(resolved.url)) legacyColorUrls += 1;
  }

  let unresolvedDrawnCards = 0;
  for (let i = 0; i < 60; i++) {
    const c = buildCard(rollCardRecipe('basic', 3, rng));
    const resolved = resolveCarAsset(c);
    const bgRes = resolveEraBackground(c);
    if (!resolved || !resolved.url || !bgRes || !bgRes.url) unresolvedDrawnCards += 1;
    if (resolved && resolved.url && legacyColorSuffixRe.test(resolved.url)) legacyColorUrls += 1;
  }

  const assetManifestTest = {
    carsCount: CAR_SET.size,
    silhouettesCount: SIL_SET.size,
    packsCount: PACK_SET.size,
    bgsCount: BG_SET.size,
    unresolvedPacks,
    unresolvedModels,
    unresolvedLegends,
    unresolvedDrawnCards,
    missingV2Fields,
    legacyColorUrls,
    allResolved:
      CAR_SET.size >= 224 &&
      SIL_SET.size === 64 &&
      PACK_SET.size === 38 &&
      BG_SET.size === 6 &&
      unresolvedPacks === 0 &&
      unresolvedModels === 0 &&
      unresolvedLegends === 0 &&
      unresolvedDrawnCards === 0 &&
      missingV2Fields === 0 &&
      legacyColorUrls === 0,
  };

  // 7. Specialty SR+ (60/33/7), Specialty Deluxe & Tier SSR+ (85/15), and Tier UR (100%) Tests
  const srRateCheck = getDropRates(6, { minRarity: 'SR' });
  const ssrRateCheck = getDropRates(20, { minRarity: 'SSR' });
  const urRateCheck = getDropRates(50, { minRarity: 'UR' });
  const fixedRateMathPass =
    srRateCheck.SR === 0.6 &&
    srRateCheck.SSR === 0.33 &&
    srRateCheck.UR === 0.07 &&
    ssrRateCheck.SSR === 0.85 &&
    ssrRateCheck.UR === 0.15 &&
    urRateCheck.UR === 1.0 &&
    FIXED_TIER_DROP_RATES.SR.SR === 0.6;

  const specSrCounts = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 };
  const specIds = ['spec_wangan', 'spec_rally', 'spec_muscle', 'spec_hypercar', 'spec_cinema', 'spec_offroad', 'spec_oddities'];
  for (let i = 0; i < 500; i++) {
    const r = rollCardRecipe(specIds[i % specIds.length], 6, rng, { grade: 'standard' });
    specSrCounts[RARITIES[r.rarityIndex]] += 1;
  }
  const specialtySRTest = {
    total: 500,
    counts: specSrCounts,
    pass: specSrCounts.N === 0 && specSrCounts.R === 0 && specSrCounts.SR + specSrCounts.SSR + specSrCounts.UR === 500,
  };

  const ssrPlusCounts = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 };
  const ssrPlusTargets = [
    { id: 'spec_wangan', grade: 'rare' },
    { id: 'spec_hypercar', grade: 'rare' },
    { id: 'tier_ssr1', grade: 'standard' },
    { id: 'tier_ssr2', grade: 'standard' },
  ];
  for (let i = 0; i < 500; i++) {
    const tgt = ssrPlusTargets[i % ssrPlusTargets.length];
    const r = rollCardRecipe(tgt.id, 20, rng, { grade: tgt.grade });
    ssrPlusCounts[RARITIES[r.rarityIndex]] += 1;
  }
  const specialtyDeluxeSSRTest = {
    total: 500,
    counts: ssrPlusCounts,
    pass:
      ssrPlusCounts.N === 0 &&
      ssrPlusCounts.R === 0 &&
      ssrPlusCounts.SR === 0 &&
      ssrPlusCounts.SSR + ssrPlusCounts.UR === 500,
  };

  let urOnlyCount = 0;
  let urModelRarityMatch = 0;
  const urIds = new Set();
  for (let i = 0; i < 50; i++) {
    const r = rollCardRecipe('tier_ur', 50, rng);
    const c = buildCard(r);
    if (c.rarity === 'UR') urOnlyCount += 1;
    if (c.modelRarity === 'UR') urModelRarityMatch += 1;
    urIds.add(c.id);
  }
  const tierURTest = {
    total: 50,
    urOnlyCount,
    urModelRarityMatch,
    uniqueURs: urIds.size,
    pass: urOnlyCount === 50 && urModelRarityMatch === 50 && urIds.size >= 10,
  };

  // 7.5 Two-Stage Gacha & Pool Rarity Renormalization Test
  const baseRates = getDropRates(1);
  const baseRatesPass =
    Math.abs(baseRates.N - 0.7012) < 1e-9 &&
    Math.abs(baseRates.R - 0.23) < 1e-9 &&
    Math.abs(baseRates.SR - 0.062) < 1e-9 &&
    Math.abs(baseRates.SSR - 0.006) < 1e-9 &&
    Math.abs(baseRates.UR - 0.0008) < 1e-9;

  let krInMismatch = 0;
  let krInHigh = 0;
  for (let i = 0; i < 300; i++) {
    const c = buildCard(rollCardRecipe('mfg_kr_in', 1, rng));
    if (c.rarity !== c.modelRarity) krInMismatch += 1;
    if (c.rarity === 'SSR' || c.rarity === 'UR') krInHigh += 1;
  }

  let ruMismatch = 0;
  let ruUr = 0;
  for (let i = 0; i < 300; i++) {
    const c = buildCard(rollCardRecipe('mfg_ru_ussr', 1, rng));
    if (c.rarity !== c.modelRarity) ruMismatch += 1;
    if (c.rarity === 'UR') ruUr += 1;
  }

  let crossPackMismatch = 0;
  for (const pid of ['basic', 'tier_ssr1', 'tier_ssr2', 'tier_ur']) {
    for (let i = 0; i < 50; i++) {
      const c = buildCard(rollCardRecipe(pid, 20, rng));
      if (c.rarity !== c.modelRarity) crossPackMismatch += 1;
    }
  }

  const twoStageGachaTest = {
    baseRatesPass,
    krInMismatch,
    krInHigh,
    ruMismatch,
    ruUr,
    crossPackMismatch,
    pass:
      baseRatesPass &&
      krInMismatch === 0 &&
      krInHigh === 0 &&
      ruMismatch === 0 &&
      ruUr === 0 &&
      crossPackMismatch === 0,
  };

  // 8. Milestone Level-Up Test (Lv 20, 40, 50, 100) on clean scratch state
  const scratch = createInitialState();
  scratch.level = 19;
  const lu20 = addExpAndCheckLevelUp(scratch, expForLevel(19), rng);
  scratch.level = 39;
  const lu40 = addExpAndCheckLevelUp(scratch, expForLevel(39), rng);
  scratch.level = 49;
  const lu50 = addExpAndCheckLevelUp(scratch, expForLevel(49), rng);
  scratch.level = 99;
  const lu100 = addExpAndCheckLevelUp(scratch, expForLevel(99), rng);
  const getMilestones = (lu) => (lu && lu[0] && Array.isArray(lu[0].milestonePacks) ? lu[0].milestonePacks : null);
  const mp20 = getMilestones(lu20);
  const mp40 = getMilestones(lu40);
  const mp50 = getMilestones(lu50);
  const mp100 = getMilestones(lu100);
  const milestoneLevelUpTest = {
    lv20Granted: mp20 ? mp20.map((m) => m.packId) : [],
    lv40Granted: mp40 ? mp40.map((m) => m.packId) : [],
    lv50Granted: mp50 ? mp50.map((m) => m.packId) : [],
    lv100Granted: mp100 ? mp100.map((m) => m.packId) : [],
    pass:
      Boolean(mp20 && mp20.length === 1) &&
      (mp20[0].packId === 'tier_ssr1' || mp20[0].packId === 'tier_ssr2') &&
      Boolean(mp40 && mp40.length === 1) &&
      Boolean(mp50 && mp50.length === 1) &&
      mp50[0].packId === 'tier_ur' &&
      Boolean(mp100 && mp100.length === 2) &&
      mp100.some((m) => m.packId === 'tier_ssr1' || m.packId === 'tier_ssr2') &&
      mp100.some((m) => m.packId === 'tier_ur'),
  };

  let sfxErrors = 0;
  const prevSfxEnabled = sfx.isEnabled();
  sfx.setEnabled(false);
  try {
    sfx.playFoilDragTick(0.5);
    sfx.playPackCharge('SR', 120);
    sfx.playFoilTear('SSR', { isBatch: false });
    sfx.playCardFlip({ pitchOffset: 0.02, gain: 0.8 });
    sfx.playBatchDeal(3, 'UR');
    for (const r of RARITIES) {
      sfx.playRaritySting(r);
    }
    sfx.playPackSwap();
    sfx.playChestClaim({ isCrit: false, isMulti: true });
    sfx.playTrophyUnlock();
    sfx.playFavToggle(true);
    sfx.playShowcaseSlam('SSR');
    sfx.playShowcaseSlam('UR');
  } catch (_e) {
    sfxErrors += 1;
  } finally {
    sfx.setEnabled(prevSfxEnabled);
  }
  const sfxTest = {
    passed: sfxErrors === 0,
    errors: sfxErrors,
  };

  let starterInvalidCount = 0;
  let starterShareMismatch = 0;
  for (const tierPool of STARTER_TIER_RECIPES) {
    for (const item of tierPool) {
      const c1 = buildCard({
        version: 2,
        packIndex: 0,
        grade: 'standard',
        rarityIndex: item.rarityIndex,
        legendIndex: 0,
        seed: item.seed,
      });
      const ca = resolveCarAsset(c1);
      const bg = resolveEraBackground(c1);
      if (c1.id !== item.modelId || !ca || ca.kind !== 'car' || !ca.url || !bg || !bg.url) {
        starterInvalidCount += 1;
      }
      const dec = decodeShareCode(c1.shareCode);
      const c2 = dec ? buildCard(dec) : null;
      if (!c2 || c2.id !== c1.id || c2.serial !== c1.serial) {
        starterShareMismatch += 1;
      }
    }
  }
  const starterCuratedTest = {
    tiers: STARTER_TIER_RECIPES.length,
    totalRecipes: STARTER_TIER_RECIPES.reduce((s, p) => s + p.length, 0),
    starterInvalidCount,
    starterShareMismatch,
    pass: starterInvalidCount === 0 && starterShareMismatch === 0,
  };

  // 9. SSR / UR showcase contract test — asserts the overlay exists, that common
  // rarities never open it, and that the milestone tier packs now ship 2 cards.
  // It deliberately never animates: a N card is handed to the trigger (which must
  // decline), so the suite stays visually inert.
  const showcaseNode = document.getElementById('rarityShowcase');
  const showcaseProbe = buildCard(rollCardRecipe('mfg_cn', 1, rng));
  showcaseProbe.rarity = 'N';
  const showcaseIgnoresCommon = triggerRarityShowcase(showcaseProbe, { state, t }) === false;
  const showcaseKeysPresent = [
    'showcaseTapeSSR',
    'showcaseTapeUR',
    'showcaseSubSSR',
    'showcaseSubUR',
    'showcaseBatchHit',
    'showcaseSkipHint',
  ].every((k) => {
    const v = t(`stage.${k}`);
    return typeof v === 'string' && v.length > 0 && v !== `stage.${k}`;
  });
  const tierCardCounts = PACKS.filter((p) => p.category === 'tier').map((p) => ({
    id: p.id,
    cardCount: p.cardCount,
  }));
  const rarityShowcaseTest = {
    domNodePresent: Boolean(showcaseNode),
    ignoresCommonRarity: showcaseIgnoresCommon,
    i18nKeysPresent: showcaseKeysPresent,
    tierCardCounts,
    pass:
      Boolean(showcaseNode) &&
      showcaseIgnoresCommon &&
      showcaseKeysPresent &&
      PACK_BY_ID.tier_ssr1.cardCount === 2 &&
      PACK_BY_ID.tier_ssr2.cardCount === 2 &&
      PACK_BY_ID.tier_ur.cardCount === 1,
  };

  const deferredCard = openPackCards('basic', 1)[0];
  const rawSaveForHydrate = dehydrateState({
    ...createInitialState(),
    openedPacks: 3,
    cards: [deferredCard],
  });
  const unhydratedShell = migrateState(rawSaveForHydrate, { hydrate: false });
  const earlyDehydrated = dehydrateState(unhydratedShell);
  const hydratedCount = hydrateStateCards(unhydratedShell);
  const hydratedFirst = unhydratedShell.cards[0];
  const deferredHydrationTest = {
    rawStoredCount: earlyDehydrated.cards.length,
    hydratedCount,
    shareCodeMatch: (hydratedFirst && hydratedFirst.shareCode) === deferredCard.shareCode,
    rawCleared: unhydratedShell._rawCards === undefined,
    pass:
      earlyDehydrated.cards.length === 1 &&
      hydratedCount === 1 &&
      (hydratedFirst && hydratedFirst.shareCode) === deferredCard.shareCode &&
      unhydratedShell._rawCards === undefined,
  };

  const themePersistenceTest = {
    defaultTheme: createInitialState().theme,
    newsprintKept: migrateState({ theme: 'newsprint' }, { hydrate: false }).theme,
    invalidFallback: migrateState({ theme: 'unknown_theme' }, { hydrate: false }).theme,
    pass:
      createInitialState().theme === 'atelier' &&
      migrateState({ theme: 'newsprint' }, { hydrate: false }).theme === 'newsprint' &&
      migrateState({ theme: 'unknown_theme' }, { hydrate: false }).theme === 'atelier',
  };

  // 10. Trait Sanity & Eligibility Test (600 sampled cards + 36 legends)
  let danglingTraitRefs = 0;
  for (let oi = 0; oi < ORIGINS.length; oi++) {
    const list = ORIGINS[oi].traitTendencies || [];
    for (let j = 0; j < list.length; j++) {
      if (!TRAIT_MAP[list[j]]) danglingTraitRefs += 1;
    }
  }
  for (let si = 0; si < SERVICE_REGIONS.length; si++) {
    const list = SERVICE_REGIONS[si].traitPool || [];
    for (let j = 0; j < list.length; j++) {
      if (!TRAIT_MAP[list[j]]) danglingTraitRefs += 1;
    }
  }
  for (let li = 0; li < LEGENDS.length; li++) {
    const list = LEGENDS[li].fixedTraits || [];
    for (let j = 0; j < list.length; j++) {
      if (!TRAIT_MAP[list[j]]) danglingTraitRefs += 1;
    }
  }

  const iceOnlyTraitIds = new Set([
    'v8_rumble', 'v12_symphony', 'rotary_wankel', 'air_cooled_flat6', 'twin_turbo_2jz',
    'diesel_tank', 'autobahn_diesel', 'carburetor_choir', 'manual_5spd', 'gated_shifter',
    'turbo_spool', 'check_engine_on', 'oil_drip', 'ethanol_flex_fuel', 'andes_carb_tuned',
    'lpg_trunk_tank', 'bulletproof_timing', 'driving_school_vet', 'china4_restricted',
    'ulez_banned', 'eu_manual_purist', 'hammer_fixable', 'hand_crank_starter',
    'prewar_grand_prix', 'paddle_shift_dct', 'gold_foil_engine', 'wuling_god',
  ]);
  const workhorseTraitIds = new Set([
    'commuter_badge', 'taxi_veteran', 'rideshare_retired', 'driving_school_vet',
    'roof_overload_king', 'roof_rack', 'steel_wheels', 'cloth_bench', 'kei_yellow_plate',
    'ute_muster_vet', 'wuling_god', 'big_altima_energy', 'steppe_lada_chevy',
    'lpg_trunk_tank', 'balkan_resale', 'roo_bar_bumper', 'outback_snorkel',
  ]);
  const traitSanityPacks = [
    'basic', 'spec_hypercar', 'spec_rally', 'spec_wangan', 'spec_offroad', 'spec_muscle',
    'tier_ur', 'street_cn', 'street_jp', 'street_na', 'street_eu', 'street_af',
    'street_me', 'street_oc', 'street_nordic',
  ];
  const traitSampleCards = [];
  for (let i = 0; i < 600; i++) {
    const pid = traitSanityPacks[i % traitSanityPacks.length];
    traitSampleCards.push(buildCard(rollCardRecipe(pid, 10, rng)));
  }
  for (let li = 1; li <= LEGENDS.length; li++) {
    const leg = LEGENDS[li - 1];
    traitSampleCards.push(buildCard({
      version: 2,
      packIndex: 0,
      grade: 'standard',
      rarityIndex: Math.max(0, RARITIES.indexOf(leg.rarity)),
      legendIndex: li,
      seed: 1000 + li,
    }));
  }

  let evIceViolations = 0;
  let racerWorkhorseViolations = 0;
  let regionLeakViolations = 0;
  let conflictViolations = 0;
  let eligibilityViolations = 0;

  for (let ci = 0; ci < traitSampleCards.length; ci++) {
    const c = traitSampleCards[ci];
    const src = c.isLegend ? LEGENDS[c.legendIndex - 1] : (MODELS.find((m) => m.id === c.id) || c);
    const profile = deriveVehicleProfile(
      src,
      c.bodyStyle,
      c.bodyType,
      c.origin,
      c.year,
      c.ageAtDraw,
      c.isPreserved,
      c.isLegend
    );
    const fixedSet = new Set(c.isLegend && src && src.fixedTraits ? src.fixedTraits : []);
    const seenGroups = new Set();

    for (let ti = 0; ti < c.traits.length; ti++) {
      const tr = c.traits[ti];
      if (c.fuel === 'ev' && iceOnlyTraitIds.has(tr.id)) evIceViolations += 1;
      if ((profile.roles.has('supercar') || profile.roles.has('motorsport')) && workhorseTraitIds.has(tr.id)) {
        racerWorkhorseViolations += 1;
      }
      if (tr.serviceRegions && !tr.serviceRegions.includes(c.serviceRegion)) {
        regionLeakViolations += 1;
      }
      if (Array.isArray(tr.conflictGroups)) {
        for (let gi = 0; gi < tr.conflictGroups.length; gi++) {
          const g = tr.conflictGroups[gi];
          if (seenGroups.has(g)) conflictViolations += 1;
          if (g === 'condition_mint' && seenGroups.has('condition_worn')) conflictViolations += 1;
          if (g === 'condition_worn' && seenGroups.has('condition_mint')) conflictViolations += 1;
          seenGroups.add(g);
        }
      }
      if (!fixedSet.has(tr.id) && !isTraitEligibleForProfile(tr, profile, c.serviceRegion)) {
        eligibilityViolations += 1;
      }
    }
  }

  const traitSanityTest = {
    sampledCards: traitSampleCards.length,
    danglingTraitRefs,
    evIceViolations,
    racerWorkhorseViolations,
    regionLeakViolations,
    conflictViolations,
    eligibilityViolations,
    pass:
      danglingTraitRefs === 0 &&
      evIceViolations === 0 &&
      racerWorkhorseViolations === 0 &&
      regionLeakViolations === 0 &&
      conflictViolations === 0 &&
      eligibilityViolations === 0,
  };

  // Toy platform safe-area adaptation: insets must reach the CSS custom properties.
  const toySafeAreaSnapshot = captureToySafeArea();
  const toySafeAreaApplied = applyToySafeArea({ safeArea: { top: 48, right: 0, bottom: 24, left: 0 } });
  const toySafeAreaVars = {
    top: document.documentElement.style.getPropertyValue('--toy-safe-top').trim(),
    bottom: document.documentElement.style.getPropertyValue('--toy-safe-bottom').trim(),
  };
  restoreToySafeArea(toySafeAreaSnapshot);
  const toySafeAreaTest = {
    applied: toySafeAreaApplied,
    vars: toySafeAreaVars,
    pass:
      !!toySafeAreaApplied &&
      toySafeAreaApplied.top === '48px' &&
      toySafeAreaApplied.bottom === '24px' &&
      toySafeAreaApplied.right === '0px' &&
      toySafeAreaVars.top === '48px' &&
      toySafeAreaVars.bottom === '24px',
  };

  const allPassed =
    serialOutOfBounds === 0 &&
    shareMismatch === 0 &&
    rareCounts.N === 0 &&
    rareCounts.R + rareCounts.SR + rareCounts.SSR + rareCounts.UR === 500 &&
    PACKS.length === 38 &&
    emptyPools === 0 &&
    packErrors === 0 &&
    maxSharePass &&
    distinctRegionalTop3 &&
    migrationPass &&
    assetManifestTest.allResolved &&
    sfxTest.passed &&
    fixedRateMathPass &&
    specialtySRTest.pass &&
    specialtyDeluxeSSRTest.pass &&
    tierURTest.pass &&
    twoStageGachaTest.pass &&
    milestoneLevelUpTest.pass &&
    starterCuratedTest.pass &&
    rarityShowcaseTest.pass &&
    deferredHydrationTest.pass &&
    themePersistenceTest.pass &&
    traitSanityTest.pass &&
    toySafeAreaTest.pass;

  return {
    allPassed,
    modelsCount: MODELS.length,
    legendsCount: LEGENDS.length,
    packsCount: PACKS.length,
    originShardCounts,
    specialtyPoolCounts,
    pulls5000: counts,
    serialOutOfBounds,
    shareMismatch,
    rareGradeTest: { total: 500, counts: rareCounts },
    allPacksTest: { packsTested: PACKS.length, emptyPools, packErrors },
    antiMonocultureTest: {
      maxSharePass,
      distinctRegionalTop3,
      distributions: antiMonoculture,
    },
    migrationPass,
    assetManifestTest,
    sfxTest,
    fixedRateMathPass,
    specialtySRTest,
    specialtyDeluxeSSRTest,
    tierURTest,
    twoStageGachaTest,
    milestoneLevelUpTest,
    starterCuratedTest,
    rarityShowcaseTest,
    deferredHydrationTest,
    themePersistenceTest,
    traitSanityTest,
    toySafeAreaTest,
  };
};

window.__cars3bSfx = sfx;

async function loadModelsAndUnlock(hadSave) {
  modelsLoadFailed = false;
  try {
    await loadModels();
    modelsReady = true;
    modelsLoadFailed = false;
    hydrateStateCards(state);
    initStarterSession(hadSave);
    schedulePrerollForActivePack();
    renderChrome();
    if (activeTab === 'home' && revealQueue.length === 0) {
      unlockStagePackReady(els.appMain, { state, t });
      if (pendingAutoOpenCount > 0) {
        const queued = pendingAutoOpenCount;
        pendingAutoOpenCount = 0;
        const targetBtn =
          queued >= 10
            ? els.appMain.querySelector('.open-10-btn')
            : els.appMain.querySelector('.open-pack-btn');
        if (targetBtn && !targetBtn.disabled) {
          requestAnimationFrame(() => targetBtn.click());
        }
      }
    } else {
      renderActiveView({ preserveScroll: true });
    }
  } catch (err) {
    modelsLoadFailed = true;
    pendingAutoOpenCount = 0;
    console.error('Model loading failed — tap to retry:', err);
    if (activeTab === 'home' && revealQueue.length === 0) {
      const btn = els.appMain.querySelector('.open-pack-btn');
      if (btn) {
        btn.disabled = false;
        btn.textContent = `↻ ${t('stage.retryLoadModels')}`;
      }
    }
  }
}

function retryLoadModels() {
  if (modelsReady) return;
  const btn = els.appMain.querySelector('.open-pack-btn');
  if (btn) {
    btn.textContent = `⏳ ${t('stage.loadingModels')}`;
  }
  loadModelsAndUnlock(hasLocalSave());
}

async function bootstrap() {
  // 1) Paint immediately: wait at most 2.5s for the asset manifest (~8 KB) so a slow or
  //    stalled network in mobile WebViews never blocks the first frame indefinitely.
  const manifestPromise = loadAssetManifest();
  await Promise.race([
    manifestPromise,
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);
  const hadSave = hasLocalSave();
  state = loadStateShell();
  applyTheme(state.theme);
  sfx.setEnabled(state.soundEnabled !== false);
  const initialPackParsed = parsePackStackKey(state.activePackId || 'basic');
  const initialPackArt = resolvePackAsset(PACK_BY_ID[initialPackParsed.packId] || PACK_BY_ID.basic);
  if (initialPackArt && initialPackArt.url) {
    preloadImageUrl(initialPackArt.url);
  }
  bindEvents();
  renderChrome();
  renderActiveView();
  window.__cars3bBooted = true;

  if (!isAssetManifestLoaded()) {
    manifestPromise.then(() => {
      if (isAssetManifestLoaded() && activeTab === 'home' && revealQueue.length === 0) {
        renderActiveView({ preserveScroll: true });
      }
    });
  }

  // 2) Stream the vehicle database in, hydrate saved cards, then unlock drawing in place.
  await loadModelsAndUnlock(hadSave);

  if (new URLSearchParams(window.location.search).get('selftest') === '1') {
    // The asset manifest must be in before measuring: on a cold CDN it can land
    // after the model shards, which would make assetManifestTest read empty sets.
    await manifestPromise.catch(() => {});
    const res = window.__cars3bSelfTest();
    const pre = document.createElement('pre');
    pre.id = 'selfTestResult';
    pre.style.cssText =
      'position:fixed;top:4px;left:4px;z-index:200;background:#171b1e;color:#e5be67;padding:8px;border:2px solid #e5be67;font-size:11px;max-width:95vw;max-height:85vh;overflow:auto;';
    pre.textContent = JSON.stringify(res, null, 2);
    document.body.appendChild(pre);
  }
}

bootstrap().catch((err) => {
  console.error('Bootstrap failed:', err);
  if (typeof window.__cars3bShowBootError === 'function') {
    window.__cars3bShowBootError(err && err.message ? err.message : String(err));
  }
});
