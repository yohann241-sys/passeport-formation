"""Générateur facultatif du modèle Excel ; nécessite openpyxl, pas utilisé au build."""
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter

headers = ['matricule', 'nom', 'prenom', 'email', 'service', 'code_formation', 'intitule_formation', 'date_seance', 'heure_debut', 'heure_fin', 'formateur_organisme', 'lieu', 'modalite', 'statut', 'presence', 'formation_externe', 'organisme_externe', 'justificatif', 'certificat_fichier', 'reference_session', 'date_demande', 'notes']
wb = Workbook()
wb.remove(wb.active)

def sheet(name, columns, rows):
    ws = wb.create_sheet(name)
    ws.append(columns)
    for row in rows:
        ws.append(row)
    ws.freeze_panes = 'A2'
    for cell in ws[1]:
        cell.fill = PatternFill('solid', fgColor='A3202B')
        cell.font = Font(name='Calibri', bold=True, color='FFFFFF')
        cell.alignment = Alignment(wrap_text=True, vertical='center')
    ws.row_dimensions[1].height = 38
    for index, column in enumerate(columns, 1):
        ws.column_dimensions[get_column_letter(index)].width = 44 if column in ['intitule_formation', 'justificatif', 'notes', 'certificat_fichier'] else 27
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.alignment = Alignment(wrap_text=True, vertical='top')
            cell.number_format = '@'
    ws.auto_filter.ref = ws.dimensions
    return ws

data = sheet('Formations', headers, [])
for row in data.iter_rows(min_row=2, max_row=2001, max_col=len(headers)):
    for cell in row:
        cell.number_format = '@'
data.auto_filter.ref = 'A1:V2001'
for column, values in {'M': ['Présentiel', 'Distanciel', 'Mixte'], 'N': ['Réalisée', 'Planifiée', 'Confirmée'], 'O': ['Présent', 'Absent', 'Excusé', 'À renseigner'], 'P': ['Oui', 'Non']}.items():
    validation = DataValidation(type='list', formula1='"' + ','.join(values) + '"', allow_blank=True)
    validation.showErrorMessage = True
    validation.error = 'Choisissez une valeur proposée.'
    data.add_data_validation(validation)
    validation.add(f'{column}2:{column}2001')

