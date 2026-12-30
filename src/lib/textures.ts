'use client';

import * as THREE from 'three';

const cache = new Map<string, THREE.CanvasTexture>();

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor = true,
  repeat?: [number, number]
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

function drawHexGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  radius: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  const dx = radius * 1.5;
  const dy = radius * Math.sqrt(3);
  for (let x = -radius; x < w + radius; x += dx) {
    const col = Math.round(x / dx);
    for (let y = -radius; y < h + radius; y += dy) {
      const cy = y + (col % 2 === 0 ? 0 : dy * 0.5);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = x + Math.cos(a) * radius * 0.92;
        const py = cy + Math.sin(a) * radius * 0.92;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawQuantumEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Soft outer halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.55);
  halo.addColorStop(0, 'rgba(192, 132, 252, 0.72)');
  halo.addColorStop(0.45, 'rgba(147, 51, 234, 0.32)');
  halo.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
  ctx.fill();

  // Outer dashed tech ring
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Intersecting orbital ellipses
  const orbits: Array<{ rot: number; color: string; glow: string }> = [
    { rot: -0.45, color: '#e879f9', glow: '#d946ef' },
    { rot: 0.45, color: '#38bdf8', glow: '#0ea5e9' },
    { rot: 1.57, color: '#c084fc', glow: '#9333ea' },
  ];

  orbits.forEach((o, i) => {
    ctx.save();
    ctx.rotate(o.rot);
    ctx.shadowColor = o.glow;
    ctx.shadowBlur = 24;
    ctx.strokeStyle = o.color;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.96, r * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Bright orbital node
    const angle = i * 2.1 + 0.6;
    const nx = Math.cos(angle) * r * 0.96;
    const ny = Math.sin(angle) * r * 0.36;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(nx, ny, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // Central diamond qubit core
  ctx.save();
  ctx.shadowColor = '#a855f7';
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#f5f3ff';
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.38);
  ctx.lineTo(r * 0.28, 0);
  ctx.lineTo(0, r * 0.38);
  ctx.lineTo(-r * 0.28, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#9333ea';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.18);
  ctx.lineTo(r * 0.13, 0);
  ctx.lineTo(0, r * 0.18);
  ctx.lineTo(-r * 0.13, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

export function getSoulQubitBillboardTexture(): THREE.CanvasTexture {
  const key = 'soulqubit-billboard';
  if (cache.has(key)) return cache.get(key)!;

  const w = 2048;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Rich obsidian-ultraviolet background
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#090118');
  bg.addColorStop(0.5, '#19053a');
  bg.addColorStop(1, '#0b0220');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diagonal neon glow plumes
  const g1 = ctx.createRadialGradient(w * 0.24, h * 0.5, 40, w * 0.24, h * 0.5, 620);
  g1.addColorStop(0, 'rgba(168, 85, 247, 0.52)');
  g1.addColorStop(0.5, 'rgba(126, 34, 206, 0.20)');
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, w, h);

  const g2 = ctx.createRadialGradient(w * 0.72, h * 0.48, 30, w * 0.72, h * 0.48, 680);
  g2.addColorStop(0, 'rgba(232, 121, 249, 0.42)');
  g2.addColorStop(0.45, 'rgba(56, 189, 248, 0.16)');
  g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, w, h);

  drawHexGrid(ctx, w, h, 52, 'rgba(168, 85, 247, 0.16)');

  // Outer glowing cyber border
  ctx.save();
  ctx.shadowColor = '#a855f7';
  ctx.shadowBlur = 32;
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 10;
  ctx.strokeRect(28, 28, w - 56, h - 56);
  ctx.restore();

  // Inner sharp cyan accent corners
  ctx.save();
  ctx.strokeStyle = '#22d3ee';
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 20;
  ctx.lineWidth = 10;
  const cLen = 110;
  const pad = 54;
  // TL
  ctx.beginPath();
  ctx.moveTo(pad, pad + cLen);
  ctx.lineTo(pad, pad);
  ctx.lineTo(pad + cLen, pad);
  // TR
  ctx.moveTo(w - pad - cLen, pad);
  ctx.lineTo(w - pad, pad);
  ctx.lineTo(w - pad, pad + cLen);
  // BL
  ctx.moveTo(pad, h - pad - cLen);
  ctx.lineTo(pad, h - pad);
  ctx.lineTo(pad + cLen, h - pad);
  // BR
  ctx.moveTo(w - pad - cLen, h - pad);
  ctx.lineTo(w - pad, h - pad);
  ctx.lineTo(w - pad, h - pad - cLen);
  ctx.stroke();
  ctx.restore();

  // Top meta bar
  ctx.save();
  ctx.fillStyle = '#e879f9';
  ctx.font = 'bold 34px "Orbitron", "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('CDMX • 2099 // PASEO DE LA REFORMA', 96, 108);
  ctx.fillStyle = '#38bdf8';
  ctx.textAlign = 'right';
  ctx.fillText('QUANTUM CYBER SYSTEMS', w - 96, 108);
  ctx.restore();

  // Left-side Quantum Emblem
  drawQuantumEmblem(ctx, 355, h * 0.52, 185);

  // Main brand text: SOULQUBIT
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '900 186px "Orbitron", "Arial Black", "Segoe UI", sans-serif';

  // Double purple outer glow
  ctx.shadowColor = '#a855f7';
  ctx.shadowBlur = 55;
  ctx.fillStyle = '#c084fc';
  ctx.fillText('SOULQUBIT', 610, 425);

  ctx.shadowColor = '#e879f9';
  ctx.shadowBlur = 24;
  const textGrad = ctx.createLinearGradient(610, 320, 610, 520);
  textGrad.addColorStop(0, '#ffffff');
  textGrad.addColorStop(0.55, '#f0abfc');
  textGrad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = textGrad;
  ctx.fillText('SOULQUBIT', 610, 425);
  ctx.restore();

  // Neon laser divider bars
  ctx.save();
  const barGrad = ctx.createLinearGradient(615, 0, 1930, 0);
  barGrad.addColorStop(0, '#22d3ee');
  barGrad.addColorStop(0.5, '#e879f9');
  barGrad.addColorStop(1, '#9333ea');
  ctx.fillStyle = barGrad;
  ctx.shadowColor = '#e879f9';
  ctx.shadowBlur = 22;
  ctx.fillRect(615, 550, 1315, 10);
  ctx.restore();

  // Subtitle: BY SAUL ROMERO
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 84px "Orbitron", "Segoe UI", sans-serif';
  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 32;
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('BY SAUL ROMERO', 620, 650);
  ctx.restore();

  // Bottom EBM Industrial tag bar
  ctx.save();
  ctx.fillStyle = 'rgba(147, 51, 234, 0.32)';
  ctx.fillRect(618, 760, 1295, 74);
  ctx.strokeStyle = 'rgba(232, 121, 249, 0.7)';
  ctx.lineWidth = 3;
  ctx.strokeRect(618, 760, 1295, 74);

  ctx.fillStyle = '#e9d5ff';
  ctx.font = 'bold 36px "Rajdhani", "Segoe UI", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText('EBM  //  INDUSTRIAL CYBERPUNK  •  MÉXICO DIGITAL  •  SOULQUBIT.TECH', 654, 797);
  ctx.restore();

  // Subtle LED scanlines
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 2);
  }

  const tex = finalizeTexture(canvas, true);
  cache.set(key, tex);
  return tex;
}

export function getSoulQubitGantryTexture(): THREE.CanvasTexture {
  const key = 'soulqubit-gantry';
  if (cache.has(key)) return cache.get(key)!;

  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, w, 0);
  bg.addColorStop(0, '#0f0225');
  bg.addColorStop(0.5, '#2d0a5e');
  bg.addColorStop(1, '#0f0225');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Glowing top and bottom borders
  ctx.save();
  ctx.shadowColor = '#e879f9';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#e879f9';
  ctx.fillRect(0, 10, w, 8);
  ctx.fillStyle = '#22d3ee';
  ctx.shadowColor = '#22d3ee';
  ctx.fillRect(0, h - 18, w, 8);
  ctx.restore();

  // Left/right chevrons
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  ctx.lineWidth = 8;
  for (let i = 0; i < 2; i++) {
    const ox = 46 + i * 32;
    ctx.beginPath();
    ctx.moveTo(ox, 80);
    ctx.lineTo(ox + 26, h / 2);
    ctx.lineTo(ox, h - 80);
    ctx.stroke();

    const rx = w - 46 - i * 32;
    ctx.beginPath();
    ctx.moveTo(rx, 80);
    ctx.lineTo(rx - 26, h / 2);
    ctx.lineTo(rx, h - 80);
    ctx.stroke();
  }

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = '#a855f7';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#f5f3ff';
  ctx.font = '900 72px "Orbitron", "Segoe UI", sans-serif';
  ctx.fillText('SOULQUBIT', w / 2, 98);

  ctx.shadowColor = '#38bdf8';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#e879f9';
  ctx.font = 'bold 40px "Orbitron", "Segoe UI", sans-serif';
  ctx.fillText('BY SAUL ROMERO  //  CDMX 2099', w / 2, 178);
  ctx.restore();

  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let y = 0; y < h; y += 5) ctx.fillRect(0, y, w, 2);

  const tex = finalizeTexture(canvas, true);
  cache.set(key, tex);
  return tex;
}

