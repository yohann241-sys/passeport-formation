// Référentiel d'observation : critères observables, à apprécier selon les procédures
// validées du service et le périmètre du manager. Aucun résultat clinique ni donnée
// nominative de patient n'est requis. Identifiants de grilles stables (V4.51).
import {serviceLabelKey} from './employee-service.mjs';
export const COMMON_OBSERVATION_CRITERIA=[
 'Ponctualité, présence au poste et disponibilité',
 'Tenue, posture professionnelle et usage approprié du téléphone',
 'Écoute, courtoisie et information adaptée aux interlocuteurs',
 'Organisation, hygiène et sécurité du poste de travail',
 'Respect des consignes, confidentialité et traçabilité',
 'Coordination, transmission des alertes et suivi des suites convenues'
];
// Chaque ligne : identifiant stable, service, variantes de rattachement, critères techniques.
// Ils sont complémentaires au socle commun, et ne remplacent pas une habilitation.
const definitions=[
['accueil','Accueil',['Hôtesse d’accueil','Front office'],[
 'Accueil du patient et identification du motif de visite',
 'Orientation vers le service ou interlocuteur approprié',
 'Information vérifiée sur les horaires, délais et modalités',
 'Prise en charge des personnes en difficulté et relais adapté',
 'Reformulation et clôture de l’échange avec indication de la suite']],
['admissions-facturation','Admissions et facturation',['Accueil et facturation','Accueil / facturation','Accueil & facturation','Facturation','Admissions','Front et back office'],[
 'Concordance de l’identité et du dossier administratif',
 'Vérification de l’assurance, des autorisations et justificatifs requis',
 'Concordance des actes, tarifs et montants saisis',
 'Traçabilité des encaissements et remise des justificatifs',
 'Repérage et transmission des dossiers non conformes avant traitement']],
['call-center','Call Center',['Centre d’appels','Centre appels'],[
 'Présentation téléphonique et identification du motif',
 'Vérification des coordonnées et des informations de rendez-vous',
 'Exactitude des créneaux et des consignes communiquées',
 'Enregistrement des demandes et transmission au bon service',
 'Gestion des appels difficiles et escalade selon le circuit prévu']],
['soins','Soins',['Personnel soignant','Soins infirmiers','Infirmiers','Équipe soignante'],[
 'Vérification de l’identité du patient selon la procédure',
 'Transmissions structurées et continuité au changement d’équipe',
 'Respect des procédures du service et des habilitations',
 'Traçabilité des soins et des surveillances dans le dossier',
 'Signalement des écarts et alertes au professionnel habilité']],
['laboratoire','Laboratoire',['Biologie médicale','Labo','Pôle biologie médicale','Laboratoire central'],[
 'Concordance de l’identité, de la demande et de l’étiquette',
 'Traçabilité des prélèvements et de leur réception',
 'Contrôle de conformité des échantillons selon les critères validés',
 'Enregistrement des contrôles qualité et traitement des écarts',
 'Traçabilité des vérifications et de la maintenance des équipements',
 'Transmission documentée des résultats critiques selon la procédure']],
['pratique-medicale','Pratique médicale',['Personnel médical','Médecins','Corps médical','Affaires médicales'],[
 'Concordance de l’identité et des documents cliniques',
 'Traçabilité des constatations, décisions et suites dans le dossier',
 'Information du patient et recherche de compréhension',
 'Transmission des prescriptions et comptes rendus au bon service',
 'Organisation des relais et coordination avec les équipes soignantes']],
['imagerie','Imagerie',['Imagerie médicale','Radiologie','Pôle imagerie','Imagerie et exploration fonctionnelle'],[
 'Concordance de l’identité, de la prescription et de l’examen',
 'Vérification documentée des conditions de préparation selon protocole',
 'Respect des vérifications de sécurité propres à la modalité',
 'Traçabilité des examens et de leurs documents dans les outils autorisés',
 'Transmission des résultats et gestion des anomalies selon procédure',
 'Vérification et signalement des indisponibilités du matériel']],
['qualite','Qualité',['QHSE','Qualité et sécurité','Qualité hygiène sécurité environnement'],[
 'Accessibilité et version des procédures approuvées',
 'Enregistrement et qualification des anomalies signalées',
 'Identification du responsable et de l’échéance des corrections',
 'Vérification des preuves d’efficacité avant clôture',
 'Analyse des récurrences et restitution aux unités concernées']],
['dch','DCH',['RH','Ressources humaines','Capital humain','Service RH'],[
 'Exactitude et actualisation des données du personnel autorisées',
 'Traçabilité des intégrations et des affectations',
 'Suivi des dossiers administratifs et échéances',
 'Coordination des disponibilités pour les formations',
 'Transmission des décisions et demandes aux interlocuteurs habilités']],
['academie','Walyah Académie',['Académie','Academie','Academy','Formation','Académie CDL'],[
 'Identification documentée des besoins et objectifs de formation',
 'Préparation des sessions et coordination avec les responsables',
 'Traçabilité des participants, durées et formations réalisées',
 'Évaluation des acquis et suivi du transfert au poste',
 'Mise à jour des passeports, attestations et rapports selon les preuves']],
['administration','Administration',['Administratif','Secrétariat administratif'],[
 'Réception et enregistrement des demandes entrantes',
 'Contrôle des pièces et du circuit de validation',
 'Classement et accès aux documents avec habilitation',
 'Respect des délais et traçabilité des dossiers traités',
 'Relance et transmission des dossiers incomplets au bon interlocuteur']],
['operations','Opérations',['Direction des opérations','Opérations CDL'],[
 'Suivi de la disponibilité des équipes et de la continuité de service',
 'Identification des ruptures de flux et coordination interunités',
 'Traçabilité des arbitrages et responsables désignés',
 'Suivi des écarts de délai et des actions opérationnelles',
 'Vérification de la réalisation des actions convenues']],
['restauration','Restauration',['Cuisine','Service restauration'],[
 'Respect des consignes d’hygiène et de manipulation des aliments',
 'Traçabilité des contrôles requis et signalement des écarts',
 'Vérification des consignes de distribution des repas',
 'Posture de service et respect des demandes transmises par les unités',
 'Organisation du débarrassage et nettoyage selon la procédure']],
['direction','Direction générale',['Direction','DG'],[
 'Priorités opérationnelles communiquées aux responsables',
 'Arbitrages identifiés, datés et suivis',
 'Disponibilité des indicateurs utiles à la décision',
 'Suivi des décisions et écarts récurrents',
 'Restitution des suites aux responsables concernés']],
['bureau-entrees','Bureau des entrées',['BDE','Bureau entrée','Bureau d’entrée'],[
 'Contrôle de l’identité et des pièces d’admission',
 'Vérification des documents et autorisations requis',
 'Exactitude de la saisie administrative et de l’affectation',
 'Transmission des dossiers aux unités et services concernés',
 'Signalement des admissions incomplètes ou situations bloquées']],
['saisie-cotation','Saisie et cotation',['Cotation','Saisie','Saisie & cotation'],[
 'Concordance des actes avec les documents justificatifs',
 'Application du référentiel de cotation et des règles validées',
 'Contrôle des doublons et omissions avant validation',
 'Traçabilité des corrections et motifs de rejet',
 'Transmission des anomalies aux services facturation ou prescripteurs']],
['secretariat-medical','Secrétariat médical',['Secrétaires médicales','Secrétaire médicale'],[
 'Exactitude de la programmation des rendez-vous',
 'Vérification des documents attendus et du motif de consultation',
 'Transmission des comptes rendus et demandes selon habilitation',
 'Information du patient sur modifications et délais',
 'Suivi des demandes en attente et archivage sécurisé']],
['brancardage','Brancardage',['Brancardiers','Brancardier'],[
 'Vérification des consignes de transfert et de l’identité selon procédure',
 'Préparation du trajet et du matériel de transport autorisé',
 'Respect de l’intimité et information du patient',
 'Coordination avec l’unité de départ et celle d’arrivée',
 'Traçabilité ou signalement des retards et incidents de transfert']],
['urgences','Urgences et soins critiques',['Urgences','Soins critiques','PSI 6'],[
 'Transmission des alertes et des priorités aux professionnels habilités',
 'Disponibilité documentée des équipements selon les contrôles prévus',
 'Vérification des identifiants et du dossier de prise en charge',
 'Traçabilité des relais, orientations et événements',
 'Coordination des transferts et continuité au changement d’équipe']],
['maternite','Maternité / Femme et Mère',['Maternité','Femme et mère','Pôle femme et mère','Sages-femmes'],[
 'Identification et traçabilité selon les procédures mère et nouveau-né',
 'Respect de l’intimité et communication adaptée',
 'Traçabilité des transmissions entre équipes concernées',
 'Vérification des consignes et documents nécessaires aux relais',
 'Signalement documenté des écarts aux professionnels habilités']],
['pediatrie','Nouveau-né, enfant et adolescent',['Pédiatrie','Pôle pédiatrique','Nouveau-né enfant adolescent'],[
 'Vérification de l’identité et des informations de l’accompagnant selon procédure',
 'Communication adaptée à l’enfant et à l’accompagnant',
 'Traçabilité des informations, décisions et suites',
 'Transmission des consignes et relais aux équipes habilitées',
 'Respect des procédures pédiatriques validées et signalement des écarts']],
['chirurgie','Chirurgie et parcours périopératoire',['Chirurgie','Bloc opératoire','Parcours périopératoire'],[
 'Concordance de l’identité et des documents du parcours',
 'Traçabilité des vérifications et listes prévues par les procédures',
 'Transmission documentée entre les équipes avant et après intervention',
 'Respect des consignes de circulation et de sécurité',
 'Signalement des écarts et disponibilité des documents de suivi']],
['medecine-adulte','Médecine adulte et maladies chroniques',['Médecine adulte','Maladies chroniques'],[
 'Actualisation et traçabilité des informations de suivi',
 'Coordination des rendez-vous de contrôle et relais spécialisés',
 'Information du patient sur les suites et interlocuteurs',
 'Traçabilité des transmissions et des documents attendus',
 'Repérage et signalement des ruptures de continuité']],
['medecine-generale','Médecine générale',['Pôle médecine générale'],[
 'Vérification de l’identité et du motif de consultation',
 'Traçabilité du dossier et des documents de consultation',
 'Information du patient sur les suites selon le périmètre du professionnel',
 'Orientation et relais vers les services appropriés',
 'Transmission des informations et documents nécessaires à la continuité']],
['services-generaux','Services généraux',['Moyens généraux','Services Généraux','Moyens Généraux'],[
 'Enregistrement des demandes d’intervention et désignation du responsable',
 'Vérification de la disponibilité des moyens nécessaires',
 'Suivi des interventions et échéances convenues',
 'Signalement des situations à risque ou indisponibilités',
 'Contrôle documenté de la réalisation et transmission aux unités']],
['securite','Sécurité',['Agents de sécurité','Sécurité et accueil','Agent de sécurité'],[
 'Respect des postes, horaires et rondes prévues',
 'Accueil, orientation et information dans le périmètre autorisé',
 'Vigilance au poste et usage du téléphone conforme aux consignes',
 'Signalement et traçabilité des incidents selon le circuit prévu',
 'Respect des consignes d’accès et de sécurité applicables']],
['entretien','Entretien',['Agents d’entretien','Hygiène et entretien','Nettoyage'],[
 'Application du plan de nettoyage par zone selon les procédures',
 'Utilisation et rangement du matériel selon les consignes',
 'Respect des équipements de protection prévus et signalement des écarts',
 'Respect du circuit des déchets et des matériels selon procédure',
 'Traçabilité des interventions et signalement des zones non traitées']],
['buanderie','Buanderie',['Lingerie','Linge'],[
 'Tri et respect des circuits de linge selon procédure',
 'Traçabilité des opérations et volumes selon les outils prévus',
 'Contrôle visuel de conformité du linge avant distribution',
 'Rangement et stockage dans les zones prévues',
 'Signalement des ruptures, anomalies et besoins aux unités']],
['achats-stocks','Achats et stocks',['Achats & stock','Achats et stock','Stock','Approvisionnement'],[
 'Concordance des réceptions avec les documents de commande',
 'Traçabilité des entrées, sorties et inventaires',
 'Contrôle des conditions de rangement et échéances selon procédure',
 'Signalement des écarts de stock et des ruptures',
 'Suivi des demandes, validations et livraisons']],
['it','Systèmes d’information / IT',['IT','DSI','Informatique','Systèmes d’information','SI'],[
 'Création et modification des accès selon les habilitations validées',
 'Enregistrement des incidents et demandes utilisateurs',
 'Suivi des priorités, interventions et résolution documentée',
 'Signalement des incidents de sécurité par le circuit prévu',
 'Information des services sur les indisponibilités et suites']],
['biomedical','Biomédical',['Maintenance biomédicale','Ingénierie biomédicale'],[
 'Identification et traçabilité des équipements concernés',
 'Respect du programme de contrôles et de maintenance validé',
 'Enregistrement des interventions et du statut des équipements',
 'Signalement et traitement des indisponibilités selon procédure',
 'Transmission des consignes et preuves de remise en service autorisée']],
['finance','Finance et comptabilité',['Finance','Comptabilité','DAF','Direction administrative et financière'],[
 'Concordance des pièces justificatives et des écritures',
 'Respect des circuits de validation et contrôles internes',
 'Traçabilité du traitement des écarts et rapprochements',
 'Suivi des échéances et des dossiers incomplets',
 'Respect des habilitations et confidentialité des informations financières']],
['communication','Marketing et communication',['Marketing','Communication','Marketing & com'],[
 'Vérification de l’exactitude des informations avant diffusion',
 'Respect du circuit de validation des contenus',
 'Respect des autorisations de diffusion et de la confidentialité',
 'Enregistrement et orientation des remontées du public',
 'Traçabilité des actions de communication et du suivi']],
['hospitalisation','Hospitalisation',['G1','G3','Service hospitalisation'],[
 'Vérification des informations d’admission et de sortie selon procédure',
 'Traçabilité des transmissions et des relais d’équipe',
 'Coordination des demandes avec les unités médico-techniques',
 'Information du patient sur les suites dans le périmètre autorisé',
 'Signalement des interruptions, retards ou écarts de prise en charge']],
['prelevement','Prélèvement',['Prélèvements','Salle de prélèvement'],[
 'Concordance de l’identité, de la demande et des identifiants',
 'Vérification des conditions requises selon la procédure du service',
 'Traçabilité de l’heure et du circuit des échantillons',
 'Transmission des échantillons selon les conditions validées',
 'Signalement des non-conformités au laboratoire selon procédure']],
['dentaire','Dentaire',['Cabinet dentaire','Odontologie'],[
 'Vérification de l’identité et des documents de consultation',
 'Organisation et conformité du poste avant accueil',
 'Traçabilité des contrôles d’hygiène et du matériel selon procédure',
 'Coordination du rendez-vous et transmission des informations utiles',
 'Signalement des écarts et traçabilité des suites au dossier']],
['controle-gestion','Contrôle de gestion',['Contrôleur de gestion'],[
 'Vérification de la fiabilité et du périmètre des données utilisées',
 'Traçabilité des sources et méthodes des indicateurs',
 'Identification et explication documentée des écarts',
 'Transmission des résultats aux responsables habilités',
 'Suivi des actions d’amélioration et échéances convenues']]
];
const common={id:'preset-service-common',name:'Socle commun · tous services',job:'Tous métiers',service:'',commonCount:COMMON_OBSERVATION_CRITERIA.length,criteria:[...COMMON_OBSERVATION_CRITERIA]};
export const SERVICE_OBSERVATION_GRIDS=[common,...definitions.map(([key,service,aliases,technical])=>({
 id:'preset-service-'+key,name:'Observation · '+service,job:'Tous métiers',service,aliases,
 commonCount:COMMON_OBSERVATION_CRITERIA.length,criteria:[...COMMON_OBSERVATION_CRITERIA,...technical]
}))];
export function recommendedObservationGrid(service){
 const key=serviceLabelKey(service);
 if(!key)return '';
 return SERVICE_OBSERVATION_GRIDS.find(g=>g.service&&[g.service,...g.aliases].some(s=>serviceLabelKey(s)===key))?.id||common.id;
}
export function orderObservationGrids(grids,service){
 const preferred=recommendedObservationGrid(service);
 return [...grids].sort((a,b)=>(a.id===preferred?-1:b.id===preferred?1:0));
}
