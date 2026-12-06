import type { CleanupSettings, IcoSize } from "../types";
import { buildIcoFromCanvas } from "./icoEncoder";

const WORK_DIM = 512;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Не вдалося завантажити зображення."));
    img.src = src;
  });
}

function colorDistance(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  // Weighted perceptual RGB distance + max-channel sensitivity to prevent pastel/gray halos
  const weighted = Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
  const maxChan = Math.max(Math.abs(dr), Math.abs(dg), Math.abs(db));
  return weighted * 0.75 + maxChan * 0.25;
}

interface RgbSample {
  r: number;
  g: number;
  b: number;
}

function sampleBorderPalette(
  data: Uint8ClampedArray,
  width: number,
  height: number
): RgbSample[] {
  const samples: RgbSample[] = [];
  const step = Math.max(1, Math.floor(Math.min(width, height) / 40));

  const tryPush = (x: number, y: number) => {
    const idx = (y * width + x) * 4;
    if (data[idx + 3] < 180) return;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const exists = samples.some(
      (s) => colorDistance(s.r, s.g, s.b, r, g, b) < 14
    );
    if (!exists && samples.length < 24) {
      samples.push({ r, g, b });
    }
  };

  for (let x = 0; x < width; x += step) {
    tryPush(x, 0);
    tryPush(x, Math.min(2, height - 1));
    tryPush(x, height - 1);
    tryPush(x, Math.max(0, height - 3));
  }
  for (let y = 0; y < height; y += step) {
    tryPush(0, y);
    tryPush(Math.min(2, width - 1), y);
    tryPush(width - 1, y);
    tryPush(Math.max(0, width - 3), y);
  }

  if (samples.length === 0) {
    samples.push({ r: 255, g: 255, b: 255 });
  }
  return samples;
}

function closestPaletteSample(
  r: number,
  g: number,
  b: number,
  palette: RgbSample[]
): { sample: RgbSample; dist: number } {
  let bestDist = Infinity;
  let bestSample = palette[0];
  for (let i = 0; i < palette.length; i++) {
    const d = colorDistance(r, g, b, palette[i].r, palette[i].g, palette[i].b);
    if (d < bestDist) {
      bestDist = d;
      bestSample = palette[i];
    }
  }
  return { sample: bestSample, dist: bestDist };
}

function floodFillExteriorBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance: number
): RgbSample[] {
  const palette = sampleBorderPalette(data, width, height);
  const visited = new Uint8Array(width * height);
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  // Slightly broader perceptual threshold so compressed / shaded backgrounds clear cleanly
  const threshold = 10 + tolerance * 1.35;

  const enqueueIfBg = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p]) return;
    const idx = p * 4;
    const a = data[idx + 3];
    if (a < 25) {
      visited[p] = 1;
      data[idx + 3] = 0;
      queue[tail++] = p;
      return;
    }
    const { dist } = closestPaletteSample(
      data[idx],
      data[idx + 1],
      data[idx + 2],
      palette
    );
    if (dist <= threshold) {
      visited[p] = 1;
      data[idx + 3] = 0;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < width; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(width - 1, y);
  }

  // 8-connected BFS reaches diagonal pockets around corners cleanly
  const dx = [1, -1, 0, 0, 1, 1, -1, -1];
  const dy = [0, 0, 1, -1, 1, -1, 1, -1];

  while (head < tail) {
    const curr = queue[head++];
    const cx = curr % width;
    const cy = (curr - cx) / width;

    for (let dir = 0; dir < 8; dir++) {
      const nx = cx + dx[dir];
      const ny = cy + dy[dir];
      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
      const np = ny * width + nx;
      if (visited[np]) continue;

      const idx = np * 4;
      const a = data[idx + 3];
      if (a < 25) {
        visited[np] = 1;
        data[idx + 3] = 0;
        queue[tail++] = np;
        continue;
      }

      const { dist } = closestPaletteSample(
        data[idx],
        data[idx + 1],
        data[idx + 2],
        palette
      );

      // Allow slightly softer local continuity when stepping from already-cleared bg pixel
      const localDelta = colorDistance(
        data[idx],
        data[idx + 1],
        data[idx + 2],
        data[curr * 4],
        data[curr * 4 + 1],
        data[curr * 4 + 2]
      );

      if (dist <= threshold || (dist <= threshold * 1.28 && localDelta <= 18)) {
        visited[np] = 1;
        data[idx + 3] = 0;
        queue[tail++] = np;
      }
    }
  }

  return palette;
}

