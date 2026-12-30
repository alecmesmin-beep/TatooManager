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

## 0.3.0 — mission 02

- Sauvegarde chiffrée .tmbak, vérification en mémoire et restauration atomique après aperçu et confirmation.
- Rappels, suivi des exports, surveillance de l’espace et demande de persistance.
- Migration additive Dexie v3. Les données locales restent en clair.

## 0.3.1 — mission 02A validée

- Suppression du verrouillage applicatif à la demande de l’utilisateur après les essais 0.3.0. L’accès dépend désormais de la sécurité de l’appareil.
- Migration Dexie v4 ciblée, activation du Service Worker sans intervention sur l’ancien écran et accès direct au prochain lancement.
- Conservation du format TMBAK v1, du chiffrement AES-256-GCM et de la lecture des sauvegardes 0.3.0. Tests de mise à jour avec la version précédemment publiée.

## 0.4.0 — mission 03 en validation

- Missions 02 et 02A validées sur iPhone réel en 0.3.1. PR nº 3 fusionnée après contrôles réussis.
- Interface Tattoo Premium, thèmes or sur noir et or sur ivoire, logo et icônes, illustrations et polices locales.
- Tableau de bord en lecture seule, navigation à cinq accès, recherche locale, menus et actions à venir.
- Personnalisation dans settings et sauvegardes. Lecture maintenue des copies 0.3.0 et 0.3.1. Aucune réécriture de la base v4 au démarrage.
- Démonstration en mémoire, tests de migration et de séparation, captures de cinq largeurs. Aucune reprise des anciens stocks fictifs.

## 0.5.0 — mission 04, en validation

