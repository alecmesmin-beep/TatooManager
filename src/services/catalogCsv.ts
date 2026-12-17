import Papa from "papaparse";
import { type Entry, normalize, applyCatalog } from "../domain/catalog";
import { fields, draft, entryFor, type Draft } from "../domain/productForm";
import type { Source } from "../domain/dashboard";
import { invariant } from "../domain/ledger";
export function csv(rows: (string | number)[][]) {
  return (
    "\uFEFF" +
    Papa.unparse(rows, { delimiter: ";", escapeFormulae: /^[=+@\-\t\r\n]/ })
  );
}
export function exportCatalog(source: Source, demo: boolean) {
  return csv([
    ["origine", ...fields],
    ...source.products
      .filter((p) => !p.archivedAt)
      .map((p) => {
        const record = draft(source, p);
        return [demo ? "DEMO" : "LOCAL", ...fields.map((k) => record[k])];
      }),
  ]);
}
export function preview(text: string, source: Source, demo: boolean) {
  invariant(
    text.length <= 2 * 1024 * 1024 &&
      !text.includes("\0") &&
      !text.includes("\uFFFD"),
    "CSV UTF-8 requis, 2 Mio maximum.",
  );
  const parsed = Papa.parse<string[]>(text, {
    skipEmptyLines: "greedy",
    delimitersToGuess: [";", ",", "\t"],
    preview: 1002,
  });
  invariant(
    !parsed.errors.length &&
      parsed.data.length > 1 &&
      parsed.data.length <= 1001,
    "Format CSV invalide ou plus de 1 000 produits.",
  );
  const [head, ...rows] = parsed.data;
  const headers = head.map(normalize);
  const allowed: string[] = [...fields, "origine"];
  invariant(
    headers.every((h) => allowed.includes(h)) &&
      new Set(headers).size === headers.length &&
      ["reference", "nom", "categorie"].every((k) => headers.includes(k)),
    "Colonnes inconnues, répétées ou absentes. Utilisez le modèle.",
  );
  const seen = new Set(source.products.map((p) => p.reference.toUpperCase()));
  const errors: string[] = [],
    entries: Entry[] = [];
  rows.forEach((row, i) => {
    try {
      invariant(row.length === headers.length, "Nombre de colonnes invalide.");
      const d: Partial<Draft> & { origine?: string } = Object.fromEntries(
        headers.map((h, j) => [h, row[j].trim().replace(/^'(?=[=+@-])/, "")]),
      );
      invariant(
        !d.origine || d.origine === (demo ? "DEMO" : "LOCAL"),
        "Fichier réservé à son mode d’origine (démo ou local).",
      );
      const entry = entryFor(source, d);
      invariant(
        !seen.has(entry.product.reference.toUpperCase()),
        "Référence en double.",
      );
      applyCatalog(source, { kind: "save", entry, edit: false });
      seen.add(entry.product.reference.toUpperCase());
      entries.push(entry);
    } catch (e) {
      errors.push(
        "Ligne " +
          (i + 2) +
          " · " +
          (e instanceof Error && e.name === "Error"
            ? e.message
            : "Valeur invalide."),
      );
    }
  });
  return { entries, errors };
}
export function download(text: string, name: string) {
  const url = URL.createObjectURL(
    new Blob([text], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
