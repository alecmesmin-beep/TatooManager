import { save } from "./preferences";
import { database as db } from "./database";
import { readTheme, type Theme } from "../domain/theme";
const settings = db.table<{ key: string; value: Theme }, string>("settings");
export async function loadTheme() {
  return readTheme((await settings.get("theme"))?.value);
}
export function saveTheme(value: Theme) {
  return save(db, { key: "theme", value });
}
