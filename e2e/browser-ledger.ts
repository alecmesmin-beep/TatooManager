import { newId } from "../src/domain/entities";
import { createDatabase } from "../src/persistence/database";
import { repositories } from "../src/persistence/repositories";

// Cette sonde utilise une base propre au test, jamais la base de l'application.
export async function testLedger() {
  const db = createDatabase(newId());
  try {
    const { catalog, stock } = repositories(db);
    const categoryId = await catalog.create("categories", {
      id: newId(),
      name: "Exemple",
    });
    const productId = await catalog.product({
      id: newId(),
      categoryId,
      name: "Exemple",
      reference: "EX",
      unit: "piece",
      alertAt: 1,
    });
    const at = new Date().toISOString();
    const lotId = await stock.createLot(
      { id: newId(), productId, number: null },
      { id: newId(), at, quantity: 1, unitCostCents: 125 },
    );
    const issue = () =>
      stock.correct({ id: newId(), lotId, delta: -1, reason: "Test", at });
    const results = await Promise.allSettled([issue(), issue()]);
    db.close();
    await db.open();
    return {
      statuses: results.map((r) => r.status).sort(),
      balance: await stock.balance(lotId),
      entries: (await stock.history(lotId)).length,
    };
  } finally {
    await db.delete();
  }
}
