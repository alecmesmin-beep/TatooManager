# Mission 09 · Matrice de la phase 2

[Rapport technique](SEANCES_PHASE_DEUX.md) · [Audit initial](SEANCES.md)

Sur les 70 lignes du cahier V1, **27 réussies au niveau demandé, 37 partielles et 6 à réaliser**. Une ligne partielle comporte au moins un contrôle métier réussi et une vérification complémentaire à faire. Les 70 lignes correspondent à des scénarios fonctionnels, distincts du nombre d’exécutions de tests. Toutes les données d’essai sont fictives.

| Repère | Fichier et niveau                                                                                                       |
| ------ | ----------------------------------------------------------------------------------------------------------------------- |
| P      | [Domaine et transactions](../src/persistence/practice.test.ts), ID dans le titre des tests                              |
| V      | [Commande et coût livré](../src/persistence/checkout.test.ts), C12 et C13                                               |
| A      | [Sauvegardes et migrations](../src/services/archive.test.ts), dont reprise v10, contenu incohérent, quota et annulation |
| H      | [Historique client](../src/persistence/clients.test.ts) et [agrégats locaux](../src/domain/dashboard.test.ts)           |
| G      | [Dix mises à niveau](../e2e/upgrade.spec.ts), applications historiques réelles et données fictives                      |
| N      | [Journal IndexedDB hors réseau](../e2e/app.spec.ts) avec [sonde de persistance](../e2e/browser-ledger.ts)               |

Les preuves navigateur portent sur la migration et les services existants. La phase 3 couvrira les nouvelles interactions sur Chromium et WebKit. La phase 4 nécessitera une autorisation distincte et un iPhone. Aucun test physique de la mission 09 n’est déclaré.

## Saisie (9)

| ID  | Scénario fictif                                                | Résultat attendu                                                  | Preuve | État    | Vérification et suite                                                                                  |
| --- | -------------------------------------------------------------- | ----------------------------------------------------------------- | ------ | ------- | ------------------------------------------------------------------------------------------------------ |
| S01 | Séance TRAINING avec titre, date, peau synthétique, 1 h 30     | 90 minutes, aucun client/projet, brouillon conservé               | P      | Réussi  | Brouillon TRAINING, support, date et durée en minutes.                                                 |
| S02 | Séance TATTOO depuis fiche client/projet                       | Type et liens préremplis, aucun nouveau client/projet automatique | P      | Partiel | Préremplissage par projet et client, aucune création implicite. Vérifier le retour du sélecteur.       |
| S03 | Tatouage personnel explicite                                   | Parcours mission 08, emplacement, lots, traçabilité maintenus     | P      | Partiel | SELF et recherche des lots testés. Vérifier la saisie mobile.                                          |
| S04 | TRAINING avec lien client injecté                              | Refus ou retrait explicite au changement de type                  | P      | Réussi  | Injection de client et changement non confirmé refusés.                                                |
| S05 | Durée vide, zéro, négative, minutes mal formées                | Contrôles clairs, aucune finalisation invalide                    | P      | Partiel | Durées nulles, négatives, hors plage et fractionnaires refusées. Vérifier les messages.                |
| S06 | Durée 2 h 15, date modifiée, brouillon puis relance hors ligne | 135 minutes, date exacte, données persistantes                    | P N    | Partiel | Reprise Dexie à 135 min et date exacte. La sonde navigateur reprend 90 min. Vérifier la saisie mobile. |
| S07 | Brouillon annulé ou créé depuis modèle sans finalisation       | Aucun stock, coût final, agrégat ni recette                       | P      | Réussi  | Aucun débit ou agrégat lors de la copie et de la suppression.                                          |
| S08 | Deux brouillons distincts, recherche et filtres historique     | Pas de doublon et distinction brouillon/final                     | P      | Partiel | Deux brouillons recherchés et suppression isolée. Filtres visuels à essayer.                           |
| S09 | Ancienne séance sans titre ou nouveaux champs                  | Libellé de repli, valeurs inconnues, historique intact            | P      | Partiel | Ancienne machine et titre de repli, valeurs non réécrites. Vérifier le rendu.                          |

