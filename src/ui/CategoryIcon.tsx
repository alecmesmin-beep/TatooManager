import type { Category } from "../domain/catalog";
// Dessins au trait sur une grille 56 × 56, indépendants des photos du catalogue.
const shapes = {
  Cartouches:
    "M7 49l8-15 6-5 6 6-5 6-15 8 11-11m-2-4 6 6m-2-12 13-13 8 8-13 13zM31 17l8 8M28 20l8 8M23 25l8 8m3-20 4-4 9 9-4 4zM40 11l6-6q4-3 5 3l-6 7M7 49l-3 3",
  Encres:
    "M19 23h18q4 0 4 5v17q0 4-4 4H19q-4 0-4-4V28q0-5 4-5zM19 23v-6q0-2 2-2h14q2 0 2 2v6M25 15l1-10q2-4 4 0l1 10M17 28h22M19 31v12M22 18v4m4-4v4m4-4v4m4-4v4",
  Hygiène:
    "M18 20h20q5 1 5 7v19q0 4-4 4H17q-4 0-4-4V27q0-6 5-7zM21 20v-6h14v6m-9-6V8h4v6M17 8V5h22l5 4-2 2-4-3zM28 28v14m-7-7h14M17 27v18",
  Protections:
    "M9 39l7-12-1-12q1-5 4 0l2 8L32 6q4-4 4 1l-9 16L41 6q5-2 3 3L31 26l15-14q5-1 2 4L35 30l11-8q5-1 2 4L34 40l-9 4-3 6zM8 40l14 11-3 3L5 43zM23 42l7-9M19 38l4-7",
  Transfert:
    "M6 39L20 9q4-6 12 4L18 44Q14 53 7 47q-4-4 0-8t10 3q-2 6-6 3t2-4M32 13h20L37 45H18M29 36l10-17m-6 11q-5-3-3-8 5-1 5 5m0-2q3-11 7-6 3 5-7 6m-3 6q10-8 10-1-2 6-10 1",
  Entraînement:
    "M3 22 28 11l25 11-25 11zM12 27v12q15 9 32 0V27M49 24v13m-2 1h4l2 8h-8z",
  Accessoires:
    "M8 17l20-10 20 10v23L28 50 8 40zM8 17l20 10 20-10M28 27v23M18 12l20 10",
};
export function CategoryIcon({ icon }: Pick<Category, "icon">) {
  return (
    <svg
      viewBox="0 0 56 56"
      className="engraved-icon"
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={shapes[icon ?? "Accessoires"]} />
    </svg>
  );
}
