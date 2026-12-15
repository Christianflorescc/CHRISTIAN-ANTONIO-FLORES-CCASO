import type { SampleCapture } from "../types";

export const SAMPLE_CAPTURES: SampleCapture[] = [
  {
    id: "math-notebook",
    title: "Ecuación cuadrática e integral en cuaderno",
    category: "Matemáticas",
    context: "Cálculo manuscrito",
    mode: "math",
    imageUrl: "/src/assets/images/sample_math_notebook_1797352408143.jpg",
    promptHint: "Verifica si el procedimiento del cuaderno es correcto y explica cada paso.",
  },
  {
    id: "kyoto-menu",
    title: "Menú de cafetería japonesa en madera",
    category: "Traducción",
    context: "Letrero exterior",
    mode: "translate",
    imageUrl: "/src/assets/images/sample_tokyo_sign_1797352410418.jpg",
    promptHint: "Traduce todos los productos del menú y sus precios al español.",
  },
  {
    id: "arduino-circuit",
    title: "Circuito Arduino Uno con protoboard y esquema",
    category: "Técnico y Código",
    context: "Mesa de electrónica",
    mode: "tech",
    imageUrl: "/src/assets/images/sample_circuit_diagram_1797352409260.jpg",
    promptHint: "Explica qué hace este circuito, qué pines usa y si las conexiones coinciden con el esquema.",
  },
];
