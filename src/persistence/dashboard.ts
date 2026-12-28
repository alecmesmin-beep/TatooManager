import { resultIds } from "../domain/entities";
import { summary } from "../domain/progression";
import { displayName } from "../domain/clients";
import { operations } from "../domain/entities";
import type Dexie from "dexie";
import { database, demoName } from "./database";
import { schemas, type Store, type Row } from "../domain/entities";
import type { Source } from "../domain/dashboard";
import { z } from "zod";

// Seuls les identifiants de photos du catalogue sont résolus.
const tables = [
  "settings",
  "device",
  "categories",
  "brands",
  "documents",
  "products",
  "lots",
  "movements",
  "orders",
  "orderLines",
  "receipts",
  "receiptLines",
  "finances",
  "sessions",
  "sessionAnnotations",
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
      receipts,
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
      rows(db, "receipts"),
      rows(db, "receiptLines"),
      rows(db, "finances"),
      rows(db, "sessions"),
      rows(db, "clients"),
      rows(db, "suppliers"),
    ]);
    // Les fiches archivées restent liées aux séances de l’historique.
    const reviews = new Map(
      (await rows(db, "sessionAnnotations")).map((a) => [a.id, a]),
    );
    const names = new Map(clients.map((c) => [c.id, displayName(c)]));
    const fixture =
      db.name === demoName
        ? await db
            .table<{
              key: string;
              products: string[];
              lots: string[];
              visits: Source["visits"];
              finances: Source["finances"];
            }>("device")
            .get("fixture")
        : undefined;
    if (fixture) {
      for (const rows of [products, lots]) {
        const ids = rows === products ? fixture.products : fixture.lots;
        const order = new Map(ids.map((id, i) => [id, i]));
        rows.sort(
          (a, b) =>
            (order.get(a.id) ?? ids.length) - (order.get(b.id) ?? ids.length),
        );
      }
    }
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
      receipts,
      receiptLines,
      finances: [...finances, ...(fixture?.finances ?? [])],
      clients: clients
        .filter((c) => !c.archivedAt)
        .map((c) => ({ id: c.id, alias: displayName(c) })),
      suppliers,
      visits: [
        ...(fixture?.visits ?? []).filter(
          (v) => !sessions.some((s) => s.id === v.id),
        ),
        ...sessions.flatMap((s) =>
          s.status === "FINAL"
            ? [
                {
                  id: s.id,
                  at: s.at,
                  type: s.type,
                  ...(s.type === "TATTOO" && {
                    subject: s.subject,
                    clientName: s.clientId ? names.get(s.clientId) : undefined,
                  }),
                  durationMinutes: s.durationMinutes,
                  cost: s.consumableCostCents,
                  name: summary(s).title,
                  picture: resultIds(s)[0] ?? s.photoIds[0],
                  skills: summary(s, reviews.get(s.id)).skills,
                  partial: s.proof?.partial,
                },
              ]
            : [],
        ),
      ],
    };
  });
}
