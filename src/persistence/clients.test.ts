import "fake-indexeddb/auto";
import { afterEach, beforeEach, it, expect } from "vitest";
import Dexie from "dexie";
import { readDashboard } from "./dashboard";
import { createDatabase } from "./database";
import { repositories } from "./repositories";
import { newId as uid, sessionInput, type Row } from "../domain/entities";
import {
  editIdentity,
  selectSubject,
  identity,
  type TattooInput,
} from "../domain/clients";
import {
  generate,
  prepareRestore,
  snapshot,
  verify,
} from "../services/archive";
import { audit } from "../domain/audit";
const at = "2026-12-22T11:00:00Z";
let db: Dexie,
  r: ReturnType<typeof repositories>,
  clientId: string,
  lotId: string;
beforeEach(async () => {
  db = createDatabase(uid());
  r = repositories(db);
  clientId = await r.clients.create(uid(), {
    firstName: "Thomas",
    lastName: "Dupont",
    comment: "@thomas.dupont",
  });
  const categoryId = await r.catalog.create("categories", {
    id: uid(),
    name: "Tests",
  });
  const productId = await r.catalog.product({
    id: uid(),
    categoryId,
    reference: "TEST",
    name: "Exemple",
    unit: "piece",
    alertAt: 1,
  });
  lotId = await r.stock.createLot(
    { id: uid(), productId, number: "FICTIF" },
    { id: uid(), at, quantity: 10, unitCostCents: 13 },
  );
});
afterEach(async () => {
  await db.delete();
});
const fields = {
  title: "Manchette japonaise",
  plannedCents: 65000,
  referenceIds: [] as string[],
};
function tattoo(projectId?: string): TattooInput {
  return {
    id: uid(),
    type: "TATTOO",
    clientId,
    projectId,
    placement: "Bras",
    durationMinutes: 180,
    at,
    machine: { name: "Test" },
    equipment: [],
    techniques: [],
    hygiene: [],
    photoIds: [],
    documentIds: [],
    consumables: [{ lotId, quantity: 1 }],
    priceCents: 20000,
  };
}
function photo(owner = clientId): Row<"documents"> {
  return {
    id: uid(),
    at,
    kind: "PHOTO",
    originalType: "image/jpeg",
    file: new Blob(["simulation"], { type: "image/jpeg" }),
    ...(owner === "SELF" ? { subject: "SELF" } : { clientId: owner }),
  };
}
const detail = () => r.clients.detail(clientId);
async function finish(
  s: TattooInput,
  completion: "continue" | "complete" = "continue",
) {
  await r.sessions.createDraft(s);
  return r.sessions.finalize(s, { completion });
}
it("C01–C06 identité, recherche, homonymes et tri persistant", async () => {
  expect((await r.clients.search("@thomas"))[0].id).toBe(clientId);
  expect(() => identity.parse({ firstName: " ", lastName: "" })).toThrow();
  const a = await r.clients.create(uid(), {
    lastName: "  D’Été-Jean  Paul ",
    comment: "Snap : test\n06.01 02-03(04)",
  });
  expect((await r.clients.search("d’été"))[0].lastName).toBe(
    "D’Été-Jean  Paul",
  );
  expect((await r.clients.search("ETE-Jean"))[0].id).toBe(a);
  expect((await r.clients.search("0601020304"))[0].id).toBe(a);
  const b = await r.clients.create(uid(), { firstName: "Zoé" });
  expect(await r.clients.search("absent")).toEqual([]);
  expect((await r.clients.matches({ firstName: "Zoe" }))[0].id).toBe(b);
  await expect(r.clients.create(uid(), { firstName: "Zoé" })).rejects.toThrow(
    /similaire/,
  );
  const asc = await r.clients.search();
  await r.clients.sort("desc");
  db.close();
  await db.open();
  expect(await r.clients.search()).toEqual(asc.reverse());
  expect(await r.clients.create(uid(), { firstName: "Zoé" }, true)).not.toBe(b);
});
it("C07 C08 C09 S02 S03 U01 Liens, retour, modification et archives sans perte", async () => {
  const p = await r.projects.create(uid(), clientId, fields);
  const draft = selectSubject(tattoo(), { kind: "unassigned" });
  await r.sessions.createDraft(draft);
  expect(await r.sessions.resume(draft.id)).toMatchObject({
    durationMinutes: 180,
  });
  const other = await r.clients.create(uid(), { firstName: "Test" });
  const next = await r.sessions.updateDraft(
    selectSubject(draft, { kind: "client", clientId: other }),
  );
  expect(await r.sessions.resume(draft.id)).toEqual(next);
  await expect(r.sessions.updateDraft(draft)).rejects.toThrow(/modifié/);
  const linked = await r.sessions.updateDraft(
    selectSubject(next, { kind: "client", clientId, projectId: p.id }),
  );
  await r.clients.archive(clientId, true);
  expect(await r.clients.search("thomas")).toHaveLength(0);
  expect(await r.clients.search("", true)).toHaveLength(1);
  expect((await detail()).drafts).toHaveLength(1);
  await expect(
    r.sessions.finalize(linked, { completion: "complete" }),
  ).rejects.toThrow(/archivé/);
  await r.clients.restore(clientId);
  const image = photo();
  await r.sessions.finalize(
    { ...linked, photoIds: [image.id] },
    { completion: "complete", photos: [image] },
  );
  await r.clients.edit(clientId, { lastName: "Nouveau" }, 1);
  expect((await detail()).cards[0].coverId).toBe(image.id);
  expect((await r.sessions.forClient(clientId))[0].session.id).toBe(draft.id);
});
it("P01–P05 P09 F01 prévu, réalisé, coût et règlement indépendants", async () => {
  const p = await r.projects.create(uid(), clientId, fields);
  expect(await detail()).toMatchObject({
    tattoos: 0,
    cards: [{ status: "En préparation" }],
  });
  expect(await r.list("movements")).toHaveLength(1);
  await expect(r.projects.status(p.id, 0, "complete")).rejects.toThrow();
  for (const [index, [minutes, price, total, time]] of [
    [180, 20000, 20000, 180],
    [240, 25000, 45000, 420],
    [180, 20000, 65000, 600],
    [30, 0, 65000, 630],
  ].entries()) {
    const s = {
      ...tattoo(p.id),
      at: new Date(Date.parse(at) + index * 86400000).toISOString(),
      durationMinutes: minutes,
      priceCents: price,
    };
    expect(await finish(s, index === 2 ? "complete" : "continue")).toBe(13);
    expect(await detail()).toMatchObject({
      tattoos: 1,
      sessions: index + 1,
      minutes: time,
      priceCents: total,
      partial: false,
      cards: [
        {
          status: index < 2 ? "En cours" : "Terminé",
          history: expect.arrayContaining([
            expect.objectContaining({ priceCents: price }),
          ]),
        },
      ],
    });
  }
  expect(await r.list("finances")).toEqual([]);
  await r.projects.status(p.id, 4, "reopen");
  expect((await detail()).cards[0].status).toBe("En cours");
  await r.projects.status(p.id, 5, "complete");
  await r.projects.edit(p.id, 6, { ...fields, plannedCents: 0 });
  expect((await detail()).priceCents).toBe(65000);
  expect((await r.stock.balance(lotId)).quantity).toBe(6);
  expect(await r.list("finances")).toEqual([]);
});
it("P06 P07 P08 P10 I01 I04 archives, prix inconnu et images partagées", async () => {
  const a = photo(),
    b = photo();
  const p = await r.projects.create(
    uid(),
    clientId,
    { ...fields, referenceIds: [b.id, a.id] },
    [a, b],
  );
  const q = await r.projects.create(uid(), clientId, {
    ...fields,
    referenceIds: [a.id],
  });
  await finish({ ...tattoo(p.id), photoIds: [a.id, b.id] });
  await finish({ ...tattoo(q.id), priceCents: undefined });
  expect(await detail()).toMatchObject({
    tattoos: 2,
    priceCents: 20000,
    partial: true,
  });
  expect(
    (await detail()).cards.find((c) => c.project?.id === q.id),
  ).toMatchObject({ references: [a.id], results: [], priceCents: undefined });
  await r.projects.edit(p.id, 1, { ...fields, coverId: b.id });
  expect(
    (await detail()).cards.find((c) => c.project?.id === p.id),
  ).toMatchObject({ references: [], results: [a.id, b.id], coverId: b.id });
  expect(await r.list("documents")).toHaveLength(2);
  await r.projects.status(p.id, 2, "archive", true);
  await expect(r.sessions.createDraft(tattoo(p.id))).rejects.toThrow(/archivé/);
  expect((await detail()).archives).toHaveLength(1);
  await r.projects.status(p.id, 3, "restore");
  expect((await detail()).cards).toHaveLength(2);
});
it("S01 S04 S07 double appui et projet d’un autre client", async () => {
  const s = { ...tattoo(), pendingProject: { id: uid(), title: "Étoile" } };
  await r.sessions.createDraft(s);
  await expect(r.sessions.finalize(s)).rejects.toThrow(/Confirmer/);
  expect(await r.list("projects")).toHaveLength(0);
  const go = () => r.sessions.finalize(s, { completion: "complete" });
  expect(
    (await Promise.allSettled([go(), go()])).filter(
      (x) => x.status === "fulfilled",
    ),
  ).toHaveLength(1);
  expect(await r.list("projects")).toHaveLength(1);
  expect((await r.stock.balance(lotId)).quantity).toBe(9);
  const other = await r.clients.create(uid(), { lastName: "Autre" });
  await expect(
    r.sessions.createDraft({ ...tattoo(s.pendingProject.id), clientId: other }),
  ).rejects.toThrow(/autre client/);
});
it("S05 S06 tatouage personnel, photos, suivi et registre distinct de TRAINING", async () => {
  const s = selectSubject(tattoo(), { kind: "unassigned" });
  await r.sessions.createDraft(s);
  await expect(r.sessions.finalize(s)).rejects.toThrow();
  const a = photo("SELF"),
    personal = { ...selectSubject(s, { kind: "personal" }), photoIds: [a.id] };
  expect(sessionInput.safeParse({ ...personal, clientId }).success).toBe(false);
  const training = {
    id: uid(),
    type: "TRAINING" as const,
    at,
    machine: s.machine,
    durationMinutes: 30,
    goals: [],
    skills: [],
    recommendedExercises: [],
    hygiene: [],
    equipment: [],
    techniques: [],
    consumables: [],
    photoIds: [a.id],
  };
  expect(
    sessionInput.safeParse({ ...training, projectId: uid() }).success,
  ).toBe(false);
  await r.sessions.finalize(personal, { photos: [a] });
  await expect(r.sessions.createDraft(training)).rejects.toThrow(/Photo/);
  await r.sessions.followUp({
    id: uid(),
    at,
    sessionId: s.id,
    photoIds: [a.id],
    observations: "Test",
  });
  expect(await r.sessions.forLotNumber("FICTIF")).toMatchObject([
    { client: undefined, session: { subject: "SELF", id: s.id } },
  ]);
  expect(await r.sessions.forClient(clientId)).toHaveLength(0);
  audit((await snapshot(db)).tables);
});
it("S08 I03 quota après débit, aucune écriture partielle", async () => {
  const s = { ...tattoo(), pendingProject: { id: uid(), title: "Test" } };
  await r.sessions.createDraft(s);
  const before = await snapshot(db),
    a = photo();
  db.table("sessions").hook("updating", () => {
    throw new DOMException("Quota", "QuotaExceededError");
  });
  await expect(
    r.sessions.finalize(
      { ...s, photoIds: [a.id] },
      { completion: "complete", photos: [a] },
    ),
  ).rejects.toThrow(/Quota/);
  expect(await snapshot(db)).toEqual(before);
});
it("S09 S10 D04 regroupement conservateur et pièce incohérente", async () => {
  const s = tattoo(),
    a = photo();
  await r.catalog.document(a);
  await finish({ ...s, photoIds: [a.id] });
  expect((await detail()).cards[0].project).toBeUndefined();
  const p = await r.projects.create(uid(), clientId, fields);
  const before = await snapshot(db);
  await db.table("documents").update(a.id, { clientId: uid() });
  await expect(r.sessions.groupHistory(p.id, [s.id], true)).rejects.toThrow();
  expect(await r.get("sessions", s.id)).toEqual(before.tables.sessions[0]);
  await db.table("documents").update(a.id, { clientId });
  await r.sessions.groupHistory(p.id, [s.id], true);
  expect((await snapshot(db)).tables.movements).toEqual(
    before.tables.movements,
  );
  expect((await detail()).tattoos).toBe(1);
  await expect(r.sessions.groupHistory(p.id, [s.id], true)).rejects.toThrow();
});
it("D01 D03 migration v9, alias, restauration des archives, photos et relations", async () => {
  const a = photo(),
    s = tattoo();
  await r.catalog.document(a);
  await finish({ ...s, photoIds: [a.id] });
  await db.table("sessions").update(s.id, { priceCents: undefined });
  const categoryId = await r.catalog.create("financialCategories", {
    id: uid(),
    name: "Règlement",
  });
  await r.finances.record({
    id: uid(),
    categoryId,
    kind: "INCOME",
    label: "Fictif",
    at,
    amountCents: 1234,
    sessionId: s.id,
  });
  await r.sessions.followUp({
    id: uid(),
    sessionId: s.id,
    at,
    photoIds: [a.id],
    observations: "Suivi",
  });
  const legacy = {
    id: clientId,
    alias: "Alias  Unique",
    email: "test@example.invalid",
    phone: "+33 10000",
  };
  await db.table("clients").put(legacy);
  const old = new Dexie(uid());
  try {
    old
      .version(9)
      .stores(
        Object.fromEntries(
          db.tables
            .filter((t) => t.name !== "projects")
            .map((t) => [
              t.name,
              [
                t.schema.primKey.src,
                ...t.schema.indexes
                  .filter(
                    (i) => !["projectId", "pendingProject.id"].includes(i.name),
                  )
                  .map((i) => i.src),
              ].join(","),
            ]),
        ),
      );
    for (const t of db.tables)
      if (t.name !== "projects")
        await old.table(t.name).bulkAdd(await t.toArray());
    old.close();
    const migrated = createDatabase(old.name);
    try {
      const repo = repositories(migrated);
      expect((await snapshot(migrated)).tables).toEqual(
        (await snapshot(db)).tables,
      );
      expect(
        editIdentity((await repo.clients.search("alias"))[0]),
      ).toMatchObject({ lastName: legacy.alias });
      await repo.clients.edit(clientId, { firstName: "Complété" }, 0);
      expect(await repo.get("clients", clientId)).toMatchObject(legacy);
      const p = await repo.projects.create(uid(), clientId, {
        ...fields,
        referenceIds: [a.id],
      });
      await repo.sessions.groupHistory(p.id, [s.id], true);
      expect(await repo.clients.detail(clientId)).toMatchObject({
        partial: true,
        priceCents: undefined,
      });
      expect(await repo.list("finances")).toMatchObject([
        { amountCents: 1234, sessionId: s.id },
      ]);
      await repo.projects.status(p.id, 1, "archive", true);
      await repo.clients.archive(clientId, true);
      const phrase = uid(),
        { file } = await generate(migrated, phrase, phrase);
      const before = await snapshot(db);
      expect((await verify(file, phrase)).counts.projects).toBe(1);
      expect(await snapshot(db)).toEqual(before);
      await (await prepareRestore(db, file, phrase)).replace(true);
      expect((await snapshot(db)).tables).toEqual(
        (await snapshot(migrated)).tables,
      );
      expect(await (await r.get("documents", a.id)).file.text()).toBe(
        "simulation",
      );
    } finally {
      migrated.close();
    }
  } finally {
    await old.delete();
  }
});

