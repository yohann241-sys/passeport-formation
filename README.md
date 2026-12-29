# V4.53 — Grilles d’observation et besoins de formation

- Les 37 services conservent leurs identifiants et alias. Les nouvelles grilles contiennent 21 critères communs et 18 à 19 critères techniques (39 à 40 par service), regroupés par domaine. Le socle commun est aussi disponible seul.
- Les critères de vigilance prioritaire sont signalés, sans automatiser la qualification de gravité. Les critères cliniques sont à confirmer suivant les procédures internes et les habilitations ; cette grille ne se substitue pas à une validation clinique.
- Les observations enregistrées avant la V4.53 restent des instantanés immuables de leurs anciens libellés lors d’une réédition. Aucun changement de schéma de base ni reprise de données.
- Terrain → Observations et rondes → Grilles par métier : consultation, observation et impression/PDF d’une grille vierge à transmettre au manager.
- Terrain → Observations et rondes → Besoins de formation : synthèse hebdomadaire par service et critère des écarts partiels/non conformes, dénominateur observé, récurrence sur observations distinctes, accès au dernier constat, export Excel et préparation manuelle d’une activité. Les rondes non clôturées et les appréciations non observées ne produisent pas de besoins. Vérifier la cause et organiser une réobservation ; aucune formation ou notation PMS n’est créée automatiquement.
- Les droits opérationnels existants sont inchangés. Les managers peuvent utiliser les grilles vierges transmises, l’Académie garde la saisie et le pilotage dans le Passeport.

# Passeport de formation CDL · Walyah Académie · V4.36

## Protocole de suivi et d’évaluation des formations · 17 décembre 2026

Dans **Évaluations & impact** ou le passeport individuel, ouvrir les trois fiches cliquables d'un parcours.

- **Avant · Diagnostic initial** : dysfonctionnement ou besoin préventif, pratiques observées, non-conformités, responsable consulté, observations recueillies, objectifs précis et indicateur de mesure. La date doit précéder la première séance ou correspondre à son jour, avant le début de la formation.
- **Après · Évaluation des acquis** : compréhension, mises en situation, score, acquisition des bonnes pratiques, points à renforcer, appréciations du formateur et du participant. Les grilles de critères, QCM et exercices existantes restent disponibles. La fiche exige une présence complète et une session réalisée.
- **J+30 · Évaluation de l’efficacité** : date calculée à partir de la dernière séance, observation dans l'unité, avis du responsable, comparaison des mesures, évolution du dysfonctionnement et plan d'action. Si le problème reste présent ou non vérifié, désigner un responsable et une date de contrôle. La date de contrôle figure dans le calendrier. Le bilan DCH reste une étape complémentaire et la clôture est interdite si un problème persiste.

Les anciennes évaluations sans nouveaux champs sont signalées comme anciennes fiches et restent lisibles. Aucun diagnostic ni résultat n'est créé rétroactivement. Les règles de verrouillage existantes préservent les étapes déjà finalisées. Les managers consultent les dossiers de leur périmètre, tandis que la Direction conserve les agrégats. L'Académie peut imprimer les fiches depuis chaque étape ou l'ensemble du parcours avec **Fiches PDF**. L'export Excel des évaluations contient les champs du protocole et l'échéance J+30.

## Réunions et émargement · 17 décembre 2026

Depuis **Pilotage et reporting → Réunions et émargement**, les super administrateurs de l’Académie peuvent tenir un registre indépendant des formations.

1. Choisir **Nouvelle réunion**, saisir le thème ou l’objectif, la date et les horaires. La durée est calculée pour une réunion se déroulant sur une même journée.
2. Ajouter les collaborateurs depuis la liste ou inscrire les invités extérieurs. Cocher **Responsable** pour une ou plusieurs personnes. Les responsables sont aussi inscrits sur la feuille.
3. Dès le jour de la réunion, présenter à chaque participant l’écran de signature sur l’appareil connecté de l’Académie. Vérifier son identité, lui faire tracer puis valider sa signature. L’heure de validation est affichée à l’heure de Libreville. On peut signaler une absence et l’annuler tant que la personne n’a pas signé.
4. La première signature verrouille la liste existante, les responsables et les informations de la réunion. Les participants supplémentaires peuvent toujours être ajoutés.
5. Utiliser **Imprimer / PDF** pour la feuille signée ou **Exporter en Excel** pour le registre filtré, avec les dates de signature et sans les tracés. **Dupliquer** prépare une nouvelle réunion sans reprendre les présences ou les signatures.

Les réunions restent privées dans l’espace Académie. Elles sont exclues des indicateurs de formation et ne créent aucun dossier pédagogique. Les tracés utilisent la table d’émargement existante.

## Utilisateurs et droits · 17 décembre 2026

Dans **Pilotage et reporting → Utilisateurs et droits**, un super administrateur consulte les comptes Netlify Identity existants, y compris les comptes sans rôle. La recherche accepte un nom, une adresse ou un service attribué. La fonction Netlify interroge l’annuaire côté serveur. Aucun mot de passe ou jeton d’administration ne passe par cet écran.

- **Gérer les droits** permet de choisir le profil Salarié, Manager, Direction, Formateur, DCH / RH, Administration ou Académie. Le dernier donne tous les droits après confirmation. Le compte personnel du responsable de l’Académie est protégé. Aucun utilisateur ne peut modifier son propre profil.
- Pour un **manager**, choisir les services qu’il peut consulter. Un ajout par compte conserve les rattachements individuels des autres responsables. Lorsqu’un périmètre explicite a été attribué, ses fiches individuelles ne donnent plus d’accès supplémentaire. Le remplacement collectif reste disponible sous **Accès managers**.
- Pour les profils **DCH et Administration**, une case autorise la suppression des salariés et de leurs dossiers. Sans cette autorisation, le serveur interdit aussi à un administrateur de restaurer une sauvegarde.
- **Suspendre** bloque le Passeport à la requête suivante. **Réactiver** permet de contrôler les droits avant de rétablir l’accès. La suspension conserve les dossiers, le compte Identity et le périmètre enregistré. Les 500 derniers changements de comptes sont consultables dans l’historique.
- Les profils enregistrés dans le Passeport priment sur les rôles Identity de ces utilisateurs. Un changement d’adresse nécessite une nouvelle vérification du compte par l’Académie. Pour retirer un accès au Passeport, utiliser **Suspendre**. Ces actions ne modifient pas les identifiants ou les autres applications. La création des comptes et l’envoi d’invitations passent par Netlify Identity depuis le formulaire Nouvel utilisateur (V4.31).

## Pilotage et reporting · 17 décembre 2026

Par défaut, le compte professionnel du responsable et les rôles Identity `academie`, `académie` et `academy` disposent de la super administration. Le rôle `formateur` conserve ses droits pédagogiques antérieurs. Le rôle `admin` seul ne donne pas accès au registre. Le contrôle a lieu dans la fonction Netlify.