## Réglages (5)

| ID  | Scénario fictif                                   | Résultat attendu                                      | Preuve | État    | Vérification et suite                                                             |
| --- | ------------------------------------------------- | ----------------------------------------------------- | ------ | ------- | --------------------------------------------------------------------------------- |
| R01 | Blocs Tracés et Ombrages avec réglages différents | Deux blocs ordonnés, valeurs et techniques distinctes | P      | Réussi  | Deux configurations dans l’ordre avec valeurs différentes.                        |
| R02 | Décimales 6,7 et 3.3, sortie vide                 | Valeurs numériques exactes, vide distinct de zéro     | P      | Partiel | Virgule, point, vide, zéro et négatif testés. Clavier à essayer.                  |
| R03 | Réordonner, supprimer, reprendre un bloc ancien   | Pas de duplication de lot, média ou sortie            | P      | Partiel | Ordre inversé, retrait et reprise sans consommations ni photos. Gestes à essayer. |
| R04 | Renommer/archiver une référence liée à une séance | Snapshot historique et affichage conservés            | P      | Partiel | Libellé figé après renommage, archive conservée. Vérifier la lecture mobile.      |
| R05 | Même cartouche sur deux blocs, une consommée      | Une sortie physique, pas deux                         | P      | Réussi  | Cartouche citée deux fois et une seule sortie.                                    |

## Consommation et coûts (14)

| ID  | Scénario fictif                                                           | Résultat attendu                                                            | Preuve | État    | Vérification et suite                                                                                        |
| --- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------ | ------- | ------------------------------------------------------------------------------------------------------------ |
| C01 | Lot admissible : 1 cartouche coût 1,20 €, 2 capsules coût 0,06 € chacune  | Déduction 1 et 2, coût analytique 1,32 € si valorisations préparées exactes | P      | Réussi  | 120 + 2 × 6 = 132 centimes.                                                                                  |
| C02 | Plusieurs lots d'une référence                                            | Quantités exactes, chaque provenance conservée                              | P      | Partiel | Deux lots distincts, dépassement et ventilation incohérente refusés. Sélecteur à essayer.                    |
| C03 | Lot indisponible (péremption/quarantaine/provenance selon règles)         | Motif visible, aucune nouvelle sortie invalide                              | P      | Partiel | Quarantaine, date dépassée ou manquante et provenance absente refusées. Motif visible à vérifier.            |
| C04 | Encre dosée par volume sur un flacon                                      | Niveau réduit une fois, coût selon valorisation historique                  | P      | Réussi  | Niveaux 500000, 500000 et 0 nl après trois doses.                                                            |
| C05 | Dosage par capsules M et capsules manuelles supplémentaires               | Capsules liées comptées une fois, extras explicites                         | P      | Partiel | Supplément explicite, taille sans lien confirmée et aperçu sans effet. Tester le récapitulatif.              |
| C06 | Dosage multi-flacons, tailles S et L                                      | Volumes et quantités par flacon/taille exacts                               | P      | Partiel | Deux flacons et tailles S/L, niveaux et soldes vérifiés. Sélecteur à essayer.                                |
| C07 | Fin d'un flacon                                                           | Sortie physique et analytique liées, aucun double coût                      | P      | Réussi  | Fin de flacon et deux demi-centimes donnent deux centimes avec la dose entière.                              |
| C08 | Stock modifié entre aperçu et finalisation                                | Vérification transactionnelle, conflit explicite, brouillon intact          | P      | Partiel | Révision, sortie puis réentrée au même solde et refus sans mutation. Tester le dialogue.                     |
| C09 | Double appui, concurrence et rejeu après redémarrage                      | Une seule finalisation et un seul jeu de mouvements                         | P N    | Partiel | Deux confirmations concurrentes, une seule réussite, rejeu refusé après réouverture. Geste mobile à essayer. |
| C10 | Échec simulé après préparation d'une sortie                               | Transaction annulée intégralement, reprise sans doublon                     | P      | Réussi  | Échec après sorties et bilan invalide, instantané inchangé puis reprise.                                     |
| C11 | Produit à coût inconnu ou conditionnement historique                      | Somme partielle/montants exacts selon historique                            | P      | Réussi  | Prix inconnu distingué du zéro et coût partiel avec capsule non liée.                                        |
| C12 | Entrée mission 07 avec frais et remise, modification du prix de référence | Coût basé sur entrée historique, pas prix actuel                            | V      | Réussi  | 1000 − 100 + 50 pour dix unités, deux consommées à 190 centimes malgré un nouveau prix.                      |
| C13 | Paiement/finances après finalisation et dosage                            | Pas de nouvelle dépense ni recette fictive                                  | P V    | Réussi  | Aucune écriture financière supplémentaire, achat payé une fois.                                              |
| C14 | Prix prestation 0 ou inconnu, retouche et projet multi-séances            | Total projet conforme mission 08, prix/coût/encaissement distincts          | P H    | Partiel | Projet, prix absent, retouche à zéro, total partiel et aucun encaissement créé. Vérifier la fiche.           |

