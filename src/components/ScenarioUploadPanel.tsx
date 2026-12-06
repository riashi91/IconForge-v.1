import { useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Upload, RefreshCw, Wand2, Loader2, Trash2, Sparkles } from "lucide-react";
import { MAX_UPLOAD_ICONS, type CleanupSettings, type IcoSize } from "../types";
import { SizeSelector } from "./SizeSelector";

interface ScenarioUploadPanelProps {
  uploadedCount: number;
  onFilesSelected: (files: File[]) => void;
  onClearAll: () => void;
  settings: CleanupSettings;
  onChangeSettings: (settings: CleanupSettings) => void;
  selectedSizes: IcoSize[];
  onChangeSizes: (sizes: IcoSize[]) => void;
  isProcessing: boolean;
  isAiIsolatingAll: boolean;
  onReprocessAll: () => void;
  onAiIsolateAll: () => void;
}

export function ScenarioUploadPanel({
  uploadedCount,
  onFilesSelected,
  onClearAll,
  settings,
  onChangeSettings,
  selectedSizes,
  onChangeSizes,
  isProcessing,
  isAiIsolatingAll,
  onReprocessAll,
  onAiIsolateAll,
}: ScenarioUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length > 0) {
      onFilesSelected(files);
    }
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files ?? []).filter((file) =>
      file.type.startsWith("image/")
    );
    if (files.length > 0) {
      onFilesSelected(files);
    }
  };

  const updateSetting = <K extends keyof CleanupSettings>(
    key: K,
    value: CleanupSettings[K]
  ) => {
    onChangeSettings({ ...settings, [key]: value });
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            1. Завантаження зображень
          </h2>
          <span className="text-xs font-mono tabular-nums font-semibold text-indigo-600">
            {uploadedCount} / {MAX_UPLOAD_ICONS}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          multiple
          onChange={handleFileChange}
          className="hidden"
        />

        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`p-5 rounded-2xl border-2 border-dashed text-center transition-all duration-150 cursor-pointer ${
            isDragging
              ? "border-blue-500 bg-blue-50"
              : "border-blue-200 bg-gradient-to-b from-sky-50/80 to-indigo-50/40 hover:border-blue-400 hover:from-sky-50 hover:to-indigo-50/70"
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center mx-auto mb-2.5 shadow-sm shadow-blue-600/20">
            <Upload className="w-5 h-5" />
          </div>
          <p className="text-xs font-semibold text-slate-900">
            {uploadedCount >= MAX_UPLOAD_ICONS
              ? `Досягнуто ліміту (${MAX_UPLOAD_ICONS} зображень)`
              : `Перетягніть до ${MAX_UPLOAD_ICONS} зображень або натисніть`}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            PNG, JPG, WebP або SVG · авто-очищення фону
          </p>
        </div>

        {uploadedCount > 0 && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadedCount >= MAX_UPLOAD_ICONS}
              className="h-9 px-3 rounded-xl bg-sky-50 hover:bg-sky-100 disabled:opacity-40 border border-sky-200 text-sky-700 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Додати ще</span>
            </button>
            <button
              type="button"
              onClick={onClearAll}
              className="h-9 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Видалити всі ({uploadedCount})</span>
            </button>
          </div>
        )}
      </div>

      <hr className="border-slate-200/80" />

      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            2. Очищення фону та контуру
          </h3>
          <button
            type="button"
            onClick={() =>
              updateSetting("removeBackground", !settings.removeBackground)
            }
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.removeBackground
                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200/70"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {settings.removeBackground ? "Увімкнено" : "Вимкнено"}
          </button>
        </div>

        {settings.removeBackground && (
          <div className="space-y-3.5">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-700 font-medium">
                  Чутливість до фону
                </span>
                <span className="font-mono tabular-nums font-semibold text-blue-600">
                  {settings.tolerance}
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={90}
                value={settings.tolerance}
                onChange={(e) =>
                  updateSetting("tolerance", Number(e.target.value))
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-700 font-medium">
                  Зачистка контуру (ореолу)
                </span>
                <span className="font-mono tabular-nums font-semibold text-indigo-600">
                  {settings.feather}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={4}
                step={1}
                value={settings.feather}
                onChange={(e) =>
                  updateSetting("feather", Number(e.target.value))
                }
                className="w-full accent-indigo-600 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-700 font-medium">
                  Видалення шумів / крапок
                </span>
                <span className="font-mono tabular-nums font-semibold text-violet-600">
                  {settings.despeckle} px
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={150}
                step={5}
                value={settings.despeckle}
                onChange={(e) =>
                  updateSetting("despeckle", Number(e.target.value))
                }
                className="w-full accent-violet-600 cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-0.5">
              <span className="text-xs text-slate-700 font-medium">
                Очищати внутрішні отвори фону
              </span>
              <button
                type="button"
                onClick={() =>
                  updateSetting("cleanInnerHoles", !settings.cleanInnerHoles)
                }
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.cleanInnerHoles
                    ? "bg-blue-100 text-blue-800"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {settings.cleanInnerHoles ? "Так" : "Ні"}
              </button>
            </div>
          </div>
        )}

        <div className="space-y-1">
          <div className="flex justify-between text-xs">
            <span className="text-slate-700 font-medium">
              Відступ від країв іконки
            </span>
            <span className="font-mono tabular-nums font-semibold text-slate-800">
              {settings.paddingPercent}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={20}
            step={1}
            value={settings.paddingPercent}
            onChange={(e) =>
              updateSetting("paddingPercent", Number(e.target.value))
            }
            className="w-full accent-blue-600 cursor-pointer"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            Підсумковий фон у .ico
          </label>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => updateSetting("backgroundMode", "transparent")}
              className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                settings.backgroundMode === "transparent"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Прозорий
            </button>
            <button
              type="button"
              onClick={() => updateSetting("backgroundMode", "white")}
              className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                settings.backgroundMode === "white"
                  ? "bg-white text-blue-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Білий (#FFF)
            </button>
          </div>
        </div>

        {uploadedCount > 0 && (
          <button
            type="button"
            onClick={onAiIsolateAll}
            disabled={isAiIsolatingAll}
            className="w-full h-9 px-3 rounded-xl border border-violet-200 bg-violet-50 hover:bg-violet-100 text-xs font-semibold text-violet-700 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer disabled:opacity-50 transition-colors"
          >
            {isAiIsolatingAll ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            <span>AI-вирізання складного фону (усі)</span>
          </button>
        )}
      </div>

      <hr className="border-slate-200/80" />

      <SizeSelector
        selectedSizes={selectedSizes}
        onChange={onChangeSizes}
        title="3. Авто-розміри набору .ico"
        helperText="Для папок Windows за замовчуванням пакуються всі 6 масштабів від 16×16 до 256×256."
      />

      {uploadedCount > 0 && (
        <button
          type="button"
          onClick={onReprocessAll}
          disabled={isProcessing}
          className="w-full h-11 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 disabled:from-slate-300 disabled:to-slate-300 text-white text-sm font-semibold shadow-sm shadow-blue-600/20 transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Оновлюємо .ico набір...</span>
            </>
          ) : (
            <>
              <RefreshCw className="w-4 h-4" />
              <span>Застосувати до всіх ({uploadedCount})</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
