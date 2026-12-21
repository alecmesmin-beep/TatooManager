import { operations } from "../domain/entities";
import type Dexie from "dexie";
import { database } from "./database";
import { schemas, type Store, type Row } from "../domain/entities";
import type { Source } from "../domain/dashboard";
import { z } from "zod";

// Seuls les identifiants de photos du catalogue sont résolus.
const tables = [
  "settings",
  "categories",
  "brands",
  "documents",
  "products",
  "lots",
  "movements",
  "orders",
  "orderLines",
  "receiptLines",
  "finances",
  "sessions",
  "clients",
  "suppliers",
] as const;
async function rows<K extends Store>(db: Dexie, name: K) {
  return z
    .array(schemas[name])
    .parse(await db.table(name).toArray()) as Row<K>[];
}
export function readDashboard(db = database): Promise<Source> {
  return db.transaction("r", [...tables], async () => {
    const [
      products,
      lots,
      movements,
      orders,
      orderLines,
      receiptLines,
      finances,
      sessions,
      clients,
      suppliers,
    ] = await Promise.all([
      rows(db, "products"),
      rows(db, "lots"),
      rows(db, "movements"),
      rows(db, "orders"),
      rows(db, "orderLines"),
      rows(db, "receiptLines"),
      rows(db, "finances"),
      rows(db, "sessions"),
      rows(db, "clients"),
      rows(db, "suppliers"),
    ]);
    const categories = await rows(db, "categories"),
      brands = await rows(db, "brands");
    const keys = [
      ...new Set(
        [...products, ...movements].flatMap((p) =>
          p.photoId ? [p.photoId] : [],
        ),
      ),
    ];
    const photos = z
      .array(schemas.documents)
      .parse(await db.table("documents").bulkGet(keys));
    if (photos.some((p) => p.kind !== "PRODUCT_PHOTO"))
      throw new Error("Image produit invalide");
    return {
      operations: operations
        .optional()
        .parse((await db.table("settings").get("operations"))?.value),
      categories,
      brands,
      photos,
      products,
      lots,
      movements,
      orders,
      orderLines,
      receiptLines,
      finances,
      clients: clients
        .filter((c) => !c.archivedAt)
        .map(({ alias }) => ({ alias })),
      suppliers: suppliers
        .filter((s) => !s.archivedAt)
        .map(({ name }) => ({ name })),
      visits: sessions.flatMap((s) =>
        s.status === "FINAL"
          ? [
              {
                id: s.id,
                at: s.at,
                type: s.type,
                durationMinutes: s.durationMinutes,
                cost: s.consumableCostCents,
                skills: s.type === "TRAINING" ? s.skills : [],
                name:
                  s.techniques[0] ??
                  (s.type === "TRAINING"
                    ? (s.goals[0] ?? "Entraînement")
                    : s.placement),
              },
            ]
          : [],
      ),
    };
  });
}
