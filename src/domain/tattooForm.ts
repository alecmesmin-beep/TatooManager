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