it("S06 D03 identité personnelle et suivi après restauration chiffrée", async () => {
  const s = selectSubject(tattoo(), { kind: "personal" }),
    image = photo("SELF");
  await r.sessions.createDraft(s);
  await r.sessions.finalize(
    { ...s, photoIds: [image.id] },
    { photos: [image] },
  );
  await r.sessions.followUp({
    id: uid(),
    sessionId: s.id,
    at,
    photoIds: [image.id],
    observations: "Exemple",
  });
  const phrase = uid(),
    target = createDatabase(uid());
  try {
    const { file } = await generate(db, phrase, phrase);
    await (await prepareRestore(target, file, phrase)).replace(true);
    const repo = repositories(target);
    expect((await repo.sessions.forSelf())[0].materials[0].lot.number).toBe(
      "FICTIF",
    );
    expect(
      (await repo.sessions.forLotNumber("FICTIF"))[0].session,
    ).toMatchObject({ subject: "SELF", consumableCostCents: 13 });
    expect(await repo.list("healing")).toHaveLength(1);
    expect(await repo.list("documents")).toHaveLength(1);
    expect(await repo.list("clients")).toHaveLength(1);
    expect(await repo.list("finances")).toEqual([]);
  } finally {
    await target.delete();
  }
});
it("C07 efface les champs facultatifs et refuse une révision obsolète", async () => {
  await r.clients.edit(clientId, { lastName: "Dupont" }, 0);
  const c = await r.get("clients", clientId);
  expect(c.firstName).toBeUndefined();
  expect(c.comment).toBeUndefined();
  expect(c.lastName).toBe("Dupont");
  await expect(
    r.clients.edit(clientId, { firstName: "Autre" }, 0),
  ).rejects.toThrow(/modifiées/);
});

