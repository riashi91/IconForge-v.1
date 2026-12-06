import { useEffect, useState } from "react";
import {
  AVAILABLE_ICO_SIZES,
  MAX_AI_ICONS,
  MAX_UPLOAD_ICONS,
} from "./types";
import type {
  AiIconStyle,
  CleanupSettings,
  IconBackgroundMode,
  IconItem,
  IcoSize,
  PreviewBackdrop,
  PromptDraft,
  WorkflowScenario,
} from "./types";
import {
  fileToDataUrl,
  parseDataUrlBase64,
  processImageToIconArtifacts,
} from "./utils/imageProcessor";
import { downloadBatchZip } from "./utils/download";
import { ScenarioAiPanel } from "./components/ScenarioAiPanel";
import { ScenarioUploadPanel } from "./components/ScenarioUploadPanel";
import { IconGridStage } from "./components/IconGridStage";
import { WindowsGuideSection } from "./components/WindowsGuideSection";

const INITIAL_DRAFTS: PromptDraft[] = [
  {
    id: "draft-1",
    name: "Проєкти",
    prompt: "Синя папка з золотою шестернею та кресленням",
  },
  {
    id: "draft-2",
    name: "Музика",
    prompt: "Глянцева вінілова платівка з нотою",
  },
  {
    id: "draft-3",
    name: "Фото",
    prompt: "Сучасна фотокамера з яскравим скляним об'єктивом",
  },
];

