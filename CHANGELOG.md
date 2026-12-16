# Historique

## 0.1.0 — socle validé

- Initialisation React, TypeScript, Vite et Tailwind avec navigation mobile et thèmes locaux.
- Ajout du manifeste, du cache hors connexion, des tests, de la CI et des protections Git.
- Documentation des phases futures, des deux types de séances et des risques de stockage.

## Mission 00B — validation sur iPhone

- Ajout des tests WebKit aux contrôles Chromium et vérification de la portée du service worker.
- Icône Apple Touch opaque de 180 × 180 pixels. Seul ce nouveau chemin d’image rejoint la liste des fichiers autorisés.
- Prévisualisation statique indépendante sur la branche preview/mission-00.
- L’utilisateur a confirmé sur iPhone réel l’installation, l’affichage, la navigation, les thèmes, le fonctionnement hors connexion et la persistance des préférences. PR nº 1 fusionnée après contrôles réussis.

## 0.2.0 — mission 01 validée

- Migration additive vers Dexie v2 avec conservation de settings et refus des bases plus récentes.
- Schémas Zod stricts et repositories pour le catalogue, les stocks, les achats, les dossiers, les séances et les finances.
- Journal transactionnel, coûts historiques, inventaires et recherche bidirectionnelle après archivage.
- Tests avec fake-indexeddb et parcours supplémentaires dans Chromium et WebKit. Interface conservée, seul le numéro de version affiché change.
- Version 0.2.0 validée sur iPhone réel avant fusion de la PR nº 2. Thème précédent conservé, interface, navigation, hors connexion et persistance opérationnels. Aucune anomalie signalée.

## 0.3.0 — mission 02 en validation

- Sauvegarde chiffrée .tmbak, vérification en mémoire et restauration atomique après aperçu et confirmation.
- Verrou de l’interface, rappels, suivi des exports, surveillance de l’espace et demande de persistance.
- Migration additive Dexie v3. Les données locales restent en clair. Face ID et chiffrement au repos restent à étudier sur une origine dédiée.
