/**
 * High-resolution 1980-90s Retro Magazine Cover Poster Exporter (760 x 1080).
 * Square print geometry only (fillRect / strokeRect).
 */

import { isArtworkEnabled, resolveCarAsset, resolveEraBackground } from '../data/assets.js?v=0.3.2';
import { renderCarDiorama } from './dioramaCanvas.js?v=0.3.2';

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = url;
  });
}

async function renderPosterScene(card, width, height) {
  const bg = resolveEraBackground(card);
  const carAsset = resolveCarAsset(card);
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');

  if (isArtworkEnabled() && bg.url && carAsset && carAsset.url) {
    try {
      const [bgImg, carImg] = await Promise.all([loadImage(bg.url), loadImage(carAsset.url)]);

      // 1. Bottom-anchored cover crop for era street background
      const targetRatio = width / height;
      const srcRatio = bgImg.naturalWidth / Math.max(1, bgImg.naturalHeight);
      let sx = 0;
      let sy = 0;
      let sw = bgImg.naturalWidth;
      let sh = bgImg.naturalHeight;
      if (srcRatio < targetRatio) {
        sh = sw / targetRatio;
        sy = Math.max(0, bgImg.naturalHeight - sh);
      } else if (srcRatio > targetRatio) {
        sw = sh * targetRatio;
        sx = Math.max(0, (bgImg.naturalWidth - sw) / 2);
      }
      ctx.drawImage(bgImg, sx, sy, sw, sh, 0, 0, width, height);

      // 2. Elliptical ground shadow
      ctx.save();
      ctx.translate(width * 0.5, height * 0.915);
      ctx.scale(1, 0.16);
      const shadowGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, width * 0.255);
      shadowGrad.addColorStop(0, bg.isDark ? 'rgba(6, 8, 12, 0.78)' : 'rgba(10, 12, 16, 0.62)');
      shadowGrad.addColorStop(0.55, bg.isDark ? 'rgba(6, 8, 12, 0.40)' : 'rgba(10, 12, 16, 0.28)');
      shadowGrad.addColorStop(1, 'rgba(10, 12, 16, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.arc(0, 0, width * 0.255, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Compute car placement first so nighttime headlights stay anchored to the car nose
      const drawW = width * 0.59;
      const drawH = drawW * (carImg.naturalHeight / Math.max(1, carImg.naturalWidth));
      const drawX = (width - drawW) / 2;
      const drawY = height * 0.975 - drawH;
      const headlightX = drawX + drawW * 0.085;
      const headlightY = drawY + drawH * 0.68;

      // 3. Nighttime left-forward headlight cone
      if (bg.isDark) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const coneR = width * 0.14;
        const coneGrad = ctx.createRadialGradient(
          headlightX,
          headlightY + drawH * 0.08,
          3,
          headlightX - width * 0.08,
          headlightY + drawH * 0.1,
          coneR
        );
        coneGrad.addColorStop(0, 'rgba(255, 240, 196, 0.6)');
        coneGrad.addColorStop(0.42, 'rgba(255, 196, 98, 0.28)');
        coneGrad.addColorStop(1, 'rgba(255, 174, 72, 0)');
        ctx.fillStyle = coneGrad;
        ctx.fillRect(
          Math.max(0, headlightX - coneR * 1.4),
          headlightY - drawH * 0.1,
          coneR * 1.6,
          height - (headlightY - drawH * 0.1)
        );
        ctx.restore();
      }

      // 4. Car centered horizontally, bottom-aligned to road baseline (~59% width)
      ctx.save();
      if (bg.isDark) {
        ctx.filter = 'brightness(0.86) contrast(1.06)';
      }
      ctx.drawImage(carImg, drawX, drawY, drawW, drawH);
      ctx.restore();

      // 5. Nighttime left headlamp bloom
      if (bg.isDark) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const gr = width * 0.068;
        const glowGrad = ctx.createRadialGradient(headlightX, headlightY, 2, headlightX, headlightY, gr);
        glowGrad.addColorStop(0, 'rgba(255, 252, 232, 0.92)');
        glowGrad.addColorStop(0.38, 'rgba(255, 214, 130, 0.52)');
        glowGrad.addColorStop(1, 'rgba(255, 174, 66, 0)');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(headlightX, headlightY, gr, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      return out;
    } catch (_e) {
      // Fall back to Canvas diorama below
    }
  }

  renderCarDiorama(out, card, { width, height, compact: false, overlay: false });
  return out;
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const tokens = String(text).match(/[A-Za-z0-9_./'-]+|\s+|./gu) || [];
  let line = '';
  let currY = y;
  const flushLongToken = (token) => {
    let rest = token;
    while (ctx.measureText(rest).width > maxW && rest.length > 1) {
      let splitAt = rest.length - 1;
      while (splitAt > 1 && ctx.measureText(rest.slice(0, splitAt)).width > maxW) {
        splitAt -= 1;
      }
      ctx.fillText(rest.slice(0, splitAt), x, currY);
      currY += lineH;
      rest = rest.slice(splitAt);
    }
    return rest;
  };
  for (const token of tokens) {
    const isSpace = /^\s+$/.test(token);
    if (!line && isSpace) continue;
    const test = line + token;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line.trimEnd(), x, currY);
      currY += lineH;
      line = isSpace ? '' : flushLongToken(token);
    } else if (!line && ctx.measureText(token).width > maxW) {
      line = flushLongToken(token);
    } else {
      line = test;
    }
  }
  if (line.trimEnd()) ctx.fillText(line.trimEnd(), x, currY);
  return currY + lineH;
}

