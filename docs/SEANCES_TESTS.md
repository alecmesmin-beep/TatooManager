# Mission 09 · Plan de validation

[Retour au rapport de phase 1](SEANCES.md)

**70 scénarios prévus, aucun résultat mission 09 revendiqué.** Les attentes reprennent le fichier 02_Tests.md du dossier V1. Chaque ligne est en attente d’implémentation. L’ID figurera dans le nom du test et dans le rapport avec le résultat réel, le commit et tout écart. Un scénario peut demander plusieurs contrôles. Ces 70 lignes ne s’ajoutent donc pas mécaniquement aux 228 exécutions de référence.

## Répartition proposée

| Code | Niveau                    | Fichier ou support prévu, test identifié par son ID                                                                                                                                                                           |
| ---- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D    | Domaine, phase 2          | `src/domain/sessions.test.ts` pour S, R, B, M · `src/domain/ink.test.ts` pour C · `src/domain/progression.test.ts` pour P, X, O                                                                                               |
| P    | Persistance, phase 2      | `src/persistence/sessions.test.ts` pour S, R, C, B, I · `src/persistence/progression.test.ts` pour P, X, O, M · `src/services/archive.test.ts` pour D01 à D04 et D07 · `src/persistence/repositories.test.ts` pour D05 et D06 |
| T    | Interface, phase 3        | `e2e/mission09.spec.ts` sur Chromium **et** WebKit, avec données fictives                                                                                                                                                     |
| F    | Recette physique, phase 4 | `03_Recette_iPhone.md` du dossier. À effectuer sur iPhone après autorisation.                                                                                                                                                 |

Tous les fichiers indiqués correspondent à une affectation proposée. La suite actuelle reste à rejouer à chaque livraison avec `npm run check`, y compris les contrôles de confidentialité, le typage, la compilation et les deux moteurs.

## Saisie (9)

| ID  | Scénario fictif                                                | Résultat attendu                                                  | Niveau | État  |
| --- | -------------------------------------------------------------- | ----------------------------------------------------------------- | ------ | ----- |
| S01 | Séance TRAINING avec titre, date, peau synthétique, 1 h 30     | 90 minutes, aucun client/projet, brouillon conservé               | D + P  | Prévu |
| S02 | Séance TATTOO depuis fiche client/projet                       | Type et liens préremplis, aucun nouveau client/projet automatique | P + T  | Prévu |
| S03 | Tatouage personnel explicite                                   | Parcours mission 08, emplacement, lots, traçabilité maintenus     | P + T  | Prévu |
| S04 | TRAINING avec lien client injecté                              | Refus ou retrait explicite au changement de type                  | D + P  | Prévu |
| S05 | Durée vide, zéro, négative, minutes mal formées                | Contrôles clairs, aucune finalisation invalide                    | D + T  | Prévu |
| S06 | Durée 2 h 15, date modifiée, brouillon puis relance hors ligne | 135 minutes, date exacte, données persistantes                    | P + T  | Prévu |
| S07 | Brouillon annulé ou créé depuis modèle sans finalisation       | Aucun stock, coût final, agrégat ni recette                       | P + T  | Prévu |
| S08 | Deux brouillons distincts, recherche et filtres historique     | Pas de doublon et distinction brouillon/final                     | P + T  | Prévu |
| S09 | Ancienne séance sans titre ou nouveaux champs                  | Libellé de repli, valeurs inconnues, historique intact            | D + T  | Prévu |

## Réglages (5)

| ID  | Scénario fictif                                   | Résultat attendu                                      | Niveau | État  |
| --- | ------------------------------------------------- | ----------------------------------------------------- | ------ | ----- |
| R01 | Blocs Tracés et Ombrages avec réglages différents | Deux blocs ordonnés, valeurs et techniques distinctes | D + P  | Prévu |
| R02 | Décimales 6,7 et 3.3, sortie vide                 | Valeurs numériques exactes, vide distinct de zéro     | D + T  | Prévu |
| R03 | Réordonner, supprimer, reprendre un bloc ancien   | Pas de duplication de lot, média ou sortie            | P + T  | Prévu |
| R04 | Renommer/archiver une référence liée à une séance | Snapshot historique et affichage conservés            | P + T  | Prévu |
| R05 | Même cartouche sur deux blocs, une consommée      | Une sortie physique, pas deux                         | P      | Prévu |

