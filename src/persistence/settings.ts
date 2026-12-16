import Dexie from "dexie";
import { readTheme, type Theme } from "../domain/theme";
const db = new Dexie("TatooManager");
db.version(1).stores({ settings: "key" });
const settings = db.table<{ key: string; value: Theme }, string>("settings");
export async function loadTheme() {
  return readTheme((await settings.get("theme"))?.value);
}
export function saveTheme(value: Theme) {
  return settings.put({ key: "theme", value });
}
