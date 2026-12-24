import { z } from "zod";

export const id = z.uuidv4().toLowerCase();
export const newId = () => crypto.randomUUID();
export const label = z.string().trim().min(1).max(200);
const notes = z.string().trim().max(4000);
const timestamp = z.iso.datetime({ offset: true });
export const count = z.int().nonnegative();
export const quantity = count.positive();
export const cents = count;
const named = { id, name: label };
const archived = { archivedAt: timestamp.optional() };
export const directory = z.strictObject({ ...named, ...archived });
export const offer = z.strictObject({
  id,
  productId: id,
  reference: label,
  pack: label,
  size: quantity,
  price: cents.optional(),
  at: timestamp,
  ...archived,
});
export const vendor = directory.extend({
  email: z.email().optional(),
  website: label.optional(),
  contact: label.optional(),
  phone: label.optional(),
  address: notes.optional(),
  terms: notes.optional(),
  shippingCents: cents.optional(),
  notes: notes.optional(),
});
export const supplier = vendor.extend({ offers: z.array(offer).optional() });
export const discount = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("amount"), value: cents }),
  z.strictObject({ kind: z.literal("bps"), value: count.max(10000) }),
]);
export const cartLine = z.strictObject({
  id,
  productId: id,
  offerId: id.optional(),
  pack: label,
  size: quantity,
  packs: quantity,
  price: cents.optional(),
  discount: discount.optional(),
});
export const cart = z.strictObject({
  lines: z.array(cartLine),
  discount: discount.optional(),
  expected: z.iso.date().optional(),
});
export const allocation = z.strictObject({
  gross: cents,
  lineDiscount: cents,
  globalDiscount: cents,
  net: cents,
  shipping: cents,
  delivered: cents,
});
export const purchaseInfo = z.strictObject({
  version: z.literal(1),
  supplier: label,
  total: cents,
  discount: discount.optional(),
  expected: z.iso.date().optional(),
  intent: id,
});
export const frozenLine = cartLine.omit({ id: true, productId: true }).extend({
  position: count,
  name: label,
  reference: label,
  price: cents,
  base: cents.optional(),
  vendorRef: label.optional(),
  capacity: quantity.optional(),
  cost: allocation,
});
export const settlement = z.strictObject({
  id,
  at: timestamp,
  amountCents: quantity,
  reason: label.optional(),
});