## Consommation et coûts (14)

| ID  | Scénario fictif                                                           | Résultat attendu                                                            | Niveau    | État  |
| --- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- | --------- | ----- |
| C01 | Lot admissible : 1 cartouche coût 1,20 €, 2 capsules coût 0,06 € chacune  | Déduction 1 et 2, coût analytique 1,32 € si valorisations préparées exactes | D + P     | Prévu |
| C02 | Plusieurs lots d'une référence                                            | Quantités exactes, chaque provenance conservée                              | P + T     | Prévu |
| C03 | Lot indisponible (péremption/quarantaine/provenance selon règles)         | Motif visible, aucune nouvelle sortie invalide                              | P + T     | Prévu |
| C04 | Encre dosée par volume sur un flacon                                      | Niveau réduit une fois, coût selon valorisation historique                  | D + P     | Prévu |
| C05 | Dosage par capsules M et capsules manuelles supplémentaires               | Capsules liées comptées une fois, extras explicites                         | D + P + T | Prévu |
| C06 | Dosage multi-flacons, tailles S et L                                      | Volumes et quantités par flacon/taille exacts                               | D + P + T | Prévu |
| C07 | Fin d'un flacon                                                           | Sortie physique et analytique liées, aucun double coût                      | D + P     | Prévu |
| C08 | Stock modifié entre aperçu et finalisation                                | Vérification transactionnelle, conflit explicite, brouillon intact          | P + T     | Prévu |
| C09 | Double appui, concurrence et rejeu après redémarrage                      | Une seule finalisation et un seul jeu de mouvements                         | P + T     | Prévu |
| C10 | Échec simulé après préparation d'une sortie                               | Transaction annulée intégralement, reprise sans doublon                     | P         | Prévu |
| C11 | Produit à coût inconnu ou conditionnement historique                      | Somme partielle/montants exacts selon historique                            | D + P     | Prévu |
| C12 | Entrée mission 07 avec frais et remise, modification du prix de référence | Coût basé sur entrée historique, pas prix actuel                            | D + P     | Prévu |
| C13 | Paiement/finances après finalisation et dosage                            | Pas de nouvelle dépense ni recette fictive                                  | P         | Prévu |
| C14 | Prix prestation 0 ou inconnu, retouche et projet multi-séances            | Total projet conforme mission 08, prix/coût/encaissement distincts          | P + T     | Prévu |

## Bilan (4)

| ID  | Scénario fictif                                           | Résultat attendu                                         | Niveau | État  |
| --- | --------------------------------------------------------- | -------------------------------------------------------- | ------ | ----- |
| B01 | Renseigner bilan complet puis modifier après finalisation | Annotation éditable, séance/stock/valorisation inchangés | P + T  | Prévu |
| B02 | Séance sans bilan                                         | Finalisation autorisée si autres contrôles satisfaits    | P      | Prévu |
| B03 | Anciennes observations et compétences                     | Présentes sans double projection                         | D + P  | Prévu |
| B04 | Coller un retour pédagogique libre                        | Texte local intact, pas d'appel IA/réseau                | P + T  | Prévu |

## Images (5)

| ID  | Scénario fictif                                      | Résultat attendu                                         | Niveau    | État  |
| --- | ---------------------------------------------------- | -------------------------------------------------------- | --------- | ----- |
| I01 | Plusieurs photos référence/réalisation et zoom       | Ordre et provenance corrects, qualité acceptable         | T + F     | Prévu |
| I02 | Annulation caméra/Photos et média non pris en charge | Anciennes données conservées                             | T + F     | Prévu |
| I03 | Orientation iPhone et quota insuffisant              | Orientation correcte, échec sans perte des autres champs | P + T + F | Prévu |
| I04 | Référence partagée avec projet ou comparaison        | Aucune duplication Blob, média historique protégé        | P + T     | Prévu |
| I05 | Anciennes photos et observations de cicatrisation    | Liens et historique préservés                            | P + T     | Prévu |

## Progression (7)

