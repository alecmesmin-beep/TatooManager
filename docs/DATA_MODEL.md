# Base locale TatooManager

Le schéma Dexie v2 de l’application 0.2.0 ajoute seize tables métier à la table settings de la v1. Les schémas Zod stricts de [entities.ts](../src/domain/entities.ts) définissent les champs. Les index figurent dans [database.ts](../src/persistence/database.ts). Aucune donnée initiale n’est fournie.

## Conventions

- Chaque enregistrement métier a un UUID v4 local, unique dans sa table. Créer les identifiants avec `newId()` une seule fois par intention et les conserver lors d’un nouvel essai. Les insertions utilisent add. Les clés des archives restent réservées. Deux intentions dotées de nouveaux identifiants et de nouvelles références peuvent représenter deux opérations distinctes.
- Les horodatages ISO 8601 comportent un fuseau. La péremption est une date civile ISO, la durée une quantité entière de minutes. La séquence d’enregistrement par lot fait foi, même si une date métier est antidatée.
- Les montants sont en centimes entiers dans une seule devise pour le studio. Les quantités sont des entiers sûrs dans l’unité immuable du produit, pièce, ml, µl, g, mg ou mm. Choisir la granularité à la création. Depuis 0.5.0, les entrées manuelles peuvent porter le prix du conditionnement. Les lignes de commande conservent leur prix unitaire entier.
- L’archivage ajoute archivedAt. L’archivage conserve les lignes et les photos. Les données historiques restent consultables. Solder le lot ou le produit avant archivage. Les commandes en attente bloquent l’archivage du fournisseur et des produits restant à recevoir.

## Relations et contraintes

| Table               | Contenu et liens                                                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| settings            | Clé key indépendante des UUID. theme contient Système, Clair ou Sombre.                                                                                      |
| categories, brands  | Répertoires personnalisables, nom unique par table.                                                                                                          |
| products            | Nom, référence unique normalisée en majuscules, catégorie obligatoire, marque facultative, unité et seuil d’alerte inclusif.                                 |
| suppliers           | Nom unique et courriel facultatif.                                                                                                                           |
| lots                | Produit obligatoire, couple produit et numéro unique pour les lots documentés, péremption facultative. Deux produits peuvent partager un numéro.             |
| movements           | Journal par lot, avec séquence, date, variation de quantité et de valeur, type et identifiant de l’opération source. Motif pour corrections et inventaires.  |
| orders              | Fournisseur, référence unique chez ce fournisseur, date et frais de livraison.                                                                               |
| orderLines          | Commande, produit, quantité commandée et prix unitaire figé.                                                                                                 |
| receipts            | Bon daté, référence unique par fournisseur. Un bon peut couvrir plusieurs commandes du même fournisseur.                                                     |
| receiptLines        | Bon, ligne de commande et lot du même produit, quantité reçue et copie du prix. Triplet bon, ligne, lot unique.                                              |
| clients             | Pseudonyme requis. Téléphone et courriel facultatifs.                                                                                                        |
| documents           | Blob local non vide, type et date. Documents et consentements rattachés au client. Les photos produit sont distinctes des photos de séance.                  |
| sessions            | Union TRAINING ou TATTOO, état DRAFT ou FINAL. Les consommables référencent des lots, donc leurs produits.                                                   |
| healing             | Observations datées et photos du client après une séance TATTOO finalisée.                                                                                   |
| financialCategories | Libellé unique du classement financier.                                                                                                                      |
| finances            | Dépense, recette ou investissement avec catégorie, libellé, date et montant positif. Séance finalisée facultative, dont le type est recopié automatiquement. |

## Rapprochement des stocks et achats

Un numéro de lot absent reste `null`, avec un UUID technique local distinct. Ce cas requiert un stock d’ouverture. Aucune réception fournisseur ne peut alimenter ce lot. Les indices uniques IndexedDB ignorent les clés nulles. Il est donc possible de conserver séparément plusieurs origines inconnues.

Le solde d’un lot est la somme ordonnée de ses mouvements. Le produit agrège ses lots. Aucun autre compteur ne fait autorité. La relecture vérifie la continuité de la séquence, le sens et la valeur des sorties, les inventaires, la précision numérique et les soldes. Une rupture interrompt le calcul. Ce contrôle ne détecte pas toute altération externe, notamment la suppression directe de la dernière ligne.

