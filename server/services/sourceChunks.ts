export interface SourceTextChunk {
  ordinal: number;
  startOffset: number;
  endOffset: number;
  wordCount: number;
  text: string;
}

/**
 * Split source text at word boundaries without dropping or rewriting any characters.
 * Joining the returned text values always reproduces the original source exactly.
 */
export function chunkSourceText(text: string, targetWords = 4500): SourceTextChunk[] {
  if (!Number.isInteger(targetWords) || targetWords < 1) {
    throw new Error("targetWords must be a positive integer");
  }

  const words = Array.from(text.matchAll(/\S+/g));
  if (words.length === 0) return [];

  const chunks: SourceTextChunk[] = [];
  for (let wordStart = 0, ordinal = 0; wordStart < words.length; wordStart += targetWords, ordinal++) {
    const nextWord = words[Math.min(wordStart + targetWords, words.length)];
    const startOffset = ordinal === 0 ? 0 : words[wordStart].index!;
    const endOffset = nextWord?.index ?? text.length;
    chunks.push({
      ordinal,
      startOffset,
      endOffset,
      wordCount: Math.min(targetWords, words.length - wordStart),
      text: text.slice(startOffset, endOffset),
    });
  }

  return chunks;
}

export function parseJsonObject<T>(raw: string): T {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace < 0 || lastBrace <= firstBrace) throw new Error("model_returned_invalid_json");
    return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1)) as T;
  }
}
