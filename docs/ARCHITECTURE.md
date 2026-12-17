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