| Mouvement  | Source et effet                                                                                    |
| ---------- | -------------------------------------------------------------------------------------------------- |
| OPENING    | Opération de reprise avec quantité et coût unitaire explicites lors de la création du lot.         |
| RECEIPT    | Ligne reçue, entrée au prix de commande. Le cumul reçu ne peut dépasser la quantité commandée.     |
| CORRECTION | Opération compensatoire signée, motivée et non nulle.                                              |
| INVENTORY  | Opération de comptage avec quantité observée, écart calculé dans la transaction, y compris si nul. |
| SESSION    | Séance finalisée, une sortie par lot.                                                              |

Pour les entrées manuelles sans prix, une valorisation nulle est annoncée avant confirmation. Une sortie reçoit la fraction de valeur restante proportionnelle à la quantité sortie, arrondie au centime le plus proche avec les demis arrondis vers le haut. Les calculs intermédiaires utilisent BigInt. Sortir la dernière unité solde la valeur. Le coût des consommables est figé au moment de la finalisation. Les frais de livraison sont conservés au niveau commande et exclus de la valorisation. Les états OPEN, PARTIAL et COMPLETE résultent des quantités reçues par ligne. `purchases.forProduct` restitue l’historique des commandes et livraisons.

## Séances et registre

Chaque séance décrit date, durée, matériel, consommables par lot, machine, réglages facultatifs (tension en volts, stroke et sortie d’aiguille en mm), techniques, photos, observations et checklist d’hygiène. Chaque élément de checklist contient un libellé et un état. Les protocoles et les contrôles bloquants attendent une validation ultérieure.

- TRAINING concerne un support synthétique sans association client. Objectifs, compétences, auto-évaluation, difficultés, progression et exercices recommandés appartiennent à cette variante.
- TATTOO concerne la peau humaine. Le brouillon peut être anonyme. La finalisation exige un client et un emplacement. Les pièces, consentements et photos doivent appartenir au même client. Le suivi de cicatrisation s’ajoute à l’historique.

`sessions.createDraft` n’impacte pas le stock. `sessions.finalize` prend le contenu complet du même brouillon, vérifie les relations et le type, débite les lots et fige le coût en une transaction. Une seconde validation échoue. Une séance finalisée ne se modifie pas.

- `sessions.forClient` suit les séances finalisées vers leurs lots et produits.
- `sessions.forLotNumber` recherche un numéro exact sur tous les produits puis suit les sorties vers les séances et leurs éventuels clients. Les résultats distinguent les produits homonymes et les entraînements.
- `finances.bySessionType` regroupe séances finalisées et écritures liées pour chaque variante. Les frais généraux restent indépendants. Les coûts de consommation sont analytiques. Aucune dépense de trésorerie automatique ne vient doubler l’achat.

## Schéma 4 et sauvegardes

La version 0.3.0 conserve toutes les tables de la version 2 et ajoute device, clé primaire key. La migration 0.3.1 (Dexie v4, version native 40) supprime uniquement l’entrée obsolète `device.lock`, même si elle est incomplète. Elle conserve les 18 tables, leurs index et toutes les autres clés. L’absence de l’entrée est sans effet. `device.revision` compte les changements portables. La table device est exclue des copies et du remplacement dans les deux versions. settings accepte maintenant frequency en plus de theme. Les préférences sont facultatives, sans réécriture lors de la migration.

[Le format](BACKUP.md) transporte les 17 tables portables. Chaque ajout de table doit mettre à jour le registre schemas, la validation des relations et les tests de restauration. Incrémenter les versions et prévoir un lecteur compatible avant toute évolution. Rejeter les versions inconnues sans effacer de données.

## Préférences et agrégats 0.4.0

La structure Dexie reste en v4. La nouvelle ligne facultative `settings.layout` contient prénom (30 caractères), studio (60), ordre des six cartes, cartes masquées, identifiants des actions favorites et indicateur de masquage financier. Zod rejette les clés inconnues, doublons et ordres incomplets. La valeur par défaut affiche Alec, les six cartes et aucun favori. Elle est calculée en mémoire jusqu’au premier changement. Chaque écriture de préférence incrémente la révision. La démo et ses préférences sont exclues.

- Un produit actif correspond à une référence non archivée. Le solde vient du journal des lots actifs. Une rupture est un solde nul, un stock faible un solde positif inférieur ou égal au seuil.
- Seuls les lots non épuisés déclenchent une alerte de date. Le seuil retenu est de 30 jours civils inclus. Les péremptions passées précèdent les ruptures, puis viennent les rappels échus, les échéances proches, les stocks faibles et les commandes dont au moins une ligne reste à recevoir. La carte résume les deux premières alertes.
- L’historique présente les séances finalisées par date décroissante. Faute de titre métier, le libellé reprend la première technique ou, à défaut, un objectif, le type ou l’emplacement.
- Les agrégats utilisent le mois civil local et l’euro pour l’affichage. Les dépenses incluent les investissements. Le solde soustrait les dépenses des recettes. Les coûts historiques des consommables sont ventilés par type sans double débit.
- La progression recense les entraînements finalisés du mois, les minutes et les compétences distinctes. L’écart compare le nombre du mois en cours au mois précédent complet.

