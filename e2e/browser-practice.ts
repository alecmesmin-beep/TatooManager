import { newId } from "../src/domain/entities";
import { newPractice } from "../src/domain/practice";
import { demoDB } from "../src/persistence/demo";
import { repositories } from "../src/persistence/repositories";
import { emptyReview } from "../src/persistence/learning";
import { tattooPhoto } from "../src/services/photo";
const repo = repositories(demoDB);
export async function seed(images: string[]) {
  const products = await repo.list("products");
  const find = (name: string) => products.find((x) => x.name === name)!.id;
  const ink = find("Encre noire"),
    cart = find("Cartouches 1207RS"),
    unknown = find("Peau synthétique");
  const fields = () => ({
    id: newId(),
    revision: 0,
    updatedAt: new Date().toISOString(),
  });
  const skills: string[] = [],
    goals: string[] = [],
    done: string[] = [];
  for (const name of ["Tracés", "Ombrages", "Remplissage", "Dégradés"])
    skills.push(
      (
        await repo.learning.save("skills", {
          ...fields(),
          name,
          level: name === "Remplissage" ? "À travailler" : "En progression",
        })
      ).id,
    );
  for (const title of [
    "Améliorer mes dégradés",
    "Maîtriser le balancier",
    "Régularité des tracés",
    "Remplissage homogène",
  ])
    goals.push(
      (
        await repo.learning.save("objectives", {
          ...fields(),
          title,
          status:
            goals.length < 2
              ? "En cours"
              : goals.length === 2
                ? "Atteint"
                : "À commencer",
        })
      ).id,
    );
  const block = {
    title: "Dégradés",
    cartridges: [cart],
    inks: [ink],
    voltage: 6.7,
    strokeMm: 3.3,
  };
  for (const name of [
    "Entraînement tracés",
    "Entraînement ombrages",
    "Entraînement remplissage",
    "Tatouage noir et gris",
    "Tatouage couleur",
  ])
    await repo.learning.save("sessionTemplates", {
      ...fields(),
      name,
      type: name.startsWith("Tat") ? "TATTOO" : "TRAINING",
      techniques: [],
      blocks: [block],
      suggestions: [{ productId: cart, quantity: 1 }],
    });
  async function photo(index: number) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const [plate, x, y, w, h] = [
      [0, 542, 164, 453, 285],
      [1, 30, 233, 210, 231],
      [1, 275, 233, 205, 232],
      [0, 1297, 684, 207, 135],
      [0, 44, 210, 144, 122],
    ][index];
    canvas.width = w;
    canvas.height = h;
    if (images[plate]) {
      const img = new Image();
      img.src = images[plate];
      await img.decode();
      ctx.drawImage(img, x, y, w, h, 0, 0, w, h);
    } else {
      ctx.fillStyle = "#cdaf93";
      ctx.fillRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2);
      for (let i = 0; i < 18; i++) {
        ctx.rotate(Math.PI / 9);
        ctx.beginPath();
        ctx.ellipse(w / 6, 0, w / 4, 13 + index * 2, 0, 2 * Math.PI, 0);
        ctx.stroke();
      }
    }
    const blob = await new Promise<Blob>((r) =>
      canvas.toBlob((b) => r(b!), "image/jpeg", 0.96),
    );
    return (await tattooPhoto(
      new File([blob], "motif.jpg", { type: "image/jpeg" }),
      newId(),
    ))!;
  }
  let draft = "";
  for (const [i, days] of [8, 6, 2, 1, 0, 0].entries()) {
    const s = newPractice("TRAINING");
    if (s.type !== "TRAINING") throw Error();
    const at = new Date();
    at.setDate(at.getDate() - days);
    at.setHours(12, 0, 0, 0);
    const photos = i === 0 ? [] : [await photo(i - 1)];
    s.title = i === 1 || i === 5 ? "Dégradés noir et gris" : "Dégradés";
    s.at = at.toISOString();
    s.durationMinutes = i === 2 ? 120 : 90;
    s.support = "Peau synthétique";
    s.photoIds = photos.map((p) => p.id);
    s.practice!.media = photos.map((p) => ({ id: p.id, role: "result" }));
    if (i)
      s.practice!.blocks = [
        i === 2
          ? {
              ...block,
              voltage: 6.5,
              strokeMm: 3,
              cartridges: [find("Cartouches 1207M1")],
            }
          : block,
      ];
    await repo.sessions.savePractice(s, photos);
    if (i === 5) {
      draft = s.id;
      break;
    }
    const plan = await repo.sessions.preview(s.id, 1);
    await plan.confirm(undefined, {
      ...emptyReview(s.id),
      successes: "Dégradés plus réguliers",
      difficulties: "Transitions douces",
      next: "Travailler le balancier",
      objectiveIds: i < 3 ? goals.slice(0, 3) : [goals[0]],
      skills,
    });
    done.push(s.id);
  }
  await repo.learning.note(done[2], done[3], "Transitions plus régulières", 0);
  const clientId = await repo.clients.create(newId(), {
    firstName: "Léa",
    lastName: "Martin",
  });
  const projectId = (
    await repo.projects.create(newId(), clientId, {
      title: "Rose botanique",
      referenceIds: [],
    })
  ).id;
  const tattoo = newPractice("TATTOO");
  if (tattoo.type !== "TATTOO") throw Error();
  await repo.sessions.savePractice({
    ...tattoo,
    clientId,
    projectId,
    title: "Contours",
    placement: "Avant-bras",
    durationMinutes: 60,
    at: new Date().toISOString(),
  });
  return {
    done,
    draft,
    tattoo: tattoo.id,
    ink,
    cart,
    unknown,
    cup: find("Capsules L"),
    goals,
  };
}
export function concurrent(cart: string) {
  return repo.stock.correct({
    id: newId(),
    lotId: cart,
    delta: -1,
    reason: "Inventaire fictif",
    at: new Date().toISOString(),
  });
}

// Aucune donnée extérieure. On fabrique un JPEG paysage dont l’orientation
// EXIF 6 doit produire une copie portrait indépendante des métadonnées.
export async function rotated() {
  const c = document.createElement("canvas");
  c.width = 120;
  c.height = 60;
  const jpeg = atob(c.toDataURL("image/jpeg").split(",")[1]);
  const exif = [
    255, 225, 0, 34, 69, 120, 105, 102, 0, 0, 77, 77, 0, 42, 0, 0, 0, 8, 0, 1,
    1, 18, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0,
  ];
  return btoa(jpeg.slice(0, 2) + String.fromCharCode(...exif) + jpeg.slice(2));
}
export async function follow(id: string) {
  const row = await repo.get("sessions", id);
  await repo.sessions.followUp({
    id: newId(),
    at: new Date().toISOString(),
    sessionId: id,
    photoIds: row.photoIds,
    observations: "Suivi fictif conservé",
  });
}
export async function count() {
  return (await repo.list("documents")).length;
}
export async function cartridgeDebits(id: string, lot: string) {
  return (await repo.list("movements"))
    .filter((m) => m.sourceId === id && m.lotId === lot)
    .map((m) => m.delta);
}
