import Dexie from "dexie";
import type { Store } from "../domain/entities";

// Ne jamais modifier les définitions historiques lors d'une nouvelle migration.
const v1 = { settings: "key" };
const v2 = {
  categories: "id,&name",
  brands: "id,&name",
  suppliers: "id,&name",
  products: "id,&reference,categoryId,brandId",
  lots: "id,&[productId+number],productId,number,expiresOn",
  clients: "id",
  documents: "id,clientId",
  orders: "id,&[supplierId+reference],supplierId,at",
  orderLines: "id,orderId,productId",
  receipts: "id,&[supplierId+reference],supplierId,at",
  receiptLines: "id,&[receiptId+orderLineId+lotId],orderLineId,receiptId,lotId",
  movements: "id,&[lotId+sequence],&[kind+sourceId+lotId],lotId,sourceId",
  sessions: "id,clientId,type,at",
  healing: "id,sessionId",
  financialCategories: "id,&name",
  finances: "id,sessionId,sessionType,categoryId,at",
} satisfies Record<Store, string>;

export const schemaVersion = 2;
export function createDatabase(name = "TatooManager") {
  const db = new Dexie(name);
  db.version(1).stores(v1);
  // Migration additive. Dexie conserve settings et crée les magasins manquants.
  db.version(2).stores(v2);
  // Dexie peut rouvrir une version native plus récente après VersionError.
  db.on(
    "ready",
    () => {
      if (db.backendDB().version > schemaVersion * 10)
        throw new Error("Base plus récente que l’application");
    },
    true,
  );
  return db;
}
export const database = createDatabase();
