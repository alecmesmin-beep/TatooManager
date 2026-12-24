# Créer une sauvegarde 0.10.0 (branche de travail)

Dans Paramètres, ouvrir Sauvegardes et restauration. Choisir une longue phrase unique de 15 à 512 caractères, par exemple plusieurs mots tirés au hasard. La confirmer et toucher Générer le fichier. Toute différence d’espace ou de casse compte. Conserver cette phrase hors du téléphone, séparément des fichiers. Sa perte peut rendre les copies irrécupérables.

1. Toucher Télécharger .tmbak ou, si Safari le propose pour ce format, Partager ou enregistrer dans Fichiers. Choisir Enregistrer dans Fichiers, puis Sur mon iPhone pour tester sans Internet. Le dossier de téléchargement Safari peut être configuré dans iCloud. Vérifier la destination avant toute utilisation. Le partage dépend de l’OS et de l’application choisie.
2. Repérer le fichier TatooManager_AAAA-MM-JJ_HHMM.tmbak, horodaté à la minute locale. En cas de doublon de nom, conserver les deux. Fermer le panneau libère le fichier généré en mémoire.
3. Sélectionner la copie enregistrée dans Fichiers et utiliser Vérifier uniquement. Contrôler sa date et ses volumes. Tester régulièrement une restauration sur un profil isolé. Conserver deux copies sur des supports distincts en dehors du dépôt.

## Ce qui est inclus

Une transaction de lecture capture les 22 tables métier et settings ensemble. Les données sont contrôlées avant chiffrement. Les pièces et photos conservent leurs octets et leur type MIME. Les objets File conservent également leur nom et leur date de modification. Les préférences portables incluent le thème, le rappel et, si elle existe, la personnalisation (prénom, studio, ordre et visibilité des cartes, favoris et masquage financier). Quitter la démo avant toute sauvegarde. La démonstration persiste dans une base locale séparée. Ses données et réglages sont exclus des fichiers. Une préférence inconnue bloque l’export pour éviter une perte silencieuse. La révision interne de device reste propre à l’appareil, comme l’historique de génération et de vérification. Ni identifiant distant ni ancien téléphone ne sont nécessaires.

## Format binaire v1

| Octets | Sens |
|---|---|
| 0 à 4 | Signature ASCII TMBAK |
| 5 | Version 1 déterminant les paramètres cryptographiques |
| 6 à 21 | Sel aléatoire de 128 bits |
| 22 à 33 | Vecteur d’initialisation aléatoire de 96 bits |
| 34 à la fin | Texte chiffré puis étiquette GCM de 128 bits |

Web Crypto génère sel et IV indépendamment à chaque export. La phrase en UTF-8 passe par PBKDF2-HMAC-SHA-256 avec 600 000 itérations. La clé AES-256-GCM est non exportable. Les 34 octets d’en-tête servent de données associées authentifiées. La politique de dérivation est fixée par version et ne peut pas être augmentée par un fichier malveillant. Le choix suit le seuil PBKDF2 SHA-256 du [guide OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html) et la disponibilité native dans Web Crypto. Mesurer la latence sur les iPhone cibles. Une évolution de ces paramètres demandera une nouvelle version du format.

Le contenu chiffré commence par la longueur du JSON (entier 32 bits non signé, grand-boutiste), suivie du JSON UTF-8 et des pièces binaires concaténées dans l’ordre des documents. Le JSON contient la version source 0.10.0, le schéma 11, l’instant UTC, les préférences et les tables. Conserver les copies 0.3.0 (schéma 3) ainsi que 0.3.1, 0.4.0 et 0.5.0 (schéma 4). La 0.10.0 lit aussi la 0.9.0 du schéma 10, les copies 0.8.0 du schéma 9 et les copies 0.6.0 du schéma 5, 0.6.1 du schéma 6, 0.7.0 du schéma 7 et 0.7.1 du schéma 8. Les anciennes versions ne lisent pas les nouvelles copies. Chaque descripteur de fichier indique taille, type et empreinte SHA-256. L’ensemble est authentifié. Le nom, la taille et la date externe du fichier restent visibles.

