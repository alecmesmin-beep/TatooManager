import {
  newId,
  sessionInput,
  trainingDraft,
  draftInput,
  template,
  type PracticeDraft,
  type Row,
  type SessionInput,
} from "./entities";
import { invariant } from "./ledger";
import { manualMinutes, servicePrice } from "./tattooForm";

export function decimal(raw: string) {
  const v = raw.trim().replace(",", ".");
  if (!v) return undefined;
  invariant(
    /^\d+(\.\d+)?$/.test(v) && Number.isFinite(Number(v)),
    "Réglage invalide",
  );
  return Number(v);
}
export function ready(d: PracticeDraft): SessionInput {
  const { entry, ...rest } = d;
  const fields = entry
    ? {
        ...rest,
        durationMinutes: manualMinutes(entry.hours, entry.minutes),
        ...("price" in entry ? { priceCents: servicePrice(entry.price) } : {}),
      }
    : rest;
  const s = sessionInput.parse(fields);
  if (s.type === "TATTOO") {
    invariant(s.placement, "Emplacement requis");
    invariant(
      s.subject || (s.clientId && (s.projectId || s.pendingProject)),
      "Indiquez le projet ou le sujet personnel",
    );
  }
  return s;
}
export function configurations(s: PracticeDraft) {
  if (s.practice) return s.practice.blocks;
  if (!s.machine) return [];
  const { name, settings, ...values } = s.machine;
  return [
    {
      title: s.techniques[0] ?? name,
      machine: name,
      observations: settings,
      ...values,
      cartridges: [],
      inks: [],
    },
  ];
}
export function asPractice(
  s: PracticeDraft,
): NonNullable<PracticeDraft["practice"]> {
  return (
    s.practice ?? {
      format: 11 as const,
      blocks: configurations(s),
      media: s.photoIds.map((id) => ({ id, role: "result" as const })),
      doses: [],
      extras: [],
      suggestions: [],
    }
  );
}
export function newPractice(
  type: PracticeDraft["type"],
  model?: Row<"sessionTemplates">,
): PracticeDraft {
  invariant(
    !model || (!model.archivedAt && model.type === type),
    "Modèle incompatible",
  );
  const fields = {
    id: newId(),
    type,
    title: model?.name,
    techniques: model?.techniques ?? [],
    equipment: [],
    hygiene: [],
    photoIds: [],
    consumables: [],
    practice: {
      format: 11,
      preparation: model?.preparation,
      blocks: model?.blocks ?? [],
      media: [],
      doses: [],
      extras: [],
      suggestions: model?.suggestions ?? [],
    },
  };
  return type === "TATTOO"
    ? draftInput.parse({ ...fields, documentIds: [] })
    : trainingDraft.parse({
        ...fields,
        goals: [],
        skills: [],
        recommendedExercises: [],
      });
}
export function fromProject(project: Row<"projects">) {
  invariant(!project.archivedAt, "Projet archivé");
  return draftInput.parse({
    ...newPractice("TATTOO"),
    title: project.title,
    clientId: project.clientId,
    projectId: project.id,
  });
}

export function templateFrom(s: PracticeDraft, name: string) {
  const blocks = configurations(s).map(
    (
      { machine, cartridges, inks, voltage, strokeMm, needleProtrusionMm },
      index,
    ) => ({
      title: "Réglage " + (index + 1),
      machine,
      cartridges,
      inks,
      voltage,
      strokeMm,
      needleProtrusionMm,
    }),
  );
  return template.parse({
    id: newId(),
    name,
    type: s.type,
    techniques: s.techniques,
    blocks,
    suggestions: [],
    revision: 0,
    updatedAt: new Date().toISOString(),
  });
}
export function changeType(
  d: PracticeDraft,
  confirmed: boolean,
): PracticeDraft {
  invariant(
    confirmed && !d.photoIds.length,
    "Confirmez le changement et détachez les photos incompatibles",
  );
  const {
    id,
    revision,
    at,
    title,
    machine,
    durationMinutes,
    equipment,
    hygiene,
    techniques,
    observations,
    consumables,
    entry,
  } = d;
  const next = {
    ...newPractice(d.type === "TRAINING" ? "TATTOO" : "TRAINING"),
    id,
    revision,
    at,
    title,
    machine,
    durationMinutes,
    equipment,
    hygiene,
    techniques,
    observations,
    consumables,
    practice: asPractice(d),
  };
  const time = entry && { hours: entry.hours, minutes: entry.minutes };
  return next.type === "TRAINING"
    ? trainingDraft.parse({ ...next, entry: time })
    : draftInput.parse({ ...next, entry: time && { ...time, price: "" } });
}

// Les propositions sont des intentions sans lot. Chaque décision explicite
// remplace une proposition par des sorties réelles ou la retire du brouillon.
export function resolveProposal(
  s: PracticeDraft,
  index: number,
  choice:
    | { kind: "remove" }
    | {
        kind: "confirm";
        productId: string;
        quantity: number;
        lines: { lotId: string; quantity: number }[];
        extra?: boolean;
      },
  lots: Row<"lots">[],
  products: Row<"products">[],
): PracticeDraft {
  const practice = structuredClone(asPractice(s));
  invariant(practice.suggestions[index], "Proposition absente");
  practice.suggestions.splice(index, 1);
  const consumables = structuredClone(s.consumables);
  if (choice.kind === "confirm") {
    invariant(
      products.some((p) => p.id === choice.productId && !p.archivedAt),
      "Produit absent ou archivé",
    );
    invariant(
      choice.quantity > 0 &&
        choice.lines.reduce((n, x) => n + x.quantity, 0) === choice.quantity,
      "Répartition incomplète",
    );
    for (const line of choice.lines) {
      invariant(
        Number.isSafeInteger(line.quantity) &&
          line.quantity > 0 &&
          lots.some(
            (l) =>
              l.id === line.lotId &&
              l.productId === choice.productId &&
              !l.archivedAt,
          ),
        "Lot incompatible",
      );
      const old = consumables.find((x) => x.lotId === line.lotId);
      if (old) old.quantity += line.quantity;
      else consumables.push({ ...line });
    }
    if (choice.extra && !practice.extras.includes(choice.productId))
      practice.extras.push(choice.productId);
  }
  return { ...s, practice, consumables };
}
