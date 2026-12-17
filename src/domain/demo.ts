import { empty, type Source } from "./dashboard";
const names = [
  "Cartouches 1205RL",
  "Cartouches 1203RL",
  "Cartouches 1005RL",
  "Cartouches 1207RS",
  "Cartouches 1207M1",
  "Encre noire",
  "Encre blanche",
  "Encre rouge",
  "Encre bleue",
  "Encre verte",
  "Gants nitrile",
  "Capsules",
  "Film protecteur",
  "Papier transfert",
  "Bande de grip",
  "Savon vert",
  "Vaseline",
  "Peau synthétique",
  "Draps d’examen",
];
// Projection éphémère, sans connexion à une base.
export function demonstration(now: Date): Source {
  const data = empty();
  function day(delta: number) {
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + delta,
      12,
    ).toISOString();
  }
  names.forEach((name, i) => {
    const id = crypto.randomUUID(),
      quantity = i === 0 ? 0 : [2, 6, 11].includes(i) ? 2 : 12 + i;
    data.products.push({
      name,
      id,
      reference: name.startsWith("Cartouches") ? name.slice(11) : "D-" + i,
      unit: "piece",
      alertAt: 3,
    });
    data.lots.push({
      id,
      productId: id,
      number: "LOT-" + (101 + i),
      expiresOn: i === 5 ? day(12).slice(0, 10) : undefined,
    });
    if (quantity)
      data.movements.push({
        id,
        lotId: id,
        sourceId: id,
        at: day(-40),
        sequence: 1,
        kind: "OPENING",
        delta: quantity,
        valueDeltaCents: quantity * 100,
      });
  });
  data.visits = [
    {
      id: "rose",
      name: "Rose botanique",
      at: day(-2),
      type: "TATTOO",
      durationMinutes: 45,
      skills: [],
      cost: 1240,
    },
    {
      id: "lignes",
      name: "Lignes et ombrages",
      at: day(-4),
      type: "TRAINING",
      durationMinutes: 60,
      skills: ["Lignes", "Ombrages"],
      cost: 630,
    },
    {
      id: "point",
      name: "Pointillisme",
      at: day(-7),
      type: "TRAINING",
      durationMinutes: 85,
      skills: ["Pointillisme"],
      cost: 740,
    },
    {
      id: "flash",
      name: "Croissant de lune",
      at: day(-10),
      type: "TATTOO",
      durationMinutes: 90,
      skills: [],
      cost: 1580,
    },
  ];
  data.finances = [
    { at: now.toISOString(), kind: "INCOME", amountCents: 128000 },
    { at: now.toISOString(), kind: "EXPENSE", amountCents: 32650 },
  ];
  return data;
}
