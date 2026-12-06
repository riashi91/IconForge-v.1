export const AVAILABLE_ICO_SIZES = [16, 32, 48, 64, 128, 256] as const;
export type IcoSize = (typeof AVAILABLE_ICO_SIZES)[number];

export const MAX_AI_ICONS = 10;
export const MAX_UPLOAD_ICONS = 15;

export type WorkflowScenario = "ai-generate" | "upload-clean";
export type IconBackgroundMode = "transparent" | "white";
export type PreviewBackdrop = "checkerboard" | "windows-light" | "windows-dark";

export type AiIconStyle =
  | "windows11"
  | "3d-studio"
  | "minimal-flat"
  | "glass"
  | "pixel-retro";

export interface CleanupSettings {
  removeBackground: boolean;
  cleanInnerHoles: boolean;
  tolerance: number; // 5..95
  despeckle: number; // 0..150 min pixels to keep
  feather: number; // 0..4 edge defringe / halo cleanup strength
  paddingPercent: number; // 0..22
  backgroundMode: IconBackgroundMode;
}

export interface IconItem {
  id: string;
  name: string;
  prompt?: string;
  source: "ai" | "upload";
  status: "idle" | "generating" | "isolating" | "processing" | "ready" | "error";
  error?: string;
  rawImageUrl?: string;
  aiIsolatedImageUrl?: string;
  processedPreviewUrl?: string;
  icoBlob?: Blob;
  icoSizeBytes?: number;
  includedSizes: IcoSize[];
}

export interface PromptDraft {
  id: string;
  name: string;
  prompt: string;
}