export const icons = [
  "Cartouches",
  "Encres",
  "Hygiène",
  "Protections",
  "Transfert",
  "Entraînement",
  "Accessoires",
] as const;
const selections = z.array(label);
export const facets = z.strictObject({
  configuration: selections,
  diameter: selections,
  needles: selections,
  taper: selections,
  brand: selections,
  status: selections,
  favorite: z.boolean(),
});
export const category = directory.extend({
  icon: z.enum(icons).optional(),
  position: count.optional(),
  presets: z.array(z.strictObject({ name: label, filters: facets })).optional(),
  cups: z.tuple([quantity, quantity, quantity]).optional(),
  tracked: z.boolean().optional(),
  warning: count.optional(),
  urgent: count.optional(),
});
export const packaging = z.strictObject({
  name: label,
  size: quantity,
  cents: cents.optional(),
});
export const product = directory.extend({
  crop: z
    .strictObject({
      x: z.number().min(0).max(100),
      y: z.number().min(0).max(100),
      zoom: z.number().min(1).max(4),
    })
    .optional(),
  cupSize: z.enum(["S", "M", "L"]).optional(),
  reference: label,
  categoryId: id,
  brandId: id.optional(),
  unit: z.enum(["piece", "ml", "µl", "g", "mg", "mm"]),
  alertAt: count,
  customUnit: label.optional(),
  pack: packaging.optional(),
  model: label.optional(),
  description: notes.optional(),
  notes: notes.optional(),
  location: label.optional(),
  target: count.optional(),
  favorite: z.boolean().optional(),
  preferredSupplier: id.optional(),
  photoId: id.optional(),
  diameter: z.number().positive().max(10).optional(),
  configuration: label.optional(),
  needles: quantity.optional(),
  taper: label.optional(),
  color: label.optional(),
  range: label.optional(),
  capacity: z.number().positive().optional(),
});
export const opened = z.strictObject({
  date: z.iso.date(),
  duration: quantity.max(9999),
  unit: z.enum(["jours", "mois", "ans"]),
});
export const cup = z.strictObject({
  productId: id.optional(),
  size: z.enum(["S", "M", "L"]),
  capacity: quantity,
  number: quantity,
  fill: z.union([z.literal(25), z.literal(50), z.literal(75), z.literal(100)]),
});
export const dose = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("ml"), volume: quantity }),
  cup.extend({ mode: z.literal("capsules") }),
  z.strictObject({
    mode: z.literal("mix"),
    lines: z.array(cup).min(1).max(50),
  }),
  z.strictObject({ mode: z.literal("adjust"), volume: quantity }),
  z.strictObject({ mode: z.literal("finish") }),
  z.strictObject({ mode: z.literal("discard") }),
]);
export const inkLog = z.strictObject({
  related: id.optional(),
  id,
  productId: id,
  lotId: id,
  key: label,
  at: timestamp,
  reason: label,
  input: dose,
  before: count.optional(),
  after: count,
  capacity: quantity.optional(),
  price: z.number().nonnegative().optional(),
  cost: z.number().nonnegative().optional(),
  sessionId: id.optional(),
});
export const bottle = z.strictObject({
  key: label,
  opened: opened.optional(),
  spent: z.boolean().optional(),
  exit: z.enum(["finished", "discarded", "transfer"]).optional(),
  capacity: quantity.optional(),
  level: count.optional(),
  price: z.number().nonnegative().optional(),
  logs: z.array(inkLog).optional(),
});
export const lot = z.strictObject({
  id,
  productId: id,
  number: label.nullable(),
  expiresOn: z.iso.date().optional(),
  monthOnly: z.boolean().optional(),
  held: z.boolean().optional(),
  events: z
    .array(
      z.strictObject({
        at: timestamp,
        reason: label,
        action: label,
        availableDelta: z.int().optional(),
      }),
    )
    .optional(),
  bottles: z.array(bottle).optional(),
  ...archived,
});
export const client = z.strictObject({
  id,
  alias: z.string().trim().min(1).max(401),
  lastName: label.optional(),
  firstName: label.optional(),
  comment: notes.optional(),
  revision: count.optional(),
  email: z.email().optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9][0-9 ()-]{4,24}$/)
    .optional(),
  ...archived,
});
export const documentSchema = z
  .strictObject({
    id,
    clientId: id.optional(),
    subject: z.literal("SELF").optional(),
    kind: z.enum(["PHOTO", "CONSENT", "DOCUMENT", "PRODUCT_PHOTO"]),
    originalType: z
      .string()
      .regex(/^image\/(jpeg|png|webp|heic|heif|avif)$/i)
      .optional(),
    at: timestamp,
    file: z.instanceof(Blob).refine((b) => b.size > 0, "Fichier vide"),
  })
  .refine(
    (row) =>
      row.kind === "PRODUCT_PHOTO"
        ? !row.clientId &&
          (row.originalType
            ? row.originalType === row.file.type &&
              row.file.size <= 20 * 1024 * 1024
            : row.file.type === "image/jpeg" && row.file.size <= 512 * 1024)
        : row.kind === "PHOTO" || row.clientId !== undefined,
    "Client requis pour ce document",
  )
  .refine(
    (row) => row.kind !== "PHOTO" || row.file.type.startsWith("image/"),
    "Image requise",
  )
  .refine(
    (d) => !d.subject || (d.kind === "PHOTO" && !d.clientId),
    "Photo personnelle incompatible",
  );
