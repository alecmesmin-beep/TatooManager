# Mission 10 · Matrice initiale de phase 1

[Contrat proposé](TRACABILITE.md) · 88 critères distincts du cahier V1. Comptage par critère, indépendant du nombre de tests. 3 contrôles d'audit et 85 critères futurs. Aucun essai physique de mission 10 effectué.

## Plan de preuve

Les chemins après « prévu » sont des destinations proposées, sans fichier ni résultat revendiqué. Chaque test portera son ID. D = domaine Vitest, P = persistance isolée Vitest, E = Playwright Chromium et WebKit, I = vérification physique distincte. Pour chaque future ligne, remplacer la limite par fichier et titre effectifs, résultat par niveau, lien CI, preuve et limites résiduelles. Documenter l'échec initial et sa reprise éventuelle. Ni PDF, ni copie chiffrée, ni données personnelles dans les artefacts.

## Jeu fictif reproductible proposé

Horloge locale figée au 29/12/2026, Europe/Paris, dates d'expiration futures sauf variante dédiée. Réinitialiser une base isolée pour chaque cas. Prendre avant/après un état des tables, révision, soldes, coûts et empreintes de pièces. Une lecture, un export ou une annulation n'écrit rien. Une transition réussie ajoute un seul événement et avance la révision une fois.

- A = Mast Pro 1205RL ELT. A1 MP-260815 reçu 20, A2 MP-260620 reçu 10, A3 épuisé et archivé. Produit B, autre variante et autre UUID de lot portant aussi MP-260815. Deux clients fictifs homonymes C1 et C2, projets distincts, un nom de produit modifié après finalisation.
- S1 de C1 le 19 décembre, A1 × 1, A2 × 1, F1 du lot E1 avec 800 000 nL attestés (deux capsules M de capacité fictive 800 000 nL à 50 %). F2 du même lot distinct. S2 personnel le 18, A1 × 1. S3 entraînement le 16, A1 × 1. S5 brouillon avec A1. Autre séance de C2 sur B. Retrait indépendant A1 × 2. Solde A1 attendu 15, dont 3 unités sorties en 3 séances et 2 sorties hors séance. Filtre humain A1 = 2 séances et 2 unités. Solde A2 = 9. Ne pas reprendre les chiffres décoratifs des planches.
- S4 ancien TATTOO sans client et produit sans suivi, type inconnu et relation cassée sur jeux de projection séparés, sans falsifier une archive valide. Tester T05 par deux dosages du même lot et T10 par le lien explicite capsule-dose. Variantes indépendantes : taille S en supplément, F2, blocage après brouillon, double rappel, expiration, collisions et dates limites. Pour D05 et D09 simuler les fautes, ne jamais saturer le téléphone.
- Recette iPhone après autorisation seulement. S06, B04, I01, I02, I03, D06, D07 et U02 de la mission 09 restent sans confirmation individuelle. Garder la distinction entre les deux matrices.

## Audit