1. Dans **Pilotage et reporting → Accès managers**, saisir les adresses de connexion des responsables de chaque service et enregistrer. Attribuer le profil Manager dans Utilisateurs et droits ou dans Netlify Identity. Une liste vide désactive l’accès du service. Chaque service attribué suit automatiquement les entrées et les changements d’affectation. Les anciens liens par fiche restent actifs en dehors des services et comptes configurés.
2. Dans **Mes services**, le manager consulte les collaborateurs autorisés, leurs passeports, évaluations et bilans. La Direction consulte les indicateurs agrégés. Ces deux rôles sont en lecture seule. Leurs lectures de messages sont marquées localement pour la vue en cours.
3. Dans **Registre des formations**, ouvrir la feuille créée pour chaque séance. Dès le jour prévu, faire signer chaque participant sur l’appareil de l’Académie pour une session confirmée ou réalisée. La validation inscrit la présence. Renseigner les absences dans la session réalisée. L’impression PDF inclut les signatures. Le registre Excel reprend leurs horodatages. Le serveur conserve les tracés dans la table walyah_attendance_ink créée par la migration 20261217000100. La sauvegarde JSON ne contient pas les tracés. Une restauration conserve le registre privé, les affectations et la messagerie de la base.
4. Dans **Rapport hebdomadaire**, choisir un jour de la semaine du lundi au dimanche. Les séances réalisées sont regroupées par session. Chaque collaborateur présent est compté une seule fois. Les heures dispensées additionnent les durées des séances. Les heures-participants multiplient chaque durée par l’effectif présent. Le statut externe suit le champ Formation externe de la session.
5. Enregistrer les trois observations ou vérifier la synthèse et confirmer sa transmission. Chaque feuille réalisée de la semaine doit compter au moins un présent, toutes les présences doivent être renseignées et tous les présents doivent avoir signé. La Direction reçoit la synthèse par messagerie interne. Les archives gardent les versions transmises. Les signatures invalidées par une correction y figurent séparément.

## Accès directs par service et menu circulaire V4.19

Dans **Vue par service → Indicateurs par service**, cliquer sur le nom d’un service ouvre les passeports de ses collaborateurs, triés par nom puis prénom. Le nom du service apparaît en titre, son filtre est sélectionné et la recherche antérieure est effacée. Le lien contient le service : il reste utilisable après rechargement et dans l’historique du navigateur. Le menu de service permet ensuite de changer de liste ou de revenir à tous les services. Un service supprimé affiche une liste vide, sans basculer sur tous les salariés.

Les indicateurs regroupent les variantes d’accents, de casse et d’espacement comme les listes existantes. **Service à renseigner** ouvre les collaborateurs sans affectation. Les périmètres des comptes restent appliqués côté serveur ; le rôle direction conserve sa synthèse agrégée, sans accès nominatif supplémentaire.

Le menu principal retrouve six accès autour d’un centre discret, avec les actions à traiter à droite. La hauteur est bornée à la place disponible. Les écrans très bas utilisent des icônes réduites et les libellés essentiels. Sur téléphone, les accès passent en deux colonnes pour conserver des noms lisibles et des zones de clic confortables. Aucune migration SQL ni modification des dossiers n’est nécessaire.

## Accueil adapté aux écrans V4.18

Le menu circulaire est remplacé par six cartes disposées sur deux rangées sur ordinateur. Les accès, leurs descriptions et les messages non lus restent visibles sans hauteur fixe ni positionnement absolu. Les actions à traiter sont affichées à côté du menu, puis passent en dessous sur tablette. Sur téléphone, le menu utilise deux colonnes et les boutons PMS et d’import restent accessibles. Les grands caractères et le défilement naturel du document sont conservés, notamment avec le zoom du navigateur.

Les vues DCH, manager, Académie et direction conservent leurs rubriques et leurs droits. Les ressources du nouvel accueil portent un numéro de version pour renouveler le cache après déploiement. Aucun changement de données ni migration de base n’est nécessaire.

## Listes automatiques par service V4.17

**Passeports salariés** affiche directement une liste pour chaque service possédant des salariés enregistrés. Les services sont classés par ordre alphabétique ; dans chaque liste, les salariés sont triés par nom, puis prénom et matricule. Les variantes de casse, d’accents et d’espacement d’un service sont regroupées sous le même intitulé. L’affichage présente l’effectif du service ; avec une recherche, il précise le nombre affiché sur le total. Les dossiers sans service apparaissent à la fin dans **Service à renseigner**.

Les listes sont calculées depuis les fiches existantes à chaque affichage : aucune constitution manuelle de liste n’est nécessaire. Une inscription enregistrée, un import ou un changement de service est reflété automatiquement. Un salarié figure dans une seule liste, d’après le service renseigné dans sa fiche. Le calcul de ces listes ne modifie ni les dossiers ni leurs affectations. Les listes d’un service sans salarié ne sont pas affichées.

Le bouton **Inscrire un salarié** dans une liste ouvre le formulaire de création avec ce service présélectionné. **Nouveau salarié** reprend également le service du filtre actif. Après création, le passeport individuel s’ouvre et le filtre est positionné sur le service enregistré pour retrouver la liste en revenant aux passeports. Les autres champs d’inscription et leurs contrôles restent disponibles.

La recherche, le filtre de service et la sélection multiple restent utilisables sur ces listes. La recherche affiche uniquement les personnes correspondantes au sein de leur service. Les actions **Affecter à un service**, **Service et métier**, photos, bilans et suppression restent proposées selon les droits existants. Les groupes d’un manager ou d’un salarié sont calculés sur son seul périmètre de données ; la direction conserve son accès agrégé. Les données modifiées par un autre compte sont reflétées lors de la synchronisation partagée habituelle.

Aucune migration SQL ni collection supplémentaire : les listes dérivent des données de l’application, ce qui évite une deuxième inscription ou une liste périmée. Les sauvegardes existantes restent compatibles.

## Création de services et affectation groupée V4.16

Depuis **Passeports salariés → Créer un service**, choisir **Créer un nouveau service**, saisir le nom puis cocher les salariés déjà enregistrés. La création du service prend effet à l’enregistrement avec au moins un salarié sélectionné. Un intitulé équivalent à un service déjà connu (casse, accents, espaces) réutilise son libellé pour éviter une variante.

On peut aussi cocher les salariés directement dans la liste principale puis cliquer sur **Affecter à un service**. Le formulaire permet de choisir un service existant ou d’en créer un. La sélection de la liste principale porte sur ses résultats affichés ; elle est proposée à l’ouverture du formulaire.

Dans le formulaire, rechercher par nom, matricule ou métier, filtrer par service actuel, cocher des personnes de plusieurs services et utiliser **Tout sélectionner dans les résultats**. La sélection reste conservée entre recherches et pages ; **Sélectionnés uniquement** permet de la relire en effaçant les filtres de recherche. Les résultats sont présentés par pages de 100, avec le service actuel, le métier et la photo disponible. L’interface indique le nombre total sélectionné et les personnes sélectionnées hors des résultats filtrés. Limite de 5 000 salariés par enregistrement, dans la limite de taille des requêtes de l’application.

