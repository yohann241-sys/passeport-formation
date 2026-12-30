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
const labels={'pms-front-general':'Accueil et facturation · transversal','pms-front-g1':'Pôle G1 · Accueil, médecine spécialisée et rendez-vous','pms-front-g3':'Pôle G3 · Accueil et facturation, laboratoire et médecine générale'};
const norm=v=>serviceLabelKey(v).replace(/[’']/g,' ');
const hasFront=v=>/\b(accueil|facturation|facturier|admissions?|receptionniste)\b/.test(v);
// Le pôle G1/G3 seul peut aussi désigner des soins/hospitalisation. Ne jamais
// attribuer un référentiel d'accueil à un soignant sur ce seul libellé.
export function pmsGridChoices(employee){
 const e=typeof employee==='string'?{service:employee}:employee||{},service=norm(e.service),job=norm(e.poste),department=norm(e.department);
 const native=recommendedObservationGrid(e.service)||'preset-service-common';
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
 if(specific[gridId])base=[...frontCommon,...specific[gridId]];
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