| ID  | Scénario fictif                                                   | Résultat attendu                                      | Niveau    | État  |
| --- | ----------------------------------------------------------------- | ----------------------------------------------------- | --------- | ----- |
| P01 | Trois entraînements finalisés de 90, 60, 45 min et un brouillon   | 3 séances, 195 min = 3 h 15                           | D         | Prévu |
| P02 | Séances TATTOO et TRAINING mêlées                                 | TRAINING par défaut, filtres exacts                   | D + T     | Prévu |
| P03 | Séances aux bornes des fenêtres 7/30 jours, dates civiles locales | Inclusion correcte, total cohérent avec graphique     | D         | Prévu |
| P04 | Périodes vides ou jours sans entraînement                         | Zéro clair, pas de division trompeuse                 | D + T     | Prévu |
| P05 | Compétence liée à plusieurs séances et statut manuel              | Pas de note automatique, agrégat distinct             | D + P + T | Prévu |
| P06 | Renommer/archiver compétence et relancer                          | Historique et liens conservés                         | P + T     | Prévu |
| P07 | Retour sur carte Progression de l'accueil                         | Agrégats réels et navigation sans changement de barre | T         | Prévu |

## Comparaison (5)

| ID  | Scénario fictif                                        | Résultat attendu                                                    | Niveau | État  |
| --- | ------------------------------------------------------ | ------------------------------------------------------------------- | ------ | ----- |
| X01 | Comparer deux sessions finalisées avec photos          | Dates, temps, photos, configurations et observations correspondants | T      | Prévu |
| X02 | Même session choisie deux fois / moins de deux séances | Sélection invalide bloquée, état vide clair                         | D + T  | Prévu |
| X03 | Absence de photo ou de réglage                         | Comparaison textuelle possible, inconnus distincts de zéro          | T      | Prévu |
| X04 | Deux supports ou types différents                      | Différence visible, aucun score ou conclusion automatique           | T      | Prévu |
| X05 | Sauver/modifier observation de comparaison             | Persistance, paire stable, aucune modification du registre          | P + T  | Prévu |

## Objectifs (4)

| ID  | Scénario fictif                                              | Résultat attendu                                            | Niveau | État  |
| --- | ------------------------------------------------------------ | ----------------------------------------------------------- | ------ | ----- |
| O01 | Créer objectif libre et changer manuellement ses statuts     | États À commencer / En cours / Atteint, aucune notification | P + T  | Prévu |
| O02 | Deux objectifs sur une séance de 90 min et double appui lien | 90 min pour chaque objectif ; 90 min globale, aucun doublon | D + P  | Prévu |
| O03 | Associer/dissocier objectif après finalisation               | Agrégats actualisés, stock et prix inchangés                | P + T  | Prévu |
| O04 | Archiver/restaurer objectif lié                              | Historique intact, suggestions actives correctes            | P + T  | Prévu |

## Modèles (6)

| ID  | Scénario fictif                                                   | Résultat attendu                                                                           | Niveau | État  |
| --- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------ | ----- |
| M01 | Créer modèle TRAINING avec deux réglages et consommables proposés | Modèle local, aucun stock débité                                                           | P + T  | Prévu |
| M02 | Sauver comme modèle depuis TATTOO finalisé                        | Aucun client/projet, photo, lot, prix, consentement, observation privée ou mouvement copié | D + P  | Prévu |
| M03 | Appliquer deux fois un modèle                                     | Deux intentions distinctes ; aucune finalisation implicite                                 | P + T  | Prévu |
| M04 | Modifier modèle après séance finalisée                            | Historique immuable, nouveau brouillon conforme au modèle modifié                          | P      | Prévu |
| M05 | Quantité proposée non confirmée et produit archivé                | Confirmation requise, remplacement explicite, aucun décompte silencieux                    | P + T  | Prévu |
| M06 | Modèle archivé/restauré, doublé et renommé                        | Liste et historique corrects après redémarrage                                             | P + T  | Prévu |

## Données et hors ligne (7)

| ID  | Scénario fictif                                                        | Résultat attendu                                                                        | Niveau    | État  |
| --- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | --------- | ----- |
| D01 | Migration depuis mission 08 réelle de test                             | Tous les UUID, alias, séances, projets, stocks, photos, prix, préférences préservés     | P + T     | Prévu |
| D02 | Restaurer tous formats historiques compatibles                         | Données intactes, nouveaux champs absents/vides sans erreur ni mutation historique      | P         | Prévu |
| D03 | Sauvegarde chiffrée nouvelle version et restauration isolée            | Configurations, annotations, objectifs, liens, modèles, comparaisons, photos identiques | P         | Prévu |
| D04 | Mauvaise phrase, archive corrompue, lien invalide                      | Refus intégral sans écriture                                                            | P         | Prévu |
| D05 | Démo : exemples et nouvelles séances, redémarrage                      | Une seule projection par séance, démo persistante et isolée                             | P + T     | Prévu |
| D06 | Mode avion : relance, brouillon, édition de bilan                      | Fonctionnement local et persistance ; aucun réseau                                      | P + T + F | Prévu |
| D07 | Révision portable, mise à jour sans effacement, sauvegarde volumineuse | Données conservées, erreur de quota gérée correctement                                  | P + T     | Prévu |