Le fichier complet est limité à 64 Mio dont 8 Mio maximum de JSON. Plusieurs copies en mémoire sont nécessaires. Même sous ces plafonds, iOS peut interrompre une opération. Aucune sauvegarde partielle n’est proposée.

## Historique et rappels

L’application distingue génération, demande de téléchargement, lancement du partage et vérification après relecture, y compris pendant la préparation d’une restauration. Les derniers horodatages restent dans localStorage, séparément de la base métier. Une vérification indique que le fichier relu est cohérent, sans garantir qu’il est le plus récent ni qu’il restera accessible. L’âge et le prochain rappel utilisent la date de création de la dernière copie relue. Les changements comptent les transactions validées de paramètres, de métier et de restauration depuis la dernière génération sur cet appareil.

Le rappel apparaît dans l’application ouverte, à la journée, tous les 3, 7 ou 15 jours ou au mois civil. Il est désactivé initialement. Aucun envoi, aucune notification ni sauvegarde en arrière-plan.

## Photos du catalogue en 0.6.0

Le sélecteur accepte une image de 20 Mio au maximum dans un format décodable par le navigateur. La conversion via canvas produit un JPEG, grand côté de 1 200 px maximum, ramené à 900 ou 640 px si nécessaire, sans métadonnées EXIF originales. Chaque photo doit tenir dans 512 Kio. Les photos produit, y compris celles de produits archivés, sont protégées avec les documents dans la copie AES-256-GCM. La limite totale reste 64 Mio, avec 8 Mio maximum de métadonnées. Un dépassement bloque l’export sans suppression de données. Le décodage et le chiffrement consomment aussi de la mémoire. Surveiller la rubrique Stockage et vérifier les copies avant d’approcher ces limites.

## Photos en 0.7.1

Les nouvelles photos de produit conservent leurs octets d’origine jusqu’à 20 Mio par fichier, avec leurs éventuelles métadonnées de localisation. Utiliser uniquement des images fictives sans donnée personnelle. L’ancienne compression reste applicable aux étiquettes. Le cadrage est indépendant du fichier. La limite globale de la copie reste de 64 Mio. Vérifier la taille disponible avant d’ajouter plusieurs originaux.

## Achats en 0.8.0

Le format chiffré reste identique. Les tables contiennent aussi offres, favoris fournisseurs, brouillons, montants figés, reliquats, bons, paiements et remboursements. Avant remplacement, l’audit recalcule les ventilations et les cumuls, vérifie les références et rapproche chaque événement financier de son écriture. Restaurer ne rejoue aucune opération commerciale. L’export et le remplacement de la base Démo sont refusés. Le choix du profil actif reste sur l’appareil.

## Clients et projets en 0.9.0

Le format chiffré v1 inclut les projets archivés, brouillons, sujets personnels, prix, photos et préférence de tri. Les images sont transportées une fois par document, même si plusieurs fiches y font référence. Pour les neuf sources antérieures, le lecteur complète en mémoire le jeu de tables avec une liste vide de projets. Il refuse une table projets inattendue dans ces versions ou manquante en 0.9.0. Les contrôles portent aussi sur les propriétaires, couvertures, références, réservations et liens de suivi. Les pièces ne sont pas publiées.

Conserver une copie 0.8.0 vérifiée avant migration. Les nouvelles copies et les bases migrées sont incompatibles avec l’ancienne application. Une erreur de quota impose de conserver les données du site et de libérer de l’espace ailleurs. Tester la restauration dans un profil séparé. IndexedDB reste en clair sur l’origine, y compris pour les photos et les commentaires. Aucune collecte réelle autorisée.

## Carnet en 0.10.0

Les dix formats précédents sont validés avec leurs tables respectives avant initialisation des cinq tables du carnet. Le lecteur refuse une table nouvelle introduite dans un ancien format ou manquante dans le nouveau. Les annotations, compétences, objectifs, modèles, comparaisons et métadonnées des séances restent dans le même fichier chiffré. La vérification contrôle les liens et recalcule les coûts depuis les mouvements et dosages. Seule la restauration confirmée remplace le contenu portable en une transaction. Garder la copie vérifiée de la version précédente.
