import React from "react";
import { Upload } from "lucide-react";

interface TopBarProps {
  onPickFile: () => void;
  onSelectAutoMode: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onPickFile, onSelectAutoMode }) => {
  return (
    <header className="sticky top-0 z-30 h-14 bg-[#F7F7F5]/95 backdrop-blur-md border-b border-stone-200">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
        <a
          href="#capturar"
          className="font-display text-lg font-bold tracking-tight text-[#141619] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8] rounded"
        >
          Captura y Resuelve
        </a>

        <nav
          aria-label="Navegación principal"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600"
        >
          <a
            href="#capturar"
            className="hover:text-[#141619] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Capturar
          </a>
          <a
            href="#capturar"
            onClick={() => onSelectAutoMode()}
            className="hover:text-[#141619] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Modo automático
          </a>
          <a
            href="#ejemplos"
            className="hover:text-[#141619] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Ejemplos
          </a>
          <a
            href="#historial"
            className="hover:text-[#141619] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Historial
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onPickFile}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg bg-[#1D4ED8] text-white text-sm font-medium hover:bg-[#1E40AF] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Subir foto</span>
          </button>
        </div>
      </div>
    </header>
  );
};
