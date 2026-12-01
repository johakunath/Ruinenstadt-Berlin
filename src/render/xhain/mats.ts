// Xhain (M15) materials and painted atlases: yellow brick, signs, East Side Gallery murals, squat banners, track bed and death-strip sand.
import { CanvasTexture, DoubleSide, type MeshBasicMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { Rng } from '../../sim/math';
import { type LitMaterial, Materials } from '../materials';
import { type PaintOptions, paintGlow, paintMetal } from '../paint';
import { swapPaintedMap } from '../surface-textures';

// ---------------------------------------------------------------- materials and painted atlases

export interface XMats {
  /** U1 green riveted steel (2D `#3f6a4a`), tinted per vertex for copper roofs. */
  steel: LitMaterial;
  /** Yellow Berlin brick (Thomaskirche, Bethanien, Görlitzer Bahnhof). */
  yellow: LitMaterial;
  /** Name signs and the S / U emblems (`SIGN` rows). */
  signs: LitMaterial;
  /** East Side Gallery panels, 4 × 2. */
  murals: LitMaterial;
  /** Squat banners, 4 rows (alpha-tested cloth). */
  banners: LitMaterial;
  /** Track bed tile (ballast, sleepers), one tile per track across the field. */
  trackBed: LitMaterial;
  /** Raked sand of the death strip. */
  sand: LitMaterial;
  cold: MeshBasicMaterial;
  beam: MeshBasicMaterial;
}

/** Rows of the sign atlas (1024 × 1024, 8 rows of 128 px). Row 5 holds the emblems. */
export const SIGN = { ostbahnhof: 0, 'Kottbusser Tor': 1, 'Görlitzer Bahnhof': 2, 'Schlesisches Tor': 3, warschauer: 4, emblems: 5, west: 6, nkz: 7 } as const;
export const BANNER = { besetzt: 0, bleiben: 1, rauchhaus: 2, abriss: 3 } as const;
/** 2D `esg()` mural colors. */
const ESG = ['#d4537e', '#7d9bff', '#8fd16a', '#f2d14b', '#e8642e', '#3a8aa8', '#a050c0'];

function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = false, anisotropy = 4): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) throw new Error('2D canvas not available');
  draw(g);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = anisotropy;
  return t;
}

/** Yellow Berlin brick: 64 × 21 px bricks (25 × 8 cm at the 0.5 uv box scale), soot runs, mottled. */
function paintYellowBrick(anisotropy: number): CanvasTexture {
  return canvasTex(512, 512, (g) => {
    const rng = new Rng(1874);
    g.fillStyle = '#7d6e58';
    g.fillRect(0, 0, 512, 512);
    const tones = ['#dcae6c', '#d2a160', '#e2b878', '#c8925a', '#d8a868', '#b8844e'];
    for (let r = 0; r < 24; r++) {
      const y = r * 21.33, off = r % 2 ? 32 : 0;
      for (let x = -off; x < 512; x += 64) {
        g.fillStyle = rng.pick(tones);
        g.fillRect(x + 1.5, y + 1.5, 61, 18.3);
        if (rng.next() < 0.18) { g.fillStyle = 'rgba(60,40,25,0.25)'; g.fillRect(x + 1.5, y + 1.5, 61, 18.3); }
      }
    }
    // Soot and rain runs from the ledges, a few dark patches.
    for (let i = 0; i < 40; i++) {
      const x = rng.range(0, 512), grd = g.createLinearGradient(0, 0, 0, 512);
      grd.addColorStop(0, 'rgba(40,30,22,0.28)');
      grd.addColorStop(1, 'rgba(40,30,22,0)');
      g.fillStyle = grd;
      g.fillRect(x, 0, rng.range(3, 14), rng.range(80, 400));
    }
    for (let i = 0; i < 12; i++) {
      g.fillStyle = `rgba(50,45,35,${rng.range(0.05, 0.16)})`;
      g.beginPath();
      g.arc(rng.range(0, 512), rng.range(0, 512), rng.range(30, 90), 0, Math.PI * 2);
      g.fill();
    }
  }, true, anisotropy);
}

