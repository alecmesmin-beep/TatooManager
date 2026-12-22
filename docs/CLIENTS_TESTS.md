# Mission 08 · Contrôles de phase 2

**Base 0.8.0, cible 0.9.0, Dexie 10.** Les contrôles utilisent uniquement des profils et images de test. L’état de référence reste main. Voir [les choix approuvés](CLIENTS.md), [le modèle](DATA_MODEL.md) et [la reprise des sauvegardes](BACKUP.md).

## Lecture des résultats

Un scénario peut appeler plusieurs tests et un même test couvrir plusieurs scénarios. La matrice décrit les assertions de phase 2. Les preuves d’exécution sont les résultats de la suite sur la [PR brouillon nº 11](https://github.com/alecmesmin-beep/TatooManager/pull/11/checks). Les parcours de création et les observations visuelles de l’interface Clients sont réservés à la phase 3. Aucun essai physique n’est déclaré.

- **C** — [clients.test.ts](../src/persistence/clients.test.ts), stockage local isolé, groupes nommés par ID.
- **T** — [tattooForm.test.ts](../src/domain/tattooForm.test.ts), état du formulaire indépendant de React et conversion monétaire.
- **R** — [repositories.test.ts](../src/persistence/repositories.test.ts), intégrité du registre.
- **A** — [archive.test.ts](../src/services/archive.test.ts), sauvegardes et erreurs de restauration.
- **F** — [checkout.test.ts](../src/persistence/checkout.test.ts), achats, paiements et remboursements.
- **B** — [clients.spec.ts](../e2e/clients.spec.ts) et [sonde de test](../e2e/browser-clients.ts), services compilés en mémoire, navigateur hors réseau.
- **M** — [upgrade.spec.ts](../e2e/upgrade.spec.ts), anciennes applications issues de l’historique Pages sur serveur local.
- **U** — [interface.spec.ts](../e2e/interface.spec.ts), navigation et thèmes existants.

| ID  | Test    | Résultat à vérifier automatiquement                                                                 | Complément de recette                                           |
| --- | ------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| C01 | C       | Thomas Dupont retrouvé par commentaire                                                              | Création et fiche à l’écran                                     |
| C02 | C       | Nom ou prénom seul, accents, espaces internes préservés, identité vide refusée                      | Saisie après erreur                                             |
| C03 | C       | Commentaire libre multiligne, réseau et téléphone acceptés                                          | Clavier                                                         |
| C04 | C       | Casse, accents et chiffres normalisés, aucun résultat et retour à la liste                          | Position au retour                                              |
| C05 | C       | Ordre inversé conservé après réouverture de la base                                                 | Commande de tri                                                 |
| C06 | C       | Homonyme signalé, poursuite explicite avec UUID distinct                                            | Choix de la fiche existante                                     |
| C07 | C       | UUID, séance et couverture conservés, ancien état refusé à l’édition                                | Modification visuelle                                           |
| C08 | C       | Archive exclue des choix, brouillon conservé, restauration avant finalisation                       | Vue archives                                                    |
| C09 | T, C    | Annulation sans modifier les champs, reprise du brouillon                                           | Retour de navigation                                            |
| P01 | C       | Zéro réalisation, aucun débit de projet, références partagées                                       | Formulaire de création                                          |
| P02 | C       | Tracés, 180 minutes, 20 000 centimes, projet en cours                                               | Confirmation                                                    |
| P03 | C       | Deux séances, 420 minutes, 45 000 centimes                                                          | Séparation des deux prix                                        |
| P04 | C       | Trois séances, 600 minutes, 65 000 centimes, terminé                                                | Présentation                                                    |
| P05 | C       | Retouche gratuite, 630 minutes, total inchangé, une réalisation                                     | Affichage du zéro                                               |
| P06 | C       | Prix absent et somme partielle distincts de zéro                                                    | Mention partielle                                               |
| P07 | C       | Deux réalisations, galeries et prix distincts                                                       | Consultation                                                    |
| P08 | C       | Références et résultats indépendants, listes vides acceptées                                        | Compacité et emplacement vide                                   |
| P09 | C       | Réouverture et nouvelle clôture sans modification des totaux                                        | Actions                                                         |
| P10 | C       | Archivage, blocage du rattachement, restauration                                                    | Confirmation                                                    |
| S01 | C       | Projet réservé, confirmation requise, une seule création                                            | Sélecteur                                                       |
| S02 | C, T    | Création rapide puis rattachement au brouillon révisé                                               | Parcours depuis Séances                                         |
| S03 | C, T    | Liens préremplis, historique du projet                                                              | Navigation                                                      |
| S04 | C       | Projet d’un tiers refusé                                                                            | Message visible                                                 |
| S05 | C, R    | Aucun lien client ou projet TRAINING, photo SELF refusée                                            | Parcours existant uniquement                                    |
| S06 | C       | Brouillon libre, sujet explicite exigé, registre personnel dans les deux sens, suivi restauré       | Choix personnel                                                 |
| S07 | C       | Deux validations concurrentes, un succès, un projet et un seul débit                                | Double appui tactile                                            |
| S08 | C       | Quota simulé lors de la dernière écriture, instantané inchangé                                      | Message de reprise                                              |
| S09 | C       | Carte isolée puis regroupement confirmé sans réécriture des mouvements                              | Aperçu                                                          |
| S10 | C       | Pièce incohérente, annulation du rattachement                                                       | Explication du blocage                                          |
| I01 | C, B    | Plusieurs références et résultats, couverture et fichier partagé                                    | Zoom et netteté                                                 |
| I02 | B       | Sélection nulle et fichier illisible gérés                                                          | Annulation du sélecteur iOS                                     |
| I03 | B, C    | JPEG synthétique EXIF 6 réorienté, EXIF retiré, quota simulé                                        | Appareil photo réel                                             |
| I04 | C, B    | Retrait du lien sans suppression du fichier partagé                                                 | Galerie                                                         |
| F01 | T, C    | Centimes exacts, gratuité, inconnu, prévision distincte et règlement historique intact              | Montants affichés                                               |
| F02 | F       | Paiement unique, remboursements et coûts historiques                                                | Régression des écrans d’achat                                   |
| D01 | C       | Migration v9 avec alias entier, coordonnées, séance, suivi, photo et recette conservés              | Contrôle de reprise sur appareil                                |
| D02 | M, A    | Neuf versions antérieures, sauvegardes chiffrées relues puis restaurées                             | Copie de sécurité avant essai                                   |
| D03 | C, A    | Vérification sans écriture et restauration isolée des archives, médias et liens SELF                | Ne jamais remplacer la base personnelle pour tester             |
| D04 | A, C    | Phrase, corruption, tables, relations, quota et révision contrôlés                                  | Messages d’erreur                                               |
| D05 | B       | Démo persistante, cinq visites dont une ajoutée, un document, aucun client personnel, export refusé | Bascule à l’écran                                               |
| D06 | M       | Ancienne PWA, activation, reprise hors ligne, thème et préférences conservés                        | Relance depuis l’icône                                          |
| U01 | U, T, C | Navigation existante et conservation des champs testées séparément                                  | Parcours intégré à réaliser                                     |
| U02 | U       | Largeurs 375, 390 et 428 px, clair et sombre sur le socle existant                                  | Nouveaux écrans, clavier, texte agrandi et VoiceOver à vérifier |

## Évolution de la suite et limites

Le socle compte 94 tests Vitest et 55 parcours par moteur. La phase 2 ajoute 13 tests Vitest et deux parcours par moteur (reprise 0.8.0 et sonde de démo). Les attentes de version, tables et base future suivent le schéma 10. Les sources historiques simulées sont construites sans la table projects. Les cas de table absente en 0.9.0 et de table inattendue en 0.8.0 sont refusés explicitement.

La saisie partielle vit en mémoire jusqu’à validation de la structure minimale du brouillon. Une fermeture complète ne garantit la reprise que des brouillons enregistrés. Les photos détachées restent stockées par précaution. La reprise de neuf anciennes versions utilise des copies minimales produites par chaque application. Les cas riches et les échecs de transaction sont vérifiés séparément sur bases isolées. Les 36 captures principales, la navigation intégrée et les essais sur iPhone restent à réaliser après accord.