function drawRarityStamp(ctx, rarity, x, y, w, h) {
  ctx.save();
  if (rarity === 'SSR') {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#9a6b16');
    g.addColorStop(0.5, '#f2d27a');
    g.addColorStop(1, '#b8862b');
    ctx.fillStyle = g;
  } else if (rarity === 'UR') {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#ff3fa4');
    g.addColorStop(0.35, '#ffe600');
    g.addColorStop(0.7, '#29e3ff');
    g.addColorStop(1, '#7b5cff');
    ctx.fillStyle = g;
  } else {
    ctx.fillStyle = { N: '#4a4a4a', R: '#1B4D9E', SR: '#D92B1E' }[rarity] || '#4a4a4a';
  }
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);

  ctx.fillStyle = rarity === 'SSR' || rarity === 'UR' ? '#141414' : '#ffffff';
  ctx.font = 'bold 20px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rarity, x + w / 2, y + h / 2 + 1);
  ctx.restore();
}

function drawBarcode(ctx, shareCode, x, y, w, h) {
  ctx.save();
  let curX = x;
  let i = 0;
  while (curX < x + w) {
    const code = shareCode.charCodeAt(i % shareCode.length);
    const barW = (code % 3) + 1.5;
    const gap = ((code >> 2) % 3) + 1.5;
    if (curX + barW > x + w) break;
    ctx.fillStyle = '#141414';
    ctx.fillRect(curX, y, barW, h);
    curX += barW + gap;
    i++;
  }
  ctx.restore();
}

