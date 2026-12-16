# TatooManager

PWA individuelle pour remplacer progressivement les Raccourcis iOS du studio. La version 0.2.0 prépare le stockage métier local et propose un tableau de bord présentant les modules futurs, des paramètres de thème persistants et le démarrage hors connexion après chargement initial. Les écrans métier et la sauvegarde restent à venir. N’utiliser aucune donnée réelle.

## Windows PowerShell

Depuis un clone Git avec Node.js 24 LTS et npm, exécuter les commandes suivantes. L’installation configure core.hooksPath pour ce dépôt.

```powershell
npm.cmd ci
npm.cmd run dev
```

Ouvrir http://localhost:5173/TatooManager/. Pour tester le mode avion, arrêter le serveur avec Ctrl+C puis utiliser la version compilée.

```powershell
npx.cmd playwright install chromium webkit
npm.cmd run check
npm.cmd run preview
```

Ouvrir http://localhost:4173/TatooManager/ et attendre l’indication de disponibilité hors connexion. Les deux ports utilisent des bases séparées.

## Références

- [Vision](docs/PROJECT_VISION.md) et [phases proposées](docs/ROADMAP.md)
- [Architecture](docs/ARCHITECTURE.md) et [modèle](docs/DATA_MODEL.md)
- [Sécurité et sauvegarde](docs/SECURITY.md), [tests](docs/TESTING.md) et [installation](docs/DEPLOYMENT.md)
- [Consignes de contribution](AGENTS.md) et [historique](CHANGELOG.md)
