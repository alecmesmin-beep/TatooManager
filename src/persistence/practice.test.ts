import "fake-indexeddb/auto";
import { afterEach, beforeEach, it, expect } from "vitest";
import {
  newId as uid,
  type PracticeDraft,
  type Row,
  type sessionDose,
} from "../domain/entities";
import type { z } from "zod";
import {
  newPractice,
  fromProject,
  changeType,
  templateFrom,
  decimal,
  ready,
  resolveProposal,
} from "../domain/practice";
import { practiceTime, summary, shift } from "../domain/progression";
import { audit } from "../domain/audit";
import { civil } from "../domain/lots";
import { createDatabase } from "./database";
import { repositories } from "./repositories";
import { emptyReview } from "./learning";
import {
  snapshot,
  generate,
  prepareRestore,
  verify,
} from "../services/archive";
import { save } from "./preferences";
import { openDemo, demoDB } from "./demo";

const at = new Date().toISOString();
let db: ReturnType<typeof createDatabase>, r: ReturnType<typeof repositories>;
beforeEach(() => {
  db = createDatabase(uid());
  r = repositories(db);
});
afterEach(async () => {
  await db.delete();
  if (demoDB.isOpen()) await demoDB.delete();
});
function training(minutes = 90) {
  const s = newPractice("TRAINING");
  if (s.type !== "TRAINING") throw Error();
  return {
    ...s,
    at,
    durationMinutes: minutes,
    title: "Dégradés",
    support: "Peau synthétique",
    practice: s.practice!,
  };
}
async function preview(s: PracticeDraft) {
  const row = await r.sessions.savePractice(s);
  return r.sessions.preview(row.id, row.revision);
}
const block = {
  title: "Tracés",
  inks: [],
  cartridges: [],
  voltage: 6.7,
  strokeMm: 3.3,
};
async function stock(name: string, price = 6, n = 10) {
  const categoryId = uid(),
    productId = uid(),
    lotId = uid();
  const ink = name === "Encres";
  await r.catalog.create("categories", { id: categoryId, name });
  await r.catalog.product({
    id: productId,
    categoryId,
    name,
    reference: uid(),
    unit: "piece",
    alertAt: 1,
    capacity: ink ? 1 : undefined,
  });
  const bottles = ink
    ? Array.from({ length: n }, () => ({
        key: uid(),
        price,
        level: 1000000,
        capacity: 1000000,
        opened: { date: civil(), duration: 1, unit: "ans" as const },
      }))
    : undefined;
  await db.table("lots").add({
    id: lotId,
    productId,
    number: name,
    bottles,
    expiresOn: "2099-12-31",
  });
  await db.table("movements").add({
    id: uid(),
    lotId,
    kind: "OPENING",
    sequence: 1,
    sourceId: uid(),
    delta: n,
    valueDeltaCents: n * price,
    at,
    bottles: bottles?.map((b) => b.key),
  });
  return { productId, lotId, keys: bottles?.map((b) => b.key) ?? [] };
}
function dose(
  l: Awaited<ReturnType<typeof stock>>,
  volume = 500000,
  i = 0,
): z.infer<typeof sessionDose> {
  return {
    productId: l.productId,
    lotId: l.lotId,
    before: 1000000,
    id: uid(),
    key: l.keys[i],
    input: { mode: "ml", volume },
  };
}
it("S01 S04 S05 S06 S08 D06 · sauvegarde incomplète, reprise, changement contrôlé", async () => {
  const s = training();
  const raw = {
    ...s,
    at: undefined,
    durationMinutes: undefined,
    entry: { hours: "2", minutes: "" },
  };
  const first = await r.sessions.savePractice(raw);
  db.close();
  await db.open();
  expect(await r.sessions.resume(s.id)).toMatchObject(raw);
  await expect(r.sessions.preview(s.id, 1)).rejects.toThrow();
  await expect(
    r.sessions.savePractice(Object.assign({}, s, { clientId: uid() })),
  ).rejects.toThrow();
  expect(() => changeType(first, false)).toThrow();
  await expect(
    r.sessions.savePractice(changeType(first, true)),
  ).rejects.toThrow();
  if (first.type !== "TRAINING") throw Error();
  const next = await r.sessions.savePractice({
    ...first,
    at,
    entry: { hours: "2", minutes: "15" },
  });
  await expect(r.sessions.savePractice(first)).rejects.toThrow();
  const two = await r.sessions.savePractice(training());
  expect((await r.learning.history("degrades")).drafts).toHaveLength(2);
  await r.sessions.removeDraft(two.id, 1, true);
  await (await r.sessions.preview(next.id, next.revision)).confirm();
  expect(await r.get("sessions", s.id)).toMatchObject({
    durationMinutes: 135,
    at,
  });
  for (const minutes of ["", "0", "60", "-1", "1.5"])
    expect(() => ready({ ...s, entry: { hours: "", minutes } })).toThrow();
});
it("S03 R01 R02 R03 R04 R05 C01 C13 · réglages ordonnés et coûts historiques", async () => {
  const a = await stock("Cartouches", 120),
    b = await stock("M");
  const s = {
    ...newPractice("TATTOO"),
    at,
    durationMinutes: 60,
    subject: "SELF" as const,
    placement: "Bras",
  };
  const config = { ...block, cartridges: [a.productId] };
  s.practice!.blocks = [config, { ...config, title: "Ombrages", voltage: 0 }];
  s.consumables = [
    { lotId: a.lotId, quantity: 1 },
    { lotId: b.lotId, quantity: 2 },
  ];
  const p = await preview(s);
  expect(p.total).toBe(132);
  expect(await p.confirm()).toBe(132);
  expect((await r.sessions.forSelf())[0].materials).toHaveLength(2);
  expect(await r.list("finances")).toEqual([]);
  expect(decimal("6,7")).toBe(6.7);
  expect(decimal("3.3")).toBe(3.3);
  expect(decimal("")).toBeUndefined();
  expect(() => decimal("-1")).toThrow();
  await db.table("products").update(a.productId, { name: "Nouveau" });
  const row = await r.get("sessions", s.id);
  expect(summary(row).blocks.map((x) => x.title)).toEqual([
    "Tracés",
    "Ombrages",
  ]);
  expect(row).toMatchObject({
    proof: {
      products: expect.arrayContaining([
        expect.objectContaining({ name: "Cartouches" }),
      ]),
    },
  });
  audit((await snapshot(db)).tables);
});
it("C02 C03 C08 · plusieurs lots, stock insuffisant, blocages et conflit de révision", async () => {
  const l = await stock("Cartouches");
  const other = uid();
  await db
    .table("lots")
    .add({ ...(await r.get("lots", l.lotId)), id: other, number: "002" });
  await db.table("movements").add({
    ...(await r.list("movements"))[0],
    sourceId: uid(),
    id: uid(),
    lotId: other,
  });
  const s = training();
  s.consumables = [
    { lotId: l.lotId, quantity: 1 },
    { lotId: other, quantity: 2 },
  ];
  const p = await preview(s);
  await save(db, { key: "theme", value: "Clair" });
  await expect(p.confirm()).rejects.toThrow(/modifiés/);
  for (const change of [
    { held: true },
    { held: false, expiresOn: "2020-01-01" },
    { expiresOn: undefined },
    { expiresOn: "2099-01-01", number: null },
  ]) {
    await db.table("lots").update(other, change);
    await expect(r.sessions.preview(s.id, 1)).rejects.toThrow();
  }
  await db.table("lots").update(other, { number: "002" });
  await (await r.sessions.preview(s.id, 1)).confirm();
  expect(
    (await r.list("movements")).filter((m) => m.kind === "SESSION"),
  ).toHaveLength(2);
  audit((await snapshot(db)).tables);
});
it("C04 C06 C07 C09 · deux demi-centimes, flacon terminé, double appui et rejeu", async () => {
  const l = await stock("Encres", 1, 3);
  const s = training();
  s.practice.doses = [dose(l), dose(l, 500000, 1), dose(l, 1000000, 2)];
  const p = await preview(s);
  expect(p.total).toBe(2);
  const results = await Promise.allSettled([p.confirm(), p.confirm()]);
  expect(results.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  db.close();
  await db.open();
  await expect(p.confirm()).rejects.toThrow();
  const snap = await snapshot(db);
  expect(snap.tables.lots[0].bottles?.map((b) => b.level)).toEqual([
    500000, 500000, 0,
  ]);
  expect(snap.tables.movements).toHaveLength(2);
  expect(await r.sessions.forLotNumber("Encres")).toHaveLength(3);
  audit(snap.tables);
  const row = snap.tables.sessions[0];
  if (row.status === "FINAL") row.consumableCostCents++;
  expect(() => audit(snap.tables)).toThrow();
});
it("C05 C06 C10 · S/L liées, supplément explicite et annulation après écritures", async () => {
  const l = await stock("Encres", 100, 2),
    small = await stock("S"),
    large = await stock("L");
  const s = training();
  const d = dose(l);
  d.input = {
    mode: "mix",
    lines: [small, large].map((x, i) => ({
      productId: x.productId,
      size: i ? "L" : "S",
      number: 1,
      capacity: 200000,
      fill: 50,
    })),
  };
  s.practice.doses = [d, dose(l, 100000, 1)];
  s.consumables = [{ lotId: small.lotId, quantity: 1 }];
  await expect(preview(s)).rejects.toThrow(/supplémentaires/);
  const before = await r.sessions.resume(s.id);
  const p = await preview({
    ...before,
    practice: { ...s.practice, extras: [small.productId] },
  });
  expect(p.total).toBe(48);
  const snap = await snapshot(db);
  const fail = () => {
    throw new Error("Panne simulée");
  };
  db.table("sessions").hook("updating", fail);
  await expect(p.confirm()).rejects.toThrow(/Panne/);
  expect(await snapshot(db)).toEqual(snap);
  db.table("sessions").hook("updating").unsubscribe(fail);
  await p.confirm();
  const after = await snapshot(db);
  expect(after.revision).toBe(snap.revision + 1);
  expect((await r.stock.balance(small.lotId)).quantity).toBe(8);
  expect((await r.stock.balance(large.lotId)).quantity).toBe(9);
  expect(await r.sessions.forLotNumber("S")).toHaveLength(2);
  audit(after.tables);
});
it("C11 · prix inconnu distinct de gratuit", async () => {
  const l = await stock("Stock", 0);
  const s = training();
  s.consumables = [{ lotId: l.lotId, quantity: 1 }];
  const p = await preview(s);
  expect(p.proof.partial).toBe(false);
  await db
    .table("movements")
    .update((await r.list("movements"))[0].id, { unknownPrice: true });
  await expect(p.confirm()).rejects.toThrow();
  const next = await r.sessions.preview(s.id, 1);
  expect(next.proof.partial).toBe(true);
  await next.confirm();
  audit((await snapshot(db)).tables);
});
it("P01 P02 P03 P04 · fenêtres civiles inclusives, doublons, semaines et mois", () => {
  const now = new Date(2028, 2, 29, 9);
  const visits = [90, 60, 45].map((durationMinutes, i) => ({
    id: uid(),
    durationMinutes,
    type: "TRAINING" as const,
    at: shift(now, [0, -6, -29][i]).toISOString(),
  }));
  const mixed = [
    ...visits,
    visits[0],
    { ...visits[0], id: uid(), type: "TATTOO" as const },
    { ...visits[0], id: uid(), at: shift(now, -30).toISOString() },
  ];
  expect(practiceTime(mixed, now)).toMatchObject({ total: 3, minutes: 195 });
  expect(practiceTime(mixed, now, 7)).toMatchObject({ total: 2, minutes: 150 });
  expect(practiceTime(mixed, now, 30, "all").minutes).toBe(285);
  for (const period of [7, 30, "all"] as const) {
    const data = practiceTime(mixed, now, period);
    expect(data.bars.reduce((n, x) => n + x.minutes, 0)).toBe(data.minutes);
  }
  expect(practiceTime([], now, 7).bars).toHaveLength(7);
  expect(practiceTime([], now, "all").bars).toEqual([]);
});
it("B01 B02 B04 P05 P06 O01 O02 O03 O04 · bilan seul, liens uniques et archives", async () => {
  const s = training();
  const a = await r.learning.save("skills", {
    id: uid(),
    name: "Ombrages",
    revision: 0,
    updatedAt: at,
    level: "En progression",
  });
  const goals = await Promise.all(
    ["A", "B"].map((title) =>
      r.learning.save("objectives", {
        id: uid(),
        title,
        revision: 0,
        updatedAt: at,
        status: "À commencer",
      }),
    ),
  );
  const review = {
    ...emptyReview(s.id),
    feedback: " Retour libre\n",
    skills: [a.id],
    successes: "Tracés",
    changes: "Essai",
    next: "Test",
    difficulties: "Ombres",
  };
  await (await preview(s)).confirm(undefined, review);
  const before = await r.get("sessions", s.id);
  const edit = await r.learning.review({
    ...(await r.get("sessionAnnotations", s.id)),
    next: "Dégradés",
  });
  expect(edit.feedback).toBe(review.feedback);
  const link = () => r.learning.link(s.id, goals[0].id, true, edit.revision);
  expect(
    (await Promise.allSettled([link(), link()])).filter(
      (x) => x.status === "fulfilled",
    ),
  ).toHaveLength(1);
  const last = await r.learning.link(s.id, goals[1].id, true, 3);
  for (const g of goals)
    expect((await r.learning.related("objectives", g.id)).minutes).toBe(90);
  let goal = goals[0];
  for (const status of ["En cours", "Atteint", "En cours"] as const)
    goal = await r.learning.save("objectives", { ...goal, status });
  const archived = await r.learning.save("objectives", {
    ...goal,
    archivedAt: at,
  });
  expect((await r.learning.related("objectives", goal.id)).total).toBe(1);
  await r.learning.save("objectives", { ...archived, archivedAt: undefined });
  await r.learning.link(s.id, goal.id, false, last.revision);
  expect((await r.learning.related("objectives", goal.id)).total).toBe(0);
  await r.learning.save("skills", { ...a, name: "Renommé", archivedAt: at });
  db.close();
  await db.open();
  expect((await r.learning.related("skills", a.id)).minutes).toBe(90);
  expect(
    summary(before, await r.get("sessionAnnotations", s.id)).skills,
  ).toEqual(["Ombrages"]);
  expect((await r.learning.progress(new Date())).minutes).toBe(90);
  expect(await r.get("sessions", s.id)).toEqual(before);
  audit((await snapshot(db)).tables);
});
it("S07 M01 M02 M03 M04 M05 M06 · copie limitée, indépendance, archivage et quantité non confirmée", async () => {
  const item = await stock("Accessoires");
  const s = training();
  s.practice.blocks = [
    { ...block, title: "Privé", observations: "Privé" },
    block,
  ];
  const source = {
    ...newPractice("TATTOO"),
    at,
    practice: s.practice,
    observations: "Privé",
    priceCents: 300,
    subject: "SELF" as const,
    placement: "Privé",
    durationMinutes: 60,
  };
  await (await preview(source)).confirm();
  const model = templateFrom(await r.get("sessions", source.id), "Essai");
  expect(JSON.stringify(model)).not.toContain("Privé");
  expect(JSON.stringify(model)).not.toContain(source.id);
  expect(model).not.toHaveProperty("priceCents");
  const saved = await r.learning.save("sessionTemplates", {
    ...model,
    type: "TRAINING",
    suggestions: [{ productId: item.productId, quantity: 1 }],
  });
  const a = await r.learning.start(saved.id),
    b = await r.learning.start(saved.id);
  expect(a.id).not.toBe(b.id);
  expect(await r.list("sessions")).toHaveLength(1);
  await expect(preview({ ...a, at, durationMinutes: 90 })).rejects.toThrow(
    /propositions/,
  );
  const archived = await r.learning.save("sessionTemplates", {
    ...saved,
    archivedAt: at,
  });
  await expect(r.learning.start(saved.id)).rejects.toThrow();
  const restored = await r.learning.save("sessionTemplates", {
    ...archived,
    name: "Modifié",
    archivedAt: undefined,
  });
  await r.learning.save(
    "sessionTemplates",
    await r.learning.duplicate(restored.id, "Copie"),
  );
  expect((await r.learning.start(saved.id)).title).toBe("Modifié");
  expect(a.title).toBe("Essai");
  expect((await r.learning.progress(new Date())).total).toBe(0);
  expect((await r.stock.balance(item.lotId)).quantity).toBe(10);
  await db.table("products").update(item.productId, { archivedAt: at });
  const c = training();
  c.practice.blocks = [{ ...block, cartridges: [item.productId] }];
  await expect(preview(c)).rejects.toThrow(/archivé/);
});
it("X01 X02 X03 X04 X05 I01 I04 D03 D04 · photos ordonnées, paire stable et restauration isolée", async () => {
  const s = training(),
    other = training(60);
  const images: Row<"documents">[] = [1, 2].map((n) => ({
    id: uid(),
    kind: "PHOTO",
    at,
    file: new Blob([String(n)], { type: "image/jpeg" }),
    originalType: "image/jpeg",
  }));
  s.photoIds = images.map((x) => x.id).reverse();
  s.practice.media = s.photoIds.map((id) => ({
    id,
    role: "result",
    caption: "Test",
  }));
  s.practice.blocks = [block];
  await r.sessions.savePractice(s, images);
  await (await r.sessions.preview(s.id, 1)).confirm();
  await expect(r.learning.compare(s.id, s.id)).rejects.toThrow();
  other.support = "Plaque";
  await (await preview(other)).confirm();
  await r.learning.note(s.id, other.id, "Texte", 0);
  await r.learning.note(other.id, s.id, "Suite", 1);
  const pair = await r.learning.compare(s.id, other.id, images[0].id);
  expect(pair.note?.note).toBe("Suite");
  expect(pair.first.photos[0].id).toBe(images[1].id);
  expect(pair.first.photoId).toBe(images[0].id);
  expect(pair.second.photoId).toBeUndefined();
  expect(pair.second.session).toMatchObject({ support: "Plaque" });
  await expect(
    r.learning.compare(other.id, s.id, images[0].id),
  ).rejects.toThrow();
  const skill = await r.learning.save("skills", {
    name: "Lignes",
    revision: 0,
    id: uid(),
    updatedAt: at,
  });
  const goal = await r.learning.save("objectives", {
    title: "Objectif",
    id: uid(),
    revision: 0,
    updatedAt: at,
    status: "En cours",
  });
  await r.learning.review({
    ...emptyReview(s.id),
    skills: [skill.id],
    objectiveIds: [goal.id],
  });
  await r.learning.save("sessionTemplates", templateFrom(s, "Modèle"));
  const secret = uid(),
    target = createDatabase(uid());
  try {
    const { file } = await generate(db, secret, secret);
    const original = await snapshot(target);
    expect((await verify(file, secret)).counts.documents).toBe(2);
    const plan = await prepareRestore(target, file, secret);
    expect(await snapshot(target)).toEqual(original);
    await plan.replace(true);
    const restored = await snapshot(target);
    expect(restored.tables).toEqual((await snapshot(db)).tables);
    expect(await restored.tables.documents[0].file.text()).toBe(
      await (await snapshot(db)).tables.documents[0].file.text(),
    );
    restored.tables.objectives = [];
    expect(() => audit(restored.tables)).toThrow();
  } finally {
    await target.delete();
  }
});
it("D05 D06 P07 · isolation Démo, reprise et remise à zéro", async () => {
  const { source } = await openDemo(new Date(), "Clair", true);
  const demo = repositories(demoDB);
  const d = await demo.sessions.savePractice(training());
  await (await demo.sessions.preview(d.id, 1)).confirm();
  await demo.learning.review({ ...emptyReview(d.id), successes: "Test" });
  await demoDB.close();
  await demoDB.open();
  const visits = (await openDemo(new Date(), "Sombre")).source.visits;
  expect(visits).toHaveLength(source.visits.length + 1);
  expect((await demo.learning.progress(new Date())).minutes).toBe(235);
  expect(await r.list("sessions")).toEqual([]);
  expect(await r.list("sessionAnnotations")).toEqual([]);
  await openDemo(new Date(), "Clair", true);
  expect(await demo.list("sessionAnnotations")).toEqual([]);
  expect(await demo.list("sessions")).toEqual([]);
});
it("M05 C02 C03 · répartir une proposition sans déduire, refuser le dépassement", async () => {
  const l = await stock("Accessoires");
  const s = training();
  s.practice.suggestions = [{ productId: l.productId, quantity: 11 }];
  const lots = await r.list("lots"),
    products = await r.list("products");
  const choice = {
    kind: "confirm" as const,
    productId: l.productId,
    quantity: 11,
    lines: [{ lotId: l.lotId, quantity: 11 }],
  };
  expect(() =>
    resolveProposal(s, 0, { ...choice, quantity: 12 }, lots, products),
  ).toThrow();
  await expect(
    preview(resolveProposal(s, 0, choice, lots, products)),
  ).rejects.toThrow(/insuffisant/);
  expect((await r.stock.balance(l.lotId)).quantity).toBe(10);
});
it("S02 C14 I04 · projet partagé et retouche gratuite, protection du sujet", async () => {
  const clientId = await r.catalog.create("clients", {
    id: uid(),
    alias: "Simulation",
  });
  const id = await r.catalog.document({
    id: uid(),
    clientId,
    kind: "PHOTO",
    at,
    file: new Blob(["x"], { type: "image/jpeg" }),
  });
  const project = await r.projects.create(uid(), clientId, {
    title: "Projet fictif",
    plannedCents: 3000,
    referenceIds: [id],
  });
  const draft = fromProject(project);
  expect(draft).toMatchObject({
    title: project.title,
    clientId,
    projectId: project.id,
  });
  if (draft.type !== "TATTOO") throw Error();
  const s = {
    ...draft,
    at,
    durationMinutes: 60,
    clientId,
    projectId: project.id,
    placement: "Bras",
    photoIds: [id],
  };
  s.practice!.media = [{ id, role: "reference" }];
  const p = await preview(s);
  await expect(p.confirm()).rejects.toThrow();
  await p.confirm("complete");
  await (await preview({ ...s, id: uid(), priceCents: 0 })).confirm();
  expect((await r.learning.history("Projet fictif")).finals).toHaveLength(2);
  expect((await r.learning.history("Simulation")).finals).toHaveLength(2);
  expect(await r.list("documents")).toHaveLength(1);
  expect(await r.list("finances")).toEqual([]);
  expect((await r.get("projects", project.id)).completedAt).toBeTruthy();
  expect(await r.clients.detail(clientId)).toMatchObject({ partial: true });
  const wrong = training();
  wrong.photoIds = [id];
  wrong.practice.media = s.practice!.media;
  await expect(r.sessions.savePractice(wrong)).rejects.toThrow();
  audit((await snapshot(db)).tables);
});
it("B03 S09 · repli sans réécriture des observations et compétences", async () => {
  const s = {
    id: uid(),
    type: "TRAINING" as const,
    at,
    machine: { name: "Test" },
    goals: ["Ancien"],
    skills: ["Tracé"],
    progress: "Réussi",
    recommendedExercises: ["Revoir"],
    techniques: [],
    photoIds: [],
    consumables: [],
    equipment: [],
    hygiene: [],
    durationMinutes: 30,
  };
  await r.sessions.createDraft(s);
  await r.sessions.finalize(s);
  const row = await r.get("sessions", s.id);
  expect(summary(row)).toMatchObject({
    successes: "Réussi",
    title: "Ancien",
    skills: ["Tracé"],
  });
  const review = await r.learning.review({
    ...emptyReview(s.id),
    successes: "",
  });
  expect(summary(row, review).successes).toBe("");
  expect(await r.get("sessions", s.id)).toEqual(row);
});

it("C05 C06 · taille non liée uniquement après accord, aucun effet de l’aperçu", async () => {
  const l = await stock("Encres", 100, 1),
    s = training(),
    d = dose(l);
  d.input = {
    mode: "mix",
    lines: [{ size: "M", number: 2, fill: 25, capacity: 100000 }],
  };
  s.practice.doses = [d];
  await expect(preview(s)).rejects.toThrow(/sans déduction/);
  const draft = await r.sessions.resume(s.id);
  const next = await r.sessions.savePractice({
    ...draft,
    practice: { ...s.practice, doses: [{ ...d, skip: true }] },
  });
  const before = await snapshot(db);
  const p = await r.sessions.preview(s.id, next.revision);
  expect(await snapshot(db)).toEqual(before);
  expect(p.total).toBe(5);
  expect(p.proof.partial).toBe(true);
  await p.confirm();
  const after = await snapshot(db);
  expect(after.tables.movements).toEqual(before.tables.movements);
  audit(after.tables);
});
it("C08 C09 C10 · mouvement concurrent à solde rétabli et échec tardif du bilan", async () => {
  const l = await stock("Accessoires");
  const s = training();
  s.consumables = [{ lotId: l.lotId, quantity: 1 }];
  const p = await preview(s);
  for (const delta of [-1, 1])
    await r.stock.correct({
      id: uid(),
      lotId: l.lotId,
      delta,
      at,
      reason: "Essai",
      unitCostCents: delta === 1 ? 6 : undefined,
    });
  await expect(p.confirm()).rejects.toThrow(/modifiés/);
  const q = await r.sessions.preview(s.id, 1);
  const before = await snapshot(db);
  await expect(
    q.confirm(undefined, { ...emptyReview(s.id), objectiveIds: [uid()] }),
  ).rejects.toThrow();
  expect(await snapshot(db)).toEqual(before);
  expect(await q.confirm()).toBe(6);
});
it("S08 R03 R04 D07 · supprimer et reprendre les réglages sans rejouer le stock ni les médias", async () => {
  const l = await stock("Cartouches", 3, 1);
  const s = training();
  const a = { ...block, cartridges: [l.productId] };
  s.practice.blocks = [a, { ...a, title: "Ombrages" }];
  s.consumables = [{ lotId: l.lotId, quantity: 1 }];
  const saved = await r.sessions.savePractice(s);
  const modified = await r.sessions.savePractice({
    ...saved,
    practice: {
      ...saved.practice,
      blocks: [...saved.practice.blocks].reverse().slice(0, 1),
    },
  });
  await (await r.sessions.preview(s.id, modified.revision)).confirm();
  const final = await r.get("sessions", s.id);
  expect(summary(final).blocks.map((b) => b.title)).toEqual(["Ombrages"]);
  const model = await r.learning.save(
    "sessionTemplates",
    templateFrom(final, "Copie"),
  );
  await r.catalog.archive("products", l.productId);
  const fresh = await r.learning.start(model.id);
  expect(fresh.consumables).toEqual([]);
  expect(fresh.photoIds).toEqual([]);
  expect(fresh.practice?.doses).toEqual([]);
  await expect(preview({ ...fresh, at, durationMinutes: 5 })).rejects.toThrow(
    /archivé/,
  );
  expect((await r.list("movements")).length).toBe(2);
  audit((await snapshot(db)).tables);
});
