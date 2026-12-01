import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const UPLOAD_DIR =
  'C:/Users/Poseiden/.gemini/antigravity/brain/6009374a-0c8e-4d6c-9894-942654bfcf1e/.user_uploaded';
const OUT_DIR = path.resolve(process.cwd(), 'public/assets/pieces');

const PIECE_SOURCES = {
  chariot: 'media_1796111264847_64cb742f.jpg',
  horse: 'media_1796111264847_21edbcf6.jpg',
  cannon: 'media_1796111264861_601ebd1b.jpg',
  advisor: 'media_1796111264875_0e2341bf.jpg',
  elephant: 'media_1796111264878_57e542d5.jpg',
  general: 'media_1796111264882_24356f75.jpg',
  soldier: 'media_1796111264883_9248f3fe.jpg',
};

const TARGET_SIZE = 768;

function isNearWhiteBg(r, g, b) {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const chroma = maxC - minC;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return (lum > 232 && chroma < 24) || (minC > 240 && chroma < 18);
}

function isSoftWhiteBorder(r, g, b) {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const chroma = maxC - minC;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return lum > 205 && chroma < 28;
}

function isInteriorWhiteHole(r, g, b) {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const chroma = maxC - minC;
  return minC > 236 && chroma < 14;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

async function processPiece(name, filename) {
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
  const bgMask = new Uint8Array(total); // 1 = transparent background

  // 1) Flood-fill exterior pure/near-white background from all 4 image edges
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (x, y) => {
    const idx = y * w + x;
    if (bgMask[idx]) return;
    const o = idx * 4;
    if (isNearWhiteBg(px[o], px[o + 1], px[o + 2])) {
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
    for (let i = 0; i < 4; i++) {
      const nIdx = neighbors[i];
      if (nIdx < 0 || bgMask[nIdx]) continue;
      const o = nIdx * 4;
      if (isNearWhiteBg(px[o], px[o + 1], px[o + 2])) {
        bgMask[nIdx] = 1;
        queue[tail++] = nIdx;
      }
    }
  }

  // 2) Detect enclosed pure-white gaps (between horse legs, catapult struts, spears, flags)
  const holeVisited = new Uint8Array(total);
  const compIndices = [];
  for (let i = 0; i < total; i++) {
    if (bgMask[i] || holeVisited[i]) continue;
    const o = i * 4;
    if (!isInteriorWhiteHole(px[o], px[o + 1], px[o + 2])) continue;

    compIndices.length = 0;
    let qh = 0;
    let qt = 0;
    queue[qt++] = i;
    holeVisited[i] = 1;

    while (qh < qt) {
      const idx = queue[qh++];
      compIndices.push(idx);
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
        const no = nIdx * 4;
        if (isInteriorWhiteHole(px[no], px[no + 1], px[no + 2])) {
          holeVisited[nIdx] = 1;
          queue[qt++] = nIdx;
        }
      }
    }

    // Any pure-white interior gap of >= 10 pixels is background sky/gap, not a bronze highlight
    if (compIndices.length >= 10) {
      for (let k = 0; k < compIndices.length; k++) {
        bgMask[compIndices[k]] = 1;
      }
    }
  }

  // 3) Remove isolated corner watermarks / dust specks (keep only main statue component)
  const fgVisited = new Uint8Array(total);
  const fgComponents = [];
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
    fgComponents.push(pixels);
  }

  fgComponents.sort((a, b) => b.length - a.length);
  const mainSize = fgComponents[0]?.length ?? 0;
  for (let c = 1; c < fgComponents.length; c++) {
    // Discard small disconnected artifacts (e.g. corner sparkles or floor shadow specks)
    if (fgComponents[c].length < mainSize * 0.008) {
      for (const idx of fgComponents[c]) {
        bgMask[idx] = 1;
      }
    }
  }

  // 4) Compute soft alpha + color decontamination along silhouette edges (kills white fringe!)
  const alpha = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    alpha[i] = bgMask[i] ? 0 : 1;
  }

  // Softly erode / feather pixels immediately touching background if they are light neutral fringe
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

  // Feather bright anti-aliased fringe within 2px of background
  for (let i = 0; i < total; i++) {
    const d = distToBg[i];
    if (d === 0 || d > 2) continue;
    const o = i * 4;
    const r = px[o];
    const g = px[o + 1];
    const b = px[o + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (isSoftWhiteBorder(r, g, b)) {
      const t = clamp((242 - lum) / 48, 0, 1);
      alpha[i] = d === 1 ? t * 0.65 : Math.max(t, 0.35);
    } else if (d === 1 && lum > 175) {
      alpha[i] = clamp((245 - lum) / 75, 0.2, 1);
    }
  }

  // Decontaminate RGB of semi-transparent edge pixels using nearest solid interior bronze color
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

      if (a < 0.98 || distToBg[i] === 1) {
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let count = 0;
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
              count++;
            }
          }
        }
        if (count > 0) {
          const nr = sr / count;
          const ng = sg / count;
          const nb = sb / count;
          const mix = a < 0.85 ? 0.85 : 0.5;
          px[o] = clamp(Math.round(origPx[o] * (1 - mix) + nr * mix), 0, 255);
          px[o + 1] = clamp(Math.round(origPx[o + 1] * (1 - mix) + ng * mix), 0, 255);
          px[o + 2] = clamp(Math.round(origPx[o + 2] * (1 - mix) + nb * mix), 0, 255);
        } else {
          // Reverse white matting fallback: F = (C - (1-a)*255) / a
          const safeA = Math.max(a, 0.25);
          px[o] = clamp(Math.round((origPx[o] - (1 - a) * 255) / safeA), 0, 255);
          px[o + 1] = clamp(Math.round((origPx[o + 1] - (1 - a) * 255) / safeA), 0, 255);
          px[o + 2] = clamp(Math.round((origPx[o + 2] - (1 - a) * 255) / safeA), 0, 255);
        }
      }
      px[o + 3] = clamp(Math.round(a * 255), 0, 255);
    }
  }

  // 5) Find tight bounding box of visible statue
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
  // Bottom-aligned with small 10px floor breathing room so every statue anchors cleanly on its 3D base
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

  // 6) Generate 2.5D Sculpted Normal Map (macro silhouette relief + micro luminance carvings)
  const finalRaw = await composed.clone().raw().toBuffer();
  const S = TARGET_SIZE;
  const S2 = S * S;

  // Approximate Euclidean distance transform from transparent edges (macro sculpted volume)
  const dist = new Float32Array(S2);
  const INF = 1e6;
  for (let i = 0; i < S2; i++) {
    dist[i] = finalRaw[i * 4 + 3] > 32 ? INF : 0;
  }
  // Forward pass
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
  // Backward pass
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

  // Build combined relief height map
  const height = new Float32Array(S2);
  for (let i = 0; i < S2; i++) {
    const o = i * 4;
    const a = finalRaw[o + 3] / 255;
    if (a < 0.05) {
      height[i] = 0;
      continue;
    }
    const lum = (0.299 * finalRaw[o] + 0.587 * finalRaw[o + 1] + 0.114 * finalRaw[o + 2]) / 255;
    const macro = Math.sqrt(clamp(dist[i] / 52, 0, 1));
    height[i] = macro * 0.58 + lum * 0.42;
  }

  // Sobel filter -> Tangent-space Normal Map
  const normalBuf = Buffer.alloc(S2 * 3);
  const strength = 4.2;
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
    `Processed ${name.padEnd(8)} | crop ${cropW}x${cropH} -> ${resizedW}x${resizedH} (aspect ${(cropW / cropH).toFixed(2)})`
  );
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, filename] of Object.entries(PIECE_SOURCES)) {
    await processPiece(name, filename);
  }
  console.log(`\nAll 7 Xiangqi 2.5D piece textures + normal maps saved to ${OUT_DIR}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
