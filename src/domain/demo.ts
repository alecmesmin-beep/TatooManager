import { proportional } from "./ledger";
import { civil } from "./lots";
import { icons, newId } from "./entities";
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
  "Capsules L",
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
  data.categories = icons
    .slice(0, 6)
    .map((icon, position) => ({ id: newId(), name: icon, icon, position }));
  data.brands = [{ id: newId(), name: "Mast Pro" }];
  names.forEach((name, i) => {
    const id = crypto.randomUUID(),
      quantity = [0, 13, 2, 15, 16, 4, 2, 8, 7, 9, 22, 10][i] ?? 12 + i;
    const category =
      i < 5 ? 0 : i < 10 ? 1 : [3, 2, 3, 4, 4, 2, 2, 5, 2][i - 10];
    const reference = category === 0 ? name.slice(11) : "D-" + i;
    data.products.push({
      name,
      id,
      reference,
      categoryId: data.categories[category].id,
      ...(category === 0
        ? {
            brandId: data.brands[0].id,
            customUnit: "cartouche",
            diameter: i === 2 ? 0.3 : 0.35,
            configuration:
              i === 3 ? "Round Shader" : i === 4 ? "Magnum" : "Round Liner",
            needles: Number(reference.slice(2, 4)),
            taper: "Long",
            pack: { name: "boîte", size: 20, cents: 2400 },
            target: 20,
          }
        : category === 1
          ? {
              customUnit: "flacon",
              color: name.slice(6),
              capacity: 30,
              pack: { name: "flacon", size: 1, cents: 1400 },
              target: 3,
            }
          : i === 10
            ? {
                customUnit: "paire",
                model: "Taille M",
                pack: { name: "boîte", size: 50, cents: 1200 },
              }
            : i === 11
              ? {
                  cupSize: "L",
                  pack: { name: "sachet", size: 100, cents: 600 },
                  target: 100,
                }
              : {}),
      unit: "piece",
      alertAt: category === 0 ? 5 : i === 11 ? 20 : 2,
    });
    data.lots.push({
      id,
      productId: id,
      number: i === 5 ? "NO-17" : "LOT-" + (101 + i),
      expiresOn: day(i === 6 ? 12 : i === 5 ? 195 : 500).slice(0, 10),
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
        valueDeltaCents: proportional(
          data.products[i].pack?.cents ?? 0,
          quantity,
          data.products[i].pack?.size ?? 1,
        ),
        unknownPrice: data.products[i].pack?.cents === undefined,
      });
  });
  const black = data.products[5];
  const on = (delta: number) =>
    civil(new Date(now.getFullYear(), now.getMonth(), now.getDate() + delta));
  data.lots[5].bottles = Array.from({ length: 4 }, (_, i) => ({
    key: newId(),
    level: i ? 30000000 : 22500000,
    price: 1400,
    capacity: 30000000,
    opened: i ? undefined : { date: on(-171), unit: "mois", duration: 6 },
  }));
  for (const [number, delta] of [
    ["MP-48", 14],
    ["CF-09", -1],
  ] as const) {
    const id = newId();
    data.lots.push({
      id,
      productId: black.id,
      number,
      expiresOn: on(delta),
      bottles: [
        { key: newId(), capacity: 30000000, level: 30000000, price: 1400 },
      ],
    });
    data.movements.push({
      id,
      lotId: id,
      sourceId: id,
      at: day(-40),
      sequence: 1,
      kind: "OPENING",
      delta: 1,
      valueDeltaCents: 1400,
    });
  }
  data.products = [
    0, 1, 2, 5, 10, 3, 4, 6, 11, 7, 8, 9, 12, 13, 14, 15, 16, 17, 18,
  ].map((i) => data.products[i]);
  const base = data.products[8];
  const links: Record<string, string> = { L: base.id };
  for (const size of ["S", "M"] as const) {
    const id = newId();
    links[size] = id;
    data.products.push({
      ...base,
      id,
      cupSize: size,
      name: "Capsules " + size,
      reference: "CAP-" + size,
    });
    data.lots.push({
      ...data.lots[11],
      id,
      productId: id,
      number: "CAP-" + size + "-01",
    });
    data.movements.push({
      id,
      lotId: id,
      sourceId: id,
      at: day(-40),
      sequence: 1,
      kind: "OPENING",
      delta: 10,
      valueDeltaCents: proportional(base.pack!.cents!, 10, base.pack!.size),
    });
  }
  data.operations = { links };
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