const CDMX_SIGNS = [
  { main: 'CDMX', sub: '2099', accent: '#a855f7', bg1: '#14032c', bg2: '#3b0764' },
  { main: 'AMDUSCIA', sub: 'EBM LIVE', accent: '#e879f9', bg1: '#1d042e', bg2: '#581c87' },
  { main: 'SOULQUBIT', sub: 'SAUL ROMERO', accent: '#38bdf8', bg1: '#0a0324', bg2: '#4c1d95' },
  { main: 'REFORMA', sub: 'NEÓN MX', accent: '#c084fc', bg1: '#120229', bg2: '#6b21a8' },
  { main: 'METRO-X', sub: 'LINEA 2099', accent: '#22d3ee', bg1: '#090322', bg2: '#3730a3' },
  { main: 'MÁQUINA', sub: 'INDUSTRIAL', accent: '#f472b6', bg1: '#1c0328', bg2: '#701a75' },
];

export function getCdmxSignTexture(index: number): THREE.CanvasTexture {
  const safe = Math.abs(index) % CDMX_SIGNS.length;
  const key = `cdmx-sign-${safe}`;
  if (cache.has(key)) return cache.get(key)!;

  const spec = CDMX_SIGNS[safe];
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, spec.bg1);
  grad.addColorStop(0.5, spec.bg2);
  grad.addColorStop(1, spec.bg1);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.strokeStyle = spec.accent;
  ctx.shadowColor = spec.accent;
  ctx.shadowBlur = 24;
  ctx.lineWidth = 14;
  ctx.strokeRect(20, 20, w - 40, h - 40);
  ctx.restore();

  // Stacked vertical lettering
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = spec.accent;
  ctx.shadowBlur = 28;
  const chars = spec.main.split('');
  const step = Math.min(102, 740 / chars.length);
  const startY = h / 2 - ((chars.length - 1) * step) / 2 - 42;
  ctx.font = `900 ${Math.round(step * 0.88)}px "Orbitron", "Arial Black", sans-serif`;
  chars.forEach((ch, idx) => {
    ctx.fillText(ch, w / 2, startY + idx * step);
  });

  ctx.fillStyle = spec.accent;
  ctx.fillRect(72, h - 185, w - 144, 6);
  ctx.font = 'bold 42px "Rajdhani", "Segoe UI", sans-serif';
  ctx.fillStyle = '#f5f3ff';
  ctx.fillText(spec.sub, w / 2, h - 122);
  ctx.restore();

  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);

  const tex = finalizeTexture(canvas, true);
  cache.set(key, tex);
  return tex;
}

