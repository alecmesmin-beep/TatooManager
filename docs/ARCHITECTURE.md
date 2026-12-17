# Architecture locale

- src/main.tsx assemble React et la navigation par fragments. src/ui contient les composants graphiques. Tailwind et CSS gèrent les grilles, zones sûres iOS et préférences système. Cible Safari 17.5+ et navigateurs modernes.
- src/domain ne dépend ni du navigateur ni de React. Zod valide les préférences lues.
- src/persistence isole Dexie. Le composant demande une lecture initiale puis une écriture à chaque choix.
- src/services enregistre le service worker uniquement en production. Vite génère manifest et précache Workbox. Les fragments restent sur index.html, sans réécriture serveur.

La base est liée à l’origine et au contexte du navigateur. Le cache de ressources est distinct des enregistrements IndexedDB. Aucun service de synchronisation, police distante, SDK analytique ou API métier. La configuration de construction et les dépendances sont verrouillées par package-lock.json.

## Persistance de la mission 01

`createDatabase` déclare les versions Dexie. La migration de la version 1 vers la version 2 est additive et ne transforme aucune préférence. La base garde le même nom TatooManager. Dexie applique la création des tables et index dans la transaction de changement de version IndexedDB. Une erreur laisse l’ancienne version intacte. La fabrique IndexedDB injectée dans Dexie refuse les ouvertures sans version et les versions natives supérieures à 40. Cela empêche une tentative automatique de réparation du schéma après VersionError sur une base plus récente. Vérifier ce comportement et le facteur dix entre version logique et native à chaque mise à jour de Dexie. Ne jamais supprimer la base en réponse à une erreur.

Les services futurs utiliseront `repositories(database)`. Les méthodes get et list valident les lectures. Les groupes catalog, stock, purchases, sessions et finances sont les points d’écriture. Les helpers internes de store.ts encapsulent Dexie, le domaine contient les schémas et le calcul du journal. Les composants exposent les paramètres et la gestion des copies. Vite peut donc exclure les opérations métier inutilisées du paquet public.

Chaque commande métier s’exécute dans une transaction de lecture-écriture sur les tables métier. Ce choix simple sérialise les écritures concurrentes et garantit le contrôle des relations sur le même état. Les préférences sont indépendantes. Les lectures qui agrègent plusieurs tables partagent une transaction de lecture. Ne pas attendre un accès réseau, un fichier ou une interaction utilisateur dans la transaction. Préparer les Blob avant l’appel. Toute exception doit remonter pour provoquer l’annulation.

Le coût du recalcul dépend du nombre de mouvements du lot. Mesurer sur un volume représentatif avant d’introduire des agrégats. Les contrôles relationnels passent par les repositories. IndexedDB ne fournit pas de clés étrangères et un accès direct peut contourner ces règles. Le schéma, ses risques et les choix de valorisation sont décrits dans [le modèle de données](DATA_MODEL.md).

## Sécurité et portabilité 0.3.1

La v4 retire seulement la clé obsolète `lock` de `device` dans la transaction de migration. La v3 avait ajouté device sans modifier le contenu des tables antérieures. Le compteur de révision est incrémenté dans les transactions métier et de préférences, ainsi qu’après remplacement. La vérification pure lit uniquement le fichier. L’historique de l’appareil réside séparément dans localStorage. Les événements ne contiennent ni données métier ni phrase secrète.

Le domaine audit contrôle en mémoire les relations, montants et mouvements. Les services archive et crypto gèrent le format [TMBAK](BACKUP.md). La transaction de lecture se termine avant les appels Web Crypto. La vue principale s’affiche directement et lance [la préparation hors connexion](DEPLOYMENT.md#mises-à-jour) indépendamment de la lecture du thème. Tools fournit les trois panneaux de gestion. Les limites et le comportement de la transaction sont décrits dans [le modèle de menaces](SECURITY_MODEL.md) et [la restauration](RESTORE.md).

## Interface 0.4.0

Le point d’entrée conserve le routage local par fragments. Le registre de Navigation.tsx associe libellé, icône, route et mission éventuelle. Ajouter un écran dans la vue principale et retirer sa mention de mission quand ses opérations sont prêtes. Les recherches et contenus métier restent hors des URL.

Une requête réactive Dexie regroupe les lectures du tableau de bord dans une transaction cohérente sur dix tables. Les schémas Zod valident les lignes. Les séances sont réduites aux informations d’affichage et les coordonnées des clients et fournisseurs sont écartées. Les documents binaires ne sont pas chargés. La projection est recalculée à la minute et au retour au premier plan. Une incohérence qui empêche le calcul est signalée. Les gros journaux pourront nécessiter une agrégation optimisée.

Le domaine calcule les indicateurs sur cette projection ou sur un jeu temporaire de démonstration. Le jeu fictif est construit en mémoire et ne possède aucun accès aux repositories. Les préférences de démonstration restent temporaires. Seul le thème initial est repris. Les outils de sauvegarde, de restauration et de stockage réel sont démontés en démo. Le générateur d’archives lit toujours directement la base. Quitter, réinitialiser ou recharger détruit les modifications de démo.

Les styles, ressources et écarts visuels sont décrits dans [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md). Workbox précache également les SVG, WebP et WOFF2 locaux. Aucune ressource externe n’est requise au lancement.

## Catalogue 0.5.0

Les écrans Catalog, Product et StockTools utilisent une projection enrichie avec catégories, marques et photos de produits résolues par identifiant. Les pièces client restent hors de la projection. Le service photo prépare le JPEG avant la transaction. Papa Parse, intégré au paquet local, lit et produit les CSV. Les ressources d’illustration sont précachées par les règles WebP existantes.

Chaque intention passe par `applyCatalog`. Le profil local utilise `commitCatalog` dans une transaction Dexie qui relit les tables, détecte les changements depuis l’aperçu, applique les règles, écrit les différences et incrémente la révision. Une intervention concurrente sur le catalogue impose de reprendre l’aperçu. Les photos sont identifiées par UUID et remplacées avec un nouvel identifiant. La démo appelle directement le domaine sur sa propre projection en mémoire. La requête réactive rafraîchit l’accueil.

Le coût du contrôle est proportionnel au catalogue et au journal pour chaque opération simple. La comparaison porte sur les enregistrements et identifiants de fichiers. Les imports volumineux, les traitements par lots et le chargement à la demande des photos méritent de futures mesures sur iPhone.

Pour la compatibilité avec les contextes WebKit éphémères, les nouveaux JPEG du catalogue sont enregistrés sous forme d’ArrayBuffer. La lecture Dexie les expose comme Blob, y compris à l’export. Le lecteur accepte aussi les anciens Blob. La création et la restauration préparent les octets avant la transaction. Cette adaptation ne modifie aucun document client.
