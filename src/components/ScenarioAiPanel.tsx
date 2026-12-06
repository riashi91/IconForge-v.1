import { useState } from "react";
import { Plus, Trash2, Wand2, Loader2, Sparkles } from "lucide-react";
import {
  MAX_AI_ICONS,
  type AiIconStyle,
  type IconBackgroundMode,
  type IcoSize,
  type PromptDraft,
} from "../types";
import { SizeSelector } from "./SizeSelector";

interface ScenarioAiPanelProps {
  drafts: PromptDraft[];
  onChangeDrafts: (drafts: PromptDraft[]) => void;
  style: AiIconStyle;
  onChangeStyle: (style: AiIconStyle) => void;
  backgroundMode: IconBackgroundMode;
  onChangeBackgroundMode: (mode: IconBackgroundMode) => void;
  selectedSizes: IcoSize[];
  onChangeSizes: (sizes: IcoSize[]) => void;
  isGenerating: boolean;
  generatedCount: number;
  onClearGenerated: () => void;
  onGenerateBatch: () => void;
}

const STYLE_OPTIONS: Array<{ id: AiIconStyle; label: string }> = [
  { id: "windows11", label: "Windows 11 3D" },
  { id: "3d-studio", label: "3D Студія" },
  { id: "minimal-flat", label: "Мінімалізм" },
  { id: "glass", label: "Скло" },
  { id: "pixel-retro", label: "Піксель-арт" },
];

const QUICK_PACKS: Array<{
  label: string;
  items: Array<{ name: string; prompt: string }>;
}> = [
  {
    label: "Робочий стіл (6)",
    items: [
      { name: "Проєкти", prompt: "Синя папка з золотою шестернею та кресленням" },
      { name: "Музика", prompt: "Глянцева вінілова платівка з нотою у папці" },
      { name: "Фотографії", prompt: "Компактна дзеркальна фотокамера з яскравим об'єктивом" },
      { name: "Ігри", prompt: "Сучасний бездротовий ігровий геймпад" },
      { name: "Фінанси", prompt: "Акуратна стопка золотих монет і банківська картка" },
      { name: "Архів", prompt: "Металевий сейф-папка із застібкою-блискавкою" },
    ],
  },
  {
    label: "Розробка (5)",
    items: [
      { name: "Код", prompt: "Кубічний термінал із символом фігурних дужок" },
      { name: "Дизайн", prompt: "Художня палітра зі стилусом та пером" },
      { name: "База_даних", prompt: "Три циліндричні скляні диски сервера" },
      { name: "Хмара", prompt: "Об'ємна біло-блакитна хмара зі стрілкою синхронізації" },
      { name: "Ресурси", prompt: "Акуратна коробка з іконками та медіафайлами" },
    ],
  },
];