- Direction artistique de la mission 03 et six maquettes de la mission 04 approuvées. Catalogue, fiches, illustrations locales, photos, catégories, favoris, tris et filtres.
- Entrées et sorties avec aperçu, valorisation par conditionnement, journal et mise à jour réactive de l’accueil. Réapprovisionnement, budget, partage volontaire et CSV contrôlé.
- Démo interactive en mémoire. Icônes euro et explications sur la persistance iOS. Copies 0.3.0, 0.3.1 et 0.4.0 lisibles. Conservation de la structure Dexie v4.
- Tests et [procédure iPhone](docs/TESTING.md#mission-04). La mission 05 reste en attente.

## 0.6.0 — lots et péremptions, en validation

- Réceptions et retraits par lot, étiquettes locales, régularisation, rebut et quarantaine motivée.
- Échéance par flacon et alertes par catégorie. Réassort calculé sur le disponible.
- Schéma Dexie 5, sauvegardes chiffrées 0.6.0, lecture des sauvegardes antérieures.

## 0.6.1 — mission 05A en validation

- Filtres combinés et mémorisés dans Cartouches, propositions locales à vérifier pour les références reconnues.
- Flacons par lot, jauge et prix à réception. Consommation en ml ou capsules, correction de niveau, fin et rebut motivé.
- Schéma Dexie 6 et sauvegardes chiffrées compatibles en lecture avec la 0.6.0. Démonstration isolée incluant NO-17. Aucun déploiement de cette mission.

## 0.7.0 — mission 06 validée sur iPhone par Alec

- Journal local par jour avec recherche, filtres, répartition, variations du disponible et valorisations historiques.
- Inventaires par périmètre, brouillon, contrôle des conflits, régularisation des écarts et comptes rendus.
- Sélection des flacons ouverts, volumes utilisables, valeurs restantes, historique simplifié et dosage de plusieurs tailles avec sorties liées.
- Schéma Dexie 7 additif et sauvegardes chiffrées compatibles en lecture depuis 0.3.0. Cache PWA inchangé.

## 0.7.1 — mission 06A validée sur iPhone par Alec

- Regroupement des utilisations, filtres par jours civils, coûts historiques et sous-totaux.
- Trois références de capsules dans la nouvelle démo. Répartition volontaire des anciens lots génériques et contrôle des centimes.
- Aperçu des deux formats de photo et cadrage non destructif. Évolution additive Dexie 8.

### Finitions 06A — retour iPhone du 18 décembre 2026

- Tri français des lignes du catalogue après filtrage et avant pagination. Deux préférences locales distinctes pour le profil personnel et la démo.
- Ligne Capsules dépliable, sous-total visible et seuils individuels. Les références sans taille conservent leurs soldes.
- Détail des coûts par utilisation et choix de la ligne à consulter ou à corriger. Les variations et les identifiants restent accessibles dans les détails techniques.
- Regroupement visuel des flacons par produit, lot, motif et échéance avec accès individuel. Aucun changement de schéma, de sauvegarde ou de stratégie de cache.

### Mission 06A — présentation des capsules

- Vignette commune et pastilles d’état par taille dans les stocks. Les commandes individuelles restent accessibles en dépliant la famille.
- Illustrations vectorielles locales communes aux stocks et au dosage, avec remplissage dans le dosage. Aucun changement de schéma, de sauvegarde ou de cache.

### Clôture des missions 06 et 06A

Alec a validé les deux missions après ses essais sur iPhone. La [PR nº 8](https://github.com/alecmesmin-beep/TatooManager/pull/8) précède la [PR nº 9](https://github.com/alecmesmin-beep/TatooManager/pull/9). La clôture conserve la version 0.7.1, le schéma Dexie 8 et le [format de sauvegarde chiffrée](docs/BACKUP.md).

- [Contrôles de la mission 06](https://github.com/alecmesmin-beep/TatooManager/actions/runs/50187654838) avec 66 tests Vitest et 78 parcours Playwright réussis.
- [Contrôles de la version 0.7.1 validée](https://github.com/alecmesmin-beep/TatooManager/actions/runs/50327116329) avec 72 tests Vitest et 98 parcours Playwright réussis.

## 0.8.0 — mission 07 validée sur iPhone par Alec

- Offres par fournisseur, favori indépendant du prix, brouillons et confirmation avec remises et port ventilés au centime.
- Réceptions partielles ou groupées, clôture des reliquats, paiement unique et remboursements datés.
- Schéma 9 additif et sauvegardes compatibles avec les huit versions antérieures. Conservation des valeurs historiques.
- Démo locale persistante, isolée et réinitialisable.
- Barre à six accès, raccourcis et compteurs de commandes distincts des alertes.
- Fournisseurs, comparateur, reprise du panier hors ligne, répartition de la liste d’achat et aperçu détaillé des coûts.
- Réceptions par conditionnement ou par unité, lots multiples et lien entre le bon et le journal.
- Achats et remboursements accessibles depuis Finances. Clôture sans crédit automatique.

Alec a validé les fonctionnalités et la présentation après ses essais sur iPhone. La [PR nº 10](https://github.com/alecmesmin-beep/TatooManager/pull/10) établit la 0.8.0 comme version de référence. Les [contrôles automatisés](https://github.com/alecmesmin-beep/TatooManager/actions/runs/50823747064) de la version prévisualisée couvrent 94 tests Vitest et 110 parcours Playwright.

## 0.9.0 — mission 08 clôturée

- Répertoire, recherche, archives réversibles, projets multi-séances et agrégats des prix de prestation.
- Modèle de saisie TATTOO réutilisable, brouillons révisés, sujet personnel explicite, regroupement historique contrôlé et finalisation atomique.
- Dexie 10, stockage des médias et reprise des neuf versions antérieures de sauvegardes. Les visites de démo et les séances ajoutées coexistent.
- Accès par Plus, actions rapides et Séances. Recherche, archives, historique, retouche et zoom local.
- Brouillons incomplets persistants par profil, durée manuelle, consommation uniquement lors de la confirmation finale.
- Récapitulatif des séances : nom du client lié, mention personnelle ou client non renseigné en doré sous le titre des tatouages. Présentation des entraînements inchangée.

Alec a validé la mission 08 sur iPhone, y compris la dernière modification du récapitulatif des séances. La [PR nº 11](https://github.com/alecmesmin-beep/TatooManager/pull/11) établit la 0.9.0 comme version de référence. Les [228 contrôles automatisés](https://github.com/alecmesmin-beep/TatooManager/actions/runs/51121343195) de la version testée couvrent les [43 scénarios](docs/CLIENTS_TESTS.md).

## Mission 09 — phase 1 en revue

- [Audit de la base 0.9.0 et plan de développement](docs/SEANCES.md), avec [70 scénarios prévus](docs/SEANCES_TESTS.md).
- Documentation uniquement. Version de référence, schéma Dexie 10 et sauvegardes inchangés.

## 0.10.0 — mission 09 clôturée

Alec a validé les fonctionnalités, l’interface et l’ergonomie sur iPhone. La [PR nº 12](https://github.com/alecmesmin-beep/TatooManager/pull/12) conserve le chemin et l’identité de l’application installée.

### Données et services

- Dexie 11 additif, sauvegardes chiffrées et lecture des dix versions antérieures.
- Brouillons révisés, réglages multiples et confirmation atomique des quantités, dosages et coûts historiques.
- Bilans indépendants, compétences, objectifs, modèles, comparaison et progression sur dates civiles.
- [Bilan technique](docs/SEANCES_PHASE_DEUX.md) et [matrice](docs/SEANCES_TESTS.md). Phase 2 validée par Alec.

### Interfaces

- Intégration de la saisie manuelle, des bilans, de la progression, des comparaisons, des objectifs et des modèles aux services Dexie 11.
- Historique filtrable, miniatures, navigation à six accès et identité client dorée restaurée également sur les brouillons.
- Aperçu des lots, doses, capsules liées, suppléments et coûts partiels, avec actualisation après conflit et confirmation explicite.
- [Rapport des interfaces](docs/SEANCES_PHASE_TROIS.md) et [matrice individuelle](docs/SEANCES_TESTS.md). Les huit conditions physiques sans compte rendu individuel restent identifiées.

## Mission 10 · phase 1 · étude sans livraison

- [Audit du registre et de la vigilance](docs/TRACABILITE.md) et [matrice des 88 scénarios](docs/TRACABILITE_TESTS.md). La version officielle reste 0.10.0, schéma 11.
