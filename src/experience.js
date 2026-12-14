import {addHistoricalTraining,changeSessionDates,validateTrainingHistory} from '../shared/training-history.mjs';
import {removeEmployeeBatch,employeeDeletionSummary} from '../shared/employee-delete.mjs';
import {PMS_CATEGORIES,pmsScore,validatePms,summarizePms} from '../shared/pms.mjs';
import {employeeFields,suggestMapping,analyzeEmployees} from '../shared/employee-import.mjs';
import {summarizeDocument} from '../shared/insights.mjs';
window.WalyahExperience={addHistoricalTraining,changeSessionDates,validateTrainingHistory,removeEmployeeBatch,employeeDeletionSummary,PMS_CATEGORIES,pmsScore,validatePms,summarizePms,employeeFields,suggestMapping,analyzeEmployees,summarizeDocument};
