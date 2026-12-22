import { sessionInput } from "./entities";
import { selectSubject, type Selection, type TattooInput } from "./clients";
import { invariant } from "./ledger";

// État éphémère détenu par le profil appelant. Une saisie incomplète
// reste éditable, sans générer une nouvelle intention lors d'un retour.
export type TattooForm = {
  fields: Partial<TattooInput> & Pick<TattooInput, "id" | "type">;
  price: string;
};
export function openTattoo(id: string, saved?: TattooInput): TattooForm {
  invariant(!saved || saved.id === id, "Brouillon différent");
  const cents = saved?.priceCents;
  return {
    fields: saved ?? {
      id,
      type: "TATTOO",
      consumables: [],
      photoIds: [],
      documentIds: [],
      equipment: [],
      techniques: [],
      hygiene: [],
    },
    price:
      cents === undefined
        ? ""
        : Math.floor(cents / 100) + "," + String(cents % 100).padStart(2, "0"),
  };
}
export function returnToTattoo(
  state: TattooForm,
  choice?: Selection,
): TattooForm {
  if (!choice) return state;
  return { ...state, fields: selectSubject(state.fields, choice) };
}
export function servicePrice(raw: string) {
  const value = raw.trim();
  if (!value) return undefined;
  invariant(/^\d{1,14}([.,]\d{1,2})?$/.test(value), "Prix invalide");
  const [units, decimals = ""] = value.split(/[.,]/);
  const cents = Number(units + decimals.padEnd(2, "0"));
  invariant(Number.isSafeInteger(cents), "Prix trop élevé");
  return cents;
}
export function tattooDraft(state: TattooForm) {
  const input = sessionInput.parse({
    ...state.fields,
    priceCents: servicePrice(state.price),
  });
  invariant(input.type === "TATTOO", "Tatouage requis");
  return input;
}

import { draftInput, newId, type Unfinished } from "./entities";
export function manualMinutes(hours: string, minutes: string) {
  invariant(
    /^\d{0,6}$/.test(hours) &&
      /^\d{0,2}$/.test(minutes) &&
      Number(minutes) < 60,
    "Indiquez les heures et de 0 à 59 minutes.",
  );
  const n = Number(hours) * 60 + Number(minutes);
  invariant(n > 0, "Saisissez la durée de la séance.");
  return n;
}
export type WorkingTattoo = Unfinished & {
  entry: NonNullable<Unfinished["entry"]>;
};
export function workingTattoo(
  id: string,
  saved?: Unfinished,
  clientId?: string,
  projectId?: string,
): WorkingTattoo {
  const s = saved
    ? draftInput.parse(saved)
    : draftInput.parse({
        ...openTattoo(id).fields,
        clientId,
        projectId,
        at: new Date().toISOString(),
      });
  const n = s.durationMinutes;
  return {
    ...s,
    entry: s.entry ?? {
      price:
        s.priceCents === undefined
          ? ""
          : (s.priceCents / 100).toFixed(2).replace(".", ","),
      hours: n ? String(Math.floor(n / 60)) : "",
      minutes: n ? String(n % 60) : "",
      projectTitle: s.pendingProject?.title,
    },
  };
}
export function readyTattoo(d: WorkingTattoo) {
  const { entry, ...fields } = d;
  invariant(
    fields.clientId || fields.subject,
    "Choisissez un client ou un tatouage personnel.",
  );
  invariant(
    !fields.clientId || fields.projectId || fields.pendingProject,
    "Choisissez un projet ou indiquez son nom.",
  );
  invariant(fields.at, "Indiquez la date.");
  invariant(fields.placement?.trim(), "Indiquez l’emplacement.");
  invariant(fields.machine?.name.trim(), "Indiquez la machine.");
  return tattooDraft({
    fields: {
      ...fields,
      durationMinutes: manualMinutes(entry.hours, entry.minutes),
    },
    price: entry.price,
  });
}
export function proposeProject(d: WorkingTattoo, title: string): WorkingTattoo {
  return {
    ...d,
    projectId: undefined,
    pendingProject: title.trim()
      ? { id: d.pendingProject?.id ?? newId(), title }
      : undefined,
    entry: { ...d.entry, projectTitle: title },
  };
}
