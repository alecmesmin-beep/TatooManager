import { learningRepository } from "./learning";
import { clientRepository, projectRepository } from "./projects";
import type Dexie from "dexie";
import {
  schemas,
  financeInput,
  sessionType,
  type Row,
  type Store,
} from "../domain/entities";
import { invariant } from "../domain/ledger";
import { StoreAccess, type Archivable } from "./store";
import { stockRepository } from "./stock";
import { purchaseRepository } from "./purchases";
import { sessionRepository } from "./sessions";

type Directory =
  "brands" | "categories" | "suppliers" | "clients" | "financialCategories";

export function repositories(db: Dexie) {
  const store = new StoreAccess(db);
  const stock = stockRepository(store);
  const purchases = purchaseRepository(store);
  const catalog = {
    create<K extends Directory>(name: K, raw: Row<K>) {
      invariant(
        [
          "brands",
          "categories",
          "suppliers",
          "clients",
          "financialCategories",
        ].includes(name),
        "Table incompatible",
      );
      const row = schemas[name].parse(raw);
      invariant(!("offers" in row), "Créer les offres depuis le fournisseur.");
      invariant(!row.archivedAt, "Création archivée");
      return store.write(() => store.add(name, row as Row<K>));
    },
    product(raw: Row<"products">) {
      const row = schemas.products.parse(raw);
      invariant(!row.archivedAt, "Produit archivé");
      invariant(
        !row.preferredSupplier,
        "Définir le favori après création des offres.",
      );
      return store.write(async () => {
        await store.active("categories", row.categoryId);
        invariant(
          !(await store.list("products")).some(
            (p) => p.reference.toUpperCase() === row.reference.toUpperCase(),
          ),
          "Référence en double",
        );
        if (row.brandId) await store.active("brands", row.brandId);
        if (row.photoId)
          invariant(
            (await store.get("documents", row.photoId)).kind ===
              "PRODUCT_PHOTO",
            "Photo produit requise.",
          );
        return store.add("products", row);
      });
    },
    document(raw: Row<"documents">) {
      const row = schemas.documents.parse(raw);
      return store.write(async () => {
        if (row.clientId) await store.active("clients", row.clientId);
        return store.add("documents", row);
      });
    },
    archive: (
      name: Exclude<Archivable, "objectives" | "sessionTemplates" | "skills">,
      key: string,
    ) =>
      store.write(async () => {
        if (name === "lots")
          invariant((await stock.balance(key)).quantity === 0, "Stock restant");
        if (name === "products")
          invariant(
            (await stock.productBalance(key)).quantity === 0,
            "Stock restant",
          );
        const normalized = await store.active(name, key);
        if (name === "suppliers") {
          for (const order of await store.list(
            "orders",
            "supplierId",
            normalized.id,
          )) {
            invariant(
              !(await purchases.status(order.id)).lines.some(
                (l) => l.remaining,
              ),
              "Commande ouverte",
            );
          }
        }
        if (name === "products") {
          for (const item of await store.list(
            "orderLines",
            "productId",
            normalized.id,
          )) {
            const { lines } = await purchases.status(item.orderId);
            invariant(
              lines.find((line) => line.id === item.id)?.remaining === 0,
              "Commande ouverte",
            );
          }
        }
        return store.archive(name, key);
      }),
  };
  const finances = {
    bySessionType: (type: Row<"sessions">["type"]) =>
      store.read(async () => {
        const key = sessionType.parse(type);
        const sessions = (await store.list("sessions", "type", key)).filter(
          (s) => s.status === "FINAL",
        );
        const entries = await store.list("finances", "sessionType", key);
        return { sessions, entries };
      }),
    record(raw: Omit<Row<"finances">, "sessionType">) {
      const row = financeInput.parse(raw);
      return store.write(async () => {
        await store.active("financialCategories", row.categoryId);
        const linked = row.sessionId
          ? await store.get("sessions", row.sessionId)
          : undefined;
        invariant(!linked || linked.status === "FINAL", "Séance non finalisée");
        return store.add("finances", { ...row, sessionType: linked?.type });
      });
    },
  };
  return {
    get: <K extends Store>(name: K, key: string) => store.get(name, key),
    list: <K extends Store>(name: K) => store.list(name),
    catalog,
    stock,
    purchases,
    learning: learningRepository(store),
    sessions: sessionRepository(store),
    clients: clientRepository(store),
    projects: projectRepository(store),
    finances,
  };
}