help_rows = [
    ['Principe', 'Une seule feuille Formations, une ligne par salarié et par séance. Plusieurs personnes et plusieurs formations distinctes peuvent figurer dans le même fichier.'],
    ['Exemple', 'Les exemples sont fictifs. Recopier et adapter les lignes utiles dans Formations. La feuille Exemples ne sera jamais importée automatiquement.'],
    ['Salarié', 'Identifier un dossier existant par matricule, email unique ou nom et prénom exacts. Pour les homonymes, renseigner le matricule.'],
    ['Nom tronqué', 'Un matricule unique doit être recoupé par un email unique, ou le service et l’autre champ de nom exact. Les cas non confirmés figurent dans Analyse manuelle.'],
    ['matricule', 'Identifiant recommandé, au format Texte pour conserver les zéros initiaux. Ne pas inventer de matricule.'],
    ['nom / prenom / service', 'Facultatifs si le matricule ou l’email suffit. S’ils sont renseignés, ils doivent correspondre au même salarié. Le service peut départager des homonymes.'],
    ['email', 'Facultatif. Utilisé uniquement si aucun matricule n’est renseigné ; doit correspondre à un seul salarié.'],
    ['code_formation / intitule_formation', 'Indiquer un code du catalogue ou un intitulé. Un intitulé exact et unique du catalogue retrouve son code. Un intitulé hors catalogue crée une formation à compléter. Ne pas renseigner un code et un intitulé contradictoires.'],
    ['date_seance', 'Obligatoire. AAAA-MM-JJ ou JJ/MM/AAAA, ou date Excel. Utiliser les dates réellement effectuées pour les formations passées.'],
    ['heure_debut / heure_fin', 'Obligatoires. HH:MM ; l’heure de fin doit être postérieure au début.'],
    ['formateur_organisme / lieu', 'Obligatoires. Nom réel du formateur ou organisme et lieu de réalisation.'],
    ['modalite', 'Obligatoire : Présentiel, Distanciel ou Mixte.'],
    ['statut', 'Obligatoire : Réalisée, Planifiée ou Confirmée. Une formation réalisée ne peut pas être future.'],
    ['presence', 'Présent, Absent, Excusé ou À renseigner. Vide = À renseigner. S’applique uniquement à la séance de la ligne. Pour une session non réalisée, laisser vide ou À renseigner.'],
    ['formation_externe / organisme_externe', 'Oui pour une formation externe et indiquer l’organisme ; sinon Non.'],
    ['justificatif', 'Obligatoire si Réalisée : référence de liste de présence, attestation, registre ou autre source réelle. Même référence pour les participants de la même session.'],
    ['certificat_fichier', 'Facultatif : nom exact du certificat PDF, PNG ou JPEG. Le fichier sera joint ensuite dans la session ou le passeport ; le nom seul ne téléverse pas le document.'],
    ['reference_session', 'Facultative pour une séance unique : regroupement automatique des lignes ayant la même formation, date, horaires, formateur et lieu. Pour une session sur plusieurs jours, utiliser la même référence sur toutes les lignes.'],
    ['Plusieurs journées', 'Fournir une ligne pour chaque participant et chaque séance de la référence, même en cas d’absence. Les présences de chaque jour restent distinctes. Pour des groupes ou programmes différents, utiliser des références distinctes.'],
    ['Informations communes', 'Pour une même référence : formation, statut, formateur, lieu, modalité, organisme, justificatif, date de demande et notes doivent être identiques. Le certificat dépend du salarié.'],
    ['date_demande', 'Facultative : date réelle de demande, au plus tard aujourd’hui. La date de saisie est conservée séparément.'],
    ['notes', 'Facultatives : remarque commune à la session.'],
    ['Vérification', 'Dans Planning & calendrier > Importer un groupe : choisir le fichier, vérifier les associations, puis Enregistrer dans les passeports. Les fichiers bloqués sont conservés automatiquement dans À examiner pour correction manuelle.'],
    ['Enregistrement', 'Le lot complet est enregistré directement dans la base de l’application. Une erreur empêche tout le lot. GitHub reçoit uniquement les évolutions du code.'],
    ['Doublons', 'Les doublons et identités ambiguës sont conservés dans À examiner. Corriger la ligne ou écarter un doublon avec un motif, puis valider le lot corrigé. Aucun dossier existant n’est écrasé.'],
    ['Limites', 'Classeur XLSX de 10 Mo maximum ; 2 000 lignes ; 200 sessions et 2 000 inscriptions par lot. Droits : administration, DCH ou Académie.'],
]
help_sheet = sheet('Aide', ['Champ / sujet', 'Consigne'], help_rows)
help_sheet.column_dimensions['A'].width = 35
help_sheet.column_dimensions['B'].width = 120
for index in range(2, help_sheet.max_row + 1):
    help_sheet.row_dimensions[index].height = 60

def example(matricule, nom, service, code, date, **kwargs):
    row = dict(matricule=matricule, nom=nom, prenom='Test', service=service, code_formation=code, date_seance=date, heure_debut='09:00', heure_fin='12:30', formateur_organisme='Académie CDL - exemple fictif', lieu='CDL', modalite='Présentiel', statut='Réalisée', presence='Présent', formation_externe='Non', justificatif='Registre de présence - exemple fictif à remplacer', notes='Exemple fictif à remplacer')
    row.update(kwargs)
    return [row.get(column, '') for column in headers]

sheet('Exemples', headers, [
    example('001', 'PREMIER', 'Accueil', 'F01', '04/11/2026'),
    example('002', 'DEUXIEME', 'Soins', 'F01', '04/11/2026'),
    example('001', 'PREMIER', 'Accueil', 'F02', '06/11/2026'),
    example('002', 'DEUXIEME', 'Soins', '', '10/11/2026', intitule_formation='Utilisation des extincteurs', formation_externe='Oui', organisme_externe='Organisme externe fictif', formateur_organisme='Organisme externe fictif', certificat_fichier='002_extincteurs.pdf'),
])
target = Path(__file__).resolve().parents[1] / 'web/documents/Modele_import_multiformations_CDL.xlsx'
wb.save(target)
print(target)

