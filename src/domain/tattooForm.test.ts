import { it, expect } from "vitest";
import {
  openTattoo,
  returnToTattoo,
  servicePrice,
  tattooDraft,
} from "./tattooForm";
import { newId } from "./entities";
it("U01 C09 S02 S03 saisie incomplète, annulation et retour depuis le projet", () => {
  const form = openTattoo(newId());
  form.price = "12,3";
  form.fields.observations = "Fictif";
  expect(() => tattooDraft(form)).toThrow();
  expect(returnToTattoo(form)).toBe(form);
  const projectId = newId(),
    clientId = newId();
  const next = returnToTattoo(form, { kind: "client", clientId, projectId });
  expect(next.fields.observations).toBe("Fictif");
  expect(form.fields.clientId).toBeUndefined();
  Object.assign(next.fields, {
    at: new Date().toISOString(),
    durationMinutes: 10,
    machine: { name: "Test" },
  });
  const input = tattooDraft(next);
  expect(input).toMatchObject({
    clientId,
    projectId,
    id: form.fields.id,
    priceCents: 1230,
  });
  expect(openTattoo(input.id, input).price).toBe("12,30");
});
it("F01 prix en centimes exacts", () => {
  expect(servicePrice(" ")).toBeUndefined();
  expect(servicePrice("0,00")).toBe(0);
  expect(servicePrice("1.01")).toBe(101);
  for (const value of ["-1", "12,001", "1e5", "99999999999999,99"])
    expect(() => servicePrice(value)).toThrow();
});