## Catalogue 0.5.0

Les extensions sont facultatives dans les tables v4. Aucune suppression, conversion globale ou nouvelle clé IndexedDB. Les anciennes fiches sans conditionnement utilisent une unité et un prix inconnu. La catégorie reçoit un pictogramme et une position. Le produit peut conserver unité personnalisée, conditionnement, modèle, cible, rangement, favori, notes, description, caractéristiques de cartouche ou d’encre et lien photo. Une unité déjà liée à un lot ou à une commande est figée.

Les mouvements rapides partagent un UUID d’opération et portent leur motif et leur date. Toute entrée manuelle non documentée utilise un lot local à numéro nul avec OPENING à la première entrée, puis CORRECTION. Le motif Réception ne crée aucune réception fournisseur. Les sorties donnent une ligne par lot consommé, en ordre de péremption puis d’UUID. Le contrôle transactionnel interdit un solde négatif, un solde différent de l’aperçu et le rejeu de la même intention.

Le conditionnement conserve le libellé, la quantité entière positive et le prix en centimes. Une entrée fige ce rapport dans pricing. La valeur de la ligne est arrondie une seule fois après multiplication, au centime le plus proche, demi vers le haut. Les prix absents donnent zéro avec avertissement. L’audit d’archive vérifie ces entrées et préserve le contrôle historique des anciens prix unitaires. Les sorties épuisent la valeur résiduelle au dernier prélèvement.

Les photos de produit sont des documents PRODUCT_PHOTO sans client. Une duplication peut partager le fichier. Un remplacement ou retrait explicite supprime seulement l’ancienne image produit devenue sans référence. Aucun mouvement ni document de séance n’est effacé.

## Lots en 0.6.0

Le schéma 5 garde les magasins et les index de la version 4. La migration est additive, sans réécriture du journal. Les anciens numéros nuls restent nuls. Seul le solde de chaque lot incomplet est indisponible pour les catégories suivies. La régularisation d’un numéro absent transfère quantité et coût exact entre deux lots dans la même transaction, avec un identifiant d’opération commun. Compléter une date absente ne requiert aucun mouvement. Un même numéro peut appartenir à deux produits.

Le couple lotId et clé du flacon identifie une affectation. Pour les anciennes encres, la clé est dérivée du lot et de la position jusqu’à la première écriture sur les flacons. Les clés des flacons sortis restent dans le journal. Le suivi suppose une unité de stock par flacon, y compris pour le stock ancien. Vérifier les anciennes unités avant usage. Une réception est limitée à 10 000 flacons par ligne. Les étiquettes utilisent le même stockage JPEG local que les photos produit, référencé depuis le mouvement. Les sauvegardes incluent les documents et les événements. Le calcul de taille inclut les pièces et les métadonnées avant chiffrement. Le cache PWA ne contient que les ressources de compilation.

Les dates sont civiles dans le fuseau local. Le dernier jour imprimé est inclus. Un mois seul vaut jusqu’au dernier jour de ce mois. On additionne les mois ou années en bornant le jour à la fin du mois cible, puis on prend le minimum des deux dates. Le blocage principal suit cet ordre pour éviter le double comptage — péremption, quarantaine, provenance incomplète. Les motifs sous-jacents persistent. L’accueil recalcule au chargement, au retour au premier plan et chaque minute. Aucun service externe.

## Migration 05A · Dexie 6

Le schéma 6 garde tous les magasins et index du schéma 5. Les filtres nommés et contenances de capsules sont des attributs facultatifs de catégorie. Les données de flacon sont enrichies au fil des opérations sans reconstruire les identifiants. Le format chiffré transporte ces attributs et les journaux. Les anciennes copies restent lisibles. Le cache PWA garde la même stratégie. Ne pas ouvrir une base migrée avec une ancienne version.

Une réception fige capacité et prix unitaire par flacon. Pour les anciennes données, on recherche le prix dans le conditionnement du mouvement associé à la clé. Un prix absent reste inconnu. La capacité de la fiche sert de référence pour une ancienne unité sans capacité enregistrée. Un niveau absent ne vaut la capacité que pour un flacon fermé. Les volumes sont des nanolitres entiers afin de garder les quarts de capsule. Le coût en centimes est le prix historique multiplié par le volume utilisé et divisé par la capacité initiale, sans arrondi intermédiaire. Les entrées gardent les opérandes, le mode et un lien de séance facultatif. Seul l’affichage arrondit à deux décimales en euros.

