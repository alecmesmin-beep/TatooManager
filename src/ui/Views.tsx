import {
  ChevronRight,
  Monitor,
  Moon,
  SunMedium,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { theme, type Theme } from "../domain/theme";
import { Tools } from "./Tools";
export const panels: Record<string, string> = {
  sauvegardes: "Sauvegardes et restauration",
  stockage: "Stockage",
  apropos: "À propos",
};
export function SettingsView({
  page,
  mode,
  apply,
  demo,
  toggle,
  reset,
}: {
  page: string;
  mode: Theme;
  apply: (v: Theme) => void;
  demo: boolean;
  toggle: () => void;
  reset: () => void;
}) {
  if (!demo && panels[page])
    return (
      <>
        <h1>{panels[page]}</h1>
        <Tools key={page} initial={panels[page]} />
      </>
    );
  return (
    <>
      <h1>Paramètres</h1>
      <h2 className="section-title">Apparence</h2>
      <div className="modes">
        {theme.options.map((t, i) => {
          const Icon = [Monitor, SunMedium, Moon][i];
          return (
            <button key={t} aria-pressed={mode === t} onClick={() => apply(t)}>
              <Icon />
              {t}
            </button>
          );
        })}
      </div>
      <div className="surface config">
        <a className="row" href="#personnalisation">
          <SlidersHorizontal />
          <b>Personnalisation</b>
          <ChevronRight />
        </a>
        <button className="row" onClick={toggle}>
          <Sparkles />
          <div>
            <b>{demo ? "Quitter la démo" : "Mode démonstration"}</b>
            <span>
              {demo
                ? "Retrouver mes données locales"
                : "Explorer 21 références fictives sans modifier mes données"}
            </span>
          </div>
          <ChevronRight />
        </button>
        {demo && (
          <button
            className="row"
            onClick={() => {
              if (
                confirm(
                  "Remplacer uniquement la démo et perdre ses modifications temporaires ? Les données personnelles seront conservées.",
                )
              )
                reset();
            }}
          >
            Réinitialiser la démo
          </button>
        )}
      </div>
      {demo ? (
        <p className="reminder">
          Mode démo · Les réglages sont temporaires. Quittez la démo pour gérer
          les sauvegardes et le stockage.
        </p>
      ) : (
        <Tools key={page} initial={panels[page]} />
      )}
    </>
  );
}