function clearEnclosedBackgroundPockets(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  palette: RgbSample[],
  tolerance: number
): void {
  const threshold = (8 + tolerance * 1.15) * 0.88;
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const component: number[] = [];

  const dx = [1, -1, 0, 0];
  const dy = [0, 0, 1, -1];

  for (let i = 0; i < total; i++) {
    if (visited[i] || data[i * 4 + 3] <= 24) continue;

    const { dist } = closestPaletteSample(
      data[i * 4],
      data[i * 4 + 1],
      data[i * 4 + 2],
      palette
    );
    if (dist > threshold) continue;

    let head = 0;
    let tail = 0;
    visited[i] = 1;
    queue[tail++] = i;
    component.length = 0;
    let touchesOpaqueForeground = false;

    while (head < tail) {
      const curr = queue[head++];
      component.push(curr);
      const cx = curr % width;
      const cy = (curr - cx) / width;

      for (let d = 0; d < 4; d++) {
        const nx = cx + dx[d];
        const ny = cy + dy[d];
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const np = ny * width + nx;
        const na = data[np * 4 + 3];
        if (na <= 24) continue;
        if (visited[np]) continue;

        const ndist = closestPaletteSample(
          data[np * 4],
          data[np * 4 + 1],
          data[np * 4 + 2],
          palette
        ).dist;

        if (ndist <= threshold) {
          visited[np] = 1;
          queue[tail++] = np;
        } else {
          touchesOpaqueForeground = true;
        }
      }
    }

    // Clear enclosed background pocket if it is surrounded by foreground (e.g. handle/ring)
    if (touchesOpaqueForeground && component.length >= 6) {
      for (let k = 0; k < component.length; k++) {
        data[component[k] * 4 + 3] = 0;
      }
    }
  }
}

function removeNoiseIslands(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  minIslandPixels: number
): void {
  if (minIslandPixels <= 0) return;

  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  const componentPixels: number[] = [];

  const dx = [1, -1, 0, 0, 1, 1, -1, -1];
  const dy = [0, 0, 1, -1, 1, -1, 1, -1];

  const components: Int32Array[] = [];
  let maxLen = 0;

  for (let i = 0; i < total; i++) {
    if (visited[i] || data[i * 4 + 3] <= 24) continue;

    let head = 0;
    let tail = 0;
    visited[i] = 1;
    queue[tail++] = i;
    componentPixels.length = 0;

    while (head < tail) {
      const curr = queue[head++];
      componentPixels.push(curr);
      const cx = curr % width;
      const cy = (curr - cx) / width;

      for (let d = 0; d < 8; d++) {
        const nx = cx + dx[d];
        const ny = cy + dy[d];
        if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;
        const np = ny * width + nx;
        if (visited[np] || data[np * 4 + 3] <= 24) continue;
        visited[np] = 1;
        queue[tail++] = np;
      }
    }

    const copy = new Int32Array(componentPixels);
    components.push(copy);
    if (copy.length > maxLen) maxLen = copy.length;
  }

  for (const comp of components) {
    if (comp.length < maxLen && comp.length <= minIslandPixels) {
      for (let i = 0; i < comp.length; i++) {
        data[comp[i] * 4 + 3] = 0;
      }
    }
  }
}

function defringeAndDecontaminateEdges(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  palette: RgbSample[],
  tolerance: number,
  strength: number
): void {
  if (strength <= 0) return;

  const baseThreshold = 12 + tolerance * 1.35;
  const haloMaxDist = baseThreshold * (1.2 + strength * 0.35);

  // Multi-ring edge defringing + RGB color decontamination removes stubborn light/dark halos
  for (let pass = 0; pass < strength; pass++) {
    const snapshot = new Uint8ClampedArray(data);

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4;
        const alpha = snapshot[idx + 3];
        if (alpha === 0) continue;

        let transparentCount = 0;
        let minNeighborAlpha = 255;

        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            if (ox === 0 && oy === 0) continue;
            const na = snapshot[((y + oy) * width + (x + ox)) * 4 + 3];
            if (na < 16) transparentCount++;
            if (na < minNeighborAlpha) minNeighborAlpha = na;
          }
        }

        if (transparentCount === 0 && minNeighborAlpha > 140) continue;

        const r = snapshot[idx];
        const g = snapshot[idx + 1];
        const b = snapshot[idx + 2];
        const { sample: bg, dist } = closestPaletteSample(r, g, b, palette);

        if (dist <= baseThreshold * 0.95) {
          // Very close to background color right on the edge -> erase completely
          data[idx + 3] = 0;
          continue;
        }

        if (dist < haloMaxDist) {
          const factor = Math.max(
            0,
            Math.min(
              1,
              (dist - baseThreshold * 0.85) /
                Math.max(12, haloMaxDist - baseThreshold * 0.85)
            )
          );
          const newAlpha = Math.round(alpha * Math.pow(factor, 1.35));
          data[idx + 3] = newAlpha;

          // Decontaminate RGB: remove background color bleed from anti-aliased rim pixel
          if (newAlpha > 8 && factor > 0.12 && factor < 0.96) {
            const blend = Math.max(0.28, factor);
            data[idx] = Math.max(
              0,
              Math.min(255, Math.round((r - (1 - blend) * bg.r) / blend))
            );
            data[idx + 1] = Math.max(
              0,
              Math.min(255, Math.round((g - (1 - blend) * bg.g) / blend))
            );
            data[idx + 2] = Math.max(
              0,
              Math.min(255, Math.round((b - (1 - blend) * bg.b) / blend))
            );
          }
        } else if (transparentCount >= 6) {
          // Prune isolated 1px corner spikes
          data[idx + 3] = Math.round(alpha * 0.35);
        }
      }
    }
  }
}

