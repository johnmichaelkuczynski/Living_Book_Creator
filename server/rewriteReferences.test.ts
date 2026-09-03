import assert from "node:assert/strict";
import fs from "node:fs/promises";
import express from "express";
import { parseRewriteReferences } from "./routes";

const app = express();
app.post("/parse", parseRewriteReferences, async (req, res) => {
  const files = (req.files || {}) as Record<string, Express.Multer.File[]>;
  try {
    res.json(Object.fromEntries(
      Object.entries(files).map(([field, uploaded]) => [
        field,
        uploaded.map(file => ({ name: file.originalname, type: file.mimetype })),
      ]),
    ));
  } finally {
    await Promise.all(
      Object.values(files).flat().map(file => fs.unlink(file.path).catch(() => {})),
    );
  }
});

const server = await new Promise<ReturnType<typeof app.listen>>(resolve => {
  const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
});

try {
  const address = server.address();
  assert(address && typeof address === "object");
  const endpoint = `http://127.0.0.1:${address.port}/parse`;
  const sampleText = "This is valid reference prose with enough content for multipart parser coverage.";

  const contentOnly = new FormData();
  contentOnly.append("instructions", "Use supporting evidence.");
  contentOnly.append("contentSource", new Blob([sampleText], { type: "text/plain" }), "source.txt");
  contentOnly.append("documentId", "1");
  contentOnly.append("selectedText", "Target");
  const contentOnlyResponse = await fetch(endpoint, { method: "POST", body: contentOnly });
  assert.equal(contentOnlyResponse.status, 200);
  assert.deepEqual(await contentOnlyResponse.json(), {
    contentSource: [{ name: "source.txt", type: "text/plain" }],
  });

  const styleAndContent = new FormData();
  styleAndContent.append("contentSource", new Blob([sampleText], { type: "text/plain" }), "source.txt");
  styleAndContent.append("selectedText", "Target");
  styleAndContent.append("styleSample", new Blob([sampleText], { type: "text/plain" }), "style.txt");
  styleAndContent.append("instructions", "Compare viewpoints in the source.");
  styleAndContent.append("documentId", "1");
  const combinedResponse = await fetch(endpoint, { method: "POST", body: styleAndContent });
  assert.equal(combinedResponse.status, 200);
  assert.deepEqual(await combinedResponse.json(), {
    contentSource: [{ name: "source.txt", type: "text/plain" }],
    styleSample: [{ name: "style.txt", type: "text/plain" }],
  });
} finally {
  await new Promise<void>((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
  });
}

console.log("rewrite reference multipart tests passed");