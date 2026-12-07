import { describe, expect, test } from "bun:test";
import { hasPermission, isEditorialRole } from "./guards.ts";

describe("isEditorialRole", () => {
  test("only admin and editor are editorial", () => {
    expect(isEditorialRole("admin")).toBe(true);
    expect(isEditorialRole("editor")).toBe(true);
    expect(isEditorialRole("user")).toBe(false);
    expect(isEditorialRole(null)).toBe(false);
    expect(isEditorialRole(undefined)).toBe(false);
  });
});

describe("hasPermission", () => {
  test("admins may delete content, taxonomy, MCQs and media", () => {
    expect(hasPermission("admin", { content: ["delete"] })).toBe(true);
    expect(hasPermission("admin", { taxonomy: ["delete"] })).toBe(true);
    expect(hasPermission("admin", { mcq: ["delete"] })).toBe(true);
    expect(hasPermission("admin", { media: ["delete"] })).toBe(true);
  });

  test("editors may create and publish but not delete", () => {
    expect(hasPermission("editor", { content: ["create", "update", "publish"] })).toBe(true);
    expect(hasPermission("editor", { media: ["upload"] })).toBe(true);
    expect(hasPermission("editor", { content: ["delete"] })).toBe(false);
    expect(hasPermission("editor", { taxonomy: ["delete"] })).toBe(false);
    expect(hasPermission("editor", { mcq: ["delete"] })).toBe(false);
    expect(hasPermission("editor", { media: ["delete"] })).toBe(false);
  });

  test("unknown or missing roles have no permissions", () => {
    expect(hasPermission("user", { content: ["create"] })).toBe(false);
    expect(hasPermission(null, { content: ["create"] })).toBe(false);
  });
});
