# Feuille de route

| Mission   | Objectif                              | État ou exigences                                                                                                                                                                |
| --------- | ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 00 et 00B | Initialisation et validation mobile   | Validées sur iPhone. PWA locale, navigation, thèmes et cache hors connexion.                                                                                                     |
| 01        | Base de données                       | Validée sur iPhone. Modèles, journal, relations, transactions et migrations.                                                                                                     |
| 02        | Sauvegardes et restauration           | Validée sur iPhone. Copies chiffrées, vérification, remplacement transactionnel, rappels et stockage.                                                                            |
| 02A       | Suppression du verrouillage           | Validée sur iPhone en 0.3.1. Accès direct et migration ciblée.                                                                                                                   |
| 03        | Interface générale et tableau de bord | Direction artistique 0.4.0 validée. Personnalisation, consultation et démo isolée.                                                                                               |
| 04        | Catalogue et gestion des stocks       | Six maquettes validées. Retour positif d’Alec sur iPhone pour les stocks en 0.5.0. Catalogue, photos, conditionnements, mouvements, CSV et liste de réapprovisionnement.         |
| 05        | Lots et péremptions                   | 0.6.0 fusionnée dans main avec la PR #6.                                                                                                                                         |
| 05A       | Cartouches et consommation d’encre    | 0.6.1 fusionnée avec la PR #7. Filtres, suggestions et dosage par flacon.                                                                                                        |
| 06        | Historique des mouvements             | 0.7.0 validée sur iPhone par Alec. Journal, comptages, dosages multiples et capsules. PR #8.                                                                                     |
| 06A       | Journal et capsules par taille        | 0.7.1 validée sur iPhone par Alec. Coûts, tri, photos, alertes et capsules par taille. PR #9.                                                                                    |
| 07        | Commandes et réceptions groupées      | 0.8.0 · Référence validée sur iPhone par Alec. [Commandes](COMMANDES.md) · [PR nº 10](https://github.com/alecmesmin-beep/TatooManager/pull/10).                                  |
| 08        | Gestion des clients                   | 0.9.0 en développement · [Clients et projets](CLIENTS.md). Phase 1 validée, logique et migration en revue. Données fictives uniquement.                                          |
| 09        | Séances tatouage et entraînement      | TATTOO et TRAINING, matériel, lots, coûts, déduction, réglages, apprentissage et cicatrisation. Comparaison photographique des réalisations. Valider chaque protocole d’hygiène. |
| 10        | Registre de traçabilité               | Recherches bidirectionnelles client et lot, y compris après archivage.                                                                                                           |
| 11        | Finances                              | Recettes, dépenses, investissements et coûts des deux types de séance. Graphiques financiers interactifs.                                                                        |
| 12        | Statistiques et alertes               | Consommation moyenne par produit, estimation des dates de rupture, graphiques de progression artistique, seuils et priorités configurables.                                      |
| 13        | Scanner et optimisations              | Lecture de codes, performances et sauvegardes volumineuses.                                                                                                                      |
| 14        | Validation finale                     | Tests réels, hors connexion, sécurité, restauration interappareils et validation explicite avant production.                                                                     |

Les anciens stocks des Raccourcis étaient fictifs. Leur reprise est abandonnée. L’import CSV reste une exigence future indépendante, avec aperçu, contrôles et annulation.

Avant toute donnée client réelle, réserver une origine de confiance et valider la protection des données sensibles, la conservation, la suppression et la récupération. Voir le [modèle de menaces](SECURITY_MODEL.md).
