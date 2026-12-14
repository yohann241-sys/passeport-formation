# Passeport de formation CDL · Walyah Académie · V4.5

Mise à jour du 14 décembre 2026 : **PMS · Pilotage de la performance**, suppression individuelle et suppression par sélection d’employés. Cette archive complète remplace les sources du projet existant et inclut les ressources absentes des correctifs partiels. Le site cible est https://passeportcdl.netlify.app/.

## Supprimer des employés et leurs dossiers

La DCH et l’administrateur peuvent supprimer un salarié depuis sa ligne dans la liste ou depuis son passeport individuel. Ils peuvent également cocher plusieurs salariés puis choisir **Supprimer la sélection**.

Le bouton **Tout sélectionner** coche uniquement les résultats du filtre et de la recherche actifs. Pour supprimer un service complet : filtrer ce service, tout sélectionner, puis supprimer la sélection. Changer de filtre retire de la sélection les salariés qui ne sont plus affichés.

Une seule fenêtre de confirmation récapitule le nombre de salariés, de parcours de formation, de bilans PMS et d’archives concernés. La suppression retire ces dossiers et les notifications qui pointent vers eux. Les sessions partagées, le catalogue, les messages et les dossiers des autres salariés sont conservés.

Les contrôles de rôle et le calcul des dossiers associés sont effectués côté serveur. La suppression d’une sélection est atomique : tous les dossiers sélectionnés sont retirés dans la même transaction, ou aucune suppression n’est appliquée. Une révision périmée ou un identifiant absent provoque un refus sans suppression partielle.

Le journal conserve l’auteur et les identifiants supprimés. Comme pour les autres écritures, la version précédente du document est conservée dans l’historique de base. Il n’y a pas de corbeille individuelle dans l’interface. Les sauvegardes et l’opération de restauration complète administrateur restent disponibles.

Les comptes managers, Académie, direction et collaborateurs ne peuvent pas supprimer les employés. La suppression directe d’un bilan PMS isolé reste bloquée ; ses données sont retirées lorsque son salarié est supprimé.

## Rubrique PMS

Accès depuis l’accueil, la navigation secondaire et chaque passeport individuel. Un bilan correspond à un collaborateur et une période. Une même combinaison salarié / début / fin ne peut être créée deux fois.

- Indicateurs personnalisés regroupés en assiduité, qualité, productivité, parcours patient, conformité et objectifs.
- Pour chaque indicateur : taux initial facultatif, cible, taux mesuré, poids, source de la mesure, action de progrès, échéance et formation du passeport liée à l’action.
- Les valeurs sont des **taux de réussite ou de conformité**, entre 0 et 100. Une valeur plus élevée traduit un meilleur résultat. Exemple : taux de dossiers conformes, taux de présences, taux de prises en charge dans le délai attendu. Transformer un délai brut ou un nombre d’incidents en taux de respect de l’objectif avant saisie.
- Les cibles et les poids sont définis pour chaque bilan. Aucun seuil de classement des salariés n’est imposé.
- Création et modification du brouillon par le manager de l’équipe, la DCH ou l’administration. Une mesure renseignée exige une source. Les périodes futures permettent de préparer les objectifs, sans résultat mesuré.
- Soumission à la DCH après fin de période, mesures complètes et appréciation du manager. Le manager ne peut plus retoucher un bilan soumis.
- Validation DCH avec une appréciation distincte. Les scores sont figés lors de la validation. La DCH peut rouvrir un brouillon ; les versions précédentes sont conservées. Un bilan PMS isolé ne peut pas être supprimé ; il est retiré avec le dossier de son salarié lors d’une suppression d’employé.
- Notifications internes lors de la soumission et de la validation.
- Filtres par service, statut et bornes de période. Export Excel des bilans et indicateurs du périmètre sélectionné.
- Synthèses direction par service et période, portant sur les bilans validés. Les moyennes globales portent sur toutes les périodes et peuvent compter plusieurs bilans pour une même personne.

Les anciennes archives PMS importées sont conservées. Elles ne sont pas converties automatiquement en nouveaux bilans, leurs mesures et échelles pouvant être différentes.

## Calculs

**Atteinte d’un indicateur** = minimum de 100 et (taux mesuré / cible × 100). La cible est strictement positive.

**Score PMS** = moyenne des atteintes des indicateurs mesurés, pondérée par les poids saisis. Une valeur absente est exclue du calcul ; zéro est une mesure réelle. La couverture (indicateurs mesurés / total) reste affichée. Un brouillon incomplet présente un résultat provisoire.

**Indice formation** = nombre de formations avec transfert observé de niveau 3 ou 4 et présence complète à une session réalisée / nombre de formations observées de niveau 1 à 4 × 100. La date de l’avis manager doit appartenir à la période du bilan et les formations refusées sont exclues. Les N/O sont exclus du dénominateur.

