export function message(e: unknown) {
  if (e instanceof Error) {
    if (e.name === "QuotaExceededError" || /quota/i.test(e.message))
      return "Espace insuffisant. Aucune suppression automatique.";
    if (e.name === "Error") return e.message;
  }
  return "Opération impossible. Vérifiez le contenu, la compatibilité et le stockage.";
}
export function Secret({
  label,
  value,
  set,
}: {
  label: string;
  value: string;
  set: (s: string) => void;
}) {
  return (
    <label>
      {label}
      <input
        type="password"
        autoComplete="off"
        maxLength={512}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
export function NewSecret({
  value,
  set,
  repeat,
  confirm,
}: {
  value: string;
  set: (s: string) => void;
  repeat: string;
  confirm: (s: string) => void;
}) {
  return (
    <>
      <Secret
        label="Nouvelle phrase (15 caractères minimum)"
        value={value}
        set={set}
      />
      <Secret label="Confirmer la phrase" value={repeat} set={confirm} />
    </>
  );
}
