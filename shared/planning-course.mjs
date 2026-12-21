// Référence interne d'un module saisi dans une planification : aucune compétence
// ni évaluation n'est inventée. Les informations manquantes sont explicites.
export const MANUAL_PLANNING_GROUP='Hors catalogue';
export function planningCourse(id,input){
 const clean=(value,label,max,required=false)=>{
  if(typeof value!=='string')throw Error('Champ invalide : '+label);
  const v=value.trim();
  if(required&&!v)throw Error('Renseignez '+label+'.');
  if(v.length>max)throw Error('Champ trop long : '+label+' (maximum '+max+' caractères).');
  return v;
 };
 if(typeof id!=='string'||!/^HC-[A-Z0-9]{8,32}$/.test(id))throw Error('Code du module hors catalogue invalide.');
 return {id,title:clean(input.title,'l’intitulé du module',180,true),group:MANUAL_PLANNING_GROUP,groupIndex:8,
  audience:clean(input.audience??'','le public cible',500)||'Public cible à renseigner.',
  objective:clean(input.objective??'','l’objectif général',1500)||'Objectif pédagogique à renseigner.',
  specificObjectives:clean(input.specificObjectives??'','les objectifs pédagogiques spécifiques',2500),
  behavioralObjectives:clean(input.behavioralObjectives??'','les objectifs comportementaux',2500),
  practice:'Modalité pratique à préciser.',kpi:'Indicateur à définir.',j0:'Modalités d’évaluation des acquis à définir.',terrain:'Modalités de suivi terrain à définir.',
  hours:null,priority:'À arbitrer',source:'Saisie manuelle · planification hors catalogue',proposed:true,planningOnly:true};
}