**Enregistrer le service et les affectations** remplace le champ service des salariés sélectionnés dans leurs dossiers existants. Les métiers, responsables, identifiants, formations et évaluations restent rattachés aux mêmes personnes. Une seule sauvegarde transactionnelle est effectuée ; une erreur de validation ou une révision concurrente n’enregistre pas de groupe partiel. Après succès, la liste principale se filtre sur le service de destination, également proposé dans le formulaire individuel. Fermer sans enregistrer ne crée aucun service.

La DCH, l’Académie et l’administration peuvent affecter les salariés. Les managers et les comptes en consultation ne disposent pas de cette action ; le serveur contrôle les droits de chaque dossier. La sélection de la liste principale est désormais disponible à l’Académie pour les affectations, tandis que la suppression reste réservée à la DCH et à l’administration. Le journal et les versions de document existants tracent les modifications. Aucun salarié, compte de connexion ou groupe indépendant des dossiers n’est créé ; aucune migration SQL ni dépendance n’est ajoutée.

## Menus service et métier avec ajout manuel V4.15

Dans **Passeports salariés**, le bouton **Service et métier** de la ligne ouvre un formulaire court pour modifier ces deux informations après création du salarié. Le même bouton est présent en tête du passeport individuel. Deux menus déroulants obligatoires reprennent les services de référence et les intitulés déjà enregistrés. Les métiers proviennent des dossiers existants. Chaque liste regroupe les variantes de casse, d’accents et d’espacement ; les autres libellés restent distincts. Le service et le métier actuels sont présélectionnés, y compris lorsqu’ils utilisent une variante. Le menu métier propose **+ Ajouter un métier…** : ce choix affiche un champ obligatoire de 200 caractères maximum. Saisir le nouvel intitulé puis enregistrer le formulaire pour l’affecter au salarié ; il devient disponible dans les menus des autres salariés après chargement des données partagées. Un intitulé équivalent à un métier existant (casse, accents, espaces) réutilise sa valeur, sans variante supplémentaire. Revenir à un métier existant masque et désactive le champ manuel. L’ajout est annulé si le formulaire est fermé sans enregistrement. Le service reste choisi dans sa liste. Aucun dossier n’est renommé en masse. **Modifier le dossier** ouvre toujours le formulaire complet.

L’enregistrement modifie uniquement les champs `service` et `poste` du salarié existant, sans exiger de compléter le bilan d’entrée ou les autres champs administratifs. L’identifiant, les formations, évaluations, photos et bilans sont conservés. Après succès, l’application ouvre le passeport du salarié et utilise les nouvelles valeurs dans ses vues, filtres et exports. Une erreur laisse le formulaire disponible pour correction. La DCH, l’Académie et l’administration conservent leurs droits de modification ; les autres comptes consultent les informations de leur périmètre. Le contrôle serveur existant, la révision partagée et le journal s’appliquent. Aucune migration SQL n’est nécessaire.

## Grilles d’évaluation individuelle V4.12

Dans **Passeports salariés → Bilan d’entrée à compléter**, ou **Compétences & bilan d’entrée → Modifier le bilan d’entrée**, la grille permet de positionner les prérequis, compétences et aptitudes au poste. Dans **Évaluations & impact → Ouvrir**, la même saisie est disponible à l’état initial, à J0 et pour l’observation manager. Le bilan DCH restitue les grilles des étapes précédentes en consultation.

- Choisir une trame (socle du poste, aptitudes professionnelles, accueil / parcours patient, activité pratique), puis adapter ses libellés. Ajouter une trame conserve les lignes déjà saisies et ignore les libellés identiques. On peut aussi ajouter un critère personnalisé.
- Chaque critère a une famille, un niveau attendu de 1 à 4, un niveau observé de 0 à 4 ou N/O, un coefficient de 0,1 à 10, une observation / preuve et une action de progrès.
- Les épreuves peuvent être un QCM, un test de connaissances, un test pratique, une mise en situation réelle, un exercice ou un entretien structuré. Saisir intitulé / consigne, note, barème, coefficient et conditions / référence du justificatif.
- Un QCM peut être saisi en note globale ou détaillé par question : libellé, points obtenus, points possibles et réponse / correction. Avec des questions, sa note et son barème sont calculés depuis celles-ci. Si une question reste sans note, l’épreuve entière reste incomplète et est exclue de la moyenne.
- La note de compétences sur 20 est la moyenne pondérée des niveaux observés divisés par 4, multipliée par 20. Les écarts au niveau attendu sont comptés séparément. La note des épreuves sur 20 est la moyenne pondérée des ratios note / barème. Les deux notes restent séparées ; N/O est exclu, un vrai zéro est conservé. Une grille vide ne produit aucune note. Aucun seuil ne conclut automatiquement à une aptitude professionnelle.
- **Préremplir les champs vides avec la grille** reporte les faits, scores, acquis au niveau attendu et actions dans les champs libres correspondants. Les textes déjà saisis sont conservés. L’évaluateur complète son appréciation et choisit la conclusion pédagogique.
- Enregistrer le formulaire conserve la grille dans la base partagée. Les droits de chaque intervenant, les étapes verrouillées et les contrôles de révision restent appliqués. Le serveur vérifie les notes et recalcule les totaux. Le bilan d’entrée conserve ses 100 versions de grille précédentes, visibles dans son onglet ; les avis de formation utilisent l’historique existant.
- **Évaluations & impact → Exporter le suivi** ajoute la feuille **Grilles individuelles** : critères, niveaux, notes, barèmes, observations, actions et questions des QCM. L’impression du passeport inclut ces détails. Les informations individuelles restent dans la base et les exports autorisés ; aucun dossier réel n’est envoyé dans GitHub.

Limites : 100 critères, 30 épreuves par grille et 100 questions par QCM ; 4 000 caractères par champ texte. Les anciennes données sans grille restent compatibles. Aucune migration SQL ni nouvelle dépendance n’est nécessaire.

## Accès direct au bilan d’entrée

Dans la liste des passeports, **Bilan d’entrée à compléter** est cliquable. Les comptes admin, dch et academie accèdent directement au formulaire du salarié, positionné sur les champs du bilan : date, auteur, compétences, justificatifs et observations. Le bouton **Enregistrer le bilan d’entrée** conserve le bilan et revient à l’onglet **Compétences & bilan d’entrée** du même salarié.

Cet onglet propose également un bouton pour compléter ou modifier le bilan. Les comptes en consultation accèdent à l’onglet du salarié sans ouverture du formulaire de modification. Les droits d’écriture existants sont conservés.

## Photos des salariés

La V4.10 affiche la photo de chaque salarié dans la liste des passeports et dans l’en-tête de son dossier individuel. En l’absence de photo, ou si son chargement échoue, les initiales restent visibles.