export const order = z.strictObject({
  id,
  supplierId: id,
  reference: label.optional(),
  at: timestamp,
  shippingCents: cents,
  draft: cart.optional(),
  revision: quantity.optional(),
  purchase: purchaseInfo.optional(),
  closure: z
    .strictObject({ id, at: timestamp, reason: label.optional() })
    .optional(),
  payment: settlement.optional(),
  refunds: z.array(settlement).optional(),
});
export const orderLine = z.strictObject({
  id,
  orderId: id,
  productId: id,
  quantity,
  unitPriceCents: cents.optional(),
  frozen: frozenLine.optional(),
  cancelled: count.optional(),
});
export const receipt = z.strictObject({
  request: z.string().optional(),
  id,
  supplierId: id,
  reference: label,
  at: timestamp,
});
export const receiptLine = z.strictObject({
  id,
  receiptId: id,
  orderLineId: id,
  lotId: id,
  quantity,
  unitPriceCents: cents.optional(),
  start: count.optional(),
  valueCents: cents.optional(),
});
export const adjustment = z.strictObject({
  id,
  lotId: id,
  at: timestamp,
  reason: label,
  unitCostCents: cents.optional(),
});
export const correction = adjustment.extend({
  delta: z.int().refine((n) => n !== 0),
});
export const inventory = adjustment.extend({ counted: count });
export const opening = z.strictObject({
  id,
  at: timestamp,
  quantity,
  unitCostCents: cents,
});
export const movement = z
  .strictObject({
    id,
    lotId: id,
    at: timestamp,
    sequence: quantity,
    sourceId: id,
    kind: z.enum(["OPENING", "RECEIPT", "CORRECTION", "INVENTORY", "SESSION"]),
    delta: z.int(),
    valueDeltaCents: z.int(),
    reason: label.optional(),
    counted: count.optional(),
    pricing: packaging.optional(),
    offset: count.optional(),
    operationId: id.optional(),
    bottles: z.array(label).optional(),
    received: z.iso.date().optional(),
    supplier: label.optional(),
    photoId: id.optional(),
    note: notes.optional(),
    transfer: id.optional(),
    availableDelta: z.int().optional(),
    related: id.optional(),
    inventory: z.boolean().optional(),
    unknownPrice: z.boolean().optional(),
    split: id.optional(),
  })
  .refine((row) => {
    switch (row.kind) {
      case "SESSION":
        return row.delta < 0;
      case "OPENING":
        return row.delta > 0 && row.sequence === 1;
      case "RECEIPT":
        return row.delta > 0;
      case "INVENTORY":
        return row.counted !== undefined && !!row.reason;
      case "CORRECTION":
        return row.delta !== 0 && !!row.reason;
    }
  }, "Mouvement incohérent");
export const sessionType = z.enum(["TRAINING", "TATTOO"]);
const texts = z.array(label);
const unique = <T>(values: T[]) => new Set(values).size === values.length;
const ids = z.array(id).refine(unique);
export const project = z.strictObject({
  id,
  clientId: id,
  title: label,
  note: notes.optional(),
  plannedCents: cents.optional(),
  referenceIds: ids,
  coverId: id.optional(),
  createdAt: timestamp,
  updatedAt: timestamp,
  completedAt: timestamp.optional(),
  revision: count,
  ...archived,
});
const setting = z.number().nonnegative().optional();
export const configuration = z.strictObject({
  title: label,
  machine: label.optional(),
  cartridges: ids,
  inks: ids,
  voltage: setting,
  strokeMm: setting,
  needleProtrusionMm: setting,
  observations: notes.optional(),
});
const proposal = z.strictObject({ productId: id, quantity });
const generic = configuration.omit({ observations: true });
const editable = { id, revision: count, updatedAt: timestamp };
const skill = z.strictObject({
  ...editable,
  ...archived,
  name: label,
  level: z
    .enum(["À travailler", "En progression", "À consolider", "Acquis"])
    .optional(),
});
const objective = z.strictObject({
  ...editable,
  ...archived,
  title: label,
  note: notes.optional(),
  status: z.enum(["À commencer", "En cours", "Atteint"]),
});
export const template = z.strictObject({
  ...editable,
  ...archived,
  name: label,
  type: sessionType,
  techniques: texts,
  blocks: z.array(generic),
  suggestions: z.array(proposal),
  preparation: notes.optional(),
});
const comparisonNote = z
  .strictObject({ ...editable, left: id, right: id, note: notes })
  .refine((r) => r.left < r.right);