**Score global** = score PMS × (100 − poids formation) / 100 + indice formation × poids formation / 100. Le poids formation est laissé vide à la création : la DCH et le manager le définissent. Sans pondération, les deux indices restent séparés. Une composante requise absente laisse le score global non calculé. Un poids de 0 utilise uniquement le PMS ; un poids de 100 utilise uniquement l’indice formation.

## Accès

| Rôle Identity | Accès PMS |
| --- | --- |
| admin | Tous les bilans ; administration et validation tracées. |
| dch | Tous les bilans ; saisie, validation et réouverture. |
| manager | Bilans des salariés rattachés par `managerEmail` ; brouillon et soumission. |
| collaborateur | Consultation de ses propres bilans validés. |
| direction | Agrégats des bilans validés, sans dossiers individuels, preuves ou commentaires. |
| academie | Les évaluations de formation restent accessibles ; les bilans PMS individuels ne sont pas retournés. |

Les contrôles sont effectués côté serveur. Le sélecteur de tableau de bord administrateur ne change pas les droits du compte connecté. Aucun import ne crée un compte ni n’attribue un rôle.

## Fonctions existantes conservées

Menu circulaire V4.3, tableaux de bord par rôle, catalogue officiel de 27 formations, import Excel/CSV des salariés, passeports et positionnement, calendrier et présences, évaluations Académie → manager → DCH, attestations, messages et notifications internes. Le pied de page utilise « Parcours patient ».

Les données sont stockées dans la base Netlify existante. Chaque écriture passe par une transaction et un contrôle de révision. Les tables et la migration SQL existantes sont conservées ; la nouvelle collection documentaire `pmsReviews` est ajoutée sans effacer les salariés ni les parcours. Les sauvegardes V3 et V4 sans PMS restent compatibles.

## Installer sur le site existant

Dépôt connu : https://github.com/yohann241-sys/passeport-formation · branche `main`.

1. Sauvegarder les données actuelles depuis un compte administrateur avant la mise à jour.
2. Extraire cette archive, puis remplacer les sources à la racine du dépôt existant. Inclure `web/`, `shared/`, `src/`, `netlify/`, `scripts/`, `tests/`, `package.json`, `package-lock.json` et `netlify.toml`. Conserver les paramètres et secrets Netlify existants. Ne pas envoyer seulement le ZIP dans le dépôt.
3. Conserver le projet Netlify `passeportcdl.netlify.app` et sa base actuelle. Ne pas créer un nouveau projet ou une nouvelle base.
4. Paramètres : Node 22 ; build `npm run build` ; publication `dist` ; fonctions `netlify/functions`.
5. Vérifier la compilation `walyah-passeport-formation@4.5.0` et `V4.5 : dist reconstruit depuis web/`. Le build recrée `dist` depuis les sources en mode serveur.
6. Après déploiement, vérifier la présence du lien PMS, créer un brouillon de contrôle, vérifier le périmètre d’un manager et le circuit de validation DCH.

Le ZIP est un projet complet, pas un simple site statique à déposer dans Netlify Drop : les fonctions serveur et les dépendances doivent être construites.

**État de livraison :** archive complète V4.5 préparée et testée, comprenant toutes les sources, les ressources web et le dossier dist reconstruit. Le dépôt réel est yohann241-sys/passeport-formation. La lecture distante a confirmé que ce dépôt contient déjà les correctifs V4.5 mais manque de fichiers de base nécessaires à la compilation. Cette archive les rétablit. Le journal Netlify transmis compilait V4.3 depuis le commit a6262b2, introuvable dans l’historique actuel de ce dépôt : vérifier la liaison du projet Netlify existant avant de publier. La connexion GitHub disponible est en lecture seule. Aucune publication ni suppression de dossiers réels n’a été effectuée par l’assistant.

## Développement et validation

```sh
npm ci
npm run build
npm run check
```

41 tests vérifient la reconstruction du build, les transactions PostgreSQL locales via PGlite, les conflits de révision, les évaluations existantes, l’import, les messages, les permissions, les calculs PMS, le circuit de validation, les scores figés, l’historique, les anciennes sauvegardes, le rendu JavaScript des nouvelles vues, la suppression des dossiers associés, les droits de suppression, la conservation des sessions partagées et la restauration après suppression.

La vérification des vues PMS utilise un DOM minimal pour tester le code de rendu. Une validation visuelle dans un navigateur et un essai Identity sur le site déployé restent à effectuer ; les tests de rendu utilisent un DOM minimal. Ces tests ne constituent pas une validation de production.

Version 4.5.0 · 14 décembre 2026.
