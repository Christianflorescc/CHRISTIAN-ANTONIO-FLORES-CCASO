export type SolveMode = "auto" | "math" | "translate" | "tech" | "summary";

export type InputSource = "upload" | "camera" | "watch";

export type SolutionCategory =
  | "Matemáticas"
  | "Traducción"
  | "Técnico y Código"
  | "Documento y Texto"
  | "Objeto y Escena"
  | "General";

export interface SolutionStep {
  heading: string;
  detail: string;
}

export interface SolveResult {
  title: string;
  category: SolutionCategory;
  directAnswer: string;
  steps: SolutionStep[];
  extractedText: string;
  tip: string;
}

export interface FollowUpMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
}

export interface CaptureHistoryItem {
  id: string;
  createdAt: number;
  sourceLabel: string;
  fileName: string;
  mode: SolveMode;
  durationMs: number;
  thumbnailDataUrl: string;
  mimeType: string;
  solution: SolveResult;
  followUps: FollowUpMessage[];
}

export interface SampleCapture {
  id: string;
  title: string;
  category: string;
  context: string;
  mode: SolveMode;
  imageUrl: string;
  promptHint: string;
}
