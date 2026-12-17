import type Dexie from "dexie";
import { applyCatalog, type Command } from "../domain/catalog";
import type { Source } from "../domain/dashboard";
import { invariant } from "../domain/ledger";
import { readDashboard } from "./dashboard";
import { StoreAccess } from "./store";

const keys = [
  "categories",
  "brands",
  "products",
  "lots",
  "movements",
  "photos",
] as const;
export async function commitCatalog(
  db: Dexie,
  expected: Source,
  command: Command,
) {
  // Préparer les octets avant la transaction pour éviter sa fermeture anticipée.
  const bytes = new Map<Blob, ArrayBuffer>();
  const entries =
    command.kind === "adjust"
      ? (command.lines ?? [])
      : command.kind === "save"
        ? [command.entry]
        : command.kind === "import"
          ? command.entries
          : [];
  for (const entry of entries)
    if (entry.photo) bytes.set(entry.photo, await entry.photo.arrayBuffer());
  return new StoreAccess(db).write(async () => {
    const current = await readDashboard(db);
    invariant(
      JSON.stringify(current.operations) ===
        JSON.stringify(expected.operations),
      "Données modifiées. Rouvrez l’écran.",
    );
    for (const key of keys)
      invariant(
        JSON.stringify(current[key]) === JSON.stringify(expected[key]),
        "Catalogue modifié. Rouvrez cet écran avant de valider.",
      );
    const next = applyCatalog(current, command);
    if (next.operations !== current.operations)
      await db
        .table("settings")
        .put({ key: "operations", value: next.operations });
    for (const name of keys) {
      const table = db.table(name === "photos" ? "documents" : name);
      const previous = new Map<string, unknown>(
        current[name].map((row) => [row.id, row]),
      );
      for (const row of next[name]) {
        if (!previous.has(row.id)) {
          if ("file" in row) {
            const file = bytes.get(row.file);
            invariant(file, "Photographie non disponible.");
            await table.add({ ...row, file });
          } else await table.add(row);
        } else if (previous.get(row.id) !== row) await table.put(row);
      }
    }
    for (const photo of current.photos)
      if (!next.photos.some((p) => p.id === photo.id))
        await db.table("documents").delete(photo.id);
    return readDashboard(db);
  });
}
