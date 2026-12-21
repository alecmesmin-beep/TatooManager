# Mission 07 · Audit et plan de validation

**Phase 1 · Base 0.7.1, main 07d56aa.** Alec a validé les choix de la phase 1. Le tableau décrit les écarts relevés avant développement.

**Phase 2 · 0.8.0, schéma 9.** Le domaine, la persistance et les sauvegardes sont implémentés. Alec a validé cette phase.

**Phase 3 · Revue visuelle.** Les cinq vues utilisent le catalogue local et les mêmes données que les mouvements de stock. Accéder aux commandes par le panier dans la barre du bas. Toucher le titre pour passer à Réceptions, Fournisseurs ou Historique. Les compteurs de l’accueil séparent brouillons, commandes sans livraison et commandes partielles.

### Parcours

1. Dans Fournisseurs, enregistrer un nom puis les offres. L’étoile indique le favori du produit. Le meilleur prix est déterminé avant arrondi, sans port ni promotion.
2. Choisir Nouvelle commande. Reprendre un brouillon ou créer un panier. Chaque modification de ligne ou de frais validée est enregistrée localement. Un formulaire encore ouvert doit être validé avant de quitter. Toucher le fournisseur pour en créer un ou en changer. Ce changement détache les offres et conserve les montants à vérifier.
3. Vérifier la répartition des frais dans le récapitulatif. Confirmer uniquement un achat déjà passé chez le fournisseur. Le paiement peut attendre la livraison. Plus → Finances donne accès aux achats liés.
4. Dans Réceptions, cocher une ou plusieurs commandes du même fournisseur. Les compteurs utilisent le conditionnement affiché. Déplier les quantités pour passer aux unités ou répartir entre lots. La barre représente la moyenne des fractions livrées. Le lien du bon dans le détail ouvre son groupe de mouvements.
5. Pour un manque définitif, clôturer le reliquat. Saisir séparément le remboursement à la date effective. La dépense d’origine et les coûts reçus demeurent consultables.
6. Depuis Stocks → À réapprovisionner, préparer la liste puis affecter chaque ligne à un fournisseur. La confirmation crée ou complète les paniers ensemble. Le besoin réel reste visible jusqu’à livraison utilisable.