export default function App() {
  const [scenario, setScenario] = useState<WorkflowScenario>("upload-clean");
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>("checkerboard");

  // Scenario 1 state
  const [drafts, setDrafts] = useState<PromptDraft[]>(INITIAL_DRAFTS);
  const [aiStyle, setAiStyle] = useState<AiIconStyle>("windows11");
  const [aiBackgroundMode, setAiBackgroundMode] =
    useState<IconBackgroundMode>("transparent");
  const [aiSizes, setAiSizes] = useState<IcoSize[]>([...AVAILABLE_ICO_SIZES]);
  const [aiItems, setAiItems] = useState<IconItem[]>([]);
  const [isGeneratingBatch, setIsGeneratingBatch] = useState(false);

  // Scenario 2 state (stronger default halo/fringe cleanup)
  const [uploadSettings, setUploadSettings] = useState<CleanupSettings>({
    removeBackground: true,
    cleanInnerHoles: true,
    tolerance: 36,
    despeckle: 60,
    feather: 2,
    paddingPercent: 8,
    backgroundMode: "transparent",
  });
  const [uploadSizes, setUploadSizes] = useState<IcoSize[]>([
    ...AVAILABLE_ICO_SIZES,
  ]);
  const [uploadItems, setUploadItems] = useState<IconItem[]>([]);
  const [isProcessingUploads, setIsProcessingUploads] = useState(false);
  const [isAiIsolatingAll, setIsAiIsolatingAll] = useState(false);

  const [isExportingZip, setIsExportingZip] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const activeItems = scenario === "ai-generate" ? aiItems : uploadItems;

  const aiCleanupSettings: CleanupSettings = {
    removeBackground: aiBackgroundMode === "transparent",
    cleanInnerHoles: true,
    tolerance: 30,
    despeckle: 45,
    feather: 2,
    paddingPercent: 6,
    backgroundMode: aiBackgroundMode,
  };

  // Re-convert Scenario 1 items automatically when background mode or sizes change
  useEffect(() => {
    if (aiItems.length === 0) return;
    let cancelled = false;

    const reconvert = async () => {
      const readyRaw = aiItems.filter((item) => item.rawImageUrl);
      if (readyRaw.length === 0) return;

      const updated = await Promise.all(
        aiItems.map(async (item) => {
          if (!item.rawImageUrl || item.status === "generating") return item;
          try {
            const { previewUrl, icoBlob, icoSizeBytes } =
              await processImageToIconArtifacts(
                item.rawImageUrl,
                aiCleanupSettings,
                aiSizes
              );
            return {
              ...item,
              status: "ready" as const,
              processedPreviewUrl: previewUrl,
              icoBlob,
              icoSizeBytes,
              includedSizes: [...aiSizes],
            };
          } catch (err) {
            return {
              ...item,
              status: "error" as const,
              error: err instanceof Error ? err.message : "Помилка конвертації.",
            };
          }
        })
      );

      if (!cancelled) {
        setAiItems(updated);
      }
    };

    reconvert();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiBackgroundMode, aiSizes]);

  // Re-process Scenario 2 items smoothly when cleanup sliders or sizes change
  useEffect(() => {
    if (uploadItems.length === 0) return;
    const timer = setTimeout(async () => {
      const updated = await Promise.all(
        uploadItems.map(async (item) => {
          const sourceUrl = item.aiIsolatedImageUrl || item.rawImageUrl;
          if (!sourceUrl || item.status === "isolating") return item;
          try {
            const { previewUrl, icoBlob, icoSizeBytes } =
              await processImageToIconArtifacts(
                sourceUrl,
                uploadSettings,
                uploadSizes
              );
            return {
              ...item,
              status: "ready" as const,
              processedPreviewUrl: previewUrl,
              icoBlob,
              icoSizeBytes,
              includedSizes: [...uploadSizes],
            };
          } catch (err) {
            return {
              ...item,
              status: "error" as const,
              error: err instanceof Error ? err.message : "Помилка обробки.",
            };
          }
        })
      );
      setUploadItems(updated);
    }, 160);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadSettings, uploadSizes]);

  const generateSingleAiItem = async (
    targetItem: IconItem
  ): Promise<IconItem> => {
    try {
      const response = await fetch("/api/icons/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: targetItem.prompt,
          style: aiStyle,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Помилка генерації ШІ.");
      }

      const rawUrl: string = data.imageDataUrl;
      const { previewUrl, icoBlob, icoSizeBytes } =
        await processImageToIconArtifacts(rawUrl, aiCleanupSettings, aiSizes);

      return {
        ...targetItem,
        status: "ready",
        error: undefined,
        rawImageUrl: rawUrl,
        processedPreviewUrl: previewUrl,
        icoBlob,
        icoSizeBytes,
        includedSizes: [...aiSizes],
      };
    } catch (err) {
      return {
        ...targetItem,
        status: "error",
        error: err instanceof Error ? err.message : "Не вдалося згенерувати.",
      };
    }
  };

  const handleGenerateBatch = async () => {
    const validDrafts = drafts
      .filter((d) => d.prompt.trim().length > 0)
      .slice(0, MAX_AI_ICONS);
    if (validDrafts.length === 0 || isGeneratingBatch) return;

    setNoticeMessage(null);
    setIsGeneratingBatch(true);

    const placeholders: IconItem[] = validDrafts.map((d, idx) => ({
      id: d.id,
      name: d.name.trim() || `Папка_${idx + 1}`,
      prompt: d.prompt.trim(),
      source: "ai",
      status: "generating",
      includedSizes: [...aiSizes],
    }));

    setAiItems(placeholders);

    const concurrency = 3;
    let cursor = 0;

    const worker = async () => {
      while (cursor < placeholders.length) {
        const index = cursor++;
        const item = placeholders[index];
        const result = await generateSingleAiItem(item);
        setAiItems((prev) =>
          prev.map((existing) => (existing.id === result.id ? result : existing))
        );
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(concurrency, placeholders.length) }, worker)
    );
    setIsGeneratingBatch(false);
  };

  const handleRetryAiItem = async (item: IconItem) => {
    setAiItems((prev) =>
      prev.map((it) =>
        it.id === item.id ? { ...it, status: "generating", error: undefined } : it
      )
    );
    const updated = await generateSingleAiItem(item);
    setAiItems((prev) =>
      prev.map((it) => (it.id === item.id ? updated : it))
    );
  };

  const handleFilesSelected = async (files: File[]) => {
    const availableSlots = MAX_UPLOAD_ICONS - uploadItems.length;
    if (availableSlots <= 0) {
      setNoticeMessage(
        `Досягнуто ліміту в ${MAX_UPLOAD_ICONS} зображень. Натисніть «Видалити всі», щоб закинути нову партію.`
      );
      return;
    }

    const acceptedFiles = files.slice(0, availableSlots);
    if (files.length > availableSlots) {
      setNoticeMessage(
        `Додано перші ${acceptedFiles.length} файлів (максимум ${MAX_UPLOAD_ICONS} зображень у партії).`
      );
    } else {
      setNoticeMessage(null);
    }

    setIsProcessingUploads(true);

    const newPlaceholders: IconItem[] = acceptedFiles.map((file) => ({
      id: crypto.randomUUID(),
      name: file.name.replace(/\.[^/.]+$/, "") || "icon",
      source: "upload",
      status: "processing",
      includedSizes: [...uploadSizes],
    }));

    setUploadItems((prev) => [...prev, ...newPlaceholders]);

    await Promise.all(
      acceptedFiles.map(async (file, idx) => {
        const placeholder = newPlaceholders[idx];
        try {
          const rawUrl = await fileToDataUrl(file);
          const { previewUrl, icoBlob, icoSizeBytes } =
            await processImageToIconArtifacts(
              rawUrl,
              uploadSettings,
              uploadSizes
            );
          setUploadItems((prev) =>
            prev.map((it) =>
              it.id === placeholder.id
                ? {
                    ...it,
                    status: "ready",
                    rawImageUrl: rawUrl,
                    processedPreviewUrl: previewUrl,
                    icoBlob,
                    icoSizeBytes,
                    includedSizes: [...uploadSizes],
                  }
                : it
            )
          );
        } catch (err) {
          setUploadItems((prev) =>
            prev.map((it) =>
              it.id === placeholder.id
                ? {
                    ...it,
                    status: "error",
                    error:
                      err instanceof Error
                        ? err.message
                        : "Не вдалося обробити зображення.",
                  }
                : it
            )
          );
        }
      })
    );

    setIsProcessingUploads(false);
  };

  const isolateSingleUploadItem = async (item: IconItem): Promise<void> => {
    if (!item.rawImageUrl) return;
    setUploadItems((prev) =>
      prev.map((it) =>
        it.id === item.id ? { ...it, status: "isolating", error: undefined } : it
      )
    );

    try {
      const { mimeType, base64 } = parseDataUrlBase64(item.rawImageUrl);
      const response = await fetch("/api/icons/isolate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: base64, mimeType }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Помилка AI-ізоляції.");
      }

      const isolatedUrl: string = data.imageDataUrl;
      const { previewUrl, icoBlob, icoSizeBytes } =
        await processImageToIconArtifacts(
          isolatedUrl,
          uploadSettings,
          uploadSizes
        );

      setUploadItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? {
                ...it,
                status: "ready",
                aiIsolatedImageUrl: isolatedUrl,
                processedPreviewUrl: previewUrl,
                icoBlob,
                icoSizeBytes,
                includedSizes: [...uploadSizes],
              }
            : it
        )
      );
    } catch (err) {
      setUploadItems((prev) =>
        prev.map((it) =>
          it.id === item.id
            ? {
                ...it,
                status: "error",
                error:
                  err instanceof Error
                    ? err.message
                    : "Не вдалося ізолювати фон.",
              }
            : it
        )
      );
    }
  };

  const handleAiIsolateAll = async () => {
    if (uploadItems.length === 0 || isAiIsolatingAll) return;
    setIsAiIsolatingAll(true);
    for (const item of uploadItems) {
      if (item.rawImageUrl) {
        await isolateSingleUploadItem(item);
      }
    }
    setIsAiIsolatingAll(false);
  };

  const handleReprocessAllUploads = async () => {
    if (uploadItems.length === 0 || isProcessingUploads) return;
    setIsProcessingUploads(true);
    const updated = await Promise.all(
      uploadItems.map(async (item) => {
        const sourceUrl = item.aiIsolatedImageUrl || item.rawImageUrl;
        if (!sourceUrl) return item;
        try {
          const { previewUrl, icoBlob, icoSizeBytes } =
            await processImageToIconArtifacts(
              sourceUrl,
              uploadSettings,
              uploadSizes
            );
          return {
            ...item,
            status: "ready" as const,
            error: undefined,
            processedPreviewUrl: previewUrl,
            icoBlob,
            icoSizeBytes,
            includedSizes: [...uploadSizes],
          };
        } catch (err) {
          return {
            ...item,
            status: "error" as const,
            error: err instanceof Error ? err.message : "Помилка обробки.",
          };
        }
      })
    );
    setUploadItems(updated);
    setIsProcessingUploads(false);
  };

  const handleRenameItem = (id: string, name: string) => {
    const updater = (prev: IconItem[]) =>
      prev.map((it) => (it.id === id ? { ...it, name } : it));
    if (scenario === "ai-generate") setAiItems(updater);
    else setUploadItems(updater);
  };

  const handleRemoveItem = (id: string) => {
    const updater = (prev: IconItem[]) => prev.filter((it) => it.id !== id);
    if (scenario === "ai-generate") setAiItems(updater);
    else setUploadItems(updater);
    setNoticeMessage(null);
  };

  const handleClearAll = () => {
    if (scenario === "ai-generate") setAiItems([]);
    else setUploadItems([]);
    setNoticeMessage(null);
  };

  const handleDownloadZip = async () => {
    if (isExportingZip) return;
    setIsExportingZip(true);
    try {
      await downloadBatchZip(activeItems);
    } finally {
      setIsExportingZip(false);
    }
  };

  const readyCount = activeItems.filter(
    (it) => it.status === "ready" && Boolean(it.icoBlob)
  ).length;

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* Top Bar Contract: 3-zone, 1-row */}
      <header className="bg-white border-b border-slate-200/80 px-6 py-3.5">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-8">
          <a
            href="#studio"
            className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent whitespace-nowrap shrink-0"
          >
            IconForge Studio
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a
              href="#studio"
              onClick={() => setScenario("ai-generate")}
              className="hover:text-blue-600 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              ШІ-генератор
            </a>
            <a
              href="#studio"
              onClick={() => setScenario("upload-clean")}
              className="hover:text-blue-600 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Очищення фото
            </a>
            <a
              href="#windows-guide"
              className="hover:text-blue-600 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Як встановити
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={
                readyCount > 0
                  ? handleDownloadZip
                  : () => {
                      document
                        .getElementById("studio")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }
              }
              className="h-9 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-semibold shadow-xs shadow-blue-600/20 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {readyCount > 0
                ? `Завантажити ZIP (${readyCount})`
                : "Створити іконки"}
            </button>
          </div>
        </div>
      </header>

      {/* Studio Header & Scenario Switcher */}
      <main id="studio" className="flex-1 bg-slate-50/50 px-6 py-8">
        <div className="max-w-[1400px] mx-auto space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="space-y-1.5 max-w-2xl">
              <h1
                className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900"
                style={{ textWrap: "balance" }}
              >
                Майстерня .ICO іконок для папок Windows
              </h1>
              <p className="text-sm text-slate-600">
                Генеруйте до {MAX_AI_ICONS} значків через ШІ або завантажуйте
                до {MAX_UPLOAD_ICONS} власних зображень із чистим видаленням
                фону, ореолів і шумів.
              </p>
            </div>

            <div className="flex items-center gap-1.5 p-1.5 bg-white border border-slate-200 rounded-2xl shadow-xs self-start lg:self-auto">
              <button
                type="button"
                onClick={() => setScenario("ai-generate")}
                className={`h-9 px-4 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  scenario === "ai-generate"
                    ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                Сценарій 1 · ШІ-генератор (до {MAX_AI_ICONS})
              </button>
              <button
                type="button"
                onClick={() => setScenario("upload-clean")}
                className={`h-9 px-4 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  scenario === "upload-clean"
                    ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                Сценарій 2 · Власні фото (до {MAX_UPLOAD_ICONS})
              </button>
            </div>
          </div>

          {noticeMessage && (
            <div className="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900 flex items-center justify-between gap-4">
              <span>{noticeMessage}</span>
              <button
                type="button"
                onClick={() => setNoticeMessage(null)}
                className="font-semibold text-amber-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Закрити
              </button>
            </div>
          )}

          {/* Main 2-column Studio Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <aside className="lg:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs">
              {scenario === "ai-generate" ? (
                <ScenarioAiPanel
                  drafts={drafts}
                  onChangeDrafts={setDrafts}
                  style={aiStyle}
                  onChangeStyle={setAiStyle}
                  backgroundMode={aiBackgroundMode}
                  onChangeBackgroundMode={setAiBackgroundMode}
                  selectedSizes={aiSizes}
                  onChangeSizes={setAiSizes}
                  isGenerating={isGeneratingBatch}
                  generatedCount={aiItems.length}
                  onClearGenerated={handleClearAll}
                  onGenerateBatch={handleGenerateBatch}
                />
              ) : (
                <ScenarioUploadPanel
                  uploadedCount={uploadItems.length}
                  onFilesSelected={handleFilesSelected}
                  onClearAll={handleClearAll}
                  settings={uploadSettings}
                  onChangeSettings={setUploadSettings}
                  selectedSizes={uploadSizes}
                  onChangeSizes={setUploadSizes}
                  isProcessing={isProcessingUploads}
                  isAiIsolatingAll={isAiIsolatingAll}
                  onReprocessAll={handleReprocessAllUploads}
                  onAiIsolateAll={handleAiIsolateAll}
                />
              )}
            </aside>

            <section className="lg:col-span-8 bg-white border border-slate-200/90 rounded-2xl p-6 min-h-[600px] flex flex-col shadow-xs">
              <IconGridStage
                scenario={scenario}
                items={activeItems}
                backdrop={backdrop}
                onChangeBackdrop={setBackdrop}
                onRenameItem={handleRenameItem}
                onRemoveItem={handleRemoveItem}
                onClearAll={handleClearAll}
                onRetryItem={
                  scenario === "ai-generate"
                    ? handleRetryAiItem
                    : isolateSingleUploadItem
                }
                onAiIsolateItem={isolateSingleUploadItem}
                onDownloadZip={handleDownloadZip}
                isExportingZip={isExportingZip}
              />
            </section>
          </div>
        </div>
      </main>

      <WindowsGuideSection />

      <footer className="border-t border-slate-200 bg-white py-5 px-6">
        <div className="max-w-[1400px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>IconForge Studio · Конвертація у формат Windows .ICO</span>
          <span>Локальне пакування PNG-шарів 16–256 px у браузері</span>
        </div>
      </footer>
    </div>
  );
}
