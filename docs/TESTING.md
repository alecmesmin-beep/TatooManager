# Vérifications

Avec Node 24, Git et npm ci, installer Chromium et WebKit via npx playwright install chromium webkit. npm run check enchaîne ESLint, Prettier, contrôle des chemins Git, Vitest, TypeScript strict, construction et Playwright sur le port 4173 libre. Pour isoler une panne, lancer npm run lint, npm test, npm run typecheck, npm run build puis npm run e2e. CHROMIUM_PATH permet de choisir un Chromium système pour le projet chromium uniquement. WebKit sous Linux ne reproduit pas toutes les particularités de Safari iOS.

Vitest vérifie le thème et le repli Zod. Playwright exécute la suite sous Chromium et WebKit. Il contrôle le manifeste et les PNG, ouvre un module, sélectionne le thème, vérifie IndexedDB et recharge après coupure réseau sur trois largeurs. Les requêtes observées sont contrôlées pendant ces parcours. Cette couverture ne garantit pas l’absence de fuite sur des parcours futurs.

Avant livraison, contrôler sur iPhone réel l’installation Safari, la relance depuis l’écran d’accueil hors réseau, la rotation, les zones sûres, VoiceOver et les trois thèmes avec changement système. Simuler le refus du stockage, tester une mise à jour avec deux onglets puis contrôler les ressources dans l’inspecteur réseau. N’utiliser que des données fictives.

## Validation sur iPhone

Utiliser Safari en navigation normale sur un iPhone à jour, avec le réseau actif. Noter le modèle, la version iOS et les étapes en échec. Aucun dossier réel ne doit être utilisé.

- [ ] Ouvrir le site HTTPS depuis Pages. Vérifier le tableau de bord et la mention « Disponible hors connexion ».
- [ ] Toucher Partager, puis « Sur l’écran d’accueil ». Activer « Ouvrir comme app web » si proposé, vérifier le nom TatooManager et toucher Ajouter.
- [ ] Ouvrir depuis l’icône étoilée en ligne. Vérifier le mode autonome et attendre à nouveau « Disponible hors connexion ». Safari et l’application installée peuvent avoir des stockages distincts.
- [ ] Tester Accueil, le volet Stocks et Paramètres en portrait et paysage. Vérifier la lisibilité et l’accès aux boutons près de l’encoche et de la barre d’accueil.
- [ ] Tester Clair, Sombre puis Système en changeant l’apparence iOS. Sélectionner ensuite Sombre.
- [ ] Fermer complètement l’application via le sélecteur d’apps. Activer le mode avion et couper le Wi-Fi. Relancer par l’icône, retrouver le thème sombre et naviguer sans écran blanc.
- [ ] Toujours hors ligne, sélectionner Clair puis fermer et relancer. Vérifier le choix. Rétablir le réseau et confirmer que la navigation et le thème sont conservés.

## Résultat des missions 00 et 00B

L’utilisateur a validé sur iPhone réel l’installation, l’affichage, la navigation, les thèmes, l’usage hors connexion et la persistance des préférences de la prévisualisation 0.1.0. Ce constat est limité à cette version. Le modèle d’iPhone et la version d’iOS ne sont pas renseignés.

## Vérifications de la mission 01

La suite Vitest comprend 22 cas avec des données synthétiques. fake-indexeddb fournit une base isolée par cas. Les tests couvrent les préférences, la création, la réouverture, la migration v1, son annulation et sa reprise, le refus d’une version future, les clés étrangères applicatives, les doublons, les corrections, les inventaires, les arrondis, les achats groupés et partiels, les débits concurrents, le retour arrière, les pièces jointes, le suivi, les finances et les deux sens de la traçabilité après archivage.

Six parcours par moteur sont exécutés sur la compilation Vite. Aux quatre parcours du socle s’ajoutent les vérifications suivantes.