## Bilan (4)

| ID  | Scénario fictif                                           | Résultat attendu                                         | Preuve | État    | Vérification et suite                                                         |
| --- | --------------------------------------------------------- | -------------------------------------------------------- | ------ | ------- | ----------------------------------------------------------------------------- |
| B01 | Renseigner bilan complet puis modifier après finalisation | Annotation éditable, séance/stock/valorisation inchangés | P      | Partiel | Révision du bilan et registre inchangé. Éditeur à essayer.                    |
| B02 | Séance sans bilan                                         | Finalisation autorisée si autres contrôles satisfaits    | P      | Réussi  | Finalisation possible sans annotation.                                        |
| B03 | Anciennes observations et compétences                     | Présentes sans double projection                         | P      | Réussi  | Repli historique et distinction du texte explicitement effacé.                |
| B04 | Coller un retour pédagogique libre                        | Texte local intact, pas d'appel IA/réseau                | P      | Partiel | Texte libre conservé avec espaces et saut de ligne. Presse-papiers à essayer. |

## Images (5)

| ID  | Scénario fictif                                      | Résultat attendu                                         | Preuve | État       | Vérification et suite                                                                                        |
| --- | ---------------------------------------------------- | -------------------------------------------------------- | ------ | ---------- | ------------------------------------------------------------------------------------------------------------ |
| I01 | Plusieurs photos référence/réalisation et zoom       | Ordre et provenance corrects, qualité acceptable         | P      | Partiel    | Ordre, choix des résultats et références contrôlés. Navigation et zoom à essayer.                            |
| I02 | Annulation caméra/Photos et média non pris en charge | Anciennes données conservées                             | —      | À réaliser | Annulation caméra et formats refusés à essayer avec le nouveau parcours.                                     |
| I03 | Orientation iPhone et quota insuffisant              | Orientation correcte, échec sans perte des autres champs | —      | À réaliser | Orientation, quota de capture et reprise de saisie à essayer sur appareil.                                   |
| I04 | Référence partagée avec projet ou comparaison        | Aucune duplication Blob, média historique protégé        | P      | Partiel    | Document partagé, contrôle du sujet et nombre de fichiers après restauration. Galerie à essayer.             |
| I05 | Anciennes photos et observations de cicatrisation    | Liens et historique préservés                            | A H    | Partiel    | Suivi historique et photos inclus dans les essais de migration et de restauration. Vérifier la consultation. |

## Progression (7)

