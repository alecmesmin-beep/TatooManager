import Dexie from "dexie";
import type { Store, learningSchemas } from "../domain/entities";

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
} satisfies Record<
  Exclude<Store, "projects" | keyof typeof learningSchemas>,
  string
>;

export const schemaVersion = 11;
export function createDatabase(name = "TatooManager") {
  // Après VersionError, Dexie retente sans version, puis peut corriger le
  // schéma avant l'événement ready. Refuser ce repli au niveau de la fabrique.
  const factory = Dexie.dependencies.indexedDB;
  const guardedFactory = factory && {
    open(dbName: string, version?: number) {
      if (version === undefined || version > schemaVersion * 10)
        throw new Error(
          "Base plus récente que l’application ou schéma incompatible",
        );
      return factory.open(dbName, version);
    },
    deleteDatabase: factory.deleteDatabase.bind(factory),
    databases: factory.databases?.bind(factory),
  };
  const db = new Dexie(name, { indexedDB: guardedFactory });
  db.version(1).stores(v1);
  // Migration additive. Dexie conserve settings et crée les magasins manquants.
  db.version(2).stores(v2);
  db.version(3).stores({ device: "key" });
  // Seul le réglage d’ouverture de 0.3.0 est obsolète. La révision reste locale.
  db.version(4).upgrade((tx) => tx.table("device").delete("lock"));
  db.version(5).stores({ lots: v2.lots });
  db.version(6).stores({ lots: v2.lots, categories: v2.categories });
  db.version(7).stores({ settings: "key", movements: v2.movements });
  db.version(8).stores({ products: v2.products, documents: v2.documents });
  db.version(9).stores({
    orders: v2.orders + ",&purchase.intent",
    finances: v2.finances + ",&paidOrderId,refundOrderId",
  });
  db.version(10).stores({
    projects: "id,clientId",
    sessions: v2.sessions + ",projectId,&pendingProject.id",
  });
  db.version(11).stores({
    sessionAnnotations: "id,*objectiveIds,*skills",
    skills: "id",
    objectives: "id",
    sessionTemplates: "id,type",
    comparisonNotes: "id,&[left+right]",
  });
  // Certains contextes WebKit temporaires refusent les Blob dans IndexedDB.
  // Le domaine et le format portable continuent de manipuler des JPEG Blob.
  db.table("documents").hook("reading", (row) => {
    if (
      (row?.kind === "PRODUCT_PHOTO" || row?.kind === "PHOTO") &&
      row.file instanceof ArrayBuffer
    )
      return {
        ...row,
        file: new Blob([row.file], { type: row.originalType ?? "image/jpeg" }),
      };
    return row;
  });
  return db;
}
export const demoName = "TatooManager-Demo";
export const database = createDatabase();