1. Créer sur une page neutre une base native de version 10 équivalente à Dexie v1. Charger la PWA, contrôler les tables de version 20, le thème Sombre et sa persistance hors ligne.
2. Compiler le code du repository en mémoire pour Playwright uniquement. Dans une base IndexedDB éphémère, hors réseau, lancer deux sorties pour une seule unité puis rouvrir la base. Exiger une réussite, un refus, un solde nul et deux mouvements en comptant l’ouverture. Aucun script de test n’est copié dans dist.

Le moteur WebKit de CI ne remplace pas un test de mise à jour iOS. Les quotas, l’éviction et les très gros volumes de photos restent à éprouver.

## Mise à jour sur iPhone vers 0.2.0

- [ ] Conserver l’installation existante et son thème. Ne pas supprimer l’app ou les données du site. Noter le thème choisi dans l’app installée.
- [ ] Avec le réseau actif, ouvrir l’app depuis son icône. Attendre la disponibilité hors connexion, puis fermer l’app via le sélecteur et les onglets Safari du site. Relancer depuis l’icône.
- [ ] Vérifier v0.2.0 en bas de page et le maintien du thème. Si v0.1.0 subsiste, attendre la mise à jour en ligne et refaire la fermeture complète. Signaler toute erreur de stockage.
- [ ] Modifier le thème, fermer l’app, passer en mode avion avec Wi-Fi désactivé puis relancer. Vérifier la navigation et la persistance. Revenir en ligne.
- [ ] Confirmer que les modules restent des aperçus et qu’aucun dossier ou stock n’apparaît. Les opérations métier ne disposent pas encore d’interface.

## Validation réelle de la mission 01

L’utilisateur a confirmé sur iPhone réel la version 0.2.0, la conservation de l’ancien thème, l’interface intacte, la navigation, le fonctionnement hors connexion et la persistance des préférences. Aucune anomalie signalée. PR nº 2 fusionnée après succès des deux contrôles GitHub.

## Campagne des missions 02 et 02A

La suite conserve les contrôles antérieurs et comprend 34 tests Vitest puis neuf parcours par moteur Chromium et WebKit. Les essais utilisent exclusivement des données fictives et des phrases générées à l’exécution.

- Migration v2 ou v3 → v4 avec thème et table métier existants. Export et remplacement dans une base vierge, contrôle de toutes les tables et des octets restaurés.
- Variations du sel et de l’IV, phrase erronée, version, en-tête ou corps modifiés, troncature et empreinte incorrecte malgré un chiffrement valide. Relations invalides, doublons, soldes et coûts incohérents.
- Refus sans confirmation et après écriture concurrente. Exceptions AbortError et QuotaExceededError injectées pendant le remplacement après des écritures, puis comparaison complète de la base initiale.
- Essai de volume avec 2 000 fiches synthétiques et un Blob de 4 Mio. Ce test ne mesure pas la capacité maximale d’un iPhone.
- Parcours tactile de 375 × 812 px avec téléchargement, vérification, annulation et restauration hors connexion, contrôle des URL et des méthodes réseau observées. Rappels et stockage.

Le scénario `e2e/upgrade.spec.ts` requiert le commit Pages `cf1fc148da59a4cb63551bdc8e0756ee3177bc9f`. La CI récupère l’historique complet. Dans un clone partiel, exécuter `git fetch origin preview/mission-00` sans limite de profondeur. Le test sert successivement les fichiers publiés en 0.3.0 et le nouveau dist sur une même origine locale temporaire. Il crée une fiche fictive et une copie 0.3.0, active l’ancien verrou puis contrôle le redémarrage bloqué. Une navigation en ligne déclenche la recherche native du worker sans appel de mise à jour injecté. Le test attend le changement de contrôleur, coupe le réseau, relance et compare le thème, le rappel, la révision, l’historique et la fiche. Il vérifie et restaure le fichier avec sa propre phrase puis contrôle une nouvelle ouverture directe.

## Validation iPhone de la mission 02A

