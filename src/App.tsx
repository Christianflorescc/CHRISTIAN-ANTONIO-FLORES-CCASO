import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, FolderSync, History, ImagePlus, ArrowRight } from "lucide-react";
import { TopBar } from "./components/TopBar";
import { CaptureWorkspace, type SelectedCapturePreview } from "./components/CaptureWorkspace";
import { SolutionPanel } from "./components/SolutionPanel";
import { HistorySection } from "./components/HistorySection";
import { SAMPLE_CAPTURES } from "./data/samples";
import type {
  CaptureHistoryItem,
  FollowUpMessage,
  InputSource,
  SampleCapture,
  SolveMode,
  SolveResult,
} from "./types";
import { prepareImageFromFile, prepareImageFromUrl, type PreparedImage } from "./utils/image";

const HISTORY_STORAGE_KEY = "captura_resuelve_history_v1";
const MAX_HISTORY_ITEMS = 20;

interface DirectoryHandleLike {
  name: string;
  values: () => AsyncIterable<{
    kind: string;
    name: string;
    getFile?: () => Promise<File>;
  }>;
}

function loadSavedHistory(): CaptureHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeSource, setActiveSource] = useState<InputSource>("upload");
  const [mode, setMode] = useState<SolveMode>("auto");
  const [question, setQuestion] = useState("");

  const [selectedPreview, setSelectedPreview] = useState<SelectedCapturePreview | null>(null);
  const [activeImagePayload, setActiveImagePayload] = useState<{
    base64: string;
    mimeType: string;
    thumbnailDataUrl: string;
    fileName: string;
    sourceLabel: string;
  } | null>(null);

  const [isSolving, setIsSolving] = useState(false);
  const [solveError, setSolveError] = useState<string | null>(null);
  const [solution, setSolution] = useState<SolveResult | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);
  const [modeUsed, setModeUsed] = useState<SolveMode | null>(null);
  const [followUps, setFollowUps] = useState<FollowUpMessage[]>([]);
  const [isFollowUpLoading, setIsFollowUpLoading] = useState(false);

  const [history, setHistory] = useState<CaptureHistoryItem[]>(loadSavedHistory);
  const [activeHistoryId, setActiveHistoryId] = useState<string | null>(null);

  // Auto-watch folder state
  const [autoWatchEnabled, setAutoWatchEnabled] = useState(true);
  const [watchedFolderName, setWatchedFolderName] = useState<string | null>(null);
  const [watchedFileCount, setWatchedFileCount] = useState(0);
  const [watchError, setWatchError] = useState<string | null>(null);
  const [pendingQueue, setPendingQueue] = useState<Array<{ file: File; sourceLabel: string }>>([]);

  const dirHandleRef = useRef<DirectoryHandleLike | null>(null);
  const seenFileNamesRef = useRef<Set<string>>(new Set());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mobileCameraInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, MAX_HISTORY_ITEMS)));
    } catch {
      // Ignore quota exceeded errors
    }
  }, [history]);

  const solveImagePayload = useCallback(
    async (
      payload: {
        base64: string;
        mimeType: string;
        thumbnailDataUrl: string;
        fileName: string;
        sourceLabel: string;
      },
      solveMode: SolveMode,
      customQuestion: string
    ) => {
      setIsSolving(true);
      setSolveError(null);
      setFollowUps([]);
      setActiveHistoryId(null);

      try {
        const res = await fetch("/api/solve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: payload.base64,
            mimeType: payload.mimeType,
            mode: solveMode,
            question: customQuestion,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || "El servidor no pudo analizar la imagen.");
        }

        const solved: SolveResult = data.solution;
        const elapsed: number = typeof data.durationMs === "number" ? data.durationMs : 0;

        setSolution(solved);
        setDurationMs(elapsed);
        setModeUsed(solveMode);

        const newItem: CaptureHistoryItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          createdAt: Date.now(),
          sourceLabel: payload.sourceLabel,
          fileName: payload.fileName,
          mode: solveMode,
          durationMs: elapsed,
          thumbnailDataUrl: payload.thumbnailDataUrl,
          mimeType: payload.mimeType,
          solution: solved,
          followUps: [],
        };

        setActiveHistoryId(newItem.id);
        setHistory((prev) => [newItem, ...prev].slice(0, MAX_HISTORY_ITEMS));
      } catch (err) {
        setSolveError(
          err instanceof Error ? err.message : "Ocurrió un error al analizar la fotografía."
        );
      } finally {
        setIsSolving(false);
      }
    },
    []
  );

  const handleImagePrepared = useCallback(
    (
      img: PreparedImage,
      fileName: string,
      sourceLabel: string,
      autoSolve = true
    ) => {
      const payload = {
        base64: img.base64,
        mimeType: img.mimeType,
        thumbnailDataUrl: img.thumbnailDataUrl,
        fileName,
        sourceLabel,
      };
      setSelectedPreview({
        dataUrl: img.dataUrl,
        width: img.width,
        height: img.height,
        fileSizeBytes: img.fileSizeBytes,
        fileName,
        sourceLabel,
      });
      setActiveImagePayload(payload);
      setSolution(null);
      setSolveError(null);
      setFollowUps([]);

      if (autoSolve) {
        void solveImagePayload(payload, mode, question);
      }
    },
    [mode, question, solveImagePayload]
  );

  // Global clipboard paste support (Ctrl+V / Cmd+V)
  useEffect(() => {
    const handlePaste = async (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            try {
              const prepared = await prepareImageFromFile(file);
              setActiveSource("upload");
              handleImagePrepared(prepared, "captura-portapapeles.jpg", "Portapapeles", true);
            } catch {
              // ignore invalid clipboard image
            }
            break;
          }
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [handleImagePrepared]);

  // Process auto-watch queue sequentially
  useEffect(() => {
    if (isSolving || pendingQueue.length === 0) return;

    const [nextJob, ...rest] = pendingQueue;
    setPendingQueue(rest);

    (async () => {
      try {
        const prepared = await prepareImageFromFile(nextJob.file);
        handleImagePrepared(prepared, nextJob.file.name, nextJob.sourceLabel, true);
      } catch {
        // skip unreadable image
      }
    })();
  }, [isSolving, pendingQueue, handleImagePrepared]);

  // Poll linked directory every 2.5 seconds when autoWatchEnabled is true
  useEffect(() => {
    if (!autoWatchEnabled || !dirHandleRef.current) return;

    const intervalId = window.setInterval(async () => {
      const handle = dirHandleRef.current;
      if (!handle) return;
      try {
        let totalImages = 0;
        const newlyDiscovered: Array<{ file: File; sourceLabel: string }> = [];

        for await (const entry of handle.values()) {
          if (
            entry.kind === "file" &&
            /\.(jpe?g|png|webp|heic|heif)$/i.test(entry.name) &&
            entry.getFile
          ) {
            totalImages += 1;
            if (!seenFileNamesRef.current.has(entry.name)) {
              seenFileNamesRef.current.add(entry.name);
              const file = await entry.getFile();
              newlyDiscovered.push({ file, sourceLabel: "Carpeta automática" });
            }
          }
        }

        setWatchedFileCount(totalImages);
        if (newlyDiscovered.length > 0) {
          setPendingQueue((prev) => [...prev, ...newlyDiscovered]);
        }
      } catch {
        setWatchError("Se perdió el acceso a la carpeta vinculada. Vuelve a seleccionarla.");
        dirHandleRef.current = null;
        setWatchedFolderName(null);
      }
    }, 2500);

    return () => window.clearInterval(intervalId);
  }, [autoWatchEnabled, watchedFolderName]);

  const handleLinkFolder = async () => {
    setWatchError(null);
    const picker = (window as unknown as { showDirectoryPicker?: () => Promise<DirectoryHandleLike> })
      .showDirectoryPicker;

    if (!picker) {
      setWatchError(
        "Este navegador no soporta vigilancia directa de carpetas. Usa «Importar lote» para analizar varias fotos de tu galería automáticamente."
      );
      return;
    }

    try {
      const handle = await picker();
      const existing = new Set<string>();
      for await (const entry of handle.values()) {
        if (entry.kind === "file" && /\.(jpe?g|png|webp|heic|heif)$/i.test(entry.name)) {
          existing.add(entry.name);
        }
      }
      dirHandleRef.current = handle;
      seenFileNamesRef.current = existing;
      setWatchedFolderName(handle.name);
      setWatchedFileCount(existing.size);
      setAutoWatchEnabled(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.toLowerCase().includes("abort")) return;
      setWatchError(
        "El entorno actual restringe el selector de carpetas del sistema. Puedes usar «Importar lote» para procesar múltiples fotos seguidas."
      );
    }
  };

  const handleBatchUpload = (files: FileList) => {
    const valid = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .map((file) => ({ file, sourceLabel: "Lote de galería" }));
    if (valid.length > 0) {
      setPendingQueue((prev) => [...prev, ...valid]);
    }
  };

  const handleSolveSample = async (sample: SampleCapture) => {
    setActiveSource("upload");
    setMode(sample.mode);
    setQuestion(sample.promptHint);
    document.getElementById("capturar")?.scrollIntoView({ behavior: "smooth" });
    try {
      const prepared = await prepareImageFromUrl(sample.imageUrl);
      const payload = {
        base64: prepared.base64,
        mimeType: prepared.mimeType,
        thumbnailDataUrl: prepared.thumbnailDataUrl,
        fileName: `${sample.id}.jpg`,
        sourceLabel: "Ejemplo",
      };
      setSelectedPreview({
        dataUrl: prepared.dataUrl,
        width: prepared.width,
        height: prepared.height,
        fileSizeBytes: prepared.fileSizeBytes,
        fileName: `${sample.id}.jpg`,
        sourceLabel: "Ejemplo",
      });
      setActiveImagePayload(payload);
      await solveImagePayload(payload, sample.mode, sample.promptHint);
    } catch (err) {
      setSolveError(err instanceof Error ? err.message : "No se pudo cargar el ejemplo.");
    }
  };

  const handleAskFollowUp = async (followQuestion: string) => {
    if (!activeImagePayload || !solution) return;

    const userMsg: FollowUpMessage = {
      id: `${Date.now()}-u`,
      role: "user",
      text: followQuestion,
    };
    const nextHistory = [...followUps, userMsg];
    setFollowUps(nextHistory);
    setIsFollowUpLoading(true);

    try {
      const res = await fetch("/api/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: activeImagePayload.base64,
          mimeType: activeImagePayload.mimeType,
          previousSummary: `${solution.title}: ${solution.directAnswer}`,
          history: nextHistory,
          question: followQuestion,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "No se pudo responder la pregunta.");
      }

      const assistantMsg: FollowUpMessage = {
        id: `${Date.now()}-a`,
        role: "assistant",
        text: data.answer,
      };
      const updatedFollowUps = [...nextHistory, assistantMsg];
      setFollowUps(updatedFollowUps);

      if (activeHistoryId) {
        setHistory((prev) =>
          prev.map((item) =>
            item.id === activeHistoryId ? { ...item, followUps: updatedFollowUps } : item
          )
        );
      }
    } catch (err) {
      const errMsg: FollowUpMessage = {
        id: `${Date.now()}-err`,
        role: "assistant",
        text: err instanceof Error ? err.message : "No se pudo obtener respuesta.",
      };
      setFollowUps([...nextHistory, errMsg]);
    } finally {
      setIsFollowUpLoading(false);
    }
  };

  const handleSelectHistoryItem = (item: CaptureHistoryItem) => {
    setActiveSource("upload");
    setActiveHistoryId(item.id);
    setSelectedPreview({
      dataUrl: item.thumbnailDataUrl,
      width: 480,
      height: 360,
      fileSizeBytes: Math.round((item.thumbnailDataUrl.length * 3) / 4),
      fileName: item.fileName,
      sourceLabel: item.sourceLabel,
    });
    setActiveImagePayload({
      base64: item.thumbnailDataUrl.split(",")[1] ?? "",
      mimeType: item.mimeType,
      thumbnailDataUrl: item.thumbnailDataUrl,
      fileName: item.fileName,
      sourceLabel: item.sourceLabel,
    });
    setSolution(item.solution);
    setDurationMs(item.durationMs);
    setModeUsed(item.mode);
    setFollowUps(item.followUps || []);
    setSolveError(null);
    document.getElementById("capturar")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F5] text-[#141619] pb-20 md:pb-0">
      <TopBar
        onPickFile={() => {
          setActiveSource("upload");
          fileInputRef.current?.click();
        }}
        onSelectAutoMode={() => setActiveSource("watch")}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-12">
        {/* Compact Hero Header */}
        <section id="capturar" className="space-y-6 scroll-mt-20">
          <div className="max-w-2xl space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#141619]">
              Captura una imagen y obtén la respuesta al instante
            </h1>
            <p className="text-base text-stone-600 leading-relaxed">
              Resuelve ejercicios, traduce menús o carteles y diagnostica diagramas técnicos desde tu cámara, galería o carpeta sincronizada con lentes inteligentes.
            </p>
          </div>

          {/* 2-Column Capture + Solution Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-6 flex flex-col">
              <CaptureWorkspace
                activeSource={activeSource}
                onSourceChange={setActiveSource}
                selectedImage={selectedPreview}
                onImagePrepared={handleImagePrepared}
                onClearImage={() => {
                  setSelectedPreview(null);
                  setActiveImagePayload(null);
                  setSolution(null);
                  setSolveError(null);
                  setFollowUps([]);
                  setActiveHistoryId(null);
                }}
                mode={mode}
                onModeChange={setMode}
                question={question}
                onQuestionChange={setQuestion}
                isSolving={isSolving}
                onSolve={() => {
                  if (activeImagePayload) {
                    void solveImagePayload(activeImagePayload, mode, question);
                  }
                }}
                autoWatchEnabled={autoWatchEnabled}
                onToggleAutoWatch={setAutoWatchEnabled}
                watchedFolderName={watchedFolderName}
                watchedFileCount={watchedFileCount}
                watchQueueCount={pendingQueue.length}
                watchError={watchError}
                onLinkFolder={handleLinkFolder}
                onBatchUpload={handleBatchUpload}
                fileInputRef={fileInputRef}
                mobileCameraInputRef={mobileCameraInputRef}
              />
            </div>

            <div className="lg:col-span-6 flex flex-col">
              <SolutionPanel
                isSolving={isSolving}
                error={solveError}
                onRetry={() => {
                  if (activeImagePayload) {
                    void solveImagePayload(activeImagePayload, mode, question);
                  }
                }}
                solution={solution}
                durationMs={durationMs}
                modeUsed={modeUsed}
                followUps={followUps}
                isFollowUpLoading={isFollowUpLoading}
                onAskFollowUp={handleAskFollowUp}
              />
            </div>
          </div>
        </section>

        {/* Sample Captures Section */}
        <section id="ejemplos" className="space-y-5 scroll-mt-20">
          <div className="border-b border-stone-200 pb-4">
            <h2 className="font-display text-2xl font-semibold text-[#141619]">
              Ejemplos listos para probar
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Selecciona cualquiera de estas capturas reales para comprobar la lectura, traducción y resolución paso a paso.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {SAMPLE_CAPTURES.map((sample) => (
              <article
                key={sample.id}
                className="rounded-2xl border border-stone-200 bg-white overflow-hidden flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] w-full bg-stone-100 overflow-hidden border-b border-stone-100">
                    <img
                      src={sample.imageUrl}
                      alt={sample.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-xs text-stone-500">
                      <span className="font-medium text-[#1D4ED8]">{sample.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{sample.context}</span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-[#141619]">
                      {sample.title}
                    </h3>
                  </div>
                </div>

                <div className="px-4 pb-4">
                  <button
                    type="button"
                    disabled={isSolving}
                    onClick={() => handleSolveSample(sample)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] rounded-xl border border-stone-300 bg-white text-sm font-medium text-[#141619] hover:bg-stone-50 hover:border-stone-400 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <span>Analizar ejemplo</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* History Section */}
        <HistorySection
          items={history}
          activeId={activeHistoryId}
          onSelectItem={handleSelectHistoryItem}
          onDeleteItem={(id) => {
            setHistory((prev) => prev.filter((item) => item.id !== id));
            if (activeHistoryId === id) setActiveHistoryId(null);
          }}
          onClearAll={() => {
            setHistory([]);
            setActiveHistoryId(null);
          }}
        />
      </main>

      <footer className="hidden md:block border-t border-stone-200 bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex items-center justify-between text-xs text-stone-500">
          <span>Captura y Resuelve</span>
          <span>Compatible con cámara, galería, portapapeles y carpeta sincronizada</span>
        </div>
      </footer>

      {/* Mobile Fixed Thumb-Zone Bottom Bar (< 15% mobile viewport height) */}
      <nav
        aria-label="Accesos rápidos móviles"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-stone-200 grid grid-cols-4"
      >
        <button
          type="button"
          onClick={() => {
            setActiveSource("upload");
            fileInputRef.current?.click();
          }}
          className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium ${
            activeSource === "upload" ? "text-[#1D4ED8]" : "text-stone-600"
          }`}
        >
          <ImagePlus className="w-5 h-5 mb-0.5" aria-hidden="true" />
          <span>Galería</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveSource("camera");
            document.getElementById("capturar")?.scrollIntoView({ behavior: "smooth" });
          }}
          className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium ${
            activeSource === "camera" ? "text-[#1D4ED8]" : "text-stone-600"
          }`}
        >
          <Camera className="w-5 h-5 mb-0.5" aria-hidden="true" />
          <span>Cámara</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveSource("watch");
            document.getElementById("capturar")?.scrollIntoView({ behavior: "smooth" });
          }}
          className={`flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium ${
            activeSource === "watch" ? "text-[#1D4ED8]" : "text-stone-600"
          }`}
        >
          <FolderSync className="w-5 h-5 mb-0.5" aria-hidden="true" />
          <span>Automático</span>
        </button>

        <a
          href="#historial"
          className="flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium text-stone-600"
        >
          <History className="w-5 h-5 mb-0.5" aria-hidden="true" />
          <span>Historial</span>
        </a>
      </nav>
    </div>
  );
}
