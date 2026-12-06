import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

const STYLE_PROMPTS: Record<string, string> = {
  windows11:
    "Modern Windows 11 Fluent Design 3D folder icon aesthetic, smooth layered translucent acrylic and brushed metallic surfaces, clean soft studio lighting, vibrant harmonious colors, crisp rounded geometry",
  "3d-studio":
    "High-detail 3D isometric studio render of a single iconic folder emblem, matte ceramic and anodized aluminum textures, soft directional studio rim light, razor-sharp silhouette",
  "minimal-flat":
    "Clean modern flat vector-style app and folder icon, crisp geometric shapes, refined two-tone shading, balanced negative space, sharp edges, ultra-clean UI iconography",
  glass:
    "Sleek frosted glassmorphism 3D folder icon, layered translucent glass panels with subtle specular highlights and vivid inner accent emblem, clean contemporary desktop icon",
  "pixel-retro":
    "Crisp high-craft retro pixel art desktop icon, clean 32-bit era shading, sharp pixel silhouette, nostalgic classic computer folder aesthetic",
};

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY не налаштовано у Secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  if (rawMessage.includes("403") || rawMessage.includes("PERMISSION_DENIED")) {
    return {
      status: 403,
      message:
        "Доступ до моделі генерації зображень відхилено (403). Перевірте платний API-ключ у панелі Settings > Secrets.",
    };
  }
  if (rawMessage.includes("429") || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Перевищено ліміт запитів або квоту (429). Зачекайте трохи або перевірте тариф API-ключа в Settings > Secrets.",
    };
  }
  if (rawMessage.includes("400") || rawMessage.includes("API_KEY_INVALID")) {
    return {
      status: 400,
      message:
        "Некоректний запит або API-ключ (400). Перевірте налаштування ключа в Settings > Secrets.",
    };
  }
  return {
    status: 500,
    message: rawMessage || "Сталася невідома помилка сервера під час виклику ШІ.",
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "30mb" }));

  app.post("/api/icons/generate", async (req, res) => {
    try {
      const { prompt, style = "windows11" } = req.body ?? {};
      if (typeof prompt !== "string" || !prompt.trim()) {
        res.status(400).json({ error: "Опис іконки не може бути порожнім." });
        return;
      }

      const cleanPrompt = prompt.trim().slice(0, 300);
      const styleDescription = STYLE_PROMPTS[style] ?? STYLE_PROMPTS.windows11;

      const engineeredPrompt = [
        `Create a single centered Windows desktop folder icon representing: "${cleanPrompt}".`,
        `Visual style: ${styleDescription}.`,
        "Composition rules: single isolated icon centered with generous margins on all four sides (never cropped at edges).",
        "Background rules: pure solid uniform flat #FFFFFF white background only, with NO cast floor shadow, NO gradient backdrop, NO checkerboard grid, NO text labels, NO watermark, and NO extra floating particles.",
        "Crisp well-defined outer silhouette so the icon separates cleanly from the pure white background.",
      ].join(" ");

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite-image",
        contents: {
          parts: [{ text: engineeredPrompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? "image/png";
          res.json({
            imageDataUrl: `data:${mime};base64,${part.inlineData.data}`,
          });
          return;
        }
      }

      res.status(502).json({
        error: "Модель не повернула зображення. Спробуйте уточнити опис іконки.",
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/icons/isolate", async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body ?? {};
      if (
        typeof imageBase64 !== "string" ||
        !imageBase64 ||
        typeof mimeType !== "string" ||
        !mimeType.startsWith("image/")
      ) {
        res.status(400).json({ error: "Надішліть коректне зображення для очищення." });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite-image",
        contents: {
          parts: [
            {
              inlineData: {
                data: imageBase64,
                mimeType,
              },
            },
            {
              text: "Extract and isolate only the main foreground icon or central subject from this image. Completely remove the original background, surface, desk, gradients, dust, and stray noise. Place the cleanly isolated subject centered with slight breathing room on a pure uniform solid #FFFFFF white background with crisp, clean edges and zero drop shadows.",
            },
          ],
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
          },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? "image/png";
          res.json({
            imageDataUrl: `data:${mime};base64,${part.inlineData.data}`,
          });
          return;
        }
      }

      res.status(502).json({
        error: "Не вдалося ізолювати об'єкт на зображенні.",
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/icons/suggest-prompts", async (req, res) => {
    try {
      const { theme, count = 6 } = req.body ?? {};
      if (typeof theme !== "string" || !theme.trim()) {
        res.status(400).json({ error: "Вкажіть тему для набору папок." });
        return;
      }
      const targetCount = Math.min(10, Math.max(1, Number(count) || 6));
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Generate ${targetCount} distinct, concrete Windows folder icon concepts for the overall theme: "${theme.trim()}". Each item needs a short Ukrainian folder name (1-2 words, e.g. "Музика") and a concise visual description in English or Ukrainian of a recognizable folder emblem object.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING, description: "Short Ukrainian folder name" },
                prompt: {
                  type: Type.STRING,
                  description: "Visual icon concept description",
                },
              },
              required: ["name", "prompt"],
            },
          },
        },
      });

      const parsed = JSON.parse(response.text ?? "[]");
      res.json({ items: Array.isArray(parsed) ? parsed.slice(0, 10) : [] });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`IconForge Studio listening on http://localhost:${PORT}`);
  });
}

startServer();
