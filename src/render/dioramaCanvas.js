/**
 * High-DPR Concours Editorial Vehicle Illustration Renderer.
 * Draws atmospheric era skies, regional skylines, road perspective,
 * and 16 distinct side-profile vehicle silhouettes with paint finish,
 * glass sheen, wheel styles, liveries, and patina.
 */

import { ERA_MAP } from '../data/eras.js?v=0.3.2';
import { ORIGIN_MAP, SERVICE_REGION_MAP } from '../data/regions.js?v=0.3.2';
import { resolveCanvasBodyType } from '../data/models.js?v=0.3.2';

function shadeHex(hex, amount) {
  let c = (hex || '#5a636a').replace('#', '');
  if (c.length === 3) c = c.split('').map((ch) => ch + ch).join('');
  const num = parseInt(c, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 0xff) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (num & 0xff) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawSkyline(ctx, skylineType, bodyType, horizonY, w, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.42;

  if (bodyType === 'lemans') {
    // Grandstand & circuit floodlights
    ctx.fillRect(0, horizonY - 22, w * 0.45, 22);
    ctx.fillRect(w * 0.56, horizonY - 14, w * 0.44, 14);
    ctx.globalAlpha = 0.65;
    for (const lx of [w * 0.14, w * 0.36, w * 0.78]) {
      ctx.fillRect(lx - 2, horizonY - 56, 3, 56);
      ctx.fillRect(lx - 10, horizonY - 58, 18, 6);
    }
    ctx.restore();
    return;
  }

  switch (skylineType) {
    case 'route66': {
      // Desert mesas & utility poles
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(w * 0.08, horizonY - 34);
      ctx.lineTo(w * 0.24, horizonY - 34);
      ctx.lineTo(w * 0.31, horizonY);
      ctx.lineTo(w * 0.62, horizonY);
      ctx.lineTo(w * 0.70, horizonY - 46);
      ctx.lineTo(w * 0.88, horizonY - 46);
      ctx.lineTo(w * 0.96, horizonY);
      ctx.lineTo(w, horizonY);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'wangan': {
      // Mt Fuji silhouette + Tokyo skyline
      ctx.beginPath();
      ctx.moveTo(w * 0.05, horizonY);
      ctx.lineTo(w * 0.23, horizonY - 48);
      ctx.lineTo(w * 0.29, horizonY - 48);
      ctx.lineTo(w * 0.47, horizonY);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.52;
      const towers = [
        [0.54, 34, 18],
        [0.59, 52, 16],
        [0.65, 28, 20],
        [0.72, 60, 14],
        [0.78, 38, 22],
        [0.86, 48, 18],
        [0.92, 26, 20],
      ];
      for (const [rx, h, bw] of towers) {
        ctx.fillRect(w * rx, horizonY - h, bw, h);
      }
      break;
    }
    case 'tuscany': {
      // Rolling hills + cypress spires
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.quadraticCurveTo(w * 0.25, horizonY - 42, w * 0.55, horizonY - 10);
      ctx.quadraticCurveTo(w * 0.78, horizonY - 36, w, horizonY - 8);
      ctx.lineTo(w, horizonY);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.6;
      for (const cx of [0.16, 0.20, 0.74, 0.78, 0.81]) {
        ctx.beginPath();
        ctx.ellipse(w * cx, horizonY - 22, 4.5, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'paris': {
      // Haussmann roofs + Eiffel tip
      for (let i = 0; i < 8; i++) {
        const bx = (w / 8) * i;
        const bh = 20 + ((i * 11) % 22);
        ctx.fillRect(bx, horizonY - bh, w / 8 - 3, bh);
      }
      ctx.beginPath();
      ctx.moveTo(w * 0.76, horizonY);
      ctx.lineTo(w * 0.79, horizonY - 70);
      ctx.lineTo(w * 0.82, horizonY);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'shanghai':
    case 'seoul': {
      const blocks = [
        [0.06, 28, 22],
        [0.13, 45, 18],
        [0.20, 22, 24],
        [0.64, 38, 20],
        [0.71, 66, 16],
        [0.78, 50, 20],
        [0.86, 32, 22],
      ];
      for (const [rx, h, bw] of blocks) {
        ctx.fillRect(w * rx, horizonY - h, bw, h);
      }
      // Oriental Pearl spire / N Seoul Tower
      ctx.fillRect(w * 0.54, horizonY - 64, 3, 64);
      ctx.beginPath();
      ctx.arc(w * 0.555, horizonY - 40, 6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'autobahn':
    case 'nordic':
    case 'birch': {
      // Alpine / Nordic ridge + evergreen pines
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(w * 0.16, horizonY - 38);
      ctx.lineTo(w * 0.34, horizonY - 12);
      ctx.lineTo(w * 0.52, horizonY - 44);
      ctx.lineTo(w * 0.74, horizonY - 14);
      ctx.lineTo(w * 0.90, horizonY - 32);
      ctx.lineTo(w, horizonY - 8);
      ctx.lineTo(w, horizonY);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'desert_me': {
      // Rolling sand dunes + Gulf spire
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.quadraticCurveTo(w * 0.2, horizonY - 26, w * 0.45, horizonY - 8);
      ctx.quadraticCurveTo(w * 0.65, horizonY - 24, w, horizonY - 4);
      ctx.lineTo(w, horizonY);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(w * 0.78, horizonY);
      ctx.lineTo(w * 0.795, horizonY - 68);
      ctx.lineTo(w * 0.81, horizonY);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'savanna_af': {
      // Flat mesa + acacia tree silhouettes
      ctx.beginPath();
      ctx.moveTo(w * 0.04, horizonY);
      ctx.lineTo(w * 0.12, horizonY - 26);
      ctx.lineTo(w * 0.36, horizonY - 26);
      ctx.lineTo(w * 0.44, horizonY);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.6;
      for (const tx of [0.68, 0.84]) {
        ctx.fillRect(w * tx - 1.5, horizonY - 26, 3, 26);
        ctx.beginPath();
        ctx.ellipse(w * tx, horizonY - 28, 18, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'andes_la': {
      // Jagged Andean peaks + coastal palms
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(w * 0.14, horizonY - 44);
      ctx.lineTo(w * 0.28, horizonY - 18);
      ctx.lineTo(w * 0.44, horizonY - 52);
      ctx.lineTo(w * 0.62, horizonY - 12);
      ctx.lineTo(w * 0.8, horizonY - 34);
      ctx.lineTo(w, horizonY - 6);
      ctx.lineTo(w, horizonY);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'outback_oc': {
      // Uluru-style monolith on flat horizon
      ctx.beginPath();
      ctx.moveTo(w * 0.22, horizonY);
      ctx.lineTo(w * 0.27, horizonY - 30);
      ctx.lineTo(w * 0.56, horizonY - 32);
      ctx.lineTo(w * 0.62, horizonY);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'tropical_sea': {
      // Tropical city towers + harbor arch
      const seaTowers = [
        [0.08, 36, 16],
        [0.14, 52, 18],
        [0.21, 30, 14],
        [0.72, 46, 16],
        [0.79, 58, 18],
        [0.86, 34, 16],
      ];
      for (const [rx, th, bw] of seaTowers) {
        ctx.fillRect(w * rx, horizonY - th, bw, th);
      }
      break;
    }
    case 'steppe_ca': {
      // Wide Eurasian steppe + distant snow ridge
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(w * 0.22, horizonY - 18);
      ctx.lineTo(w * 0.46, horizonY - 34);
      ctx.lineTo(w * 0.68, horizonY - 20);
      ctx.lineTo(w * 0.88, horizonY - 28);
      ctx.lineTo(w, horizonY - 10);
      ctx.lineTo(w, horizonY);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default: {
      // Rolling British countryside + stone arch
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.quadraticCurveTo(w * 0.3, horizonY - 28, w * 0.6, horizonY - 8);
      ctx.quadraticCurveTo(w * 0.85, horizonY - 26, w, horizonY - 6);
      ctx.lineTo(w, horizonY);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function drawWheel(ctx, cx, cy, r, style, isWhitewall = false) {
  ctx.save();
  // Tire
  ctx.fillStyle = '#17191c';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  if (isWhitewall) {
    ctx.strokeStyle = '#efe6cf';
    ctx.lineWidth = Math.max(2, r * 0.19);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.74, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Rim
  const rimR = r * 0.58;
  ctx.fillStyle = style === 'gold' ? '#d4ad4e' : style === 'wire' ? '#d8d2c2' : '#cfd5da';
  ctx.beginPath();
  ctx.arc(cx, cy, rimR, 0, Math.PI * 2);
  ctx.fill();

  // Inner hub / spokes
  ctx.strokeStyle = '#2a2e33';
  ctx.lineWidth = Math.max(1.2, r * 0.08);
  const spokeCount = style === 'wire' ? 8 : style === 'aero' ? 6 : 5;
  for (let i = 0; i < spokeCount; i++) {
    const ang = (Math.PI * 2 * i) / spokeCount;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(ang) * rimR * 0.88, cy + Math.sin(ang) * rimR * 0.88);
    ctx.stroke();
  }

  ctx.fillStyle = style === 'gold' ? '#b38629' : '#899096';
  ctx.beginPath();
  ctx.arc(cx, cy, rimR * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Returns normalized body geometry paths in a 320x120 virtual coordinate box
 * where ground is y=104, vehicle faces RIGHT (+X).
 */
function getVehicleSpec(bodyType) {
  switch (bodyType) {
    case 'brass':
      return {
        wheels: [
          [72, 88, 22],
          [244, 88, 22],
        ],
        wheelStyle: 'wire',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad, trim) => {
          // Brass era open carriage / horseless chassis
          ctx.fillStyle = '#1b1d20';
          ctx.fillRect(58, 76, 198, 7);
          // Rear carriage tub & engine hood
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(54, 76);
          ctx.lineTo(60, 38);
          ctx.lineTo(132, 38);
          ctx.lineTo(138, 62);
          ctx.lineTo(186, 62);
          ctx.lineTo(192, 44);
          ctx.lineTo(246, 46);
          ctx.lineTo(252, 76);
          ctx.closePath();
          ctx.fill();
          // Brass radiator & carriage roof ribs
          ctx.fillStyle = '#d4aa4e';
          ctx.fillRect(245, 46, 8, 28);
          ctx.strokeStyle = '#d4aa4e';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(66, 38);
          ctx.lineTo(66, 16);
          ctx.lineTo(148, 16);
          ctx.lineTo(148, 62);
          ctx.stroke();
          // Windshield
          ctx.strokeStyle = '#d8e3eb';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(186, 62);
          ctx.lineTo(176, 30);
          ctx.stroke();
          // Brass headlamp
          ctx.fillStyle = '#f2ca63';
          ctx.beginPath();
          ctx.arc(255, 52, 6, 0, Math.PI * 2);
          ctx.fill();
        },
        headlight: [256, 52],
        taillight: [54, 62],
      };

    case 'prewar':
      return {
        wheels: [
          [78, 90, 19],
          [242, 90, 19],
        ],
        wheelStyle: 'wire',
        whitewall: true,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // Sweeping Art-Deco fenders & upright cabin
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(42, 82);
          ctx.quadraticCurveTo(46, 48, 86, 44);
          ctx.lineTo(106, 24);
          ctx.lineTo(180, 24);
          ctx.lineTo(196, 46);
          ctx.lineTo(260, 48);
          ctx.quadraticCurveTo(276, 54, 278, 82);
          ctx.closePath();
          ctx.fill();
          // Glass cabin
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(108, 44);
          ctx.lineTo(116, 28);
          ctx.lineTo(176, 28);
          ctx.lineTo(188, 44);
          ctx.closePath();
          ctx.fill();
          // Running board & pontoon fenders
          ctx.fillStyle = shadeHex('#2a2d32', 0);
          ctx.beginPath();
          ctx.arc(78, 90, 23, Math.PI, 0);
          ctx.lineTo(265, 90);
          ctx.arc(242, 90, 23, Math.PI, 0, true);
          ctx.fill();
          ctx.fillStyle = '#d6cfc0';
          ctx.fillRect(36, 78, 12, 6);
          ctx.fillRect(272, 78, 12, 6);
        },
        headlight: [272, 56],
        taillight: [43, 66],
      };

    case 'tailfin':
      return {
        wheels: [
          [82, 90, 17],
          [238, 90, 17],
        ],
        wheelStyle: 'standard',
        whitewall: true,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // Iconic 1950s tailfin cruiser
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(30, 82);
          ctx.lineTo(24, 42); // dramatic tailfin!
          ctx.lineTo(86, 52);
          ctx.lineTo(108, 32);
          ctx.lineTo(190, 32);
          ctx.lineTo(212, 50);
          ctx.lineTo(286, 54);
          ctx.quadraticCurveTo(294, 64, 290, 82);
          ctx.closePath();
          ctx.fill();
          // Wraparound glass
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(102, 50);
          ctx.lineTo(116, 35);
          ctx.lineTo(186, 35);
          ctx.lineTo(205, 50);
          ctx.closePath();
          ctx.fill();
          // Chrome beltline & bumpers
          ctx.fillStyle = '#e6e8ea';
          ctx.fillRect(34, 63, 252, 3);
          ctx.fillRect(22, 76, 16, 7);
          ctx.fillRect(280, 76, 16, 7);
        },
        headlight: [288, 60],
        taillight: [26, 52],
      };

    case 'muscle':
      return {
        wheels: [
          [80, 89, 18],
          [240, 89, 18],
        ],
        wheelStyle: 'standard',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // Long hood fastback muscle
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(38, 82);
          ctx.lineTo(42, 52);
          ctx.lineTo(86, 48);
          ctx.lineTo(130, 31);
          ctx.lineTo(186, 31);
          ctx.lineTo(208, 48);
          ctx.lineTo(282, 52);
          ctx.lineTo(286, 82);
          ctx.closePath();
          ctx.fill();
          // Hood scoop
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(216, 45, 32, 4);
          // Glass
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(100, 48);
          ctx.lineTo(134, 34);
          ctx.lineTo(182, 34);
          ctx.lineTo(202, 48);
          ctx.closePath();
          ctx.fill();
          // Chrome bumpers
          ctx.fillStyle = '#dfe3e6';
          ctx.fillRect(34, 75, 10, 7);
          ctx.fillRect(280, 75, 10, 7);
        },
        headlight: [284, 58],
        taillight: [39, 60],
      };

    case 'classic_gt':
      return {
        wheels: [
          [82, 90, 17],
          [238, 90, 17],
        ],
        wheelStyle: 'wire',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // Flowing sculpted 1960s grand tourer
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(40, 82);
          ctx.quadraticCurveTo(38, 56, 78, 52);
          ctx.quadraticCurveTo(106, 34, 154, 33);
          ctx.quadraticCurveTo(186, 34, 206, 52);
          ctx.quadraticCurveTo(268, 52, 286, 68);
          ctx.lineTo(284, 82);
          ctx.closePath();
          ctx.fill();
          // Tear-drop cabin glass
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(96, 52);
          ctx.quadraticCurveTo(124, 36, 156, 36);
          ctx.quadraticCurveTo(180, 36, 198, 52);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#e5e7e9';
          ctx.fillRect(36, 75, 10, 5);
          ctx.fillRect(278, 75, 10, 5);
        },
        headlight: [281, 64],
        taillight: [41, 65],
      };

    case 'wedge':
      return {
        wheels: [
          [82, 90, 17],
          [238, 90, 17],
        ],
        wheelStyle: 'standard',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // Sharp 70s/80s Italian wedge supercar
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(40, 82);
          ctx.lineTo(44, 52);
          ctx.lineTo(108, 48);
          ctx.lineTo(146, 33);
          ctx.lineTo(184, 33);
          ctx.lineTo(286, 66);
          ctx.lineTo(282, 82);
          ctx.closePath();
          ctx.fill();
          // Side intake
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath();
          ctx.moveTo(108, 56);
          ctx.lineTo(148, 56);
          ctx.lineTo(142, 74);
          ctx.lineTo(104, 74);
          ctx.closePath();
          ctx.fill();
          // Glass
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(132, 48);
          ctx.lineTo(150, 36);
          ctx.lineTo(182, 36);
          ctx.lineTo(214, 52);
          ctx.closePath();
          ctx.fill();
        },
        headlight: [282, 68],
        taillight: [42, 58],
      };

    case 'lemans':
      return {
        wheels: [
          [82, 90, 18],
          [240, 90, 18],
        ],
        wheelStyle: 'aero',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // Low-slung hypercar / Le Mans prototype + rear wing
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(38, 82);
          ctx.lineTo(44, 58);
          ctx.quadraticCurveTo(96, 48, 126, 33);
          ctx.quadraticCurveTo(166, 29, 198, 46);
          ctx.quadraticCurveTo(266, 50, 288, 72);
          ctx.lineTo(284, 82);
          ctx.closePath();
          ctx.fill();
          // Rear wing
          ctx.fillStyle = '#1b1d20';
          ctx.fillRect(36, 42, 26, 5);
          ctx.fillRect(46, 46, 4, 14);
          // Canopy glass
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(116, 48);
          ctx.quadraticCurveTo(148, 34, 178, 36);
          ctx.lineTo(202, 49);
          ctx.closePath();
          ctx.fill();
        },
        headlight: [283, 70],
        taillight: [40, 64],
      };

    case 'coupe':
      return {
        wheels: [
          [82, 90, 17],
          [238, 90, 17],
        ],
        wheelStyle: 'standard',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // JDM / Euro sports coupe
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(42, 82);
          ctx.lineTo(46, 54);
          ctx.lineTo(94, 50);
          ctx.lineTo(126, 33);
          ctx.lineTo(186, 33);
          ctx.lineTo(212, 50);
          ctx.lineTo(280, 56);
          ctx.lineTo(282, 82);
          ctx.closePath();
          ctx.fill();
          // Subtle ducktail / wing
          ctx.fillStyle = shadeHex('#1e2226', 0);
          ctx.fillRect(44, 48, 18, 4);
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(106, 50);
          ctx.lineTo(130, 36);
          ctx.lineTo(182, 36);
          ctx.lineTo(204, 50);
          ctx.closePath();
          ctx.fill();
        },
        headlight: [281, 61],
        taillight: [44, 59],
      };

    case 'sedan_box':
      return {
        wheels: [
          [82, 90, 17],
          [238, 90, 17],
        ],
        wheelStyle: 'standard',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // Crisp 3-box 70s/80s sedan
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(44, 82);
          ctx.lineTo(46, 52);
          ctx.lineTo(96, 50);
          ctx.lineTo(110, 30);
          ctx.lineTo(192, 30);
          ctx.lineTo(210, 50);
          ctx.lineTo(278, 53);
          ctx.lineTo(280, 82);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(102, 50);
          ctx.lineTo(114, 34);
          ctx.lineTo(188, 34);
          ctx.lineTo(202, 50);
          ctx.closePath();
          ctx.fill();
          // B-pillar
          ctx.fillStyle = '#1f2326';
          ctx.fillRect(150, 34, 4, 16);
          ctx.fillRect(40, 74, 10, 6);
          ctx.fillRect(274, 74, 10, 6);
        },
        headlight: [279, 59],
        taillight: [45, 58],
      };

    case 'sedan_modern':
    case 'ev_fastback':
      return {
        wheels: [
          [82, 90, 18],
          [238, 90, 18],
        ],
        wheelStyle: bodyType === 'ev_fastback' ? 'aero' : 'standard',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // Sleek aerodynamic fastback / modern sedan
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(40, 82);
          ctx.quadraticCurveTo(40, 54, 78, 48);
          ctx.quadraticCurveTo(118, 29, 168, 29);
          ctx.quadraticCurveTo(198, 30, 218, 48);
          ctx.quadraticCurveTo(270, 50, 286, 68);
          ctx.lineTo(284, 82);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(96, 48);
          ctx.quadraticCurveTo(130, 32, 168, 33);
          ctx.quadraticCurveTo(194, 34, 212, 48);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#1e2226';
          ctx.fillRect(152, 33, 4, 15);
        },
        headlight: [282, 65],
        taillight: [42, 60],
      };

    case 'hatch':
      return {
        wheels: [
          [86, 90, 16],
          [230, 90, 16],
        ],
        wheelStyle: 'standard',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // Compact hot-hatch silhouette
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(54, 82);
          ctx.lineTo(62, 48);
          ctx.lineTo(80, 28);
          ctx.lineTo(176, 28);
          ctx.lineTo(202, 48);
          ctx.lineTo(266, 54);
          ctx.lineTo(268, 82);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(74, 48);
          ctx.lineTo(86, 32);
          ctx.lineTo(172, 32);
          ctx.lineTo(194, 48);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#1b1d20';
          ctx.fillRect(132, 32, 4, 16);
        },
        headlight: [267, 60],
        taillight: [56, 58],
      };

    case 'kei':
      return {
        wheels: [
          [92, 91, 14],
          [222, 91, 14],
        ],
        wheelStyle: 'steelie',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // Tall boxy adorable kei / microcar
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(68, 84);
          ctx.lineTo(72, 26);
          ctx.lineTo(188, 26);
          ctx.lineTo(212, 48);
          ctx.lineTo(248, 52);
          ctx.lineTo(250, 84);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(80, 48);
          ctx.lineTo(82, 31);
          ctx.lineTo(184, 31);
          ctx.lineTo(204, 48);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#1e2226';
          ctx.fillRect(134, 31, 4, 17);
        },
        headlight: [249, 60],
        taillight: [69, 60],
      };

    case 'offroad':
      return {
        wheels: [
          [84, 89, 20],
          [236, 89, 20],
        ],
        wheelStyle: 'steelie',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // Rugged boxy 4x4 with spare tire on back
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(48, 78);
          ctx.lineTo(52, 24);
          ctx.lineTo(184, 24);
          ctx.lineTo(202, 44);
          ctx.lineTo(272, 46);
          ctx.lineTo(274, 78);
          ctx.closePath();
          ctx.fill();
          // Rear-mounted spare wheel
          ctx.fillStyle = '#1b1d20';
          ctx.fillRect(36, 40, 12, 32);
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(60, 46);
          ctx.lineTo(62, 29);
          ctx.lineTo(180, 29);
          ctx.lineTo(194, 46);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#1b1d20';
          ctx.fillRect(122, 29, 5, 17);
        },
        headlight: [273, 55],
        taillight: [49, 58],
      };

    case 'pickup':
      return {
        wheels: [
          [82, 89, 19],
          [238, 89, 19],
        ],
        wheelStyle: 'steelie',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad) => {
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(38, 80);
          ctx.lineTo(40, 50);
          ctx.lineTo(132, 50);
          ctx.lineTo(136, 26);
          ctx.lineTo(198, 26);
          ctx.lineTo(214, 46);
          ctx.lineTo(280, 48);
          ctx.lineTo(282, 80);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(142, 48);
          ctx.lineTo(144, 31);
          ctx.lineTo(194, 31);
          ctx.lineTo(207, 48);
          ctx.closePath();
          ctx.fill();
        },
        headlight: [281, 56],
        taillight: [39, 58],
      };

    case 'van':
    default:
      return {
        wheels: [
          [84, 90, 17],
          [238, 90, 17],
        ],
        wheelStyle: 'steelie',
        whitewall: false,
        drawBody: (ctx, paintGrad, glassGrad) => {
          // Classic cab-over / MPV silhouette
          ctx.fillStyle = paintGrad;
          ctx.beginPath();
          ctx.moveTo(50, 82);
          ctx.lineTo(54, 24);
          ctx.lineTo(246, 24);
          ctx.quadraticCurveTo(268, 28, 272, 54);
          ctx.lineTo(274, 82);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = glassGrad;
          ctx.beginPath();
          ctx.moveTo(64, 48);
          ctx.lineTo(66, 30);
          ctx.lineTo(242, 30);
          ctx.lineTo(260, 48);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = '#1e2226';
          ctx.fillRect(118, 30, 4, 18);
          ctx.fillRect(184, 30, 4, 18);
        },
        headlight: [272, 62],
        taillight: [52, 62],
      };
  }
}

export function renderCarDiorama(canvas, card, options = {}) {
  if (!canvas || !card) return;
  const compact = Boolean(options.compact);
  const w = options.width || (compact ? 260 : 520);
  const h = options.height || (compact ? 136 : 250);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const era = ERA_MAP[card.eraId] || ERA_MAP.modern;
  const originObj = ORIGIN_MAP[card.origin || card.country] || ORIGIN_MAP.DE;
  const serviceObj = card.serviceRegion ? SERVICE_REGION_MAP[card.serviceRegion] : null;
  const skylineType = (serviceObj && serviceObj.skylineType) || originObj.skylineType || 'autobahn';
  const pal = era.palette;

  // 1. Atmospheric Sky Gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(0.55, pal.skyMid);
  skyGrad.addColorStop(1, pal.skyBot);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Sun / Moon orb
  const sunX = w * 0.78;
  const sunY = h * 0.28;
  const sunR = compact ? 16 : 30;
  ctx.save();
  ctx.globalAlpha = 0.72;
  ctx.fillStyle = pal.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Horizon & Regional Skyline
  const horizonY = Math.round(h * 0.66);
  const resolvedBodyType = resolveCanvasBodyType(card.bodyStyle || card.bodyType);
  drawSkyline(ctx, skylineType, resolvedBodyType, horizonY, w, pal.horizon);

  // 3. Road / Studio Platform
  const roadGrad = ctx.createLinearGradient(0, horizonY, 0, h);
  roadGrad.addColorStop(0, pal.road);
  roadGrad.addColorStop(1, '#191c20');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, horizonY, w, h - horizonY);

  // Horizon guardrail / shoulder line
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(0, horizonY, w, 1.5);

  // Dashed highway lane markings
  ctx.save();
  ctx.fillStyle = 'rgba(244, 224, 178, 0.36)';
  const dashY = Math.round(horizonY + (h - horizonY) * 0.56);
  const dashW = compact ? 18 : 34;
  const dashGap = compact ? 14 : 26;
  for (let x = -10; x < w; x += dashW + dashGap) {
    ctx.fillRect(x, dashY, dashW, compact ? 1.5 : 2.5);
  }
  ctx.restore();

  // 4. Vehicle Illustration (scaled inside 320x120 virtual box)
  const spec = getVehicleSpec(resolvedBodyType);
  const carScale = compact ? (w / 345) * 0.74 : (w / 355) * 0.70;
  const carW = 320 * carScale;
  const carH = 120 * carScale;
  const carX = (w - carW) / 2;
  const carY = horizonY + (h - horizonY) * 0.58 - 104 * carScale;

  ctx.save();
  ctx.translate(carX, carY);
  ctx.scale(carScale, carScale);

  // Soft ground shadow
  const shGrad = ctx.createRadialGradient(160, 107, 10, 160, 107, 128);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.62)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(160, 107, 132, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body paint gradient
  const baseColor = (card.paint && card.paint.hex) || '#2f455c';
  const paintGrad = ctx.createLinearGradient(0, 26, 0, 86);
  paintGrad.addColorStop(0, shadeHex(baseColor, 42));
  paintGrad.addColorStop(0.45, baseColor);
  paintGrad.addColorStop(1, shadeHex(baseColor, -36));

  const glassGrad = ctx.createLinearGradient(110, 28, 200, 52);
  glassGrad.addColorStop(0, '#c8dce8');
  glassGrad.addColorStop(0.45, '#59748a');
  glassGrad.addColorStop(1, '#2a3947');

  // Headlight glow cone
  if (spec.headlight) {
    const [hx, hy] = spec.headlight;
    const beamGrad = ctx.createLinearGradient(hx, hy, hx + 64, hy + 10);
    beamGrad.addColorStop(0, 'rgba(255, 240, 185, 0.58)');
    beamGrad.addColorStop(1, 'rgba(255, 240, 185, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(hx, hy - 3);
    ctx.lineTo(hx + 66, hy - 14);
    ctx.lineTo(hx + 66, hy + 22);
    ctx.lineTo(hx, hy + 4);
    ctx.closePath();
    ctx.fill();
  }

  spec.drawBody(ctx, paintGrad, glassGrad);

  // Liveries
  const livery = (card.paint && card.paint.livery) || 'none';
  if (livery === 'stripe') {
    ctx.fillStyle = 'rgba(248, 245, 236, 0.85)';
    ctx.fillRect(62, 61, 204, 5);
  } else if (livery === 'panda') {
    ctx.fillStyle = '#1a1c1f';
    ctx.fillRect(46, 68, 232, 13);
  } else if (livery === 'martini') {
    ctx.fillStyle = '#1b479e';
    ctx.fillRect(58, 60, 208, 3);
    ctx.fillStyle = '#c92828';
    ctx.fillRect(58, 63, 208, 2.5);
  } else if (livery === 'renown') {
    ctx.fillStyle = '#25703e';
    ctx.fillRect(72, 58, 120, 12);
  } else if (livery === 'roundel') {
    ctx.fillStyle = '#f5f2e8';
    ctx.beginPath();
    ctx.arc(160, 65, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d2024';
    ctx.font = 'bold 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1', 160, 65.5);
  }

  // Headlight & taillight dots
  if (spec.headlight) {
    ctx.fillStyle = '#fff5cf';
    ctx.beginPath();
    ctx.arc(spec.headlight[0], spec.headlight[1], 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (spec.taillight) {
    ctx.fillStyle = '#e0312b';
    ctx.beginPath();
    ctx.arc(spec.taillight[0], spec.taillight[1], 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Patina speckles for barn finds / weathered cars
  const patina = (card.paint && card.paint.patinaLevel) || 0;
  if (patina > 0.35) {
    ctx.fillStyle = 'rgba(138, 92, 48, 0.36)';
    for (let i = 0; i < Math.round(patina * 24); i++) {
      const px = 58 + ((i * 37 + (card.seed % 19)) % 205);
      const py = 50 + ((i * 23) % 28);
      ctx.fillRect(px, py, 4, 2);
    }
  }

  // Wheels
  const wheelStyle = livery === 'gold_wheels' ? 'gold' : spec.wheelStyle;
  for (const [wx, wy, wr] of spec.wheels) {
    drawWheel(ctx, wx, wy, wr, wheelStyle, spec.whitewall);
  }

  ctx.restore();

  // 5. Editorial Framing & Top Serial Overlay
  if (!compact && options.overlay !== false) {
    ctx.save();
    // Subtle top gradient for crisp serial legibility
    const topVignette = ctx.createLinearGradient(0, 0, 0, 44);
    topVignette.addColorStop(0, 'rgba(15, 18, 22, 0.45)');
    topVignette.addColorStop(1, 'rgba(15, 18, 22, 0)');
    ctx.fillStyle = topVignette;
    ctx.fillRect(0, 0, w, 44);

    // Serial pill top-right
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const serialStr = card.serialText || '';
    const metrics = ctx.measureText(serialStr);
    const pillW = metrics.width + 18;
    ctx.fillStyle = 'rgba(23, 27, 30, 0.72)';
    ctx.beginPath();
    const rx = w - pillW - 12;
    const ry = 11;
    const rw = pillW;
    const rh = 22;
    const rr = 6;
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(rx, ry, rw, rh, rr);
    } else {
      ctx.moveTo(rx + rr, ry);
      ctx.arcTo(rx + rw, ry, rx + rw, ry + rh, rr);
      ctx.arcTo(rx + rw, ry + rh, rx, ry + rh, rr);
      ctx.arcTo(rx, ry + rh, rx, ry, rr);
      ctx.arcTo(rx, ry, rx + rw, ry, rr);
      ctx.closePath();
    }
    ctx.fill();
    ctx.strokeStyle = 'rgba(200, 155, 84, 0.45)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#f3e2be';
    ctx.fillText(serialStr, w - 21, 22.5);

    // Subtle inset monograph border
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
    ctx.restore();
  }
}
