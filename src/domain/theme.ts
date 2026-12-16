import { z } from "zod";
export const theme = z.enum(["Système", "Clair", "Sombre"]);
export type Theme = z.infer<typeof theme>;
export function readTheme(value: unknown): Theme {
  return theme.catch("Système").parse(value);
}