- Dans **Passeports salariés**, le bouton **Photo** ouvre la gestion du portrait. Dans le dossier individuel, choisir **Ajouter une photo** ou **Modifier la photo**.
- Sélectionner une image JPG, PNG ou WebP de 3 Mo maximum et vérifier l’aperçu avant enregistrement. Une photo peut être remplacée ou retirée depuis son dossier.
- La gestion est réservée aux comptes admin, dch et academie. Les managers voient les portraits de leur équipe et les salariés leur propre portrait. La direction conserve son accès aux agrégats et ne reçoit pas les photos individuelles.
- Le serveur décode et contrôle l’image, corrige son orientation, conserve ses proportions et prépare un JPEG de 640 pixels maximum de côté. Les métadonnées de la source sont retirées. Les images animées, illisibles, trop grandes ou d’un format incohérent sont refusées.
- Les photos sont conservées dans une table privée de la base Netlify, séparément du document de passeport. Les dossiers et sauvegardes JSON contiennent uniquement leur référence et leurs métadonnées. Le téléchargement de chaque portrait contrôle les droits sur le salarié et utilise une réponse non mise en cache.
- Après remplacement, retrait ou suppression du salarié, l’ancienne référence n’est plus accessible par l’application. Les octets restent disponibles pour les versions de document et la restauration complète dans la même base. Les photos ne sont pas ajoutées au dépôt GitHub et leurs octets ne figurent pas dans un export JSON portable.

La migration additive `20261214000200_employee_photos.sql` crée `walyah_passport_v3_employee_photos`. Conserver les anciennes migrations, la base et le projet Netlify existants. Le traitement utilise `sharp`, déclaré dans les dépendances et dans `functions.external_node_modules` pour conserver ses fichiers natifs lors de la préparation Netlify. L’ajout, le remplacement et le retrait passent par une commande dédiée avec contrôle de révision et journalisation ; une opération libre sur le champ photo est refusée.

## Onglet À examiner : doublons et identités ambiguës

La V4.10 conserve automatiquement dans **À examiner** les fichiers de formation dont la vérification détecte des doublons, des salariés non identifiés, des homonymes ou d’autres anomalies. Le fichier de travail conserve toutes ses lignes afin de garder le contexte des sessions partagées ; aucun parcours de ce lot n’est créé tant que l’examen n’est pas validé. Les dossiers restent dans la base partagée après fermeture ou rechargement de l’application.

- L’onglet de navigation **À examiner** et le bouton du planning ouvrent la file partagée, réservée aux comptes admin, dch et academie. Le serveur ne retourne aucun dossier d’examen aux managers, salariés ou à la direction.
- Chaque dossier affiche le nom du fichier, les feuilles et numéros de ligne Excel, les anomalies et les données indiquées. Des filtres permettent de consulter les doublons, les identités, toutes les anomalies ou les lignes écartées. Les listes sont paginées par 100 lignes.
- **Examiner la ligne** permet de corriger les cellules ou de choisir explicitement un salarié existant. Les dates et heures Excel numériques non modifiées conservent leur type. Aucun rapprochement approximatif ou automatique ne départage les homonymes.
- Un doublon confirmé peut être **écarté du lot avec un motif** ; sa ligne et ses valeurs d’origine restent conservées dans le dossier. Corriger une autre ligne conserve également ses premières valeurs, le motif, l’auteur et la date.
- **Valider et importer le lot corrigé** relance les contrôles serveur sur les données actuelles et enregistre le lot en une transaction. Les autres salariés et les parcours existants restent protégés ; la commande ne permet pas de forcer un doublon. Une erreur ou une révision périmée conserve le dossier en attente sans inscription partielle.
- **Classer sans suite** traite un dossier sans créer de parcours. Le dossier reste dans l’historique et peut être rouvert avec un motif. Un lot déjà importé est verrouillé pour éviter une seconde inscription.
- **Exporter ce dossier Excel** fournit les feuilles de travail (sans les lignes écartées), une feuille **À examiner** contenant toutes les lignes et les motifs, une feuille **Origine** pour les valeurs reçues, et l’historique des décisions.

Le stockage ajoute la collection documentaire `importReviews` dans la base existante, sans nouvelle migration SQL. Les anciennes sauvegardes sont normalisées avec une file vide. Les modifications de la file utilisent une commande dédiée, contrôlée en rôle et en révision, journalisée et couverte par les versions de document. Les fichiers de travail et les noms de salariés ne sont pas ajoutés au dépôt GitHub. Limites : 2 Mo de données par fichier de travail, 100 dossiers et 8 Mo cumulés dans la file ; les limites XLSX existantes restent applicables. Une conservation refusée n’est jamais présentée comme réussie.

## Import simple de plusieurs salariés et de formations distinctes

La V4.10 ajoute un format **une seule feuille Formations**. Une ligne associe un salarié à une séance : un même fichier peut contenir plusieurs salariés, plusieurs formations et plusieurs dates. Un salarié n’est inscrit qu’aux formations indiquées sur ses lignes. Les données sont enregistrées directement dans la base de l’application après vérification et confirmation. GitHub contient uniquement le code et les modèles vierges.

- Télécharger **Modele_import_multiformations_CDL.xlsx** depuis **Planning & calendrier → Importer un groupe**. Les feuilles Aide et Exemples expliquent le format ; les exemples fictifs ne sont pas importés automatiquement.
- Identifier un salarié existant par matricule (recommandé, format Texte), email unique, ou nom et prénom exacts. Les homonymes et informations contradictoires bloquent l’import. Aucun salarié n’est créé ou deviné.
- Indiquer le code de formation ou un intitulé. Un intitulé exact et unique du catalogue retrouve son code ; une formation hors catalogue est créée avec ses éléments pédagogiques à compléter.
- Renseigner date, horaires, formateur, lieu, modalité et statut. Une formation réalisée exige une référence de justificatif. Les formations internes et externes peuvent être mélangées ; pour une formation externe, indiquer son organisme et éventuellement le nom du certificat à joindre ensuite.
- La référence de session est facultative pour une séance unique : le regroupement est calculé depuis la formation, les horaires, le formateur et le lieu. Pour plusieurs journées, renseigner une référence commune et une ligne pour chaque salarié et chaque séance. Les présences sont conservées séparément pour chaque jour.
- Le récapitulatif affiche les sessions, les inscriptions et les associations salarié/formation avant confirmation. Les fichiers avec anomalies sont conservés dans À examiner. Les corrections ou exclusions explicites sont réalisées avant validation du lot ; les dossiers existants restent conservés.
- L’écriture du lot est atomique et contrôlée côté serveur. Une révision périmée ou une erreur refuse tout le lot. L’import est réservé aux rôles admin, dch et academie.
- Limites : XLSX de 10 Mo, 2 000 lignes, 200 sessions et 2 000 inscriptions. Le format antérieur Sessions + Participants reste accepté. Si plusieurs formats sont remplis dans un classeur, le fichier est refusé pour éviter une sélection implicite.

## Import et export groupés, formations externes et certificats originaux

Depuis **Planning & calendrier**, choisir **Importer un groupe** ou **Export groupé**. L’import collectif est également disponible au-dessus des passeports salariés. Les exports d’une session sont accessibles dans sa fenêtre de présence.

