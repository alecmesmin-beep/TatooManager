import { newId } from "../src/domain/entities";
import { demoDB, openDemo } from "../src/persistence/demo";
import { database } from "../src/persistence/database";
import { repositories } from "../src/persistence/repositories";
import { tattooPhoto } from "../src/services/photo";
import { generate } from "../src/services/archive";

export async function create() {
  const r = repositories(demoDB);
  await openDemo(new Date(), "Sombre", true);
  const clientId = await r.clients.create(newId(), { firstName: "Exemple" });
  // JPEG synthétique avec orientation EXIF 6. Aucun média externe.
  const canvas = document.createElement("canvas");
  canvas.width = 80;
  canvas.height = 40;
  const jpeg = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), "image/jpeg"),
  );
  const orientation = new Uint8Array([
    255, 225, 0, 34, 69, 120, 105, 102, 0, 0, 73, 73, 42, 0, 8, 0, 0, 0, 1, 0,
    18, 1, 3, 0, 1, 0, 0, 0, 6, 0, 0, 0, 0, 0, 0, 0,
  ]);
  const input = new File(
    [jpeg.slice(0, 2), orientation, jpeg.slice(2)],
    "fictif.jpg",
    { type: "image/jpeg" },
  );
  const a = (await tattooPhoto(input, newId(), clientId))!;
  const cancel = await tattooPhoto(null, newId(), clientId);
  const invalid = await tattooPhoto(
    new File(["x"], "x.jpg", { type: "image/jpeg" }),
    newId(),
    clientId,
  ).then(
    () => false,
    () => true,
  );
  const p = await r.projects.create(
    newId(),
    clientId,
    { title: "Test", referenceIds: [a.id] },
    [a],
  );
  const s = {
    type: "TATTOO" as const,
    id: newId(),
    at: new Date().toISOString(),
    clientId,
    projectId: p.id,
    placement: "Test",
    durationMinutes: 30,
    consumables: [],
    photoIds: [a.id],
    documentIds: [],
    machine: { name: "Test" },
    equipment: [],
    techniques: [],
    hygiene: [],
    priceCents: 0,
  };
  await r.sessions.createDraft(s);
  await r.sessions.finalize(s, { completion: "complete" });
  return { cancel: cancel === undefined, invalid };
}
export async function read() {
  const source = (await openDemo(new Date(), "Sombre")).source;
  const r = repositories(demoDB);
  const c = (await r.clients.search())[0];
  const card = (await r.clients.detail(c.id)).cards[0];
  const file = (await r.get("documents", card.coverId!)).file;
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    const phrase = newId();
    const blocked = await generate(demoDB, phrase, phrase).then(
      () => false,
      () => true,
    );
    return {
      width: image.naturalWidth,
      height: image.naturalHeight,
      exif: (await file.text()).includes("Exif"),
      shared: card.coverId === card.references[0],
      photos: (await r.list("documents")).length,
      real: (await repositories(database).clients.search()).length,
      visits: source.visits.length,
      price: card.priceCents,
      blocked,
    };
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
