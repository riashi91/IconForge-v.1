import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FAST_FREE_MODEL = "gemini-3.5-flash-lite";

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY не налаштовано у Secrets.");
  }
  return new GoogleGenAI({ apiKey });
}

function toSvgDataUrl(rawText: string): string | null {
  const cleaned = rawText
    .replace(/^```(?:svg|xml|html)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const match = cleaned.match(/<svg[\s\S]*<\/svg>/i);
  if (!match) return null;
  return `data:image/svg+xml;base64,${Buffer.from(match[0], "utf8").toString("base64")}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "30mb" }));

  app.post("/api/icons/generate", async (req, res) => {
    try {
      const { prompt, style = "minimal-flat" } = req.body ?? {};
      if (typeof prompt !== "string" || !prompt.trim()) {
        res.status(400).json({ error: "Опис іконки не може бути порожнім." });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: FAST_FREE_MODEL,
        contents: `Draw a simple centered folder icon SVG (viewBox="0 0 256 256", width="256", height="256") for "${prompt.trim().slice(0, 120)}" in style "${style}". Use at most 8 simple shapes, solid colors, first child <rect width="256" height="256" fill="#FFFFFF"/>, no text, no filters. Output ONLY <svg>...</svg>.`,
      });

      const imageDataUrl = toSvgDataUrl(response.text ?? "");
      if (!imageDataUrl) {
        res.status(502).json({ error: "Не вдалося сформувати SVG-іконку." });
        return;
      }

      res.json({ imageDataUrl });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Помилка генерації.";
      res.status(500).json({ error: message });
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
        res.status(400).json({ error: "Надішліть коректне зображення." });
        return;
      }

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: FAST_FREE_MODEL,
        contents: [
          { inlineData: { data: imageBase64, mimeType } },
          {
            text: 'Recreate the main subject as a simple centered SVG icon (viewBox="0 0 256 256", width="256", height="256") starting with <rect width="256" height="256" fill="#FFFFFF"/>. Max 10 simple shapes, no text, no filters. Output ONLY <svg>...</svg>.',
          },
        ],
      });

      const imageDataUrl = toSvgDataUrl(response.text ?? "");
      if (!imageDataUrl) {
        res.status(502).json({ error: "Не вдалося створити SVG із зображення." });
        return;
      }

      res.json({ imageDataUrl });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Помилка обробки зображення.";
      res.status(500).json({ error: message });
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
        model: FAST_FREE_MODEL,
        contents: `Give ${targetCount} short Ukrainian folder names and brief visual icon prompts for theme: "${theme.trim()}".`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                prompt: { type: Type.STRING },
              },
              required: ["name", "prompt"],
            },
          },
        },
      });

      const parsed = JSON.parse(response.text ?? "[]");
      res.json({ items: Array.isArray(parsed) ? parsed.slice(0, 10) : [] });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Помилка підбору ідей.";
      res.status(500).json({ error: message });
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
