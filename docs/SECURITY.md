# Sécurité et continuité

Lire [le modèle de menaces](SECURITY_MODEL.md) et [la procédure de reprise](RECOVERY.md). L’accès à l’application dépend de la sécurité du téléphone. Seules les sauvegardes sont chiffrées. Ne saisir aucune donnée réelle pendant cette phase. Interdire toute API distante, télémétrie, ressource tierce et donnée métier dans les URL, journaux, captures, issues et artefacts CI. Le serveur statique peut observer les requêtes de ressources et l’adresse IP. Examiner les dépendances et le contenu de chaque livraison.

IndexedDB ne chiffre pas les données pour l’application. Toute personne ayant accès au profil ou tout script de la même origine peut potentiellement les lire. Verrouiller et chiffrer l’appareil, réserver une origine de confiance avant usage sensible (les projets Pages d’un même hôte partagent une origine), limiter les champs et définir les durées de conservation et autorisations photo avant collecte.

Navigation privée, quota, manque d’espace, éviction iOS, effacement des données, désinstallation ou perte de l’appareil peuvent entraîner une perte complète. Changer de domaine, port ou contexte d’installation peut présenter une base vide. Vérifier l’origine avant restauration. Le précache ne sauvegarde aucune donnée.

## Politique avant production métier

1. Export local quotidien et avant migration. Inclure version de format, date, volumes, pièces jointes et contrôle d’intégrité. Chiffrement authentifié avec secret conservé séparément. Garder deux copies indépendantes sur supports chiffrés hors dépôt. Tester régulièrement une restauration isolée.
2. À l’import, déchiffrer et valider par Zod, vérifier versions, relations, lots, totaux et espace disponible. Rejeter les versions inconnues. Afficher un bilan avant confirmation, sauvegarder l’existant puis remplacer en transaction avec annulation sur erreur.
3. Incrémenter les versions Dexie sans modifier les anciennes migrations. Tester chaque chemin depuis les versions supportées, notamment interruption et quota insuffisant. Fermer les autres onglets. En cas d’échec conserver la base, suspendre les écritures et restaurer une copie compatible si nécessaire.

Le masquage financier cache les montants à l’écran. Il ne chiffre aucune écriture. Quitter la démo pour retrouver le profil initial. Les captures de CI utilisent uniquement une base éphémère vide ou des exemples fictifs. Ne jamais archiver de capture issue du profil d’un utilisateur.

## Dépôt

Pour la mission 03, le contrôle des chemins autorise précisément trois nouvelles illustrations publiques, `public/emblem.svg`, `public/engraving.webp` et `public/rose.webp`. Ce sont les seuls ajouts graphiques nécessaires en plus des icônes PWA déjà autorisées. Vérifier l’absence de script et de référence externe dans le SVG et de métadonnées privées dans les WebP.

.gitignore exclut les formats usuels et les fichiers .tmbak. Seul docs/BACKUP.md reçoit une exception nominative au filtre des chemins de sauvegarde afin de documenter le format. npm ci configure le hook local de ce clone Git. Le hook et la CI contrôlent les chemins suivis par liste autorisée. Un hook se contourne et un texte autorisé peut contenir des données sensibles. Examiner le diff indexé et les images avant chaque envoi. En cas de fuite, arrêter les envois, restreindre l’accès, prévenir le responsable en privé et coordonner la purge de l’historique et des copies.

La seule nouvelle exception graphique de la mission 04 est `public/catalogue.webp`, une planche originale de visuels de produits, préparée sans métadonnées personnelles pour l’affichage hors ligne. Les photos du téléphone et les CSV restent exclus du dépôt. Les captures de test restent hors Git.
