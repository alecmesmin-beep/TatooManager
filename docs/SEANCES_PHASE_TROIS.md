# Mission 09 · Interfaces mobiles et interactions

**0.10.0 en revue** sur la [PR brouillon nº 12](https://github.com/alecmesmin-beep/TatooManager/pull/12). La référence officielle reste la 0.9.0. Les essais utilisent exclusivement des données fictives. Aucune publication, fusion ou recette physique.

## Parcours de validation visuelle

| Vue                  | Manipulation                                                                      | Résultat à observer                                                                                                                                                                        |
| -------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 01 · Nouvelle séance | Séances → Nouvelle séance → Séance libre, ou bouton central → Nouvel entraînement | Type explicite, carte dépliable, date locale, heures et minutes manuelles. Les réglages se modifient en touchant le bloc. Ajouter un réglage permet aussi de reprendre des valeurs.        |
| 02 · Bilan           | Finaliser puis confirmer, ou ouvrir Bilan et réglages depuis un tatouage          | Réalisation, durée, matériel et notes. Modifier le bilan enregistre une annotation datée, sans modifier la séance finalisée.                                                               |
| 03 · Ma progression  | Accueil → Progression → Détails, ou Séances → Ma progression                      | Entraînements sur 30 jours par défaut. Sélectionner 7 jours ou tout l’historique, changer le type, ouvrir les compétences et les dernières réalisations. Le graphique indique des minutes. |
| 04 · Comparer        | Historique ou progression → Comparer                                              | Choisir deux séances différentes, ouvrir chaque photo et enregistrer une observation propre à la paire. La comparaison reste possible sans image.                                          |
| 05 · Mes objectifs   | Ma progression → Mes objectifs                                                    | Statut manuel, liens modifiables depuis l’objectif ou le bilan, durée et historique associés. Les durées de deux objectifs communs ne s’additionnent pas dans le temps global.             |
| 06 · Modèles         | Bouton central ou Nouvelle séance                                                 | Toucher le chevron pour gérer un modèle sans créer de séance. Toucher son nom pour créer un brouillon indépendant. Choisir les lots et confirmer ou écarter chaque proposition.            |

L’historique sépare brouillons et séances terminées. La recherche porte sur le titre, la date, la technique, le client et le projet. La ligne dorée résout la relation client actuelle, « Tatouage personnel » ou « Client non renseigné ». L’entraînement conserve sa présentation sans client. Les six accès, thèmes et préférences restent en place.

## Intégrité et limites

- Le formulaire partagé sérialise les écritures du brouillon. Une modification touchant le sujet ou le type est contrôlée. La suppression d’un brouillon exige confirmation. Attendre « Brouillon enregistré » avant de fermer l’application. Une fermeture forcée pendant une écriture peut perdre la dernière modification non confirmée.
- La confirmation attend la dernière révision. La simulation affiche provenances, volumes, soldes et coûts connus. La transaction existante contrôle de nouveau les stocks et les niveaux. Une erreur laisse le brouillon disponible. Après conflit, actualiser l’aperçu et contrôler à nouveau les quantités avant confirmation. Aucune nouvelle dépense ni recette automatique.
- Les médias restent locaux. Une référence de projet peut être partagée par identifiant. Le bilan conserve légendes et ordre. Les observations de suivi existantes restent consultables. Aucun nouveau protocole de cicatrisation ni d’hygiène.
- Les lectures réactives portent sur le profil actif. Les cinq tables de la phase 2 sont réutilisées. Aucun changement de schéma, de format d’archive ou de stratégie de cache dans cette phase. Dexie 11 reste une migration ascendante. Une ancienne application ne doit pas ouvrir une base déjà migrée. Conserver une copie chiffrée vérifiée de la 0.9.0 avant toute future mise à niveau.
- Les exemples historiques de la Démo sans enregistrement de séance complet restent consultables dans le récapitulatif. Pour comparer, utiliser deux séances réellement finalisées dans le même profil.

## Reproduction et preuves

Voir la [matrice des 70 scénarios](SEANCES_TESTS.md), les [garanties transactionnelles](SEANCES_PHASE_DEUX.md) et les [contrôles GitHub par commit](https://github.com/alecmesmin-beep/TatooManager/pull/12/checks).

Le contrôle complet est `npm run check`. Le socle comporte 129 tests Vitest et 60 parcours par moteur. La phase 3 ajoute trois parcours par moteur dans [mission09.spec.ts](../e2e/mission09.spec.ts), soit 255 exécutions prévues au total. Le bilan des exécutions est associé au SHA dans la PR. Le moteur WebKit local n’a pas pu être téléchargé (HTTP 403). La CI installe les deux moteurs épinglés. L’avertissement de taille du paquet JavaScript de Vite reste à surveiller.

- Le brouillon de 2 h 15 reste daté du 15 mars 2026 après rechargement hors réseau. Une valeur de 65 minutes déclenche une erreur. La modification d’un bilan et de la note d’une paire survit au rechargement.
- Le panier fictif de référence consomme une cartouche, 0,5 ml sur NO-17 et 2,5 ml sur MP-48 avec deux capsules liées. Coût estimé de 2,72 €. Une capsule L supplémentaire nécessite une action explicite. Une ligne de prix inconnu rend le coût partiel. Ces deux lignes de test sont retirées avant la confirmation. Une correction concurrente réduit le stock de 15 à 14. Après refus, l’aperçu actualisé indique 14 → 13. Le double clic doit donner une seule sortie cartouche.
- Une image JPEG fictive orientée par EXIF et une saturation simulée pendant la deuxième photo contrôlent orientation, annulation et reprise. Les bases de test isolées permettent de tester migrations, archives antérieures et restauration sans intervenir sur un appareil personnel.

Après compilation, `npx playwright test e2e/mission09.spec.ts --project=chromium` produit 36 vues principales (375 × 812, 390 × 844 et 428 × 926 en clair et sombre) et 24 vues complémentaires à 390 px. Les PNG restent hors du dépôt. Les illustrations fictives des planches fournies peuvent alimenter uniquement les champs photo via `M09_ART` pointant sur le dossier Maquettes. Sans ce dossier, le test génère des motifs locaux. Les écrans, données, résultats et interactions sont rendus par la PWA compilée. La galerie livrée séparément indique le moteur, la largeur et le commit.

## Validation encore requise

Alec doit d’abord valider l’aspect et les interactions. Toute prévisualisation ultérieure exige son accord. Les huit points en attente sur iPhone concernent la relance depuis l’icône, le collage natif, les médias, le stockage, le mode avion et l’ergonomie. Les simulations ne mesurent ni la pression de stockage de Safari ni les marges réelles de l’appareil. La validation ne couvre aucune donnée personnelle.
