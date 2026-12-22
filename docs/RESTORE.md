# Vérifier et restaurer

Dans Paramètres → Sauvegardes et restauration, utiliser le sélecteur de fichiers. Sur iPhone, choisir le fichier .tmbak déjà présent dans Fichiers. Le sélecteur reste ouvert à tous les fichiers pour les versions d’iOS qui ne reconnaissent pas cette extension. L’application contrôle le contenu. Aucun fichier ne part vers un serveur.

## Vérifier uniquement

Saisir la phrase du fichier et toucher Vérifier uniquement. Lire la date de création, la version, la taille et les nombres de produits, lots, mouvements, clients, projets, séances, commandes et documents. Le contrôle s’effectue entièrement en mémoire, sans écriture dans IndexedDB. Seul l’historique de vérification de cet appareil est actualisé dans localStorage après succès. La phrase doit être saisie à nouveau pour préparer une restauration.

## Restaurer une copie

1. Si la base de destination contient des changements à conserver, faire une [copie de sécurité](BACKUP.md) et la vérifier avant de choisir le fichier à restaurer. Fermer les autres fenêtres de l’application.
2. Sélectionner la sauvegarde, saisir sa phrase puis toucher Préparer la restauration. Le fichier ne peut dépasser 64 Mio. Les formats inconnus, fichiers tronqués, phrases erronées et authentifications invalides sont refusés avant écriture.
3. Vérifier la date et les volumes. Un fichier valable mais ancien peut faire perdre les saisies récentes. Annuler en cas de doute. Un changement du fichier sélectionné invalide le précédent aperçu.
4. Cocher la confirmation et toucher Remplacer mes données. Garder l’app ouverte. Après succès, l’application se recharge. Vérifier le thème, le rappel et la personnalisation. Le remplacement par une copie antérieure à 0.4.0 rétablit la disposition par défaut car ces réglages étaient absents. Pour contrôler un ancien fichier sans changement, utiliser seulement la vérification. Une restauration sur un nouvel appareil nécessite seulement la copie et sa phrase.

## Contrôles et atomicité

Le déchiffrement authentifié précède le décodage. Le lecteur accepte le format 1 produit par 0.3.0 (schéma 3), 0.3.1, 0.4.0 et 0.5.0 (schéma 4), 0.6.0 (schéma 5), 0.6.1 (schéma 6), 0.7.0 (schéma 7), 0.7.1 (schéma 8), 0.8.0 (schéma 9) et 0.9.0 (schéma 10). La restauration conserve le schéma courant et ne peut pas rétablir un ancien contrôle d’accès. Les longueurs et empreintes des fichiers, le type des photos, les UUID, les clés uniques et les relations sont vérifiés dans des structures isolées en mémoire. L’audit rejoue le journal et contrôle inventaires, commandes, quantités reçues, sorties, coûts de séance, références des écritures financières, propriétaires des documents et suivi de cicatrisation. Le contrôle des fichiers ne décode pas les photos et ne certifie pas la validité juridique d’un consentement.

Les données contrôlées restent dans une fermeture privée jusqu’à confirmation. Le quota estimé est comparé à la taille du fichier lorsque disponible. Une révision métier modifiée depuis la préparation bloque le remplacement. Une transaction Dexie unique sur toute la base remplace les seules tables portables par clear et bulkAdd. Le navigateur annule les écritures si une erreur survient avant validation de la transaction. Aucune fusion, aucune réexécution des débits et aucune suppression de la base. Le contrôle de révision couvre les accès applicatifs, pas une écriture directe extérieure. Après interruption, suivre [la procédure de reprise](RECOVERY.md).
