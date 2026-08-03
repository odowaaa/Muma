/**
 * LLMs frequently wrap JSON responses in markdown code fences or add a
 * sentence before/after despite instructions not to. This extracts and
 * parses the first well-formed JSON object/array in the text.
 */
export function parseJsonResponse<T>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced?.[1] ?? text;

  const trimmed = candidate.trim();
  const start = trimmed.search(/[[{]/);
  const end = Math.max(trimmed.lastIndexOf("}"), trimmed.lastIndexOf("]"));

  if (start === -1 || end === -1 || end < start) {
    throw new Error(`Could not locate JSON in LLM response: ${text.slice(0, 200)}`);
  }

  const jsonSlice = trimmed.slice(start, end + 1);
  try {
    return JSON.parse(jsonSlice) as T;
  } catch (error) {
    throw new Error(
      `Failed to parse JSON from LLM response: ${(error as Error).message}\nRaw: ${jsonSlice.slice(0, 500)}`,
    );
  }
}
