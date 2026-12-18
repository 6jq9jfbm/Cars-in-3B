/**
 * Magazine Table-of-Contents & Settings Slide-In Drawer.
 */

import { LEGENDS } from '../data/legends.js?v=0.3.2';

let handlers = {};

const drawerEl = () => document.getElementById('settingsDrawer');
const backdropEl = () => document.getElementById('drawerBackdrop');

export function initDrawer(h) {
  handlers = h || {};
  const bd = backdropEl();
  if (bd) {
    bd.addEventListener('click', closeDrawer);
  }
  window.addEventListener('keydown', (e) => {
    const dEl = drawerEl();
    if (e.key === 'Escape' && dEl && dEl.classList.contains('open')) {
      // A modal sits above the drawer (z-index 80 vs 75) and has its own
      // Escape handler: one Escape must close only the modal, leaving the
      // drawer open behind it. Without this guard both handlers fire and
      // the drawer closes with the modal.
      const modalBd = document.getElementById('modalBackdrop');
      if (modalBd && modalBd.classList.contains('open')) return;
      closeDrawer();
    }
  });
}

export function closeDrawer() {
  const dr = drawerEl();
  const bd = backdropEl();
  if (dr) {
    dr.classList.remove('open');
    dr.setAttribute('aria-hidden', 'true');
  }
  if (bd) bd.classList.remove('open');
}

