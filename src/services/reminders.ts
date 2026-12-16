import { z } from "zod";
import { frequency } from "../persistence/preferences";
export type Frequency = z.infer<typeof frequency>;
const time = z.int().nonnegative();
const historySchema = z.object({
  generated: time.optional(),
  sent: time.optional(),
  download: time.optional(),
  verified: time.optional(),
  source: time.optional(),
  revision: time.optional(),
});
export type History = z.infer<typeof historySchema>;
const key = "TatooManager:events";
export function history(): History {
  try {
    return historySchema.parse(JSON.parse(localStorage.getItem(key) ?? "{}"));
  } catch {
    return {};
  }
}
export function record(change: History) {
  const next = { ...history(), ...change };
  localStorage.setItem(key, JSON.stringify(next));
  return next;
}
export function nextReminder(freq: Frequency, source?: number) {
  if (freq === "Désactivée") return;
  if (!source) return 0;
  const date = new Date(source);
  if (freq === "Mensuelle") {
    const day = date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth() + 1);
    const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(last, day));
  } else
    date.setDate(
      date.getDate() +
        {
          Quotidienne: 1,
          "Tous les 3 jours": 3,
          Hebdomadaire: 7,
          "Tous les 15 jours": 15,
        }[freq],
    );
  return date.getTime();
}