Le modèle **Modele_import_formations_groupees_CDL.xlsx** se télécharge depuis l’assistant d’import. Il comprend deux feuilles de données : **Sessions** (une ligne par séance) et **Participants** (une ligne par salarié et par session). Les feuilles **Aide**, **Exemple Sessions** et **Exemple Participants** expliquent chaque colonne ; les exemples sont fictifs et ne sont pas importés automatiquement.

- La même `reference_session` relie toutes les séances et tous les participants. Les données communes doivent être identiques entre les séances d’un même groupe.
- Le matricule rapproche un salarié existant. Aucun compte ou nouveau salarié n’est créé par cet import. Conserver le format Texte pour les matricules avec des zéros initiaux.
- Renseigner le code du catalogue, ou un intitulé hors catalogue. Les dates acceptent AAAA-MM-JJ et JJ/MM/AAAA ; les horaires utilisent HH:MM. Les dates et heures Excel sont reconnues.
- Statuts : Réalisée, Planifiée ou Confirmée. Un justificatif est obligatoire pour une formation réalisée. Aucune présence effective n’est acceptée avant réalisation.
- La présence d’une ligne Participant s’applique à toutes les séances du groupe. Si elle varie selon les journées, importer À renseigner puis compléter chaque séance dans l’application.
- Pour une formation externe, renseigner `formation_externe = Oui` et `organisme_externe`. Le champ `certificat_fichier` est le nom du fichier original à joindre ensuite ; il ne téléverse pas le document.
- Limites : 10 Mo par classeur XLSX, 2 000 lignes par feuille, 200 sessions et 2 000 inscriptions par import. Les doublons et erreurs sont présentés avant confirmation. Les sessions et inscriptions sont enregistrées ensemble dans une transaction ; un échec ne laisse pas une importation partielle.

Le **bilan Excel du groupe** comporte Sessions, Participants et Présences, avec tous les salariés du périmètre autorisé, les heures effectivement présentes, les évaluations disponibles et les noms de certificats joints. Les présences différentes selon les jours restent explicites dans Présences.

Les **attestations internes PDF groupées** rassemblent les participants dont la présence complète est confirmée. L’utilisateur choisit le signataire et utilise l’impression / enregistrement PDF du navigateur. Chaque attestation commence sur une nouvelle page.

Les **formations externes** se distinguent par l’organisme. Le certificat original peut être joint depuis le bloc de formation ou en groupe depuis la session. Pour l’ajout en groupe, les noms de fichiers correspondent au champ certificat_fichier, ou à matricule.pdf / matricule.png / matricule.jpg. Chaque certificat est enregistré séparément, avec un compte rendu des succès et échecs. Un fichier collectif peut être référencé par plusieurs salariés.

Les fichiers externes acceptés sont PDF, PNG et JPEG, de 3 Mo maximum. Ils sont stockés dans une table protégée de la base, séparément du document de passeport ; leurs octets ne sont pas retournés lors du chargement général des dossiers. Leur téléchargement vérifie le rôle et le périmètre du salarié. La direction ne reçoit pas les documents nominatifs.

Les certificats originaux d’une session peuvent être **assemblés dans un PDF** ou **exportés en ZIP**. Un même fichier collectif identique est exporté une seule fois. Le PDF groupé sert à consulter les pages ensemble ; le ZIP conserve les octets des fichiers d’origine. Un document non assemblable, notamment un PDF protégé, est signalé avec son nom et reste téléchargeable dans les originaux. Les exports sont limités à 100 Mo.

Une nouvelle migration additive crée `walyah_passport_v3_certificates`. Les fichiers restent dans la base du projet Netlify existant et ne doivent jamais être ajoutés au dépôt GitHub. Un remplacement conserve la version précédente ; un salarié supprimé ne donne plus accès à ses fichiers, tandis qu’une restauration complète peut rétablir les références. Les présences et les évaluations ne sont pas déduites automatiquement du dépôt d’un certificat.

## Formations antérieures au passeport et demandes saisies après coup

La rubrique **Passeports salariés** et chaque passeport individuel proposent **Ajouter une formation réalisée** aux comptes administrateur, DCH et Académie. Ce formulaire enregistre une formation déjà effectuée, même avant l’ouverture du passeport ou avant l’embauche actuelle.

- Sélectionner une formation du catalogue ou renseigner un intitulé hors catalogue. Un module historique est alors ajouté, sans inventer les objectifs ou évaluations absents de l’archive.
- Renseigner les dates et horaires réels de chaque séance, le formateur ou organisme, le lieu, la modalité et une référence de preuve : liste de présence, attestation ou registre, par exemple. La preuve est une référence textuelle, pas une pièce jointe téléversée.
- Sélectionner un ou plusieurs salariés. La saisie crée une session réalisée et un dossier par participant. Une même formation aux mêmes dates ne peut pas être reprise deux fois pour le même salarié.
- Cocher la présence complète uniquement si la source l’atteste. Sinon les présences restent à confirmer et aucune attestation n’est proposée.
- Les évaluations ne sont pas créées automatiquement. Une présence historique ne vaut pas compétence acquise. Les dossiers historiques sans J0 ne sont pas ajoutés aux actions J0 à traiter ; ils restent visibles dans l’historique, les heures et les formations réalisées lorsque la présence complète est confirmée.

La date réelle de réalisation et la date de saisie sont conservées séparément. Les formations sont identifiées par **Formation réalisée · reprise historique**, leur source est consultable et les exports Excel/PDF reprennent leurs dates.

Une demande de formation peut également être créée avec sa **date réelle de demande**, passée ou du jour, et sa date cible souhaitée. Le serveur conserve l’horodatage réel d’enregistrement au lieu d’écraser la date de demande par la date du jour.

Chaque bloc de demande comporte **Modifier la demande** pour les comptes habilités. Le manager consulte les demandes de son équipe. L’administration, la DCH et l’Académie peuvent modifier les demandes dans leur périmètre. Les corrections de date de demande ou de date cible exigent un motif, et leur avant/après est enregistré avec l’auteur et la date réelle de correction.

Le bouton **Corriger les dates** permet aux comptes administrateur, DCH et Académie d’ajuster les dates d’une session, y compris lorsqu’elle possède des évaluations. Les horaires, participants, présences et appréciations sont conservés. La modification concerne toute la session partagée. Le serveur vérifie les conflits de planning, les dates futures d’une session réalisée et la chronologie de l’état initial, de J0 et du suivi terrain. Une correction incompatible est refusée sans écriture partielle. Les dates antérieures et le motif sont consultables dans l’historique du bloc de formation.

## Supprimer des employés et leurs dossiers

La DCH et l’administrateur peuvent supprimer un salarié depuis sa ligne dans la liste ou depuis son passeport individuel. Ils peuvent également cocher plusieurs salariés puis choisir **Supprimer la sélection**.

Le bouton **Tout sélectionner** coche uniquement les résultats du filtre et de la recherche actifs. Pour supprimer un service complet : filtrer ce service, tout sélectionner, puis supprimer la sélection. Changer de filtre retire de la sélection les salariés qui ne sont plus affichés.