La transaction du catalogue relit le journal, les lots et le niveau, refuse les opérations répétées et valide la sortie finale avec le journal du flacon. Le coût de dosage est analytique. Le journal de stock conserve sa valorisation proportionnelle par lot. Aucune écriture financière supplémentaire. La référence conserve la casse saisie et son unicité est contrôlée sans distinction de casse.

## Mission 06 · Dexie 7

Même origine, mêmes magasins et index. La montée de version conserve les objets 0.6.1 sans conversion. Les nouveaux champs historiques sont facultatifs. Les préférences, le brouillon et les comptes rendus dans settings.operations sont couverts par la révision locale et les copies chiffrées. La démo utilise uniquement sa projection en mémoire. La stratégie de cache ne change pas. Ne jamais rétrograder un appareil migré avec une application plus ancienne.

Chaque dosage mix conserve par ligne la taille, la capacité en nanolitres, le nombre, le remplissage et, si liée, la référence par UUID. Un mouvement par affectation de capsules porte le lien related vers le journal d’encre. L’épuisement utilise operationId pour réunir sortie et dosage dans le journal. Les anciens volumes en ml restent sans capsules. Contrôle du coût et des quantités liées à la relecture. Le coût d’encre vient du flacon, celui des capsules de la valeur du lot au retrait. Aucune écriture financière. Un disponible historique absent est signalé inconnu.

Un brouillon par profil. Le comptage compare les séquences du journal et les changements de flacon et d’état, même à solde final identique. Un conflit demande un nouveau comptage des lignes touchées. La transaction relit les tables, enregistre les corrections motivées, les niveaux et le rapport, puis retire le brouillon. Une entrée sans provenance passe par la réception sans numéro. Son mouvement initial conserve le type OPENING exigé par les anciennes règles et le marqueur inventory. La valorisation d’écart est indicative, les mouvements physiques utilisent les centimes du registre. Le journal rapproche les corrections par leur identifiant source. Un changement de jour recalcule les disponibilités sans générer un mouvement fictif.

## Mission 06A · Dexie 8

Les PR #6 puis #7 ont intégré 05 et 05A à main. La PR #8 a intégré le schéma 7 de la mission 06 avant la PR #9, qui apporte le schéma 8 de la mission 06A. La clôture ne nécessite aucune migration supplémentaire.

Les magasins et index sont inchangés. Aucun réétiquetage automatique des lots. Les champs facultatifs cupSize et crop appartiennent au produit. originalType permet de relire les octets du document produit dans leur format natif, avec JPEG par défaut pour les photos antérieures. Les associations et capacités sont dans settings.operations, à côté du brouillon et des inventaires. La démo en mémoire reste indépendante. Le cache PWA ne change pas.

Un lot générique est présenté comme Taille à préciser. La répartition crée une sortie et des entrées liées par operationId et split, dans une seule transaction. Chaque affectation reçoit sa part de la valeur résiduelle et la dernière solde les centimes. Une seconde validation sur un lot déjà vidé est refusée. Les quantités indisponibles gardent leur exclusion. Les écritures initiales et journaux antérieurs ne changent pas.

Les cartes rapprochent les mouvements d’une même opération et les sorties explicitement liées à un dosage. Un instant identique ne suffit jamais. Les filtres du journal portent sur les lignes liées. Les totaux utilisent les centimes enregistrés et les coûts d’encre non arrondis avant affichage. Un coût non documenté rend la somme partielle. Aucun impact financier.

## Mission 07 · Dexie 9

La migration depuis 8 ajoute uniquement les index uniques orders.purchase.intent et finances.paidOrderId ainsi que finances.refundOrderId. Les champs absents ne sont pas indexés. Aucune réécriture des lignes existantes. En cas d’échec, conserver le stockage du navigateur et relancer après avoir vérifié l’espace disponible. Ne jamais effacer Safari pour réessayer.

Un brouillon porte ses lignes dans orders.draft et sa révision protège des modifications concurrentes. La confirmation fige fournisseur, produit, offre et coûts dans orders.purchase et orderLines.frozen. Une commande sans draft ni purchase conserve la convention historique du prix unitaire entier hors port. Aucun rapprochement automatique avec les dépenses manuelles.

Les [règles de calcul](COMMANDES.md) utilisent des centimes et des points de base. Le bon conserve son identifiant et sa demande. Chaque fraction garde son rang de départ et sa valeur. Les lots, flacons et mouvements sont écrits avec le bon. Le paiement unique et chaque remboursement ont pour clé l’identifiant de leur écriture. Les remboursements réduisent les dépenses du mois où ils sont reçus.