function renderDrawerContent(state, t) {
  const dr = drawerEl();
  if (!dr) return;

  const giftsUnlocked = Boolean(state.unlockedFlags && state.unlockedFlags.gifts);
  const activeTheme = state.theme === 'newsprint' ? 'newsprint' : 'atelier';
  const pwa = handlers.getPwaStatus ? handlers.getPwaStatus() : null;
  const showPersistLine = pwa && !pwa.embedded &&
    (pwa.persist === 'persisted' || pwa.persist === 'not-persisted');
  const showInstallBtn = pwa && pwa.canInstall;
  const showIosHint = pwa && pwa.isIOS && !pwa.standalone && !pwa.embedded;

  dr.innerHTML = `
    <div class="drawer-header">
      <span class="drawer-title">${t('drawer.title')}</span>
      <button type="button" class="drawer-close" id="drawerCloseBtn" aria-label="${t('drawer.close')}">✕</button>
    </div>
    <div class="drawer-body">
      <div class="drawer-section">
        <div class="drawer-row-head">
          <span class="drawer-num">01</span>
          <span class="drawer-label">${t('drawer.language')}</span>
        </div>
        <div class="seg-group">
          <button type="button" class="seg-btn ${state.lang === 'zh' ? 'active' : ''}" data-lang="zh">${t('drawer.langZh')}</button>
          <button type="button" class="seg-btn ${state.lang === 'en' ? 'active' : ''}" data-lang="en">${t('drawer.langEn')}</button>
        </div>
        <div class="kicker" style="margin-top:4px;">${t('drawer.theme')}</div>
        <div class="seg-group">
          <button type="button" class="seg-btn ${activeTheme === 'atelier' ? 'active' : ''}" data-theme-opt="atelier">${t('drawer.themeAtelier')}</button>
          <button type="button" class="seg-btn ${activeTheme === 'newsprint' ? 'active' : ''}" data-theme-opt="newsprint">${t('drawer.themeNewsprint')}</button>
        </div>
        <div class="kicker" style="margin-top:4px;">${t('drawer.sound')}</div>
        <div class="seg-group">
          <button type="button" class="seg-btn ${state.soundEnabled !== false ? 'active' : ''}" data-sound="on">🔊 ${t('drawer.soundOn')}</button>
          <button type="button" class="seg-btn ${state.soundEnabled === false ? 'active' : ''}" data-sound="off">🔇 ${t('drawer.soundOff')}</button>
        </div>
      </div>

      <div class="drawer-section">
        <div class="drawer-row-head">
          <span class="drawer-num">02</span>
          <span class="drawer-label">${t('drawer.stats')}</span>
        </div>
        <div class="drawer-stats-grid">
          <div class="drawer-stat-cell">
            <span class="kicker">${t('drawer.openedPacks')}</span>
            <span class="drawer-stat-val">${state.openedPacks}</span>
          </div>
          <div class="drawer-stat-cell">
            <span class="kicker">${t('drawer.cardsOwned')}</span>
            <span class="drawer-stat-val">${state.cards.length}</span>
          </div>
          <div class="drawer-stat-cell">
            <span class="kicker">${t('drawer.legendsFound')}</span>
            <span class="drawer-stat-val">${state.discoveredLegends.length}/${LEGENDS.length}</span>
          </div>
          <div class="drawer-stat-cell">
            <span class="kicker">${t('drawer.level')}</span>
            <span class="drawer-stat-val">LV.${String(state.level).padStart(2, '0')}</span>
          </div>
        </div>
      </div>

      <div class="drawer-section">
        <div class="drawer-row-head">
          <span class="drawer-num">03</span>
          <span class="drawer-label">${t('drawer.gifts')}</span>
        </div>
        <button type="button" class="btn-secondary" id="drawerGiftsBtn" style="width:100%;" ${giftsUnlocked ? '' : 'disabled'}>
          🎁 ${t('drawer.gifts')}
        </button>
        ${giftsUnlocked ? '' : `<div class="kicker" style="color:var(--muted);">${t('drawer.giftsLocked')}</div>`}
      </div>

      <div class="drawer-section">
        <div class="drawer-row-head">
          <span class="drawer-num">04</span>
          <span class="drawer-label">${t('drawer.dropRates')}</span>
        </div>
        <button type="button" class="btn-secondary" id="drawerOddsBtn" style="width:100%;">
          ${t('drawer.dropRates')}
        </button>
      </div>

      <div class="drawer-section">
        <div class="drawer-row-head">
          <span class="drawer-num">05</span>
          <span class="drawer-label">${t('drawer.about')}</span>
        </div>
        <button type="button" class="btn-secondary" id="drawerAboutBtn" style="width:100%;">
          ${t('drawer.about')}
        </button>
      </div>

      <div class="drawer-section" style="border-bottom:none;">
        <div class="drawer-row-head">
          <span class="drawer-num">06</span>
          <span class="drawer-label">${t('drawer.data')}</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" class="btn-secondary" id="drawerExportBtn">${t('modals.exportSave')}</button>
          <button type="button" class="btn-secondary" id="drawerCopySaveBtn">📋 ${t('modals.copySave')}</button>
          <label class="btn-secondary" style="cursor:pointer;">
            ${t('modals.importSave')}
            <input id="drawerImportInput" type="file" accept=".json" style="display:none;" />
          </label>
          <button type="button" class="btn-secondary" id="drawerPasteImportBtn">${t('modals.pasteImportSave')}</button>
          <button type="button" class="btn-primary" id="drawerResetBtn">${t('modals.resetSave')}</button>
          ${showInstallBtn ? `<button type="button" class="btn-secondary" id="drawerInstallBtn">${t('modals.installApp')}</button>` : ''}
          ${showIosHint ? `<div class="kicker" style="color:var(--muted);line-height:1.5;">${t('modals.installIosHint')}</div>` : ''}
          ${showPersistLine ? `<div class="kicker" style="color:var(--muted);line-height:1.5;">${t(pwa.persist === 'persisted' ? 'modals.persistOn' : 'modals.persistOff')}</div>` : ''}
        </div>
      </div>
    </div>
    <div class="drawer-footer">
      <div class="barcode"></div>
      <span class="kicker">${t('masthead.brand')} // 3B</span>
    </div>
  `;

  dr.querySelector('#drawerCloseBtn').addEventListener('click', closeDrawer);

  dr.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const lang = btn.getAttribute('data-lang');
      if (handlers.onSetLang) handlers.onSetLang(lang);
    });
  });

  dr.querySelectorAll('[data-theme-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const theme = btn.getAttribute('data-theme-opt');
      if (handlers.onSetTheme) handlers.onSetTheme(theme);
    });
  });

  dr.querySelectorAll('[data-sound]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const enabled = btn.getAttribute('data-sound') === 'on';
      if (handlers.onSetSound) handlers.onSetSound(enabled);
    });
  });

  dr.querySelector('#drawerGiftsBtn').addEventListener('click', () => {
    closeDrawer();
    if (handlers.onOpenGifts) handlers.onOpenGifts();
  });

  // Drop-rates / About open as modals above the drawer (z-index 80 vs
  // 75), so the drawer is intentionally left open behind them: closing
  // the modal (button, backdrop click or Escape) then reveals the drawer
  // in its previous open state instead of forcing a re-open from the
  // hamburger menu. The drawer's own close button / backdrop still close
  // it, and modals opened from elsewhere open with the drawer closed.
  dr.querySelector('#drawerOddsBtn').addEventListener('click', () => {
    if (handlers.onOpenDropRates) handlers.onOpenDropRates();
  });

  dr.querySelector('#drawerAboutBtn').addEventListener('click', () => {
    if (handlers.onOpenAbout) handlers.onOpenAbout();
  });

  dr.querySelector('#drawerExportBtn').addEventListener('click', () => {
    if (handlers.onExport) handlers.onExport();
  });

  dr.querySelector('#drawerCopySaveBtn').addEventListener('click', (e) => {
    if (handlers.onCopySave) handlers.onCopySave(e.currentTarget);
  });

  dr.querySelector('#drawerPasteImportBtn').addEventListener('click', () => {
    closeDrawer();
    if (handlers.onPasteImport) handlers.onPasteImport();
  });

  dr.querySelector('#drawerImportInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    closeDrawer();
    if (handlers.onImportFile) handlers.onImportFile(file);
  });

  dr.querySelector('#drawerResetBtn').addEventListener('click', () => {
    closeDrawer();
    if (handlers.onReset) handlers.onReset();
  });

  const installBtn = dr.querySelector('#drawerInstallBtn');
  if (installBtn) {
    installBtn.addEventListener('click', () => {
      if (handlers.onInstallApp) handlers.onInstallApp();
    });
  }
}

export function openDrawer(state, t) {
  renderDrawerContent(state, t);
  const dr = drawerEl();
  const bd = backdropEl();
  if (bd) bd.classList.add('open');
  if (dr) {
    dr.classList.add('open');
    dr.setAttribute('aria-hidden', 'false');
  }
}

export function refreshDrawer(state, t) {
  const dr = drawerEl();
  if (dr && dr.classList.contains('open')) {
    renderDrawerContent(state, t);
  }
}
