# Livraison statique

Aucune publication configurée dans la CI. Tester avec npm run build puis npm run preview sur http://localhost:4173/TatooManager/. Le service worker requiert HTTPS ou localhost.

## Prévisualisation publique des missions 00B à 05 depuis un iPhone

La branche indépendante `preview/mission-00` contient uniquement la sortie de production et un fichier .nojekyll. La démo incluse dans le code utilise uniquement des exemples fictifs, sans copie de la base ni historique de la branche de développement. Garder les anciennes versions dans l’historique de prévisualisation pour les tests de mise à jour. Les modifications de la PR ne sont pas publiées automatiquement. En revanche, tout nouvel envoi sur la branche de prévisualisation sera servi une fois Pages activé. Réserver cette branche aux instantanés validés pour test.

1. Dans Safari, se connecter à GitHub avec les droits d’administration du dépôt et ouvrir [Settings → Pages](https://github.com/alecmesmin-beep/TatooManager/settings/pages). Si les menus manquent, demander la version pour ordinateur via le menu de la page Safari.
2. Sous **Build and deployment**, choisir **Deploy from a branch** dans **Source**.
3. Choisir **preview/mission-00** et **/ (root)**, puis **Save**. Ne pas sélectionner main. Laisser intacts le domaine et les protections du dépôt.
4. Attendre la fin de **pages build and deployment** sous Actions. Recharger les réglages Pages puis toucher **Visit site**. L’adresse attendue est https://alecmesmin-beep.github.io/TatooManager/ avec la majuscule et le slash final. En cas de 404, vérifier la branche, la racine et le dernier déploiement.
5. Pour installer, utiliser [la checklist iPhone](TESTING.md#validation-sur-iphone). Ne saisir aucune donnée personnelle. Pour arrêter la prévisualisation, utiliser **Unpublish site** dans les options du site Pages. Une copie déjà installée peut rester en cache.

## Production ultérieure

Après validation explicite uniquement, sélectionner GitHub Actions comme source Pages. Préparer un workflow manuel workflow_dispatch protégé par approbation de l’environnement github-pages. Sur la révision validée, exécuter npm ci et les contrôles, transmettre uniquement dist avec actions/upload-pages-artifact puis actions/deploy-pages avec permissions pages write et id-token write limitées au déploiement. Vérifier la base /TatooManager/ et le scope du worker. Un changement de chemin implique de revoir aussi le fallback Workbox et les tests.

Dans Safari sur iPhone, ouvrir l’URL HTTPS, utiliser Partager puis Sur l’écran d’accueil. Lancer depuis l’icône en ligne, attendre « Disponible hors connexion », fermer puis rouvrir en mode avion.

## Mises à jour

Pour passer de 0.5.0 à 0.6.0 sur iPhone, conserver l’installation et les données de Safari.

1. Terminer les saisies, fermer les onglets du site et fermer complètement TatooManager via le sélecteur d’apps.
2. En ligne, rouvrir depuis l’icône habituelle et rester une trentaine de secondes sur l’ancien écran si nécessaire. Aucune saisie n’est requise.
3. Fermer complètement puis relancer depuis cette même icône. Vérifier **v0.6.0** en bas de page et **Disponible hors connexion** avant le test en mode avion. Si l’ancienne version persiste, patienter en ligne et refaire la relance. La propagation Pages et la vérification par iOS peuvent être différées. Ne pas supprimer l’app ou les données du site.

La version 0.3.0 pouvait rester sur l’écran d’ouverture avant d’appeler register. Avec un worker déjà installé, une navigation dans sa portée permet au navigateur de contrôler le script à la même adresse `/TatooManager/sw.js`. Workbox active le nouveau worker après précache réussi (`skipWaiting`) et prend en charge les fenêtres de sa portée (`clientsClaim`). Le JavaScript de l’écran déjà ouvert reste chargé jusqu’à la navigation suivante. Aucun rechargement forcé ne vient interrompre les formulaires. Sans worker installé, une navigation en ligne charge le site directement. Dès 0.3.1, l’enregistrement demande `updateViaCache: "none"` pour les contrôles du script et de ses imports.

Une installation interrompue ou un cache évincé peut nécessiter un nouveau chargement réseau. Redéployer uniquement une version compatible avec le schéma présent. Le retour du code ne rétrograde pas IndexedDB. Avant toute future évolution des ressources, réévaluer l’activation immédiate et la coexistence des fenêtres.

## Mission 07 · 0.8.0

Alec a validé la [prévisualisation GitHub Pages](https://github.com/alecmesmin-beep/TatooManager/actions/runs/50881911930) sur iPhone. Elle correspond au code de `074454e` publié sur la branche de prévisualisation dans `113d3ce`.

Avant migration, vérifier une sauvegarde chiffrée 0.7.1 et conserver la copie. Utiliser la même origine et le même chemin. Fermer les anciennes fenêtres, rouvrir en ligne et vérifier la version et la disponibilité hors connexion. Ne pas supprimer Safari, le stockage du site ni l’icône existante. Après migration en schéma 9, une ancienne application ne peut plus ouvrir cette base. En cas d’erreur, conserver la base, relever le message et vérifier la place disponible. Tester la restauration dans un profil de test séparé. Suivre la [recette mobile](TESTING.md#mission-07--phase-3).

## Mission 08 · 0.9.0

Alec a validé sur iPhone la [prévisualisation Pages](https://github.com/alecmesmin-beep/TatooManager/actions/runs/51123066003) publiée dans `f05fbcb` à partir de `16dcc87`. La clôture ne nécessite aucune réinstallation.

Avant migration depuis la 0.8.0, garder une sauvegarde vérifiée et sa phrase séparée. Conserver le même chemin, le stockage Safari et l’icône existante. Relancer en ligne puis vérifier v0.9.0 et « Disponible hors connexion ». Dexie 10 ajoute la table des projets sans réécriture des séances. La 0.8.0 ne peut pas rouvrir une base migrée. En cas d’anomalie, conserver le stockage et tester la [restauration](RESTORE.md) sur une base isolée.

## Mission 09 · 0.10.0

Alec a validé la prévisualisation isolée sur iPhone. La [PR nº 12](https://github.com/alecmesmin-beep/TatooManager/pull/12) utilise le manifeste officiel inchangé. Le navigateur déduit l’identifiant du start_url relatif à la racine /TatooManager/. La portée, le worker, les noms de bases et les clés de préférences restent ceux de la 0.9.0. Les données de « TM Test 09 » restent séparées et ne sont pas importées.

Sur l’installation habituelle, garder une sauvegarde chiffrée vérifiée et la phrase séparée. Fermer les autres fenêtres de TatooManager, relancer en ligne depuis l’icône habituelle et attendre v0.10.0 puis « Disponible hors connexion ». Relancer si le cache affiche encore la version précédente. La première ouverture de chaque base ajoute cinq magasins Dexie sans effacer les anciens. En cas d’erreur, conserver les données du site et la sauvegarde, relever le message et interrompre les saisies. Ne pas désinstaller, vider Safari, restaurer à l’aveugle ou republier un client limité au schéma 10 sur une base déjà migrée.
