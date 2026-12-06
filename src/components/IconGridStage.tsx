import { useState } from "react";
import {
  Download,
  FolderOpen,
  Loader2,
  RotateCcw,
  Trash2,
  Sparkles,
  Archive,
  Eye,
} from "lucide-react";
import {
  MAX_AI_ICONS,
  MAX_UPLOAD_ICONS,
  type IconItem,
  type PreviewBackdrop,
  type WorkflowScenario,
} from "../types";
import { downloadSingleIco, formatBytes } from "../utils/download";

interface IconGridStageProps {
  scenario: WorkflowScenario;
  items: IconItem[];
  backdrop: PreviewBackdrop;
  onChangeBackdrop: (backdrop: PreviewBackdrop) => void;
  onRenameItem: (id: string, name: string) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onRetryItem: (item: IconItem) => void;
  onAiIsolateItem: (item: IconItem) => void;
  onDownloadZip: () => void;
  isExportingZip: boolean;
}

export function IconGridStage({
  scenario,
  items,
  backdrop,
  onChangeBackdrop,
  onRenameItem,
  onRemoveItem,
  onClearAll,
  onRetryItem,
  onAiIsolateItem,
  onDownloadZip,
  isExportingZip,
}: IconGridStageProps) {
  const [compareIds, setCompareIds] = useState<Record<string, boolean>>({});
  const readyItems = items.filter(
    (item) => item.status === "ready" && Boolean(item.icoBlob)
  );
  const maxLimit =
    scenario === "ai-generate" ? MAX_AI_ICONS : MAX_UPLOAD_ICONS;

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const backdropClass =
    backdrop === "checkerboard"
      ? "bg-checkerboard"
      : backdrop === "windows-light"
      ? "bg-[#f3f4f6]"
      : "bg-[#191c22]";

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200/80">
        <div className="space-y-0.5">
          <h2 className="text-lg font-bold text-slate-900">
            Робоча вітрина іконок
          </h2>
          <p className="text-xs text-slate-500 tabular-nums">
            {items.length === 0
              ? `Черга порожня · до ${maxLimit} іконок за одну партію`
              : `${readyItems.length} з ${items.length} готово у форматі .ico · ліміт ${maxLimit}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => onChangeBackdrop("checkerboard")}
              className={`h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                backdrop === "checkerboard"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Прозорість
            </button>
            <button
              type="button"
              onClick={() => onChangeBackdrop("windows-light")}
              className={`h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                backdrop === "windows-light"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Windows Світла
            </button>
            <button
              type="button"
              onClick={() => onChangeBackdrop("windows-dark")}
              className={`h-8 px-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                backdrop === "windows-dark"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Windows Темна
            </button>
          </div>

          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              className="h-9 px-3.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-xs font-semibold text-rose-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Видалити всі ({items.length})</span>
            </button>
          )}

          <button
            type="button"
            onClick={onDownloadZip}
            disabled={readyItems.length === 0 || isExportingZip}
            className="h-9 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 text-white text-xs font-semibold shadow-xs shadow-emerald-600/20 transition-all inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isExportingZip ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Archive className="w-3.5 h-3.5" />
            )}
            <span>Завантажити ZIP ({readyItems.length})</span>
          </button>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex-1 min-h-[460px] flex flex-col items-center justify-center text-center px-6 py-16">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center mb-4 shadow-md shadow-blue-600/20">
            <FolderOpen className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {scenario === "ai-generate"
              ? "Готові створити нову колекцію папок"
              : "Готові очистити ваші зображення"}
          </h3>
          <p className="text-sm text-slate-500 max-w-md mt-2 leading-relaxed">
            {scenario === "ai-generate"
              ? `Опишіть до ${MAX_AI_ICONS} іконок у лівій панелі або виберіть готовий шаблон, оберіть прозорий чи білий фон і натисніть «Згенерувати та конвертувати».`
              : `Завантажте до ${MAX_UPLOAD_ICONS} зображень у лівій панелі — програма автоматично видалить фон, ореоли та шуми, налаштує відступи й збере мультирозмірний .ico набір.`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 pt-6">
          {items.map((item) => {
            const showOriginal = Boolean(
              compareIds[item.id] && item.rawImageUrl
            );
            const displayUrl = showOriginal
              ? item.rawImageUrl
              : item.processedPreviewUrl || item.rawImageUrl;
            const maxDim =
              item.includedSizes.length > 0
                ? Math.max(...item.includedSizes)
                : 256;

            return (
              <div
                key={item.id}
                className="flex flex-col bg-white border border-slate-200 hover:border-blue-300 hover:shadow-md hover:shadow-blue-900/5 transition-all duration-150 rounded-2xl overflow-hidden"
              >
                <div
                  className={`relative aspect-square flex items-center justify-center p-6 border-b border-slate-200/80 ${backdropClass}`}
                >
                  {(item.status === "generating" ||
                    item.status === "isolating" ||
                    item.status === "processing") && (
                    <div className="flex flex-col items-center gap-2 text-center px-4">
                      <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
                      <span className="text-xs font-semibold text-slate-700 bg-white/95 px-3 py-1 rounded-lg shadow-xs">
                        {item.status === "generating"
                          ? "ШІ малює іконку..."
                          : item.status === "isolating"
                          ? "ШІ вирізає об'єкт..."
                          : "Очищення та .ico..."}
                      </span>
                    </div>
                  )}

                  {item.status === "error" && (
                    <div className="flex flex-col items-center gap-2 text-center px-4 bg-white/95 p-4 rounded-xl border border-rose-200">
                      <p className="text-xs font-medium text-rose-700 leading-snug">
                        {item.error || "Помилка обробки"}
                      </p>
                      <button
                        type="button"
                        onClick={() => onRetryItem(item)}
                        className="h-8 px-3 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Повторити</span>
                      </button>
                    </div>
                  )}

                  {item.status === "ready" && displayUrl && (
                    <img
                      src={displayUrl}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-36 h-36 object-contain select-none transition-transform duration-150 hover:scale-105"
                    />
                  )}

                  {item.status === "ready" && item.rawImageUrl && (
                    <button
                      type="button"
                      onClick={() => toggleCompare(item.id)}
                      title="Порівняти оригінал і очищений результат"
                      className="absolute top-2.5 right-2.5 h-7 px-2.5 rounded-lg bg-white/95 border border-slate-200 text-[11px] font-semibold text-slate-700 hover:text-blue-700 hover:border-blue-300 inline-flex items-center gap-1 shadow-xs whitespace-nowrap cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>{showOriginal ? "Оригінал" : "Результат"}</span>
                    </button>
                  )}
                </div>

                <div className="p-3.5 space-y-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => onRenameItem(item.id, e.target.value)}
                        aria-label="Назва файлу іконки"
                        className="flex-1 min-w-0 h-8 px-2.5 text-sm font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-500"
                      />
                      <span className="text-xs font-mono font-semibold text-slate-500 shrink-0">
                        .ico
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-slate-500 tabular-nums">
                      <span>
                        {maxDim}×{maxDim}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.includedSizes.length} шарів</span>
                      {item.icoSizeBytes ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-slate-600">
                            {formatBytes(item.icoSizeBytes)}
                          </span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => downloadSingleIco(item)}
                      disabled={item.status !== "ready" || !item.icoBlob}
                      className="flex-1 h-9 px-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:from-slate-200 disabled:to-slate-200 disabled:text-slate-400 text-white text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Завантажити .ico</span>
                    </button>

                    {item.source === "upload" ? (
                      <button
                        type="button"
                        onClick={() => onAiIsolateItem(item)}
                        disabled={
                          item.status === "isolating" ||
                          item.status === "processing"
                        }
                        title="ШІ-вирізання складного фону"
                        className="h-9 w-9 rounded-xl border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-700 inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onRetryItem(item)}
                        disabled={item.status === "generating"}
                        title="Перегенерувати цю іконку"
                        className="h-9 w-9 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      title="Видалити цю іконку"
                      className="h-9 w-9 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-700 inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
