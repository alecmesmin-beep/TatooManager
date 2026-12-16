import { it, expect } from "vitest";
import { readTheme } from "./theme";
it("conserve le choix explicite", () =>
  expect(readTheme("Sombre")).toBe("Sombre"));
it("suit le système si la préférence est invalide", () =>
  expect(readTheme({})).toBe("Système"));
