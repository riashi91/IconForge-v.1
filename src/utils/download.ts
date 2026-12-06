import JSZip from "jszip";
import type { IconItem } from "../types";

export function sanitizeFileName(name: string, fallback = "folder_icon"): string {
  const cleaned = name
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .replace(/\s+/g, "_")
    .replace(/\.ico$/i, "");
  return cleaned || fallback;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadSingleIco(item: IconItem): void {
  if (!item.icoBlob) return;
  const safeName = sanitizeFileName(item.name);
  triggerBlobDownload(item.icoBlob, `${safeName}.ico`);
}

export async function downloadBatchZip(items: IconItem[]): Promise<void> {
  const readyItems = items.filter((item) => item.status === "ready" && item.icoBlob);
  if (readyItems.length === 0) return;

  const zip = new JSZip();
  const usedNames = new Map<string, number>();

  for (const item of readyItems) {
    if (!item.icoBlob) continue;
    const base = sanitizeFileName(item.name);
    const count = usedNames.get(base) ?? 0;
    usedNames.set(base, count + 1);
    const finalName = count === 0 ? `${base}.ico` : `${base}_${count + 1}.ico`;
    zip.file(finalName, item.icoBlob);
  }

  zip.file(
    "Як_встановити_іконку_Windows.txt",
    [
      "Як змінити іконку папки у Windows 10 / Windows 11:",
      "",
      "1. Натисніть правою кнопкою миші на потрібну папку.",
      "2. Оберіть «Властивості» (Properties).",
      "3. Перейдіть на вкладку «Налаштування» (Customize).",
      "4. Натисніть кнопку «Змінити значок...» (Change Icon...).",
      "5. Натисніть «Огляд...» (Browse...) та виберіть завантажений файл .ico.",
      "6. Натисніть «ОК» та «Застосувати».",
      "",
      "Порада: Зберігайте файли .ico в окремій сталій папці (наприклад, C:\\Icons),",
      "щоб Windows не втратив шлях до значка після переміщення файлів.",
    ].join("\r\n")
  );

  const archiveBlob = await zip.generateAsync({ type: "blob" });
  triggerBlobDownload(archiveBlob, "windows_folder_icons.zip");
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
