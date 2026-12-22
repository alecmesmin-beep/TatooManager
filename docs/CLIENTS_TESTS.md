# Mission 08 · Contrôles des phases 2 et 3

**Base 0.8.0, cible 0.9.0, Dexie 10.** Les contrôles utilisent uniquement des profils et images de test. L’état de référence reste main. Voir [les choix approuvés](CLIENTS.md), [le modèle](DATA_MODEL.md) et [la reprise des sauvegardes](BACKUP.md).

## Lecture des résultats

Un scénario peut appeler plusieurs tests et un même test couvrir plusieurs scénarios. La matrice décrit les assertions testées. Les résultats ci-dessous concernent la phase 3 en local sur Chromium 156 et Vitest. Le statut « Réussi » indique que les assertions listées sont passées dans les suites indiquées. Il ne valide ni les compléments physiques ni WebKit. Les résultats des [contrôles de la PR nº 11](https://github.com/alecmesmin-beep/TatooManager/pull/11/checks) ne valent que pour leur propre commit.

**Bilan local** — 109/109 Vitest, 59/59 Chromium dont les neuf parcours de migration, les deux thèmes et la reprise hors connexion. ESLint, Prettier, confidentialité, TypeScript et build PWA réussis. Le contrôle complet npm run check reste incomplet sur ce poste, faute de binaire WebKit. Le lanceur utilise Chromium système sous Linux hors CI uniquement en l’absence du navigateur attendu et de CHROMIUM_PATH. Aucune substitution pour WebKit. Aucun essai physique déclaré.

- **C** — [clients.test.ts](../src/persistence/clients.test.ts), stockage local isolé, groupes nommés par ID.
- **T** — [tattooForm.test.ts](../src/domain/tattooForm.test.ts), état du formulaire indépendant de React et conversion monétaire.
- **R** — [repositories.test.ts](../src/persistence/repositories.test.ts), intégrité du registre.
- **A** — [archive.test.ts](../src/services/archive.test.ts), sauvegardes et erreurs de restauration.
- **F** — [checkout.test.ts](../src/persistence/checkout.test.ts), achats, paiements et remboursements.
- **B** — [clients.spec.ts](../e2e/clients.spec.ts) et [sonde de test](../e2e/browser-clients.ts), services compilés en mémoire, navigateur hors réseau.
- **M** — [upgrade.spec.ts](../e2e/upgrade.spec.ts), anciennes applications issues de l’historique Pages sur serveur local.
- **U** — [interface.spec.ts](../e2e/interface.spec.ts), navigation et thèmes existants.

- **V** — [mission08.spec.ts](../e2e/mission08.spec.ts) et [jeu fictif](../e2e/browser-studio.ts), parcours Studio mobile en clair et sombre, Chromium et WebKit.

| ID  | Résultat local | Test       | Assertion automatique                                                                               | Complément de recette                                           |
| --- | -------------- | ---------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| C01 | Réussi         | C, V       | Thomas Dupont retrouvé par commentaire                                                              | Création et fiche à l’écran                                     |
| C02 | Réussi         | C          | Nom ou prénom seul, accents, espaces internes préservés, identité vide refusée                      | Saisie après erreur                                             |
| C03 | Réussi         | C          | Commentaire libre multiligne, réseau et téléphone acceptés                                          | Clavier                                                         |
| C04 | Réussi         | C          | Casse, accents et chiffres normalisés, aucun résultat et retour à la liste                          | Position au retour                                              |
| C05 | Réussi         | C          | Ordre inversé conservé après réouverture de la base                                                 | Commande de tri                                                 |
| C06 | Réussi         | C          | Homonyme signalé, poursuite explicite avec UUID distinct                                            | Choix de la fiche existante                                     |
| C07 | Réussi         | C          | UUID, séance et couverture conservés, ancien état refusé à l’édition                                | Modification visuelle                                           |
| C08 | Réussi         | C, V       | Archive exclue des choix, brouillon conservé, restauration avant finalisation                       | Vue archives                                                    |
| C09 | Réussi         | T, C, V    | Annulation sans modifier les champs, reprise du brouillon                                           | Retour de navigation                                            |
| P01 | Réussi         | C, V       | Zéro réalisation, aucun débit de projet, références partagées                                       | Formulaire de création                                          |
| P02 | Réussi         | C          | Tracés, 180 minutes, 20 000 centimes, projet en cours                                               | Confirmation                                                    |
| P03 | Réussi         | C, V       | Deux séances, 420 minutes, 45 000 centimes                                                          | Séparation des deux prix                                        |
| P04 | Réussi         | C          | Trois séances, 600 minutes, 65 000 centimes, terminé                                                | Présentation                                                    |
| P05 | Réussi         | C, V       | Retouche gratuite, 630 minutes, total inchangé, une réalisation                                     | Affichage du zéro                                               |
| P06 | Réussi         | C          | Prix absent et somme partielle distincts de zéro                                                    | Mention partielle                                               |
| P07 | Réussi         | C          | Deux réalisations, galeries et prix distincts                                                       | Consultation                                                    |
| P08 | Réussi         | C, V       | Références et résultats indépendants, listes vides acceptées                                        | Compacité et emplacement vide                                   |
| P09 | Réussi         | C          | Réouverture et nouvelle clôture sans modification des totaux                                        | Actions                                                         |
| P10 | Réussi         | C          | Archivage, blocage du rattachement, restauration                                                    | Confirmation                                                    |
| S01 | Réussi         | C, V       | Projet réservé, confirmation requise, une seule création                                            | Sélecteur                                                       |
| S02 | Réussi         | C, T, V    | Création rapide puis rattachement au brouillon révisé                                               | Parcours depuis Séances                                         |
| S03 | Réussi         | C, T, V    | Liens préremplis, historique du projet                                                              | Navigation                                                      |
| S04 | Réussi         | C          | Projet d’un tiers refusé                                                                            | Message visible                                                 |
| S05 | Réussi         | C, R       | Aucun lien client ou projet TRAINING, photo SELF refusée                                            | Parcours existant uniquement                                    |
| S06 | Réussi         | C          | Brouillon libre, sujet explicite exigé, registre personnel dans les deux sens, suivi restauré       | Choix personnel                                                 |
| S07 | Réussi         | C          | Deux validations concurrentes, un succès, un projet et un seul débit                                | Double appui tactile                                            |
| S08 | Réussi         | C          | Quota simulé lors de la dernière écriture, instantané inchangé                                      | Message de reprise                                              |
| S09 | Réussi         | C          | Carte isolée puis regroupement confirmé sans réécriture des mouvements                              | Aperçu                                                          |
| S10 | Réussi         | C          | Pièce incohérente, annulation du rattachement                                                       | Explication du blocage                                          |
| I01 | Réussi         | C, B, V    | Plusieurs références et résultats, couverture et fichier partagé                                    | Zoom et netteté                                                 |
| I02 | Réussi         | B          | Sélection nulle et fichier illisible gérés                                                          | Annulation du sélecteur iOS                                     |
| I03 | Réussi         | B, C       | JPEG synthétique EXIF 6 réorienté, EXIF retiré, quota simulé                                        | Appareil photo réel                                             |
| I04 | Réussi         | C, B       | Retrait du lien sans suppression du fichier partagé                                                 | Galerie                                                         |
| F01 | Réussi         | T, C       | Centimes exacts, gratuité, inconnu, prévision distincte et règlement historique intact              | Montants affichés                                               |
| F02 | Réussi         | F          | Paiement unique, remboursements et coûts historiques                                                | Régression des écrans d’achat                                   |
| D01 | Réussi         | C          | Migration v9 avec alias entier, coordonnées, séance, suivi, photo et recette conservés              | Contrôle de reprise sur appareil                                |
| D02 | Réussi         | M, A       | Neuf versions antérieures, sauvegardes chiffrées relues puis restaurées                             | Copie de sécurité avant essai                                   |
| D03 | Réussi         | C, A       | Vérification sans écriture et restauration isolée des archives, médias et liens SELF                | Ne jamais remplacer la base personnelle pour tester             |
| D04 | Réussi         | A, C       | Phrase, corruption, tables, relations, quota et révision contrôlés                                  | Messages d’erreur                                               |
| D05 | Réussi         | B, V       | Démo persistante, cinq visites dont une ajoutée, un document, aucun client personnel, export refusé | Bascule à l’écran                                               |
| D06 | Réussi         | M          | Ancienne PWA, activation, reprise hors ligne, thème et préférences conservés                        | Relance depuis l’icône                                          |
| U01 | Réussi         | U, T, C, V | Navigation existante, retour à la séance et reprise des champs                                      | Retour depuis fiche et reprise hors ligne                       |
| U02 | Réussi         | U, V       | Largeurs 375, 390 et 428 px, clair et sombre et hauteur 430 px avec texte à 130 %                   | Nouveaux écrans, clavier, texte agrandi et VoiceOver à vérifier |

## Évolution de la suite et limites

Le socle compte 94 tests Vitest et 55 parcours par moteur. La phase 2 ajoute 13 tests Vitest et deux parcours par moteur (reprise 0.8.0 et sonde de démo). Les attentes de version, tables et base future suivent le schéma 10. Les sources historiques simulées sont construites sans la table projects. Les cas de table absente en 0.9.0 et de table inattendue en 0.8.0 sont refusés explicitement.

La phase 3 ajoute deux tests Vitest (restauration de brouillon et durée) et deux parcours par moteur, soit 109 tests unitaires et d’intégration et 59 tests par navigateur. Les brouillons incomplets sont enregistrés dans la table sessions. La reprise de neuf anciennes versions utilise des copies minimales produites par chaque application. Les cas riches et les échecs de transaction sont vérifiés séparément sur bases isolées.

Les captures Chromium couvrent six écrans dans les deux thèmes à 375 × 812, 390 × 844 et 428 × 926 px, et sept états complémentaires par thème. Les illustrations géométriques de test sont générées localement. Pour la revue visuelle, M08_ART peut désigner le dossier des quatre maquettes fictives afin de se servir de leurs illustrations comme photos de test. Aucune interface n’est incluse dans l’application sous forme d’image. [Recette iPhone à effectuer après accord](CLIENTS_IPHONE.md).
