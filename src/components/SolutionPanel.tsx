import React, { useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Send,
  Volume2,
  VolumeX,
  RotateCw,
  ScanSearch,
} from "lucide-react";
import type { FollowUpMessage, SolveMode, SolveResult } from "../types";

interface SolutionPanelProps {
  isSolving: boolean;
  error: string | null;
  onRetry: () => void;
  solution: SolveResult | null;
  durationMs: number | null;
  modeUsed: SolveMode | null;
  followUps: FollowUpMessage[];
  isFollowUpLoading: boolean;
  onAskFollowUp: (question: string) => void;
}

const MODE_NAMES: Record<SolveMode, string> = {
  auto: "Automático",
  math: "Matemáticas",
  translate: "Traducción",
  tech: "Técnico",
  summary: "Resumen",
};

export const SolutionPanel: React.FC<SolutionPanelProps> = ({
  isSolving,
  error,
  onRetry,
  solution,
  durationMs,
  modeUsed,
  followUps,
  isFollowUpLoading,
  onAskFollowUp,
}) => {
  const [copiedField, setCopiedField] = useState<"answer" | "ocr" | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [followUpInput, setFollowUpInput] = useState("");

  const copyText = async (text: string, field: "answer" | "ocr") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Clipboard blocked in some restricted contexts
    }
  };

  const toggleSpeak = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "es-ES";
    utterance.rate = 1.02;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = followUpInput.trim();
    if (!q || isFollowUpLoading) return;
    onAskFollowUp(q);
    setFollowUpInput("");
  };

  if (isSolving) {
    return (
      <section
        aria-label="Resultado del análisis"
        className="bg-white border border-stone-200 rounded-2xl p-6 flex flex-col justify-between gap-6 min-h-[460px]"
      >
        <div className="space-y-5">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Analizando imagen con visión artificial...</span>
            <span className="font-mono tabular-nums">Procesando</span>
          </div>
          <div className="h-7 w-2/3 rounded-lg bg-stone-100 animate-pulse" />
          <div className="rounded-xl border border-stone-200 bg-[#F7F7F5] p-4 space-y-2.5">
            <div className="h-3.5 w-28 rounded bg-stone-200 animate-pulse" />
            <div className="h-4 w-full rounded bg-stone-200 animate-pulse" />
            <div className="h-4 w-4/5 rounded bg-stone-200 animate-pulse" />
          </div>
          <div className="space-y-4 pt-2">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="space-y-2 border-t border-stone-100 pt-3">
                <div className="h-4 w-40 rounded bg-stone-100 animate-pulse" />
                <div className="h-3.5 w-full rounded bg-stone-100 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section
        aria-label="Error de análisis"
        className="bg-white border border-stone-200 rounded-2xl p-6 flex flex-col items-center justify-center text-center min-h-[460px]"
      >
        <div className="max-w-md space-y-4">
          <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center mx-auto">
            <AlertCircle className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-semibold text-[#141619]">
            No se pudo resolver la captura
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#141619] text-white text-sm font-medium hover:bg-stone-800 transition-colors cursor-pointer"
          >
            <RotateCw className="w-4 h-4" aria-hidden="true" />
            <span>Reintentar análisis</span>
          </button>
        </div>
      </section>
    );
  }

  if (!solution) {
    return (
      <section
        aria-label="Panel de solución"
        className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between min-h-[460px]"
      >
        <div className="space-y-6">
          <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-blue-100 flex items-center justify-center">
            <ScanSearch className="w-5 h-5 text-[#1D4ED8]" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h2 className="font-display text-2xl font-semibold text-[#141619]">
              Tu solución aparecerá aquí
            </h2>
            <p className="text-sm sm:text-base text-stone-600 leading-relaxed max-w-prose">
              Sube o toma una fotografía para obtener la respuesta directa, el desarrollo paso a paso y el texto transcrito al instante.
            </p>
          </div>

          <div className="border-t border-stone-200 pt-5 space-y-4">
            <div className="flex gap-3.5 items-start">
              <span className="font-mono text-xs font-medium text-[#1D4ED8] mt-0.5 tabular-nums">01.</span>
              <div>
                <p className="text-sm font-medium text-[#141619]">Cámara o galería instantánea</p>
                <p className="text-xs text-stone-500 mt-0.5">
                  Captura directamente con la cámara trasera, pega desde el portapapeles o arrastra cualquier imagen.
                </p>
              </div>
            </div>
            <div className="flex gap-3.5 items-start">
              <span className="font-mono text-xs font-medium text-[#1D4ED8] mt-0.5 tabular-nums">02.</span>
              <div>
                <p className="text-sm font-medium text-[#141619]">Carpeta automática para lentes</p>
                <p className="text-xs text-stone-500 mt-0.5">
                  Activa la pestaña Automático para vigilar tu carpeta sincronizada y resolver cada foto nueva sin tocar botones.
                </p>
              </div>
            </div>
            <div className="flex gap-3.5 items-start">
              <span className="font-mono text-xs font-medium text-[#1D4ED8] mt-0.5 tabular-nums">03.</span>
              <div>
                <p className="text-sm font-medium text-[#141619]">Lectura en voz alta y seguimiento</p>
                <p className="text-xs text-stone-500 mt-0.5">
                  Escucha la respuesta en español o haz preguntas de seguimiento sobre cualquier detalle de la imagen.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-stone-100 text-xs text-stone-500">
          ¿Prefieres probar ahora? Elige uno de los ejemplos de abajo para analizarlo en vivo.
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Solución generada"
      className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-6"
    >
      <div className="space-y-5">
        {/* Clean unboxed metadata (Zero-Pill Discipline) */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
          <div className="flex items-center gap-2">
            <span className="font-medium text-[#1D4ED8]">{solution.category}</span>
            <span aria-hidden="true">·</span>
            <span>Modo {modeUsed ? MODE_NAMES[modeUsed] : "Automático"}</span>
            {durationMs !== null && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{(durationMs / 1000).toFixed(1)}s</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => toggleSpeak(`${solution.title}. ${solution.directAnswer}`)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {isSpeaking ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[#1D4ED8]" aria-hidden="true" />
                  <span>Detener</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Escuchar</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => copyText(solution.directAnswer, "answer")}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-lg border border-stone-200 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedField === "answer" ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                  <span>Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copiar</span>
                </>
              )}
            </button>
          </div>
        </div>

        <h2 className="font-display text-2xl font-semibold text-[#141619] leading-snug">
          {solution.title}
        </h2>

        {/* Direct Answer Surface (No thick left accent bar) */}
        <div className="rounded-xl border border-stone-200 bg-[#F4F6FA] p-4 space-y-1.5">
          <p className="text-xs font-medium text-[#1D4ED8]">Respuesta directa</p>
          <p className="text-[15px] text-[#141619] leading-relaxed font-medium">
            {solution.directAnswer}
          </p>
        </div>

        {/* Step-by-step breakdown */}
        {solution.steps && solution.steps.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-stone-500">Desarrollo paso a paso</h3>
            <ol className="divide-y divide-stone-100 border-t border-b border-stone-100">
              {solution.steps.map((step, index) => (
                <li key={index} className="py-3 flex gap-3.5 items-start">
                  <span className="font-mono text-xs font-medium text-stone-400 mt-0.5 tabular-nums shrink-0">
                    {String(index + 1).padStart(2, "0")}.
                  </span>
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-semibold text-[#141619]">{step.heading}</p>
                    <p className="text-sm text-stone-600 leading-relaxed">{step.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}

        {/* Extracted OCR text if present */}
        {solution.extractedText && solution.extractedText.trim().length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-stone-500">Texto detectado</h3>
              <button
                type="button"
                onClick={() => copyText(solution.extractedText, "ocr")}
                className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
              >
                {copiedField === "ocr" ? "Texto copiado" : "Copiar texto"}
              </button>
            </div>
            <pre className="rounded-xl border border-stone-200 bg-[#F7F7F5] p-3.5 text-xs font-mono text-stone-700 whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
              {solution.extractedText}
            </pre>
          </div>
        )}

        {/* Tip */}
        {solution.tip && solution.tip.trim().length > 0 && (
          <p className="text-xs text-stone-600 bg-[#F7F7F5] rounded-xl px-3.5 py-2.5 border border-stone-200 leading-relaxed">
            <span className="font-semibold text-[#141619]">Nota: </span>
            {solution.tip}
          </p>
        )}

        {/* Follow-up Q&A */}
        {followUps.length > 0 && (
          <div className="space-y-2.5 pt-2 border-t border-stone-200">
            <h3 className="text-xs font-semibold text-stone-500">Preguntas de seguimiento</h3>
            <div className="space-y-2.5">
              {followUps.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-[#141619] text-white ml-8"
                      : "bg-[#F7F7F5] border border-stone-200 text-[#141619] mr-4"
                  }`}
                >
                  {msg.text}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Follow-up Input */}
      <form onSubmit={handleFollowUpSubmit} className="pt-4 border-t border-stone-200 flex gap-2">
        <input
          type="text"
          value={followUpInput}
          onChange={(e) => setFollowUpInput(e.target.value)}
          placeholder="Haz una pregunta sobre esta misma foto..."
          aria-label="Pregunta de seguimiento sobre la imagen"
          className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-sm text-[#141619] placeholder:text-stone-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
        />
        <button
          type="submit"
          disabled={!followUpInput.trim() || isFollowUpLoading}
          aria-label="Enviar pregunta de seguimiento"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] rounded-xl bg-[#141619] text-white text-sm font-medium hover:bg-stone-800 disabled:bg-stone-200 disabled:text-stone-400 transition-colors cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">{isFollowUpLoading ? "Enviando..." : "Preguntar"}</span>
        </button>
      </form>
    </section>
  );
};
