import { changed } from "./preferences";
import Dexie from "dexie";
import { id, schemas, type Row, type Store } from "../domain/entities";
import { invariant } from "../domain/ledger";

export type Archivable = {
  [K in Store]: "archivedAt" extends keyof Row<K> ? K : never;
}[Store];

// Helpers internes. Les méthodes publiques des repositories délimitent les transactions.
export class StoreAccess {
  constructor(readonly db: Dexie) {}
  private table<K extends Store>(name: K) {
    return this.db.table<Row<K>, string>(name);
  }
  private validate<K extends Store>(name: K, raw: unknown): Row<K> {
    return schemas[name].parse(raw) as Row<K>;
  }
  async get<K extends Store>(name: K, key: string): Promise<Row<K>> {
    const row = await this.table(name).get(id.parse(key));
    invariant(row, `Référence absente dans ${name}`);
    return this.validate(name, row);
  }
  async active<K extends Archivable>(name: K, key: string) {
    const row = await this.get(name, key);
    invariant(!row.archivedAt, `Élément archivé dans ${name}`);
    return row;
  }
  async list<K extends Store>(
    name: K,
    index?: string,
    key?: string,
  ): Promise<Row<K>[]> {
    const table = this.table(name);
    const result =
      index && key !== undefined
        ? await table.where(index).equals(key).toArray()
        : await table.toArray();
    return result.map((row) => this.validate(name, row));
  }
  async add<K extends Store>(name: K, row: Row<K>) {
    const validated = this.validate(name, row);
    if (name === "documents") {
      const doc = validated as Row<"documents">;
      if (
        doc.kind === "PHOTO" &&
        doc.originalType === doc.file.type &&
        !(doc.file instanceof File)
      ) {
        const file = await Dexie.waitFor(doc.file.arrayBuffer());
        return this.db
          .table("documents")
          .add({ ...doc, file }) as Promise<string>;
      }
    }
    return this.table(name).add(validated);
  }
  async put<K extends Store>(name: K, row: Row<K>) {
    return this.table(name).put(this.validate(name, row));
  }
  async find<K extends Store>(name: K, key: string) {
    const row = await this.table(name).get(id.parse(key));
    return row ? this.validate(name, row) : undefined;
  }
  async archive(name: Archivable, key: string) {
    const row = await this.active(name, key);
    return this.table(name).put(
      this.validate(name, { ...row, archivedAt: new Date().toISOString() }),
    );
  }
  async replaceDraft(row: Row<"sessions">) {
    invariant(row.status === "FINAL", "Séance finale requise");
    await this.table("sessions").put(schemas.sessions.parse(row));
  }
  // Le callback async explicite maintient le contexte Dexie pendant les await.
  write<T>(fn: () => Promise<T>) {
    return this.db.transaction(
      "rw",
      [...Object.keys(schemas), "device", "settings"],
      async () => {
        const result = await fn();
        await changed(this.db);
        return result;
      },
    );
  }
  read<T>(fn: () => Promise<T>) {
    return this.db.transaction(
      "r",
      Object.keys(schemas),
      async () => await fn(),
    );
  }
}
