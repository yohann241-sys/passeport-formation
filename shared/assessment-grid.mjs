// Référentiel de saisie adaptable au poste ; les conclusions restent humaines.
export const ASSESSMENT_CATEGORIES=['Prérequis du poste','Compétences techniques','Qualité et sécurité','Outils numériques','Aptitudes relationnelles','Organisation et autonomie'];
export const ASSESSMENT_LEVELS=[['','N/O · Non évalué'],['0','0 · Non acquis'],['1','1 · Réalise avec aide importante'],['2','2 · Réalise avec accompagnement'],['3','3 · Réalise en autonomie'],['4','4 · Maîtrise et transmet']];
export const ASSESSMENT_TEST_TYPES=['QCM','Test de connaissances','Test pratique','Mise en situation réelle','Exercice','Entretien structuré'];
export const ASSESSMENT_TEMPLATES={
 poste:{label:'Socle des prérequis au poste',criteria:[['Prérequis du poste','Identifier les missions et les limites de son poste'],['Prérequis du poste','Comprendre les consignes et les procédures du service'],['Compétences techniques','Réaliser une tâche courante du poste'],['Qualité et sécurité','Repérer une anomalie et alerter le bon interlocuteur'],['Outils numériques','Utiliser les outils nécessaires au poste'],['Organisation et autonomie','Organiser ses tâches et respecter les délais']]},
 aptitudes:{label:'Aptitudes professionnelles',criteria:[['Aptitudes relationnelles','Écouter et reformuler une demande'],['Aptitudes relationnelles','Communiquer avec clarté et respect'],['Aptitudes relationnelles','Coopérer avec les autres services'],['Organisation et autonomie','Prioriser les tâches'],['Organisation et autonomie','Demander de l’aide au moment adapté'],['Qualité et sécurité','Respecter la confidentialité et la traçabilité']]},
 accueil:{label:'Accueil et parcours patient',criteria:[['Aptitudes relationnelles','Accueillir et orienter avec courtoisie'],['Compétences techniques','Vérifier les informations selon la procédure du service'],['Compétences techniques','Expliquer et récapituler les prochaines étapes du parcours'],['Aptitudes relationnelles','Gérer une réclamation avec écoute et reformulation'],['Qualité et sécurité','Transmettre une situation urgente au bon interlocuteur']]},
 pratique:{label:'Observation d’une activité pratique',criteria:[['Prérequis du poste','Expliquer l’objectif et les étapes de l’activité'],['Compétences techniques','Préparer le matériel et l’environnement de travail'],['Qualité et sécurité','Appliquer les consignes de sécurité de l’activité'],['Compétences techniques','Réaliser les étapes selon la procédure'],['Qualité et sécurité','Contrôler et tracer le résultat de l’activité']]}
};
const fail=message=>{throw Object.assign(Error(message),{status:422});};
const round=n=>Math.round(n*100)/100;
const number=(value,min,max,name)=>{if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)fail(name+' invalide.');};
const text=(value,name,required=false)=>{if(typeof value!=='string'||value.length>4000||required&&!value.trim())fail('Renseignez '+name+' (4 000 caractères maximum).');};
const ids=rows=>{const used=new Set();for(const row of rows){if(!row||typeof row.id!=='string'||!row.id||row.id.length>150||used.has(row.id))fail('Identifiant de ligne de grille invalide ou dupliqué.');used.add(row.id);}};
const points=(value,min,max,name)=>{number(value,min,max,name);if(Math.abs(value*100-Math.round(value*100))>0.000001)fail(name+' : deux décimales maximum.');};
const weighted=rows=>{const weight=rows.reduce((n,r)=>n+r.weight,0);return weight?round(rows.reduce((n,r)=>n+r.ratio*r.weight,0)/weight*20):null;};
export function assessmentTestResult(test){
 if(test.type==='QCM'&&test.questions.length){const max=round(test.questions.reduce((n,q)=>n+q.max,0)),scored=test.questions.filter(q=>q.score!==null);return {score:scored.length===test.questions.length?round(scored.reduce((n,q)=>n+q.score,0)):null,max,answered:scored.length,total:test.questions.length};}
 return {score:test.score,max:test.max,answered:test.score===null?0:1,total:1};
}
export function assessmentScore(grid){
 const criteria=grid.criteria.filter(c=>c.level!==null),tests=grid.tests.map(t=>({...assessmentTestResult(t),weight:t.weight})),scored=tests.filter(t=>t.score!==null);
 return {competenceScore:weighted(criteria.map(c=>({ratio:c.level/4,weight:c.weight}))),testScore:weighted(scored.map(t=>({ratio:t.score/t.max,weight:t.weight}))),criteriaObserved:criteria.length,criteriaTotal:grid.criteria.length,expectedMet:criteria.filter(c=>c.level>=c.expected).length,belowExpected:criteria.filter(c=>c.level<c.expected).length,testsScored:scored.length,testsTotal:grid.tests.length};
}
export function validateAssessmentGrid(grid){
 if(grid===undefined||grid===null)return;
 if(grid.version!==1||!Array.isArray(grid.criteria)||grid.criteria.length>100||!Array.isArray(grid.tests)||grid.tests.length>30)fail('Grille invalide (100 critères et 30 épreuves maximum).');
 ids(grid.criteria);ids(grid.tests);
 for(const c of grid.criteria){if(!ASSESSMENT_CATEGORIES.includes(c.category))fail('Famille de critère inconnue.');text(c.label,'le libellé du critère',true);number(c.expected,1,4,'Niveau attendu');if(!Number.isInteger(c.expected))fail('Le niveau attendu doit être entier.');if(c.level!==null){number(c.level,0,4,'Niveau observé');if(!Number.isInteger(c.level))fail('Le niveau observé doit être entier.');}number(c.weight,0.1,10,'Coefficient');text(c.comment,'l’observation');text(c.action,'l’action de progrès');}
 for(const t of grid.tests){if(!ASSESSMENT_TEST_TYPES.includes(t.type))fail('Modalité d’évaluation inconnue.');text(t.label,'le libellé de l’épreuve',true);text(t.comment,'le commentaire de l’épreuve');number(t.weight,0.1,10,'Coefficient de l’épreuve');points(t.max,0.01,100000,'Barème de l’épreuve');if(t.score!==null)points(t.score,0,t.max,'Note de l’épreuve');if(!Array.isArray(t.questions)||t.questions.length>100)fail('100 questions maximum par QCM.');if(t.type!=='QCM'&&t.questions.length)fail('Les questions détaillées sont réservées au QCM.');ids(t.questions);for(const q of t.questions){text(q.label,'le libellé de la question',true);text(q.answer,'la réponse ou correction');points(q.max,0.01,100000,'Barème de la question');if(q.score!==null)points(q.score,0,q.max,'Note de la question');}if(t.type==='QCM'&&t.questions.length){const result=assessmentTestResult(t);points(result.max,0.01,100000,'Barème total du QCM');t.score=result.score;t.max=round(result.max);}}
 grid.summary=assessmentScore(grid);
 return grid;
}
export function validateAssessmentGrids(doc){
 for(const e of doc.employees){validateAssessmentGrid(e.baselineGrid);if(e.baselineGridHistory!==undefined){if(!Array.isArray(e.baselineGridHistory)||e.baselineGridHistory.length>100)fail('Historique de grille invalide.');for(const entry of e.baselineGridHistory)validateAssessmentGrid(entry.grid);}}
 for(const r of doc.records){for(const v of Object.values(r.evaluations||{}))validateAssessmentGrid(v.grid);for(const v of r.evaluationHistory||[])validateAssessmentGrid(v.grid);}
}
export function assessmentExportRows(grid,context={}){
 if(!grid)return [];
 return [...grid.criteria.map(c=>({...context,type:'Critère',famille:c.category,libelle:c.label,attendu:c.expected,niveau:c.level??'N/O',note:'',bareme:4,coefficient:c.weight,observation:c.comment,action:c.action})),...grid.tests.flatMap(t=>{const result=assessmentTestResult(t),base={...context,type:t.type,famille:'Épreuve',libelle:t.label,note:result.score??'N/O',bareme:result.max,coefficient:t.weight,observation:t.comment};return [base,...t.questions.map(q=>({...context,type:'Question QCM',epreuve:t.label,libelle:q.label,note:q.score??'N/O',bareme:q.max,reponse_correction:q.answer}))];})];
}
