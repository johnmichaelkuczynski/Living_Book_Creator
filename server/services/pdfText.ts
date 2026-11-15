import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

export interface PdfText {
  text: string;
  numpages: number;
}

type PdfReader = (buffer: Buffer) => Promise<PdfText>;

export class PdfExtractionError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "PdfExtractionError";
  }
}

async function readLegacyPdf(buffer: Buffer): Promise<PdfText> {
  // The package root can execute a bundled test-file read in some ESM environments.
  const parse = require("pdf-parse/lib/pdf-parse.js") as PdfReader;
  return parse(buffer);
}

async function readModernPdf(buffer: Buffer): Promise<PdfText> {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = getDocument({
    data: new Uint8Array(buffer),
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: true,
  });
  try {
    const document = await task.promise;
    const pages: string[] = [];
    for (let index = 1; index <= document.numPages; index++) {
      const page = await document.getPage(index);
      try {
        const content = await page.getTextContent();
        pages.push(content.items.map(item =>
          "str" in item ? `${item.str}${item.hasEOL ? "\n" : " "}` : "",
        ).join(""));
      } finally {
        page.cleanup();
      }
    }
    return { text: pages.join("\n\n"), numpages: document.numPages };
  } finally {
    await task.destroy();
  }
}

export async function extractPdfText(
  buffer: Buffer,
  readers: Partial<{ primary: PdfReader; fallback: PdfReader }> = {},
): Promise<PdfText> {
  const failures: unknown[] = [];
  let emptyText = false;
  const candidates = [readers.primary ?? readLegacyPdf, readers.fallback ?? readModernPdf];
  for (let index = 0; index < candidates.length; index++) {
    const reader = candidates[index];
    try {
      const result = await reader(buffer);
      if (result.text?.trim()) return result;
      // Do not diagnose an image-only PDF just because the older reader was empty.
      if (index === 1) emptyText = true;
      console.warn(`PDF reader ${index + 1} returned no readable text.`);
    } catch (error) {
      failures.push(error);
      console.error(`PDF reader ${index + 1} failed:`, error);
    }
  }
  if (failures.some(error => error instanceof Error &&
    (error.name === "PasswordException" || /password/i.test(error.message)))) {
    throw new PdfExtractionError(
      "PDF_PASSWORD_REQUIRED",
      "This PDF requires a password. Upload an unlocked copy. It has not been added as a document.",
    );
  }
  if (emptyText) {
    throw new PdfExtractionError(
      "PDF_NO_TEXT",
      "No selectable text was found in this PDF. Scanned or image-only pages require OCR (text recognition) before upload. It has not been added as a document.",
    );
  }
  throw new PdfExtractionError(
    "PDF_EXTRACTION_FAILED",
    "Both PDF readers failed to extract this file. It has not been added as a document. Try exporting a new PDF with selectable text, or upload a Word or text version.",
  );
}
