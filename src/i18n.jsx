/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, useCallback } from 'react'

// Simple i18n without dependencies.
// Add a new language: add an entry to LANGUAGES and a matching block in TRANSLATIONS.

export const LANGUAGES = {
  de: { label: 'DE', name: 'Deutsch', locale: 'de-DE' },
  en: { label: 'EN', name: 'English', locale: 'en-GB' },
}

const TRANSLATIONS = {
  de: {
    // Navigation
    'nav.brand': 'WG Planer',
    'nav.dashboard': 'Dashboard',
    'nav.tasks': 'Aufgaben',
    'nav.absences': 'Abwesenheiten',
    'nav.mailCode': 'Mail-Code',
    'nav.roommates': 'Mitbewohner',
    'nav.logout': 'Logout',
    'lang.switch': 'Sprache wechseln',
    'theme.toDark': 'Dunkelmodus',
    'theme.toLight': 'Hellmodus',

    // Common
    'common.you': 'Du',
    'common.done': 'Erledigt',
    'common.weekly': 'Wöchentlich',
    'common.monthly': 'Monatlich',
    'common.monthlyTask': 'Monatsaufgabe',
    'common.prio': 'Prio {n}',
    'common.cancel': 'Abbrechen',
    'common.save': 'Speichern',
    'common.loading': 'Lade…',
    'common.errorOccurred': 'Fehler aufgetreten',

    // Floors
    'floor.EG': 'Erdgeschoss (EG)',
    'floor.OG1': '1. Obergeschoss (OG1)',
    'floor.OG2': '2. Obergeschoss (OG2)',
    'floorShort.EG': 'Erdgeschoss',
    'floorShort.OG1': '1. OG',
    'floorShort.OG2': '2. OG',

    // Login
    'login.title': 'WG Putzplan',
    'login.subtitleRegister': 'Neuen Mitbewohner anlegen',
    'login.subtitleLogin': 'Willkommen zurück! Bitte logge dich ein.',
    'login.errNameAndPassword': 'Bitte gib einen Namen und ein Passwort ein.',
    'login.errSelectAndPassword': 'Bitte wähle deinen Namen und gib ein Passwort ein.',
    'login.yourName': 'Dein Name',
    'login.namePlaceholder': 'Name eingeben...',
    'login.yourFloor': 'Dein Stockwerk',
    'login.pleaseSelect': 'Bitte wählen...',
    'login.setPassword': 'Setze ein Passwort',
    'login.yourPassword': 'Dein Passwort',
    'login.passwordPlaceholder': 'Passwort...',
    'login.createRoommate': 'Mitbewohner anlegen',
    'login.login': 'Einloggen',
    'login.backToLogin': 'Zurück zum Login',
    'login.registerHint': 'Noch Platz in der WG? Neu registrieren ({n}/5 belegt)',

    // Dashboard
    'dash.hello': 'Hallo, {name} 👋',
    'dash.subtitle': 'Hier ist der Putzplan für diese Woche.',
    'dash.myTasks': 'Deine aktuellen Aufgaben',
    'dash.myTask': 'Deine aktuelle Aufgabe',
    'dash.spontaneouslyAway': 'Spontan abwesend',
    'dash.confirmReassign': 'Bist du sicher? Deine Aufgabe wird abgegeben und die unwichtigste Aufgabe der Woche entfällt.',
    'dash.noTaskTitle': 'Du hast diese Woche keine Aufgabe!',
    'dash.noTaskSubtitle': 'Entweder bist du abwesend oder es gab keine Aufgaben für dich.',
    'dash.markDone': 'Aufgabe erledigt!',
    'dash.weekPlan': 'Gesamter Wochenplan',
    'dash.noAssignments': 'Keine Aufgaben für diese Woche generiert.',
    'dash.overdueFrom': 'Überfällig · Woche vom {date}',
    'dash.overdueAlertOne': 'Du hast 1 nicht erledigte Aufgabe aus einer Vorwoche. Sie bleibt bei dir, bis du sie erledigt hast.',
    'dash.overdueAlertMany': 'Du hast {n} nicht erledigte Aufgaben aus Vorwochen. Sie bleiben bei dir, bis du sie erledigt hast.',

    // Tasks
    'tasks.title': 'Aufgaben verwalten',
    'tasks.subtitle': 'Hier definierst du die Vorlagen für den Putzplan.',
    'tasks.new': 'Neue Aufgabe',
    'tasks.confirmDelete': 'Aufgabe wirklich löschen?',
    'tasks.fieldTitle': 'Titel',
    'tasks.titlePlaceholder': 'z.B. Küche putzen',
    'tasks.fieldDescription': 'Beschreibung',
    'tasks.fieldType': 'Typ',
    'tasks.fieldPriority': 'Priorität (1 = Sehr wichtig)',
    'tasks.fieldTitleEn': 'Titel (Englisch, optional)',
    'tasks.fieldDescriptionEn': 'Beschreibung (Englisch, optional)',
    'tasks.missingEn': 'Keine englische Übersetzung',
    'tasks.bathBadge': 'Bad {floor}',

    // Absences
    'abs.title': 'Abwesenheiten',
    'abs.subtitle': 'Trage hier ein, wann du nicht in der WG bist.',
    'abs.ruleLabel': 'Regel:',
    'abs.ruleText': 'Wenn du in einer Woche 3 oder mehr Tage abwesend bist, wirst du bei der Aufgabenverteilung für diese Woche automatisch übersprungen.',
    'abs.newTitle': 'Neue Abwesenheit eintragen',
    'abs.from': 'Von',
    'abs.to': 'Bis',
    'abs.submit': 'Eintragen',
    'abs.listTitle': 'Alle eingetragenen Abwesenheiten',
    'abs.empty': 'Keine Abwesenheiten eingetragen.',
    'abs.confirmDelete': 'Eintrag wirklich löschen?',

    // Admin
    'admin.title': 'Admin-Bereich',
    'admin.subtitle': 'Protokoll aller erledigten Aufgaben (Nur auf PC sichtbar)',
    'admin.logTitle': 'Todo-Log (Letzte 50)',
    'admin.loading': 'Lade Protokoll...',
    'admin.empty': 'Noch keine Aufgaben erledigt.',
    'admin.colDate': 'Datum & Uhrzeit',
    'admin.colRoommate': 'Mitbewohner',
    'admin.colTask': 'Aufgabe',
    'admin.colStatus': 'Status',

    // Mail code
    'mail.title': 'WG-Mail Code',
    'mail.subtitle': 'Sicherheitscode für das gemeinsame Outlook-Konto.',
    'mail.loadError': 'Code konnte nicht geladen werden',
    'mail.copied': 'Kopiert',
    'mail.copy': 'Kopieren',
    'mail.totpTitle': 'Authenticator-Code',
    'mail.totpHint': 'Beim Login „Code aus Authenticator-App verwenden“ wählen.',
    'mail.totpRemaining': 'Noch {n} s gültig, danach kommt automatisch ein neuer.',
    'mail.totpError': 'Fehler: {msg}',
    'mail.totpNotSetup': 'Noch nicht eingerichtet (WG_TOTP_SECRET fehlt).',
    'mail.mailTitle': 'Code per Mail',
    'mail.mailHint': 'Falls Microsoft einen Code per Mail schickt, erscheint er hier (max. {n} Min. alt).',
    'mail.receivedAgo': 'Empfangen vor {n} Min.',
    'mail.noCode': 'Gerade kein aktueller Code. Seite aktualisiert sich alle 10 s.',

    // Roommates
    'rm.title': 'Mitbewohner',
    'rm.subtitle': 'Bei Auszug oder vergessenem Passwort einen Platz freigeben.',
    'rm.loadError': 'Mitbewohner konnten nicht geladen werden',
    'rm.confirmSelf': 'Willst du dich wirklich selbst entfernen? Du wirst ausgeloggt und kannst dich danach neu registrieren.',
    'rm.confirmOther': '{name} wirklich entfernen?\n\nDer Platz wird frei, {name} kann sich danach neu registrieren (z. B. bei vergessenem Passwort) oder ein neuer Mitbewohner kann einziehen. Offene Aufgaben dieser Woche übernimmt, wer sich auf dem Platz neu anmeldet. Überfällige Aufgaben aus Vorwochen werden gelöscht.',
    'rm.removeFailed': 'Entfernen fehlgeschlagen',
    'rm.removed': '{name} wurde entfernt. Der Platz ist jetzt frei.',
    'rm.occupancy': 'WG ({used}/{total} belegt)',
    'rm.freeSlot': 'Freier Platz',
    'rm.remove': 'Entfernen',
    'rm.registerHint': 'Neue Mitbewohner registrieren sich auf der Login-Seite über „Neu registrieren“.',

    // Server errors (mapped from the German API messages)
    'srv.notLoggedIn': 'Nicht eingeloggt',
    'srv.sessionExpired': 'Sitzung abgelaufen, bitte neu einloggen',
    'srv.userNotFound': 'Mitbewohner nicht gefunden',
    'srv.invalidPassword': 'Ungültiges Passwort',
    'srv.registerFieldsRequired': 'Name, Passwort und Stockwerk sind erforderlich',
    'srv.nameExists': 'Dieser Name existiert bereits',
    'srv.wgFull': 'Die WG ist voll (Maximal 5 Mitbewohner)',
    'srv.slotAlreadyFree': 'Dieser Platz ist bereits frei',
    'srv.serverError': 'Server-Fehler',
    'nav.admin': "Admin",
    'adm.title': "Admin-Bereich",
    'adm.subtitle': "Alles, was in der WG passiert – und Werkzeuge zum Eingreifen.",
    'adm.loginHint': "Bitte das Admin-Passwort eingeben.",
    'adm.password': "Admin-Passwort",
    'adm.login': "Anmelden",
    'adm.logout': "Abmelden",
    'adm.tabOverview': "Übersicht",
    'adm.tabActivity': "Protokoll",
    'adm.weekOf': "Woche vom {date}",
    'adm.reload': "Aktualisieren",
    'adm.regenerate': "Woche neu verteilen",
    'adm.confirmRegenerate': "Alle offenen Aufgaben dieser Woche werden gelöscht und neu verteilt. Bereits erledigte bleiben. Fortfahren?",
    'adm.roommates': "Mitbewohner",
    'adm.colName': "Name",
    'adm.colDone': "Erledigt",
    'adm.colOverdue': "Überfällig",
    'adm.colLastDone': "Zuletzt erledigt",
    'adm.clearOverdue': "Erlassen",
    'adm.statsReset': "Statistik zurücksetzen",
    'adm.confirmStatsReset': "Gesamte Statistik zurücksetzen? Alle erledigten Aufgaben aus früheren Wochen werden endgültig gelöscht. Die aktuelle Woche und offene Aufgaben bleiben erhalten.",
    'adm.clearLog': "Protokoll leeren",
    'adm.confirmClearLog': "Gesamtes Protokoll endgültig löschen?",
    'act.admin.stats_reset': "Statistik zurückgesetzt ({count} erledigte Aufgaben gelöscht)",
    'act.admin.activity_cleared': "Protokoll geleert ({count} Einträge)",
    'adm.confirmClearOverdue': "{n} überfällige Aufgabe(n) von {name} löschen?",
    'adm.statsHint': "Statistik pro Platz: Wird ein Platz neu belegt, zählt die Historie des Platzes weiter.",
    'adm.assignments': "Aufgaben dieser Woche und überfällige",
    'adm.open': "Offen",
    'adm.markDone': "Als erledigt markieren",
    'adm.markOpen': "Wieder öffnen",
    'adm.delete': "Löschen",
    'adm.confirmDelete': "„{task}“ von {name} löschen?",
    'adm.chooseTask': "Aufgabe wählen…",
    'adm.choosePerson': "Person wählen…",
    'adm.add': "Hinzufügen",
    'adm.activity': "Aktivitätsprotokoll",
    'adm.noActivity': "Noch keine Einträge.",
    'adm.loadMore': "Ältere laden",
    'adm.filter.all': "Alle Ereignisse",
    'adm.filter.assignment': "Aufgaben",
    'adm.filter.admin': "Admin-Aktionen",
    'adm.filter.user': "Logins & Mitbewohner",
    'adm.filter.task': "Aufgabenvorlagen",
    'adm.filter.absence': "Abwesenheiten",
    'adm.filter.week': "Wochenverteilung",
    'act.user.login': "hat sich eingeloggt",
    'act.user.login_failed': "Fehlgeschlagener Login ({name})",
    'act.user.register': "hat sich registriert ({floor})",
    'act.user.logout': "hat sich ausgeloggt",
    'act.user.removed': "{name} wurde entfernt",
    'act.task.created': "Aufgabe „{task}“ angelegt",
    'act.task.updated': "Aufgabe „{task}“ geändert",
    'act.task.deleted': "Aufgabe „{task}“ gelöscht",
    'act.absence.created': "Abwesenheit {name}: {from} – {to}",
    'act.absence.deleted': "Abwesenheit {name} gelöscht ({from} – {to})",
    'act.week.generated': "Woche vom {week} verteilt ({count} Aufgaben)",
    'act.assignment.completed': "„{task}“ erledigt (zugeteilt: {assignee})",
    'act.assignment.handed_over': "Spontan abwesend: „{task}“ an {to} abgegeben, „{dropped}“ entfällt",
    'act.assignment.dropped': "Spontan abwesend: „{task}“ entfällt",
    'act.admin.login': "Admin-Login",
    'act.admin.login_failed': "Falsches Admin-Passwort",
    'act.admin.logout': "Admin abgemeldet",
    'act.admin.assignment_reassigned': "„{task}“ von {from} an {to} übertragen",
    'act.admin.assignment_completed': "„{task}“ von {assignee} als erledigt markiert",
    'act.admin.assignment_reopened': "„{task}“ von {assignee} wieder geöffnet",
    'act.admin.assignment_deleted': "„{task}“ von {assignee} gelöscht",
    'act.admin.assignment_created': "„{task}“ an {assignee} vergeben",
    'act.admin.week_regenerated': "Woche vom {week} neu verteilt ({count} Aufgaben)",
    'act.admin.overdue_cleared': "Überfällige Aufgaben von {name} erlassen ({count})",
    'srv.adminRequired': "Admin-Anmeldung erforderlich",
    'srv.adminWrong': "Admin-Passwort falsch",
    'srv.adminTooMany': "Zu viele Fehlversuche, bitte 15 Minuten warten",
    'srv.adminNotConfigured': "Admin-Passwort ist nicht eingerichtet (ADMIN_PASSWORD fehlt)",
    'srv.alreadyAssigned': "Diese Aufgabe ist diese Woche schon verteilt",
    'srv.taskNotFound': "Aufgabe nicht gefunden",
  },

  en: {
    'nav.brand': 'Flatshare Planner',
    'nav.dashboard': 'Dashboard',
    'nav.tasks': 'Tasks',
    'nav.absences': 'Absences',
    'nav.mailCode': 'Mail code',
    'nav.roommates': 'Flatmates',
    'nav.logout': 'Logout',
    'lang.switch': 'Change language',
    'theme.toDark': 'Dark mode',
    'theme.toLight': 'Light mode',

    'common.you': 'You',
    'common.done': 'Done',
    'common.weekly': 'Weekly',
    'common.monthly': 'Monthly',
    'common.monthlyTask': 'Monthly task',
    'common.prio': 'Prio {n}',
    'common.cancel': 'Cancel',
    'common.save': 'Save',
    'common.loading': 'Loading…',
    'common.errorOccurred': 'An error occurred',

    'floor.EG': 'Ground floor (EG)',
    'floor.OG1': '1st floor (OG1)',
    'floor.OG2': '2nd floor (OG2)',
    'floorShort.EG': 'Ground floor',
    'floorShort.OG1': '1st floor',
    'floorShort.OG2': '2nd floor',

    'login.title': 'Flatshare Cleaning Rota',
    'login.subtitleRegister': 'Add a new flatmate',
    'login.subtitleLogin': 'Welcome back! Please log in.',
    'login.errNameAndPassword': 'Please enter a name and a password.',
    'login.errSelectAndPassword': 'Please select your name and enter a password.',
    'login.yourName': 'Your name',
    'login.namePlaceholder': 'Enter name...',
    'login.yourFloor': 'Your floor',
    'login.pleaseSelect': 'Please select...',
    'login.setPassword': 'Set a password',
    'login.yourPassword': 'Your password',
    'login.passwordPlaceholder': 'Password...',
    'login.createRoommate': 'Add flatmate',
    'login.login': 'Log in',
    'login.backToLogin': 'Back to login',
    'login.registerHint': 'Room left in the flat? Register ({n}/5 taken)',

    'dash.hello': 'Hi, {name} 👋',
    'dash.subtitle': "Here is this week's cleaning rota.",
    'dash.myTasks': 'Your current tasks',
    'dash.myTask': 'Your current task',
    'dash.spontaneouslyAway': 'Away at short notice',
    'dash.confirmReassign': "Are you sure? Your task will be handed over and the week's least important task will be dropped.",
    'dash.noTaskTitle': "You don't have a task this week!",
    'dash.noTaskSubtitle': 'Either you are away or there were no tasks left for you.',
    'dash.markDone': 'Task done!',
    'dash.weekPlan': 'Full weekly rota',
    'dash.noAssignments': 'No tasks generated for this week.',
    'dash.overdueFrom': 'Overdue · week of {date}',
    'dash.overdueAlertOne': 'You have 1 unfinished task from a previous week. It stays with you until you complete it.',
    'dash.overdueAlertMany': 'You have {n} unfinished tasks from previous weeks. They stay with you until you complete them.',

    'tasks.title': 'Manage tasks',
    'tasks.subtitle': 'Define the templates for the cleaning rota here.',
    'tasks.new': 'New task',
    'tasks.confirmDelete': 'Really delete this task?',
    'tasks.fieldTitle': 'Title',
    'tasks.titlePlaceholder': 'e.g. Clean the kitchen',
    'tasks.fieldDescription': 'Description',
    'tasks.fieldType': 'Type',
    'tasks.fieldPriority': 'Priority (1 = very important)',
    'tasks.fieldTitleEn': 'Title (English, optional)',
    'tasks.fieldDescriptionEn': 'Description (English, optional)',
    'tasks.missingEn': 'No English translation',
    'tasks.bathBadge': 'Bathroom {floor}',

    'abs.title': 'Absences',
    'abs.subtitle': "Enter when you won't be at the flat.",
    'abs.ruleLabel': 'Rule:',
    'abs.ruleText': 'If you are away for 3 or more days in a week, you are automatically skipped when tasks are assigned for that week.',
    'abs.newTitle': 'Add new absence',
    'abs.from': 'From',
    'abs.to': 'To',
    'abs.submit': 'Add',
    'abs.listTitle': 'All absences',
    'abs.empty': 'No absences entered.',
    'abs.confirmDelete': 'Really delete this entry?',

    'admin.title': 'Admin area',
    'admin.subtitle': 'Log of all completed tasks (desktop only)',
    'admin.logTitle': 'Task log (last 50)',
    'admin.loading': 'Loading log...',
    'admin.empty': 'No tasks completed yet.',
    'admin.colDate': 'Date & time',
    'admin.colRoommate': 'Flatmate',
    'admin.colTask': 'Task',
    'admin.colStatus': 'Status',

    'mail.title': 'Flat mail code',
    'mail.subtitle': 'Security code for the shared Outlook account.',
    'mail.loadError': 'Could not load the code',
    'mail.copied': 'Copied',
    'mail.copy': 'Copy',
    'mail.totpTitle': 'Authenticator code',
    'mail.totpHint': 'At login, choose "Use a code from my authenticator app".',
    'mail.totpRemaining': 'Valid for {n} more s, then a new one appears automatically.',
    'mail.totpError': 'Error: {msg}',
    'mail.totpNotSetup': 'Not set up yet (WG_TOTP_SECRET missing).',
    'mail.mailTitle': 'Code by email',
    'mail.mailHint': 'If Microsoft sends a code by email, it shows up here (max. {n} min old).',
    'mail.receivedAgo': 'Received {n} min ago',
    'mail.noCode': 'No current code. This page refreshes every 10 s.',

    'rm.title': 'Flatmates',
    'rm.subtitle': 'Free up a spot when someone moves out or forgot their password.',
    'rm.loadError': 'Could not load flatmates',
    'rm.confirmSelf': 'Do you really want to remove yourself? You will be logged out and can register again afterwards.',
    'rm.confirmOther': 'Really remove {name}?\n\nThe spot becomes free; {name} can register again afterwards (e.g. after a forgotten password) or a new flatmate can move in. Whoever registers on the spot takes over this week\'s open tasks. Overdue tasks from previous weeks are deleted.',
    'rm.removeFailed': 'Removal failed',
    'rm.removed': '{name} was removed. The spot is now free.',
    'rm.occupancy': 'Flat ({used}/{total} taken)',
    'rm.freeSlot': 'Free spot',
    'rm.remove': 'Remove',
    'rm.registerHint': 'New flatmates register on the login page via "Register".',

    'srv.notLoggedIn': 'Not logged in',
    'srv.sessionExpired': 'Session expired, please log in again',
    'srv.userNotFound': 'Flatmate not found',
    'srv.invalidPassword': 'Invalid password',
    'srv.registerFieldsRequired': 'Name, password and floor are required',
    'srv.nameExists': 'This name already exists',
    'srv.wgFull': 'The flat is full (max. 5 flatmates)',
    'srv.slotAlreadyFree': 'This spot is already free',
    'srv.serverError': 'Server error',
    'nav.admin': "Admin",
    'adm.title': "Admin area",
    'adm.subtitle': "Everything that happens in the flat – and tools to step in.",
    'adm.loginHint': "Please enter the admin password.",
    'adm.password': "Admin password",
    'adm.login': "Log in",
    'adm.logout': "Log out",
    'adm.tabOverview': "Overview",
    'adm.tabActivity': "Activity log",
    'adm.weekOf': "Week of {date}",
    'adm.reload': "Refresh",
    'adm.regenerate': "Redistribute week",
    'adm.confirmRegenerate': "All open tasks of this week will be deleted and distributed again. Completed ones stay. Continue?",
    'adm.roommates': "Flatmates",
    'adm.colName': "Name",
    'adm.colDone': "Done",
    'adm.colOverdue': "Overdue",
    'adm.colLastDone': "Last completed",
    'adm.clearOverdue': "Forgive",
    'adm.statsReset': "Reset statistics",
    'adm.confirmStatsReset': "Reset all statistics? All completed tasks from previous weeks will be deleted permanently. The current week and open tasks are kept.",
    'adm.clearLog': "Clear log",
    'adm.confirmClearLog': "Delete the entire activity log permanently?",
    'act.admin.stats_reset': "Statistics reset ({count} completed tasks deleted)",
    'act.admin.activity_cleared': "Activity log cleared ({count} entries)",
    'adm.confirmClearOverdue': "Delete {n} overdue task(s) of {name}?",
    'adm.statsHint': "Statistics per spot: when a spot is taken over, its history keeps counting.",
    'adm.assignments': "This week's and overdue tasks",
    'adm.open': "Open",
    'adm.markDone': "Mark as done",
    'adm.markOpen': "Reopen",
    'adm.delete': "Delete",
    'adm.confirmDelete': "Delete \"{task}\" of {name}?",
    'adm.chooseTask': "Choose task…",
    'adm.choosePerson': "Choose person…",
    'adm.add': "Add",
    'adm.activity': "Activity log",
    'adm.noActivity': "No entries yet.",
    'adm.loadMore': "Load older",
    'adm.filter.all': "All events",
    'adm.filter.assignment': "Tasks",
    'adm.filter.admin': "Admin actions",
    'adm.filter.user': "Logins & flatmates",
    'adm.filter.task': "Task templates",
    'adm.filter.absence': "Absences",
    'adm.filter.week': "Weekly distribution",
    'act.user.login': "logged in",
    'act.user.login_failed': "Failed login ({name})",
    'act.user.register': "registered ({floor})",
    'act.user.logout': "logged out",
    'act.user.removed': "{name} was removed",
    'act.task.created': "Created task \"{task}\"",
    'act.task.updated': "Changed task \"{task}\"",
    'act.task.deleted': "Deleted task \"{task}\"",
    'act.absence.created': "Absence {name}: {from} – {to}",
    'act.absence.deleted': "Deleted absence of {name} ({from} – {to})",
    'act.week.generated': "Week of {week} distributed ({count} tasks)",
    'act.assignment.completed': "\"{task}\" done (assigned to {assignee})",
    'act.assignment.handed_over': "Away at short notice: \"{task}\" handed to {to}, \"{dropped}\" dropped",
    'act.assignment.dropped': "Away at short notice: \"{task}\" dropped",
    'act.admin.login': "Admin login",
    'act.admin.login_failed': "Wrong admin password",
    'act.admin.logout': "Admin logged out",
    'act.admin.assignment_reassigned': "\"{task}\" moved from {from} to {to}",
    'act.admin.assignment_completed': "\"{task}\" of {assignee} marked as done",
    'act.admin.assignment_reopened': "\"{task}\" of {assignee} reopened",
    'act.admin.assignment_deleted': "\"{task}\" of {assignee} deleted",
    'act.admin.assignment_created': "\"{task}\" given to {assignee}",
    'act.admin.week_regenerated': "Week of {week} redistributed ({count} tasks)",
    'act.admin.overdue_cleared': "Forgave overdue tasks of {name} ({count})",
    'srv.adminRequired': "Admin login required",
    'srv.adminWrong': "Wrong admin password",
    'srv.adminTooMany': "Too many failed attempts, please wait 15 minutes",
    'srv.adminNotConfigured': "Admin password is not set up (ADMIN_PASSWORD missing)",
    'srv.alreadyAssigned': "This task is already assigned this week",
    'srv.taskNotFound': "Task not found",
  },
}

