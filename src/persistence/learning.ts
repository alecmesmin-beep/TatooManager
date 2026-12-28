import { annotation, newId, schemas, type Row } from "../domain/entities";
import { invariant } from "../domain/ledger";
import { productIds } from "../domain/sessionCost";
import {
  compare,
  history,
  pair,
  practiceTime,
  type Filter,
  type Period,
} from "../domain/progression";
import { newPractice } from "../domain/practice";
import type { StoreAccess } from "./store";
import { readDashboard } from "./dashboard";
type Directory = "skills" | "objectives" | "sessionTemplates";
const now = () => new Date().toISOString();
function nextRevision(
  previous: { revision: number } | undefined,
  expected: number,
) {
  invariant(
    (previous?.revision ?? 0) === expected,
    "Données modifiées, rechargez la fiche",
  );
  return expected + 1;
}
export function emptyReview(id: string): Row<"sessionAnnotations"> {
  return {
    id,
    objectiveIds: [],
    skills: [],
    skillNames: {},
    revision: 0,
    updatedAt: now(),
  };
}
export async function writeAnnotation(
  store: StoreAccess,
  raw: Row<"sessionAnnotations">,
) {
  const input = annotation.parse(raw);
  await store.get("sessions", input.id);
  const old = await store.find("sessionAnnotations", input.id);
  const revision = nextRevision(old, input.revision);
  for (const id of input.objectiveIds)
    if (!old?.objectiveIds.includes(id)) await store.active("objectives", id);
  const skillNames: Record<string, string> = {};
  for (const id of input.skills)
    skillNames[id] =
      old?.skillNames[id] ?? (await store.active("skills", id)).name;
  const row = { ...input, skillNames, revision, updatedAt: now() };
  await store.put("sessionAnnotations", row);
  return row;
}
export function learningRepository(store: StoreAccess) {
  async function final(id: string) {
    const row = await store.get("sessions", id);
    invariant(row.status === "FINAL", "Séance finalisée requise");
    return row;
  }
  async function checkedPair(a: string, b: string) {
    const [left, right] = pair(a, b);
    await final(left);
    await final(right);
    const note = (await store.db
      .table("comparisonNotes")
      .where("[left+right]")
      .equals([left, right])
      .first()) as Row<"comparisonNotes"> | undefined;
    return { left, right, note };
  }
  return {
    save<K extends Directory>(key: K, raw: Row<K>) {
      return store.write(async () => {
        const row = schemas[key].parse(raw) as Row<K>;
        const prev = await store.find(key, row.id);
        const revision = nextRevision(prev, row.revision);
        if (key === "sessionTemplates") {
          const model = schemas.sessionTemplates.parse(row);
          for (const id of [
            ...productIds(model.blocks),
            ...model.suggestions.map((x) => x.productId),
          ])
            await store.get("products", id);
        }
        const value = { ...row, updatedAt: now(), revision };
        await store.put(key, value);
        return value;
      });
    },
    async duplicate(id: string, name: string) {
      const model = await store.get("sessionTemplates", id);
      return schemas.sessionTemplates.parse({
        ...model,
        id: newId(),
        revision: 0,
        updatedAt: now(),
        archivedAt: undefined,
        name,
      });
    },
    async start(id: string) {
      const model = await store.active("sessionTemplates", id);
      return newPractice(model.type, model);
    },
    review: (raw: Row<"sessionAnnotations">) =>
      store.write(() => writeAnnotation(store, raw)),
    link(
      sessionId: string,
      objectiveId: string,
      add: boolean,
      revision: number,
    ) {
      return store.write(async () => {
        const row =
          (await store.find("sessionAnnotations", sessionId)) ??
          emptyReview(sessionId);
        const objectives = new Set(row.objectiveIds);
        if (add) objectives.add(objectiveId);
        else objectives.delete(objectiveId);
        return writeAnnotation(store, {
          ...row,
          revision,
          objectiveIds: [...objectives],
        });
      });
    },
    related(kind: "skills" | "objectives", id: string) {
      return store.read(async () => {
        await store.get(kind, id);
        const rows = await store.list(
          "sessionAnnotations",
          kind === "skills" ? "skills" : "objectiveIds",
          id,
        );
        const sessions = await Promise.all(
          rows.map((r) => store.get("sessions", r.id)),
        );
        const { finals } = history(sessions, [], []);
        return {
          finals,
          total: finals.length,
          minutes: finals.reduce((n, s) => n + s.durationMinutes, 0),
        };
      });
    },
    history: (query = "", type: Filter = "all") =>
      store.read(async () =>
        history(
          await store.list("sessions"),
          await store.list("clients"),
          await store.list("projects"),
          query,
          type,
        ),
      ),
    async progress(date: Date, period: Period = 30, type: Filter = "TRAINING") {
      return practiceTime(
        (await readDashboard(store.db)).visits,
        date,
        period,
        type,
      );
    },
    compare(a: string, b: string, first?: string, second?: string) {
      return store.read(async () => {
        const { note } = await checkedPair(a, b);
        const column = async (id: string, photo?: string) =>
          compare(
            await final(id),
            await store.find("sessionAnnotations", id),
            photo,
          );
        return {
          first: await column(a, first),
          second: await column(b, second),
          note,
        };
      });
    },
    note(a: string, b: string, text: string, expected: number) {
      return store.write(async () => {
        const { left, right, note } = await checkedPair(a, b);
        const row = schemas.comparisonNotes.parse({
          id: note?.id ?? newId(),
          left,
          right,
          note: text,
          updatedAt: now(),
          revision: nextRevision(note, expected),
        });
        await store.put("comparisonNotes", row);
        return row;
      });
    },
  };
}