function findOpaqueBounds(
  data: Uint8ClampedArray,
  width: number,
  height: number
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = data[(y * width + x) * 4 + 3];
      if (a > 18) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return { minX, minY, maxX, maxY };
}

export async function processImageToIconArtifacts(
  imageUrl: string,
  settings: CleanupSettings,
  sizes: IcoSize[]
): Promise<{
  previewUrl: string;
  icoBlob: Blob;
  icoSizeBytes: number;
}> {
  const img = await loadImage(imageUrl);

  const scale = Math.min(WORK_DIM / img.width, WORK_DIM / img.height, 1);
  const srcW = Math.max(16, Math.round(img.width * scale));
  const srcH = Math.max(16, Math.round(img.height * scale));

  const workCanvas = document.createElement("canvas");
  workCanvas.width = srcW;
  workCanvas.height = srcH;
  const workCtx = workCanvas.getContext("2d", { willReadFrequently: true });
  if (!workCtx) {
    throw new Error("Браузер не підтримує Canvas 2D для обробки зображень.");
  }

  workCtx.drawImage(img, 0, 0, srcW, srcH);
  const imgData = workCtx.getImageData(0, 0, srcW, srcH);
  const { data } = imgData;

  if (settings.removeBackground) {
    const palette = floodFillExteriorBackground(
      data,
      srcW,
      srcH,
      settings.tolerance
    );

    if (settings.cleanInnerHoles) {
      clearEnclosedBackgroundPockets(
        data,
        srcW,
        srcH,
        palette,
        settings.tolerance
      );
    }

    const scaledDespeckle = Math.round(
      settings.despeckle * ((srcW * srcH) / (512 * 512))
    );
    removeNoiseIslands(data, srcW, srcH, scaledDespeckle);

    defringeAndDecontaminateEdges(
      data,
      srcW,
      srcH,
      palette,
      settings.tolerance,
      settings.feather
    );

    workCtx.putImageData(imgData, 0, 0);
  }

  const bounds = findOpaqueBounds(data, srcW, srcH);

  const finalCanvas = document.createElement("canvas");
  finalCanvas.width = WORK_DIM;
  finalCanvas.height = WORK_DIM;
  const finalCtx = finalCanvas.getContext("2d");
  if (!finalCtx) {
    throw new Error("Не вдалося створити полотно іконки.");
  }

  if (settings.backgroundMode === "white") {
    finalCtx.fillStyle = "#FFFFFF";
    finalCtx.fillRect(0, 0, WORK_DIM, WORK_DIM);
  } else {
    finalCtx.clearRect(0, 0, WORK_DIM, WORK_DIM);
  }

  if (bounds) {
    const cropW = bounds.maxX - bounds.minX + 1;
    const cropH = bounds.maxY - bounds.minY + 1;
    const padPx = Math.round((WORK_DIM * settings.paddingPercent) / 100);
    const maxTarget = Math.max(32, WORK_DIM - padPx * 2);
    const fitScale = Math.min(maxTarget / cropW, maxTarget / cropH);
    const drawW = Math.round(cropW * fitScale);
    const drawH = Math.round(cropH * fitScale);
    const drawX = Math.round((WORK_DIM - drawW) / 2);
    const drawY = Math.round((WORK_DIM - drawH) / 2);

    finalCtx.imageSmoothingEnabled = true;
    finalCtx.imageSmoothingQuality = "high";
    finalCtx.drawImage(
      workCanvas,
      bounds.minX,
      bounds.minY,
      cropW,
      cropH,
      drawX,
      drawY,
      drawW,
      drawH
    );
  } else {
    finalCtx.drawImage(workCanvas, 0, 0, WORK_DIM, WORK_DIM);
  }

  const previewUrl = finalCanvas.toDataURL("image/png");
  const { blob: icoBlob, byteSize: icoSizeBytes } = await buildIcoFromCanvas(
    finalCanvas,
    sizes
  );

  return { previewUrl, icoBlob, icoSizeBytes };
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Помилка читання файлу ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export function parseDataUrlBase64(dataUrl: string): {
  mimeType: string;
  base64: string;
} {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Некоректний формат зображення.");
  }
  return { mimeType: match[1], base64: match[2] };
}
