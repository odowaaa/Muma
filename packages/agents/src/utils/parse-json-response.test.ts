import { describe, expect, it } from "vitest";
import { parseJsonResponse } from "./parse-json-response";

describe("parseJsonResponse", () => {
  it("parses plain JSON", () => {
    expect(parseJsonResponse<{ a: number }>('{"a": 1}')).toEqual({ a: 1 });
  });

  it("parses JSON wrapped in a markdown code fence", () => {
    const text = 'Here you go:\n```json\n[{"a": 1}, {"a": 2}]\n```\nHope that helps!';
    expect(parseJsonResponse<{ a: number }[]>(text)).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it("parses JSON with leading/trailing prose and no fence", () => {
    const text = 'Sure, here is the array: [{"a": 1}] — let me know if you need more.';
    expect(parseJsonResponse<{ a: number }[]>(text)).toEqual([{ a: 1 }]);
  });

  it("throws a descriptive error when no JSON is present", () => {
    expect(() => parseJsonResponse("no json here at all")).toThrow(/Could not locate JSON/);
  });

  it("throws a descriptive error on malformed JSON", () => {
    expect(() => parseJsonResponse("{a: 1,}")).toThrow(/Failed to parse JSON/);
  });
});
