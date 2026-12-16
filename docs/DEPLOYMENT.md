# Livraison statique

Aucune publication configurée dans la CI. Tester avec npm run build puis npm run preview sur http://localhost:4173/TatooManager/. Le service worker requiert HTTPS ou localhost.

Après validation explicite uniquement, sélectionner GitHub Actions comme source Pages. Préparer un workflow manuel workflow_dispatch protégé par approbation de l’environnement github-pages. Sur la révision validée, exécuter npm ci et les contrôles, transmettre uniquement dist avec actions/upload-pages-artifact puis actions/deploy-pages avec permissions pages write et id-token write limitées au déploiement. Vérifier la base /TatooManager/ et le scope du worker. Un changement de chemin implique de revoir aussi le fallback Workbox et les tests.

Dans Safari sur iPhone, ouvrir l’URL HTTPS, utiliser Partager puis Sur l’écran d’accueil. Lancer depuis l’icône en ligne, attendre « Disponible hors connexion », fermer puis rouvrir en mode avion.

## Mises à jour

Une version téléchargée peut rester en attente tant qu’un onglet ou la fenêtre autonome utilise l’ancienne. Terminer les saisies, sauvegarder dès que cette fonction existe, fermer toutes les fenêtres et relancer en ligne. Vérifier la version et refaire le test hors ligne. Une installation interrompue ou un cache évincé peut nécessiter un nouveau chargement réseau. Ne pas effacer les données du site pour forcer une mise à jour. Pour revenir en arrière, redéployer un artefact validé compatible avec le schéma présent. Le retour du code ne rétrograde pas IndexedDB.
