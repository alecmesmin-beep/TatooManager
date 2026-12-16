# Vérifications

Avec Node 24, Git et npm ci, installer Chromium via npx playwright install chromium. npm run check enchaîne ESLint, Prettier, contrôle des chemins Git, Vitest, TypeScript strict, construction et Playwright sur le port 4173 libre. Pour isoler une panne, lancer npm run lint, npm test, npm run typecheck, npm run build puis npm run e2e. CHROMIUM_PATH permet de choisir un Chromium système.

Vitest vérifie le thème et le repli Zod. Playwright contrôle le manifeste et les PNG, ouvre un module, sélectionne le thème, vérifie IndexedDB et recharge après coupure réseau sur trois largeurs. Les requêtes observées sont contrôlées pendant ces parcours. Cette couverture ne garantit pas l’absence de fuite sur des parcours futurs.

Avant livraison, contrôler sur iPhone réel l’installation Safari, la relance depuis l’écran d’accueil hors réseau, la rotation, les zones sûres, VoiceOver et les trois thèmes avec changement système. Simuler le refus du stockage, tester une mise à jour avec deux onglets puis contrôler les ressources dans l’inspecteur réseau. N’utiliser que des données fictives.