Une seule fenêtre de confirmation récapitule le nombre de salariés, de parcours de formation, de bilans PMS et d’archives concernés. La suppression retire ces dossiers et les notifications qui pointent vers eux. Les sessions partagées, le catalogue, les messages et les dossiers des autres salariés sont conservés.

Les contrôles de rôle et le calcul des dossiers associés sont effectués côté serveur. La suppression d’une sélection est atomique : tous les dossiers sélectionnés sont retirés dans la même transaction, ou aucune suppression n’est appliquée. Une révision périmée ou un identifiant absent provoque un refus sans suppression partielle.

Le journal conserve l’auteur et les identifiants supprimés. Comme pour les autres écritures, la version précédente du document est conservée dans l’historique de base. Il n’y a pas de corbeille individuelle dans l’interface. Les sauvegardes et l’opération de restauration complète administrateur restent disponibles.

Les comptes managers, formateurs, direction et collaborateurs ne peuvent pas supprimer les employés. La suppression directe d’un bilan PMS isolé reste bloquée ; ses données sont retirées lorsque son salarié est supprimé.

## Rubrique PMS

Depuis V4.49, le profil Académie super administrateur dispose d’une entrée PMS · Performance au premier niveau de la navigation et d’un accès direct sur le tableau de bord général. Le rôle Identity `formateur` (rôle effectif `academie`) reste pédagogique, sans accès aux bilans PMS. Les périmètres du manager, de la DCH, de la direction et du salarié restent inchangés.

Accès depuis l’accueil, la navigation secondaire et chaque passeport individuel. Un bilan correspond à un collaborateur et une période. Une même combinaison salarié / début / fin ne peut être créée deux fois.

- Indicateurs personnalisés regroupés en assiduité, qualité, productivité, parcours patient, conformité et objectifs.
- Pour chaque indicateur : taux initial facultatif, cible, taux mesuré, poids, source de la mesure, action de progrès, échéance et formation du passeport liée à l’action.
- Les valeurs sont des **taux de réussite ou de conformité**, entre 0 et 100. Une valeur plus élevée traduit un meilleur résultat. Exemple : taux de dossiers conformes, taux de présences, taux de prises en charge dans le délai attendu. Transformer un délai brut ou un nombre d’incidents en taux de respect de l’objectif avant saisie.
- Les cibles et les poids sont définis pour chaque bilan. Aucun seuil de classement des salariés n’est imposé.
- Création et modification du brouillon par la DCH ou l’administration. Une mesure renseignée exige une source. Les périodes futures permettent de préparer les objectifs, sans résultat mesuré.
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

**Score global** = score PMS × (100 − poids formation) / 100 + indice formation × poids formation / 100. Le poids formation est laissé vide à la création : la DCH et l’administration le définissent. Sans pondération, les deux indices restent séparés. Une composante requise absente laisse le score global non calculé. Un poids de 0 utilise uniquement le PMS ; un poids de 100 utilise uniquement l’indice formation.

## Accès

| Rôle Identity | Accès PMS |
| --- | --- |
| admin | Tous les bilans ; administration et validation tracées. |
| dch | Tous les bilans ; saisie, validation et réouverture. |
| manager | Consultation des seuls salariés de son périmètre. |
| collaborateur | Consultation de ses propres bilans validés. |
| direction | Agrégats des bilans validés, sans dossiers individuels, preuves ou commentaires. |
| academie | Super administration, gestion du PMS, du registre et du reporting. |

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
5. Vérifier la compilation `walyah-passeport-formation@4.36.0` et `V4.36 : dist reconstruit depuis web/`. Le build recrée `dist` depuis les sources en mode serveur.
6. Après déploiement, vérifier la présence du lien PMS, créer un brouillon de contrôle, vérifier le périmètre d’un manager et le circuit de validation DCH.

Le ZIP est un projet complet, pas un simple site statique à déposer dans Netlify Drop : les fonctions serveur et les dépendances doivent être construites.

**État de préparation :** version complète V4.10, avec import multiformations sur une feuille et reprise des fonctions historiques, PMS, exports groupés et certificats externes. Compilation et 97 tests réussis localement. Publication prévue dans yohann241-sys/passeport-formation, branche main, depuis la connexion autorisée du propriétaire. Le statut final de publication est indiqué dans le message de livraison ; aucun certificat réel n’a été manipulé pendant les tests.

## Développement et validation

```sh
npm ci
npm run build
npm run check
```

97 tests vérifient le décodage et l’orientation des portraits, le stockage privé, les droits d’accès, le remplacement/retrait et la restauration des photos, leur affichage, la conservation automatique pour examen, les corrections et exclusions motivées, la confidentialité de la file, le cycle API persistant et l’import après examen, les associations salarié/formation, les identités ambiguës, les séances multiples et présences distinctes, les références stables, les limites et doublons, l’enregistrement API persistant et le rejet atomique, la reconstruction du build, les transactions PostgreSQL locales via PGlite, les conflits de révision, les évaluations existantes, l’import, les messages, les permissions, les calculs PMS, le circuit de validation, les scores figés, l’historique, les anciennes sauvegardes, le rendu JavaScript des nouvelles vues, la suppression des dossiers associés, les droits de suppression, la conservation des sessions partagées et la restauration après suppression.

La vérification des vues PMS utilise un DOM minimal pour tester le code de rendu. Une validation visuelle dans un navigateur et un essai Identity sur le site déployé restent à effectuer ; les tests de rendu utilisent un DOM minimal. Ces tests ne constituent pas une validation de production.

Version 4.11.0 · 14 décembre 2026.

## V4.24 — Notifications et synchronisation des salariés

- La cloche actualise les notifications partagées à intervalle de 30 secondes, au retour sur l’application et sans écraser les formulaires en cours. Les notifications sont classées par thématique, filtrables et ouvrent le dossier, la formation, l’évaluation ou la session concernée. Les lectures sont enregistrées individuellement, y compris pour les comptes en lecture seule.
- Les échéances J+30 et de contrôle d’action corrective sont calculées à partir des dossiers existants. Les imports partiels et les événements des dossiers sont signalés dans les périmètres autorisés.
- Depuis « Importer des salariés », charger une liste Excel ou CSV et associer les colonnes. Le matricule fiable est la clé de rapprochement, les nouveaux profils requièrent également nom et prénom. Les champs présents actualisent les fiches existantes sans supprimer les données non fournies. Les lignes ambiguës sont conservées dans « À examiner ». Les comptes de connexion ne sont pas créés par l’import.
- Aucun fichier externe n’est surveillé automatiquement : les nouvelles versions sont chargées depuis l’application. La synchronisation se fait côté serveur sans migration ni import de données réelles lors du déploiement.


## V4.25 — Passeport de formation, pilotage opérationnel et développement des compétences