export const annotation = z.strictObject({
  ...editable,
  successes: notes.optional(),
  difficulties: notes.optional(),
  changes: notes.optional(),
  next: notes.optional(),
  feedback: z.string().max(16000).optional(),
  objectiveIds: ids,
  skills: ids,
  skillNames: z.record(id, label),
});
export const sessionDose = z.strictObject({
  id,
  productId: id,
  lotId: id,
  key: label,
  before: quantity,
  opening: opened.optional(),
  skip: z.boolean().optional(),
  input: z.discriminatedUnion("mode", [dose.options[0], dose.options[2]]),
});
export const practice = z.strictObject({
  format: z.literal(11),
  preparation: notes.optional(),
  blocks: z.array(configuration),
  media: z
    .array(
      z.strictObject({
        id,
        role: z.enum(["reference", "result"]),
        caption: notes.optional(),
      }),
    )
    .refine((v) => unique(v.map((x) => x.id))),
  doses: z
    .array(sessionDose)
    .max(100)
    .refine((v) => unique(v.map((x) => x.id))),
  extras: ids,
  suggestions: z.array(proposal),
});
const proof = z.strictObject({
  partial: z.boolean(),
  inkCents: cents,
  products: z
    .array(z.strictObject({ id, name: label, reference: label }))
    .refine((v) => unique(v.map((x) => x.id))),
});
export const learningSchemas = {
  sessionAnnotations: annotation,
  skills: skill,
  objectives: objective,
  sessionTemplates: template,
  comparisonNotes: comparisonNote,
};
const consumption = z.strictObject({ lotId: id, quantity });
const common = {
  revision: count.optional(),
  title: label.optional(),
  practice: practice.optional(),
  updatedAt: timestamp.optional(),
  id,
  at: timestamp,
  durationMinutes: quantity,
  equipment: texts,
  consumables: z
    .array(consumption)
    .refine((rows) => unique(rows.map((r) => r.lotId)), "Lot répété"),
  machine: z
    .strictObject({
      name: label,
      settings: notes.optional(),
      voltage: z.number().nonnegative().optional(),
      strokeMm: z.number().nonnegative().optional(),
      needleProtrusionMm: z.number().nonnegative().optional(),
    })
    .optional(),
  techniques: texts,
  photoIds: ids,
  observations: notes.optional(),
  hygiene: z.array(z.strictObject({ item: label, checked: z.boolean() })),
};
const training = z.strictObject({
  ...common,
  type: z.literal("TRAINING"),
  support: label.optional(),
  goals: texts,
  skills: texts,
  selfAssessment: notes.optional(),
  difficulties: notes.optional(),
  progress: notes.optional(),
  recommendedExercises: texts,
});
const tattoo = z.strictObject({
  ...common,
  type: z.literal("TATTOO"),
  clientId: id.optional(),
  placement: label.optional(),
  subject: z.literal("SELF").optional(),
  projectId: id.optional(),
  pendingProject: z.strictObject({ id, title: label }).optional(),

  priceCents: cents.optional(),
  documentIds: ids,
});
const unfinished = tattoo
  .partial({ durationMinutes: true, machine: true, at: true })
  .extend({
    entry: z
      .strictObject({
        price: z.string().max(40),
        hours: z.string().max(6),
        minutes: z.string().max(3),
        projectTitle: z.string().max(200).optional(),
      })
      .optional(),
  });
export type Unfinished = z.infer<typeof unfinished>;
export const trainingDraft = training
  .partial({ durationMinutes: true, machine: true, at: true })
  .extend({
    entry: z
      .strictObject({ hours: z.string().max(6), minutes: z.string().max(3) })
      .optional(),
  });
export type PracticeDraft = Unfinished | z.infer<typeof trainingDraft>;
function validSubject(s: PracticeDraft) {
  if (s.type === "TRAINING") return true;
  if (s.subject)
    return (
      !s.clientId && !s.projectId && !s.pendingProject && !s.documentIds.length
    );
  if (!s.clientId)
    return (
      !s.projectId &&
      !s.pendingProject &&
      !s.photoIds.length &&
      !s.documentIds.length
    );
  return !(s.projectId && s.pendingProject);
}
export const draftInput = unfinished.refine(
  validSubject,
  "Sujet ou projet incompatible",
);
export const sessionInput = z
  .discriminatedUnion("type", [training, tattoo])
  .refine(validSubject, "Sujet ou projet incompatible")
  .refine((s) => !!s.machine || !!s.practice, "Machine manquante");
