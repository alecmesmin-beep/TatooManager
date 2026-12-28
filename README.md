# TatooManager

PWA individuelle pour gérer un studio depuis un iPhone, hors connexion après le premier chargement. La version de référence **[0.10.0](https://alecmesmin-beep.github.io/TatooManager/)**, validée par Alec sur iPhone, ajoute le [carnet de séances](docs/SEANCES_TESTS.md), les réglages multiples, les bilans, les modèles, les objectifs et la comparaison des entraînements. Elle préserve les [clients et projets de tatouage](docs/CLIENTS.md), les brouillons de séance et le récapitulatif par client. Elle conserve les [commandes fournisseurs, réceptions et dépenses](docs/COMMANDES.md), l’[interface Tattoo Premium](docs/DESIGN_SYSTEM.md), le tableau de bord personnalisable, la recherche locale et une démonstration facultative de 21 références dans Paramètres. Le [catalogue](docs/CATALOG.md) permet de gérer les références, catégories, conditionnements et mouvements, de préparer une liste de réapprovisionnement et de contrôler un CSV avant import. Le [journal, les inventaires et les capsules](docs/TESTING.md#mission-06a) fonctionnent hors ligne. Seuls les fichiers de sauvegarde sont chiffrés. IndexedDB reste en clair. N’utiliser aucune donnée réelle.

Consulter le [parcours de validation sur iPhone](docs/CLIENTS_IPHONE.md) et la [feuille de route](docs/ROADMAP.md).

Pour une installation existante, suivre la [mise à jour sur iPhone](docs/DEPLOYMENT.md#mises-à-jour) depuis l’icône habituelle. Conserver une [copie chiffrée vérifiée](docs/BACKUP.md) et sa phrase séparément. La 0.10.0 reprend dix versions antérieures de sauvegarde, de 0.3.0 à 0.9.0. La migration Dexie 10 vers 11 est additive et automatique.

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

- [Sauvegarder](docs/BACKUP.md), [restaurer](docs/RESTORE.md), [récupérer ses données](docs/RECOVERY.md) et [comprendre les risques](docs/SECURITY_MODEL.md)
