/**
 * Interactive 6-axis Automotive Stats Hexagon Radar SVG.
 */

import { getStatRarity } from '../engine/rankMath.js?v=0.3.2';

const AXES = [
  { key: 'speed', angle: -Math.PI / 2 },
  { key: 'handling', angle: -Math.PI / 6 },
  { key: 'reliability', angle: Math.PI / 6 },
  { key: 'comfort', angle: Math.PI / 2 },
  { key: 'design', angle: (5 * Math.PI) / 6 },
  { key: 'heritage', angle: (-5 * Math.PI) / 6 },
];

const RARITY_STROKE = {
  N: '#4a4a4a',
  R: '#1B4D9E',
  SR: '#D92B1E',
  SSR: '#9a6b16',
  UR: '#7b5cff',
};

const RARITY_FILL = {
  N: 'rgba(74, 74, 74, 0.22)',
  R: 'rgba(27, 77, 158, 0.25)',
  SR: 'rgba(217, 43, 30, 0.25)',
  SSR: 'rgba(242, 183, 5, 0.35)',
  UR: 'rgba(255, 63, 164, 0.25)',
};

export function createRadarWidget(card, t, onAxisClick) {
  const wrap = document.createElement('div');
  wrap.className = 'radar-wrap';

  const size = 216;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 74;
  const maxVal = 160;

  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('class', 'radar-svg');

  // Concentric reference hexagons (25%, 50%, 75%, 100%)
  for (const frac of [0.25, 0.5, 0.75, 1]) {
    const poly = document.createElementNS(svgNS, 'polygon');
    const pts = AXES.map((a) => {
      const r = maxR * frac;
      return `${(cx + Math.cos(a.angle) * r).toFixed(1)},${(cy + Math.sin(a.angle) * r).toFixed(1)}`;
    }).join(' ');
    poly.setAttribute('points', pts);
    poly.setAttribute('class', 'radar-grid');
    svg.appendChild(poly);
  }

  // Axis spokes
  for (const a of AXES) {
    const line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', cx);
    line.setAttribute('y1', cy);
    line.setAttribute('x2', (cx + Math.cos(a.angle) * maxR).toFixed(1));
    line.setAttribute('y2', (cy + Math.sin(a.angle) * maxR).toFixed(1));
    line.setAttribute('class', 'radar-spoke');
    svg.appendChild(line);
  }

  // Stat polygon
  const targetPts = AXES.map((a) => {
    const val = Math.min(maxVal, Math.max(8, card.stats[a.key] || 10));
    const r = (val / maxVal) * maxR;
    return [cx + Math.cos(a.angle) * r, cy + Math.sin(a.angle) * r];
  });

  const dataPoly = document.createElementNS(svgNS, 'polygon');
  const centerPts = AXES.map(() => `${cx},${cy}`).join(' ');
  const finalPts = targetPts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  dataPoly.setAttribute('points', centerPts);
  dataPoly.setAttribute('fill', RARITY_FILL[card.rarity] || RARITY_FILL.N);
  dataPoly.setAttribute('stroke', RARITY_STROKE[card.rarity] || RARITY_STROKE.N);
  dataPoly.setAttribute('stroke-width', '2.2');
  dataPoly.setAttribute('stroke-linejoin', 'round');
  dataPoly.setAttribute('class', 'radar-poly');
  svg.appendChild(dataPoly);

  // Vertex dots
  const dots = targetPts.map(([x, y]) => {
    const c = document.createElementNS(svgNS, 'circle');
    c.setAttribute('cx', cx);
    c.setAttribute('cy', cy);
    c.setAttribute('r', '3.2');
    c.setAttribute('fill', RARITY_STROKE[card.rarity] || RARITY_STROKE.N);
    c.setAttribute('class', 'radar-dot');
    svg.appendChild(c);
    return { el: c, x, y };
  });

  // Smooth synchronized easeOutCubic polygon + vertex expansion (stops cleanly when done)
  const reducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  if (reducedMotion) {
    dataPoly.setAttribute('points', finalPts);
    dots.forEach((d) => {
      d.el.setAttribute('cx', d.x.toFixed(1));
      d.el.setAttribute('cy', d.y.toFixed(1));
    });
  } else {
    const startTs = performance.now();
    const duration = 380;
    const animateRadar = (now) => {
      if (!wrap.isConnected) return;
      const tNorm = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - tNorm, 3);
      const curPts = targetPts
        .map(([tx, ty]) => {
          const px = cx + (tx - cx) * eased;
          const py = cy + (ty - cy) * eased;
          return `${px.toFixed(1)},${py.toFixed(1)}`;
        })
        .join(' ');
      dataPoly.setAttribute('points', curPts);
      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        d.el.setAttribute('cx', (cx + (d.x - cx) * eased).toFixed(1));
        d.el.setAttribute('cy', (cy + (d.y - cy) * eased).toFixed(1));
      }
      if (tNorm < 1) {
        requestAnimationFrame(animateRadar);
      }
    };
    requestAnimationFrame(animateRadar);
  }

  wrap.appendChild(svg);

  // Interactive clickable stat buttons around hexagon
  const positions = [
    { key: 'speed', cls: 'pos-top' },
    { key: 'handling', cls: 'pos-tr' },
    { key: 'reliability', cls: 'pos-br' },
    { key: 'comfort', cls: 'pos-bot' },
    { key: 'design', cls: 'pos-bl' },
    { key: 'heritage', cls: 'pos-tl' },
  ];

  for (const pos of positions) {
    const val = card.stats[pos.key];
    const statRarity = getStatRarity(val);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `radar-stat-btn ${pos.cls}`;
    btn.innerHTML = `
      <span class="radar-stat-name">${t(`stats.${pos.key}`)}</span>
      <span class="radar-stat-val">
        <strong>${val}</strong>
        ${statRarity ? `<em class="mini-r r-${statRarity}">${statRarity}</em>` : ''}
      </span>
    `;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (onAxisClick) onAxisClick(pos.key);
    });
    wrap.appendChild(btn);
  }

  return wrap;
}
