const TESSERACT_ESM_URL =
  "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.esm.min.js";
const TESSERACT_UMD_URL =
  "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js";

export interface TesseractWorker {
  setParameters: (params: Record<string, any>) => Promise<any>;
  recognize: (image: string | File) => Promise<{ data: any }>;
  terminate: () => Promise<any>;
}

export interface TesseractModule {
  createWorker: (langs?: string | string[], oem?: number, options?: Record<string, any>) => Promise<TesseractWorker>;
  PSM: {
    OSD_ONLY: string | number;
    AUTO_OSD: string | number;
    AUTO_ONLY: string | number;
    AUTO: string | number;
    SINGLE_COLUMN: string | number;
    SINGLE_BLOCK_VERT_TEXT: string | number;
    SINGLE_BLOCK: string | number;
    SINGLE_LINE: string | number;
    SINGLE_WORD: string | number;
    CIRCLE_WORD: string | number;
    SINGLE_CHAR: string | number;
    SPARSE_TEXT: string | number;
    SPARSE_TEXT_OSD: string | number;
    RAW_LINE: string | number;
  };
}

let cachedModule: TesseractModule | null = null;
let loadingPromise: Promise<TesseractModule> | null = null;

function loadScriptFallback(): Promise<TesseractModule> {
  return new Promise((resolve, reject) => {
    const win = window as any;
    if (win.Tesseract?.createWorker) {
      resolve(win.Tesseract);
      return;
    }

    const existing = document.querySelector(
      `script[data-tesseract-cdn="true"]`
    ) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => {
        if (win.Tesseract?.createWorker) resolve(win.Tesseract);
        else reject(new Error("Tesseract CDN failed to initialize."));
      });
      existing.addEventListener("error", () =>
        reject(new Error("Failed to load Tesseract script from CDN."))
      );
      return;
    }

    const script = document.createElement("script");
    script.src = TESSERACT_UMD_URL;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.dataset.tesseractCdn = "true";
    script.onload = () => {
      if (win.Tesseract?.createWorker) {
        resolve(win.Tesseract);
      } else {
        reject(new Error("Tesseract CDN script loaded without global export."));
      }
    };
    script.onerror = () => {
      reject(new Error("Failed to load Tesseract OCR from CDN."));
    };
    document.head.appendChild(script);
  });
}

export async function loadTesseract(): Promise<TesseractModule> {
  if (cachedModule) return cachedModule;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      const mod = await import(/* @vite-ignore */ TESSERACT_ESM_URL);
      const tesseract = (mod?.default || mod) as TesseractModule;
      if (tesseract?.createWorker) {
        cachedModule = tesseract;
        return tesseract;
      }
    } catch {
      // Fallback to classic script tag if cross-origin dynamic ESM import is restricted
    }

    const umd = await loadScriptFallback();
    cachedModule = umd;
    return umd;
  })().catch((err) => {
    loadingPromise = null;
    throw err;
  });

  return loadingPromise;
}