const final = {
  proof: proof.optional(),
  status: z.literal("FINAL"),
  consumableCostCents: cents,
};
const draft = { status: z.literal("DRAFT") };
export const session = z
  .union([
    trainingDraft
      .extend(draft)
      .refine(
        (s) => !!s.practice || training.extend(draft).safeParse(s).success,
      ),
    unfinished.extend(draft),
    training.extend(final),
    tattoo
      .extend({ ...final, placement: label })
      .refine(
        (s) => !!(s.clientId || s.subject) && !s.pendingProject,
        "Client ou tatouage personnel requis",
      ),
  ])
  .refine(validSubject, "Sujet ou projet incompatible")
  .refine((s) => {
    if (
      !s.practice &&
      (s.updatedAt ||
        (s.type === "TRAINING" &&
          (s.revision !== undefined || s.title || s.support)))
    )
      return false;
    if (!s.practice)
      return s.status === "DRAFT"
        ? s.type === "TATTOO" || !!s.machine
        : !!s.machine && !s.proof;
    const p = s.practice;
    return (
      !!s.updatedAt &&
      !!s.revision &&
      s.photoIds.length === p.media.length &&
      p.media.every((m, i) => m.id === s.photoIds[i]) &&
      (s.status === "DRAFT" ||
        (!!s.proof &&
          !p.suggestions.length &&
          (s.type === "TRAINING" || !!s.subject || !!s.projectId)))
    );
  }, "Carnet incomplet");
export const healing = z.strictObject({
  id,
  sessionId: id,
  at: timestamp,
  observations: label,
  photoIds: ids,
});
export const financeInput = z.strictObject({
  id,
  categoryId: id,
  kind: z.enum(["EXPENSE", "INCOME", "INVESTMENT"]),
  amountCents: quantity,
  at: timestamp,
  sessionId: id.optional(),
  label,
});
export const finance = financeInput
  .extend({
    sessionType: sessionType.optional(),
    paidOrderId: id.optional(),
    refundOrderId: id.optional(),
    paymentId: id.optional(),
  })
  .refine((row) => !!row.sessionType === !!row.sessionId);

export const schemas = {
  ...learningSchemas,
  categories: category,
  brands: directory,
  suppliers: supplier,
  products: product,
  lots: lot,
  clients: client,
  projects: project,
  documents: documentSchema,
  orders: order,
  orderLines: orderLine,
  receipts: receipt,
  receiptLines: receiptLine,
  movements: movement,
  sessions: session,
  healing,
  financialCategories: directory,
  finances: finance,
};
export type Store = keyof typeof schemas;
export type Row<K extends Store> = z.infer<(typeof schemas)[K]>;
export type SessionInput = z.infer<typeof sessionInput>;

export const countLine = z.strictObject({
  productId: id,
  lotId: id.optional(),
  key: label.optional(),
  title: z.string(),
  expected: count,
  pack: quantity,
  stamp: z.string(),
  units: z.string(),
  boxes: z.string(),
  level: z.string(),
  prior: count.optional(),
  price: z.number().nonnegative().optional(),
  size: quantity.optional(),
});
export const sheet = z.strictObject({
  id,
  at: timestamp,
  reason: z.string().max(180),
  lines: z.array(countLine),
  related: id.optional(),
});
export const operations = z.strictObject({
  capacities: z.tuple([quantity, quantity, quantity]).optional(),
  links: z.partialRecord(z.enum(["S", "M", "L"]), id).optional(),
  last: z.enum(["S", "M", "L"]).optional(),
  draft: sheet.optional(),
  reports: z.array(sheet).optional(),
});
export type Sheet = z.infer<typeof sheet>;
export type CountLine = z.infer<typeof countLine>;
export type Operations = z.infer<typeof operations>;

export function resultIds(s: Row<"sessions">) {
  return (
    s.practice?.media.filter((m) => m.role === "result").map((m) => m.id) ??
    s.photoIds
  );
}
