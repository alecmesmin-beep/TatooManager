import { z } from "zod";
export const cards = [
  "stocks",
  "alertes",
  "seances",
  "finances",
  "progression",
  "sauvegardes",
] as const;
export type Card = (typeof cards)[number];
export const titles: Record<Card, string> = {
  stocks: "État des stocks",
  alertes: "À traiter",
  seances: "Dernières séances",
  finances: "Finances",
  progression: "Progression",
  sauvegardes: "Sauvegardes",
};
export const actions = [
  "tattoo",
  "training",
  "product",
  "add",
  "remove",
  "receive",
  "nouvelle",
  "client",
  "expense",
  "income",
  "scan",
] as const;
export type Action = (typeof actions)[number];
const distinct = (items: string[]) => new Set(items).size === items.length;
export const layout = z.strictObject({
  name: z.string().max(30),
  studio: z.string().max(60),
  order: z.array(z.enum(cards)).length(cards.length).refine(distinct),
  hidden: z.array(z.enum(cards)).max(cards.length).refine(distinct),
  favorites: z.array(z.enum(actions)).max(actions.length).refine(distinct),
  mask: z.boolean(),
});
export type Layout = z.infer<typeof layout>;
export const defaults: Layout = {
  name: "Alec",
  studio: "",
  order: [...cards],
  hidden: [],
  favorites: [],
  mask: false,
};
