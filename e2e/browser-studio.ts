import { newId } from "../src/domain/entities";
import { demoDB } from "../src/persistence/demo";
import { repositories } from "../src/persistence/repositories";
import { tattooPhoto } from "../src/services/photo";
const repo = repositories(demoDB);
export async function seed(images: string[]) {
  const clientId = await repo.clients.create(newId(), {
    firstName: "Thomas",
    lastName: "Dupont",
    comment: "Instagram @thomas.dupont",
  });
  async function photo(index: number) {
    const canvas = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 360;
    const ctx = canvas.getContext("2d")!;
    if (images[index]) {
      const img = new Image();
      img.src = images[index];
      await img.decode();
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
    } else {
      ctx.fillStyle = index % 2 ? "#ca9472" : "#fff2dc";
      ctx.fillRect(0, 0, 480, 360);
      ctx.translate(240, 180);
      for (let i = 0; i < 18; i++) {
        ctx.rotate(Math.PI / 9);
        ctx.beginPath();
        ctx.ellipse(70, 0, 85, 32 + index * 2, 0, 0, 2 * Math.PI);
        ctx.stroke();
      }
    }
    const blob = await new Promise<Blob>((r) =>
      canvas.toBlob((x) => r(x!), "image/jpeg", 0.96),
    );
    return (await tattooPhoto(
      new File([blob], "fictif.jpg", { type: "image/jpeg" }),
      newId(),
      clientId,
    ))!;
  }
  for (const [firstName, lastName, count] of [
    ["Léa", "Bernard", 1],
    ["Alice", "Leroy", 3],
    ["Hugo", "Martin", 0],
    ["Camille", "Robert", 1],
    ["Louis", "Simon", 2],
  ] as const) {
    const owner = await repo.clients.create(newId(), { firstName, lastName });
    for (let i = 0; i < count; i++)
      await step(
        owner,
        undefined,
        "Fleur " + (i + 1),
        60,
        undefined,
        "2026-10-12",
      );
  }
  async function project(
    title: string,
    plannedCents: number,
    ...indices: number[]
  ) {
    const refs = await Promise.all(indices.map(photo));
    return (
      await repo.projects.create(
        newId(),
        clientId,
        { title, plannedCents, referenceIds: refs.map((x) => x.id) },
        refs,
      )
    ).id;
  }
  async function step(
    owner: string | undefined,
    projectId: string | undefined,
    title: string,
    durationMinutes: number,
    priceCents: number | undefined,
    date: string,
    index?: number,
    completion: "complete" | "continue" = "complete",
  ) {
    const photos = index === undefined ? [] : [await photo(index)];
    const s = {
      type: "TATTOO" as const,
      id: newId(),
      at: date + "T12:00:00Z",
      clientId: owner,
      subject: owner ? undefined : ("SELF" as const),
      projectId,
      placement: "Bras",
      title,
      durationMinutes,
      consumables: [],
      photoIds: [],
      documentIds: [],
      machine: { name: "Exemple" },
      equipment: [],
      techniques: [],
      hygiene: [],
      priceCents,
    };
    await repo.sessions.createDraft(s);
    await repo.sessions.finalize(
      { ...s, photoIds: photos.map((x) => x.id) },
      { completion, photos },
    );
  }
  await step(
    clientId,
    await project("Rose florale", 15000, 0),
    "Rose florale",
    100,
    15000,
    "2026-12-21",
    1,
  );
  await step(
    clientId,
    await project("Papillon", 20000, 2),
    "Papillon",
    120,
    20000,
    "2026-11-08",
    3,
  );
  const p = await project("Manchette japonaise", 65000, 4, 5);
  await step(clientId, p, "Tracés", 180, 20000, "2027-01-12", 6, "continue");
  await step(clientId, p, "Ombrages", 240, 25000, "2027-01-26", 7, "continue");
  await step(undefined, undefined, "Éclair", 25, undefined, "2027-01-27");
  return { clientId, p };
}
