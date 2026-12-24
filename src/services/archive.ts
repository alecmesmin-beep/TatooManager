import { learningSchemas } from "../domain/entities";
import { demoName } from "../persistence/database";
import type Dexie from "dexie";
import { z } from "zod";
import { audit, stores, type RecordsByTable } from "../domain/audit";
import { invariant } from "../domain/ledger";
import { preference, revision, changed } from "../persistence/preferences";
import { limit, seal, unseal, utf8, validatePhrase } from "./crypto";

const metadataLimit = 8 * 1024 * 1024;
const portable = ["settings", ...stores] as const;
const settingsSchema = z
  .array(preference)
  .refine((rows) => new Set(rows.map((r) => r.key)).size === rows.length);
const descriptor = z.strictObject({
  size: z.int().positive(),
  type: z.string().regex(/^[\x20-\x7e]*$/),
  sha256: z.string().length(64),
  original: z.strictObject({ name: z.string(), modified: z.int() }).optional(),
});
const archiveVersion = { source: "0.10.0", schema: 11 } as const;
const contents = z.strictObject({
  created: z.iso.datetime(),
  settings: settingsSchema,
  tables: z.record(z.string(), z.array(z.unknown())),
});
const payload = z.discriminatedUnion("source", [
  contents.extend({ source: z.literal("0.9.0"), schema: z.literal(10) }),
  contents.extend({ source: z.literal("0.8.0"), schema: z.literal(9) }),
  contents.extend({ source: z.literal("0.7.1"), schema: z.literal(8) }),
  contents.extend({ source: z.literal("0.7.0"), schema: z.literal(7) }),
  contents.extend({ source: z.literal("0.6.1"), schema: z.literal(6) }),
  contents.extend({ source: z.literal("0.6.0"), schema: z.literal(5) }),
  contents.extend({ source: z.literal("0.5.0"), schema: z.literal(4) }),
  contents.extend({ source: z.literal("0.4.0"), schema: z.literal(4) }),
  contents.extend({ source: z.literal("0.3.1"), schema: z.literal(4) }),
  contents.extend({ source: z.literal("0.3.0"), schema: z.literal(3) }),
  contents.extend({
    source: z.literal(archiveVersion.source),
    schema: z.literal(archiveVersion.schema),
  }),
]);
const documentRow = z.object({ file: descriptor }).loose();
async function digest(blob: Blob) {
  const hash = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(hash), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export async function snapshot(db: Dexie) {
  return db.transaction("r", db.tables, async () => {
    const entries = await Promise.all(
      stores.map(async (k) => [k, await db.table(k).toArray()] as const),
    );
    return {
      tables: Object.fromEntries(entries) as RecordsByTable,
      settings: await db.table("settings").toArray(),
      revision: await revision(db),
    };
  });
}
export async function sizes(db: Dexie) {
  const { tables, settings } = await snapshot(db);
  const attachments = tables.documents.reduce((n, d) => n + d.file.size, 0);
  const records = utf8.encode(JSON.stringify({ tables, settings })).length;
  return { attachments, records };
}
export function archiveName(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `TatooManager_${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}.tmbak`;
}
export async function generate(
  db: Dexie,
  phrase: string,
  confirmation: string,
) {
  invariant(db.name !== demoName, "Export de démonstration interdit.");
  validatePhrase(phrase, confirmation);
  const current = await snapshot(db);
  const created = new Date();
  const data = audit(current.tables);
  const files: Blob[] = [];
  const documents = [];
  let bytes = 0;
  for (const { file, ...row } of data.documents) {
    bytes += file.size;
    invariant(bytes < limit, "Pièces jointes trop volumineuses.");
    files.push(file);
    documents.push({
      ...row,
      file: {
        size: file.size,
        type: file.type,
        sha256: await digest(file),
        original:
          file instanceof File
            ? { name: file.name, modified: file.lastModified }
            : undefined,
      },
    });
  }
  const meta = utf8.encode(
    JSON.stringify({
      ...archiveVersion,
      created: created.toISOString(),
      settings: settingsSchema.parse(current.settings),
      tables: { ...data, documents },
    }),
  );
  invariant(
    meta.length <= metadataLimit && meta.length + bytes + 54 <= limit,
    "Sauvegarde trop volumineuse.",
  );
  const size = new ArrayBuffer(4);
  new DataView(size).setUint32(0, meta.length);
  const plain = await new Blob([size, meta, ...files]).arrayBuffer();
  const blob = await seal(plain, phrase);
  return {
    file: new File([blob], archiveName(created), { type: blob.type }),
    revision: current.revision,
    created: created.getTime(),
  };
}
async function decode(file: Blob, phrase: string) {
  const bytes = await unseal(file, phrase);
  const length = new DataView(bytes).getUint32(0);
  let cursor = 4 + length;
  invariant(
    length <= metadataLimit && cursor <= bytes.byteLength,
    "Descriptif invalide.",
  );
  const meta = payload.parse(
    JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(
        new Uint8Array(bytes, 4, length),
      ),
    ),
  );
  if (meta.schema < 11) {
    for (const key of Object.keys(learningSchemas)) {
      invariant(!Object.hasOwn(meta.tables, key), "Table inattendue");
      meta.tables[key] = [];
    }
    for (const s of meta.tables.sessions ?? [])
      invariant(
        s &&
          typeof s === "object" &&
          !("practice" in s) &&
          !("proof" in s) &&
          !("updatedAt" in s) &&
          !("support" in s) &&
          (!("type" in s && s.type === "TRAINING") ||
            (!("title" in s) && !("revision" in s))),
        "Séance incompatible",
      );
  }
  if (meta.schema < 10) {
    invariant(!Object.hasOwn(meta.tables, "projects"), "Table inattendue");
    meta.tables.projects = [];
  }
  invariant(
    stores.every((k) => Object.hasOwn(meta.tables, k)),
    "Table manquante",
  );
  const documents = [];
  for (const raw of meta.tables.documents) {
    const { file: part, ...rest } = documentRow.parse(raw);
    invariant(cursor + part.size <= bytes.byteLength, "Pièce jointe tronquée.");
    const blob = new Blob([new Uint8Array(bytes, cursor, part.size)], {
      type: part.type,
    });
    invariant((await digest(blob)) === part.sha256, "Empreinte invalide.");
    documents.push({
      ...rest,
      file: part.original
        ? new File([blob], part.original.name, {
            type: blob.type,
            lastModified: part.original.modified,
          })
        : blob,
    });
    cursor += part.size;
  }
  invariant(cursor === bytes.byteLength, "Contenu inattendu.");
  const tables = audit({ ...meta.tables, documents });
  const counts = Object.fromEntries(stores.map((k) => [k, tables[k].length]));
  return {
    tables,
    settings: meta.settings,
    report: {
      created: meta.created,
      source: meta.source,
      counts,
      size: file.size,
    },
  };
}
export async function verify(file: Blob, phrase: string) {
  return (await decode(file, phrase)).report;
}
export async function prepareRestore(db: Dexie, file: Blob, phrase: string) {
  invariant(db.name !== demoName, "Restauration en démonstration interdite.");
  const before = await revision(db);
  const { tables, settings, report } = await decode(file, phrase);
  const documents = await Promise.all(
    tables.documents.map(async (row) =>
      row.kind === "PRODUCT_PHOTO" ||
      (row.kind === "PHOTO" &&
        row.originalType === row.file.type &&
        !(row.file instanceof File))
        ? { ...row, file: await row.file.arrayBuffer() }
        : row,
    ),
  );
  // Les lignes vérifiées restent privées et ne sont jamais fournies par la vue.
  return {
    report,
    async replace(confirmed: boolean) {
      invariant(confirmed, "Confirmation requise.");
      await db.transaction("rw", db.tables, async () => {
        invariant(
          (await revision(db)) === before,
          "Données modifiées depuis l’aperçu. Recommencez.",
        );
        for (const name of portable) {
          const table = db.table(name);
          await table.clear();
          await table.bulkAdd(
            name === "settings"
              ? settings
              : name === "documents"
                ? documents
                : tables[name],
          );
        }
        await changed(db);
      });
    },
  };
}
