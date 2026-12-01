// Painted windows, shop windows, signs and doors (emissive surfaces).

import type { Texture } from 'three';
import { Rng } from '../../sim/math';
import { canvas, type Ctx, flatten, mottle, type PaintOptions, PALETTE, shade, strokes, type Surface, toTexture } from './base';

// ---------------------------------------------------------------- windows and shop

export interface EmissiveSurface {
  map: Texture;
  emissiveMap: Texture;
}

function mullions(ctx: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x + w / 2 - 5, y, 10, h);
  ctx.fillRect(x, y + h * 0.3 - 5, w, 10);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + w / 2 - 5, y, 10, h);
  ctx.strokeRect(x, y + h * 0.3 - 5, w, 10);
}

/**
 * Window atlas, 4 x 2 cells. Row 0: lit variants (also in the emissive map). Row 1: dark,
 * broken, boarded, curtain. Facades pick cells by seed.
 */
export function paintWindows(): EmissiveSurface {
  const CW = 256;
  const CH = 384;
  const [c, ctx] = canvas(CW * 4, CH * 2);
  const [e, ectx] = canvas(CW * 4, CH * 2);
  const rng = new Rng(77);
  ectx.fillStyle = '#000';
  ectx.fillRect(0, 0, CW * 4, CH * 2);
  for (let i = 0; i < 8; i++) {
    const x = (i % 4) * CW;
    const y = Math.floor(i / 4) * CH;
    const lit = i < 4;
    if (lit) {
      // Warm room light with a curtain or a silhouette.
      const g = ctx.createLinearGradient(x, y, x, y + CH);
      const hot = i === 3 ? '#f08a3a' : '#ffc66a';
      g.addColorStop(0, shade(hot, i === 2 ? -0.35 : 0));
      g.addColorStop(1, shade('#d9772a', i === 2 ? -0.5 : -0.1));
      ctx.fillStyle = g;
      ctx.fillRect(x, y, CW, CH);
      if (i === 0 || i === 3) {
        ctx.fillStyle = 'rgba(120,50,30,0.55)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 70, y + 160, x + 20, y + CH);
        ctx.lineTo(x, y + CH);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(x + CW, y);
        ctx.quadraticCurveTo(x + CW - 80, y + 190, x + CW - 30, y + CH);
        ctx.lineTo(x + CW, y + CH);
        ctx.fill();
      }
      if (i === 1) {
        // Shelf and a plant.
        ctx.fillStyle = 'rgba(60,30,18,0.75)';
        ctx.fillRect(x + 20, y + 250, CW - 40, 14);
        for (let k = 0; k < 5; k++) ctx.fillRect(x + 36 + k * 38, y + 250 - rng.range(30, 90), 22, 100);
      }
      if (i === 2) {
        ctx.fillStyle = 'rgba(20,12,10,0.6)';
        ctx.fillRect(x, y, CW, CH * 0.45);
      }
      ectx.drawImage(c, x, y, CW, CH, x, y, CW, CH);
    } else {
      const g = ctx.createLinearGradient(x, y, x + CW, y + CH);
      g.addColorStop(0, '#1b2a2c');
      g.addColorStop(0.5, '#0e1517');
      g.addColorStop(1, '#22383a');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, CW, CH);
      // Moonlit reflection streaks.
      ctx.fillStyle = 'rgba(150,200,200,0.12)';
      ctx.beginPath();
      ctx.moveTo(x + 30, y + CH);
      ctx.lineTo(x + 130, y);
      ctx.lineTo(x + 170, y);
      ctx.lineTo(x + 70, y + CH);
      ctx.fill();
      if (i === 5 || i === 7) {
        // Broken pane: black hole with shards.
        ctx.fillStyle = '#050607';
        ctx.beginPath();
        const cx = x + CW * rng.range(0.35, 0.65);
        const cy = y + CH * rng.range(0.45, 0.7);
        for (let k = 0; k < 11; k++) {
          const a = (k / 11) * Math.PI * 2;
          const rr = rng.range(30, 105);
          if (k) ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 1.2);
          else ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 1.2);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(190,230,230,0.5)';
        ctx.lineWidth = 2;
        ctx.stroke();
        for (let k = 0; k < 6; k++) {
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          const a = rng.range(0, Math.PI * 2);
          ctx.lineTo(cx + Math.cos(a) * 180, cy + Math.sin(a) * 180);
          ctx.strokeStyle = 'rgba(190,230,230,0.22)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
      if (i === 6) {
        // Boarded up.
        for (let k = 0; k < 5; k++) {
          ctx.save();
          ctx.translate(x + CW / 2, y + 50 + k * 72);
          ctx.rotate(rng.range(-0.12, 0.12));
          ctx.fillStyle = shade('#6b4a30', rng.range(-0.3, 0.1));
          ctx.fillRect(-CW / 2 - 10, -26, CW + 20, 52);
          ctx.strokeStyle = PALETTE.ink;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(-CW / 2 - 10, -26, CW + 20, 52);
          ctx.fillStyle = '#1a1310';
          ctx.fillRect(-CW / 2 + 14, -4, 6, 6);
          ctx.fillRect(CW / 2 - 20, -4, 6, 6);
          ctx.restore();
        }
      }
      if (i === 7) {
        ctx.fillStyle = 'rgba(70,74,60,0.8)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 110, y);
        ctx.quadraticCurveTo(x + 60, y + 200, x + 90, y + 300);
        ctx.lineTo(x, y + 330);
        ctx.fill();
      }
    }
    if (i !== 6) mullions(ctx, x, y, CW, CH, lit ? '#3a2a20' : '#8f8672');
    if (lit) mullions(ectx, x, y, CW, CH, '#1a0f08');
    // Grime in the corners.
    const v = ctx.createRadialGradient(x + CW / 2, y + CH / 2, CW * 0.35, x + CW / 2, y + CH / 2, CH * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(10,8,6,0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(x, y, CW, CH);
  }
  const map = toTexture(c, false);
  const emissiveMap = toTexture(e, false);
  return { map, emissiveMap };
}

/** Späti shop window: shelves with bottles, a glowing fridge, posters. Lit from inside. */
export function paintShopWindow(): EmissiveSurface {
  const W = 1024;
  const H = 512;
  const rng = new Rng(88);
  const [c, ctx] = canvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#ffcf7a');
  g.addColorStop(1, '#e08a34');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Fridge with cold light on the right.
  const fr = ctx.createLinearGradient(760, 0, 1000, 0);
  fr.addColorStop(0, '#bff3ee');
  fr.addColorStop(1, '#7fd2cf');
  ctx.fillStyle = fr;
  ctx.fillRect(760, 70, 230, 400);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 5;
  ctx.strokeRect(760, 70, 230, 400);
  const bottle = ['#2f6b3a', '#7b3b1c', '#b8261c', '#e8b12a', '#2463a5', '#e9e2cf', '#3a8a7a', '#c05a8a', '#f08a2a'];
  const shelf = (x0: number, x1: number, y: number, tall: number): void => {
    ctx.fillStyle = '#5a341c';
    ctx.fillRect(x0, y, x1 - x0, 12);
    let x = x0 + 8;
    while (x < x1 - 20) {
      const bw = rng.range(14, 30);
      const bh = tall * rng.range(0.55, 1);
      ctx.fillStyle = shade(rng.pick(bottle), rng.range(-0.2, 0.15));
      ctx.fillRect(x, y - bh, bw, bh);
      if (rng.next() < 0.6) {
        ctx.fillRect(x + bw * 0.3, y - bh - bh * 0.3, bw * 0.4, bh * 0.3);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(x + 2, y - bh * 0.6, bw - 4, bh * 0.25);
      }
      ctx.strokeStyle = 'rgba(20,12,8,0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y - bh, bw, bh);
      x += bw + rng.range(2, 8);
    }
  };
  for (let r = 0; r < 4; r++) shelf(30, 730, 130 + r * 105, 78);
  for (let r = 0; r < 4; r++) shelf(775, 985, 160 + r * 95, 62);
  // Posters and price tags on the glass.
  const poster = (x: number, y: number, w: number, h: number, col: string, text: string): void => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng.range(-0.06, 0.06));
    ctx.fillStyle = col;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, w, h);
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `bold ${Math.round(h * 0.42)}px "Arial Black", Impact, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 2);
    ctx.restore();
  };
  poster(60, 30, 170, 62, '#f3ce43', 'BIER 1,-');
  poster(470, 36, 190, 58, '#e9e2cf', 'TABAK');
  poster(300, 420, 210, 64, '#b8261c', 'OFFEN');
  strokes(ctx, rng, W, H, { count: 500, colors: ['#fff2c8', '#7a3d1c', '#2a1a12'], len: [10, 50], width: [2, 7], alpha: [0.05, 0.16] });
  // Dirty glass.
  const v = ctx.createLinearGradient(0, 0, 0, H);
  v.addColorStop(0, 'rgba(20,14,10,0.4)');
  v.addColorStop(0.25, 'rgba(20,14,10,0)');
  v.addColorStop(0.8, 'rgba(20,14,10,0)');
  v.addColorStop(1, 'rgba(20,14,10,0.55)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#2d1d14';
  for (const x of [0, 372, 744, W - 14]) ctx.fillRect(x, 0, 14, H);
  ctx.fillRect(0, 0, W, 14);
  ctx.fillRect(0, H - 22, W, 22);
  const map = toTexture(c, false);
  return { map, emissiveMap: map };
}

/** Shop sign: SPÄTI in warm bulbs on an oxblood board. */
export function paintSign(): EmissiveSurface {
  const W = 1024;
  const H = 256;
  const rng = new Rng(93);
  const [c, ctx] = canvas(W, H);
  const [e, ectx] = canvas(W, H);
  ctx.fillStyle = '#4a1a17';
  ctx.fillRect(0, 0, W, H);
  strokes(ctx, rng, W, H, { count: 500, colors: ['#6d2a22', '#2c0f0d', '#7b4326'], len: [20, 90], width: [3, 10], alpha: [0.1, 0.3], angle: 0, spread: 0.2 });
  ctx.strokeStyle = '#c9973a';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, W - 20, H - 20);
  ectx.fillStyle = '#000';
  ectx.fillRect(0, 0, W, H);
  for (const [target, glow] of [[ctx, false], [ectx, true]] as Array<[Ctx, boolean]>) {
    target.textAlign = 'center';
    target.textBaseline = 'middle';
    target.font = 'bold 170px "Arial Black", Impact, "DejaVu Sans", sans-serif';
    if (!glow) {
      target.lineWidth = 16;
      target.strokeStyle = PALETTE.ink;
      target.strokeText('SPÄTI', W / 2 - 150, H / 2 + 8);
    }
    target.fillStyle = glow ? '#ffb347' : '#ffd98a';
    target.fillText('SPÄTI', W / 2 - 150, H / 2 + 8);
    target.font = 'bold 44px "Arial Black", Impact, "DejaVu Sans", sans-serif';
    target.fillStyle = glow ? '#7a4a1c' : '#f0b27a';
    target.fillText('GETRÄNKE', W - 190, 78);
    target.fillText('TABAK', W - 190, 132);
    target.fillStyle = glow ? '#3fa7a2' : '#7fd2cf';
    target.fillText('24 h', W - 190, 190);
    // Bulbs along the frame, a few dead.
    for (let i = 0; i < 30; i++) {
      const dead = rng.next() < 0.2;
      const x = 34 + (i * (W - 68)) / 29;
      for (const y of [28, H - 28]) {
        target.fillStyle = dead ? (glow ? '#000' : '#5a4a3a') : glow ? '#ffc56a' : '#fff0c0';
        target.beginPath();
        target.arc(x, y, 8, 0, Math.PI * 2);
        target.fill();
      }
    }
  }
  return { map: toTexture(c, false), emissiveMap: toTexture(e, false) };
}

/** Old wooden house door with a transom light. */
export function paintDoor(o: PaintOptions): Surface {
  const W = 256;
  const H = 512;
  const rng = new Rng(101);
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = '#3f4a3c';
  ctx.fillRect(0, 0, W, H);
  strokes(ctx, rng, W, H, { count: 500, colors: ['#566352', '#2a3228', '#6b4a30'], len: [30, 120], width: [2, 7], alpha: [0.1, 0.35], angle: Math.PI / 2, spread: 0.08 });
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 4;
  for (const [x, y, w, h] of [[26, 110, 90, 150], [140, 110, 90, 150], [26, 290, 90, 190], [140, 290, 90, 190]] as number[][]) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x as number, y as number, w as number, h as number);
    ctx.strokeRect(x as number, y as number, w as number, h as number);
  }
  ctx.fillStyle = '#12191a';
  ctx.fillRect(26, 20, 204, 66);
  ctx.strokeRect(26, 20, 204, 66);
  ctx.strokeRect(2, 2, W - 4, H - 4);
  ctx.fillStyle = '#c9973a';
  ctx.beginPath();
  ctx.arc(128 + 18, 270, 8, 0, Math.PI * 2);
  ctx.fill();
  mottle(ctx, rng, W, H, 6, ['#1a1410'], [40, 120], 0.4);
  flatten(ctx, W, H, o.flatten);
  return { map: toTexture(c, false, o.anisotropy) };
}