export function ScenarioAiPanel({
  drafts,
  onChangeDrafts,
  style,
  onChangeStyle,
  backgroundMode,
  onChangeBackgroundMode,
  selectedSizes,
  onChangeSizes,
  isGenerating,
  generatedCount,
  onClearGenerated,
  onGenerateBatch,
}: ScenarioAiPanelProps) {
  const [themeQuery, setThemeQuery] = useState("");
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [suggestError, setSuggestError] = useState<string | null>(null);

  const filledCount = drafts.filter((d) => d.prompt.trim().length > 0).length;

  const addSlot = () => {
    if (drafts.length >= MAX_AI_ICONS) return;
    onChangeDrafts([
      ...drafts,
      {
        id: crypto.randomUUID(),
        name: `Папка_${drafts.length + 1}`,
        prompt: "",
      },
    ]);
  };

  const removeSlot = (id: string) => {
    if (drafts.length <= 1) {
      onChangeDrafts([{ id: drafts[0].id, name: "Папка_1", prompt: "" }]);
      return;
    }
    onChangeDrafts(drafts.filter((d) => d.id !== id));
  };

  const updateSlot = (id: string, field: "name" | "prompt", value: string) => {
    onChangeDrafts(
      drafts.map((d) => (d.id === id ? { ...d, [field]: value } : d))
    );
  };

  const applyQuickPack = (packItems: Array<{ name: string; prompt: string }>) => {
    onChangeDrafts(
      packItems.slice(0, MAX_AI_ICONS).map((item) => ({
        id: crypto.randomUUID(),
        name: item.name,
        prompt: item.prompt,
      }))
    );
  };

  const handleSuggestTheme = async () => {
    if (!themeQuery.trim() || isSuggesting) return;
    setIsSuggesting(true);
    setSuggestError(null);
    try {
      const res = await fetch("/api/icons/suggest-prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: themeQuery.trim(), count: 8 }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Не вдалося підібрати ідеї.");
      }
      if (Array.isArray(data.items) && data.items.length > 0) {
        onChangeDrafts(
          data.items
            .slice(0, MAX_AI_ICONS)
            .map((it: { name?: string; prompt?: string }, idx: number) => ({
              id: crypto.randomUUID(),
              name: String(it.name || `Папка_${idx + 1}`),
              prompt: String(it.prompt || ""),
            }))
        );
      }
    } catch (err) {
      setSuggestError(
        err instanceof Error ? err.message : "Помилка підбору ідей."
      );
    } finally {
      setIsSuggesting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-900">
            1. Ідеї іконок (до {MAX_AI_ICONS} за раз)
          </h2>
          <span className="text-xs font-mono tabular-nums font-semibold text-indigo-600">
            {drafts.length} / {MAX_AI_ICONS}
          </span>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={themeQuery}
            onChange={(e) => setThemeQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSuggestTheme();
              }
            }}
            placeholder="Або введіть тему набору (напр. Навчання)..."
            className="flex-1 min-w-0 h-9 px-3 text-xs bg-white border border-slate-200 rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-500/20 focus:border-violet-500"
          />
          <button
            type="button"
            onClick={handleSuggestTheme}
            disabled={!themeQuery.trim() || isSuggesting}
            className="h-9 px-3 rounded-xl border border-violet-200 bg-violet-50 hover:bg-violet-100 text-xs font-semibold text-violet-700 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {isSuggesting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Wand2 className="w-3.5 h-3.5" />
            )}
            <span>Заповнити</span>
          </button>
        </div>

        {suggestError && <p className="text-xs text-rose-600">{suggestError}</p>}

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <span className="text-xs text-slate-500">Шаблони:</span>
          {QUICK_PACKS.map((pack) => (
            <button
              key={pack.label}
              type="button"
              onClick={() => applyQuickPack(pack.items)}
              className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {pack.label}
            </button>
          ))}
        </div>

        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {drafts.map((draft, index) => (
            <div
              key={draft.id}
              className="flex items-start gap-2 p-2.5 rounded-xl bg-slate-50/80 border border-slate-200/80"
            >
              <span className="text-xs font-mono tabular-nums text-indigo-500 font-semibold pt-2 w-4 shrink-0">
                {index + 1}
              </span>
              <div className="flex-1 min-w-0 space-y-1.5">
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => updateSlot(draft.id, "name", e.target.value)}
                  placeholder="Назва файлу (напр. Музика)"
                  className="w-full h-8 px-2.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                />
                <input
                  type="text"
                  value={draft.prompt}
                  onChange={(e) =>
                    updateSlot(draft.id, "prompt", e.target.value)
                  }
                  placeholder="Опишіть іконку (напр. навушники та вініл)"
                  className="w-full h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                />
              </div>
              <button
                type="button"
                onClick={() => removeSlot(draft.id)}
                title="Прибрати рядок"
                className="p-1.5 text-slate-400 hover:text-rose-600 transition-colors shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>

        {drafts.length < MAX_AI_ICONS && (
          <button
            type="button"
            onClick={addSlot}
            className="w-full h-9 rounded-xl border border-dashed border-blue-300 bg-sky-50/40 text-xs font-semibold text-blue-700 hover:border-blue-500 hover:bg-sky-50 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Додати ще іконку ({drafts.length}/{MAX_AI_ICONS})</span>
          </button>
        )}
      </div>

      <hr className="border-slate-200/80" />

      <div className="space-y-2.5">
        <label className="block text-sm font-semibold text-slate-900">
          2. Стиль іконок
        </label>
        <div className="grid grid-cols-2 gap-2">
          {STYLE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChangeStyle(opt.id)}
              className={`h-9 px-3 rounded-xl text-xs font-semibold border text-left transition-all whitespace-nowrap truncate cursor-pointer ${
                style === opt.id
                  ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                  : "bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        <label className="block text-sm font-semibold text-slate-900">
          3. Фон навколо іконки в .ico
        </label>
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => onChangeBackgroundMode("transparent")}
            className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              backgroundMode === "transparent"
                ? "bg-white text-blue-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Прозорий фон
          </button>
          <button
            type="button"
            onClick={() => onChangeBackgroundMode("white")}
            className={`h-8 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              backgroundMode === "white"
                ? "bg-white text-blue-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Білий фон (#FFF)
          </button>
        </div>
      </div>

      <SizeSelector
        selectedSizes={selectedSizes}
        onChange={onChangeSizes}
        title="4. Розмір .ico файлу"
      />

      <div className="space-y-2">
        <button
          type="button"
          onClick={onGenerateBatch}
          disabled={filledCount === 0 || isGenerating}
          className="w-full h-11 px-4 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-blue-600 hover:from-violet-700 hover:via-indigo-700 hover:to-blue-700 disabled:from-slate-300 disabled:to-slate-300 text-white text-sm font-semibold shadow-sm shadow-indigo-600/25 transition-all inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Генерація та конвертація...</span>
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              <span>Згенерувати та конвертувати ({filledCount})</span>
            </>
          )}
        </button>

        {generatedCount > 0 && (
          <button
            type="button"
            onClick={onClearGenerated}
            className="w-full h-9 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Очистити згенеровані ({generatedCount})</span>
          </button>
        )}
      </div>
    </div>
  );
}
