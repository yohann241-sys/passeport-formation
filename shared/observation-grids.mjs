// Référentiel d'observation : critères observables, à apprécier selon les procédures
// validées du service et le périmètre du manager. Aucun résultat clinique ni donnée
// nominative de patient n'est requis. Identifiants de grilles stables (V4.51).
import {serviceLabelKey} from './employee-service.mjs';
import {COMMON_OBSERVATION_DETAILS,TECHNICAL_OBSERVATION_DETAILS} from './observation-referential.mjs';
export const OBSERVATION_REFERENTIAL_VERSION='4.53';
export const MAX_OBSERVATION_CRITERIA=50;
export const COMMON_OBSERVATION_CRITERIA=COMMON_OBSERVATION_DETAILS.map(c=>c.label);
// Chaque ligne : identifiant stable, service, variantes de rattachement, critères techniques.
// Ils sont complémentaires au socle commun, et ne remplacent pas une habilitation.
const definitions=[
['accueil','Accueil',['Hôtesse d’accueil','Front office']],
['admissions-facturation','Admissions et facturation',['Accueil et facturation','Accueil / facturation','Accueil & facturation','Facturation','Admissions','Front et back office']],
['call-center','Call Center',['Centre d’appels','Centre appels']],
['soins','Soins',['Personnel soignant','Soins infirmiers','Infirmiers','Équipe soignante']],
['laboratoire','Laboratoire',['Biologie médicale','Labo','Pôle biologie médicale','Laboratoire central']],
['pratique-medicale','Pratique médicale',['Personnel médical','Médecins','Corps médical','Affaires médicales']],
['imagerie','Imagerie',['Imagerie médicale','Radiologie','Pôle imagerie','Imagerie et exploration fonctionnelle']],
['qualite','Qualité',['QHSE','Qualité et sécurité','Qualité hygiène sécurité environnement']],
['dch','DCH',['RH','Ressources humaines','Capital humain','Service RH']],
['academie','Walyah Académie',['Académie','Academie','Academy','Formation','Académie CDL']],
['administration','Administration',['Administratif','Secrétariat administratif']],
['operations','Opérations',['Direction des opérations','Opérations CDL']],
['restauration','Restauration',['Cuisine','Service restauration']],
['direction','Direction générale',['Direction','DG']],
['bureau-entrees','Bureau des entrées',['BDE','Bureau entrée','Bureau d’entrée']],
['saisie-cotation','Saisie et cotation',['Cotation','Saisie','Saisie & cotation']],
['secretariat-medical','Secrétariat médical',['Secrétaires médicales','Secrétaire médicale']],
['brancardage','Brancardage',['Brancardiers','Brancardier']],
['urgences','Urgences et soins critiques',['Urgences','Soins critiques','PSI 6']],
['maternite','Maternité / Femme et Mère',['Maternité','Femme et mère','Pôle femme et mère','Sages-femmes']],
['pediatrie','Nouveau-né, enfant et adolescent',['Pédiatrie','Pôle pédiatrique','Nouveau-né enfant adolescent']],
['chirurgie','Chirurgie et parcours périopératoire',['Chirurgie','Bloc opératoire','Parcours périopératoire']],
['medecine-adulte','Médecine adulte et maladies chroniques',['Médecine adulte','Maladies chroniques']],
['medecine-generale','Médecine générale',['Pôle médecine générale']],
['services-generaux','Services généraux',['Moyens généraux','Services Généraux','Moyens Généraux']],
['securite','Sécurité',['Agents de sécurité','Sécurité et accueil','Agent de sécurité']],
['entretien','Entretien',['Agents d’entretien','Hygiène et entretien','Nettoyage']],
['buanderie','Buanderie',['Lingerie','Linge']],
['achats-stocks','Achats et stocks',['Achats & stock','Achats et stock','Stock','Approvisionnement']],
['it','Systèmes d’information / IT',['IT','DSI','Informatique','Systèmes d’information','SI']],
['biomedical','Biomédical',['Maintenance biomédicale','Ingénierie biomédicale']],
['finance','Finance et comptabilité',['Finance','Comptabilité','DAF','Direction administrative et financière']],
['communication','Marketing et communication',['Marketing','Communication','Marketing & com']],
['hospitalisation','Hospitalisation',['G1','G3','Service hospitalisation']],
['prelevement','Prélèvement',['Prélèvements','Salle de prélèvement']],
['dentaire','Dentaire',['Cabinet dentaire','Odontologie']],
['controle-gestion','Contrôle de gestion',['Contrôleur de gestion']]
];
const common={id:'preset-service-common',name:'Socle commun · tous services',job:'Tous métiers',service:'',version:OBSERVATION_REFERENTIAL_VERSION,commonCount:COMMON_OBSERVATION_CRITERIA.length,criteria:[...COMMON_OBSERVATION_CRITERIA],details:COMMON_OBSERVATION_DETAILS};
export const SERVICE_OBSERVATION_GRIDS=[common,...definitions.map(([key,service,aliases])=>{
 const technical=TECHNICAL_OBSERVATION_DETAILS[key];
 if(!technical)throw Error('Référentiel métier manquant : '+key);
 const details=[...COMMON_OBSERVATION_DETAILS,...technical];
 return {id:'preset-service-'+key,name:'Observation · '+service,job:'Tous métiers',service,aliases,
 version:OBSERVATION_REFERENTIAL_VERSION,commonCount:COMMON_OBSERVATION_CRITERIA.length,criteria:details.map(c=>c.label),details};
})];
// Les anciennes observations conservent leurs libellés et appréciations exacts. Un
// critère historique n’est pas assimilé à un nouveau critère par rapprochement flou.
export function observationCriterionDetail(gridId,label){
 return SERVICE_OBSERVATION_GRIDS.find(g=>g.id===gridId)?.details.find(c=>c.label===label)||null;
}
export function recommendedObservationGrid(service){
 const key=serviceLabelKey(service);
 if(!key)return '';
 return SERVICE_OBSERVATION_GRIDS.find(g=>g.service&&[g.service,...g.aliases].some(s=>serviceLabelKey(s)===key))?.id||common.id;
}
export function orderObservationGrids(grids,service){
 const preferred=recommendedObservationGrid(service);
 return [...grids].sort((a,b)=>(a.id===preferred?-1:b.id===preferred?1:0));
}
