# Tattoo Premium · 0.4.0

La maquette iPhone validée pour la mission 03 guide les proportions, le contraste et l’ordre de lecture. La page est réalisée en React. Chaque commande, chaque titre et chaque valeur est indépendant de l’illustration.

## Couleurs et typographie

Les variables de [style.css](../src/style.css) s’appliquent à la racine du document, y compris aux dialogues natifs. Le choix Système suit les changements de `prefers-color-scheme`. La balise `theme-color` suit le fond. Le système garde la maîtrise de la barre d’état et de l’écran de lancement.

| Usage                | Variable    | Sombre  | Clair   |
| -------------------- | ----------- | ------- | ------- |
| Fond                 | --base      | #080808 | #FFF8EA |
| Bannière             | --secondary | #101010 | #F6EAD3 |
| Cartes               | --surface   | #1B1B1B | #FFFDF8 |
| Séparateurs          | --line      | #303030 | #E4D7BF |
| Texte                | --ink       | #FFF6E5 | #2A2119 |
| Texte secondaire     | --muted     | #C8C4BC | #665848 |
| Lien et icône active | --accent    | #EFC47C | #805210 |
| Attention            | --warm      | #FFAB42 | #9B4E00 |
| Urgence              | --red       | #FF6659 | #B12D20 |
| Validation           | --green     | #70C995 | #246443 |

Le bouton principal et le bouton central emploient un dégradé or et or clair (#EFC47C à #FFE1A3) avec texte foncé. Chaque alerte est décrite en toutes lettres. Les liens clairs utilisent un or bruni pour rester lisibles sur ivoire.

DM Serif Display porte les grands titres. DM Sans variable sert aux contenus, nombres et commandes. Les fichiers WOFF2 latins de Fontsource sont intégrés au build et précachés. Licences SIL OFL disponibles dans À propos. Le système prend le relais pour les caractères absents. Utiliser Lucide avec un trait de 1,65 et des icônes de 20 à 26 px, ou le pictogramme de cartouche dessiné pour les alertes.

## Composition

- En-tête persistant avec accès à la recherche locale et aux paramètres. Le badge Démo sert aussi à quitter la simulation.
- Bannière avec prénom, studio facultatif, salutation selon l’heure locale, date française et action Nouvelle séance. Les textes longs passent à la ligne.
- Une colonne sur téléphone, deux à partir de 660 px, trois à partir de 1 040 px. Largeur maximale de 1 160 px. Le menu Plus passe à quatre colonnes sur grand écran. Les formulaires restent limités à 740 px.
- Cartes de rayon 14 px, bordures et séparateurs de 1 px, marges de 10 à 26 px, ombre légère. Les cartes suivent l’ordre de lecture du document, même après déplacement. Les états vides n’affichent aucun exemple métier.
- Barre basse à cinq positions. Le bouton central de 49 px est surélevé de 5 px. Réserver la hauteur de la barre et les zones sûres en fin de contenu. Les commandes ont une cible d’au moins 44 px. Les champs utilisent 16 px pour limiter le zoom iOS.
- Les panneaux utilisent un dialogue modal défilable ancré en bas sur mobile. Fermeture par croix, extérieur ou Échap. Les transitions de 160 à 240 ms sont neutralisées avec la préférence de réduction des animations.

## Ressources locales et remplacement

Le logo vectoriel `public/emblem.svg` associe le croissant, la plume de stylo et l’étoile. Pour régénérer les icônes, centrer ce dessin à 75 % sur un carré noir opaque puis exporter les PNG de 180, 192 et 512 px. Le premier est destiné à Apple Touch. Vérifier les marges après arrondi par iOS.

Les illustrations originales ont été générées pour cette version puis optimisées en WebP sans métadonnées. Remplacer `public/engraving.webp` par une gravure carrée sur noir pur, idéalement 900 px ou plus, et contrôler le rendu des deux thèmes. Le fond disparaît par composition CSS, avec inversion et teinte sépia sur ivoire. La miniature `public/rose.webp` et le dessin géométrique sont réservés aux séances fictives. Les séances locales utilisent un pictogramme par type pour éviter de charger les photos au démarrage.

## Comparaison visuelle

Les [captures Playwright](TESTING.md#mission-03) du 17 décembre à 9 h 41 utilisent une horloge simulée et les données de démonstration. Sur téléphone sombre, on retrouve la lecture gauche-droite du bandeau, les trois compteurs 19, 3 et 1, les deux alertes puis les deux dernières séances. Sur écrans plus larges, les six cartes se répartissent en grille.

### Différences avec la référence

- Les gravures, les contours du logo et les pictogrammes sont originaux. Les polices et le détail des pétales diffèrent légèrement.
- La barre système et l’indicateur de geste appartiennent à iOS. Les captures navigateur ne les dessinent pas.
- La démo est signalée. Un lien Voir tout ouvre les alertes supplémentaires. Les pluriels s’adaptent aux compteurs et les cartes suivantes apparaissent par défilement.
- Les zones tactiles et les marges s’adaptent au support. Le thème clair décline la référence sombre sur ivoire. L’icône déjà installée peut rester en cache sur iOS.

## Catalogue 0.5.0

La direction artistique de la mission 03 et les six maquettes des trois planches de la mission 04 ont été validées. Les vues de référence sont reproduites par des composants React. Utiliser le mode démonstration sombre à 390 px pour les comparer.

- Le catalogue associe titre en sérif, recherche, catégories défilantes, compteurs, cinq premières références et commandes circulaires. Les filtres et le chargement des références suivantes complètent la planche.
- La fiche emploie une photographie panoramique, une pastille d’état et des détails séparés par des filets. Le formulaire ajoute le nom, les champs de rangement et un volet dépliable. Il défile pour conserver des cibles confortables.
- Le panneau d’ajustement conserve la barre de saisie, le sélecteur d’opération, le choix du conditionnement et la comparaison avant/après. Le bouton principal reformule la quantité en unités.
- Les catégories utilisent sept dessins vectoriels originaux or ou bronze sur grille de 56 points. Les poignées utilisent les événements de pointeur. Le réassort propose quatre exemples pour 68 € en démo, ainsi qu’une commande supplémentaire d’export.
- Les photos d’illustration originales sont regroupées dans `public/catalogue.webp` et cadrées en CSS. Les visuels, les formes des icônes et les espacements diffèrent des planches. Le badge Démo reste visible. Aucune barre système fictive. Les images utilisateur sont affichées depuis des URL de Blob temporaires révoquées au démontage.
