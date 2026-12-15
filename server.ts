import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

type SolveMode = "auto" | "math" | "translate" | "tech" | "summary";

const MODE_INSTRUCTIONS: Record<SolveMode, string> = {
  auto: "Identifica automáticamente el contenido principal de la imagen (problema matemático o científico, texto en otro idioma, circuito o código técnico, documento, objeto o escena cotidiana) y resuélvelo o explícalo con total claridad.",
  math: "Enfócate en resolver ecuaciones, cálculo, física, química o ejercicios académicos paso a paso, verificando cada cálculo y mostrando el resultado final exacto.",
  translate: "Transcribe fielmente el texto visible en la imagen y tradúcelo al español natural. Si es un menú, letrero o documento, explica el contexto y precios o términos clave.",
  tech: "Analiza esquemas electrónicos, código, errores de consola, diagramas técnicos o dispositivos. Identifica componentes, conexiones, posibles fallos y solución recomendada.",
  summary: "Resume de forma concisa y accionable qué aparece en la imagen, los datos más relevantes y cualquier acción recomendada para lectura rápida.",
};

function parseApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const statusMatch = raw.match(/\b(400|401|403|404|429|500|503)\b/);
  const status = statusMatch ? Number(statusMatch[1]) : 500;

  if (status === 403 || raw.includes("PERMISSION_DENIED") || raw.includes("API_KEY_INVALID")) {
    return {
      status: 403,
      message: "La clave de API configurada en Settings > Secrets no tiene permisos o no es válida. Verifica la clave e inténtalo de nuevo.",
    };
  }
  if (status === 429 || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Se alcanzó el límite temporal de solicitudes. Espera unos segundos antes de analizar otra captura.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: raw || "No se pudo completar el análisis de la imagen.",
  };
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: "20mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/solve", async (req, res) => {
    const startedAt = Date.now();
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "Falta GEMINI_API_KEY en el entorno del servidor. Configúrala en Settings > Secrets.",
        });
      }

      const { imageBase64, mimeType, mode = "auto", question } = req.body ?? {};

      if (typeof imageBase64 !== "string" || imageBase64.trim().length < 32) {
        return res.status(400).json({ error: "La imagen enviada está vacía o es inválida." });
      }

      const normalizedMime = typeof mimeType === "string" && ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())
        ? (mimeType.toLowerCase() === "image/jpg" ? "image/jpeg" : mimeType.toLowerCase())
        : "image/jpeg";

      const solveMode: SolveMode =
        mode === "math" || mode === "translate" || mode === "tech" || mode === "summary"
          ? mode
          : "auto";

      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
      const userPrompt = typeof question === "string" && question.trim()
        ? `Instrucción adicional del usuario: ${question.trim()}`
        : "Resuelve o analiza esta captura de forma clara, directa y precisa en español.";

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction:
          "Eres el motor visual de Captura y Resuelve, diseñado para interpretar rápidamente fotos tomadas con celular o lentes inteligentes. " +
          "Responde siempre en español claro y directo, sin relleno ni frases genéricas. " +
          MODE_INSTRUCTIONS[solveMode],
        input: [
          {
            type: "image",
            mime_type: normalizedMime,
            data: cleanBase64,
          },
          {
            type: "text",
            text: userPrompt,
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              title: {
                type: "string",
                description: "Título corto y descriptivo de lo que aparece en la captura (máx. 8 palabras).",
              },
              category: {
                type: "string",
                enum: [
                  "Matemáticas",
                  "Traducción",
                  "Técnico y Código",
                  "Documento y Texto",
                  "Objeto y Escena",
                  "General",
                ],
                description: "Categoría principal detectada en la imagen.",
              },
              directAnswer: {
                type: "string",
                description: "Respuesta directa o solución principal en 1 a 3 oraciones claras, lista para lectura rápida.",
              },
              steps: {
                type: "array",
                description: "Desglose ordenado paso a paso o puntos clave de la explicación.",
                items: {
                  type: "object",
                  properties: {
                    heading: {
                      type: "string",
                      description: "Encabezado breve del paso o sección.",
                    },
                    detail: {
                      type: "string",
                      description: "Explicación detallada pero concisa de este paso.",
                    },
                  },
                  required: ["heading", "detail"],
                },
              },
              extractedText: {
                type: "string",
                description: "Texto o código transcrito literalmente si la imagen contiene texto legible; cadena vacía si no aplica.",
              },
              tip: {
                type: "string",
                description: "Consejo práctico breve, verificación o advertencia relevante; cadena vacía si no aplica.",
              },
            },
            required: ["title", "category", "directAnswer", "steps", "extractedText", "tip"],
          },
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        return res.status(502).json({
          error: "El modelo no devolvió una respuesta interpretable para esta imagen.",
        });
      }

      const parsed = JSON.parse(rawText);
      const durationMs = Date.now() - startedAt;

      return res.json({
        solution: parsed,
        durationMs,
        mode: solveMode,
      });
    } catch (err) {
      const { status, message } = parseApiError(err);
      return res.status(status).json({ error: message });
    }
  });

  app.post("/api/followup", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "Falta GEMINI_API_KEY en el entorno del servidor.",
        });
      }

      const { imageBase64, mimeType, previousSummary, history = [], question } = req.body ?? {};
      if (typeof question !== "string" || !question.trim()) {
        return res.status(400).json({ error: "Escribe una pregunta de seguimiento." });
      }
      if (typeof imageBase64 !== "string" || imageBase64.trim().length < 32) {
        return res.status(400).json({ error: "Falta la imagen de referencia." });
      }

      const normalizedMime = typeof mimeType === "string" && ALLOWED_MIME_TYPES.has(mimeType.toLowerCase())
        ? (mimeType.toLowerCase() === "image/jpg" ? "image/jpeg" : mimeType.toLowerCase())
        : "image/jpeg";
      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");

      const historyContext = Array.isArray(history)
        ? history
            .slice(-6)
            .map((item: { role?: string; text?: string }) =>
              `${item.role === "user" ? "Usuario" : "Asistente"}: ${item.text ?? ""}`
            )
            .join("\n")
        : "";

      const promptText = [
        previousSummary ? `Resumen previo de esta imagen: ${previousSummary}` : "",
        historyContext ? `Conversación previa:\n${historyContext}` : "",
        `Nueva pregunta del usuario: ${question.trim()}`,
      ]
        .filter(Boolean)
        .join("\n\n");

      const interaction = await ai.interactions.create({
        model: "gemini-4-hydrogen",
        system_instruction:
          "Responde en español de forma clara, precisa y directa a la pregunta de seguimiento sobre la imagen capturada.",
        input: [
          {
            type: "image",
            mime_type: normalizedMime,
            data: cleanBase64,
          },
          {
            type: "text",
            text: promptText,
          },
        ],
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        return res.status(502).json({ error: "No se obtuvo respuesta para la pregunta." });
      }

      return res.json({ answer });
    } catch (err) {
      const { status, message } = parseApiError(err);
      return res.status(status).json({ error: message });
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
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build not found");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Captura y Resuelve listening on http://0.0.0.0:${PORT}`);
  });
}

createApp();
