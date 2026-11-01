import assert from "node:assert/strict";
import { chunkSourceText, parseJsonObject } from "./sourceChunks";

const source = "  alpha beta\ngamma   delta epsilon zeta\neta theta  ";
const chunks = chunkSourceText(source, 3);

assert.equal(chunks.length, 3);
assert.equal(chunks.map((chunk) => chunk.text).join(""), source);
assert.deepEqual(chunks.map((chunk) => chunk.wordCount), [3, 3, 2]);
assert.equal(chunks[0].startOffset, 0);
assert.equal(chunks.at(-1)?.endOffset, source.length);
assert.throws(() => chunkSourceText(source, 0), /positive integer/);
assert.deepEqual(chunkSourceText(" \n\t "), []);
assert.deepEqual(parseJsonObject<{ ok: boolean }>('```json\n{"ok":true}\n```'), { ok: true });

console.log("source chunk coverage tests passed");
