import React, { useMemo, useState } from "react";
import { Search, Trash2, ArrowUpRight, Clock } from "lucide-react";
import type { CaptureHistoryItem } from "../types";

interface HistorySectionProps {
  items: CaptureHistoryItem[];
  activeId: string | null;
  onSelectItem: (item: CaptureHistoryItem) => void;
  onDeleteItem: (id: string) => void;
  onClearAll: () => void;
}

const FILTER_TABS = [
  { id: "all", label: "Todas" },
  { id: "Matemáticas", label: "Matemáticas" },
  { id: "Traducción", label: "Traducción" },
  { id: "Técnico y Código", label: "Técnico" },
  { id: "Documento y Texto", label: "Documentos" },
];

function formatRelativeTime(timestamp: number): string {
  const diffMin = Math.floor((Date.now() - timestamp) / 60000);
  if (diffMin < 1) return "Ahora";
  if (diffMin < 60) return `Hace ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;
  return new Date(timestamp).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "short",
  });
}

export const HistorySection: React.FC<HistorySectionProps> = ({
  items,
  activeId,
  onSelectItem,
  onDeleteItem,
  onClearAll,
}) => {
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesFilter = filter === "all" || item.solution.category === filter;
      if (!matchesFilter) return false;
      if (!query) return true;
      return (
        item.solution.title.toLowerCase().includes(query) ||
        item.solution.directAnswer.toLowerCase().includes(query) ||
        item.fileName.toLowerCase().includes(query)
      );
    });
  }, [items, filter, search]);

  return (
    <section id="historial" className="space-y-5 scroll-mt-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#141619]">
            Historial de capturas
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Tus análisis recientes guardados localmente para volver a consultarlos cuando quieras.
          </p>
        </div>

        {items.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search
                className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar en historial..."
                aria-label="Buscar en historial de capturas"
                className="min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl border border-stone-300 bg-white text-sm text-[#141619] placeholder:text-stone-400 focus:outline-none focus:border-[#1D4ED8] w-full sm:w-56"
              />
            </div>
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl border border-stone-200 bg-white text-xs font-medium text-stone-600 hover:text-[#B91C1C] hover:border-red-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Limpiar</span>
            </button>
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? "bg-[#141619] text-white"
                  : "bg-white border border-stone-200 text-stone-600 hover:text-[#141619]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center">
          <Clock className="w-6 h-6 text-stone-400 mx-auto mb-2.5" aria-hidden="true" />
          <p className="font-display text-base font-medium text-[#141619]">
            Aún no hay capturas resueltas
          </p>
          <p className="text-sm text-stone-500 mt-1 max-w-md mx-auto">
            Cada fotografía que analices con la cámara, la galería o la carpeta automática quedará registrada aquí.
          </p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center">
          <p className="text-sm text-stone-600">
            No hay capturas que coincidan con tu búsqueda o filtro actual.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map((item) => {
            const isSelected = activeId === item.id;
            return (
              <article
                key={item.id}
                className={`group rounded-2xl border bg-white overflow-hidden transition-colors flex flex-col justify-between ${
                  isSelected
                    ? "border-[#1D4ED8]"
                    : "border-stone-200 hover:border-stone-300"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="text-left cursor-pointer flex-1 flex flex-col"
                >
                  <div className="aspect-[4/3] w-full bg-stone-100 overflow-hidden border-b border-stone-100">
                    <img
                      src={item.thumbnailDataUrl}
                      alt={item.solution.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                    />
                  </div>
                  <div className="p-4 space-y-2 flex-1">
                    <div className="flex items-center gap-1.5 text-xs text-stone-500">
                      <span className="font-medium text-[#1D4ED8]">{item.solution.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeTime(item.createdAt)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {(item.durationMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-[#141619] line-clamp-1">
                      {item.solution.title}
                    </h3>
                    <p className="text-sm text-stone-600 line-clamp-2 leading-relaxed">
                      {item.solution.directAnswer}
                    </p>
                  </div>
                </button>

                <div className="px-4 py-2.5 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                  <span className="truncate max-w-[170px]">{item.sourceLabel}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="inline-flex items-center gap-1 font-medium text-[#141619] hover:text-[#1D4ED8] cursor-pointer py-1"
                    >
                      <span>Abrir</span>
                      <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Eliminar ${item.solution.title}`}
                      onClick={() => onDeleteItem(item.id)}
                      className="p-1.5 text-stone-400 hover:text-[#B91C1C] rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
