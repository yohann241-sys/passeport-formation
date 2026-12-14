import {GROUP_SESSION_COLUMNS,GROUP_PARTICIPANT_COLUMNS,analyzeGroupWorkbook,addGroupTrainings,sessionExportRows} from '../shared/group-training.mjs';
import {MIXED_TRAINING_COLUMNS,analyzeMixedTrainingRows,mixedImportField} from '../shared/mixed-training-import.mjs';
import {analyzeImportSource,validateImportReviews} from '../shared/import-review.mjs';
import {addHistoricalTraining,changeSessionDates,validateTrainingHistory} from '../shared/training-history.mjs';
import {removeEmployeeBatch,employeeDeletionSummary} from '../shared/employee-delete.mjs';
import {PMS_CATEGORIES,pmsScore,validatePms,summarizePms} from '../shared/pms.mjs';
import {employeeFields,suggestMapping,analyzeEmployees} from '../shared/employee-import.mjs';
import {summarizeDocument} from '../shared/insights.mjs';
window.WalyahExperience={mixedImportField,analyzeImportSource,validateImportReviews,MIXED_TRAINING_COLUMNS,analyzeMixedTrainingRows,GROUP_SESSION_COLUMNS,GROUP_PARTICIPANT_COLUMNS,analyzeGroupWorkbook,addGroupTrainings,sessionExportRows,addHistoricalTraining,changeSessionDates,validateTrainingHistory,removeEmployeeBatch,employeeDeletionSummary,PMS_CATEGORIES,pmsScore,validatePms,summarizePms,employeeFields,suggestMapping,analyzeEmployees,summarizeDocument};
