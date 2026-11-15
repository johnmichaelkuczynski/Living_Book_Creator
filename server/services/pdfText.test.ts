import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { extractPdfText, PdfExtractionError } from "./pdfText";
import { extractTextFromDocument } from "./documentProcessor";

function makePdf(pages: string[]): Buffer {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ")}] >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  for (const text of pages) {
    const escaped = text.replace(/[\\()]/g, "\\$&");
    const stream = text ? `BT /F1 12 Tf 72 720 Td (${escaped}) Tj ET` : "";
    const contentId = objects.length + 2;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`);
    objects.push(`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`);
  }
  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xref = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets.slice(1).map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf);
}

const pdf = makePdf(["I", "Final chapter: A < B & C > D."]);
let fallbackCalls = 0;
const primary = await extractPdfText(pdf, {
  primary: async () => ({ text: "Original extraction", numpages: 2 }),
  fallback: async () => { fallbackCalls++; throw new Error("Not expected"); },
});
assert.equal(primary.text, "Original extraction");
assert.equal(fallbackCalls, 0);

// Exercise the real modern reader, not a mock fallback, across every page.
const recovered = await extractPdfText(pdf, {
  primary: async () => { throw new Error("Simulated legacy parser failure"); },
});
assert.equal(recovered.numpages, 2);
assert.match(recovered.text, /\bI\b/);
assert.match(recovered.text, /Final chapter: A < B & C > D\./);
const emptyRecovered = await extractPdfText(pdf, {
  primary: async () => ({ text: " ", numpages: 2 }),
});
assert.match(emptyRecovered.text, /Final chapter/);

const password = Object.assign(new Error("A password is needed"), { name: "PasswordException" });
await assert.rejects(extractPdfText(pdf, {
  primary: async () => { throw password; },
  fallback: async () => { throw password; },
}), (error: unknown) => error instanceof PdfExtractionError && error.code === "PDF_PASSWORD_REQUIRED");
await assert.rejects(extractPdfText(makePdf([""])), (error: unknown) =>
  error instanceof PdfExtractionError && error.code === "PDF_NO_TEXT");
await assert.rejects(extractPdfText(pdf, {
  primary: async () => ({ text: "", numpages: 2 }),
  fallback: async () => { throw new Error("Reader failure, not evidence of scanned pages"); },
}), (error: unknown) => error instanceof PdfExtractionError && error.code === "PDF_EXTRACTION_FAILED");

const directory = await fs.mkdtemp(path.join(os.tmpdir(), "pdf-regression-"));
try {
  const valid = path.join(directory, "valid.pdf");
  const invalid = path.join(directory, "invalid.pdf");
  await fs.writeFile(valid, pdf);
  await fs.writeFile(invalid, "%PDF-1.4\nnot a readable document");
  const html = await extractTextFromDocument(valid, "application/pdf");
  assert.match(html, />I</, "Short source fragments must not be dropped");
  assert.match(html, /A &lt; B &amp; C &gt; D/);
  assert.doesNotMatch(html, /PDF Processing Error:/);
  await assert.rejects(extractTextFromDocument(invalid, "application/pdf"),
    (error: unknown) => error instanceof PdfExtractionError && error.code === "PDF_EXTRACTION_FAILED");
  const urlIndex = process.argv.indexOf("--base-url");
  if (urlIndex >= 0) {
    const baseUrl = process.argv[urlIndex + 1];
    const rejectedForm = new FormData();
    rejectedForm.append("file", new Blob([await fs.readFile(invalid)], { type: "application/pdf" }), "invalid.pdf");
    const rejected = await fetch(`${baseUrl}/api/upload`, { method: "POST", body: rejectedForm });
    assert.equal(rejected.status, 422);
    const failure = await rejected.json() as { code: string; id?: number; content?: string };
    assert.equal(failure.code, "PDF_EXTRACTION_FAILED");
    assert.equal(failure.id, undefined);
    assert.equal(failure.content, undefined);

    const acceptedForm = new FormData();
    acceptedForm.append("file", new Blob([pdf], { type: "application/pdf" }), "valid.pdf");
    const accepted = await fetch(`${baseUrl}/api/upload`, { method: "POST", body: acceptedForm });
    assert.equal(accepted.status, 200);
    const document = await accepted.json() as { content: string };
    assert.match(document.content, /Final chapter/);
    assert.doesNotMatch(document.content, /PDF Processing Error:/);
    console.log("Live upload checks passed: invalid PDF rejected without document content; valid PDF extracted.");
  }
} finally {
  await fs.rm(directory, { recursive: true, force: true });
}
console.log("PDF regression tests passed: real fallback, complete pages, empty/password/invalid errors, safe HTML, no error-as-content.");