export async function downloadCardPoster(card, lang, t) {
  const W = 760;
  const H = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. Print Paper & Subtle Halftone Dots
  ctx.fillStyle = '#F3EFE6';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(20, 20, 20, 0.045)';
  for (let y = 12; y < H; y += 12) {
    for (let x = 12; x < W; x += 12) {
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  // 2. 6px Black Outer Frame
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 6;
  ctx.strokeRect(18, 18, W - 36, H - 36);

  // 3. Top Masthead Black Band
  ctx.fillStyle = '#141414';
  ctx.fillRect(18, 18, W - 36, 62);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 italic 26px "Arial Black", "Helvetica Neue", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(t('masthead.brand'), 38, 49);
  const brandW = ctx.measureText(t('masthead.brand')).width;

  ctx.fillStyle = '#D92B1E';
  ctx.fillText(' // 3B', 38 + brandW, 49);

  // Right Red Issue Block
  ctx.fillStyle = '#D92B1E';
  ctx.fillRect(W - 210, 18, 192, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(t('masthead.issue', { n: card.year }), W - 114, 49);

  // 4. Framed Diorama (676 x 312)
  const dioCanvas = await renderPosterScene(card, 676, 312);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(38, 96, 684, 320);
  ctx.drawImage(dioCanvas, 42, 100, 676, 312);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 3;
  ctx.strokeRect(42, 100, 676, 312);

  // Overprint tags top-left (Year + Dual Geo)
  const geoTag = `${card.origin || card.country} → ${card.serviceRegion || card.country}`;
  ctx.font = 'bold 14px "Courier New", monospace';
  const geoW = Math.max(82, ctx.measureText(geoTag).width + 20);
  ctx.fillStyle = '#141414';
  ctx.fillRect(54, 112, 66, 26);
  ctx.fillRect(126, 112, geoW, 26);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(54, 112, 66, 26);
  ctx.strokeRect(126, 112, geoW, 26);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(String(card.year), 87, 126);
  ctx.fillText(geoTag, 126 + geoW / 2, 126);

  // 5. Title Row: Rarity Stamp + Car Name + Black Score Block
  drawRarityStamp(ctx, card.rarity, 42, 434, 68, 38);

  const carTitle = lang === 'zh' ? card.nameZh : card.nameEn;
  ctx.fillStyle = '#141414';
  ctx.font = '900 28px "Arial Black", "PingFang SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(carTitle, 122, 454, 496);

  ctx.fillStyle = '#141414';
  ctx.fillRect(630, 430, 88, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(card.overallScore), 674, 449);
  ctx.fillStyle = '#F2B705';
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.fillText('PTS', 674, 468);

  // 6. Spec Rows (Ruled)
  const originName = lang === 'zh' ? (card.originNameZh || card.countryNameZh) : (card.originNameEn || card.countryNameEn);
  const serviceName = lang === 'zh' ? (card.serviceRegionNameZh || originName) : (card.serviceRegionNameEn || originName);
  const eraName = lang === 'zh' ? card.eraNameZh : card.eraNameEn;
  const factory = lang === 'zh' ? card.factoryZh : card.factoryEn;
  const engine = lang === 'zh' ? card.engineZh : card.engineEn;
  const geoLine =
    lang === 'zh'
      ? `制造: ${originName} (${factory}) ➔ 服役: ${serviceName}`
      : `MFG: ${originName} (${factory}) ➔ ROAD: ${serviceName}`;

  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, 490);
  ctx.lineTo(718, 490);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#141414';
  ctx.font = 'bold 15px "Courier New", "PingFang SC", monospace';
  ctx.fillText(`${card.make} · ${card.year} · ${geoLine}`, 42, 514, 676);
  ctx.fillText(
    `${eraName} · ${engine} · ${(card.kmAtDraw / 1000).toFixed(1)}k km`,
    42,
    540,
    676
  );

  // Story
  ctx.fillStyle = '#FBF8F1';
  ctx.fillRect(42, 562, 676, 86);
  ctx.fillStyle = '#D92B1E';
  ctx.fillRect(42, 562, 6, 86);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(42, 562, 676, 86);

  ctx.fillStyle = '#141414';
  ctx.font = 'italic 17px Georgia, "PingFang SC", serif';
  const story = lang === 'zh' ? card.storyZh : card.storyEn;
  wrapText(ctx, `“${story}”`, 60, 594, 642, 26);

  // 7. 6 Stats as 2x3 Table Cells with Red Bars
  const statKeys = ['speed', 'handling', 'reliability', 'comfort', 'design', 'heritage'];
  statKeys.forEach((k, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = 42 + col * 344;
    const by = 666 + row * 62;
    const bw = 332;
    const bh = 52;

    ctx.fillStyle = '#FBF8F1';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, bh);

    ctx.fillStyle = '#141414';
    ctx.font = 'bold 15px "Courier New", "PingFang SC", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(t(`stats.${k}`), bx + 12, by + 20);

    ctx.textAlign = 'right';
    ctx.font = '900 19px "Arial Black", sans-serif';
    ctx.fillText(String(card.stats[k]), bx + bw - 12, by + 20);

    // Thin red progress bar
    ctx.fillStyle = '#EAE4D6';
    ctx.fillRect(bx + 12, by + 36, bw - 24, 6);
    ctx.fillStyle = '#D92B1E';
    const frac = Math.max(0.05, Math.min(1, card.stats[k] / 160));
    ctx.fillRect(bx + 12, by + 36, Math.round((bw - 24) * frac), 6);
  });

  // 8. Rectangular Trait Stickers
  ctx.textAlign = 'left';
  ctx.fillStyle = '#141414';
  ctx.font = 'bold 14px "Courier New", "PingFang SC", monospace';
  ctx.fillText(t('card.traits'), 42, 872);

  let tx = 42;
  let ty = 890;
  for (const tr of card.traits.slice(0, 6)) {
    const label = `${tr.rarity} | ${lang === 'zh' ? tr.nameZh : tr.nameEn}`;
    ctx.font = 'bold 14px "PingFang SC", sans-serif';
    const bw = ctx.measureText(label).width + 20;
    if (tx + bw > 718) {
      tx = 42;
      ty += 36;
    }
    ctx.fillStyle = '#FBF8F1';
    ctx.fillRect(tx, ty, bw, 28);
    ctx.strokeStyle = '#141414';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tx, ty, bw, 28);
    ctx.fillStyle = '#141414';
    ctx.fillText(label, tx + 10, ty + 15);
    tx += bw + 10;
  }

  // 9. Hazard Stripe Band + Bottom Barcode Strip
  for (let hx = 18; hx < W - 18; hx += 24) {
    ctx.fillStyle = ((hx / 24) | 0) % 2 === 0 ? '#141414' : '#F2B705';
    ctx.fillRect(hx, H - 104, Math.min(24, W - 18 - hx), 12);
  }

  ctx.fillStyle = '#FBF8F1';
  ctx.fillRect(18, H - 92, W - 36, 74);
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, H - 92, W - 36, 74);

  drawBarcode(ctx, card.shareCode, 38, H - 76, 160, 42);

  ctx.fillStyle = '#141414';
  ctx.font = 'bold 16px "Courier New", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(card.serialText, W - 38, H - 64);
  ctx.fillStyle = '#D92B1E';
  ctx.font = 'bold 18px "Courier New", monospace';
  ctx.fillText(card.shareCode, W - 38, H - 40);

  const link = document.createElement('a');
  link.download = `3BC-${card.year}-${card.id}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
