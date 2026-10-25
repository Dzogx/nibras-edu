import { describe, expect, it } from "vitest";
import { isDeclaredContentLengthOverLimit } from "./request-body-limit";

describe("isDeclaredContentLengthOverLimit", () => {
  it("rejects declared bodies over the limit before parsing", () => {
    const headers = new Headers({ "content-length": "2065536" });
    expect(isDeclaredContentLengthOverLimit(headers, 2_065_536)).toBe(false);
    expect(isDeclaredContentLengthOverLimit(headers, 2_000_000)).toBe(true);
  });

  it("leaves absent or malformed lengths to the runtime", () => {
    expect(isDeclaredContentLengthOverLimit(new Headers(), 100)).toBe(false);
    expect(
      isDeclaredContentLengthOverLimit(new Headers({ "content-length": "unknown" }), 100),
    ).toBe(false);
  });
});