Voir la [grille de vérification](TESTING.md#mission-07--phase-3) et les limites de la simulation mobile.

## Écarts observés

| Point de départ vérifié                                                                                                                                                                       | Évolution proposée                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Les schémas stricts de `src/domain/entities.ts` exigent une référence de commande, un prix unitaire entier et une quantité positive. Le fournisseur possède un nom et un courriel facultatif. | Distinguer brouillon, commande historique et commande confirmée versionnée. Ajouter offres, conditionnements, dates, favoris, prix inconnu et instantanés lors de la confirmation.                                                            |
| `src/persistence/purchases.ts` gère les réceptions groupées, le cumul par ligne et `forProduct`. Le lot numéroté doit déjà exister. Le port reste hors stock.                                 | Garder les liens et la convention historique. Pour les nouveaux achats, créer les lots et flacons dans la transaction du bon, accepter les livraisons partielles et suivre les quantités annulées.                                            |
| `src/domain/audit.ts` impose une valeur reçue égale à la quantité multipliée par le prix entier. Il impose aussi une ligne par commande.                                                      | Versionner les contrôles. Un panier vide reste possible en brouillon. Recalculer les ventilations et les cumuls à la relecture des nouveaux achats. Conserver les contrôles historiques.                                                      |
| Les finances acceptent des montants positifs et un lien de séance. Le tableau de bord signale les commandes ouvertes dans les alertes et ne lit pas les en-têtes de bons.                     | Identifier le paiement unique et chaque remboursement dans les écritures existantes. Déduire les remboursements des dépenses du mois effectif. Charger les bons et déplacer les rappels de commande dans le bloc dédié.                       |
| La liste de réapprovisionnement génère une liste provisoire. La navigation réserve les commandes à une phase future.                                                                          | Conserver la liste et ses actions. Ajouter l’affectation par fournisseur avec confirmation. Employer les six accès de la cinquième maquette sur les cinq vues.                                                                                |
| La démo de `src/main.tsx` est en mémoire. La recette demande de retrouver le panier démo après fermeture complète.                                                                            | Utiliser une base locale de démonstration isolée et réinitialisable, exclue des copies personnelles. Reprendre le profil démo après relance tant que l’utilisateur ne l’a pas quitté. Ne jamais initialiser une démo sur la base personnelle. |

## Migration retenue

- Passer de Dexie 8 à 9 par ajout de champs facultatifs et d’index. Conserver les mêmes tables pour les commandes, les bons, leurs lignes et les finances. Conserver les versions des offres dans des données fournisseur validées. Préserver les références uniques par fournisseur et le triplet bon, ligne, lot. Laisser la référence commerciale absente sur un brouillon.
- Les commandes sans règle de calcul versionnée restent historiques, y compris leurs reliquats. Aucun paiement déduit des anciennes dépenses. Aucune conversion des coûts, photos, cadrages, lots, flacons ou préférences. Tester interruption, reprise, relance et lecture avant écriture. Si la migration échoue, interrompre l’ouverture et expliquer comment réessayer sans réinitialiser.
- Le lecteur de `src/services/archive.ts` accepte déjà **huit** couples source et schéma en comptant la version courante. Préserver 0.3.0/3, 0.3.1/4, 0.4.0/4, 0.5.0/4, 0.6.0/5, 0.6.1/6, 0.7.0/7 et 0.7.1/8. Ajouter la nouvelle version proposée 0.8.0/9. Contrôler les clés, totaux, documents et liens financiers avant toute restauration. Conserver les limites d’archive et la restauration transactionnelle.
- Pour chaque opération, relire les soldes et l’état dans `StoreAccess.write`. Employer une clé unique par paiement de commande, une par remboursement et un identifiant stable par intention de réception. Un rejeu identique retrouve son résultat. Un contenu différent avec le même identifiant est refusé. Un échec annule aussi les mouvements et écritures liés.

## Règles à vérifier avant l’interface

La confirmation modifie l’attendu. Le paiement crée la dépense. La réception modifie le stock. La clôture d’un reliquat ne produit aucun remboursement. Les sorties en séance restent analytiques.

Calculer en centimes et en ratios entiers avec les outils de `src/domain/ledger.ts`. Arrondir les remises au demi supérieur. Ventiler d’abord la remise globale sur les lignes déjà remisées, puis le port sur le net. Distribuer les centimes restants par reste décroissant puis ordre de ligne figé. Si chaque ligne est gratuite, montrer le partage égal du port avant confirmation.

Pour chaque fraction livrée, déduire du coût arrondi du cumul la valeur déjà affectée. Appliquer la même règle entre lots et flacons. Ainsi 1 000 centimes sur trois unités donnent 333, 334, 333. Une clôture laisse les valeurs reçues intactes. Les montants non livrés et les remboursements sont présentés séparément.

## Plan de recette

Les numéros renvoient à la grille du 21 décembre 2026. Tous les cas ci-dessous sont à exécuter sur données fictives. Les résultats de la base 0.7.1 ne valident pas ces cas.

| Cas   | Niveau                       | Critère déterminant                                                                                           |
| ----- | ---------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 01–02 | Domaine, stockage, interface | Favori indépendant du minimum, égalités exactes, 1,10 € meilleur prix.                                        |
| 03–04 | Playwright hors connexion    | Duplication à zéro, reprise du panier, détection des doublons et absence d’impact.                            |
| 05–06 | Domaine et transactions      | Prévisionnel constant à 14, conversions 40 pièces, 300 M, deux flacons de 30 ml.                              |
| 07–09 | Vitest                       | Coûts livrés 20/24/6 €, total 46,53 € avec deux remises, port 167/167/166 centimes puis zéro.                 |
| 10–11 | Vitest                       | Réception 333/334/333, gratuité, prix inconnu et refus des montants invalides.                                |
| 12–14 | Dexie et concurrence         | Deux commandes, deux lots, bons dupliqués, péremption, dépassement et annulation atomique.                    |
| 15–17 | Domaine et interface         | Achat 100 €, stock 80 €, remboursement réel 20 € le mois suivant, aucun débit en séance.                      |
| 18–20 | Dexie et restauration        | Paiement après réception, annulation avant paiement, rejeu, archivage et historique figé.                     |
| 21–23 | Migration et sauvegardes     | Ancienne commande partielle, huit anciennes sources, nouvelle copie, corruption et phrase erronée sans perte. |
| 24    | Playwright                   | Six accès, trois compteurs exclusifs, filtres conservés, aucune alerte de retard.                             |
| 25    | Transaction interrompue      | Rejouer le paiement sans doublon ni statut isolé.                                                             |
| 26    | Playwright                   | Lien entre bon et journal, recherche, tri et groupe Capsules.                                                 |

Prévoir Chromium et WebKit avec les cinq vues en clair et sombre à 375, 390 et 428 px, soit 30 captures au minimum, puis les états partiels et erreurs. Réserver VoiceOver, clavier, texte agrandi et relance physique à la recette iPhone après autorisation de prévisualisation.
