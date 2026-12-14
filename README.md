# Passeport de formation CDL · Walyah Académie · V4.6

Mise à jour du 14 décembre 2026 : **PMS · Pilotage de la performance**, suppression individuelle et suppression par sélection d’employés. Cette archive complète remplace les sources du projet existant et inclut les ressources absentes des correctifs partiels. Le site cible est https://passeportcdl.netlify.app/.

## Formations antérieures au passeport et demandes saisies après coup

La rubrique **Passeports salariés** et chaque passeport individuel proposent **Ajouter une formation réalisée** aux comptes administrateur, DCH et Académie. Ce formulaire enregistre une formation déjà effectuée, même avant l’ouverture du passeport ou avant l’embauche actuelle.

- Sélectionner une formation du catalogue ou renseigner un intitulé hors catalogue. Un module historique est alors ajouté, sans inventer les objectifs ou évaluations absents de l’archive.
- Renseigner les dates et horaires réels de chaque séance, le formateur ou organisme, le lieu, la modalité et une référence de preuve : liste de présence, attestation ou registre, par exemple. La preuve est une référence textuelle, pas une pièce jointe téléversée.
- Sélectionner un ou plusieurs salariés. La saisie crée une session réalisée et un dossier par participant. Une même formation aux mêmes dates ne peut pas être reprise deux fois pour le même salarié.
- Cocher la présence complète uniquement si la source l’atteste. Sinon les présences restent à confirmer et aucune attestation n’est proposée.
- Les évaluations ne sont pas créées automatiquement. Une présence historique ne vaut pas compétence acquise. Les dossiers historiques sans J0 ne sont pas ajoutés aux actions J0 à traiter ; ils restent visibles dans l’historique, les heures et les formations réalisées lorsque la présence complète est confirmée.

La date réelle de réalisation et la date de saisie sont conservées séparément. Les formations sont identifiées par **Formation réalisée · reprise historique**, leur source est consultable et les exports Excel/PDF reprennent leurs dates.

Une demande de formation peut également être créée avec sa **date réelle de demande**, passée ou du jour, et sa date cible souhaitée. Le serveur conserve l’horodatage réel d’enregistrement au lieu d’écraser la date de demande par la date du jour.

Chaque bloc de demande comporte **Modifier la demande** pour les comptes habilités. Le manager peut modifier une demande de son équipe tant qu’elle est proposée, sans session ni évaluation. L’administration, la DCH et l’Académie peuvent modifier les demandes dans leur périmètre. Les corrections de date de demande ou de date cible exigent un motif, et leur avant/après est enregistré avec l’auteur et la date réelle de correction.

Le bouton **Corriger les dates** permet aux comptes administrateur, DCH et Académie d’ajuster les dates d’une session, y compris lorsqu’elle possède des évaluations. Les horaires, participants, présences et appréciations sont conservés. La modification concerne toute la session partagée. Le serveur vérifie les conflits de planning, les dates futures d’une session réalisée et la chronologie de l’état initial, de J0 et du suivi terrain. Une correction incompatible est refusée sans écriture partielle. Les dates antérieures et le motif sont consultables dans l’historique du bloc de formation.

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
5. Vérifier la compilation `walyah-passeport-formation@4.6.0` et `V4.6 : dist reconstruit depuis web/`. Le build recrée `dist` depuis les sources en mode serveur.
6. Après déploiement, vérifier la présence du lien PMS, créer un brouillon de contrôle, vérifier le périmètre d’un manager et le circuit de validation DCH.

Le ZIP est un projet complet, pas un simple site statique à déposer dans Netlify Drop : les fonctions serveur et les dépendances doivent être construites.

**État de livraison :** archive complète V4.6, comparée aux sources du dépôt yohann241-sys/passeport-formation au commit 4aecd93a20827fcd1cf2762813866e322e52555e avant modification. Toutes les sources, ressources web et sorties dist sont incluses. La compilation et les 53 tests ont réussi localement. Le déploiement GitHub/Netlify reste à effectuer par le propriétaire ; aucune formation réelle n’a été saisie ou modifiée pendant la préparation. La connexion GitHub disponible est en lecture seule.

## Développement et validation

```sh
npm ci
npm run build
npm run check
```

53 tests vérifient la reconstruction du build, les transactions PostgreSQL locales via PGlite, les conflits de révision, les évaluations existantes, l’import, les messages, les permissions, les calculs PMS, le circuit de validation, les scores figés, l’historique, les anciennes sauvegardes, le rendu JavaScript des nouvelles vues, la suppression des dossiers associés, les droits de suppression, la conservation des sessions partagées et la restauration après suppression.

La vérification des vues PMS utilise un DOM minimal pour tester le code de rendu. Une validation visuelle dans un navigateur et un essai Identity sur le site déployé restent à effectuer ; les tests de rendu utilisent un DOM minimal. Ces tests ne constituent pas une validation de production.

Version 4.6.0 · 14 décembre 2026.