function fitText(g: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, font = 'bold %px "Helvetica Neue", Arial, sans-serif'): void {
  let s = size;
  g.font = font.replace('%', String(s));
  while (g.measureText(text).width > maxW && s > 12) g.font = font.replace('%', String(--s));
  g.fillText(text, x, y);
}

/** Sign atlas: `glow` paints the emissive version (letters bright, panels dim). */
function signCanvas(g: CanvasRenderingContext2D, glow: boolean): void {
  g.fillStyle = '#000';
  g.fillRect(0, 0, 1024, 1024);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const row = (r: number, text: string, bg: string, fg: string, dim: string, font?: string): void => {
    const y = r * 128;
    g.fillStyle = glow ? dim : bg;
    g.fillRect(0, y, 1024, 128);
    g.strokeStyle = glow ? '#000' : 'rgba(255,255,255,0.75)';
    g.lineWidth = 6;
    g.strokeRect(8, y + 8, 1008, 112);
    g.fillStyle = glow ? '#fff' : fg;
    fitText(g, text, 512, y + 68, 960, 84, font);
  };
  // GDR: steel grey block with white letters; BVG West: white on blue; S-Bahn: white on green.
  row(SIGN.ostbahnhof, 'OSTBAHNHOF', '#3a4048', '#f2efe6', '#202020');
  row(SIGN['Kottbusser Tor'], 'Kottbusser Tor', '#1d4a8a', '#ffffff', '#101830');
  row(SIGN['Görlitzer Bahnhof'], 'Görlitzer Bahnhof', '#1d4a8a', '#ffffff', '#101830');
  row(SIGN['Schlesisches Tor'], 'Schlesisches Tor', '#1d4a8a', '#ffffff', '#101830');
  row(SIGN.warschauer, 'Warschauer Straße', '#2a6a3a', '#ffffff', '#0c2412');
  row(SIGN.west, 'ACHTUNG! SIE VERLASSEN WEST-BERLIN', '#e8e2d2', '#1a1a1a', '#151515');
  row(SIGN.nkz, 'ZENTRUM KREUZBERG', '#26201c', '#f0b040', '#302008');
  // Emblems: S (green circle, white S) and U (blue square, white U), 128 px cells.
  const y = SIGN.emblems * 128;
  g.fillStyle = glow ? '#000' : '#1a1a1a';
  g.fillRect(0, y, 1024, 128);
  g.fillStyle = glow ? '#3a9a4a' : '#2a8a3a';
  g.beginPath();
  g.arc(64, y + 64, 60, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = glow ? '#3a5aa0' : '#1d4a8a';
  g.fillRect(132, y + 4, 120, 120);
  g.fillStyle = '#fff';
  g.font = 'bold 96px "Helvetica Neue", Arial, sans-serif';
  g.fillText('S', 64, y + 70);
  g.fillText('U', 192, y + 70);
}

/** One East Side Gallery panel: bright abstract motif (no real artwork), then weathering and tags. */
function muralPanel(g: CanvasRenderingContext2D, x0: number, y0: number, k: number, rng: Rng): void {
  const S = 256, col = (): string => rng.pick(ESG);
  g.save();
  g.beginPath();
  g.rect(x0, y0, S, S);
  g.clip();
  g.fillStyle = col();
  g.fillRect(x0, y0, S, S);
  g.lineCap = 'round';
  switch (k) {
    case 0: // Rising sun: rings over a horizon.
      for (let r = 200; r > 20; r -= 28) { g.fillStyle = col(); g.beginPath(); g.arc(x0 + 128, y0 + 190, r, Math.PI, 0); g.fill(); }
      g.fillStyle = col(); g.fillRect(x0, y0 + 190, S, 66);
      break;
    case 1: // Diagonal stripes.
      g.lineWidth = 26;
      for (let i = -S; i < S * 2; i += 52) { g.strokeStyle = col(); g.beginPath(); g.moveTo(x0 + i, y0); g.lineTo(x0 + i - S, y0 + S); g.stroke(); }
      break;
    case 2: // Zigzag mountains.
      for (let l = 0; l < 4; l++) {
        g.fillStyle = col(); g.beginPath(); g.moveTo(x0, y0 + S);
        for (let x = 0; x <= S; x += 32) g.lineTo(x0 + x, y0 + 90 + l * 40 + (x % 64 ? -50 : 10));
        g.lineTo(x0 + S, y0 + S); g.fill();
      }
      break;
    case 3: // Waves.
      g.lineWidth = 22;
      for (let l = 0; l < 7; l++) {
        g.strokeStyle = col(); g.beginPath();
        for (let x = 0; x <= S; x += 8) g.lineTo(x0 + x, y0 + 20 + l * 36 + Math.sin(x / 26 + l) * 14);
        g.stroke();
      }
      break;
    case 4: // Round faces in a row (two eyes, a mouth): crowd behind the Wall.
      for (let i = 0; i < 6; i++) {
        const cx = x0 + 40 + (i % 3) * 88, cy = y0 + 70 + Math.floor(i / 3) * 110;
        g.fillStyle = col(); g.beginPath(); g.arc(cx, cy, 38, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#16110f'; g.beginPath(); g.arc(cx - 13, cy - 8, 6, 0, 7); g.arc(cx + 13, cy - 8, 6, 0, 7); g.fill();
        g.strokeStyle = '#16110f'; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy + 4, 18, 0.2, Math.PI - 0.2); g.stroke();
      }
      break;
    case 5: // Skewed checkerboard.
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        if ((i + j) % 2) continue;
        g.fillStyle = (i * 3 + j) % 3 ? '#16110f' : col();
        g.beginPath(); g.moveTo(x0 + i * 32 + j * 8, y0 + j * 32); g.lineTo(x0 + i * 32 + 32 + j * 8, y0 + j * 32);
        g.lineTo(x0 + i * 32 + 40 + j * 8, y0 + j * 32 + 32); g.lineTo(x0 + i * 32 + 8 + j * 8, y0 + j * 32 + 32); g.fill();
      }
      break;
    case 6: // Rays from a corner.
      for (let a = 0; a < 12; a++) {
        g.fillStyle = a % 2 ? col() : '#f4efe0'; g.beginPath(); g.moveTo(x0, y0 + S);
        g.lineTo(x0 + Math.cos(-a * 0.14) * 400, y0 + S + Math.sin(-a * 0.14) * 400);
        g.lineTo(x0 + Math.cos(-(a + 1) * 0.14) * 400, y0 + S + Math.sin(-(a + 1) * 0.14) * 400); g.fill();
      }
      break;
    default: // Blocky letter shapes, a dove-like white wing.
      for (let i = 0; i < 9; i++) { g.fillStyle = col(); g.fillRect(x0 + rng.range(0, 200), y0 + rng.range(0, 200), rng.range(30, 90), rng.range(30, 90)); }
      g.fillStyle = '#f4efe0'; g.beginPath(); g.moveTo(x0 + 40, y0 + 150); g.quadraticCurveTo(x0 + 120, y0 + 40, x0 + 220, y0 + 90);
      g.quadraticCurveTo(x0 + 140, y0 + 110, x0 + 40, y0 + 150); g.fill();
  }
  // Weathering: chipped paint shows the concrete, scratches, dirt rising from the ground, faded top.
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(200,196,186,${rng.range(0.4, 0.9)})`;
    g.beginPath();
    const cx = x0 + rng.range(0, S), cy = y0 + rng.range(0, S), r = rng.range(2, 9);
    g.moveTo(cx - r, cy); g.lineTo(cx, cy - r * 0.7); g.lineTo(cx + r, cy + r * 0.2); g.lineTo(cx - r * 0.3, cy + r); g.fill();
  }
  g.strokeStyle = 'rgba(30,26,22,0.35)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 14; i++) { const x = x0 + rng.range(0, S), y = y0 + rng.range(0, S); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rng.range(-30, 30), y + rng.range(-12, 12)); g.stroke(); }
  const dirt = g.createLinearGradient(0, y0 + S * 0.6, 0, y0 + S);
  dirt.addColorStop(0, 'rgba(60,50,40,0)');
  dirt.addColorStop(1, 'rgba(60,50,40,0.55)');
  g.fillStyle = dirt;
  g.fillRect(x0, y0, S, S);
  g.fillStyle = 'rgba(230,226,215,0.12)';
  g.fillRect(x0, y0, S, S * 0.3);
  // A tag across the panel.
  g.strokeStyle = rng.pick(['#16110f', '#e8e2d2', '#d84a3a']);
  g.lineWidth = 4;
  g.beginPath();
  let tx = x0 + rng.range(10, 90);
  const ty = y0 + rng.range(150, 220);
  g.moveTo(tx, ty);
  for (let i = 0; i < 10; i++) { tx += rng.range(8, 16); g.lineTo(tx, ty + rng.range(-16, 16)); }
  g.stroke();
  g.restore();
}

/** Squat banners on bed sheets, torn edges (alpha), text in house paint. */
function bannerCanvas(g: CanvasRenderingContext2D): void {
  const rng = new Rng(1981);
  const rows: Array<[string, string, string]> = [
    ['BESETZT', '#ebe6da', '#b8261c'],
    ['WIR BLEIBEN ALLE', '#e4e0d4', '#16110f'],
    ['RAUCH-HAUS', '#1c1a18', '#f0ece2'],
    ['KEIN ABRISS', '#d8c890', '#16110f'],
  ];
  g.clearRect(0, 0, 1024, 512);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  rows.forEach(([text, bg, fg], r) => {
    const y = r * 128;
    g.fillStyle = bg;
    g.beginPath();
    g.moveTo(6, y + 10);
    for (let x = 6; x <= 1018; x += 24) g.lineTo(x, y + 8 + rng.range(0, 8));
    for (let x = 1018; x >= 6; x -= 24) g.lineTo(x, y + 112 + rng.range(0, 12) - (rng.next() < 0.1 ? 18 : 0));
    g.fill();
    // Folds and grime.
    for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(rng.range(0, 1000), y + 10, rng.range(10, 30), 100); }
    g.fillStyle = fg;
    fitText(g, text, 512 + rng.range(-20, 20), y + 66, 900, 82, 'bold %px Impact, "Arial Black", sans-serif');
    g.fillStyle = 'rgba(80,60,40,0.18)';
    g.fillRect(0, y + 90, 1024, 30);
  });
}

export function xhainMats(materials: Materials): XMats {
  const o: PaintOptions = { flatten: materials.look.flatten, normalMaps: materials.profile.normalMaps, anisotropy: materials.profile.anisotropy };
  const signMap = canvasTex(1024, 1024, (g) => signCanvas(g, false));
  const signGlow = canvasTex(1024, 1024, (g) => signCanvas(g, true));
  const murals = canvasTex(1024, 512, (g) => {
    const rng = new Rng(1990);
    for (let k = 0; k < 8; k++) muralPanel(g, (k % 4) * 256, Math.floor(k / 4) * 256, k, rng);
  }, false, o.anisotropy);
  const beamTex = canvasTex(64, 256, (g) => {
    for (let y = 0; y < 256; y++) {
      const fade = Math.pow(1 - y / 256, 1.4);
      const grd = g.createLinearGradient(0, 0, 64, 0);
      grd.addColorStop(0, 'rgba(255,255,255,0)');
      grd.addColorStop(0.5, `rgba(255,255,255,${0.85 * fade})`);
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(0, y, 64, 1);
    }
  });
  const beam = Materials.glow(beamTex, 0xd8ecff, 0.3);
  beam.side = DoubleSide;
  const X: XMats = {
    steel: materials.surface({ map: paintMetal('#3f6a4a', o, 83, 0.7).map, roughness: 0.6, metalness: 0.35, vertexColors: true }),
    yellow: materials.surface({ map: paintYellowBrick(o.anisotropy), roughness: 0.9, vertexColors: true }),
    signs: materials.surface({ map: signMap, emissiveMap: signGlow, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.55 }),
    murals: materials.surface({ map: murals, roughness: 0.85, vertexColors: true }),
    banners: materials.surface({ map: canvasTex(1024, 512, bannerCanvas), alphaTest: 0.5, doubleSided: true, roughness: 0.95, vertexColors: true }),
    trackBed: materials.surface({ map: canvasTex(256, 256, paintTrackBed, true, o.anisotropy), roughness: 0.95, vertexColors: true }),
    sand: materials.surface({ map: canvasTex(256, 256, paintSand, true, o.anisotropy), roughness: 1, vertexColors: true }),
    cold: Materials.glow(paintGlow('rgba(225,240,255,0.95)', 'rgba(200,225,255,0)'), 0xd8ecff, 0.35),
    beam,
  };
  // T6 (local FLUX.2 klein, `docs/local-ai-assets.md` W1): painted maps replace the code placeholders once
  // loaded; same materials, so no draw call change. The viaduct brick and Wall concrete swap in `makeMats`.
  // P47: tiling surfaces opt into the profile's cap (512 px on Leistung); the murals (pictures) stay at full size.
  const tile = materials.profile.tileEdge;
  swapPaintedMap([X.steel], new URL('../../../assets/textures/xhain/steel.webp', import.meta.url).href, o.anisotropy, true, tile);
  swapPaintedMap([X.yellow], new URL('../../../assets/textures/xhain/yellow-brick.webp', import.meta.url).href, o.anisotropy, true, tile);
  swapPaintedMap([X.sand], new URL('../../../assets/textures/xhain/sand.webp', import.meta.url).href, o.anisotropy, true, tile);
  // East Side Gallery murals: eight painted panels in the same 4 × 2 atlas cells as `muralPanel` (not repeated).
  swapPaintedMap([X.murals], new URL('../../../assets/textures/xhain/murals.webp', import.meta.url).href, o.anisotropy, false);
  // One track per tile across (rails at the same u as `paintTrackBed`), five sleepers along.
  swapPaintedMap([X.trackBed], new URL('../../../assets/textures/xhain/track-bed.webp', import.meta.url).href, o.anisotropy, true, tile);
  return X;
}

/** Track bed tile: one track (3.5 m across) of gravel, five sleepers, rail shadows, weeds and rust. */
function paintTrackBed(g: CanvasRenderingContext2D): void {
  const rng = new Rng(1882);
  g.fillStyle = '#58524b';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rng.pick(['#6c665d', '#4a453f', '#7a7266', '#3d3934', '#665a4c']);
    g.fillRect(rng.range(0, 256), rng.range(0, 256), rng.range(1, 3), rng.range(1, 3));
  }
  for (let k = 0; k < 5; k++) {
    const y = k * 51.2 + 17;
    g.fillStyle = rng.next() < 0.3 ? '#7c7a72' : '#3e3026';
    g.fillRect(36 + rng.range(-3, 3), y, 184, 17);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(36, y + 15, 184, 3);
  }
  for (const u of [75, 181]) {
    g.fillStyle = 'rgba(90,50,25,0.55)';
    g.fillRect(u - 6, 0, 12, 256);
  }
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(${rng.pick(['70,90,40', '95,100,50', '60,70,35'])},${rng.range(0.4, 0.8)})`;
    g.beginPath();
    g.arc(rng.pick([rng.range(0, 30), rng.range(226, 256), rng.range(0, 256)]), rng.range(0, 256), rng.range(3, 10), 0, Math.PI * 2);
    g.fill();
  }
}

/** Raked sand of the death strip: fine rake lines along the strip, a few footprints and weed tufts. */
function paintSand(g: CanvasRenderingContext2D): void {
  const rng = new Rng(1961);
  g.fillStyle = '#b9a67e';
  g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 4) {
    g.fillStyle = `rgba(${x % 8 ? '120,100,70' : '230,215,180'},0.35)`;
    g.fillRect(x + rng.range(-0.5, 0.5), 0, 1.5, 256);
  }
  for (let i = 0; i < 18; i++) {
    g.fillStyle = 'rgba(90,75,50,0.35)';
    g.beginPath();
    g.ellipse(rng.range(0, 256), rng.range(0, 256), 4, 8, rng.range(-0.3, 0.3), 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 10; i++) {
    g.fillStyle = 'rgba(80,95,45,0.7)';
    g.beginPath();
    g.arc(rng.range(0, 256), rng.range(0, 256), rng.range(2, 6), 0, Math.PI * 2);
    g.fill();
  }
}