- Tableau de bord général avec raccourcis de saisie, période hebdomadaire, indicateurs réels et accès au tableau de bord historique des formations.
- Observations terrain : rondes quotidiennes, grilles métier (modèles adaptables via création de grilles personnalisées), diagnostics et lien optionnel vers un dossier de formation.
- Registre des dysfonctionnements : origine rattachée, gravité, analyse des causes, responsable, échéances et preuves. Clôture contrôlée par vérification de toutes les actions associées. L'Académie peut rouvrir un dossier.
- Expérience patient : saisie manuelle de synthèses anonymisées Facebook, Instagram, Google Business, WhatsApp et autres canaux. Import Excel/CSV guidé avec modèle, contrôle et dédoublonnage exact. Aucune collecte automatique de comptes externes et aucune donnée brute de patient importée par défaut.
- Mini-plan hebdomadaire, microformations, annuaire des formateurs et rattachement aux sessions et aux passeports existants. Une activité déclarée réalisée ne prouve pas une présence individuelle : seules les sessions du registre et leurs présences alimentent les heures et personnes formées.
- J+7 : suivi individuel (date réelle, application, observation et action complémentaire), calculé depuis la dernière séance des formations réalisées avec présence complète ; accès au protocole initial, J0 et J+30 conservé.
- Reporting Direction : synthèse hebdomadaire agrégée et non nominative, génération Excel et impression PDF, envoi explicite dans la messagerie interne et historique sauvegardé. Les données de pilotage brutes restent accessibles uniquement à l'Académie super administrateur, comme le reporting privé antérieur.
- Alertes thématiques et cliquables, rappels des échéances des actions et J+7, lectures persistantes. Les données existantes, le contrôle des droits par service et la lecture seule des managers et de la Direction sont conservés.
- Registres opérationnels persistés dans academyData.operations du document partagé. Pas de nouvelle migration ni de données de démonstration injectées en production.


## V4.26 — Faits individuels et saisie terrain rapide

- Dans une ronde, ajouter jusqu'à 30 faits individuels datés (heure facultative), chacun rattaché explicitement à un salarié, avec catégorie et constat factuel. Recherche locale par nom, prénom, matricule, métier ou service, tolérance aux accents et aux petites fautes ; confirmation manuelle obligatoire.
- Service à sélectionner, métiers/équipes issus des salariés du service, option de saisie manuelle du métier et recherche élargie à tous les services si nécessaire.
- Objets d'anomalie prédéfinis et saisie manuelle si aucun ne correspond.
- Retour patient : sélection facultative du salarié concerné, sans conclure à une faute ; la synthèse ne doit contenir aucune donnée identifiable du patient.
- Onglet « Observations terrain » dans le passeport, réservé à l'Académie, avec liens vers les faits et retours d'origine. Suppression d'un salarié : retrait des faits rattachés et rupture de son lien avec les retours patients dans la base active. Les rapports Direction restent agrégés.
- Afficher/masquer le mot de passe saisi sur les formulaires de connexion et de définition du nouveau mot de passe. Aucun mot de passe enregistré ni récupéré depuis Netlify Identity.

## V4.27 — Anomalies individuelles et expérience patient IRL

- Rattachement facultatif d’une anomalie à un salarié, recherche nominative et accès depuis son passeport (Académie uniquement).
- Responsable du traitement : manager référencé du service, service responsable, ou saisie manuelle, sans modification des droits.
- Création d’une anomalie depuis un fait individuel ou un retour patient avec préremplissage de l’identité, à confirmer.
- Canal IRL (en présentiel) dans les retours patients, filtres, imports, exports et indicateurs.

## V4.28 — Entretiens avec les responsables d’unité

- Questionnaire standard de huit questions, date, service, responsable(s), durée facultative, décisions et suites. Les fiches incomplètes restent modifiables.
- Couverture hebdomadaire par service observé, rappels thématiques et accès direct, export Excel de la semaine.
- Création manuelle confirmée de suites liées aux réponses : anomalies, microformations, retours patients, formateurs internes.
- Les réponses nominatives restent privées à l’Académie. Le reporting Direction transmet uniquement les indicateurs agrégés et une synthèse non nominative validée.

## V4.29 — Rondes quotidiennes multiservices

- Un rapport par ronde : jusqu’à 60 points, chacun avec service, métier, acteurs multiples, nature, constat, action, état de suivi, échéance et grille facultative.
- Sauvegarde en cours sans créer un doublon ; clôture explicite ; nouvelle ronde distincte même date.
- Rapport unique imprimable/PDF et classeur Excel, points regroupés dans le registre.
- Les passeports individuels, filtres de services, entretiens hebdomadaires et indicateurs utilisent les points des rondes clôturées. Les fiches anciennes gardent leur format.
- Les anomalies peuvent être liées à un point identifié, uniquement à la demande de l’Académie. Rappels privés des rondes en cours.

## V4.30 — Référentiel officiel RH

Le modèle salarié contient dix colonnes : matricule, nom, prénom, civilité, date de naissance, type de contrat, date d’entrée, date de fin, poste et département/service RH. L’assistant détecte l’en-tête même après un titre et reconnaît les libellés du fichier RH. En mode officiel, le matricule unique est la référence : un écart de nom/prénom est une correction, pas une création. Le département RH est distinct de l’unité opérationnelle, préservée sur les dossiers existants. Les nouveaux passeports prennent initialement le département RH comme unité, ajustable ensuite. Les anomalies et doublons sont isolés pour examen manuel. Les lignes absentes du fichier ne sont jamais supprimées. Les informations RH sensibles restent réservées aux rôles de gestion et au collaborateur concerné. Aucun fichier nominatif ne doit être placé dans le dépôt Git.

## V4.31 — Invitations depuis l’Académie

Dans Administration → Utilisateurs et droits → Nouvel utilisateur, recherchez un salarié par nom ou matricule ou saisissez une identité externe. Choisissez l’adresse professionnelle, le profil, et les services pour un manager. Les droits sont contrôlés sur le serveur avant la demande d’invitation Netlify Identity. Le compte invité est rattaché à la fiche sélectionnée par son adresse (une adresse déjà présente sur une autre fiche est refusée). Le destinataire choisit son mot de passe dans le lien Netlify ; aucun mot de passe ni jeton n’est enregistré ou affiché dans le Passeport. Les comptes sont distingués selon leur état Identity, et les invitations apparaissent dans l’historique des droits. Une invitation réussie côté Identity mais non confirmée par le Passeport doit être vérifiée via Actualiser et Gérer les droits avant une nouvelle tentative ; le compte n’est jamais automatiquement supprimé.

## V4.32 — Saisie guidée des fiches

- Formateurs : listes de spécialités et de services enrichies des métiers et fiches existants, avec saisie libre « Autre ». Les anciens intitulés et organismes externes sont conservés.
- Validation commune : les champs HTML invalides et les erreurs métier identifiables sont signalés dans la fiche, avec un résumé cliquable, un message au champ et le retour au premier champ concerné. Les erreurs générales restent visibles sans désigner arbitrairement un champ.

## V4.33 — Effacement personnel des notifications

- Les notifications peuvent être effacées une à une, par sélection (filtres et thématique) ou toutes à la fois. Les effacements sont persistants par compte, y compris les rappels automatiques à échéance identique. Ils ne modifient ni les dossiers sources ni les notifications des autres comptes.

