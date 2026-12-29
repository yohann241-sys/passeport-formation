// V4.53 — référentiel terrain. Les libellés sont des comportements vérifiables,
// jamais des diagnostics cliniques. ! = point de vigilance à traiter prioritairement
// si écart confirmé, indépendamment de la gravité à qualifier par le responsable.
const parse=(group,rows)=>rows.trim().split('\n').map(raw=>{
 const critical=raw.startsWith('!');return {group,label:critical?raw.slice(1):raw,critical};
});
const section=(group,rows)=>parse(group,rows);
export const COMMON_OBSERVATION_DETAILS=[
 ...section('Assiduité et posture',`
Prend son poste à l’heure prévue et signale tout retard au responsable
Reste disponible à son poste ou organise un relais avant de le quitter
Porte une tenue propre et adaptée au poste avec identification conforme
Adopte une posture professionnelle, active et attentive
Réserve le téléphone personnel aux moments et espaces autorisés`),
 ...section('Communication et parcours patient',`
Salue et accueille avec courtoisie, sourire adapté et regard attentif
Écoute sans interrompre et reformule la demande si nécessaire
Communique avec empathie, sans jugement ni familiarité déplacée
Vérifie les informations avant de les communiquer ou sollicite le bon interlocuteur
Explique la prochaine étape et les délais connus sans promesse non vérifiée
Respecte l’intimité, la dignité et les besoins particuliers des personnes`),
 ...section('Hygiène, sécurité et confidentialité',`
Maintient le poste propre, ordonné et dépourvu d’obstacles
!Applique les consignes d’hygiène et de protection propres à son activité
!Respecte les accès réservés et protège les informations confidentielles
!Sécurise ses identifiants, écrans et documents sur les outils autorisés
Respecte les effets personnels d’autrui et signale une situation suspecte sans accusation`),
 ...section('Rigueur et travail en équipe',`
Consulte les consignes en vigueur en cas de doute et respecte son périmètre
Trace les opérations attendues de manière lisible, exacte et au bon moment
!Signale les anomalies, risques ou situations hors de son habilitation au référent
Transmet les informations utiles au bon interlocuteur et vérifie le relais
Accepte les retours factuels, applique les corrections convenues et en rend compte`)
];
const tech=(...groups)=>groups.flatMap(([name,rows])=>section(name,rows));
export const TECHNICAL_OBSERVATION_DETAILS={
'accueil':tech(
 ['Accueil et orientation',`
Identifie le motif de venue par des questions courtes et adaptées
Vérifie le lieu de consultation ou d’examen avant d’orienter
Repère les personnes nécessitant une aide à la mobilité et sollicite le relais
Accompagne ou indique précisément le trajet jusqu’au service
Oriente les situations dépassant son rôle vers le professionnel habilité
Vérifie que le patient a compris l’orientation donnée`],
 ['Organisation du flux',`
Consulte le planning actualisé avant d’annoncer un créneau
Utilise la file d’attente selon les règles CDL et respecte l’ordre prévu
Informe spontanément des retards connus et propose le relais approprié
Vérifie les modifications ou annulations auprès du service concerné
Anticipe la saturation et alerte le responsable
Maintient les supports d’information et l’espace d’accueil accessibles`],
 ['Relation et coordination',`
Préserve la discrétion lors des échanges au comptoir
Traite les demandes d’assurance ou de tarifs sans improviser
Désamorce les tensions par l’écoute et le relais sans confrontation
Enregistre ou transmet les réclamations par le circuit prévu
Clôture l’échange en récapitulant la prochaine étape
Coordonne avec facturation, sécurité ou secrétariat les dossiers bloqués`]),
'admissions-facturation':tech(
 ['Identité et assurance',`
!Vérifie la concordance de l’identité selon la procédure avant création ou sélection du dossier
Recherche un dossier existant avant toute création pour éviter un doublon
Vérifie la validité de la couverture et les conditions de prise en charge
Contrôle les pièces requises, signatures et concordance des documents
Repère un bon d’assurance incomplet et le fait traiter selon le circuit
Explique les pièces manquantes et les alternatives autorisées sans garantie non vérifiée`],
 ['Saisie, tarifs et paiement',`
!Vérifie la concordance de la prestation avec la prescription ou demande validée
Applique le tarif validé et explique le reste à charge avant encaissement
Contrôle quantités, doublons, remises et exonérations autorisées
Enregistre le règlement dans l’outil et remet le justificatif correspondant
Sécurise la caisse et rapproche les montants selon les consignes
Trace toute annulation, correction ou remboursement autorisé`],
 ['Clôture et qualité du dossier',`
Vérifie la complétude du dossier avant transmission
Informe le patient des étapes administratives restantes
Transmet les rejets et anomalies aux interlocuteurs habilités
Suit les dossiers en attente et relance dans les délais convenus
Protège les documents d’assurance et évite l’exposition des montants
Vérifie la prise en charge effective du dossier par le service suivant`]),
'call-center':tech(
 ['Conduite de l’appel',`
Décroche et se présente selon la formule d’accueil CDL
Identifie le motif et confirme les coordonnées utiles
Reformule la demande avant de proposer une réponse
Adapte le débit, le ton et le vocabulaire à l’interlocuteur
Ne divulgue pas d’information confidentielle sans vérification autorisée
!Transmet immédiatement une demande nécessitant un avis clinique au relais habilité`],
 ['Rendez-vous et information',`
Consulte les créneaux réellement disponibles dans l’outil
Vérifie le service, le praticien et le type de rendez-vous
Communique les consignes validées de préparation sans avis médical improvisé
Confirme date, heure, localisation, documents et modalités connues
Enregistre toute modification ou annulation et informe les parties concernées
Suit les demandes de rappel ou de confirmation restées ouvertes`],
 ['Traçabilité et situations difficiles',`
Enregistre le motif et la suite de l’appel dans l’outil prévu
Distingue information vérifiée et information à confirmer
Gère les appels difficiles sans interrompre ni répondre agressivement
Transmet la réclamation ou le dysfonctionnement au responsable
Respecte les consignes de transfert et vérifie la disponibilité du relais
Clôture par un récapitulatif clair et une formule professionnelle`]),
'soins':tech(
 ['Préparation et sécurisation',`
!Contrôle l’identité du patient selon la procédure avant le soin
Vérifie la prescription, les consignes et son habilitation avant exécution
!Signale une discordance ou un doute avant de poursuivre
Prépare le matériel requis et vérifie sa disponibilité et son état
!Applique les vérifications associées aux médicaments et dispositifs selon protocole
Explique le soin et respecte l’intimité du patient`],
 ['Exécution et surveillance',`
Réalise les gestes dans son périmètre selon les protocoles validés
!Applique les précautions adaptées au soin et au risque identifié
Trace les soins, mesures et surveillances dans le dossier au moment prévu
!Transmet les changements préoccupants au professionnel habilité sans délai
Vérifie le confort, la disponibilité des aides et les consignes de sécurité
Respecte le circuit des déchets et du matériel utilisé`],
 ['Continuité et coordination',`
Réalise une transmission structurée au changement d’équipe
Identifie les tâches non réalisées ou soins restant à effectuer
Coordonne les demandes avec laboratoire, imagerie ou autres unités
Vérifie les consignes de transfert et transmet les éléments requis
Informe le patient des suites dans son périmètre de compétence
Documente les incidents, écarts ou difficultés et le relais réalisé`]),
'laboratoire':tech(
 ['Phase pré-analytique',`
!Contrôle la concordance identité, prescription et identifiants du prélèvement
Vérifie la complétude de la demande et le circuit de réception
Trace l’heure et les conditions de réception selon procédure
!Applique les critères d’acceptation ou rejet des échantillons validés
Isole les échantillons non conformes selon les consignes et trace la décision
Vérifie les conditions et délais de stockage ou acheminement autorisés`],
 ['Phase analytique et qualité',`
Vérifie les réactifs, lots, péremptions et conditions de conservation
Vérifie les contrôles et l’état des équipements avant utilisation
!Documente les contrôles qualité et traite les écarts avant validation selon procédure
Respecte la méthode validée et les habilitations attribuées
Trace les maintenances, vérifications, pannes et reprises autorisées
Applique les consignes de prévention du risque biologique et de gestion des déchets
Vérifie la cohérence technique et sollicite le biologiste en cas de doute`],
 ['Phase post-analytique',`
!Respecte le circuit de validation des résultats avant transmission
!Trace le relais des résultats critiques et la confirmation de réception selon procédure
Vérifie l’identité et le destinataire autorisé avant remise du résultat
Trace les corrections ou résultats modifiés et leur communication
Informe les unités des délais, prélèvements à reprendre et indisponibilités
Archive les enregistrements qualité selon les règles internes`]),
'pratique-medicale':tech(
 ['Consultation et dossier',`
!Vérifie la concordance de l’identité et du dossier avant consultation
Recueille et trace le motif, les informations pertinentes et les constatations
Documente le raisonnement, les décisions et leur justification dans le dossier
Vérifie les antécédents et informations utiles selon le contexte
!Clarifie toute prescription ou information contradictoire avant transmission
Valide ses documents et comptes rendus dans l’outil autorisé`],
 ['Information et décision partagée',`
Explique la démarche et les suites en termes accessibles au patient
Vérifie la compréhension et laisse un espace aux questions
Respecte le consentement et les formalités prévues selon le contexte
Adapte la communication aux besoins du patient et de son accompagnant
Respecte les limites de confidentialité lors des échanges avec des tiers
Communique les consignes de suivi et le relais en cas de difficulté`],
 ['Continuité et collaboration',`
Respecte le planning et informe de tout retard ou modification
Transmet les prescriptions et demandes complètes aux unités habilitées
!Organise un relais documenté lorsqu’une situation nécessite un autre professionnel
Coordonne le suivi des résultats et des demandes restant en attente
Documente les événements indésirables par le circuit prévu
Réalise les transmissions nécessaires aux décisions de sortie ou transfert`]),
'imagerie':tech(
 ['Accueil et préparation',`
!Vérifie la concordance identité, prescription et examen attendu
Vérifie que les conditions de préparation prévues sont documentées
!Applique les contrôles de sécurité propres à la modalité et signale tout doute
Explique le déroulement, les consignes et les délais connus au patient
Préserve l’intimité et organise une aide adaptée au positionnement
Vérifie la disponibilité de la salle, du matériel et des consommables`],
 ['Réalisation et maîtrise des risques',`
!Applique les vérifications spécifiques à la radiographie, à l’échographie ou au scanner selon protocole et habilitation
!Respecte les consignes de radioprotection là où elles s’appliquent
Réalise les contrôles de qualité et vérifications avant acquisition prévus
!Sollicite le professionnel habilité pour toute situation inhabituelle ou contre-indication suspectée
Trace les paramètres et actes requis par les procédures internes
Nettoie et prépare le poste entre patients selon les consignes`],
 ['Résultats et continuité',`
Contrôle le rattachement des images et documents au bon dossier
Vérifie le circuit de validation et la disponibilité du compte rendu
!Transmet les alertes et résultats urgents par le circuit prévu
Informe des délais, reports ou examens non réalisables sans promesse infondée
Trace les reprises ou incidents selon la procédure
Signale les pannes et suit le statut de remise en service autorisée`]),
'qualite':tech(
 ['Référentiel et prévention',`
Vérifie les versions, approbations et diffusion des procédures
Contrôle l’accessibilité des référentiels au personnel concerné
Identifie les risques et les points de contrôle selon le périmètre
Prépare les audits avec critères, échantillons et preuves
Réalise des observations factuelles sans identifier les patients
Consigne les bonnes pratiques pouvant être diffusées`],
 ['Anomalies et actions',`
Réceptionne et qualifie les signalements sans préjuger des responsabilités
!Escalade les situations à risque selon le circuit validé
Documente l’analyse des causes avec les responsables concernés
Distingue action immédiate, correction et prévention
Attribue responsable, échéance et preuve attendue à chaque action
Vérifie l’efficacité avant clôture et rouvre si nécessaire`],
 ['Pilotage de l’amélioration',`
Analyse les récurrences en tenant compte du volume et du périmètre
Restitue les constats aux responsables habilités
Suit les indicateurs avec source, période et méthode explicites
Coordonne les actions de formation avec l’Académie
Vérifie la mise en œuvre des procédures révisées sur le terrain
Archive les preuves et comptes rendus avec accès maîtrisé`]),
'dch':tech(
 ['Données et dossiers',`
Vérifie l’identité, le matricule et les données autorisées du salarié
Contrôle les doublons avant création ou modification du dossier
Actualise les affectations et rattachements selon décision validée
Vérifie la complétude des pièces administratives requises
Suit les échéances contractuelles et transmet les alertes
!Restreint l’accès aux données RH aux personnes habilitées`],
 ['Intégration et accompagnement',`
Prépare le dossier et les formalités d’intégration
Confirme le poste, le manager et les modalités d’accueil
Coordonne le parcours d’intégration avec les services et l’Académie
Suit les absences, changements de situation et relais nécessaires
Documente les demandes des salariés et les traite avec discrétion
Informe les interlocuteurs habilités des décisions validées`],
 ['Compétences et performance',`
Coordonne les disponibilités pour les sessions de formation
Fiabilise les listes RH transmises au Passeport
Recueille les besoins d’accompagnement avec les managers
Suit les échéances des entretiens et objectifs convenus
Distingue difficultés de compétence, organisation et conditions de travail
Trace les décisions et vérifie les suites auprès des responsables`]),
'academie':tech(
 ['Analyse et conception',`
Recueille les besoins à partir de faits et preuves terrain
Distingue les besoins de formation des problèmes de procédure ou moyens
Priorise les besoins selon les risques, récurrences et publics concernés
Formule des objectifs pédagogiques observables et adaptés au métier
Sélectionne les méthodes d’apprentissage et les ressources pertinentes
Valide le contenu métier auprès du référent compétent`],
 ['Organisation des formations',`
Coordonne date, formateur, lieu et disponibilité avec les managers
Vérifie les prérequis, publics et inscriptions sans doublon
Prépare supports, exercices et modalités d’évaluation
Renseigne le registre de réalisation et les présences réelles
Recueille les évaluations et vérifie les acquis attendus
Émet les attestations uniquement sur preuves et règles validées`],
 ['Suivi et pilotage',`
Réalise ou coordonne le diagnostic initial documenté
Suit les acquis et le transfert au poste aux échéances convenues
Relie les constats terrain aux actions et formations ciblées
Met à jour les passeports et vérifie l’intégrité des enregistrements
Produit un reporting fiable sans double comptage
Restitue les écarts persistants et ajuste les actions avec le manager`]),
'administration':tech(
 ['Réception et traitement',`
Enregistre les demandes entrantes avec date, objet et interlocuteur
Identifie le circuit de traitement et transmet au bon référent
Contrôle la présence des pièces avant traitement
Vérifie la cohérence des informations saisies avec les justificatifs
Repère les dossiers incomplets et formule les compléments attendus
Respecte les échéances et relance avant dépassement`],
 ['Documents et validation',`
Utilise les modèles et versions approuvés
Contrôle les mentions, références et destinataires des documents
Obtient les validations requises avant diffusion
Trace les corrections et conserve la version de référence
!Protège les documents et les accès selon le niveau de confidentialité
Classe les documents pour permettre leur recherche autorisée`],
 ['Coordination et service',`
Informe le demandeur de l’avancement et des délais connus
Transmet les blocages aux responsables habilités
Prépare les réunions et rassemble les pièces utiles
Trace les décisions et actions administratives convenues
Vérifie les suites et relances auprès des interlocuteurs
Clôture les dossiers avec preuve de traitement et archivage`]),
'operations':tech(
 ['Organisation des ressources',`
Vérifie les effectifs et la présence opérationnelle par unité
Anticipe les absences, charge et besoins de remplacement
Coordonne les relais et arbitrages entre responsables
Vérifie la disponibilité des ressources critiques avec les référents
Planifie les rondes et contrôles selon les priorités
Communique les changements opérationnels aux équipes concernées`],
 ['Flux et parcours patient',`
Repère les délais et ruptures aux points de passage du patient
Vérifie les causes des retards auprès des services concernés
Coordonne les réponses aux annulations et situations bloquées
Suit les demandes non traitées et temps d’attente avec données vérifiables
S’assure que l’information transmise au patient est cohérente
!Escalade les risques pour la continuité ou la sécurité du service`],
 ['Suivi des actions',`
Trace les constats, arbitrages et responsables identifiés
Définit échéances et preuves attendues pour les actions
Vérifie les corrections sur le terrain et leur pérennité
Analyse les récurrences en réunion avec les managers
Coordonne les besoins de compétences avec l’Académie
Restitue les résultats et points non résolus à la Direction`]),
'restauration':tech(
 ['Hygiène et préparation',`
!Applique les consignes d’hygiène personnelle et de manipulation des aliments
Vérifie l’état des surfaces, ustensiles et équipements avant production
Contrôle les produits, dates et conditions de conservation selon consignes
!Respecte les contrôles et enregistrements de conservation prévus
Sépare les produits et circuits selon les procédures internes
Signale les denrées ou équipements non conformes avant utilisation`],
 ['Service des repas',`
Vérifie les demandes et consignes de repas transmises par l’unité
!Contrôle la concordance du repas et du destinataire selon le circuit prévu
Respecte les indications alimentaires transmises sans modification non autorisée
Trace les horaires et écarts de distribution selon les consignes
Présente le plateau proprement et répond avec courtoisie
Transmet les demandes ou réclamations aux référents appropriés`],
 ['Organisation et nettoyage',`
Organise les approvisionnements et signale les ruptures
Respecte les consignes de rangement et de protection des denrées
Applique le circuit de débarrassage et de gestion des déchets
Réalise le nettoyage des équipements selon le plan prévu
Trace les contrôles et transmet les anomalies
Vérifie la bonne remise du poste à l’équipe suivante`]),
'direction':tech(
 ['Gouvernance et pilotage',`
Formule les priorités et objectifs de manière explicite
Communique les responsabilités et circuits de décision
Vérifie les indicateurs avec période, source, méthode et limites
Arbitre les demandes concurrentes avec critères documentés
Suit les risques et ressources nécessaires aux unités
Consigne les décisions et leurs échéances`],
 ['Coordination et décisions',`
Organise les échanges avec les responsables et recueille les alertes
Vérifie les points bloquants avant décision
!Fait traiter les risques majeurs par les responsables compétents
Communique les arbitrages aux personnes concernées
Suit les décisions jusqu’à vérification de leur réalisation
Documente les écarts persistants et actions de résolution`],
 ['Culture et compétences',`
Valorise les bonnes pratiques et les remontées factuelles
Suit les objectifs de qualité et de parcours patient
Vérifie la cohérence des priorités de formation avec les besoins
Soutient la disponibilité des équipes pour les activités validées
Examine l’efficacité des actions avec leurs preuves
Préserve la confidentialité des décisions et données sensibles`]),
'bureau-entrees':tech(
 ['Pré-admission et identité',`
!Vérifie l’identité et la concordance des pièces avant admission
Recherche le dossier existant et fait traiter les ambiguïtés
Vérifie la complétude des documents d’admission requis
Contrôle la prise en charge, les autorisations et les justificatifs
Informe de manière vérifiée sur les conditions administratives
Repère les dossiers bloqués et organise le relais habilité`],
 ['Enregistrement et affectation',`
Saisit les données exactes dans le dossier autorisé
Confirme l’unité ou la place disponible avec le service concerné
Vérifie la concordance de l’affectation avec les consignes reçues
Trace les pièces manquantes, corrections et décisions
Transmet le dossier administratif à l’unité d’accueil
Vérifie la réception et la continuité du parcours`],
 ['Sortie et suivi',`
Vérifie les éléments administratifs attendus pour la sortie
Coordonne les échanges avec unités et facturation
Informe le patient des démarches restantes et des interlocuteurs
Suit les dossiers en attente jusqu’à régularisation
Protège les dossiers physiques et numériques
Trace les anomalies et transmet les délais ou blocages au responsable`]),
'saisie-cotation':tech(
 ['Analyse des pièces',`
Vérifie la présence des justificatifs nécessaires à la cotation
!Contrôle la concordance de l’identité et du dossier concerné
Vérifie la correspondance exacte entre prestations et documents
Repère actes incomplets ou illisibles et demande clarification
Consulte le référentiel de cotation applicable
Contrôle les conditions particulières d’assurance selon consignes`],
 ['Saisie et contrôle',`
Saisit les codes, quantités et dates à partir des pièces validées
Vérifie tarifs et règles d’association selon référentiel interne
Contrôle doublons, omissions et incohérences avant validation
Soumet les exceptions au référent habilité
Trace les corrections et leurs motifs
Vérifie la cohérence de la sortie de saisie avec le dossier`],
 ['Rejets et transmission',`
Enregistre les erreurs et rejets dans le circuit prévu
Transmet les demandes de clarification au prescripteur ou référent
Suit les pièces manquantes jusqu’au traitement
Informe la facturation des corrections validées
Analyse les erreurs répétées avec le responsable
Archive les justificatifs et protège les accès autorisés`]),
'secretariat-medical':tech(
 ['Agenda et préparation',`
Consulte les disponibilités réelles du praticien et du service
Vérifie motif, type de consultation et coordonnées utiles
Confirme les créneaux avec les consignes administratives validées
Prépare et contrôle les documents attendus avant consultation
Actualise l’agenda et coordonne les modifications avec le praticien
Informe les patients concernés des reports ou annulations`],
 ['Dossier et transmissions',`
!Vérifie l’identité et le rattachement des documents au bon dossier
Vérifie la complétude des comptes rendus avant le circuit de validation
!Transmet les documents médicaux uniquement selon habilitation et destinataire autorisé
Trace les demandes, envois et accusés de réception prévus
Suit les documents ou signatures en attente
Applique les règles d’archivage et d’accès aux dossiers`],
 ['Relation et continuité',`
Accueille et reformule les demandes sans donner d’avis médical
Explique les suites et délais vérifiés au patient
Oriente les demandes cliniques vers le professionnel compétent
Coordonne les demandes entre praticiens et services
Relance les demandes en attente et informe de leur statut
Signale les écarts récurrents de planning ou de transmission`]),
'brancardage':tech(
 ['Préparation du transfert',`
Vérifie le motif, la destination et les consignes du transfert
!Contrôle l’identité du patient selon le circuit prévu
Vérifie la disponibilité de l’unité de destination
Choisit le matériel de transport autorisé selon les consignes reçues
!Vérifie l’état, les dispositifs de sécurité et l’hygiène du matériel
Explique le déplacement et préserve la pudeur du patient`],
 ['Transport et sécurité',`
!Respecte les consignes de mobilisation et d’accompagnement données par l’équipe habilitée
Vérifie le trajet et évite les obstacles ou circulations interdites
Adapte la conduite et les manœuvres au confort du patient
!Alerte le professionnel habilité en cas de difficulté ou changement préoccupant
Protège les documents et effets personnels confiés selon procédure
Maintient une communication courtoise pendant le trajet`],
 ['Remise et disponibilité',`
Remet le patient à l’équipe de destination selon les consignes
Vérifie le relais et la transmission des éléments nécessaires
Trace le transfert et les retards selon le circuit prévu
Signale les incidents ou matériels défectueux
Nettoie et range le matériel selon la procédure
Confirme sa disponibilité au service après la mission`]),
'urgences':tech(
 ['Accueil et organisation',`
!Transmet sans délai les alertes au professionnel habilité selon le circuit
Vérifie les identifiants et la traçabilité du dossier selon procédure
Respecte les priorités attribuées par le personnel habilité
Informe les patients et accompagnants des délais connus avec discrétion
Vérifie la disponibilité des zones, équipements et moyens nécessaires
Signale les difficultés de flux ou saturation au responsable`],
 ['Sécurité et surveillance',`
!Documente les vérifications de disponibilité des équipements d’urgence prévues
!Applique les contrôles d’identité, d’hygiène et de sécurité prévus avant les actes
Reste dans son périmètre d’intervention et sollicite le référent si nécessaire
Trace les actes, surveillances et décisions selon son habilitation
!Communique immédiatement les changements préoccupants au professionnel habilité
Vérifie la disponibilité des renforts et relais selon les consignes`],
 ['Continuité et transferts',`
Réalise une transmission structurée lors des changements d’équipe
Vérifie les conditions et documents attendus avant transfert
Coordonne les examens et transports avec les services concernés
Trace les délais, orientations et relais effectués
Informe des suites dans son périmètre de compétence
Enregistre les événements et écarts par le circuit de signalement`]),
'maternite':tech(
 ['Accueil et préparation',`
!Vérifie la concordance des identifiants de la mère selon procédure
Recueille et trace les informations attendues dans le dossier selon habilitation
Respecte l’intimité et explique les étapes dans son périmètre
Vérifie l’état et la disponibilité des équipements et documents requis
Respecte les conditions d’accès des accompagnants
!Transmet les alertes au professionnel habilité selon le circuit`],
 ['Mère et nouveau-né',`
!Applique les vérifications d’identification mère et nouveau-né prévues
Respecte les procédures de soins et les habilitations
!Trace les surveillances attendues et transmet les changements préoccupants
Vérifie les consignes d’hygiène et de protection pour les soins
Accompagne les demandes de la mère dans son champ de compétence
Documente les actes et les informations transmises`],
 ['Relais et sortie',`
Réalise les transmissions nécessaires entre obstétrique et équipes concernées
Vérifie les documents et consignes avant transfert ou sortie
Communique les suites et rendez-vous selon les prescriptions validées
Coordonne les demandes avec laboratoire, imagerie et autres unités
Trace les difficultés et signale les écarts
Vérifie la compréhension des informations auprès de la mère ou du relais autorisé`]),
'pediatrie':tech(
 ['Accueil et identité',`
!Vérifie l’identité de l’enfant et de l’accompagnant selon procédure
Vérifie les documents et informations attendus pour la prise en charge
Adapte le langage au stade de développement et aux besoins de l’enfant
Explique les étapes à l’accompagnant et respecte la confidentialité
Organise l’espace et le matériel adaptés selon les consignes
!Alerte le professionnel habilité en cas de situation préoccupante`],
 ['Prise en charge et sécurité',`
!Applique les vérifications pédiatriques prévues avant actes et traitements
Vérifie les informations requises et trace les mesures selon habilitation
Respecte le périmètre et sollicite le référent en cas de doute
Applique les consignes d’hygiène et prévention du risque
Respecte le circuit de consentement et d’information prévu
Trace les observations et transmet les changements préoccupants`],
 ['Continuité et accompagnement',`
Transmet les consignes et relais aux professionnels concernés
Explique les suites à l’accompagnant dans son périmètre
Vérifie la compréhension des informations de suivi
Coordonne rendez-vous, examens et transferts selon consignes
Trace les documents remis et les demandes restant ouvertes
Signale les écarts de prise en charge pour suivi`]),
'chirurgie':tech(
 ['Avant intervention',`
!Vérifie les identifiants et la concordance des documents du parcours
Vérifie la présence des documents et validations attendus
!Trace les vérifications et listes de sécurité selon le rôle et protocole validé
Vérifie la disponibilité et le statut du matériel requis
Respecte les règles d’accès, de préparation et de tenue de la zone
Coordonne les horaires, transferts et relais avant intervention`],
 ['Pendant et après intervention',`
!Respecte les contrôles de sécurité et les habilitations de son poste
!Applique les règles d’asepsie et de circulation prévues
Trace les vérifications, événements et documents dont il a la charge
!Signale immédiatement tout écart au professionnel habilité
Réalise les transmissions prévues à la sortie de la zone
Vérifie le circuit du matériel, dispositifs et déchets selon consignes`],
 ['Continuité du parcours',`
Coordonne la disponibilité de l’unité de destination
Vérifie et remet les documents de transmission attendus
Explique les suites selon son périmètre et les consignes validées
Trace les retards, modifications ou annulations
Vérifie les rendez-vous et documents de suivi attendus
Participe au retour d’expérience avec le responsable`]),
'medecine-adulte':tech(
 ['Consultation et suivi',`
!Vérifie la concordance de l’identité et du dossier
Actualise les informations utiles au suivi selon son habilitation
Trace les constatations, objectifs de suivi et décisions
Vérifie les informations relatives aux traitements selon rôle
Identifie les examens et rendez-vous de contrôle attendus
Explique les suites et vérifie la compréhension du patient`],
 ['Coordination et continuité',`
Vérifie la disponibilité du dossier et des résultats nécessaires
Organise les relais et demandes spécialisées selon les décisions
Suit les rendez-vous de contrôle ou demandes restés en attente
!Transmet les alertes ou ruptures de continuité au professionnel habilité
Coordonne avec les services impliqués et trace les transmissions
Informe le patient des interlocuteurs et modalités de suivi vérifiés`],
 ['Autonomie et traçabilité',`
Adapte l’information à la compréhension et aux besoins du patient
Respecte le périmètre de l’éducation et des consignes validées
Documente les informations de suivi communiquées
Vérifie les documents remis et leur cohérence avec le dossier
Signale les écarts de procédure ou difficultés de continuité
Suit la réalisation des actions convenues avec l’équipe`]),
'medecine-generale':tech(
 ['Accueil clinique et dossier',`
!Vérifie l’identité et le dossier avant consultation
Recueille le motif et trace les éléments pertinents selon habilitation
Vérifie les informations disponibles et les documents nécessaires
Documente les constatations et décisions dans le dossier
Respecte la confidentialité et le cadre de consultation
!Sollicite le référent ou organise le relais pour toute situation hors de son périmètre`],
 ['Information et orientation',`
Explique la décision ou les étapes suivantes en langage accessible
Vérifie la compréhension des consignes et laisse place aux questions
Transmet les prescriptions et demandes selon le circuit validé
Vérifie l’orientation vers le service ou spécialiste adapté
Communique les consignes de suivi dans son périmètre
Trace les documents remis et les décisions de relais`],
 ['Continuité et coordination',`
Respecte le planning ou signale les modifications au secrétariat
Coordonne les examens et retours attendus auprès des services
Suit les résultats et demandes en attente selon son rôle
!Transmet les alertes au professionnel habilité
Vérifie le relais en cas de transfert ou absence programmée
Signale les écarts de procédure et difficultés récurrentes`]),
'services-generaux':tech(
 ['Demandes et priorités',`
Enregistre la demande d’intervention avec lieu, objet et demandeur
Identifie le responsable et la priorité selon le circuit
Vérifie les moyens, pièces et autorisations nécessaires
Organise le passage en coordination avec l’unité concernée
Informe le demandeur des délais et obstacles connus
!Isole ou signale une situation à risque selon les consignes`],
 ['Interventions et continuité',`
Vérifie l’habilitation et les conditions d’accès avant intervention
Applique les consignes de sécurité propres au travail effectué
Préserve les zones de soins et informe des perturbations prévues
Trace les travaux, pièces utilisées et incidents
Organise une solution ou un relais en cas d’indisponibilité
Vérifie la réalisation avec le demandeur avant clôture`],
 ['Moyens et prévention',`
Suit les contrôles et maintenances programmés relevant du service
Signale les anomalies de locaux, énergie ou équipements généraux
Contrôle le rangement et la disponibilité des moyens confiés
Suit les prestations externes et les justificatifs de réalisation
Documente les échéances restantes et relances
Analyse les incidents récurrents et propose des corrections`]),
'securite':tech(
 ['Poste, rondes et accès',`
Respecte les affectations en entrée, étages, poste statique ou ronde
Réalise les rondes prévues et trace les points contrôlés
Reste vigilant en évitant de s’appuyer au mur ou de s’avachir
Ouvre la porte et facilite l’accès lorsqu’il est affecté à l’accueil
!Contrôle les accès réservés selon les consignes sans outrepasser son rôle
Vérifie les zones de passage et signale toute obstruction`],
 ['Accueil et vigilance',`
Salue les patients, visiteurs et collaborateurs avec courtoisie
Oriente vers le bon service après vérification de l’information
Propose une aide adaptée aux personnes en difficulté
Évite l’usage personnel du téléphone pendant la surveillance
Repère les comportements ou situations inhabituelles sans accusation
Protège la confidentialité et respecte les personnes lors des échanges`],
 ['Incidents et relais',`
!Alerte immédiatement le référent selon le circuit en cas de danger
Respecte les procédures en cas de tension et sollicite les renforts autorisés
Signale les objets perdus ou signalements de vol sans attribution non vérifiée
Vérifie la disponibilité des moyens de communication prévus
Rédige les constats d’incident avec faits, lieu et heure
Transmet les consignes et incidents non résolus à la relève`]),
'entretien':tech(
 ['Préparation et plan de nettoyage',`
Vérifie le plan et les zones à traiter selon les consignes
Prépare le matériel et les produits autorisés pour la zone
!Respecte les indications, précautions et protections prévues pour les produits
Sépare le matériel selon les zones et circuits définis
Signale les ruptures de consommables avant intervention
Organise le passage avec l’unité pour éviter les interruptions`],
 ['Nettoyage et maîtrise du risque',`
!Applique le protocole validé et les séquences prévues pour la zone
Respecte les consignes d’utilisation et de renouvellement du matériel
!Respecte le circuit des déchets et signale tout objet ou déchet à risque
Place la signalisation prévue pendant le nettoyage
Contrôle le résultat visuel et reprend les zones insuffisamment traitées
Préserve les biens et documents présents dans les locaux`],
 ['Traçabilité et maintien du service',`
Trace les interventions selon les supports prévus
Signale immédiatement les zones non accessibles ou non traitées
Nettoie et range le matériel dans l’espace prévu
Vérifie les stocks et l’état des équipements après usage
Transmet les anomalies techniques ou besoins de reprise
Vérifie la remise en état de la zone avec le référent si nécessaire`]),
'buanderie':tech(
 ['Réception et tri',`
Trace la réception du linge selon le circuit prévu
!Sépare le linge sale et propre selon les zones et procédures
Applique les consignes de tri et de manipulation selon le type de linge
Vérifie les objets ou anomalies et applique le circuit prévu
Utilise les protections prévues pour la tâche
Signale toute non-conformité de réception au référent`],
 ['Traitement et qualité',`
Vérifie la disponibilité et l’état des équipements
Applique les cycles et consignes de traitement validés
Trace les contrôles et anomalies de traitement
Contrôle visuellement l’état et la propreté du linge traité
Écarte le linge non conforme selon procédure
Nettoie le poste et respecte le circuit du matériel`],
 ['Stockage et distribution',`
Maintient les zones de stockage du linge propre protégées
Trace les quantités disponibles et distribuées
Vérifie les demandes des unités et prépare les quantités attendues
Respecte le circuit de distribution du propre
Signale ruptures, retards et besoins de renouvellement
Vérifie la réception des livraisons par le service concerné`]),
'achats-stocks':tech(
 ['Demande et commande',`
Contrôle la complétude des demandes et validations requises
Vérifie le besoin et le stock disponible avant commande
Consulte les références et spécifications approuvées
Trace les comparaisons, choix et validations du circuit achats
Suit les commandes et délais annoncés
Informe les unités des retards et alternatives autorisées`],
 ['Réception et stockage',`
Vérifie les quantités, références et état avec les pièces de commande
!Contrôle péremptions, lots et conditions particulières selon procédure
Isole les produits non conformes et trace le signalement
Enregistre les entrées et leur emplacement dans l’outil
Applique les règles de rangement et rotation des stocks
Vérifie les conditions de conservation et accès prévus`],
 ['Sorties et inventaires',`
Vérifie les demandes de sortie et autorisations
Trace les quantités délivrées et la destination
Rapproche le stock physique et les données enregistrées
Analyse et signale les écarts d’inventaire
Anticipe les ruptures et alerte le responsable
Suit les retours, produits périmés et corrections selon procédure`]),
'it':tech(
 ['Accès et support',`
Vérifie l’autorisation avant création ou modification d’un accès
!Applique les habilitations minimales et protège les identifiants
Traite les retraits d’accès selon les demandes validées
Enregistre les incidents et demandes avec service et impact
Priorise selon les règles de continuité définies
Informe les utilisateurs du statut et des délais connus`],
 ['Exploitation et sécurité',`
Suit les vérifications de disponibilité des services numériques prévus
!Signale les incidents de sécurité et préserve les éléments utiles selon circuit
Applique les changements autorisés et documente leur réalisation
Vérifie les sauvegardes ou contrôles de récupération relevant de son rôle
Coordonne les interventions avec les services impactés
Vérifie le rétablissement avec l’utilisateur avant clôture`],
 ['Outils CDL et suivi',`
Accompagne les utilisateurs sur Santymed et les outils autorisés
Vérifie les incidents de file d’attente, téléphonie ou outils de consultation à distance
Rédige les consignes d’usage ou solutions validées pour problèmes récurrents
Ne consulte les données de production que dans le périmètre autorisé
Trace les interventions, équipements et changements de configuration
Analyse les récurrences et propose prévention ou formation`]),
'biomedical':tech(
 ['Inventaire et préparation',`
Identifie précisément l’équipement et son unité d’affectation
Vérifie son statut, historique et échéances de contrôle
Planifie les interventions avec les unités concernées
Vérifie les habilitations, pièces et instructions validées
Informe l’unité des indisponibilités prévues
Vérifie les modalités de continuité avec le responsable`],
 ['Maintenance et sécurité',`
!Signale et sécurise les équipements déclarés non utilisables selon procédure
Respecte le programme de maintenance et les consignes d’intervention
Trace les opérations, résultats des contrôles et pièces utilisées
!Effectue les vérifications et validations requises avant remise en service autorisée
Vérifie les interventions des prestataires et leurs justificatifs
Alerte sur les écarts, incidents ou pannes répétées`],
 ['Remise en service et suivi',`
Transmet le statut de l’équipement à l’unité utilisatrice
Documente les preuves de vérification et de remise en service
Met à jour l’inventaire et les échéances de contrôle
Communique les restrictions ou consignes d’usage validées
Coordonne la formation utilisateur avec le référent si nécessaire
Analyse les récurrences et propose les actions de prévention`]),
'finance':tech(
 ['Pièces et saisie',`
Contrôle la complétude et cohérence des justificatifs
Vérifie la concordance avec les écritures, comptes et périodes
Applique les règles de validation internes avant comptabilisation
Repère doublons, erreurs de saisie et opérations non justifiées
Trace les corrections et leurs validations
!Protège les accès et documents financiers confidentiels`],
 ['Contrôle et trésorerie',`
Réalise les rapprochements prévus et documente les écarts
Vérifie la cohérence des encaissements et pièces de caisse
Suit les échéances de règlements et encaissements
Soumet les exceptions et anomalies au responsable habilité
Vérifie les validations requises avant paiement
Suit les dossiers incomplets et relance les interlocuteurs`],
 ['Reporting et clôture',`
Contrôle les totaux et données avant transmission
Documente la période, source et méthode des états
Vérifie les opérations restant ouvertes et leurs justificatifs
Respecte les échéances et circuits de diffusion
Analyse les écarts récurrents avec les responsables
Archive les pièces et preuves d’autorisation selon consignes`]),
'communication':tech(
 ['Conception et validation',`
Vérifie l’objectif, le public et les informations de chaque contenu
Confirme les horaires, services, prestations et tarifs avant diffusion
Vérifie les contenus médicaux auprès du référent compétent
Respecte la charte et les formulations validées du CDL
Obtient les validations prévues avant publication
!Vérifie les autorisations de diffusion des images et données`],
 ['Diffusion et relation publique',`
Publie sur les canaux autorisés et vérifie le rendu final
Surveille les commentaires et demandes sur les canaux suivis
Répond avec courtoisie à partir d’informations vérifiées
!Oriente les demandes médicales ou données sensibles vers un canal approprié
Enregistre et transmet les réclamations au point focal habilité
Vérifie les liens, coordonnées et informations pratiques diffusés`],
 ['Suivi et analyse',`
Trace les publications, dates et validations
Suit les demandes restant sans réponse et organise les relances
Analyse les retours avec source, période et limites de couverture
Corrige les informations erronées selon le circuit prévu
Restitue les tendances et préoccupations aux responsables
Vérifie les suites des retours transmis et respecte la confidentialité`]),
'hospitalisation':tech(
 ['Admission et installation',`
!Vérifie la concordance de l’identité et des documents d’admission
Confirme la disponibilité de la chambre et les consignes de l’unité
Contrôle l’état de préparation de l’espace patient
Explique les modalités de séjour dans son périmètre
Repère les demandes et besoins particuliers à transmettre
Trace l’installation et les éléments attendus selon le circuit`],
 ['Séjour et coordination',`
Vérifie la transmission des consignes au changement d’équipe
Coordonne les examens, soins, repas et transports selon son rôle
Informe des délais ou reports connus et vérifie le relais
!Alerte le professionnel habilité en cas de difficulté de prise en charge
Trace les demandes, soins ou événements relevant de son périmètre
Respecte l’intimité et les règles d’accès à l’espace patient`],
 ['Sortie et continuité',`
Vérifie les documents et consignes de sortie relevant de son rôle
Coordonne les démarches avec bureau des entrées et facturation
Communique les suites validées et vérifie la compréhension
Vérifie les relais nécessaires et les demandes restant ouvertes
Trace la sortie et les incidents ou retards éventuels
Organise la remise en état de l’espace avec les services concernés`]),
'prelevement':tech(
 ['Accueil et préparation',`
!Vérifie la concordance identité, prescription et dossier avant prélèvement
Vérifie les conditions requises et consignes selon procédure
Explique le déroulement et rassure sans promesse non vérifiée
Vérifie la disponibilité, état et conformité du matériel nécessaire
Prépare et organise le poste selon les consignes
!Sollicite le référent en cas de doute ou situation hors habilitation`],
 ['Réalisation et identification',`
!Applique le protocole de prélèvement et les précautions prévues
!Identifie les échantillons selon la procédure au moment de l’acte
Vérifie le rattachement des étiquettes et demandes au bon dossier
Trace l’heure, le préleveur et les informations requises
!Alerte le professionnel habilité en cas de malaise ou incident
Applique le circuit des objets et déchets à risque selon consignes`],
 ['Acheminement et non-conformités',`
Vérifie les conditions de conservation et transport prévues
Trace le transfert au laboratoire et les délais selon procédure
Repère et signale les échantillons non conformes au référent
Informe des reprises nécessaires selon le circuit validé
Nettoie et réapprovisionne le poste après utilisation
Transmet les écarts et difficultés récurrentes au responsable`]),
'dentaire':tech(
 ['Accueil et préparation',`
!Vérifie l’identité et la concordance du dossier
Vérifie les documents et consignes de consultation attendus
Prépare le poste et vérifie la disponibilité du matériel autorisé
Explique le déroulement et les étapes dans son périmètre
Vérifie les conditions de sécurité avant la prise en charge
Respecte l’intimité et le circuit d’information du patient`],
 ['Hygiène et actes',`
!Applique les contrôles d’hygiène et de sécurité selon protocole
!Respecte le circuit du matériel propre, utilisé et traité prévu
Vérifie et trace les contrôles des équipements et consommables
Réalise les actes uniquement dans son champ d’habilitation
!Signale les incidents ou anomalies au professionnel habilité
Trace les actes et informations requises dans le dossier`],
 ['Suivi et continuité',`
Vérifie les documents et consignes à transmettre au patient
Coordonne les rendez-vous et éventuels examens nécessaires
Informe des étapes et délais dans son périmètre
Trace les relais et demandes en attente
Remet le poste en état selon les consignes après consultation
Suit les anomalies de matériel et les corrections décidées`]),
'controle-gestion':tech(
 ['Collecte et contrôle des données',`
Définit le périmètre, la période et la source de chaque indicateur
Vérifie l’exhaustivité et la cohérence des données reçues
Contrôle les doublons, valeurs manquantes et ruptures de série
Rapproche les données avec les sources de référence
Trace les corrections, hypothèses et limites d’interprétation
!Protège les données sensibles et respecte les habilitations`],
 ['Analyse et restitution',`
Vérifie les calculs, unités et dénominateurs avant diffusion
Compare les périodes à périmètre comparable
Distingue constats chiffrés, hypothèses et causes confirmées
Documente les écarts avec preuves et éléments de contexte
Présente les résultats de manière lisible et compréhensible
Transmet les résultats aux interlocuteurs habilités`],
 ['Suivi de performance',`
Identifie les écarts demandant une analyse complémentaire
Coordonne la validation des causes avec les responsables
Suit les actions et échéances décidées à partir des indicateurs
Vérifie l’évolution des résultats après les actions
Alimente les rapports avec des données actualisées et traçables
Archive les sources et méthodes pour permettre une vérification`])
};