1. Suivre la [procédure de mise à jour](DEPLOYMENT.md#mises-à-jour). Contrôler v0.3.1, l’accès direct sans ancienne phrase, le thème, l’historique et le rappel existants. Vérifier les trois panneaux de gestion dans Paramètres.
2. Choisir Sombre puis un rappel hebdomadaire. Générer une [copie chiffrée](BACKUP.md) avec une phrase d’essai unique. Observer le temps d’attente. Utiliser Sur mon iPhone et vérifier la présence du fichier dans Fichiers. Signaler si le partage est indisponible.
3. Passer en mode avion, Wi-Fi coupé. Choisir Clair et désactiver le rappel. Sélectionner la copie locale et essayer une phrase erronée, puis la bonne via Vérifier uniquement. Le thème doit rester clair. Un fichier fictif de préférences seules affiche zéro enregistrements métier.
4. Préparer la restauration puis annuler. Vérifier que le thème reste clair. Préparer à nouveau, confirmer le remplacement et contrôler la réouverture en Sombre avec rappel hebdomadaire. Fermer puis relancer hors connexion. Vérifier les indicateurs de stockage.
5. Confirmer l’ouverture directe au retour d’arrière-plan et après relance. Si une ancienne copie fictive 0.3.0 est disponible, choisir Vérifier uniquement et contrôler la version source avec la phrase du fichier. Ne jamais transmettre de phrase ni de copie réelle. Revenir en ligne.

Restent à confirmer sur matériel réel la mémoire disponible, la latence de dérivation, le sélecteur Fichiers, la feuille de partage, les instantanés iOS, les interruptions système et la persistance effectivement accordée.

## Validation des missions 02 et 02A

L’utilisateur a confirmé le bon fonctionnement de 0.3.1 et validé les deux missions sur iPhone réel. La PR nº 3 a été fusionnée après réussite des deux contrôles. Les vérifications sur main ont également réussi.

## Mission 03

La suite 0.4.0 compte 39 tests Vitest et 16 scénarios Playwright par moteur. Elle couvre notamment la projection des mouvements, les alertes, le calcul mensuel, la personnalisation, la démo et la restauration dans une base vierge après sortie de démo. Le test de mise à jour utilise aussi la version publiée 0.3.1 au commit Pages `f16fab899848e022a51e445c5a7dc6b8acc39155`. Récupérer l’historique complet de la branche de prévisualisation avant de lancer les tests.

`e2e/interface.spec.ts` charge l’application, coupe le réseau et vérifie navigation, actions, recherche, thèmes et largeur du document. Chromium conserve 80 PNG dans `test-results/*/captures/`. L’artefact GitHub Actions `TatooManager-0.4.0` les conserve 14 jours. Chaque série couvre paramètres, accueil vide, accueil démo, actions, stocks, séances, Plus et personnalisation, en clair et sombre, aux largeurs 375, 390 et 428 px (hauteur 844), 820 et 1280 px (hauteur 960). La [comparaison avec la maquette](DESIGN_SYSTEM.md#comparaison-visuelle) est visuelle, sans seuil de différence automatisé.

### Parcours sur iPhone déjà installé

1. [Mettre à jour depuis l’icône existante](DEPLOYMENT.md#mises-à-jour) en ligne, sans effacer Safari ni désinstaller. Vérifier en bas de page v0.4.0 et la disponibilité hors connexion. Contrôler le thème précédent et l’absence de badge Démo.
2. Tester les trois apparences via la roue dentée. Choisir Sombre puis activer le mode démonstration. Vérifier 19 références, 3 stocks faibles et 1 rupture. Rechercher 1203RL. Ouvrir Stocks, Séances et Plus. Vérifier les deux types de Nouvelle séance et les dix actions du bouton central. Les saisies à venir doivent être annoncées.
3. En portrait puis en paysage, contrôler les bords, le clavier et le défilement jusqu’en bas. Réinitialiser la démo dans Paramètres puis la quitter via son badge. Vérifier le retour aux données initiales.
4. Hors démo, ouvrir Plus → Personnalisation. Utiliser un prénom fictif, changer le studio, déplacer et masquer une carte, choisir un favori et masquer les montants. Vérifier l’accueil et le panneau +.
5. Fermer complètement, activer le mode avion, couper le Wi-Fi et relancer par l’icône. Confirmer les préférences et la présence des gravures. Tester de nouveau la démo puis la quitter.
6. Dans Plus → Sauvegardes, vérifier une ancienne copie fictive avec sa phrase sans lancer le remplacement. Générer et vérifier une copie 0.4.0. Réactiver le réseau et noter les anomalies éventuelles. La validation sur appareil de cette version reste à recueillir.

## Mission 04

La suite 0.5.0 compte 46 tests Vitest et 24 parcours Playwright par moteur. Elle ajoute la transition depuis la prévisualisation 0.4.0 à la révision `82bd1d5f73dfb23e8f9084d84439c8bc55336b87`. Les contrôles historiques restent exécutés, avec la nouvelle illustration explicitement autorisée dans le test réseau. Sur une machine disposant de Chromium et WebKit, lancer `npm run check`.

- Le domaine et la persistance couvrent seuils, paquets, arrondis, ancienne et nouvelle valorisation, retraits sur plusieurs lots, concurrence, réaffectation, archivage, CSV, doublons, conservation des identifiants et liaison du fichier photo après restauration.
- Les parcours hors ligne couvrent les deux thèmes, les actions rapides, les sélections et le budget, le refus du stock négatif, l’annulation, les filtres, les catégories, la séparation entre démo et profil, la compression d’une image synthétique puis la réouverture locale.
- Les captures Chromium de l’artefact TatooManager-0.5.0 comprennent les 80 vues générales et 76 vues du catalogue. Les fichiers contenant `-04-` couvrent sept vues dans les deux thèmes à 375, 390, 428, 820 et 1280 px et trois vues complémentaires par thème à 390 px. Contrôler le rendu et la hauteur des lignes de réapprovisionnement, la lisibilité et la barre fixe. WebKit sous Linux ne remplace pas un essai Safari sur appareil.

### Validation iPhone de la 0.5.0

1. Suivre la [procédure](DEPLOYMENT.md#mises-à-jour) depuis l’icône existante, sans réinstaller ni effacer les données. Vérifier la version, les préférences et la disponibilité hors connexion.
2. Activer la démo, ouvrir Stocks et comparer les six écrans en sombre puis en clair. Vérifier les compteurs 19, 3 et 1. Contrôler la liste de quatre produits à 68 €, modifier les quantités, tester la sélection, la feuille de partage et l’export dans Fichiers.
3. Sur 1205RL, essayer puis annuler une entrée de trois boîtes. Valider ensuite trois boîtes, retirer deux unités et vérifier 58. Tenter de retirer 59 et vérifier le refus. Contrôler le journal et l’accueil.
4. En démo, utiliser une image d’objet sans donnée personnelle. Tester l’appareil puis la photothèque, dupliquer, modifier, rechercher, filtrer, réordonner les catégories par la poignée et vérifier le blocage de l’archivage avec un stock positif. Tester l’aperçu CSV et annuler.
5. Quitter la démo et vérifier les données initiales. Dans Stockage, examiner l’explication de la persistance. Contrôler une copie antérieure avec Vérifier uniquement. Générer et vérifier une copie chiffrée 0.5.0 hors démo.
6. Fermer puis relancer en mode avion avec le Wi-Fi coupé. Vérifier la navigation et les illustrations, réactiver la démo et essayer en paysage. Rétablir le réseau. Signaler le modèle, la version iOS et les anomalies éventuelles.

## Mission 05

Procédure à réaliser sur iPhone avec un profil de test et des données fictives. Aucun résultat individuel sur iPhone n’est présumé.

1. Sauvegarder la base de test 0.5.0. Suivre la [mise à jour](DEPLOYMENT.md#mises-à-jour), contrôler v0.6.0 et le témoin hors connexion. Vérifier thème, favoris, prix, photos et mouvements.
2. Hors démo, créer des cartouches en boîtes de 20. Sur les entrées catalogue, fiche et bouton central, vérifier le clavier, la photo d’étiquette et le défilement jusqu’à la confirmation en clair et sombre. Annuler une répartition de 40 en 15 et 24. Recevoir 18 unités MP-125 au 31/12/2027 et deux boîtes MP-482 au 30/09/2028.
3. Vérifier 58, retirer 2 de MP-125 puis vérifier 16 et 40. Refuser 17 du premier seul. Préparer 16 et 1 puis annuler. Isoler MP-482 avec motif. Vérifier 56 physiques, 16 disponibles et 40 en quarantaine. Contrôler le seuil, lever avec motif et essayer une mise au rebut motivée.
4. Dans Lots et péremptions, rechercher NO-17 après réception de deux flacons au 30/06/2027. Ouvrir le premier au 29/06/2026 avec la durée fictive de six mois. Attendre le 29/12/2026 pour celui-ci, le 30/06/2027 pour le second. Vérifier les deux seuils et le filtre Bloqués.
5. Sur une référence ancienne de 58 sans lot, documenter 18 puis 40. Contrôler les reliquats de 40 puis 0 et le total constant. Fermer complètement puis relancer en mode avion. Vérifier les alertes, les photos et le stock.
6. Quitter la démo avant export. Vérifier la copie sans remplacement, puis restaurer exclusivement dans un profil de test isolé. Comparer les flacons, les historiques et les photos. Signaler à Alec la version, le modèle, iOS et les écarts avant toute fusion.

## Mission 05A

Validation iPhone réservée à Alec après autorisation de mise à disposition de la 0.6.1. Utiliser uniquement des données fictives et un profil de test. La prévisualisation publique 05 reste inchangée.

1. En démo, Stocks → Cartouches → RL. Vérifier trois références, dont 1205RL épuisée. Ajouter 0,35 et 5 aiguilles. Mémoriser le résultat unique, ouvrir sa fiche et revenir. Essayer RS et M1 après réinitialisation.
2. Saisir Mast Pro et 1207RS ELT. Vérifier Round Shader, 0,35 mm, 7 aiguilles et Extra Long. Corriger le nombre puis modifier la référence. Vérifier que la correction reste, puis annuler.
3. Encres → Encre noire. Vérifier 6 physiques, 5 disponibles et 1 périmé. Ouvrir NO-17, flacon 1. Contrôler 22,5 ml sur 30, soit 75 %. Deux capsules M à 50 % donnent 1 ml et 0,47 €. Passer à 100 %, confirmer 2 ml et 0,93 €. Vérifier 20,5 ml, sans variation du nombre de flacons.
4. Essayer le rebut avec motif sur CF-09 et contrôler les blocages. Tester clair et sombre, défilement et confirmation clavier ouvert.
5. Hors démo, dans un profil isolé, créer un flacon fictif de 30 ml à 14 €. Consommer 29 ml, fermer et relancer en mode avion. Vérifier 1 ml puis consommer le reste. Vérifier une seule sortie. Tester la restauration sur une base isolée.

Les captures Playwright 05A sont jointes aux artefacts de CI. Le viewport réduit simule la place disponible pour le clavier. Il ne valide pas le clavier natif de Safari.

## Mission 06

Alec a validé les missions 06 et 06A après ses essais sur iPhone. Les scénarios ci-dessous servent aux contrôles de régression. Aucun résultat manuel individuel n’a été communiqué.

Pour reproduire la mise à jour depuis la 0.6.1, conserver la même origine. Utiliser uniquement des données fictives. Conserver l’installation et sauvegarder le profil de test avant la migration.

1. Après mise à disposition, relancer en ligne depuis la même icône. Vérifier v0.7.0, les photos, les quantités, les préférences et la mention Disponible hors connexion. Vérifier une copie 0.6.1 sans écriture. Réserver toute restauration à une base isolée.
2. En démo, vérifier les filtres RL et RS. Dans Encres → Encre noire, contrôler la suggestion du premier flacon NO-17 et les états des lots. Lier L à Capsules D-11, choisir deux L pleines et confirmer. Attendre 4 ml, 1,87 € d’encre, 18,5 ml restants, 62 %, 8,63 € et 108,5 ml utilisables pour NO-17. Vérifier deux capsules en moins. Le coût des capsules reste séparé.
3. Réinitialiser la démo avant chaque cas. Essayer une S pleine et deux M à 50 % pour 1,5 ml et 0,70 €. Comparer avec 1,5 ml saisi au clavier décimal sans capsule. Vérifier les lignes simples datées et le détail via Plus → Gestion → Historique des mouvements. Chercher NO-17 puis combiner période et opération. Revenir à la fiche.
4. Dans un profil de test hors démo, préparer un lot de 37 cartouches. Stocks → Faire un inventaire. Saisir une boîte de 20 et 15 unités. Enregistrer le brouillon, fermer, passer en mode avion et relancer. Reprendre, vérifier −2 et confirmer avec motif. Vérifier 35, un seul rapport et les mouvements. Essayer aussi le vide, le zéro, l’annulation et une modification du lot entre enregistrement et reprise.
5. Contrôler les thèmes clair et sombre, le défilement, le clavier natif et la confirmation. Quitter la démo et vérifier que les essais fictifs ne sont pas repris dans les données personnelles.

## Mission 06A

La prévisualisation validée correspond au code 6d72ee2, publié sur Pages en 87b3ec5. Conserver l’installation et les données de Safari. Utiliser une démo et des profils de test sans données réelles.

1. Paramètres → Mode démonstration. La réinitialisation demande confirmation et ne concerne que la démo. Vérifier dix capsules par taille à 0,06 € dans Stocks → Capsules · S, M et L.
2. Encre noire → NO-17 → Flacon 1. Partir de 22,5 ml sur 30. Confirmer successivement une S pleine, deux M à moitié et une L pleine. Dans Plus → Historique des mouvements → Aujourd’hui, vérifier trois cartes, 0,29 €, 0,59 €, 0,99 €, soit 1,87 €. Contrôler 3,5 ml et quatre capsules, soldes 9, 8 et 9. Vérifier 19 ml, 63 %, 8,87 € et 109 ml pour NO-17.
3. Rechercher LOT-112 et NO-17. Déplier la carte L, vérifier 0,93 € et 0,06 €, puis consulter les fiches. Modifier le prix du sachet et vérifier les anciens coûts. Tester les périodes inclusives, minuit, l’état vide et le retour à tout le journal.
4. Sur démo réinitialisée, confirmer ensemble une S et deux M à moitié pour 1,5 ml et 0,88 €. Comparer avec le mode ml direct, puis vérifier annulation, double appui et taille indisponible. Par inventaire, préparer 86 S, 12 M et zéro L pour un seuil de 20. Vérifier les états dans les deux thèmes.
5. Tester des photos fictives verticale et horizontale, déplacement, zoom, recentrage et annulation. Contrôler bannière et miniature, fermeture, mode avion, clavier et défilement. La démo est temporaire. Utiliser un profil isolé hors démo pour tester la persistance du cadrage et la reprise d’un brouillon d’inventaire après fermeture.
6. Sur copie fictive 0.7.0, conserver une sauvegarde avant migration. Créer les trois références si nécessaire et répartir dix unités génériques en 2, 5 et 3. Comparer quantités, valeurs, anciens liens et absence de duplication après relance. Vérifier chaque copie chiffrée avant restauration sur une base de test isolée.

## Finitions 06A

Sur une démo fictive, contrôler dans les deux thèmes les points suivants.

1. Stocks → Hygiène → Nom A → Z. Attendre Capsules, Draps d’examen, Savon vert, Vaseline. Inverser le tri et revenir à l’ordre initial. Comparer les filtres cartouches et les favoris. Relancer hors connexion. La préférence de tri utilise le stockage local du navigateur par profil et reste hors sauvegarde. Si le navigateur refuse ce stockage, elle reste limitée à la vue ouverte.
2. Vérifier 30 disponibles puis 26 après les trois utilisations de la recette 06A. Rechercher Capsules M, vérifier le sous-total de 8 et effacer la recherche. Ouvrir les trois fiches et les commandes individuelles. Refaire le scénario de rupture L et contrôler l’alerte repliée.
3. Rechercher LOT-112. Lire les deux coûts, ouvrir les détails techniques et vérifier les liens de fiches. Choisir la ligne à corriger et revenir sans confirmer. Vérifier le total inchangé. Comparer saisie directe et plusieurs tailles.
4. Dans Plus → Alertes, ouvrir les deux flacons de LOT-107. Vérifier leurs numéros et la ligne de stock faible indépendante. Le nombre de jours dépend de la date civile.
5. Sur iPhone physique, contrôler VoiceOver, l’annonce des états dépliés, la taille tactile des commandes, le clavier et la visibilité du dernier contrôle au-dessus de la navigation.

## Présentation des capsules

Utiliser uniquement la démo. Dans Tous puis Hygiène, vérifier les pastilles S, M et L, le total de 30, puis déplier la ligne. Vérifier les trois fiches et les commandes individuelles. Retirer une M et annuler un ajout pour conserver 29 disponibles. Rechercher CAP-M et vérifier 9 disponibles. Dans le dosage, à 1 ml par M, deux M à 50 % donnent 1 ml. Annuler puis vérifier les soldes. Refaire le scénario de rupture L et contrôler le bouton de retrait désactivé.

Sur iPhone physique, contrôler VoiceOver, le texte agrandi, les cibles tactiles et le défilement dans les deux thèmes. Relancer en mode avion et contrôler le tri, les illustrations et les soldes sur un profil fictif persistant hors démo. La démo reste temporaire.

## Mission 07 · Phase 2

Sur des données fictives, les 19 tests ajoutés dans `src/domain/purchasing.test.ts` et `src/persistence/checkout.test.ts` ont réussi. Les identifiants suivent le [plan de recette](COMMANDES.md).

- 01–02 et 20. Comparaison exacte, égalités, favoris, prix promotionnel séparé, historique intact et offre archivée lors de la reprise.
- 04–06. Révision du panier, prévisionnel, conversions en 40 pièces et 300 capsules M avec S et L inchangées, deux flacons de 30 ml.
- 07–11. Total de 46,53 €, coût livré de 50 €, partage de 5 € puis de zéro, gratuité, montants invalides et cumul 333/334/333 centimes.
- 12–14. Bons groupés, deux lots, péremption, dépassement, références en double, concurrence et interruption de transaction.
- 15–19 et 25. Paiement unique avant ou après livraison, clôture, annulation et remboursement réel le mois suivant. Rejeu après échec et restauration. La vérification visuelle de la séance et du détail financier reste à faire.
- 21–23. Comparaison des tables v8 avant et après migration, réception du reliquat historique, sauvegarde chiffrée avec brouillon, paiement, remboursement et offre archivée. La suite archive teste aussi les erreurs de lecture.

Les parcours Playwright `upgrade.spec.ts` et `purchase-storage.spec.ts` couvrent respectivement les versions antérieures et la fermeture puis réouverture d’une page de démo sans réseau. Ils ne simulent pas la fermeture physique de Safari. Les entrées mobiles des cas 03–04, la navigation 24, le lien journal-bon 26 et la recette visuelle attendent la phase suivante. Aucun essai iPhone de cette version n’est déclaré.

## Mission 07 · Phase 3

Contrôles automatisés sur données fictives. Les résultats d’exécution sont associés au commit dans la PR nº 10. Les fichiers Vitest se trouvent dans src/domain, src/persistence et src/services. Les scénarios Playwright sont dans e2e. Le scénario mobile coupe le réseau après mise en cache et crée les fournisseurs depuis l’interface.

| N°  | Couverture                           | Vérification                                                                          |
| --- | ------------------------------------ | ------------------------------------------------------------------------------------- |
| 01  | checkout, mission07                  | Enregistrement, deux offres, réouverture et favori                                    |
| 02  | purchasing, mission07                | 1,20 / 1,10 / 1,30 €, égalité et prix inconnu                                         |
| 03  | mission07, catalog                   | Création et duplication à zéro, références distinctes et panier après rechargement    |
| 04  | mission07                            | Alerte de rupture, réassort, fusion des doublons et compteurs                         |
| 05  | checkout                             | 4 + 10 puis 7 + 7, brouillon exclu                                                    |
| 06  | checkout, mission06a                 | 40 cartouches, 300 M, S et L inchangées, deux flacons de 30 ml                        |
| 07  | purchasing, checkout, mission07      | 20 / 24 / 6 €, paiement et livraison en deux fois                                     |
| 08  | purchasing                           | 24,30 et 18 € nets, port de 2,43 et 1,80 €                                            |
| 09  | purchasing, checkout                 | 167 / 167 / 166 centimes, ordre après restauration, port nul                          |
| 10  | purchasing, checkout                 | Cumul de 333 / 334 / 333 centimes                                                     |
| 11  | purchasing, checkout                 | Gratuité, prix manquant, port négatif, remise excessive                               |
| 12  | checkout, repositories               | Deux commandes, deux lots et fournisseur incompatible                                 |
| 13  | checkout, mission07                  | Péremption, lot incompatible, références uniques, dépassement et retour arrière       |
| 14  | checkout                             | Deux connexions, double validation, interruption des mouvements                       |
| 15  | checkout, mission07                  | Paiement de 100 €, livraison de 80 €                                                  |
| 16  | checkout, mission07                  | Clôture sans crédit, remboursement de 20 €, mois distinct                             |
| 17  | checkout                             | Réception puis séance en janvier après débit en décembre                              |
| 18  | checkout                             | Livraison avant paiement, reprise et copie chiffrée                                   |
| 19  | checkout, mission07                  | Annulation, rejeu, dépassement et date du remboursement                               |
| 20  | checkout                             | Modification et archivage d’une offre, blocage sur reliquat et conservation du prix   |
| 21  | checkout, upgrade                    | Migration depuis la 0.7.1, reliquat au prix historique                                |
| 22  | upgrade, archive, checkout, security | Huit anciennes versions hors ligne, restauration chiffrée 0.8.0, contrôles des tables |
| 23  | archive, security                    | Mot de passe erroné, copie altérée, vérification sans écriture                        |
| 24  | dashboard, mission07                 | Six accès, trois compteurs, filtre et recherche au retour, aucun rappel de commande   |
| 25  | checkout                             | Interruption d’un paiement et rejeu après restauration                                |
| 26  | mission07, mission06a                | Bon, journal et retour commande, recherche, tri et capsules                           |

### Recette iPhone de la 0.8.0

Alec a confirmé que les fonctionnalités et la présentation lui conviennent après ses essais sur iPhone. Cette validation globale ne détaille pas le résultat de chaque étape. Le protocole reste disponible pour les prochains contrôles.

1. Suivre la [procédure de mise à jour](DEPLOYMENT.md#mission-07--080). Utiliser uniquement des données fictives en démo. Noter le modèle, la version iOS et les soldes de départ. Vérifier les six accès, les trois compteurs et les autres cartes.
2. Créer Ink Studio. Ajouter au panier une encre de 30 ml à 20 €, une boîte de 20 cartouches à 24 € et 100 capsules M à 6 €. Vérifier le brouillon après fermeture et relance en mode avion. Le stock et les dépenses doivent être inchangés.
3. Vérifier 45 € après 10 % de remise et 50 € avec 5 € de livraison. Confirmer à payer, puis régler. Retrouver la dépense unique dans Plus → Finances et revenir à la commande.
4. Livrer le flacon et les cartouches avec des lots fictifs. Laisser le sachet à zéro. Vérifier le nouveau flacon fermé, les 20 cartouches, les deux lignes sur trois et la commande partielle. Tout réceptionner doit ensuite proposer uniquement les 100 M. Contrôler S, L, le journal, Historique et les dépenses.
5. Rejouer les cas 15 et 16, contrôler la différence entre clôture et remboursement. Comparer trois offres et changer le favori. Contrôler les deux thèmes, VoiceOver, le texte agrandi, les claviers, la saisie décimale et le défilement. Noter les écarts et l’avis visuel séparément.
6. Quitter la démo, vérifier les soldes initiaux. Réserver toute restauration à une base de test isolée. Aucun résultat de test physique n’est présumé.