import {
  workingTattoo,
  readyTattoo,
  manualMinutes,
  proposeProject,
} from "../domain/tattooForm";
it("C09 S01 S06 D03 · reprise d’une saisie incomplète chiffrée, aucun débit avant confirmation", async () => {
  const d = proposeProject(workingTattoo(uid(), undefined, clientId), "Rose");
  d.entry.price = "12,";
  d.entry.minutes = "68";
  d.consumables = [{ lotId, quantity: 1 }];
  const revision = await r.sessions.saveIncomplete(d);
  await expect(r.sessions.saveIncomplete(d)).rejects.toThrow();
  expect(await r.list("projects")).toHaveLength(0);
  expect(await r.list("movements")).toHaveLength(1);
  const phrase = uid(),
    target = createDatabase(uid());
  try {
    const { file } = await generate(db, phrase, phrase);
    await (await prepareRestore(target, file, phrase)).replace(true);
    const repo = repositories(target);
    const saved = await repo.sessions.resume(d.id);
    if (saved.type !== "TATTOO") throw Error();
    const v = workingTattoo(d.id, saved);
    expect(v.entry).toEqual(d.entry);
    expect(v.revision).toBe(revision);
    expect(() => readyTattoo(v)).toThrow();
    v.placement = "Bras";
    v.machine = { name: "Exemple" };
    v.entry.minutes = "30";
    v.entry.price = "12,01";
    const input = readyTattoo(v);
    expect(input.priceCents).toBe(1201);
    await repo.sessions.finalize(input, { completion: "complete" });
    expect(await repo.list("projects")).toHaveLength(1);
    expect(await repo.list("movements")).toHaveLength(2);
  } finally {
    await target.delete();
  }
});
it("P05 · durée manuelle uniquement", () => {
  expect(manualMinutes("10", "30")).toBe(630);
  for (const [h, m] of [
    ["", ""],
    ["0", "0"],
    ["", "60"],
    ["-1", "12"],
    ["1.5", ""],
  ])
    expect(() => manualMinutes(h, m)).toThrow();
});
it("Récapitulatif · nom actuel même après archivage, sans copie dans la séance", async () => {
  const s = tattoo();
  await finish(s);
  const saved = await r.get("sessions", s.id);
  const visit = async () =>
    (await readDashboard(db)).visits.find((v) => v.id === s.id);
  expect((await visit())?.clientName).toBe("Thomas Dupont");
  await r.clients.edit(
    clientId,
    { firstName: "Élodie", lastName: "Martin" },
    0,
  );
  await r.clients.archive(clientId, true);
  expect((await visit())?.clientName).toBe("Élodie Martin");
  expect(await r.get("sessions", s.id)).toEqual(saved);
});
