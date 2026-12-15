export interface PreparedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  thumbnailDataUrl: string;
  width: number;
  height: number;
  fileSizeBytes: number;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("No se pudo cargar la imagen seleccionada."));
    img.src = src;
  });
}

function resizeToDataUrl(
  img: HTMLImageElement,
  maxDimension: number,
  quality: number
): string {
  const scale = Math.min(1, maxDimension / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("El navegador no pudo procesar el lienzo de imagen.");
  }
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/jpeg", quality);
}

export async function prepareImageFromFile(file: File): Promise<PreparedImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const dataUrl = resizeToDataUrl(img, 1600, 0.88);
    const thumbnailDataUrl = resizeToDataUrl(img, 480, 0.72);
    const base64 = dataUrl.split(",")[1] ?? "";
    return {
      dataUrl,
      base64,
      mimeType: "image/jpeg",
      thumbnailDataUrl,
      width: img.naturalWidth,
      height: img.naturalHeight,
      fileSizeBytes: file.size,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareImageFromUrl(url: string): Promise<PreparedImage> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("No se pudo cargar la imagen de ejemplo.");
  }
  const blob = await response.blob();
  const file = new File([blob], "ejemplo.jpg", { type: blob.type || "image/jpeg" });
  return prepareImageFromFile(file);
}

export async function prepareImageFromVideo(video: HTMLVideoElement): Promise<PreparedImage> {
  const width = video.videoWidth || 1280;
  const height = video.videoHeight || 720;

  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1600 / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("No se pudo capturar el fotograma de la cámara.");
  }
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
  const thumbCanvas = document.createElement("canvas");
  const thumbScale = Math.min(1, 480 / Math.max(width, height));
  thumbCanvas.width = Math.round(width * thumbScale);
  thumbCanvas.height = Math.round(height * thumbScale);
  const thumbCtx = thumbCanvas.getContext("2d");
  thumbCtx?.drawImage(video, 0, 0, thumbCanvas.width, thumbCanvas.height);

  const thumbnailDataUrl = thumbCanvas.toDataURL("image/jpeg", 0.72);
  const base64 = dataUrl.split(",")[1] ?? "";

  return {
    dataUrl,
    base64,
    mimeType: "image/jpeg",
    thumbnailDataUrl,
    width,
    height,
    fileSizeBytes: Math.round((base64.length * 3) / 4),
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
