# Produits et stocks · 0.5.0

## Premiers pas

Pour tester les exemples des planches, activer Paramètres → Mode démonstration et toucher Stocks. Le badge Démo reste affiché. Quitter, réinitialiser ou recharger détruit les modifications de la simulation. Les sauvegardes de la base locale restent indisponibles pendant cette simulation. Les exports CSV demandés manuellement sont des fichiers indépendants.

Depuis Stocks, utiliser le + carré ou le bouton central → Ajouter un produit. Une fiche neuve commence à zéro. Le sélecteur Catégorie propose les catégories existantes et des modèles intégrés. Le modèle choisi devient une catégorie locale à la validation. Plus → Catégories permet de créer une autre catégorie, de modifier son nom, son pictogramme et son ordre. Faire glisser la poignée ou utiliser les boutons du crayon. Réaffecter les références actives avant de retirer une catégorie du catalogue.

- Renseigner un nom, une référence unique, une unité de stockage et un conditionnement. Les libellés sont personnalisables. La marque est proposée au fil de la frappe. Les détails complémentaires incluent modèle, cible, emplacement et notes.
- Les cartouches disposent de champs pour le diamètre en mm, le type, le nombre d’aiguilles et le taper. Les encres précisent couleur, gamme, contenance en ml et unité de suivi. Choisir le pictogramme correspondant pour les catégories personnalisées.
- Pour une encre suivie au flacon, saisir 1 flacon par conditionnement. Pour un suivi en ml, choisir ml, conditionnement flacon et 30 pour un flacon de 30 ml. La contenance est descriptive. Les variations sont entières dans l’unité choisie. Utiliser les µl pour de petites doses.
- Ajouter une photo ouvre le sélecteur système. Safari propose l’appareil ou la photothèque selon les autorisations. L’image est décodée et recompressée localement. Un pictogramme ou un visuel de catégorie prend le relais sans photo.
- Toucher le produit pour modifier, marquer comme favori, consulter les mouvements, dupliquer ou archiver. Le duplicata requiert une nouvelle référence et démarre sans stock. Un produit avec stock ou commande ouverte ne peut pas être archivé.
- Combiner catégorie, recherche, marque, favoris et tri. Les compteurs donnent les totaux globaux et remettent à zéro les autres filtres. Voir plus charge les références suivantes.

## Entrées et sorties

Les touches + et − ouvrent un aperçu avant toute écriture. Sélectionner unités ou conditionnements, quantité et motif. Une boîte de 20 à 24 € donne un coût indicatif de 1,20 € par cartouche. Trois boîtes ajoutent 60 unités et 72 €. Deux unités retirées ramènent le stock à 58. Annuler laisse le journal intact. Le premier lot disponible par échéance est proposé. Confirmer le lot utilisé ou répartir explicitement entre lots. Voir [la procédure des lots](TESTING.md#mission-05).

## Réapprovisionnement

Les quantités proposées atteignent au moins le stock cible et dépassent le seuil. La suggestion est arrondie au conditionnement supérieur. Cocher les produits, ajuster les quantités et vérifier l’estimation en euros hors frais. Un tarif absent rend le total partiel. Préparer la commande affiche une liste temporaire à copier. Partager utilise la feuille système ou ouvre le texte à copier. Exporter télécharge un CSV. Aucune commande fournisseur ni réception automatique. La sélection est remise à zéro en quittant l’écran.

## CSV

Sous Plus → Import et export CSV, exporter le catalogue actif pour obtenir les colonnes. Le fichier est lisible en clair et contient les tarifs et notes. Il exclut photos, quantités disponibles, références archivées, lots et mouvements. Pour une sauvegarde complète, choisir [les fichiers chiffrés](BACKUP.md).

Le lecteur accepte les en-têtes en français ci-dessous, sans distinction de casse ou d’accents. Seuls reference, nom et categorie sont obligatoires. Séparer les champs par un point-virgule, une virgule ou une tabulation, en UTF-8. Utiliser les guillemets CSV pour les valeurs contenant le séparateur. Les prix en euros acceptent une virgule ou un point et deux décimales au maximum.

```text
reference;nom;categorie;marque;unite;conditionnement;quantite;prix;seuil;cible
TEST-01;Cartouche de test;Cartouches;Exemple;cartouche;boîte;20;24,00;5;20
```

Les autres colonnes acceptées sont origine, icone, modele, emplacement, diametre, configuration, aiguilles, taper, couleur, gamme, contenance, description, notes et favori (oui ou non). Quantite désigne le contenu du conditionnement. Les champs absents prennent les valeurs par défaut, dont une unité et un seuil nul. L’origine LOCAL ou DEMO des exports est contrôlée pour éviter les échanges accidentels. Un CSV externe sans origine reste sous la responsabilité de l’utilisateur.

Le maximum est de 2 Mio et 1 000 lignes de produits. Les références en double dans le fichier, le catalogue ou ses archives bloquent le lot. Corriger le fichier puis le sélectionner à nouveau. L’aperçu n’écrit rien. Confirmer importe les fiches en une transaction. Il n’existe aucune reprise automatique des anciennes données fictives.

## Mission 05A

Sous Cartouches, choisir la configuration ou ouvrir Filtres. Plusieurs choix dans une même famille élargissent les résultats. Ajouter une autre famille les restreint. Le compteur tient compte de la recherche. Afficher applique la sélection, Annuler la laisse intacte. Enregistrer ce filtre mémorise les critères par catégorie. La recherche et le tri restent indépendants. Les touches + et − continuent d’ouvrir les mouvements.

Pour une nouvelle cartouche, saisir la marque et la référence. Les codes usuels 08, 10, 12 et 14 correspondent aux diamètres 0,25 à 0,40 mm. Les deux chiffres suivants proposent le nombre d’aiguilles. La proposition reconnaît RL, RS, M1, M2, RM, F et les suffixes MT, LT et ELT pour Mast Pro ou en l’absence de marque. Vérifier la notice fabricant, compléter les valeurs manquantes et cocher la vérification. La taille de boîte est indépendante.

Pour le dosage, utiliser une référence suivie en flacons avec contenance en ml. Ouvrir la fiche, déplier le lot puis identifier le flacon. Une unité de stock représente un flacon. Vérifier les anciennes références suivies en unités de volume avant toute utilisation. Un ancien flacon ouvert sans niveau exige une correction motivée. Renseigner une contenance absente via la fiche produit. Une date et une durée fabricant sont requises à la première utilisation. La limite la plus proche reste applicable.

Utiliser de l’encre accepte trois décimales en ml ou des capsules. Régler et enregistrer S, M et L par catégorie. Une consommation partielle ne retire aucun flacon. Le dernier ml et Flacon terminé retirent une seule unité. Une correction demande un motif et ne crée aucun coût de consommation. Le rebut motivé reste possible même si le flacon est bloqué. Aucune dépense ni séance ne sont créées.