## Interface (4)

| ID  | Scénario fictif                                              | Résultat attendu                                    | Niveau | État  |
| --- | ------------------------------------------------------------ | --------------------------------------------------- | ------ | ----- |
| U01 | Six accès, retour sélecteur client/projet et actions rapides | Pas de nouvel onglet, brouillon conservé            | T      | Prévu |
| U02 | 375/390/428 px, clair/sombre, clavier et texte agrandi       | Aucun débordement bloquant, commandes accessibles   | T + F  | Prévu |
| U03 | Examiner écran séance, progression, objectifs, modèles       | Aucun chrono, minuterie, rappel ou score artificiel | T      | Prévu |
| U04 | Inspecter requêtes et contenu versionnée en Démo             | Aucun envoi de données, photos ou télémétrie        | T      | Prévu |

## Risques supplémentaires à tester

- **Historique.** Vérifier les quatre rendus du récapitulatif (client lié, SELF, client absent, entraînement), client renommé puis archivé, titre ancien, vignette, dates identiques, ordre stable et retour des sélecteurs. Contrôler les retouches et les regroupements autorisés.
- **Concurrence.** Deux onglets, passage de minuit, quantité changée puis rétablie avec une nouvelle séquence, modification d’une annotation pendant la finalisation. Simuler une panne après dose, après sortie et avant passage à FINAL. Comparer toutes les tables et la révision, photos incluses.
- **Valeurs.** Deux demi-centimes, trois tiers de centime, dernier volume, coût partiel avec prix nul connu, doses de plusieurs flacons sur le même lot et capsules supplémentaires de même taille. Comparer les journaux aux coûts et contrôler que l’aperçu ne modifie aucune préférence.
- **Relations.** Modèle réutilisé après archivage d’un produit, inversion d’une paire, homonymes, suppression confirmée d’un brouillon avec média commun, document d’un autre client injecté et tentative de croisement Démo/personnel.
- **Calendrier.** Changement d’heure, année bissextile, fin de mois, sept et trente jours inclusifs, semaines partielles et mois vides. Comparer l’accueil au détail.
- **Reprise.** Démo existante et neuve, mise à niveau interrompue, onglet ancien, export trop grand, version et tables incompatibles, dose orpheline, restauration concurrente, vérification sans écriture. Rejouer les parcours catalogue, commandes, achats, remboursements et projets avec les données fictives de référence.

## Captures et recette ultérieures

Phase 3 : six écrans compilés (saisie, bilan, progression, comparaison, objectifs, modèles) × trois largeurs (375, 390, 428 px) × clair et sombre = **36 captures principales**. Ajouter historique filtré, tatouage lié, coûts, dosage multi-flacons et tailles, brouillon, conflit, aperçu final, éditeur de modèle, choix d’objectifs, état vide, prix inconnu et zoom. Fournir moteur, largeur, thème, commit et jeu fictif pour chaque capture.

Phase 4 : après autorisation de prévisualisation uniquement, conserver Safari et l’application, sauvegarder et vérifier l’ancienne version sans restauration, garder la phrase séparée. Vérifier les données en lecture seule et arrêter si un élément manque. En Démo, reprendre les onze étapes du dossier, dont deux entraînements de 90 et 45 minutes (+2 séances, +2 h 15), bilan, objectifs, comparaison, modèle modifié et tatouage lié. Contrôler clavier, caméra, orientation, texte agrandi et VoiceOver sur appareil. Relancer depuis l’icône en mode avion sans Wi-Fi, modifier brouillon et annotation puis relancer à nouveau. Quitter la Démo, contrôler l’intégrité du profil personnel et vérifier les sauvegardes sans le remplacer. Documenter appareil, version, attendu, observé et anomalies. Les restaurations restent limitées aux bases fictives isolées.
