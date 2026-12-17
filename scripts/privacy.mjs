import { execFileSync } from "node:child_process";
const allowed =
  /^(?:(?:src|e2e)\/[\w./-]+\.tsx?|src\/style\.css|docs\/[A-Z_]+\.md|README\.md|AGENTS\.md|CHANGELOG\.md|public\/(?:emblem\.svg|(?:engraving|rose|catalogue)\.webp)|public\/icon-(?:180|192|512)\.png|package(?:-lock)?\.json|tsconfig\.json|(?:vite|playwright)\.config\.ts|eslint\.config\.js|index\.html|\.gitignore|\.prettierignore|\.github\/workflows\/ci\.yml|scripts\/privacy\.mjs|\.githooks\/pre-commit)$/;
const files = execFileSync("git", ["ls-files", "-z"], {
  encoding: "utf8",
}).split("\0");
if (
  files.some(
    (file) =>
      file &&
      (!allowed.test(file) ||
        (file !== "docs/BACKUP.md" && /backup|sauvegarde|private/i.test(file))),
  )
)
  throw new Error(
    "Fichier hors liste autorisée. Retirer les données privées de l’index avant commit.",
  );