// The API returns German error texts -> map them to keys so they get translated too
const SERVER_ERRORS = Object.fromEntries(
  Object.entries(TRANSLATIONS.de)
    .filter(([key]) => key.startsWith('srv.'))
    .map(([key, text]) => [text, key])
)
SERVER_ERRORS['User not found'] = 'srv.userNotFound'

const STORAGE_KEY = 'lang'

function detectLanguage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored && LANGUAGES[stored]) return stored
  } catch {
    // ignore
  }
  const browser = (navigator.language || 'de').slice(0, 2).toLowerCase()
  return LANGUAGES[browser] ? browser : 'de'
}

function interpolate(text, vars) {
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m))
}

const I18nContext = createContext(null)

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(detectLanguage)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((next) => {
    if (!LANGUAGES[next]) return
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // ignore
    }
  }, [])

  const t = useCallback((key, vars) => {
    const text = TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.de[key] ?? key
    return interpolate(text, vars)
  }, [lang])

  // Translate a known server error message, otherwise return it unchanged
  const tError = useCallback((message) => {
    const key = SERVER_ERRORS[message]
    return key ? t(key) : message
  }, [t])

  // Task texts come from the database: use the English version if there is one
  const taskTitle = useCallback((task) => (lang === 'en' && task?.title_en) || task?.title || '', [lang])
  const taskDescription = useCallback((task) => (lang === 'en' && task?.description_en) || task?.description || '', [lang])

  const value = { lang, setLang, t, tError, taskTitle, taskDescription, locale: LANGUAGES[lang].locale }
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n() {
  const ctx = useContext(I18nContext)
  if (!ctx) throw new Error('useI18n must be used inside <LanguageProvider>')
  return ctx
}

export function LanguageSwitcher({ className = '' }) {
  const { lang, setLang, t } = useI18n()
  return (
    <div className={`lang-switch ${className}`} role="group" aria-label={t('lang.switch')}>
      {Object.entries(LANGUAGES).map(([code, info]) => (
        <button
          key={code}
          type="button"
          onClick={() => setLang(code)}
          className={`lang-switch-btn ${lang === code ? 'active' : ''}`}
          aria-pressed={lang === code}
          title={info.name}
        >
          {info.label}
        </button>
      ))}
    </div>
  )
}
