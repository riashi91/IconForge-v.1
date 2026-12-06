import type { IcoSize } from "../types";

async function canvasToPngBuffer(canvas: HTMLCanvasElement): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Не вдалося закодувати PNG-шар іконки."));
        return;
      }
      blob.arrayBuffer().then(resolve).catch(reject);
    }, "image/png");
  });
}

function downsampleStepwise(
  sourceCanvas: HTMLCanvasElement,
  targetSize: number
): HTMLCanvasElement {
  let current = sourceCanvas;

  // Progressive 2x downsampling prevents harsh aliasing on 16x16 and 32x32 Windows icons.
  while (current.width >= targetSize * 2 && current.height >= targetSize * 2) {
    const nextW = Math.max(targetSize, Math.floor(current.width / 2));
    const nextH = Math.max(targetSize, Math.floor(current.height / 2));
    const step = document.createElement("canvas");
    step.width = nextW;
    step.height = nextH;
    const ctx = step.getContext("2d");
    if (!ctx) break;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(current, 0, 0, nextW, nextH);
    current = step;
  }

  if (current.width === targetSize && current.height === targetSize) {
    return current;
  }

  const finalCanvas = document.createElement("canvas");
  finalCanvas.width = targetSize;
  finalCanvas.height = targetSize;
  const finalCtx = finalCanvas.getContext("2d");
  if (finalCtx) {
    finalCtx.imageSmoothingEnabled = true;
    finalCtx.imageSmoothingQuality = "high";
    finalCtx.drawImage(current, 0, 0, targetSize, targetSize);
  }
  return finalCanvas;
}

export function encodePngsToIco(
  entries: Array<{ size: number; pngBuffer: ArrayBuffer }>
): Blob {
  const sorted = [...entries].sort((a, b) => a.size - b.size);
  const count = sorted.length;
  const headerSize = 6;
  const entrySize = 16;
  const directorySize = headerSize + count * entrySize;

  const totalImageBytes = sorted.reduce(
    (sum, item) => sum + item.pngBuffer.byteLength,
    0
  );
  const outputBuffer = new ArrayBuffer(directorySize + totalImageBytes);
  const view = new DataView(outputBuffer);
  const bytes = new Uint8Array(outputBuffer);

  // ICONDIR header
  view.setUint16(0, 0, true); // Reserved = 0
  view.setUint16(2, 1, true); // Type = 1 (ICO)
  view.setUint16(4, count, true); // Image count

  let offset = directorySize;
  for (let i = 0; i < count; i++) {
    const { size, pngBuffer } = sorted[i];
    const dirOffset = headerSize + i * entrySize;
    const dim = size >= 256 ? 0 : size;

    view.setUint8(dirOffset + 0, dim); // bWidth (0 => 256)
    view.setUint8(dirOffset + 1, dim); // bHeight (0 => 256)
    view.setUint8(dirOffset + 2, 0); // bColorCount (0 for >= 8bpp / PNG)
    view.setUint8(dirOffset + 3, 0); // bReserved
    view.setUint16(dirOffset + 4, 1, true); // wPlanes
    view.setUint16(dirOffset + 6, 32, true); // wBitCount (32-bit RGBA)
    view.setUint32(dirOffset + 8, pngBuffer.byteLength, true); // dwBytesInRes
    view.setUint32(dirOffset + 12, offset, true); // dwImageOffset

    bytes.set(new Uint8Array(pngBuffer), offset);
    offset += pngBuffer.byteLength;
  }

  return new Blob([outputBuffer], { type: "image/x-icon" });
}

export async function buildIcoFromCanvas(
  sourceCanvas: HTMLCanvasElement,
  sizes: IcoSize[]
): Promise<{ blob: Blob; byteSize: number }> {
  const uniqueSizes = Array.from(new Set(sizes)).sort((a, b) => a - b);
  if (uniqueSizes.length === 0) {
    throw new Error("Оберіть хоча б один розмір іконки для .ico файлу.");
  }

  const entries = await Promise.all(
    uniqueSizes.map(async (size) => {
      const sizedCanvas = downsampleStepwise(sourceCanvas, size);
      const pngBuffer = await canvasToPngBuffer(sizedCanvas);
      return { size, pngBuffer };
    })
  );

  const blob = encodePngsToIco(entries);
  return { blob, byteSize: blob.size };
}
