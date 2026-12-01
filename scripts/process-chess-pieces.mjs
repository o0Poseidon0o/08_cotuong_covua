import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const UPLOAD_DIR =
  'C:/Users/Poseiden/.gemini/antigravity/brain/6009374a-0c8e-4d6c-9894-942654bfcf1e/.user_uploaded';
const OUT_DIR = path.resolve(process.cwd(), 'public/assets/chess');

const CHESS_SOURCES = {
  king: 'media_1796115289162_fda18daf.jpg',
  rook: 'media_1796115289177_e8544ae8.jpg',
  bishop: 'media_1796115289179_d874d3ad.jpg',
  queen: 'media_1796115289185_3928216f.jpg',
  knight: 'media_1796115289194_82cc68a6.jpg',
  pawn: 'media_1796115289196_60bf7c44.jpg',
};

const TARGET_SIZE = 768;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function getLum(px, idx) {
  const o = idx * 4;
  return 0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2];
}

function getChroma(px, idx) {
  const o = idx * 4;
  return Math.max(px[o], px[o + 1], px[o + 2]) - Math.min(px[o], px[o + 1], px[o + 2]);
}

async function processChessPiece(name, filename) {
  const inputPath = path.join(UPLOAD_DIR, filename);
  if (!fs.existsSync(inputPath)) {
    throw new Error(`Missing source image: ${inputPath}`);
  }

  const { data, info } = await sharp(inputPath)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = info.width;
  const h = info.height;
  const total = w * h;
  const px = new Uint8ClampedArray(data);

  // Precompute luminance & local gradient magnitude (helps separate smooth soft floor horizon haze
  // in King / Knight studio photos from crisp speckled stone statue edges!)
  const lum = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    lum[i] = getLum(px, i);
  }

  const grad = new Float32Array(total);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const gx = lum[i + 1] - lum[i - 1];
      const gy = lum[i + w] - lum[i - w];
      grad[i] = Math.hypot(gx, gy);
    }
  }

  const bgMask = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  // For King (which has a blurred soft grey studio horizon band at y ~ 65%..85% near outer sides),
  // smooth low-gradient pixels outside the central vertical silhouette corridor are clearly background haze!
  const isBgPixel = (idx) => {
    const l = lum[idx];
    const ch = getChroma(px, idx);
    if (l > 242 && ch < 14) return true;
    // Soft grey studio backdrop / blurred floor shadow: very low texture gradient & neutral light grey
    const x = idx % w;
    const g = grad[idx];
    if (l > 232 && ch < 12 && g < 7) return true;
    // Handle the King's soft blurred grey backdrop bar on the far left/right outside the cloak
    if (name === 'king') {
      const distFromCenterX = Math.abs(x - w * 0.5) / (w * 0.5);
      if (distFromCenterX > 0.27 && l > 148 && ch < 12 && g < 6.5) {
        return true;
      }
    }
    return false;
  };

  const trySeed = (x, y) => {
    const idx = y * w + x;
    if (bgMask[idx]) return;
    if (isBgPixel(idx)) {
      bgMask[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x, 0);
    trySeed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    trySeed(0, y);
    trySeed(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x + 1 < w ? idx + 1 : -1,
      y > 0 ? idx - w : -1,
      y + 1 < h ? idx + w : -1,
    ];
    for (let k = 0; k < 4; k++) {
      const nIdx = neighbors[k];
      if (nIdx < 0 || bgMask[nIdx]) continue;
      if (isBgPixel(nIdx)) {
        bgMask[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    }
  }

  // Enclosed pure-white studio gaps (e.g. between Bishop's staff & arm, Knight's reins & legs, flail chain)
  const holeVisited = new Uint8Array(total);
  const comp = [];
  for (let i = 0; i < total; i++) {
    if (bgMask[i] || holeVisited[i]) continue;
    if (!(lum[i] > 235 && getChroma(px, i) < 12)) continue;

    comp.length = 0;
    let qh = 0;
    let qt = 0;
    queue[qt++] = i;
    holeVisited[i] = 1;
    while (qh < qt) {
      const idx = queue[qh++];
      comp.push(idx);
      const x = idx % w;
      const y = (idx - x) / w;
      const neighbors = [
        x > 0 ? idx - 1 : -1,
        x + 1 < w ? idx + 1 : -1,
        y > 0 ? idx - w : -1,
        y + 1 < h ? idx + w : -1,
      ];
      for (let k = 0; k < 4; k++) {
        const nIdx = neighbors[k];
        if (nIdx < 0 || bgMask[nIdx] || holeVisited[nIdx]) continue;
        if (lum[nIdx] > 235 && getChroma(px, nIdx) < 12) {
          holeVisited[nIdx] = 1;
          queue[qt++] = nIdx;
        }
      }
    }
    if (comp.length >= 45) {
      for (let k = 0; k < comp.length; k++) bgMask[comp[k]] = 1;
    }
  }

  // Keep only the main statue connected component (cleans corner sparkles & stray shadow wisps)
  const fgVisited = new Uint8Array(total);
  const fgComps = [];
  for (let i = 0; i < total; i++) {
    if (bgMask[i] || fgVisited[i]) continue;
    let qh = 0;
    let qt = 0;
    const pixels = [];
    queue[qt++] = i;
    fgVisited[i] = 1;
    while (qh < qt) {
      const idx = queue[qh++];
      pixels.push(idx);
      const x = idx % w;
      const y = (idx - x) / w;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const nIdx = ny * w + nx;
          if (!bgMask[nIdx] && !fgVisited[nIdx]) {
            fgVisited[nIdx] = 1;
            queue[qt++] = nIdx;
          }
        }
      }
    }
    fgComps.push(pixels);
  }
  fgComps.sort((a, b) => b.length - a.length);
  const mainSize = fgComps[0]?.length ?? 0;
  for (let c = 1; c < fgComps.length; c++) {
    if (fgComps[c].length < mainSize * 0.01) {
      for (const idx of fgComps[c]) bgMask[idx] = 1;
    }
  }

  // Soft edge feathering & white fringe decontamination
  const alpha = new Float32Array(total);
  for (let i = 0; i < total; i++) alpha[i] = bgMask[i] ? 0 : 1;

  const distToBg = new Uint8Array(total);
  distToBg.fill(255);
  head = 0;
  tail = 0;
  for (let i = 0; i < total; i++) {
    if (bgMask[i]) {
      distToBg[i] = 0;
      queue[tail++] = i;
    }
  }
  while (head < tail) {
    const idx = queue[head++];
    const d = distToBg[idx];
    if (d >= 4) continue;
    const x = idx % w;
    const y = (idx - x) / w;
    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x + 1 < w ? idx + 1 : -1,
      y > 0 ? idx - w : -1,
      y + 1 < h ? idx + w : -1,
    ];
    for (let k = 0; k < 4; k++) {
      const nIdx = neighbors[k];
      if (nIdx >= 0 && distToBg[nIdx] > d + 1) {
        distToBg[nIdx] = d + 1;
        queue[tail++] = nIdx;
      }
    }
  }

  for (let i = 0; i < total; i++) {
    const d = distToBg[i];
    if (d === 0 || d > 2) continue;
    const l = lum[i];
    if (d === 1 && l > 208) {
      alpha[i] = clamp((246 - l) / 48, 0.15, 0.9);
    } else if (d === 2 && l > 224) {
      alpha[i] = clamp((248 - l) / 30, 0.4, 1.0);
    }
  }

  const origPx = new Uint8ClampedArray(px);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const a = alpha[i];
      const o = i * 4;
      if (a <= 0.01) {
        px[o] = 0;
        px[o + 1] = 0;
        px[o + 2] = 0;
        px[o + 3] = 0;
        continue;
      }
      if (a < 0.96 || distToBg[i] === 1) {
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let cnt = 0;
        for (let dy = -2; dy <= 2; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -2; dx <= 2; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            const ni = ny * w + nx;
            if (alpha[ni] >= 0.98 && distToBg[ni] >= 2) {
              const no = ni * 4;
              sr += origPx[no];
              sg += origPx[no + 1];
              sb += origPx[no + 2];
              cnt++;
            }
          }
        }
        if (cnt > 0) {
          const mix = a < 0.85 ? 0.82 : 0.45;
          px[o] = clamp(Math.round(origPx[o] * (1 - mix) + (sr / cnt) * mix), 0, 255);
          px[o + 1] = clamp(Math.round(origPx[o + 1] * (1 - mix) + (sg / cnt) * mix), 0, 255);
          px[o + 2] = clamp(Math.round(origPx[o + 2] * (1 - mix) + (sb / cnt) * mix), 0, 255);
        }
      }
      px[o + 3] = clamp(Math.round(a * 255), 0, 255);
    }
  }

  // Tight crop + uniform bottom-aligned 768x768 canvas
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (px[(y * w + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const margin = 16;
  const maxContent = TARGET_SIZE - margin * 2;
  const scale = Math.min(maxContent / cropW, maxContent / cropH);
  const resizedW = Math.max(1, Math.round(cropW * scale));
  const resizedH = Math.max(1, Math.round(cropH * scale));
  const leftPad = Math.floor((TARGET_SIZE - resizedW) / 2);
  const topPad = Math.max(0, TARGET_SIZE - resizedH - 10);

  const croppedBuf = await sharp(Buffer.from(px), {
    raw: { width: w, height: h, channels: 4 },
  })
    .extract({ left: minX, top: minY, width: cropW, height: cropH })
    .resize(resizedW, resizedH, { kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer();

  const composed = sharp({
    create: {
      width: TARGET_SIZE,
      height: TARGET_SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  }).composite([{ input: croppedBuf, left: leftPad, top: topPad }]);

  const outColorPath = path.join(OUT_DIR, `${name}.png`);
  await composed.clone().png({ compressionLevel: 9 }).toFile(outColorPath);

  // Generate 2.5D Sculpted Stone Relief Normal Map
  const finalRaw = await composed.clone().raw().toBuffer();
  const S = TARGET_SIZE;
  const S2 = S * S;

  const dist = new Float32Array(S2);
  const INF = 1e6;
  for (let i = 0; i < S2; i++) {
    dist[i] = finalRaw[i * 4 + 3] > 32 ? INF : 0;
  }
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = y * S + x;
      let d = dist[i];
      if (d === 0) continue;
      if (x > 0) d = Math.min(d, dist[i - 1] + 1);
      if (y > 0) d = Math.min(d, dist[i - S] + 1);
      if (x > 0 && y > 0) d = Math.min(d, dist[i - S - 1] + 1.414);
      if (x + 1 < S && y > 0) d = Math.min(d, dist[i - S + 1] + 1.414);
      dist[i] = d;
    }
  }
  for (let y = S - 1; y >= 0; y--) {
    for (let x = S - 1; x >= 0; x--) {
      const i = y * S + x;
      let d = dist[i];
      if (d === 0) continue;
      if (x + 1 < S) d = Math.min(d, dist[i + 1] + 1);
      if (y + 1 < S) d = Math.min(d, dist[i + S] + 1);
      if (x + 1 < S && y + 1 < S) d = Math.min(d, dist[i + S + 1] + 1.414);
      if (x > 0 && y + 1 < S) d = Math.min(d, dist[i + S - 1] + 1.414);
      dist[i] = d;
    }
  }

  const height = new Float32Array(S2);
  for (let i = 0; i < S2; i++) {
    const o = i * 4;
    if (finalRaw[o + 3] < 15) {
      height[i] = 0;
      continue;
    }
    const l = (0.299 * finalRaw[o] + 0.587 * finalRaw[o + 1] + 0.114 * finalRaw[o + 2]) / 255;
    const macro = Math.sqrt(clamp(dist[i] / 46, 0, 1));
    height[i] = macro * 0.55 + l * 0.45;
  }

  const normalBuf = Buffer.alloc(S2 * 3);
  const strength = 4.6;
  for (let y = 0; y < S; y++) {
    const ym = y > 0 ? y - 1 : 0;
    const yp = y + 1 < S ? y + 1 : S - 1;
    for (let x = 0; x < S; x++) {
      const xm = x > 0 ? x - 1 : 0;
      const xp = x + 1 < S ? x + 1 : S - 1;
      const tl = height[ym * S + xm];
      const tc = height[ym * S + x];
      const tr = height[ym * S + xp];
      const ml = height[y * S + xm];
      const mr = height[y * S + xp];
      const bl = height[yp * S + xm];
      const bc = height[yp * S + x];
      const br = height[yp * S + xp];

      const gx = tr + 2 * mr + br - (tl + 2 * ml + bl);
      const gy = bl + 2 * bc + br - (tl + 2 * tc + tr);

      let nx = -gx * strength;
      let ny = gy * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const no = (y * S + x) * 3;
      normalBuf[no] = clamp(Math.round((nx * 0.5 + 0.5) * 255), 0, 255);
      normalBuf[no + 1] = clamp(Math.round((ny * 0.5 + 0.5) * 255), 0, 255);
      normalBuf[no + 2] = clamp(Math.round((nz * 0.5 + 0.5) * 255), 0, 255);
    }
  }

  const outNormalPath = path.join(OUT_DIR, `${name}_normal.png`);
  await sharp(normalBuf, { raw: { width: S, height: S, channels: 3 } })
    .blur(0.6)
    .png({ compressionLevel: 9 })
    .toFile(outNormalPath);

  console.log(
    `Processed chess ${name.padEnd(7)} | crop ${cropW}x${cropH} -> ${resizedW}x${resizedH} (aspect ${(cropW / cropH).toFixed(2)})`
  );
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, filename] of Object.entries(CHESS_SOURCES)) {
    await processChessPiece(name, filename);
  }
  console.log(`\nAll 6 Wizard's Chess 2.5D textures + normal maps saved to ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
