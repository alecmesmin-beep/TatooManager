import { civil } from "./lots";
import type { Row } from "./entities";
import type { Visit } from "./dashboard";
import { configurations } from "./practice";
import { displayName } from "./clients";
import { invariant } from "./ledger";
type Session = Row<"sessions">;
type Final = Extract<Session, { status: "FINAL" }>;
type Annotation = Row<"sessionAnnotations">;
export type Period = 7 | 30 | "all";
export type Filter = Session["type"] | "all";
export function shift(date: Date, days: number) {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + days,
    12,
  );
}
export function practiceTime<
  T extends Pick<Visit, "id" | "type" | "at" | "durationMinutes">,
>(visits: T[], now: Date, period: Period = 30, type: Filter = "TRAINING") {
  const start = period === "all" ? "" : civil(shift(now, 1 - period)),
    end = civil(now);
  const rows = Array.from(new Map(visits.map((v) => [v.id, v])).values())
    .filter((v) => {
      const date = civil(new Date(v.at));
      return (
        (type === "all" || v.type === type) && date >= start && date <= end
      );
    })
    .sort(
      (a, b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id),
    );
  const minutes = rows.reduce((n, r) => n + r.durationMinutes, 0);
  const bars: { from: string; to: string; minutes: number }[] = [];
  if (period !== "all") {
    for (let i = 1 - period; i <= 0; i++) {
      const date = shift(now, i),
        day = civil(date);
      if (period === 7 || !bars.length || date.getDay() === 1)
        bars.push({ from: day, to: day, minutes: 0 });
      bars.at(-1)!.to = day;
    }
  } else if (rows.length) {
    const d = new Date(rows.at(-1)!.at);
    for (
      let cursor = new Date(d.getFullYear(), d.getMonth(), 1, 12);
      cursor <= shift(now, 0);
      cursor.setMonth(cursor.getMonth() + 1)
    ) {
      const last = civil(
        new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0),
      );
      bars.push({
        from: civil(cursor),
        to: last > end ? end : last,
        minutes: 0,
      });
    }
  }
  for (const v of rows) {
    const day = civil(new Date(v.at));
    const bar = bars.find((b) => b.from <= day && day <= b.to);
    if (bar) bar.minutes += v.durationMinutes;
  }
  return { rows, minutes, total: rows.length, bars };
}
export function summary(s: Session, a?: Annotation) {
  const training = s.type === "TRAINING" ? s : undefined;
  return {
    title:
      s.title ??
      s.techniques[0] ??
      (s.type === "TATTOO"
        ? (s.placement ?? "Tatouage")
        : (s.goals[0] ?? "Entraînement")),
    blocks: configurations(s),
    photos:
      s.practice?.media ??
      s.photoIds.map((id) => ({ id, role: "result" as const })),
    successes: a?.successes ?? training?.progress,
    difficulties: a?.difficulties ?? training?.difficulties,
    next: a?.next ?? training?.recommendedExercises.join("\n"),
    feedback: a?.feedback ?? training?.selfAssessment,
    changes: a?.changes,
    skills: [
      ...new Set([
        ...(training?.skills ?? []),
        ...Object.values(a?.skillNames ?? {}),
      ]),
    ],
    updatedAt: a?.updatedAt,
  };
}
export function history(
  rows: Session[],
  clients: Row<"clients">[],
  projects: Row<"projects">[],
  query = "",
  filter: Filter = "all",
) {
  const fold = (s: string) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const matches = rows.filter((s) => {
    if (filter !== "all" && s.type !== filter) return false;
    const names: string[] = [];
    if (s.type === "TATTOO") {
      const client = clients.find((c) => c.id === s.clientId);
      names.push(
        s.subject
          ? "Tatouage personnel"
          : client
            ? displayName(client)
            : "Client non renseigné",
        projects.find((p) => p.id === s.projectId)?.title ??
          s.pendingProject?.title ??
          "",
      );
    }
    const day = s.at ? civil(new Date(s.at)) : "";
    return [
      summary(s).title,
      ...names,
      day,
      day.split("-").reverse().join("/"),
      ...s.techniques,
      ...configurations(s).map((b) => b.title),
    ].some((v) => fold(v).includes(fold(query)));
  });
  return {
    drafts: matches
      .filter((s) => s.status === "DRAFT")
      .sort(
        (a, b) =>
          Date.parse(b.updatedAt ?? b.at ?? "1970-01-01") -
            Date.parse(a.updatedAt ?? a.at ?? "1970-01-01") ||
          a.id.localeCompare(b.id),
      ),
    finals: matches
      .filter((s) => s.status === "FINAL")
      .sort(
        (a, b) =>
          Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id),
      ),
  };
}
export function pair(a: string, b: string) {
  invariant(a !== b, "Choisissez deux séances distinctes");
  return a < b ? [a, b] : [b, a];
}
export function compare(s: Final, a?: Annotation, photoId?: string) {
  const fields = summary(s, a),
    results = fields.photos.filter((m) => m.role === "result");
  invariant(
    !photoId || results.some((m) => m.id === photoId),
    "Réalisation incompatible",
  );
  return { session: s, ...fields, photoId: photoId ?? results[0]?.id };
}