| ID  | Scénario                                          | Attendu                                                    | Niveau | État   | Preuve ou fichier prévu et limites                                                                                         |
| --- | ------------------------------------------------- | ---------------------------------------------------------- | ------ | ------ | -------------------------------------------------------------------------------------------------------------------------- |
| A01 | Audit main, version, SHA, PR12, schéma, docs      | Base réelle confirmée ou divergence bloquante documentée   | Audit  | Réussi | [Référence et CI](TRACABILITE.md#a01-et-a02--référence-vérifiée-le-30-décembre-2026), aucune vérification sur appareil.    |
| A02 | Rejouer les suites existantes                     | Résultats avant changement documentés, aucun test supprimé | D/P/E  | Réussi | [npm run check](https://github.com/alecmesmin-beep/TatooManager/actions/runs/52780951659) · socle seulement, WebKit en CI. |
| A03 | Cartographier mouvements/consommations/lot/flacon | Sources d'autorité et clés stables, ambiguïtés identifiées | Audit  | Réussi | [Contrat et limites historiques](TRACABILITE.md#a03--modèle-de-lecture), analyse statique uniquement.                      |

## Recherche

| ID  | Scénario                                       | Attendu                                                    | Niveau | État       | Preuve ou fichier prévu et limites                                           |
| --- | ---------------------------------------------- | ---------------------------------------------------------- | ------ | ---------- | ---------------------------------------------------------------------------- |
| R01 | Ouvrir Plus > Traçabilité                      | Six accès conservés, quatre entrées et export accessibles  | D/E    | À réaliser | prévu · src/domain/traceSearch.test.ts + e2e/mission10.spec.ts · sans preuve |
| R02 | Recherche nom/prénom client, accent/casse      | Résultats pertinents ; normalisation, pas de fusion        | D/E    | À réaliser | prévu · src/domain/traceSearch.test.ts + e2e/mission10.spec.ts · sans preuve |
| R03 | Deux clients homonymes                         | Deux identités et historiques distincts                    | D/E    | À réaliser | prévu · src/domain/traceSearch.test.ts + e2e/mission10.spec.ts · sans preuve |
| R04 | Recherche complète/partielle MP-260815         | Lots homonymes distincts, produit/réception identifiables  | D/E    | À réaliser | prévu · src/domain/traceSearch.test.ts + e2e/mission10.spec.ts · sans preuve |
| R05 | Recherche produit, référence, variante, flacon | Résultats typés ; correspondance sans doublon              | D/E    | À réaliser | prévu · src/domain/traceSearch.test.ts + e2e/mission10.spec.ts · sans preuve |
| R06 | Appliquer plusieurs filtres simultanés         | Intersection exacte, portée et compteurs cohérents         | D/E    | À réaliser | prévu · src/domain/traceSearch.test.ts + e2e/mission10.spec.ts · sans preuve |
| R07 | Bornes civiles inclusives, dates identiques    | Séances aux deux bornes incluses, tri stable               | D/E    | À réaliser | prévu · src/domain/traceSearch.test.ts + e2e/mission10.spec.ts · sans preuve |
| R08 | Date début après fin, filtre vide              | Erreur explicite ou état vide ; aucune écriture            | D/E    | À réaliser | prévu · src/domain/traceSearch.test.ts + e2e/mission10.spec.ts · sans preuve |
| R09 | Retour depuis détail, réinitialisation         | Filtres conservés puis défauts rétablis                    | D/E    | À réaliser | prévu · src/domain/traceSearch.test.ts + e2e/mission10.spec.ts · sans preuve |
| R10 | Lot épuisé, archivé, sans consommation         | Accessible dans portée annoncée, pas de fausse utilisation | D/E    | À réaliser | prévu · src/domain/traceSearch.test.ts + e2e/mission10.spec.ts · sans preuve |
| R11 | Base vide et requête sans résultat             | État vide explicite, navigation possible                   | D/E    | À réaliser | prévu · src/domain/traceSearch.test.ts + e2e/mission10.spec.ts · sans preuve |
| R12 | Nombreuses entrées avec mêmes dates            | Pagination exhaustive, pas de répétition ni saut           | D/E    | À réaliser | prévu · src/domain/traceSearch.test.ts + e2e/mission10.spec.ts · sans preuve |

## Traçabilité

| ID  | Scénario                                                          | Attendu                                                         | Niveau | État       | Preuve ou fichier prévu et limites                                             |
| --- | ----------------------------------------------------------------- | --------------------------------------------------------------- | ------ | ---------- | ------------------------------------------------------------------------------ |
| T01 | S1 client, S2 personnel, S3 entraînement, S4 ancien, S5 brouillon | Types distincts ; humain inclut S1/S2/S4, exclut S3/S5          | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T02 | Activer entraînements dans la vue lot/registre                    | Inclus uniquement dans la portée choisie, étiquetés             | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T03 | Ancienne séance type inconnu                                      | Inconnu explicite, non classée arbitrairement                   | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T04 | Deux lots d'un produit dans S1                                    | Deux affectations historiques visibles, séance comptée une fois | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T05 | Deux lignes d'un lot dans même séance                             | Quantités exactes, unique séance impactée                       | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T06 | Encre en volume et mouvement de fin de flacon                     | Pas de double quantité ni double coût                           | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T07 | Capsules générées par dosage et capsules supplémentaires          | Quantités par taille exactes, aucune double comptabilisation    | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T08 | Configurations multiples avec même cartouche, modèle et brouillon | Aucun usage en plus des sorties finalisées                      | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T09 | Sortie manuelle sans relation séance                              | Section mouvement sans séance, aucun client inventé             | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T10 | Sortie manuelle avec lien historique attesté                      | Lien direct préservé, pas de double projection                  | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T11 | Renommage/archivage produit et modification de prix actuel        | Snapshot historique et coûts anciens inchangés                  | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T12 | Lot absent requis, provenance inconnue, relation cassée           | Manque identifié, aucune valeur reconstruite arbitrairement     | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T13 | Produit non suivi par lot selon modèle                            | Non applicable, pas d'anomalie injustifiée                      | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T14 | Quantité 0, quantité inconnue et unité différente                 | États distincts, aucun total incohérent                         | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T15 | Ancienne péremption absente, valeur actuelle présente             | Valeur actuelle étiquetée séparément ; historique inconnu       | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |
| T16 | Consultation répétée des vues et export                           | Tables métier, transactions, soldes et coûts inchangés          | D/P    | À réaliser | prévu · src/domain/trace.test.ts + src/persistence/trace.test.ts · sans preuve |

## Clients

| ID  | Scénario                                         | Attendu                                                      | Niveau | État       | Preuve ou fichier prévu et limites                                     |
| --- | ------------------------------------------------ | ------------------------------------------------------------ | ------ | ---------- | ---------------------------------------------------------------------- |
| C01 | Ouvrir client C1, plusieurs projets/séances      | Seulement ses séances, rattachement stable                   | D/E    | À réaliser | prévu · src/domain/trace.test.ts + e2e/mission10.spec.ts · sans preuve |
| C02 | Client archivé et tatouage personnel             | Client accessible selon règles ; personnel hors fiche client | D/E    | À réaliser | prévu · src/domain/trace.test.ts + e2e/mission10.spec.ts · sans preuve |
| C03 | Ancien TATTOO sans client                        | « Client non renseigné », pas « Tatouage personnel »         | D/E    | À réaliser | prévu · src/domain/trace.test.ts + e2e/mission10.spec.ts · sans preuve |
| C04 | Lien fiche client, séance et lot depuis la trace | Destinations correctes, retour sans perte de contexte        | D/E    | À réaliser | prévu · src/domain/trace.test.ts + e2e/mission10.spec.ts · sans preuve |

## Lots

| ID  | Scénario                                            | Attendu                                                  | Niveau | État       | Preuve ou fichier prévu et limites                                     |
| --- | --------------------------------------------------- | -------------------------------------------------------- | ------ | ---------- | ---------------------------------------------------------------------- |
| L01 | A1 : 20 reçues, 3 séances ×1, 2 sorties hors séance | 3 unités en séance, 2 autres, solde officiel 15          | D/E    | À réaliser | prévu · src/domain/trace.test.ts + e2e/mission10.spec.ts · sans preuve |
| L02 | A1 portée humaine vs toutes utilisations            | 2 unités/2 séances vs 3/3, portée lisible                | D/E    | À réaliser | prévu · src/domain/trace.test.ts + e2e/mission10.spec.ts · sans preuve |
| L03 | A1 et B portent le même numéro fabricant            | Lots internes distincts, aucun mélange                   | D/E    | À réaliser | prévu · src/domain/trace.test.ts + e2e/mission10.spec.ts · sans preuve |
| L04 | Deux flacons du lot E1, dosages différents          | Identité et quantités par flacon conservées              | D/E    | À réaliser | prévu · src/domain/trace.test.ts + e2e/mission10.spec.ts · sans preuve |
| L05 | Quantité initiale inconnue, ajustements/retours     | Solde officiel, pas de formule ou jauge trompeuse        | D/E    | À réaliser | prévu · src/domain/trace.test.ts + e2e/mission10.spec.ts · sans preuve |
| L06 | Historique produit multi-lots et ancienne variante  | IDs corrects et lots non fusionnés, unités distinctes    | D/E    | À réaliser | prévu · src/domain/trace.test.ts + e2e/mission10.spec.ts · sans preuve |
| L07 | Trois dernières utilisations et accès à toutes      | Chaque session réelle retrouvable, tri et comptes exacts | D/E    | À réaliser | prévu · src/domain/trace.test.ts + e2e/mission10.spec.ts · sans preuve |

## Vigilance

| ID  | Scénario                                                    | Attendu                                                                 | Niveau | État       | Preuve ou fichier prévu et limites                                              |
| --- | ----------------------------------------------------------- | ----------------------------------------------------------------------- | ------ | ---------- | ------------------------------------------------------------------------------- |
| V01 | Passer un lot admissible en surveillance                    | Motif/date et événement persistants ; pas de blocage supplémentaire     | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V02 | Passer un lot en rappel/blocage                             | Statut visible, indisponibilité, aucun mouvement ni coût                | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V03 | Laisser motif vide ou annuler confirmation                  | Aucune mutation                                                         | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V04 | Liste d'impact avec plusieurs lignes d'une séance           | Compteurs distincts par séance/client et type                           | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V05 | Deux lots rappelés utilisés dans une même séance            | Compteur global de séances distinct, liens vers deux lots               | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V06 | Entraînement, personnel et client dans l'impact             | Types étiquetés, scope annoncé, aucune alerte envoyée                   | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V07 | Tenter de choisir le lot bloqué dans nouvelle séance        | Refus/motif, pas de réservation, aucun stock débité                     | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V08 | Brouillon antérieur au blocage, finalisation                | Refus transactionnel, brouillon intact                                  | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V09 | Concurrence blocage vs finalisation                         | Résultat sérialisé/cohérent ; blocage antérieur interdit sortie         | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V10 | Reprendre modèle/ancienne config, action rapide             | Pas de contournement du blocage                                         | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V11 | Doser un flacon dont le lot est bloqué                      | Refus, niveau et capsules inchangés                                     | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V12 | Déblocage explicite avec motif                              | Événement conservé ; seulement restriction signalement levée            | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V13 | Lot expiré/archivé/épuisé également bloqué, puis débloqué   | Reste inadmissible selon restrictions existantes                        | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V14 | Double appui/rejeu de changement de statut                  | Pas de duplication pour la même intention                               | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V15 | Échec simulé pendant l'écriture statut/historique           | Tout ou rien, état antérieur cohérent                                   | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V16 | Après blocage : ajustement/retour autorisé existant         | Opération de stock distincte selon domaine, pas de consommation masquée | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V17 | Liste informations manquantes, plusieurs manques par séance | Comptes uniques et types de manque détaillés                            | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |
| V18 | Recharger, passer hors ligne, revenir sur vigilance         | Statut et historique persistants, n'affectent pas les anciennes séances | D/P/E  | À réaliser | prévu · src/persistence/vigilance.test.ts + e2e/vigilance.spec.ts · sans preuve |

## Exports

| ID  | Scénario                                                     | Attendu                                                                    | Niveau | État       | Preuve ou fichier prévu et limites                                                                                     |
| --- | ------------------------------------------------------------ | -------------------------------------------------------------------------- | ------ | ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| E01 | Export global, période et types par défaut                   | PDF local ; client/personnel et ancien TATTOO, sans entraînement/brouillon | D/E    | À réaliser | prévu · src/services/registerPdf.test.ts + e2e/registerPdf.spec.ts · sans preuve                                       |
| E02 | Export global avec entraînements activés                     | Entraînements explicitement étiquetés                                      | D/E    | À réaliser | prévu · src/services/registerPdf.test.ts + e2e/registerPdf.spec.ts · sans preuve                                       |
| E03 | Export C1 et sélection manquante                             | Seulement C1 ; sélection requise, aucun autre client                       | D/E    | À réaliser | prévu · src/services/registerPdf.test.ts + e2e/registerPdf.spec.ts · sans preuve                                       |
| E04 | Export lot A1 malgré numéro partagé par B                    | Seulement A1 ; impact, statut daté, mouvements séparés                     | D/E    | À réaliser | prévu · src/services/registerPdf.test.ts + e2e/registerPdf.spec.ts · sans preuve                                       |
| E05 | Export bornes inclusives et filtre incomplet                 | Périmètre affiché, lignes/compteurs cohérents                              | D/E    | À réaliser | prévu · src/services/registerPdf.test.ts + e2e/registerPdf.spec.ts · sans preuve                                       |
| E06 | Export d'une sélection vide                                  | État vide ou PDF vide clairement annoncé, aucun résultat inventé           | D/E    | À réaliser | prévu · src/services/registerPdf.test.ts + e2e/registerPdf.spec.ts · sans preuve                                       |
| E07 | PDF plusieurs pages, accents, texte long                     | Fichier ouvre, lisible, pagination, en-têtes et toutes lignes              | D/E    | À réaliser | prévu · src/services/registerPdf.test.ts + e2e/registerPdf.spec.ts · sans preuve                                       |
| E08 | Absence photos/contacts/notes/secrets, nom de fichier        | Minimisation et nom non nominatif, avertissement préalable                 | D/E    | À réaliser | prévu · src/services/registerPdf.test.ts + e2e/registerPdf.spec.ts · sans preuve                                       |
| E09 | Aucun réseau après chargement, PDF fictif                    | Génération locale ; ni CDN ni appel externe                                | D/E    | À réaliser | prévu · src/services/registerPdf.test.ts + e2e/registerPdf.spec.ts · sans preuve                                       |
| E10 | Exception ou document très volumineux                        | Échec clair sans troncature silencieuse ni mutation                        | D/E    | À réaliser | prévu · src/services/registerPdf.test.ts + e2e/registerPdf.spec.ts · sans preuve                                       |
| E11 | Démo et recette réelle isolée                                | Politique d'export Démo conservée ; test fictif dans recette               | D/E    | À réaliser | prévu · src/services/registerPdf.test.ts + e2e/registerPdf.spec.ts · sans preuve                                       |
| E12 | Annuler feuille de partage, enregistrer dans Fichiers iPhone | Pas de mutation ; PDF enregistré ouvre si confirmé physiquement            | D/E/I  | À réaliser | prévu · src/services/registerPdf.test.ts + e2e/registerPdf.spec.ts · sans preuve · geste iPhone à confirmer séparément |

## Données

| ID  | Scénario                                                | Attendu                                                               | Niveau | État       | Preuve ou fichier prévu et limites                                                                             |
| --- | ------------------------------------------------------- | --------------------------------------------------------------------- | ------ | ---------- | -------------------------------------------------------------------------------------------------------------- |
| D01 | Migration depuis base fictive 0.10.0/Dexie11            | Historique, photos, coûts, stocks/liens/préférences identiques        | P/E    | À réaliser | prévu · src/services/archive.test.ts + e2e/upgrade.spec.ts · sans preuve                                       |
| D02 | Sauvegardes historiques prises en charge (0.3.0–0.10.0) | Lectures/contrôles et restaurations isolées réussis selon formats     | P/E    | À réaliser | prévu · src/services/archive.test.ts + e2e/upgrade.spec.ts · sans preuve                                       |
| D03 | Nouvelle sauvegarde avec événements de vigilance        | Vérification puis restauration isolée, mêmes états/historique         | P/E    | À réaliser | prévu · src/services/archive.test.ts + e2e/upgrade.spec.ts · sans preuve                                       |
| D04 | Archive corrompue, inconnue, relations incohérentes     | Refus sans écriture partielle                                         | P/E    | À réaliser | prévu · src/services/archive.test.ts + e2e/upgrade.spec.ts · sans preuve                                       |
| D05 | Migration/restauration interrompue                      | Pas de perte partielle ; comportement de reprise documenté            | P/E    | À réaliser | prévu · src/services/archive.test.ts + e2e/upgrade.spec.ts · sans preuve                                       |
| D06 | Recréer index/projection après restauration             | Mêmes traces, aucune nouvelle consommation                            | P/E    | À réaliser | prévu · src/services/archive.test.ts + e2e/upgrade.spec.ts · sans preuve                                       |
| D07 | Démo et base réelle/recette                             | Aucun mélange de résultats, statuts, caches ni préférences            | P/E    | À réaliser | prévu · src/services/archive.test.ts + e2e/upgrade.spec.ts · sans preuve                                       |
| D08 | Double relance PWA en mode avion sur iPhone             | Vues, recherche, vigilance persistantes ; statut physique à confirmer | P/E/I  | À réaliser | prévu · src/services/archive.test.ts + e2e/upgrade.spec.ts · sans preuve · geste iPhone à confirmer séparément |
| D09 | Mise à jour/stockage iOS, sauvegarde volumineuse        | Données fictives conservées ; limites réellement testées documentées  | P/E/I  | À réaliser | prévu · src/services/archive.test.ts + e2e/upgrade.spec.ts · sans preuve · geste iPhone à confirmer séparément |

## Interface

| ID  | Scénario                                                       | Attendu                                                             | Niveau | État       | Preuve ou fichier prévu et limites                                                |
| --- | -------------------------------------------------------------- | ------------------------------------------------------------------- | ------ | ---------- | --------------------------------------------------------------------------------- |
| U01 | 8 écrans × 375/390/428 × clair/sombre                          | 48 captures réelles, lisibles, sans débordement                     | E      | À réaliser | prévu · e2e/mission10.spec.ts · sans preuve                                       |
| U02 | États vide/incomplet/lot bloqué/archivé/erreur export          | Statuts textuels, contrôles et erreurs accessibles                  | E      | À réaliser | prévu · e2e/mission10.spec.ts · sans preuve                                       |
| U03 | Clavier, navigation focus, texte agrandi, VoiceOver            | Contrôles atteignables ; confirmation physique distincte            | E/I    | À réaliser | prévu · e2e/mission10.spec.ts · sans preuve · geste iPhone à confirmer séparément |
| U04 | Défilement liste volumineuse et retour                         | Utilisable, données exactes, pas de chargement bloqué               | E      | À réaliser | prévu · e2e/mission10.spec.ts · sans preuve                                       |
| U05 | Régression navigation, stock, commandes, séances, progression  | Aucun changement hors périmètre, données et interactions préservées | E      | À réaliser | prévu · e2e/mission10.spec.ts · sans preuve                                       |
| U06 | Confidentialité PWA, aucune télémétrie ni sortie réseau        | Contrôles réussis, fixtures uniquement dans les preuves             | E      | À réaliser | prévu · e2e/mission10.spec.ts · sans preuve                                       |
| U07 | Recette iPhone et vérification version officielle après accord | Rapport daté ; tests non effectués restent non confirmés            | E/I    | À réaliser | prévu · e2e/mission10.spec.ts · sans preuve · geste iPhone à confirmer séparément |
