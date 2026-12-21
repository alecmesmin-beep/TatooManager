import { demonstration } from "../domain/demo";
import { defaults, layout } from "../domain/layout";
import { theme, type Theme } from "../domain/theme";
import { createDatabase, demoName } from "./database";
import { readDashboard } from "./dashboard";

export const demoDB = createDatabase(demoName);
// La seule base que cette fonction peut réinitialiser est celle de démonstration.
export async function openDemo(now: Date, mode: Theme, reset = false) {
  const db = demoDB;
  return db.transaction("rw", db.tables, async () => {
    const device = db.table("device");
    if (reset || !(await device.get("fixture"))) {
      const data = demonstration(now);
      if (reset) for (const table of db.tables) await table.clear();
      for (const name of [
        "products",
        "categories",
        "brands",
        "lots",
        "movements",
      ] as const)
        await db.table(name).bulkAdd(data[name]);
      await device.put({
        key: "fixture",
        visits: data.visits,
        finances: data.finances,
        products: data.products.map((x) => x.id),
        lots: data.lots.map((x) => x.id),
      });
      await db.table("settings").bulkAdd([
        { key: "operations", value: data.operations },
        { key: "theme", value: mode },
        { key: "layout", value: defaults },
      ]);
    }
    const settings = db.table("settings");
    return {
      source: await readDashboard(db),
      mode: theme.parse((await settings.get("theme")).value),
      layout: layout.parse((await settings.get("layout")).value),
    };
  });
}
