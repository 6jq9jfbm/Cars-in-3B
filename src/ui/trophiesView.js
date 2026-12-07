/**
 * Trophies View: Magazine-table ranked achievement tracks with EXP & Specialty Pack rewards.
 */

import { PACK_BY_ID } from '../data/packs.js?v=0.3.2';
import { TOTAL_TROPHY_TIERS, TROPHY_TRACKS } from '../data/trophies.js?v=0.3.2';

export function renderTrophiesView(container, { state, t }) {
  const lang = state.lang;
  container.innerHTML = '';

  const panel = document.createElement('div');
  panel.className = 'view-panel';

  const unlockedTotal = Object.values(state.claimedTrophies || {}).reduce((acc, n) => acc + n, 0);

  const summary = document.createElement('div');
  summary.className = 'trophy-summary';
  summary.innerHTML = `
    <span>🏆 ${t('trophies.summary', { done: unlockedTotal, total: TOTAL_TROPHY_TIERS })}</span>
    <span style="font-family:var(--font-mono);color:var(--yellow);">${Math.round(
      (unlockedTotal / Math.max(1, TOTAL_TROPHY_TIERS)) * 100
    )}%</span>
  `;
  panel.appendChild(summary);

  TROPHY_TRACKS.forEach((track, idx) => {
    const val = track.progress(state);
    const claimedCount = (state.claimedTrophies && state.claimedTrophies[track.id]) || 0;
    const isMaxed = claimedCount >= track.tiers.length;
    const activeTierIdx = isMaxed ? track.tiers.length - 1 : claimedCount;
    const tier = track.tiers[activeTierIdx];
    const pct = Math.min(100, Math.round((val / Math.max(1, tier.target)) * 100));

    const rewardPack = tier.packReward ? PACK_BY_ID[tier.packReward] : null;
    const rewardPackName = rewardPack ? (lang === 'zh' ? rewardPack.nameZh : rewardPack.nameEn) : '';

    const card = document.createElement('div');
    card.className = `trophy-card ${isMaxed ? 'done' : ''}`;
    card.innerHTML = `
      <div class="trophy-head">
        <span class="trophy-idx">${String(idx + 1).padStart(2, '0')}</span>
        <div style="flex:1;min-width:0;">
          <strong style="font-size:13.5px;">${lang === 'zh' ? track.nameZh : track.nameEn}</strong>
          <div style="font-size:11.5px;color:var(--muted);">${lang === 'zh' ? track.descZh : track.descEn}</div>
          ${
            rewardPackName && !isMaxed
              ? `<div style="margin-top:4px;"><span class="pack-cat-badge cat-specialty">🎁 ${rewardPackName}</span></div>`
              : ''
          }
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <span class="stamp" style="${
            isMaxed ? 'background:var(--yellow);color:var(--ink);' : 'color:var(--ink);'
          }">
            ${isMaxed ? '✓ ' + t('trophies.completed') : t('trophies.tier', { cur: claimedCount + 1, max: track.tiers.length })}
          </span>
          <div style="font-family:var(--font-mono);font-size:10.5px;font-weight:800;color:var(--red);margin-top:3px;">
            ${isMaxed ? '✓' : t('trophies.reward', { exp: tier.exp })}
          </div>
        </div>
      </div>
      <div class="trophy-bar-track">
        <div class="trophy-bar-fill" style="width:${pct}%"></div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:10.5px;font-family:var(--font-mono);color:var(--muted);">
        <span>${val} / ${tier.target}</span>
        <span>${claimedCount} / ${track.tiers.length}</span>
      </div>
    `;
    panel.appendChild(card);
  });

  container.appendChild(panel);
}
