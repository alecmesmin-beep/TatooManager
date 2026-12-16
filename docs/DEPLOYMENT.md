# Livraison statique

Aucune publication configurée dans la CI. Tester avec npm run build puis npm run preview sur http://localhost:4173/TatooManager/. Le service worker requiert HTTPS ou localhost.

## Prévisualisation publique des missions 00B, 01 et 02 depuis un iPhone

La branche indépendante `preview/mission-00` contient uniquement la sortie de production et un fichier .nojekyll. Elle ne contient aucune donnée de test ni aucun historique de la branche de développement. Les modifications de la PR ne sont pas publiées automatiquement. En revanche, tout nouvel envoi sur la branche de prévisualisation sera servi une fois Pages activé. Réserver cette branche aux instantanés validés pour test.

1. Dans Safari, se connecter à GitHub avec les droits d’administration du dépôt et ouvrir [Settings → Pages](https://github.com/alecmesmin-beep/TatooManager/settings/pages). Si les menus manquent, demander la version pour ordinateur via le menu de la page Safari.
2. Sous **Build and deployment**, choisir **Deploy from a branch** dans **Source**.
3. Choisir **preview/mission-00** et **/ (root)**, puis **Save**. Ne pas sélectionner main. Laisser intacts le domaine et les protections du dépôt.
4. Attendre la fin de **pages build and deployment** sous Actions. Recharger les réglages Pages puis toucher **Visit site**. L’adresse attendue est https://alecmesmin-beep.github.io/TatooManager/ avec la majuscule et le slash final. En cas de 404, vérifier la branche, la racine et le dernier déploiement.
5. Pour installer, utiliser [la checklist iPhone](TESTING.md#validation-sur-iphone). Ne saisir aucune donnée personnelle. Pour arrêter la prévisualisation, utiliser **Unpublish site** dans les options du site Pages. Une copie déjà installée peut rester en cache.

## Production ultérieure

Après validation explicite uniquement, sélectionner GitHub Actions comme source Pages. Préparer un workflow manuel workflow_dispatch protégé par approbation de l’environnement github-pages. Sur la révision validée, exécuter npm ci et les contrôles, transmettre uniquement dist avec actions/upload-pages-artifact puis actions/deploy-pages avec permissions pages write et id-token write limitées au déploiement. Vérifier la base /TatooManager/ et le scope du worker. Un changement de chemin implique de revoir aussi le fallback Workbox et les tests.

Dans Safari sur iPhone, ouvrir l’URL HTTPS, utiliser Partager puis Sur l’écran d’accueil. Lancer depuis l’icône en ligne, attendre « Disponible hors connexion », fermer puis rouvrir en mode avion.

## Mises à jour

Une version téléchargée peut rester en attente tant qu’un onglet ou la fenêtre autonome utilise l’ancienne. Terminer les saisies, sauvegarder dès que cette fonction existe, fermer toutes les fenêtres et relancer en ligne. Vérifier la version et refaire le test hors ligne. Une installation interrompue ou un cache évincé peut nécessiter un nouveau chargement réseau. Ne pas effacer les données du site pour forcer une mise à jour. Pour revenir en arrière, redéployer un artefact validé compatible avec le schéma présent. Le retour du code ne rétrograde pas IndexedDB.