| ID  | Scénario fictif                                                   | Résultat attendu                                      | Preuve | État    | Vérification et suite                                                                        |
| --- | ----------------------------------------------------------------- | ----------------------------------------------------- | ------ | ------- | -------------------------------------------------------------------------------------------- |
| P01 | Trois entraînements finalisés de 90, 60, 45 min et un brouillon   | 3 séances, 195 min = 3 h 15                           | P      | Réussi  | Trois identifiants uniques donnent 195 minutes. Exclusion du brouillon contrôlée séparément. |
| P02 | Séances TATTOO et TRAINING mêlées                                 | TRAINING par défaut, filtres exacts                   | P      | Partiel | Entraînements par défaut et filtre global vérifiés. Contrôles de sélection à essayer.        |
| P03 | Séances aux bornes des fenêtres 7/30 jours, dates civiles locales | Inclusion correcte, total cohérent avec graphique     | P      | Réussi  | Bornes inclusives, année bissextile et somme des barres vérifiées.                           |
| P04 | Périodes vides ou jours sans entraînement                         | Zéro clair, pas de division trompeuse                 | P      | Partiel | Sept jours à zéro et historique vide. Rendu vide à vérifier.                                 |
| P05 | Compétence liée à plusieurs séances et statut manuel              | Pas de note automatique, agrégat distinct             | P      | Partiel | Deux liens, durée unique et appréciation manuelle. Rendu des niveaux à vérifier.             |
| P06 | Renommer/archiver compétence et relancer                          | Historique et liens conservés                         | P      | Réussi  | Renommage, archivage, réouverture et maintien du libellé historique.                         |
| P07 | Retour sur carte Progression de l'accueil                         | Agrégats réels et navigation sans changement de barre | P H    | Partiel | Démo et projection de l’accueil sur 30 jours. Navigation à réaliser.                         |

## Comparaison (5)

| ID  | Scénario fictif                                        | Résultat attendu                                                    | Preuve | État    | Vérification et suite                                                             |
| --- | ------------------------------------------------------ | ------------------------------------------------------------------- | ------ | ------- | --------------------------------------------------------------------------------- |
| X01 | Comparer deux sessions finalisées avec photos          | Dates, temps, photos, configurations et observations correspondants | P      | Partiel | Colonnes, ordre et choix des médias contrôlés. Comparaison visuelle à réaliser.   |
| X02 | Même session choisie deux fois / moins de deux séances | Sélection invalide bloquée, état vide clair                         | P      | Partiel | Même identifiant refusé. État avec moins de deux séances à réaliser.              |
| X03 | Absence de photo ou de réglage                         | Comparaison textuelle possible, inconnus distincts de zéro          | P      | Partiel | Comparaison sans image et sans réglage. Affichage du zéro et du tiret à vérifier. |
| X04 | Deux supports ou types différents                      | Différence visible, aucun score ou conclusion automatique           | P      | Partiel | Supports différents conservés. Comparaison visuelle intertypes à essayer.         |
| X05 | Sauver/modifier observation de comparaison             | Persistance, paire stable, aucune modification du registre          | P      | Réussi  | Note retrouvée sur la paire inversée, restaurée une fois.                         |

## Objectifs (4)

| ID  | Scénario fictif                                              | Résultat attendu                                            | Preuve | État    | Vérification et suite                                                                      |
| --- | ------------------------------------------------------------ | ----------------------------------------------------------- | ------ | ------- | ------------------------------------------------------------------------------------------ |
| O01 | Créer objectif libre et changer manuellement ses statuts     | États À commencer / En cours / Atteint, aucune notification | P      | Partiel | Création, changements manuels et réouverture. Parcours à essayer.                          |
| O02 | Deux objectifs sur une séance de 90 min et double appui lien | 90 min pour chaque objectif ; 90 min globale, aucun doublon | P      | Réussi  | Double validation concurrente et deux objectifs de 90 minutes, total global de 90 minutes. |
| O03 | Associer/dissocier objectif après finalisation               | Agrégats actualisés, stock et prix inchangés                | P      | Réussi  | Ajout et retrait des liens, agrégats recalculés sans toucher à la finale.                  |
| O04 | Archiver/restaurer objectif lié                              | Historique intact, suggestions actives correctes            | P      | Partiel | Archivage et restauration sans disparition des liens. Suggestions à vérifier.              |

