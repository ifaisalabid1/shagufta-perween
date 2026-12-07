import { describe, expect, test } from "bun:test";
import * as v from "valibot";
import { isSafeInternalPath, redirectInputSchema } from "./seo.ts";

describe("isSafeInternalPath", () => {
  test.each(["/", "/cbse/class-10", "/a/b?utm_source=x", "/notes#top"])("accepts %s", (path) => {
    expect(isSafeInternalPath(path)).toBe(true);
  });

  test.each([
    "//evil.example",
    "/\\evil.example",
    "/\\/evil.example",
    "https://evil.example",
    "javascript:alert(1)",
    "relative/path",
    "/with space",
    "/tab\there",
    "/new\nline"
  ])("rejects %j", (path) => {
    expect(isSafeInternalPath(path)).toBe(false);
  });

  test("every accepted path resolves on the same origin", () => {
    for (const path of ["/", "/a", "/a/b?c=d"]) {
      expect(new URL(path, "https://site.test").origin).toBe("https://site.test");
    }
  });
});

describe("redirectInputSchema", () => {
  test("accepts a valid internal redirect and defaults to 301", () => {
    const result = v.safeParse(redirectInputSchema, { fromPath: "/old", toPath: "/new" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.output.statusCode).toBe(301);
  });

  test("rejects backslash open-redirect targets", () => {
    expect(
      v.safeParse(redirectInputSchema, { fromPath: "/old", toPath: "/\\evil.example" }).success
    ).toBe(false);
  });

  test("rejects identical source and target", () => {
    expect(v.safeParse(redirectInputSchema, { fromPath: "/same", toPath: "/same" }).success).toBe(
      false
    );
  });
});
