# Architecture locale

- src/main.tsx assemble React et la navigation par fragments. src/ui contient les composants graphiques. Tailwind et CSS gèrent les grilles, zones sûres iOS et préférences système. Cible Safari 17.5+ et navigateurs modernes.
- src/domain ne dépend ni du navigateur ni de React. Zod valide les préférences lues.
- src/persistence isole Dexie. Le composant demande une lecture initiale puis une écriture à chaque choix. Si IndexedDB échoue, l’affichage reste utilisable en mémoire.
- src/services enregistre le service worker uniquement en production. Vite génère manifest et précache Workbox. Les fragments restent sur index.html, sans réécriture serveur.

La base est liée à l’origine et au contexte du navigateur. Le cache de ressources est distinct des enregistrements IndexedDB. Aucun service de synchronisation, police distante, SDK analytique ou API métier. La configuration de construction et les dépendances sont verrouillées par package-lock.json.
