import type Dexie from "dexie";
import { z } from "zod";
import { random, verifier, validatePhrase } from "./crypto";
import { invariant } from "../domain/ledger";

const config = z.strictObject({
  key: z.literal("lock"),
  id: z.uuidv4(),
  salt: z.instanceof(Uint8Array),
  hash: z.instanceof(Uint8Array),
  minutes: z.literal([0, 1, 5, 15, 30]),
  failures: z.int().nonnegative(),
  until: z.int().nonnegative(),
});
export type Lock = z.infer<typeof config>;
export const readLock = async (db: Dexie) =>
  config.optional().parse(await db.table("device").get("lock"));
export async function authenticate(db: Dexie, phrase: string) {
  const lock = await readLock(db);
  invariant(lock, "Verrou absent.");
  invariant(lock.until <= Date.now(), "Patientez avant de réessayer.");
  const result = await verifier(phrase, new Uint8Array(lock.salt));
  const ok = await db.transaction("rw", "device", async () => {
    const current = await readLock(db);
    invariant(
      current?.id === lock.id && current.until <= Date.now(),
      "Nouvel essai indisponible.",
    );
    const success =
      current.hash.length === 32 &&
      result.every((v, i) => v === current.hash[i]);
    const failures = success ? 0 : current.failures + 1;
    const until = success
      ? 0
      : Date.now() + 1000 * Math.min(300, 2 ** Math.min(9, failures - 1));
    await db.table("device").put({ ...current, failures, until });
    return success;
  });
  invariant(ok, "Phrase incorrecte. Délai progressif avant le prochain essai.");
  return lock.id;
}
export async function configure(
  db: Dexie,
  previous: string | undefined,
  current: string,
  next?: { phrase: string; confirmation: string; minutes: Lock["minutes"] },
) {
  if (previous)
    invariant(
      (await authenticate(db, current)) === previous,
      "Verrou modifié.",
    );
  let replacement: Lock | undefined;
  if (next) {
    validatePhrase(next.phrase, next.confirmation);
    const salt = random(16);
    replacement = config.parse({
      key: "lock",
      id: crypto.randomUUID(),
      salt,
      hash: await verifier(next.phrase, salt),
      minutes: next.minutes,
      failures: 0,
      until: 0,
    });
  }
  await db.transaction("rw", "device", async () => {
    invariant((await readLock(db))?.id === previous, "Verrou modifié.");
    if (replacement) await db.table("device").put(replacement);
    else await db.table("device").delete("lock");
  });
}
