# Passeport de formation — Walyah Académie CDL · V3

Application de gestion des compétences à l’embauche, des plans individuels, du calendrier de formation et de l’évaluation des acquis et de l’impact.

## Ce qui est intégré

- Catalogue V2.1 fourni : 27 modules F01–F27, 7 parcours, publics, objectifs, pratiques, durées et priorités publiées. Les durées F24–F27 et les priorités non renseignées dans le catalogue restent à définir.
- Positionnement d’embauche : compétences déjà présentes à cocher, preuve et auteur du bilan ; possibilité d’ajouter une compétence et de proposer des modules au salarié.
- Propositions DCH, Académie ou manager ; validation et plan individuel ; ajout de formations complémentaires avec leur propre référentiel.
- Calendrier mensuel et liste, séances sur plusieurs dates, participants reliés aux passeports, contrôle des conflits, export calendrier ICS au fuseau de Libreville.
- Présence par séance et par salarié ; attestations préremplies avec le logo Walyah fourni, le code et le titre, la durée effective, les dates, le formateur et les signatures à apposer. Impression ou enregistrement en PDF depuis le navigateur.
- État initial du KPI puis trois appréciations distinctes : Académie/J0, manager/J+30–J+45, DCH/bilan. Auteur, date, rôle, preuves, échantillon, cible, appréciations et actions restent séparés.
- N/O exclu du transfert observé ; échelle 1–4 ; aucune assimilation de la seule présence à une compétence maîtrisée. Évolution avant/après affichée avec échantillons et facteurs extérieurs.
- Exports JSON et Excel ; import Excel/CSV des salariés ; reprise explicite des salariés et historiques de l’ancienne application, sans anciens comptes ni mots de passe.
- Les écrans PMS et les anciens comptes de démonstration sont retirés du parcours actif. Les archives PMS éventuellement importées restent uniquement consultables.

Les deux PDF sources se trouvent dans `dist/documents/`. Le logo original est dans `dist/assets/logo-walyah.png`.

## Architecture GitHub → Netlify → base partagée

Le projet est conçu pour le site Netlify existant. Il n’a pas été publié ni raccordé à un dépôt distant tant que le dépôt du passeport n’a pas été identifié.

- Interface : HTML, CSS et JavaScript dans `dist/`.
- Connexion : Netlify Identity avec `@netlify/identity`, sans comptes de test en production.
- API : `netlify/functions/passport.mjs`, accessible via `/api/passport`.
- Base : Netlify Database/Postgres via `@netlify/database`.
- Migration additive : `netlify/database/migrations/20261028000100_passport_v3.sql`. Elle ajoute les tables V3 sans modifier les tables préexistantes.
- Le document partagé est conservé en JSONB avec un numéro de révision. Chaque écriture utilise une transaction et un verrou de ligne ; une révision périmée est refusée avec HTTP 409.
- Les versions précédentes et le journal serveur sont conservés dans des tables distinctes. Les écritures et leurs auteurs sont contrôlés côté serveur.
- L’interface de production ne remplace jamais un échec de la base par une sauvegarde locale silencieuse. Une indisponibilité ou un refus d’accès est visible.

Les données précédemment enregistrées uniquement dans le navigateur ne sont pas déjà dans la nouvelle base. Elles se reprennent via Paramètres → Importer l’ancienne application, sur l’appareil où elles sont présentes ou depuis leur export JSON.

## Raccordement au dépôt existant

1. Vérifier que le dépôt choisi est celui relié à `passeportcdl.netlify.app`, et conserver ses paramètres Netlify, ses domaines et ses données.
2. Placer les fichiers de cette archive à la racine du dépôt. Ne pas importer seulement `dist/` : les fonctions, migrations et fichiers de dépendances sont nécessaires.
3. Dans Netlify, conserver ou créer la liaison avec ce dépôt GitHub et sa branche de production. `netlify.toml` fournit : commande `npm run build`, dossier publié `dist`, fonctions `netlify/functions`, Node 22.
4. Vérifier que Netlify Database est disponible et activé sur le projet. Le SDK installé permet le provisionnement et les migrations natives. Une base déjà présente reste utilisée ; les nouvelles tables ont des noms distincts. La compatibilité avec un ancien schéma doit être vérifiée avant une éventuelle reprise de ses données.
5. Activer ou conserver Netlify Identity sur le même site, en mode invitation uniquement. Ne pas activer l’inscription publique pour les données RH.
6. Inviter les intervenants et attribuer les rôles dans les métadonnées administratives Identity. Les rôles ne sont pas définis dans les données de profil que les utilisateurs peuvent modifier eux-mêmes.
7. Pousser le code. Si la liaison Git et la publication automatique sont activées, Netlify lance le build, applique les migrations natives puis publie. Un échec de migration bloque la publication.
8. Vérifier le statut du déploiement Netlify puis ouvrir le site : connexion avec un compte invité, création d’un passeport test, enregistrement et consultation depuis un autre compte habilité.

Aucun jeton GitHub, jeton Netlify ou identifiant de base ne doit être placé dans le code ou le navigateur. Le SDK résout la connexion de la base dans l’environnement Netlify. Les secrets éventuels se configurent dans Netlify.

Le fichier GitHub Actions `.github/workflows/verification.yml` vérifie le projet à chaque push sur `main` et à chaque pull request. Le déploiement est assuré par la liaison native GitHub/Netlify ; le workflow ne crée pas de deuxième déploiement.

