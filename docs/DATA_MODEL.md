# Modèle de données

## Version 1 effective

IndexedDB TatooManager contient uniquement settings, clé primaire key. La ligne theme contient value parmi Système, Clair et Sombre. Une valeur absente ou invalide revient à Système via Zod. Une erreur de stockage est signalée à l’écran.

## Proposition future, sans table ni code actif

Identifiants locaux UUID, dates ISO avec fuseau, durées en minutes, montants en unités monétaires mineures et devise explicite. Un produit possède plusieurs lots avec référence et péremption. Les lignes de réception associent commande fournisseur, produit, lot et quantité dans une unité définie.

Séance sera une union discriminée par type. Tronc commun avec date, durée, matériel, lignes de consommables par produit et lot avec quantité, réglages machine structurés, références de photographies locales (Blob), observations et état.

| Type     | Contraintes et relations                                                                                                                                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TRAINING | Support synthétique, sans client requis. Protocole d’hygiène adapté au support, objectifs pédagogiques, évaluations datées par compétence, progression calculée sur l’historique, recommandations pour les prochains exercices. |
| TATTOO   | Peau humaine, clientId obligatoire et vérifié, emplacement, contrôles d’hygiène applicables, observations datées de cicatrisation. Entrée au registre reliant séance, client et lots.                                           |

À la validation des deux types, vérifier les soldes puis écrire séance, sorties automatiques par lot et éventuel registre dans une transaction. Une clé unique par ligne empêche les doubles débits. Un brouillon ne débite rien. Corriger par mouvement compensatoire. Conserver le coût au moment de la sortie et rattacher chaque écriture de séance à son identifiant pour ventiler finances et statistiques par type. Isoler les frais généraux.