## V4.34 — Intervenants externes dans l’expérience patient

Une personne absente du personnel peut être saisie manuellement (nom et prénom, fonction, société ou organisme). Cette identité est réservée au retour patient et à l’Académie, visible dans la fiche, la recherche et l’export Excel privé. Elle ne crée aucun passeport individuel et ne figure pas dans le reporting Direction.

## V4.35 — Activités de formation multi-modules

Une activité regroupe jusqu’à 30 modules du catalogue ou intitulés libres. Chaque module référencé peut être rattaché à une session distincte. Un intitulé libre peut être ajouté au catalogue depuis la fiche, en conservant la saisie en cours et en complétant le référentiel. Les anciennes activités à module unique restent compatibles. Les indicateurs comptent l’activité une seule fois et les heures et présences réelles proviennent des sessions.

## V4.36 — Objectifs pédagogiques et émargement des activités

Chaque activité distingue le public cible, l’objectif général, les objectifs pédagogiques spécifiques et comportementaux. Les anciens objectifs sont conservés ; les modules complémentaires peuvent également être complétés. Les activités disposent d’une feuille nominative privée, avec collaborateurs recherchés dans la base, invités externes, absences et signatures manuscrites horodatées. Une nouvelle activité ne peut être déclarée réalisée sans une feuille complète ou les feuilles de toutes ses sessions liées complètes. Les activités historiques déjà réalisées restent consultables et peuvent être régularisées. Les signatures sont conservées dans la table d’encre existante et le contexte de la feuille est protégé après la première signature.

### V4.37 — Planification multimodules et participants saisis manuellement
Une planification crée, en une seule sauvegarde, des sessions liées par une référence commune : chaque module a ses propres horaires, présences et évaluations. Les salariés sélectionnés sont inscrits aux modules dans leur passeport. Les participants saisis manuellement (nom, prénom, service/organisme, matricule facultatif) sont inscrits aux feuilles d’émargement sans générer de dossier RH incomplet. Le registre et le bilan Excel incluent ces participants ; les attestations individuelles restent liées aux passeports. Les horaires des modules ne peuvent pas se chevaucher. Les signatures manuelles sont conservées dans le registre sécurisé.

### V4.38 — Programme de la journée et attestations multimodules
Le clic sur une date occupée affiche toutes les sessions accessibles du jour, les créneaux, les échéances et l’accès à la planification. Depuis ce programme ou les attestations, une seule attestation quotidienne par participant regroupe les modules et durées dont la présence est confirmée dans les sessions réalisées ; les créneaux hors de la journée et non confirmés sont exclus. Les sessions sur plusieurs jours et les participations partielles sont explicites. L’édition groupée génère une attestation par participant, avec un aperçu et une impression PDF. Les personnes manuelles sont regroupées par leur identifiant stable, sans rapprochement nominatif arbitraire. Les attestations propres à chaque module restent disponibles.

### V4.39 — Correction du registre d’émargement
L’Académie peut modifier un statut de présence, invalider une signature pour la refaire, retirer ou réintégrer un participant d’une séance, réinitialiser une feuille ou retirer un créneau erroné. Une séance unique retirée devient annulée ; une séance d’une session multijours est retirée de son planning. Les dossiers RH et les passeports ne sont pas supprimés. Les évaluations J0 et reprises historiques dépendantes sont protégées. Les réunions peuvent être retirées du registre, les activités peuvent voir leur liste directe vidée sans supprimer leurs sessions liées. Chaque correction exige un motif et conserve le contenu antérieur et les signatures privées dans Administration > Archives. Les participants retirés ne figurent plus sur les feuilles d’émargement actives ni sur les attestations pour le créneau concerné.

#### V4.40 — inscriptions concurrentes et attestations hors passeport
- Les autres formations du jour sont signalées sans bloquer l’inscription. En cas de chevauchement d'horaires (ou de répétition d'un module actif), l'Académie confirme explicitement la nouvelle inscription. La dérogation de planning est limitée au salarié et aux créneaux concernés ; les doublons d'une même session et les chevauchements d'une même planification multi-modules restent protégés.
- Les participants saisis manuellement et présents à toutes les séances réalisées figurent dans les attestations individuelles et PDF groupées, sans fiche RH ni matricule obligatoire. Les attestations quotidiennes conservent la règle de présence effective et évitent les doubles comptes horaires. Un participant hors passeport déjà inscrit le même jour peut être repris par son identifiant, sans rapprochement automatique des homonymes. Les certificats originaux externes restent distincts.

#### V4.41 — modules hors catalogue dans la planification
- Chaque ligne de module de formation propose « Autre module / formation — saisie manuelle ». Le titre et les horaires suffisent ; public cible et objectifs peuvent être complétés immédiatement ou ultérieurement.
- Un code interne HC référencé dans la catégorie Hors catalogue est créé dans la même transaction que les sessions et les inscriptions. Il est réutilisable et n'altère pas les 27 modules officiels ni les compétences validées. Le référentiel pédagogique reste à compléter.
- Les modules libres et les modules du catalogue peuvent partager une planification. Tous bénéficient des mêmes feuilles d’émargement, passeports, exports et attestations individuelles ou quotidiennes. Dans l'activité de formation, un module libre peut directement être planifié et lié à sa fiche.

#### V4.42 — annulation d’un module individuel
Dans le passeport individuel, l'Académie super administratrice peut annuler une attribution erronée avec un motif obligatoire. Le parcours, les évaluations et les présences associées quittent les listes actives ; les preuves, signatures et certificats externes restent dans l'historique privé « Historique & décisions ». Les sessions et les autres participants ne sont pas modifiés. Les rattachements à un bilan PMS ou à un cycle ultérieur sont protégés afin d'éviter une modification indirecte de ces dossiers.


## V4.52 — Cycle de performance et développement

Les nouveaux bilans PMS séparent l’atteinte des objectifs, les aptitudes observées et les trois valeurs CDL (Transparence, Excellence clinique, Expérience patient). Les grilles sont issues du référentiel opérationnel par service. Une preuve factuelle ou un motif N/O est requis pour chaque critère avant soumission. L’indice de transfert des formations demeure distinct, sans note globale automatique pour les nouveaux cycles.

- Managers : saisie et soumission des nouveaux cycles pour les collaborateurs de leur seul périmètre. Le reste du Passeport demeure en consultation.
- DCH et super-administration : calibration et validation du positionnement professionnel. Une aptitude prioritaire insuffisante impose un plan de développement ; les preuves insuffisantes imposent un positionnement non concluant.
- Plans : action, responsable, échéance, formation existante associée, souhaits de développement. Les contrôles J0 et J+30 restent dans le parcours de formation.
- Direction : agrégats validés sans appréciations nominatives. Les anciens bilans, leur formule et leurs snapshots restent inchangés.

La revue ne vaut ni habilitation professionnelle ni décision RH automatique. Pour le déploiement : npm ci, npm run build puis npm run check. Le dossier dist est reconstruit par Netlify.