## Rôles d’accès

| Rôle Identity | Accès |
| --- | --- |
| `admin` | Administration, opérations des intervenants, restauration complète. |
| `dch` | Tous les passeports, positionnement, propositions, planification, bilan DCH et reprise d’archives. |
| `academie` | Tous les passeports, catalogue, propositions, sessions, présences et appréciation Académie/J0. |
| `manager` | Passeports des salariés dont l’email manager correspond à l’email du compte ; propositions et appréciation terrain/état initial. |
| `collaborateur` | Consultation du passeport dont l’email salarié correspond à l’email du compte. |

Les alias `drh`, `rh`, `academy`, `formateur`, `chef_service`, `employee` et `salarie` sont également reconnus. Si un compte cumule des rôles, la priorité est `admin`, puis `dch`, `academie`, `manager`, `collaborateur`. Pour exercer plusieurs responsabilités dans ce premier modèle, attribuer `admin` à la personne expressément habilitée. L’Académie ne renseigne pas l’avis manager ; la DCH ne renseigne pas l’avis Académie. L’administrateur peut intervenir, avec son identité tracée.

Le nom affiché sert à la lisibilité ; l’identifiant Identity et l’email du compte authentifié sont enregistrés côté serveur sur les appréciations. Les avis précédents sont verrouillés après l’étape suivante. Un renforcement s’ouvre dans un nouveau cycle de formation, en conservant le précédent.

## Utilisation

1. **Passeports salariés → Nouveau salarié** : identité, poste, date d’embauche, manager et email du manager ; compétences déjà présentes ; premières propositions du catalogue.
2. **Plan individuel** : décision sur chaque proposition, priorité et échéance.
3. **Planifier** : dates et horaires de toutes les séances, formateur, lieu, salariés inscrits. Le calendrier et les passeports utilisent les mêmes sessions.
4. **État initial** : indicateur, période, échantillon, valeur de départ et cible validée avec la DCH. La mesure doit précéder la formation. Un échantillon nul reste explicitement non mesuré.
5. **Session réalisée** : confirmer les présences. Une attestation est disponible lorsque toutes les séances ont été suivies.
6. **Académie/J0** : épreuve, score/grille, acquis, écarts et recommandations. Cette étape déclenche la fenêtre manager calculée depuis la dernière séance.
7. **Manager/terrain** : situations et échantillon observés, indicateur, niveau 1–4 ou N/O, appréciation et plan de progrès. Les avis précoces et hors délai sont identifiés.
8. **DCH/bilan** : avis de développement, besoins et actions ; clôture si le transfert observé est de niveau 3 ou 4, sinon maintien du suivi ou renforcement. Une échéance de contrôle peut figurer dans le calendrier.

Les indicateurs et modalités de l’annexe sont proposés : validation avec la DCH et les responsables médicaux ou techniques habilités. Aucune donnée nominative de patient n’est à saisir.

## Sauvegarde, restauration et disponibilité

- Export JSON depuis Paramètres. Une restauration complète en production nécessite le rôle `admin` et une confirmation dans l’interface.
- Les versions de la base V3 sont conservées automatiquement avant chaque écriture. Une politique de rétention peut être ajoutée selon le volume réel.
- Le format JSONB choisi regroupe ce périmètre de formation dans un document transactionnel. L’API limite les requêtes à 8 Mio ; les limites de plateforme Netlify peuvent être inférieures. Pour une population ou des historiques volumineux, normaliser progressivement les collections en tables et paginer les opérations avant d’atteindre ces limites.
- À l’ouverture, les données sont chargées depuis la base. Le bouton de rechargement récupère les dernières modifications. Un formulaire resté ouvert pendant une modification par un autre utilisateur est protégé par le contrôle de révision.
- En conflit, une copie de travail peut être téléchargée avant rechargement ; elle n’est pas considérée comme enregistrée dans la base.

## Développement et vérification

```sh
npm ci
npm run check
npm run build
```

Les tests utilisent PGlite, un moteur Postgres local, pour appliquer réellement la migration et vérifier les transactions, conflits, historiques, contrôles d’accès et restauration. Ils ne se connectent pas à la base de production. Les tests du domaine couvrent le parcours complet des trois intervenants, N/O, les champs de preuve, les verrous et les conflits de planning.

Pour un aperçu visuel local uniquement, remplacer temporairement `dist/config.js` par `window.WALYAH_CONFIG = { mode: "demo" };` et servir `dist/` avec un serveur local. Cet aperçu utilise une clé locale distincte de l’ancienne application ; aucun compte ni dossier exemple n’est préchargé. `npm run build` rétablit toujours le mode serveur pour la production. Cet aperçu n’est pas un moyen d’accéder à la base.

Pour tester l’intégration Netlify localement, utiliser une version récente de Netlify CLI et `netlify dev` avec le projet lié. Une vérification de build réussie ne démontre pas qu’un site distant a été déployé, qu’Identity est activé ou qu’une base distante est accessible.

## Sources techniques officielles consultées

- https://docs.netlify.com/build/data-and-storage/netlify-database/
- https://docs.netlify.com/build/data-and-storage/netlify-database/migrations/
- https://docs.netlify.com/build/data-and-storage/netlify-database/api/
- https://docs.netlify.com/manage/security/secure-access-to-sites/identity/get-started/
- https://docs.netlify.com/manage/security/secure-access-to-sites/identity/use-identity-in-functions/

Version : 28 octobre 2026.
