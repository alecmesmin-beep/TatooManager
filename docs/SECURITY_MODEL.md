# Modèle de menaces de la version 0.5.0

L’application vise un seul opérateur sur un appareil sous son contrôle. La confiance repose sur le système, le profil navigateur, l’origine HTTPS, le code livré et ses dépendances. Les données réelles restent exclues de la prévisualisation.

## Accès et confidentialité

1. **Ouverture directe.** Toute personne ayant accès à la session de l’appareil peut consulter ou modifier les données et créer des exports. Le sélecteur d’apps peut afficher un aperçu.
2. **Chiffrement du fichier.** La [sauvegarde](BACKUP.md) utilise sa propre phrase et un sel indépendant. Le chiffrement authentifié protège confidentialité et intégrité du contenu, sous réserve d’une phrase forte, d’un appareil sain et d’une copie intacte. Aucune protection contre la substitution par une ancienne copie valable.
3. **Stockage local en clair.** Les enregistrements IndexedDB et Blob restent lisibles par un script de même origine. Le chiffrement et le code de déverrouillage d’iOS constituent une première barrière.

## Menaces, mesures et risque résiduel

| Menace                                    | Mesures et limites                                                                                                                                                                                                        |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Téléphone volé ou perdu                   | Code iOS et délai de veille court, deux copies chiffrées hors téléphone. Une session ouverte ou un profil compromis reste exposé.                                                                                         |
| Accès occasionnel non autorisé            | Garder l’appareil sous contrôle. Quitter les formulaires sensibles avant de changer d’application et sécuriser l’écran avec le bouton latéral.                                                                            |
| Effacement ou éviction                    | Stockage persistant demandé explicitement si disponible, rappel et procédures de reprise. La persistance n’empêche pas l’effacement volontaire.                                                                           |
| Corruption locale                         | Validation Zod, relecture des mouvements, relations et montants avant export et après déchiffrement. Une modification cohérente ou la disparition d’un historique entier peuvent rester indétectables.                    |
| Copie altérée, phrase erronée             | GCM et empreintes des pièces. Vérifier la dernière copie sur support distinct. Une phrase faible reste vulnérable aux essais hors ligne.                                                                                  |
| Interruption de restauration              | Aperçu privé, confirmation, contrôle de révision et transaction unique. Aucun point de retour après validation sans copie préalable.                                                                                      |
| Quota ou mémoire insuffisants             | Indications StorageManager, plafonds, refus si espace estimé trop faible et annulation de la transaction sur erreur. Une terminaison par iOS reste possible.                                                              |
| Scripts, chaîne de livraison, dépendances | Ressources locales, verrou npm, CI, revue des changements et des fichiers Pages. Une version compromise peut lire l’interface, les phrases et IndexedDB. Éviter tout script tiers et contrôler les droits de déploiement. |
| Partage d’origine                         | Un chemin GitHub Pages et le scope du service worker ne cloisonnent ni IndexedDB ni localStorage. Un projet voisin sur le même hôte peut lire ou modifier ces données.                                                    |

## Condition avant données clients réelles

Réserver une origine HTTPS dédiée au studio avec déploiement contrôlé, sans autre projet ni script tiers. Valider les mises à jour, les droits GitHub, une politique CSP restrictive, les durées de conservation, l’effacement et la reprise sur un appareil secondaire. Migrer par copie chiffrée vérifiée car le changement d’origine crée un stockage séparé. Tester sur données synthétiques avant toute collecte.

Le chiffrement intégré des données au repos nécessite une migration dédiée. Le modèle actuel indexe les relations et lit directement plusieurs tables. Il faut définir les champs et index qui peuvent rester visibles, générer une clé de données aléatoire enveloppée par une clé dérivée de la phrase, authentifier chaque enregistrement et pièce avec un IV distinct et l’identité de la ligne, gérer la rotation et la récupération indépendante. Prévoir migration dans un espace séparé, contrôle des volumes, interruption, bascule atomique, fermeture multi-onglet, purge des clés en mémoire et traitement des anciennes copies en clair. Chiffrer isolément quelques champs laisserait index et documents exposés.

## Fichiers et partage en 0.5.0

Le CSV est en clair, même avec le masquage financier activé. Les valeurs ressemblant à des formules reçoivent une protection à l’export. Vérifier la provenance avant ouverture dans un tableur. Le code d’origine empêche l’import accidentel entre profils, sans authentifier un fichier modifié. Le partage de la liste ne s’effectue que sur action explicite via le système. Les images sont réencodées sur l’appareil et demeurent lisibles dans IndexedDB.

Sur Safari, un résultat faux de persisted() indique une conservation au mieux. Le système peut évincer le stockage. Le refus ne prouve aucune perte et ne donne aucun motif précis. La demande persist() reste à la discrétion du navigateur. Conserver l’icône existante, vérifier l’espace disponible et tester les copies chiffrées.
