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

import { newPractice } from "../src/domain/practice";
import { emptyReview } from "../src/persistence/learning";

export async function saveOffline() {
  const db = createDatabase(newId());
  try {
    const { sessions } = repositories(db);
    const d = await sessions.savePractice({
      ...newPractice("TRAINING"),
      at: new Date().toISOString(),
      durationMinutes: 90,
    });
    return { name: db.name, id: d.id };
  } finally {
    db.close();
  }
}
export async function resumeOffline({
  name,
  id,
}: {
  name: string;
  id: string;
}) {
  const db = createDatabase(name);
  try {
    const { sessions, learning, get } = repositories(db);
    const draft = await sessions.resume(id);
    const preview = await sessions.preview(id, draft.revision!);
    const outcomes = await Promise.allSettled([
      preview.confirm(),
      preview.confirm(),
    ]);
    await learning.review({ ...emptyReview(id), next: "Dégradés" });
    db.close();
    await db.open();
    return {
      minutes: (await learning.progress(new Date())).minutes,
      next: (await get("sessionAnnotations", id)).next,
      confirmed: outcomes.filter((x) => x.status === "fulfilled").length,
    };
  } finally {
    await db.delete();
  }
}