export function getWetAsphaltTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const mapKey = 'wet-asphalt-map';
  const roughKey = 'wet-asphalt-rough';
  if (cache.has(mapKey) && cache.has(roughKey)) {
    return { map: cache.get(mapKey)!, roughnessMap: cache.get(roughKey)! };
  }

  const size = 512;
  const cMap = document.createElement('canvas');
  cMap.width = size;
  cMap.height = size;
  const ctx = cMap.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = size;
  cRough.height = size;
  const rctx = cRough.getContext('2d')!;

  // Dark purple-tinted asphalt base
  ctx.fillStyle = '#0c0714';
  ctx.fillRect(0, 0, size, size);

  rctx.fillStyle = '#a0a0a0';
  rctx.fillRect(0, 0, size, size);

  // Subtle asphalt grain
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = 12 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v + 4}, ${v - 2}, ${v + 12})`;
    ctx.fillRect(x, y, 2, 2);

    const rv = 110 + Math.floor(Math.random() * 75);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, 3, 3);
  }

  // Glossy wet rain puddles
  for (let i = 0; i < 16; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const rx = 35 + Math.random() * 85;
    const ry = 25 + Math.random() * 75;

    const pGrad = rctx.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
    pGrad.addColorStop(0, 'rgba(18, 18, 18, 0.95)');
    pGrad.addColorStop(0.65, 'rgba(42, 42, 42, 0.6)');
    pGrad.addColorStop(1, 'rgba(150, 150, 150, 0)');
    rctx.fillStyle = pGrad;
    rctx.beginPath();
    rctx.ellipse(px, py, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
    rctx.fill();

    // Subtle purple sheen in puddles
    const sGrad = ctx.createRadialGradient(px, py, 4, px, py, Math.max(rx, ry));
    sGrad.addColorStop(0, 'rgba(126, 34, 206, 0.16)');
    sGrad.addColorStop(1, 'rgba(12, 7, 20, 0)');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Road lane dashes (subtle cyan/violet road paint)
  const laneXs = [size * 0.34, size * 0.66];
  laneXs.forEach((lx) => {
    ctx.fillStyle = 'rgba(192, 132, 252, 0.85)';
    ctx.fillRect(lx - 4, 40, 8, 150);
    ctx.fillRect(lx - 4, 296, 8, 150);
  });

  // Outer road glowing edge lines
  ctx.fillStyle = '#a855f7';
  ctx.fillRect(10, 0, 12, size);
  ctx.fillRect(size - 22, 0, 12, size);
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(26, 0, 5, size);
  ctx.fillRect(size - 31, 0, 5, size);

  const map = finalizeTexture(cMap, true, [1, 8]);
  const roughnessMap = finalizeTexture(cRough, false, [1, 8]);
  cache.set(mapKey, map);
  cache.set(roughKey, roughnessMap);
  return { map, roughnessMap };
}

export function getLeatherBumpTexture(): THREE.CanvasTexture {
  const key = 'leather-bump';
  if (cache.has(key)) return cache.get(key)!;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 2.5;
    const v = 90 + Math.floor(Math.random() * 90);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = finalizeTexture(canvas, false, [3, 3]);
  cache.set(key, tex);
  return tex;
}

export function getBuildingWindowTexture(seed = 0): THREE.CanvasTexture {
  const key = `building-windows-${seed}`;
  if (cache.has(key)) return cache.get(key)!;

  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#080312';
  ctx.fillRect(0, 0, w, h);

  const palette = ['#a855f7', '#c084fc', '#e879f9', '#38bdf8', '#7c3aed', '#f472b6'];
  let s = (seed + 1) * 9301 + 49297;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };

  for (let row = 0; row < 32; row++) {
    const y = 8 + row * 15.5;
    const litBand = rand() > 0.72;
    for (let col = 0; col < 10; col++) {
      const x = 8 + col * 24.5;
      const p = rand();
      if (litBand ? p > 0.2 : p > 0.62) {
        const color = palette[Math.floor(rand() * palette.length)];
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.35 + rand() * 0.62;
        ctx.fillRect(x, y, 16, 8);
      } else {
        ctx.fillStyle = '#180d2e';
        ctx.globalAlpha = 0.5;
        ctx.fillRect(x, y, 16, 8);
      }
    }
  }
  ctx.globalAlpha = 1;

  const tex = finalizeTexture(canvas, true, [1, 2]);
  cache.set(key, tex);
  return tex;
}