## Modèles (6)

| ID  | Scénario fictif                                                   | Résultat attendu                                                                           | Preuve | État    | Vérification et suite                                                                |
| --- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------ | ------- | ------------------------------------------------------------------------------------ |
| M01 | Créer modèle TRAINING avec deux réglages et consommables proposés | Modèle local, aucun stock débité                                                           | P      | Partiel | Deux configurations et propositions sans mouvement. Édition à essayer.               |
| M02 | Sauver comme modèle depuis TATTOO finalisé                        | Aucun client/projet, photo, lot, prix, consentement, observation privée ou mouvement copié | P      | Réussi  | Extraction par liste autorisée depuis SELF et exclusion des observations privées.    |
| M03 | Appliquer deux fois un modèle                                     | Deux intentions distinctes ; aucune finalisation implicite                                 | P      | Partiel | Deux UUID indépendants sans écriture implicite. Parcours à essayer.                  |
| M04 | Modifier modèle après séance finalisée                            | Historique immuable, nouveau brouillon conforme au modèle modifié                          | P      | Réussi  | Copie indépendante du modèle modifié et conservation de la séance source.            |
| M05 | Quantité proposée non confirmée et produit archivé                | Confirmation requise, remplacement explicite, aucun décompte silencieux                    | P      | Partiel | Quantités non validées et produit archivé bloqués. Tester les choix de remplacement. |
| M06 | Modèle archivé/restauré, doublé et renommé                        | Liste et historique corrects après redémarrage                                             | P      | Partiel | Duplication, renommage, archive et restauration. Liste après relance à essayer.      |

## Données et hors ligne (7)

| ID  | Scénario fictif                                                        | Résultat attendu                                                                        | Preuve | État    | Vérification et suite                                                                            |
| --- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------- | ------ | ------- | ------------------------------------------------------------------------------------------------ |
| D01 | Migration depuis mission 08 réelle de test                             | Tous les UUID, alias, séances, projets, stocks, photos, prix, préférences préservés     | A G    | Réussi  | Migration d’une base remplie v10 et mise à niveau du véritable artefact 0.9.0.                   |
| D02 | Restaurer tous formats historiques compatibles                         | Données intactes, nouveaux champs absents/vides sans erreur ni mutation historique      | G      | Réussi  | Dix artefacts historiques, génération, migration, vérification puis restauration hors ligne.     |
| D03 | Sauvegarde chiffrée nouvelle version et restauration isolée            | Configurations, annotations, objectifs, liens, modèles, comparaisons, photos identiques | P A    | Réussi  | Archive chiffrée 0.10.0, cinq tables et photos comparées sur base isolée.                        |
| D04 | Mauvaise phrase, archive corrompue, lien invalide                      | Refus intégral sans écriture                                                            | P A    | Réussi  | Phrase, empreinte, version, relations, altération, quota et transaction annulée.                 |
| D05 | Démo : exemples et nouvelles séances, redémarrage                      | Une seule projection par séance, démo persistante et isolée                             | P      | Réussi  | Démo réouverte, une seule projection, profil personnel intact, réinitialisation isolée.          |
| D06 | Mode avion : relance, brouillon, édition de bilan                      | Fonctionnement local et persistance ; aucun réseau                                      | P N    | Partiel | Reprise du brouillon navigateur sans réseau, bilan et concurrence. Relance physique à effectuer. |
| D07 | Révision portable, mise à jour sans effacement, sauvegarde volumineuse | Données conservées, erreur de quota gérée correctement                                  | A P    | Partiel | Révision, archive de 4 Mio, quota et abandon atomique. Limites réelles iOS à vérifier.           |

## Interface (4)

