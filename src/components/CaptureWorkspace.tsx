import React, { useEffect, useRef, useState } from "react";
import {
  Camera,
  FolderSync,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import type { InputSource, SolveMode } from "../types";
import { formatBytes, prepareImageFromFile, prepareImageFromVideo, type PreparedImage } from "../utils/image";

export interface SelectedCapturePreview {
  dataUrl: string;
  width: number;
  height: number;
  fileSizeBytes: number;
  fileName: string;
  sourceLabel: string;
}

interface CaptureWorkspaceProps {
  activeSource: InputSource;
  onSourceChange: (source: InputSource) => void;
  selectedImage: SelectedCapturePreview | null;
  onImagePrepared: (
    img: PreparedImage,
    fileName: string,
    sourceLabel: string,
    autoSolve?: boolean
  ) => void;
  onClearImage: () => void;
  mode: SolveMode;
  onModeChange: (mode: SolveMode) => void;
  question: string;
  onQuestionChange: (question: string) => void;
  isSolving: boolean;
  onSolve: () => void;
  autoWatchEnabled: boolean;
  onToggleAutoWatch: (enabled: boolean) => void;
  watchedFolderName: string | null;
  watchedFileCount: number;
  watchQueueCount: number;
  watchError: string | null;
  onLinkFolder: () => void;
  onBatchUpload: (files: FileList) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  mobileCameraInputRef: React.RefObject<HTMLInputElement | null>;
}

const SOLVE_MODES: Array<{ id: SolveMode; label: string }> = [
  { id: "auto", label: "Automático" },
  { id: "math", label: "Matemáticas" },
  { id: "translate", label: "Traducción" },
  { id: "tech", label: "Técnico" },
  { id: "summary", label: "Resumen" },
];

export const CaptureWorkspace: React.FC<CaptureWorkspaceProps> = ({
  activeSource,
  onSourceChange,
  selectedImage,
  onImagePrepared,
  onClearImage,
  mode,
  onModeChange,
  question,
  onQuestionChange,
  isSolving,
  onSolve,
  autoWatchEnabled,
  onToggleAutoWatch,
  watchedFolderName,
  watchedFileCount,
  watchQueueCount,
  watchError,
  onLinkFolder,
  onBatchUpload,
  fileInputRef,
  mobileCameraInputRef,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [localError, setLocalError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const batchInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (activeSource !== "camera") {
      stopCamera();
      return;
    }

    let cancelled = false;
    async function startCamera() {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError("Tu navegador no permite acceso directo a la cámara en vivo. Usa el botón de cámara nativa o sube una foto.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode }, width: { ideal: 1600 }, height: { ideal: 1200 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);
      } catch {
        if (!cancelled) {
          setCameraError("No se pudo iniciar la cámara. Verifica los permisos o usa la cámara del dispositivo.");
          setCameraActive(false);
        }
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [activeSource, facingMode]);

  const handleFile = async (file: File, sourceLabel: string) => {
    setLocalError(null);
    if (!file.type.startsWith("image/")) {
      setLocalError("Selecciona un archivo de imagen válido (JPG, PNG o WebP).");
      return;
    }
    try {
      const prepared = await prepareImageFromFile(file);
      onImagePrepared(prepared, file.name, sourceLabel, true);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "No se pudo procesar la foto.");
    }
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await handleFile(file, "Arrastrada");
    }
  };

  const handleTakeSnapshot = async () => {
    if (!videoRef.current || !cameraActive) return;
    setLocalError(null);
    try {
      const prepared = await prepareImageFromVideo(videoRef.current);
      const stamp = new Date().toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      onImagePrepared(prepared, `captura-${stamp}.jpg`, "Cámara en vivo", true);
      onSourceChange("upload");
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Error al tomar la fotografía.");
    }
  };

  return (
    <section
      aria-label="Zona de captura"
      className="bg-white border border-stone-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Origen de la fotografía"
            className="inline-flex items-center gap-1 p-1 bg-stone-100 rounded-xl w-full sm:w-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSource === "upload"}
              onClick={() => onSourceChange("upload")}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSource === "upload"
                  ? "bg-white text-[#141619] shadow-xs"
                  : "text-stone-600 hover:text-[#141619]"
              }`}
            >
              <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Galería</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSource === "camera"}
              onClick={() => onSourceChange("camera")}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSource === "camera"
                  ? "bg-white text-[#141619] shadow-xs"
                  : "text-stone-600 hover:text-[#141619]"
              }`}
            >
              <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Cámara</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSource === "watch"}
              onClick={() => onSourceChange("watch")}
              className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[40px] rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSource === "watch"
                  ? "bg-white text-[#141619] shadow-xs"
                  : "text-stone-600 hover:text-[#141619]"
              }`}
            >
              <FolderSync className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Automático</span>
            </button>
          </div>

          {selectedImage && activeSource !== "camera" && (
            <button
              type="button"
              onClick={onClearImage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] text-xs font-medium text-stone-600 hover:text-[#B91C1C] hover:bg-stone-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Quitar foto</span>
            </button>
          )}
        </div>

        {/* Hidden file inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file, "Galería");
            e.target.value = "";
          }}
        />
        <input
          ref={mobileCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file, "Cámara móvil");
            e.target.value = "";
          }}
        />
        <input
          ref={batchInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onBatchUpload(e.target.files);
            }
            e.target.value = "";
          }}
        />

        {/* Source Panel */}
        {activeSource === "camera" ? (
          <div className="space-y-3">
            <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#141619] border border-stone-200 flex items-center justify-center">
              {cameraError ? (
                <div className="p-6 text-center max-w-sm space-y-4">
                  <AlertCircle className="w-8 h-8 text-amber-400 mx-auto" aria-hidden="true" />
                  <p className="text-sm text-stone-200 leading-relaxed">{cameraError}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => mobileCameraInputRef.current?.click()}
                      className="px-4 py-2 min-h-[44px] rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Abrir cámara del dispositivo
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 min-h-[44px] rounded-lg bg-white/10 text-white text-sm font-medium hover:bg-white/20 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Elegir de galería
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    playsInline
                    autoPlay
                    muted
                    className="w-full h-full object-cover"
                  />
                  {/* Subtle viewfinder framing brackets */}
                  <div className="pointer-events-none absolute inset-5">
                    <div className="absolute top-0 left-0 w-5 h-5 border-t-2 border-l-2 border-white/70 rounded-tl-sm" />
                    <div className="absolute top-0 right-0 w-5 h-5 border-t-2 border-r-2 border-white/70 rounded-tr-sm" />
                    <div className="absolute bottom-0 left-0 w-5 h-5 border-b-2 border-l-2 border-white/70 rounded-bl-sm" />
                    <div className="absolute bottom-0 right-0 w-5 h-5 border-b-2 border-r-2 border-white/70 rounded-br-sm" />
                  </div>
                </>
              )}
            </div>

            {!cameraError && (
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl border border-stone-200 bg-white text-sm font-medium text-stone-700 hover:bg-stone-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  <span>{facingMode === "environment" ? "Cámara trasera" : "Cámara frontal"}</span>
                </button>

                <button
                  type="button"
                  disabled={!cameraActive || isSolving}
                  onClick={handleTakeSnapshot}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-[44px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] disabled:opacity-50 transition-all whitespace-nowrap cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <span>Tomar foto y resolver</span>
                </button>
              </div>
            )}
          </div>
        ) : activeSource === "watch" ? (
          <div className="rounded-xl border border-stone-200 bg-[#F7F7F5] p-5 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-[#141619]">
                  Recepción automática de lentes o galería
                </h3>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Vincula la carpeta donde se sincronizan tus capturas. Cada fotografía nueva que aparezca mientras la app está abierta se analizará automáticamente.
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={autoWatchEnabled}
                aria-label="Activar resolución automática"
                onClick={() => onToggleAutoWatch(!autoWatchEnabled)}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                  autoWatchEnabled ? "bg-[#1D4ED8]" : "bg-stone-300"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-xs transition-transform ${
                    autoWatchEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <div className="border-t border-stone-200 pt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-sm text-stone-700 space-y-0.5">
                <div className="font-medium flex items-center gap-2">
                  {watchedFolderName ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0" aria-hidden="true" />
                      <span>Carpeta vinculada: {watchedFolderName}</span>
                    </>
                  ) : (
                    <span>Ninguna carpeta vinculada</span>
                  )}
                </div>
                <div className="text-xs text-stone-500 tabular-nums">
                  {watchedFolderName
                    ? `${watchedFileCount} imágenes detectadas · ${watchQueueCount} en cola · ${autoWatchEnabled ? "Vigilancia activa" : "Vigilancia en pausa"}`
                    : "Compatible con navegadores Chromium en escritorio o selección múltiple en cualquier dispositivo."}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onLinkFolder}
                  className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FolderSync className="w-4 h-4" aria-hidden="true" />
                  <span>{watchedFolderName ? "Cambiar carpeta" : "Vincular carpeta"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => batchInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl border border-stone-300 bg-white text-stone-800 text-sm font-medium hover:bg-stone-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-4 h-4" aria-hidden="true" />
                  <span>Importar lote</span>
                </button>
              </div>
            </div>

            {watchError && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                <span>{watchError}</span>
              </div>
            )}

            {selectedImage && (
              <div className="pt-2 border-t border-stone-200 flex items-center gap-3">
                <img
                  src={selectedImage.dataUrl}
                  alt="Última captura recibida"
                  className="w-20 h-16 object-cover rounded-lg border border-stone-200 shrink-0"
                />
                <div className="min-w-0 text-xs text-stone-600 space-y-0.5">
                  <p className="font-medium text-stone-900 truncate">{selectedImage.fileName}</p>
                  <p className="tabular-nums">
                    {selectedImage.width} × {selectedImage.height} · {formatBytes(selectedImage.fileSizeBytes)} · {selectedImage.sourceLabel}
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : selectedImage ? (
          <div className="space-y-3">
            <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-stone-100 border border-stone-200">
              <img
                src={selectedImage.dataUrl}
                alt={`Captura seleccionada: ${selectedImage.fileName}`}
                className="w-full h-full object-contain bg-[#F7F7F5]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
              <span className="truncate max-w-[260px] font-medium text-stone-700">
                {selectedImage.fileName}
              </span>
              <span className="font-mono tabular-nums">
                {selectedImage.width} × {selectedImage.height} · {formatBytes(selectedImage.fileSizeBytes)} · {selectedImage.sourceLabel}
              </span>
            </div>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`aspect-[4/3] w-full rounded-xl border-2 border-dashed transition-colors flex flex-col items-center justify-center p-6 text-center cursor-pointer ${
              isDragging
                ? "border-[#1D4ED8] bg-[#EFF6FF]"
                : "border-stone-300 bg-[#F7F7F5] hover:border-stone-400 hover:bg-stone-100/70"
            }`}
          >
            <div className="w-12 h-12 rounded-xl bg-white border border-stone-200 flex items-center justify-center mb-4">
              <ImagePlus className="w-6 h-6 text-[#1D4ED8]" aria-hidden="true" />
            </div>
            <p className="font-display text-base font-semibold text-[#141619]">
              Arrastra una foto, pégala (Ctrl+V) o elige de tu galería
            </p>
            <p className="mt-1.5 text-sm text-stone-500 max-w-sm">
              Ideal para fotos compartidas desde lentes inteligentes, apuntes, menús, facturas o circuitos.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-white border border-stone-300 text-sm font-medium text-[#141619] hover:bg-stone-50 transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>Elegir archivo</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  mobileCameraInputRef.current?.click();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-white border border-stone-300 text-sm font-medium text-[#141619] hover:bg-stone-50 transition-colors cursor-pointer"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>Cámara rápida</span>
              </button>
            </div>
          </div>
        )}

        {localError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#B91C1C]" aria-hidden="true" />
            <span>{localError}</span>
          </div>
        )}
      </div>

      {/* Bottom Controls: Mode Selector + Question + Solve CTA */}
      <div className="space-y-3 pt-4 border-t border-stone-200">
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-stone-500">Enfoque de análisis</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {SOLVE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onModeChange(m.id)}
                className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mode === m.id
                    ? "bg-[#141619] text-white"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={question}
            onChange={(e) => onQuestionChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && selectedImage && !isSolving) {
                onSolve();
              }
            }}
            placeholder="Pregunta opcional (ej. ¿Cuál es el resultado o traducción?)"
            aria-label="Instrucción o pregunta opcional sobre la captura"
            className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-stone-300 bg-white text-sm text-[#141619] placeholder:text-stone-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
          />

          <button
            type="button"
            disabled={!selectedImage || isSolving}
            onClick={onSolve}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#1D4ED8] text-white text-sm font-semibold hover:bg-[#1E40AF] disabled:bg-stone-200 disabled:text-stone-400 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSolving ? (
              <>
                <RotateCcw className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Resolviendo...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Resolver captura</span>
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
