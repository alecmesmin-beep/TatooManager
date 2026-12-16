# Vérifications

Avec Node 24, Git et npm ci, installer Chromium via npx playwright install chromium webkit. npm run check enchaîne ESLint, Prettier, contrôle des chemins Git, Vitest, TypeScript strict, construction et Playwright sur le port 4173 libre. Pour isoler une panne, lancer npm run lint, npm test, npm run typecheck, npm run build puis npm run e2e. CHROMIUM_PATH permet de choisir un Chromium système pour le projet chromium uniquement. WebKit sous Linux ne reproduit pas toutes les particularités de Safari iOS.

Vitest vérifie le thème et le repli Zod. Playwright exécute la suite sous Chromium et WebKit. Il contrôle le manifeste et les PNG, ouvre un module, sélectionne le thème, vérifie IndexedDB et recharge après coupure réseau sur trois largeurs. Les requêtes observées sont contrôlées pendant ces parcours. Cette couverture ne garantit pas l’absence de fuite sur des parcours futurs.

Avant livraison, contrôler sur iPhone réel l’installation Safari, la relance depuis l’écran d’accueil hors réseau, la rotation, les zones sûres, VoiceOver et les trois thèmes avec changement système. Simuler le refus du stockage, tester une mise à jour avec deux onglets puis contrôler les ressources dans l’inspecteur réseau. N’utiliser que des données fictives.

## Validation sur iPhone

Utiliser Safari en navigation normale sur un iPhone à jour, avec le réseau actif. Noter le modèle, la version iOS et les étapes en échec. Aucun dossier réel ne doit être utilisé.

- [ ] Ouvrir le site HTTPS depuis Pages. Vérifier le tableau de bord et la mention « Disponible hors connexion ».
- [ ] Toucher Partager, puis « Sur l’écran d’accueil ». Activer « Ouvrir comme app web » si proposé, vérifier le nom TatooManager et toucher Ajouter.
- [ ] Ouvrir depuis l’icône étoilée en ligne. Vérifier le mode autonome et attendre à nouveau « Disponible hors connexion ». Safari et l’application installée peuvent avoir des stockages distincts.
- [ ] Tester Accueil, le volet Stocks et Paramètres en portrait et paysage. Vérifier la lisibilité et l’accès aux boutons près de l’encoche et de la barre d’accueil.
- [ ] Tester Clair, Sombre puis Système en changeant l’apparence iOS. Sélectionner ensuite Sombre.
- [ ] Fermer complètement l’application via le sélecteur d’apps. Activer le mode avion et couper le Wi-Fi. Relancer par l’icône, retrouver le thème sombre et naviguer sans écran blanc.
- [ ] Toujours hors ligne, sélectionner Clair puis fermer et relancer. Vérifier le choix. Rétablir le réseau et confirmer que la navigation et le thème sont conservés.
