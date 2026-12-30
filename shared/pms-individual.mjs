// Fiche de notation individuelle CDL (modèles G1/G3 du 30 décembre 2026).
// Uniquement des critères professionnels observables. Aucun nom d'agent ou de patient.
import {SERVICE_OBSERVATION_GRIDS,recommendedObservationGrid} from './observation-grids.mjs';
import {serviceLabelKey} from './employee-service.mjs';
const rows=(group,prefix,items)=>items.map(([label,detail,critical=false],i)=>({id:prefix+'-'+(i+1),axis:'metier',group,label,detail,critical}));
const frontCommon=[
 ...rows('1. Accueil et posture professionnelle','posture',[
  ['Sourire et accueil','Attitude ouverte, disponibilité et sourire'],
  ['Salutation et respect','Saluer et employer un langage poli'],
  ['Écoute et empathie','Écouter, reformuler et rassurer'],
  ['Clarté des informations','Vérifier et expliquer les informations'],
  ['Réclamations','Écouter, rester calme et transmettre si nécessaire'],
  ['Ponctualité','Respecter les horaires et signaler tout retard'],
  ['Disponibilité','Être prêt au poste à l’heure prévue'],
  ['Tenue et propreté','Porter une tenue propre et adaptée'],
  ['Posture professionnelle','Rester attentif devant les patients'],
  ['Confidentialité','Protéger les informations personnelles',true]
 ]),
 ...rows('2. Prise en charge et travail en équipe','prise',[
  ['Identification','Vérifier l’identité selon les procédures',true],
  ['Contrôle du dossier','Vérifier les pièces et informations requises',true],
  ['Facturation','Sélectionner le bon acte et appliquer les contrôles',true],
  ['Transmission','Transmettre au bon interlocuteur'],
  ['Organisation','Fluidifier le parcours sans négliger les contrôles'],
  ['Autonomie','Accomplir les tâches confiées et demander de l’aide'],
  ['Communication','Transmettre clairement les informations utiles'],
  ['Entraide','Coopérer avec les collègues et les autres pôles'],
  ['Gestion du stress','Rester professionnel et signaler les difficultés'],
  ['Progression et procédures','Appliquer les consignes et les retours reçus']
 ])
];
const specific={
 'pms-front-g3':rows('3. Activités spécifiques · Pôle G3','g3',[
  ['Orientation au G3','Orienter vers le laboratoire ou la médecine générale'],
  ['Parcours patient','Expliquer les étapes et les déplacements utiles'],
  ['Bons de laboratoire','Repérer et signaler les non-conformités',true],
  ['Actes de laboratoire','Identifier l’acte demandé et vérifier en cas de doute',true],
  ['Planning de médecine générale','Consulter le planning actualisé'],
  ['Information sur l’attente','Communiquer les informations vérifiées'],
  ['Affluence et urgences','Appliquer les consignes et signaler les situations urgentes',true]
 ]),
 'pms-front-g1':rows('3. Activités spécifiques · Pôle G1','g1',[
  ['Orientation','Diriger vers la spécialité ou le bon interlocuteur'],
  ['Planning des spécialistes','Consulter les disponibilités actualisées'],
  ['Prise de rendez-vous','Enregistrer le bon patient, praticien, jour et heure',true],
  ['Confirmation','Récapituler et vérifier la compréhension du patient'],
  ['Préparation','Indiquer les documents et consignes vérifiés'],
  ['Modification ou annulation','Actualiser et informer selon la procédure'],
  ['Gestion des demandes','Signaler les difficultés de disponibilité'],
  ['Information sur l’attente','Communiquer les informations vérifiées']
 ])
};
// La Caisse CDL est la caisse principale de collecte et consolidation des
// recettes des agents d'accueil et facturation, pas un guichet d'accueil.
const caisseMain=[
 ...rows('Métier · Collecte quotidienne des recettes','caisse-collecte',[
  ['Suivi des remises attendues','Identifie les agents et points d’encaissement dont les recettes sont à collecter pour la journée.'],
  ['Réception des recettes','Recueille les recettes de chaque agent d’accueil et de facturation selon le circuit et les horaires convenus.',true],
  ['Identification des remises','Rattache chaque remise à l’agent, au point d’encaissement et à la journée concernés.',true],
  ['Justificatifs de remise','Vérifie la présence des états de caisse et justificatifs requis, et signale les pièces manquantes.',true],
  ['Comptage et contrôle à réception','Vérifie les montants remis selon les modalités de contrôle en vigueur, sans valider de montant non contrôlé.',true],
  ['Remises manquantes ou tardives','Identifie les remises non reçues, trace les relances et remonte les situations non résolues.']
 ]),
 ...rows('Métier · Rapprochement et fiabilité','caisse-controle',[
  ['Distinction des modes de règlement','Distingue les espèces et les autres modes de paiement effectivement utilisés et leurs justificatifs.'],
  ['Rapprochement par agent','Compare les recettes reçues et les états d’encaissement de chaque agent, en tenant compte des corrections autorisées.',true],
  ['Cohérence des pièces','Repère les justificatifs incohérents, doublons ou montants non expliqués et sollicite le contrôle requis.'],
  ['Rapprochement global de la journée','Consolide les recettes de tous les agents, par mode de règlement, et vérifie la cohérence des totaux.',true],
  ['Écarts de caisse','Identifie et documente les différences entre montants attendus et remises reçues sans les masquer ni les compenser sans autorisation.',true],
  ['Traitement des écarts','Informe le responsable ou interlocuteur finance habilité et suit la résolution des écarts selon la procédure.',true],
  ['Traçabilité des corrections','Conserve les preuves des contrôles et des régularisations autorisées, sans modifier les justificatifs originaux en dehors du circuit.']
 ]),
 ...rows('Métier · Sécurisation et clôture','caisse-cloture',[
  ['Sécurisation des recettes','Applique les règles de sécurisation, d’accès et de conservation des fonds prévues par le CDL.',true],
  ['Remise des fonds','Transmet les recettes consolidées au destinataire habilité selon le circuit en vigueur et conserve la preuve de remise.',true],
  ['État de clôture quotidienne','Établit un état lisible des remises par agent, des totaux et des écarts ou remises restant à vérifier.',true],
  ['Respect des délais de clôture','Finalise les contrôles et la transmission dans les délais prévus ou signale un retard motivé.'],
  ['Archivage des justificatifs','Classe les états de caisse et preuves de remise selon les règles de conservation et de confidentialité.'],
  ['Coordination avec accueil et facturation','Communique clairement aux agents les éléments à corriger, sans confusion entre collecte et encaissement au guichet.'],
  ['Continuité et transmission','Transmet au responsable ou relais habilité les opérations restant ouvertes et les anomalies non résolues.']
 ])
];
const labels={'pms-caisse-principale':'Caisse · Caissière principale (collecte des recettes)','pms-front-general':'Accueil et facturation · transversal','pms-front-g1':'Pôle G1 · Accueil, médecine spécialisée et rendez-vous','pms-front-g3':'Pôle G3 · Accueil et facturation, laboratoire et médecine générale'};
const norm=v=>serviceLabelKey(v).replace(/[’']/g,' ');
const hasFront=v=>/\b(accueil|facturation|facturier|admissions?|receptionniste)\b/.test(v);
// Le pôle G1/G3 seul peut aussi désigner des soins/hospitalisation. Ne jamais
// attribuer un référentiel d'accueil à un soignant sur ce seul libellé.
export function pmsGridChoices(employee){
 const e=typeof employee==='string'?{service:employee}:employee||{},service=norm(e.service),job=norm(e.poste),department=norm(e.department);
 const native=recommendedObservationGrid(e.service)||'preset-service-common';
 const caisseService=/^(service (de la )?)?caisse( principale| centrale)?$|^cashier$/.test(service);
 const caisseJob=/\b(caissiere?|caissier)\b|\b(responsable|chef|gestionnaire) (de la |de )?caisse\b|\bcaisse (principale|centrale)\b/.test(job)||job==='caisse';
 if(caisseService||caisseJob)return [{id:'pms-caisse-principale',label:labels['pms-caisse-principale']}];

 const callcenter=native==='preset-service-call-center'||/centre d appels|call.center/.test(job);
 if(callcenter)return [{id:'preset-service-call-center',label:'Observation · Call Center'}];
 const technicalJob=/\b(infirmi|sage.femme|biologiste|brancardier|securite|entretien|preleve)\w*|\bmedecins?\b|\btechnicien.*(laboratoire|imagerie|radiologie|biomedical)/.test(job);
 const front=!callcenter&&!technicalJob&&(hasFront(job)||['preset-service-accueil','preset-service-admissions-facturation'].includes(native)||native==='preset-service-common'&&hasFront(service));
 if(front){
  const source=[service,department,job].join(' ');
  const g1=/\bg\s*1\b|medecine specialisee|rendez.vous/.test(source);
  const g3=/\bg\s*3\b|laboratoire|medecine generale/.test(source);
  if(g1!==g3){const id=g1?'pms-front-g1':'pms-front-g3';return [{id,label:labels[id]}];}
  return ['pms-front-general','pms-front-g1','pms-front-g3'].map(id=>({id,label:labels[id]}));
 }
 const ambiguous=['preset-service-common','preset-service-hospitalisation'].includes(native);
 if(ambiguous&&job){
  const matches=[[/\b(sage.femme|maieuticien)/,'maternite'],[/\b(preleve|prelevement)/,'prelevement'],[/\b(brancardier)/,'brancardage'],[/\b(infirmi|aide.soignant)/,'soins'],[/\b(biologiste|laborantin|technicien.*laboratoire)/,'laboratoire'],[/\b(imagerie|radiologie|radiologue)/,'imagerie'],[/\b(medecin|docteur)/,'pratique-medicale'],[/\b(securite|vigile)/,'securite'],[/\b(entretien|nettoyage)/,'entretien'],[/\b(secretair.*medical)/,'secretariat-medical']];
  const key=matches.find(([re])=>re.test(job))?.[1];if(key){const id='preset-service-'+key;return [{id,label:SERVICE_OBSERVATION_GRIDS.find(g=>g.id===id)?.name||id}];}
 }
 // En l’absence de métier renseigné, le responsable choisit explicitement l'activité.
 if(!job&&native==='preset-service-hospitalisation'&&/\bg\s*[13]\b/.test(service)){
  const id=/\bg\s*1\b/.test(service)?'pms-front-g1':'pms-front-g3';
  return [{id:'preset-service-common',label:'Socle transversal (métier à préciser)'},{id:native,label:'Hospitalisation'},{id,label:labels[id]}];
 }
 return [{id:native,label:SERVICE_OBSERVATION_GRIDS.find(g=>g.id===native)?.name||'Socle transversal'}];
}
const valueRows=[
 {id:'transparence',axis:'valeurs',group:'Valeurs du CDL · évaluation distincte',label:'Transparence',detail:'Signale et trace les faits, écarts et informations utiles',critical:false},
 {id:'excellence',axis:'valeurs',group:'Valeurs du CDL · évaluation distincte',label:'Excellence clinique',detail:'Respecte les procédures, la qualité et la sécurité selon son périmètre',critical:false},
 {id:'experience',axis:'valeurs',group:'Valeurs du CDL · évaluation distincte',label:'Parcours patient',detail:'Écoute, informe ou contribue à la continuité d’une prise en charge respectueuse',critical:false}
];
export function individualPmsTemplate(gridId){
 let base;
 if(gridId==='pms-caisse-principale'){
  const common=SERVICE_OBSERVATION_GRIDS.find(g=>g.id==='preset-service-common');
  base=[...common.details.map((d,i)=>({id:'ind-'+(i+1),axis:'metier',group:'Socle commun · '+d.group,label:d.label,detail:d.label,critical:d.critical})),...caisseMain];
 }
 else if(specific[gridId])base=[...frontCommon,...specific[gridId]];
 else if(gridId==='pms-front-general'){
  const grid=SERVICE_OBSERVATION_GRIDS.find(g=>g.id==='preset-service-admissions-facturation');
  base=[...frontCommon,...grid.details.slice(grid.commonCount).map((d,i)=>({id:'front-'+(i+1),axis:'metier',group:'3. '+d.group,label:d.label,detail:d.label,critical:d.critical}))];
 }else{
  const grid=SERVICE_OBSERVATION_GRIDS.find(g=>g.id===gridId);if(!grid)return null;
  base=grid.details.map((d,i)=>({id:'ind-'+(i+1),axis:'metier',group:(i<grid.commonCount?'Socle commun · ':'Métier · ')+d.group,label:d.label,detail:d.label,critical:d.critical}));
 }
 return [...base,...valueRows].map(c=>({...c}));
}
export function individualPmsTitle(gridId){return labels[gridId]||SERVICE_OBSERVATION_GRIDS.find(g=>g.id===gridId)?.name||'Référentiel métier';}
