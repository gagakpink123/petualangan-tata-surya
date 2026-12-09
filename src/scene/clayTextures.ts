import * as THREE from 'three';

export interface PlanetTexturePair {
  colorMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createClayBeadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(48, 44, 6, 64, 64, 58);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.62, 'rgba(232, 234, 246, 0.96)');
  grad.addColorStop(0.92, 'rgba(155, 165, 200, 0.95)');
  grad.addColorStop(1.0, 'rgba(155, 165, 200, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createClayStarTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  const cx = 64;
  const cy = 64;
  const spikes = 5;
  const outerR = 54;
  const innerR = 26;
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / spikes - Math.PI / 2;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function applyClaySculptDetail(
  ctx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D,
  w: number,
  h: number
): void {
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 3 + Math.random() * 12;
    bCtx.fillStyle =
      i % 2 === 0 ? 'rgba(235, 235, 235, 0.34)' : 'rgba(35, 35, 35, 0.34)';
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();

    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'rgba(18, 10, 6, 0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  bCtx.strokeStyle = 'rgba(242, 242, 242, 0.30)';
  bCtx.lineWidth = 3.0;
  for (let i = 0; i < 36; i++) {
    const sx = Math.random() * w;
    const sy = Math.random() * h;
    bCtx.beginPath();
    bCtx.arc(sx, sy, 12 + Math.random() * 18, 0.2, 1.9);
    bCtx.stroke();
  }
}

export function createPlanetTextures(
  id: string,
  baseColor: string
): PlanetTexturePair {
  const w = 512;
  const h = 256;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = w;
  cCanvas.height = h;
  const ctx = cCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  if (id === 'sun') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#ea580c');
    grad.addColorStop(0.5, '#f59e0b');
    grad.addColorStop(1, '#d97706');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 85; i++) {
      const x = Math.random() * w;
      const y = 14 + Math.random() * (h - 28);
      const r = 7 + Math.random() * 14;
      ctx.fillStyle =
        i % 3 === 0 ? '#fbbf24' : i % 3 === 1 ? '#f97316' : '#ea580c';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = i % 2 === 0 ? '#dadada' : '#585858';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    const sunspots = [
      { x: 140, y: 102, r: 9 },
      { x: 156, y: 108, r: 6 },
      { x: 350, y: 152, r: 10 },
      { x: 368, y: 146, r: 5 },
    ];
    sunspots.forEach((sp) => {
      ctx.fillStyle = '#9a3412';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r + 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#451a03';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = '#363636';
      bCtx.beginPath();
      bCtx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      bCtx.fill();
    });
  } else if (id === 'mercury') {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#78716c');
    bgGrad.addColorStop(0.5, '#9a8c7e');
    bgGrad.addColorStop(1, '#57534e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 8; i++) {
      const px = (i * 67 + 35) % w;
      const py = 50 + (i % 3) * 65;
      ctx.fillStyle = 'rgba(68, 64, 60, 0.65)';
      ctx.beginPath();
      ctx.ellipse(px, py, 34, 24, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < 46; i++) {
      const x = Math.random() * w;
      const y = 20 + Math.random() * (h - 40);
      const r = 5 + Math.random() * 14;

      ctx.fillStyle = '#d6cfc7';
      ctx.beginPath();
      ctx.arc(x, y, r + 2.5, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = '#ececec';
      bCtx.beginPath();
      bCtx.arc(x, y, r + 2.5, 0, Math.PI * 2);
      bCtx.fill();

      ctx.fillStyle = i % 2 === 0 ? '#44403c' : '#57534e';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = '#2c2c2c';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else if (id === 'moon') {
    const moonGrad = ctx.createLinearGradient(0, 0, 0, h);
    moonGrad.addColorStop(0, '#cbd5e1');
    moonGrad.addColorStop(0.5, '#94a3b8');
    moonGrad.addColorStop(1, '#64748b');
    ctx.fillStyle = moonGrad;
    ctx.fillRect(0, 0, w, h);

    const maria = [
      { x: 155, y: 88, rx: 46, ry: 34 },
      { x: 215, y: 102, rx: 36, ry: 28 },
      { x: 185, y: 138, rx: 32, ry: 26 },
      { x: 340, y: 95, rx: 48, ry: 36 },
      { x: 395, y: 132, rx: 34, ry: 28 },
    ];
    maria.forEach((m) => {
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, m.rx, m.ry, 0.25, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = '#5a5a5a';
      bCtx.beginPath();
      bCtx.ellipse(m.x, m.y, m.rx, m.ry, 0.25, 0, Math.PI * 2);
      bCtx.fill();
    });

    for (let i = 0; i < 36; i++) {
      const x = Math.random() * w;
      const y = 22 + Math.random() * (h - 44);
      const r = 4 + Math.random() * 11;

      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.arc(x, y, r + 2, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = '#eaeaea';
      bCtx.beginPath();
      bCtx.arc(x, y, r + 2, 0, Math.PI * 2);
      bCtx.fill();

      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = '#323232';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }
  } else if (id === 'venus') {
    const bands = [
      '#fde68a',
      '#f59e0b',
      '#d97706',
      '#fbbf24',
      '#b45309',
      '#f59e0b',
    ];
    for (let y = 0; y < h; y += 16) {
      ctx.fillStyle = bands[(y / 16) % bands.length];
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= w; x += 24) {
        const chevron =
          Math.sin(x * 0.025 + Math.abs(y - h * 0.5) * 0.03) * 11;
        ctx.lineTo(x, y + chevron);
      }
      ctx.lineTo(w, y + 20);
      ctx.lineTo(0, y + 20);
      ctx.closePath();
      ctx.fill();

      bCtx.fillStyle = (y / 16) % 2 === 0 ? '#c4c4c4' : '#585858';
      bCtx.fillRect(0, y, w, 16);
    }
  } else if (id === 'earth') {
    const seaGrad = ctx.createLinearGradient(0, 0, 0, h);
    seaGrad.addColorStop(0, '#0284c7');
    seaGrad.addColorStop(0.5, '#1d4ed8');
    seaGrad.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 0, w, h);

    const landmasses = [
      { x: 105, y: 86, rx: 42, ry: 28, rot: -0.25, desertY: 96 },
      { x: 138, y: 156, rx: 24, ry: 40, rot: 0.2, desertY: 162 },
      { x: 288, y: 82, rx: 64, ry: 30, rot: 0.08, desertY: 94 },
      { x: 272, y: 138, rx: 28, ry: 36, rot: 0.1, desertY: 124 },
      { x: 416, y: 158, rx: 26, ry: 20, rot: -0.15, desertY: 158 },
    ];

    landmasses.forEach((c) => {
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.rx + 8, c.ry + 8, c.rot, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.rx, c.ry, c.rot, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(
        c.x - 4,
        c.y - 4,
        c.rx * 0.72,
        c.ry * 0.65,
        c.rot,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.ellipse(
        c.x + 3,
        c.desertY,
        c.rx * 0.56,
        c.ry * 0.34,
        c.rot,
        0,
        Math.PI * 2
      );
      ctx.fill();

      bCtx.fillStyle = '#ebebeb';
      bCtx.beginPath();
      bCtx.ellipse(c.x, c.y, c.rx + 3, c.ry + 3, c.rot, 0, Math.PI * 2);
      bCtx.fill();
    });

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, 24);
    ctx.fillRect(0, h - 26, w, 26);
    bCtx.fillStyle = '#f0f0f0';
    bCtx.fillRect(0, 0, w, 24);
    bCtx.fillRect(0, h - 26, w, 26);
  } else if (id === 'mars') {
    const marsGrad = ctx.createLinearGradient(0, 0, 0, h);
    marsGrad.addColorStop(0, '#dc2626');
    marsGrad.addColorStop(0.5, '#ea580c');
    marsGrad.addColorStop(1, '#b91c1c');
    ctx.fillStyle = marsGrad;
    ctx.fillRect(0, 0, w, h);

    const darkRegions = [
      { x: 140, y: 125, rx: 44, ry: 28 },
      { x: 320, y: 140, rx: 52, ry: 30 },
      { x: 430, y: 112, rx: 36, ry: 24 },
    ];
    darkRegions.forEach((dr) => {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(dr.x, dr.y, dr.rx, dr.ry, -0.2, 0, Math.PI * 2);
      ctx.fill();
    });

    for (let i = 0; i < 20; i++) {
      const x = Math.random() * w;
      const y = 32 + Math.random() * (h - 64);
      const r = 8 + Math.random() * 16;
      ctx.fillStyle = i % 2 === 0 ? '#991b1b' : '#f97316';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      bCtx.fillStyle = i % 2 === 0 ? '#e2e2e2' : '#464646';
      bCtx.beginPath();
      bCtx.arc(x, y, r, 0, Math.PI * 2);
      bCtx.fill();
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, 22);
    ctx.fillRect(0, h - 22, w, 22);
    bCtx.fillStyle = '#efefef';
    bCtx.fillRect(0, 0, w, 22);
    bCtx.fillRect(0, h - 22, w, 22);
  } else if (id === 'jupiter') {
    const bands = [
      { h: 24, col: '#92400e' },
      { h: 22, col: '#fde68a' },
      { h: 28, col: '#b91c1c' },
      { h: 36, col: '#fef3c7' },
      { h: 32, col: '#9a3412' },
      { h: 26, col: '#fde68a' },
      { h: 26, col: '#d97706' },
      { h: 24, col: '#fcd34d' },
      { h: 38, col: '#78350f' },
    ];
    let currY = 0;
    bands.forEach((b, idx) => {
      ctx.fillStyle = b.col;
      ctx.beginPath();
      ctx.moveTo(0, currY);
      for (let x = 0; x <= w; x += 24) {
        const wave = Math.sin(x * 0.04 + idx) * 3.5;
        ctx.lineTo(x, currY + wave);
      }
      ctx.lineTo(w, currY + b.h + 4);
      ctx.lineTo(0, currY + b.h + 4);
      ctx.closePath();
      ctx.fill();

      bCtx.fillStyle = idx % 2 === 0 ? '#c8c8c8' : '#545454';
      bCtx.fillRect(0, currY, w, b.h);
      currY += b.h;
    });

    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.ellipse(340, h * 0.63, 40, 25, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.ellipse(340, h * 0.63, 33, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    bCtx.fillStyle = '#f2f2f2';
    bCtx.beginPath();
    bCtx.ellipse(340, h * 0.63, 35, 22, 0, 0, Math.PI * 2);
    bCtx.fill();
  } else if (id === 'saturn') {
    const stripeColors = [
      '#d97706',
      '#fde68a',
      '#f59e0b',
      '#fef3c7',
      '#d97706',
      '#fcd34d',
      '#b45309',
    ];
    const bandH = h / stripeColors.length;
    stripeColors.forEach((col, idx) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, idx * bandH, w, bandH + 2);
      bCtx.fillStyle = idx % 2 === 0 ? '#bdbdbd' : '#646464';
      bCtx.fillRect(0, idx * bandH, w, bandH + 2);
    });
  } else if (id === 'uranus') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.25, '#06b6d4');
    grad.addColorStop(0.5, '#22d3ee');
    grad.addColorStop(0.75, '#06b6d4');
    grad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(224, 242, 254, 0.50)';
    ctx.fillRect(0, h * 0.36, w, 20);
    ctx.fillRect(0, h * 0.62, w, 16);
    bCtx.fillStyle = '#bcbcbc';
    bCtx.fillRect(0, h * 0.36, w, 20);
    bCtx.fillRect(0, h * 0.62, w, 16);
  } else if (id === 'neptune') {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1e3a8a');
    grad.addColorStop(0.5, '#1d4ed8');
    grad.addColorStop(1, '#2563eb');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#172554';
    ctx.beginPath();
    ctx.ellipse(190, h * 0.56, 30, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(155, h * 0.46);
    ctx.lineTo(235, h * 0.46);
    ctx.moveTo(310, h * 0.34);
    ctx.lineTo(410, h * 0.34);
    ctx.stroke();

    bCtx.fillStyle = '#e0e0e0';
    bCtx.beginPath();
    bCtx.ellipse(190, h * 0.56, 30, 17, 0, 0, Math.PI * 2);
    bCtx.fill();
  } else if (id === 'pluto') {
    const plutoGrad = ctx.createLinearGradient(0, 0, 0, h);
    plutoGrad.addColorStop(0, '#a16207');
    plutoGrad.addColorStop(0.5, '#d97706');
    plutoGrad.addColorStop(1, '#92400e');
    ctx.fillStyle = plutoGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.ellipse(150, 152, 78, 32, 0.08, 0, Math.PI * 2);
    ctx.fill();

    const hx = 330;
    const hy = 136;
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 28);
    ctx.bezierCurveTo(hx - 38, hy - 4, hx - 20, hy - 36, hx, hy - 14);
    ctx.bezierCurveTo(hx + 20, hy - 36, hx + 38, hy - 4, hx, hy + 28);
    ctx.fill();

    bCtx.fillStyle = '#f2f2f2';
    bCtx.beginPath();
    bCtx.moveTo(hx, hy + 28);
    bCtx.bezierCurveTo(hx - 38, hy - 4, hx - 20, hy - 36, hx, hy - 14);
    bCtx.bezierCurveTo(hx + 20, hy - 36, hx + 38, hy - 4, hx, hy + 28);
    bCtx.fill();
  }

  applyClaySculptDetail(ctx, bCtx, w, h);

  const colorMap = new THREE.CanvasTexture(cCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.needsUpdate = true;
  return { colorMap, bumpMap };
}