| ID  | Scénario fictif                                              | Résultat attendu                                    | Preuve | État       | Vérification et suite                                                                |
| --- | ------------------------------------------------------------ | --------------------------------------------------- | ------ | ---------- | ------------------------------------------------------------------------------------ |
| U01 | Six accès, retour sélecteur client/projet et actions rapides | Pas de nouvel onglet, brouillon conservé            | —      | À réaliser | Six accès et sélecteurs du nouveau parcours à vérifier.                              |
| U02 | 375/390/428 px, clair/sombre, clavier et texte agrandi       | Aucun débordement bloquant, commandes accessibles   | —      | À réaliser | Nouvelles vues aux trois largeurs, deux thèmes, clavier et accessibilité à vérifier. |
| U03 | Examiner écran séance, progression, objectifs, modèles       | Aucun chrono, minuterie, rappel ou score artificiel | —      | À réaliser | Inspection des écrans après intégration.                                             |
| U04 | Inspecter requêtes et contenu versionnée en Démo             | Aucun envoi de données, photos ou télémétrie        | —      | À réaliser | Inspection des requêtes et des captures après intégration.                           |

## Points de vigilance à rejouer lors de l’intégration

- **Historique.** Vérifier les quatre rendus du récapitulatif (client lié, SELF, client absent, entraînement), client renommé puis archivé, titre ancien, vignette, dates identiques, ordre stable et retour des sélecteurs. Contrôler les retouches et les regroupements autorisés.
- **Concurrence.** Deux onglets, passage de minuit, quantité changée puis rétablie avec une nouvelle séquence, modification d’une annotation pendant la finalisation. Simuler une panne après dose, après sortie et avant passage à FINAL. Comparer toutes les tables et la révision, photos incluses.
- **Valeurs.** Deux demi-centimes, trois tiers de centime, dernier volume, coût partiel avec prix nul connu, doses de plusieurs flacons sur le même lot et capsules supplémentaires de même taille. Comparer les journaux aux coûts et contrôler que l’aperçu ne modifie aucune préférence.
- **Relations.** Modèle réutilisé après archivage d’un produit, inversion d’une paire, homonymes, suppression confirmée d’un brouillon avec média commun, document d’un autre client injecté et tentative de croisement Démo/personnel.
- **Calendrier.** Changement d’heure, année bissextile, fin de mois, sept et trente jours inclusifs, semaines partielles et mois vides. Comparer l’accueil au détail.
- **Reprise.** Démo existante et neuve, mise à niveau interrompue, onglet ancien, export trop grand, version et tables incompatibles, dose orpheline, restauration concurrente, vérification sans écriture. Rejouer les parcours catalogue, commandes, achats, remboursements et projets avec les données fictives de référence.

## Captures et recette ultérieures

Phase 3 : six écrans compilés (saisie, bilan, progression, comparaison, objectifs, modèles) × trois largeurs (375, 390, 428 px) × clair et sombre = **36 captures principales**. Ajouter historique filtré, tatouage lié, coûts, dosage multi-flacons et tailles, brouillon, conflit, aperçu final, éditeur de modèle, choix d’objectifs, état vide, prix inconnu et zoom. Fournir moteur, largeur, thème, commit et jeu fictif pour chaque capture.

Phase 4 : après autorisation de prévisualisation uniquement, conserver Safari et l’application, sauvegarder et vérifier l’ancienne version sans restauration, garder la phrase séparée. Vérifier les données en lecture seule et arrêter si un élément manque. En Démo, reprendre les onze étapes du dossier, dont deux entraînements de 90 et 45 minutes (+2 séances, +2 h 15), bilan, objectifs, comparaison, modèle modifié et tatouage lié. Contrôler clavier, caméra, orientation, texte agrandi et VoiceOver sur appareil. Relancer depuis l’icône en mode avion sans Wi-Fi, modifier brouillon et annotation puis relancer à nouveau. Quitter la Démo, contrôler l’intégrité du profil personnel et vérifier les sauvegardes sans le remplacer. Documenter appareil, version, attendu, observé et anomalies. Les restaurations restent limitées aux bases fictives isolées.