La base TatooManager-Demo contient ses propres réglages et données fictives. Seul un marqueur local indique si elle doit être rouverte. Quitter la démo conserve son contenu. La réinitialiser remplace uniquement cette base. La stratégie de cache de la PWA est inchangée.

### Interfaces de la phase 3

Le schéma 9 reste inchangé. Le tableau de bord lit les commandes, les fournisseurs, les bons et les mouvements du profil actif dans une même transaction. Changer le fournisseur d’un brouillon contrôle sa révision et retire les références aux offres du fournisseur précédent. Une modification de tarif archive l’ancienne offre et crée la nouvelle dans une même transaction. Un reliquat interdit l’archivage de son offre. Le journal regroupe les lignes du bon par identifiant d’opération.

## Mission 08 · Dexie 10, phase 2

La version 10 déclare projects (UUID et index clientId), un index sessions.projectId et une réservation unique sessions.pendingProject.id. Les déclarations historiques et leurs lignes restent intactes. Les mêmes migrations s’appliquent séparément aux profils personnel et Démo. La stratégie de cache reste inchangée. Une base plus récente est refusée. La mise à jour conserve l’origine et le chemin.

- clients conserve alias et anciennes coordonnées. Les noms, commentaire et révision sont facultatifs pour les fiches héritées. Le tri est une préférence portable par profil. L’archivage est réversible. L’abandon d’un projet vide utilise un archivage confirmé, sans effacement.
- Une séance TATTOO finalisée a un emplacement et exactement un sujet, UUID de client ou SELF explicite dans la base concernée. SELF ne crée aucune fiche, ne peut recevoir de projet client et utilise ses propres photos. Le registre retrouve les lots par forSelf et le sujet par forLotNumber. TRAINING conserve ses règles et ses photos sans sujet. Seul un regroupement confirmé dans un projet du même client peut ajouter un lien historique à une séance isolée. L’audit transactionnel vérifie les relations indirectes avant validation.
- Le modèle de formulaire tattooForm conserve en mémoire les saisies incomplètes pendant un aller-retour. Une fois valides, elles alimentent le brouillon persistant de sessions, avec contrôle de révision. La finalisation crée éventuellement le projet réservé et écrit photos, mouvements, coût figé et état du projet dans la transaction existante. Une retouche ne rouvre pas le projet. Un projet sans réalisation reste en préparation.
- Les agrégats comptent les FINAL uniques, y compris les archives, et séparent minutes, prix réalisés, prévision et règlements. Un tarif absent reste inconnu même avec une recette liée. Seuls les montants connus contribuent à la somme partielle. Un zéro explicite est gratuit. Les coûts et encaissements historiques ne sont jamais reconstitués.
- Les références et résultats utilisent les identifiants de documents PHOTO. Les nouveaux fichiers préparés par tattooPhoto sont réencodés localement en JPEG, jusqu’à 2 400 px et 2 Mio, pour une entrée décodable de 20 Mio au maximum. Le stockage ArrayBuffer des copies optimisées est relu en Blob. Retirer une référence laisse le document intact, y compris si aucun autre usage ne subsiste. Surveiller le volume des sauvegardes. Aucun nettoyage automatique des médias historiques.

Le formulaire, le choix des pièces et la navigation ont été intégrés en phase 3 de la mission 08. La validation des protocoles et du registre complet reste ultérieure. Voir [limites de sécurité](SECURITY_MODEL.md).

## Mission 09 · Dexie 11

Cinq magasins vides sont ajoutés sans mise à jour des lignes historiques. sessionAnnotations utilise l’UUID de séance et deux index multiEntry sur objectiveIds et skills. skills et objectives conservent des UUID indépendants. sessionTemplates est indexé par type. comparisonNotes utilise un index unique composé left/right avec ordre canonique. Les écritures passent par StoreAccess et le contrôle de révision portable. Les profils ont chacun leurs propres magasins.

Dans sessions, practice au format 11 regroupe configurations, rôles des documents, demandes de dosage, suppléments et propositions. La finale ajoute proof avec les produits figés, les centimes d’encre et le caractère partiel du total. Les journaux du flacon pointent vers la séance par sessionId. Les mouvements des capsules pointent vers la dose par related. Les anciennes finales gardent leur contrôle par la somme des seuls débits SESSION. Les nouvelles sont contrôlées selon le [contrat de coût et de transaction](SEANCES_PHASE_DEUX.md). Aucune évolution du cache ni des protocoles de soin.
