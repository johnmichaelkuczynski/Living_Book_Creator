import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chapterSource, identifyChapters, summarizeChapter } from "./chapterService";
import type { chat } from "./openai";

const noModel: typeof chat = async () => { throw new Error("Headed documents must not require model detection"); };
const text = "A book\n\nContents\nChapter 1 First\nChapter 2 Last\n\nChapter 1 First\n" +
  "First actual chapter. ".repeat(100) + "\nChapter 2 Last\n" + "Final actual chapter. ".repeat(100);
const map = await identifyChapters(text, noModel);
assert.equal(map.method, "headings");
assert.equal(map.chapters.length, 3);
assert.equal(map.chapters[0].kind, "front-matter");
assert.equal(map.chapters[1].startOffset, text.lastIndexOf("Chapter 1"));
assert.equal(map.chapters.map(item => text.slice(item.startOffset, item.endOffset)).join(""), text);
assert.equal(map.chapters[2].endOffset, text.length);

const html = "<h1>Introduction</h1><p>First &amp; important.</p><h2>Final Argument</h2><p>The ending&#33;</p>";
const htmlMap = await identifyChapters(html, noModel);
assert.equal(htmlMap.chapters.length, 2);
assert.ok(chapterSource(html).slice(htmlMap.chapters[1].startOffset).includes("The ending!"));

const realSource = await readFile("attached_assets/Theoretical_Knowledge___Inductive_Inference_1793514889667.txt", "utf8");
const realMap = await identifyChapters(realSource, noModel);
assert.equal(realMap.chapters.filter(item => item.kind === "chapter").length, 8);
const normalizedRealSource = chapterSource(realSource);
assert.equal(realMap.chapters.map(item => normalizedRealSource.slice(item.startOffset, item.endOffset)).join(""), normalizedRealSource);
console.log("Real-source chapters:", realMap.chapters.map(item => `${item.title.slice(0, 65)} (${item.wordCount})`).join("; "));

const unheaded = "A specific opening claim. Its reason follows.\n\nA different final subject. Its concluding consequence follows.";
let inferredInput = "";
const inferredCompletion: typeof chat = async (_system, prompt) => {
  const marker = "ORDERED SOURCE PASSAGES:\n";
  const units = JSON.parse(prompt.slice(prompt.indexOf(marker) + marker.length)) as { id: string; text: string }[];
  inferredInput += units.map(item => item.text).join("");
  return JSON.stringify({ boundaries: [
    { startId: units.find(item => item.text.trim())!.id, title: "Opening argument" },
    { startId: units.find(item => item.text.startsWith("A different"))!.id, title: "Concluding argument" },
  ] });
};
const inferredMap = await identifyChapters(unheaded, inferredCompletion);
assert.equal(inferredMap.method, "inferred");
assert.equal(inferredInput, unheaded);
assert.equal(inferredMap.chapters.length, 2);
assert.equal(inferredMap.chapters.map(item => unheaded.slice(item.startOffset, item.endOffset)).join(""), unheaded);
const whitespaceMap = await identifyChapters(`\n\n${unheaded}`, inferredCompletion);
assert.equal(whitespaceMap.chapters.length, 2);
assert.ok(whitespaceMap.chapters.every(item => item.wordCount > 0), "Leading whitespace must not create an empty inferred section");

const longText = "Chapter 1 Extended argument\n" + Array.from({ length: 4500 }, (_, index) => `source_word_${index}`).join(" ");
const longMap = await identifyChapters(longText, noModel);
const forwarded: string[] = [];
const summaryCompletion: typeof chat = async (_system, prompt) => {
  const source = JSON.parse(prompt.split("COMPLETE SOURCE PART:\n")[1]) as string;
  forwarded.push(source);
  return JSON.stringify({
    heading: "The actual argument",
    centralClaim: "The author draws a specific conclusion from the earlier reasons.",
    summary: "A particular claim is supported by a particular reason. ".repeat(25),
  });
};
const result = await summarizeChapter(longText, longMap.sourceHash, longMap.chapters[0], summaryCompletion);
assert.equal(forwarded.join(""), longText);
assert.equal(result.segmentsProcessed, 3);
await assert.rejects(summarizeChapter(longText + " changed", longMap.sourceHash, longMap.chapters[0], noModel), /document changed/);
await assert.rejects(summarizeChapter(longText, longMap.sourceHash, { ...longMap.chapters[0], endOffset: 50 }, noModel), /Invalid chapter selection/);
let failureCalls = 0;
const laterFailure: typeof chat = async (system, prompt, options) => {
  if (prompt.includes("part 2 of")) { failureCalls++; return "{}"; }
  return summaryCompletion(system, prompt, options);
};
await assert.rejects(summarizeChapter(longText, longMap.sourceHash, longMap.chapters[0], laterFailure), /could not complete source part 2/);
assert.equal(failureCalls, 2);
console.log("Chapter boundary, whole-source, selected-summary, stale-selection and later-failure checks passed");
