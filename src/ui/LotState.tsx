import type { Portion } from "./Product";
export function tone(b: Portion) {
  return b.block === "Quarantaine"
    ? "held"
    : b.block === "À documenter"
      ? "unknown"
      : b.block
        ? "red"
        : b.watch
          ? "warm"
          : "green";
}
export function flag(b: Portion) {
  return b.block
    ? "⊘ " + b.block
    : b.watch
      ? "◷ " + b.days + " j restants"
      : "✓ Disponible";
}
export function States({ parts }: { parts: Portion[] }) {
  const groups = new Map<string, number>();
  for (const b of parts)
    groups.set(flag(b), (groups.get(flag(b)) ?? 0) + b.amount);
  return (
    <>
      {Array.from(groups, ([name, n]) => (
        <small
          className={tone(parts.find((b) => flag(b) === name)!)}
          key={name}
        >
          {n} · {name}{" "}
        </small>
      ))}
    </>
  );
}
