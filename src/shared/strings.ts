export type Language = 'en' | 'ro'

export const APP_NAME = 'Car Logbook'

const en = {
  calendar: {
    estimated: 'estimated',
    estimatedNote: 'Date estimated from your recent odometer readings.',
    carFallback: 'Car',
  },
  tabs: { due: 'Due next', cars: 'Cars', add: 'Add', reminders: 'Reminders', settings: 'Settings' },
  app: {
    mainNav: 'Main',
    openFailed: (error: string) => `The logbook could not be opened. Close the app and open it again. (${error})`,
    opening: 'Opening your logbook…',
    newEntry: 'New entry',
    addCarFirst: 'Add a car first.',
    addCar: 'Add car',
  },
  settings: {
    title: 'Settings',
    language: 'Language',
    saveFailed: 'The setting could not be saved.',
    results: {
      uploaded: 'Backed up.',
      skipped_empty: 'Nothing to back up yet.',
      skipped_clean: 'Already backed up.',
      unreachable: 'The home lab could not be reached. Check that Tailscale is on.',
      rejected: 'The home lab refused the backup. Export a backup file to keep a copy.',
    },
    newerFile: 'That file comes from a newer version of Car Logbook. Update the app first. Nothing was changed.',
    notABackup: 'That file is not a Car Logbook backup. Nothing was changed.',
    confirmImport: (when: string) => `Replace the data on this phone with the file from ${when}?`,
    imported: 'Imported.',
    importFailed: 'The file could not be imported. Nothing was changed.',
    backup: 'Backup',
    lastBackup: (when: string | null) => `Last backup: ${when ?? 'never'}`,
    dirtySince: (when: string) => `Changes not yet backed up, since ${when}.`,
    backUpNow: 'Back up now',
    backUpFailed: 'The backup failed. Try again.',
    showBackups: 'Show backups',
    exportFile: 'Export backup file',
    exportFailed: 'The file could not be made.',
    noBackups: 'No backups on the home lab yet.',
    restored: 'Restored.',
    importField: 'Import a backup file',
    calendar: 'Calendar',
    calendarMode: 'Calendar reminders',
    feedOption: 'Subscribed calendar (updates itself)',
    oneoffOption: 'One file per reminder',
    feedAddress: 'Calendar address',
    subscribe: 'Subscribe',
    feedHelp: 'Tap Subscribe, or copy the address and open iPhone Settings, Calendar accounts, Add Account, Other, Add Subscribed Calendar. Keep alerts on. The calendar shows your last backup.',
    oneoffHelp: 'Use "Add to calendar" on the Due next screen. If you subscribed before, remove that calendar in iPhone Settings to avoid double events.',
    money: 'Money',
    currency: 'Currency',
  },
  firstRun: {
    title: 'Add to Home Screen first',
    why: 'Entries made in a browser tab stay in the browser, apart from the app.',
    share: 'Tap the Share button in Safari.',
    choose: 'Choose',
    addToHome: 'Add to Home Screen',
    open: 'Open',
    fromHome: 'from your home screen.',
  },
  needsHttps: {
    title: 'Open the https address',
    why: 'The app cannot run on an address that starts with http://. Open it at your Tailscale address, which starts with https://.',
    dataStays: 'Your saved data stays with that address.',
  },
  restore: {
    title: 'Restore your logbook?',
    intro: 'Your home lab has backups. Pick one to restore, or start empty. The old backups are kept either way.',
    startEmpty: 'Start empty',
    confirm: (when: string) => `Replace the data on this phone with the backup from ${when}?`,
    failed: 'That backup could not be restored. Nothing was changed.',
    counts: (cars: number, entries: number, reminders: number) => `${cars} cars · ${entries} entries · ${reminders} reminders`,
  },
}

export type Strings = typeof en

export const ro: Strings = {
  calendar: {
    estimated: 'estimat',
    estimatedNote: 'Dată estimată din ultimele citiri ale kilometrajului.',
    carFallback: 'Mașină',
  },
  tabs: { due: 'Scadențe', cars: 'Mașini', add: 'Adaugă', reminders: 'Mementouri', settings: 'Setări' },
  app: {
    mainNav: 'Principal',
    openFailed: (error) => `Jurnalul nu a putut fi deschis. Închide aplicația și deschide-o din nou. (${error})`,
    opening: 'Se deschide jurnalul…',
    newEntry: 'Înregistrare nouă',
    addCarFirst: 'Mai întâi adaugă o mașină.',
    addCar: 'Adaugă mașină',
  },
  settings: {
    title: 'Setări',
    language: 'Limbă',
    saveFailed: 'Setarea nu a putut fi salvată.',
    results: {
      uploaded: 'Copie de rezervă salvată.',
      skipped_empty: 'Încă nu există nimic de salvat.',
      skipped_clean: 'Copia de rezervă este deja la zi.',
      unreachable: 'Serverul de acasă nu a putut fi contactat. Verifică dacă Tailscale este pornit.',
      rejected: 'Serverul de acasă a refuzat copia de rezervă. Exportă un fișier ca să păstrezi o copie.',
    },
    newerFile: 'Fișierul provine dintr-o versiune mai nouă de Car Logbook. Actualizează mai întâi aplicația. Nu s-a schimbat nimic.',
    notABackup: 'Fișierul nu este o copie de rezervă Car Logbook. Nu s-a schimbat nimic.',
    confirmImport: (when) => `Înlocuiești datele de pe acest telefon cu fișierul din ${when}?`,
    imported: 'Importat.',
    importFailed: 'Fișierul nu a putut fi importat. Nu s-a schimbat nimic.',
    backup: 'Copie de rezervă',
    lastBackup: (when) => `Ultima copie: ${when ?? 'niciodată'}`,
    dirtySince: (when) => `Există modificări nesalvate în copie, din ${when}.`,
    backUpNow: 'Salvează copia acum',
    backUpFailed: 'Copia de rezervă nu a reușit. Încearcă din nou.',
    showBackups: 'Arată copiile',
    exportFile: 'Exportă fișierul',
    exportFailed: 'Fișierul nu a putut fi creat.',
    noBackups: 'Încă nu există copii pe serverul de acasă.',
    restored: 'Restaurat.',
    importField: 'Importă un fișier de rezervă',
    calendar: 'Calendar',
    calendarMode: 'Mementouri în calendar',
    feedOption: 'Calendar abonat (se actualizează singur)',
    oneoffOption: 'Un fișier pentru fiecare memento',
    feedAddress: 'Adresa calendarului',
    subscribe: 'Abonează-te',
    feedHelp: 'Apasă Abonează-te sau copiază adresa și deschide Configurări pe iPhone, Conturi calendar, Adaugă cont, Altul, Adaugă calendar abonat. Lasă alertele pornite. Calendarul arată ultima copie de rezervă.',
    oneoffHelp: 'Folosește „Adaugă în calendar” pe ecranul Scadențe. Dacă te-ai abonat înainte, șterge acel calendar din Configurări pe iPhone ca să nu ai evenimente duble.',
    money: 'Bani',
    currency: 'Monedă',
  },
  firstRun: {
    title: 'Mai întâi adaugă pe ecranul principal',
    why: 'Ce notezi într-o filă de browser rămâne în browser, separat de aplicație.',
    share: 'Apasă butonul de partajare din Safari.',
    choose: 'Alege',
    addToHome: 'Adaugă pe ecranul principal',
    open: 'Deschide',
    fromHome: 'de pe ecranul principal.',
  },
  needsHttps: {
    title: 'Deschide adresa https',
    why: 'Aplicația nu poate rula la o adresă care începe cu http://. Deschide-o la adresa ta Tailscale, care începe cu https://.',
    dataStays: 'Datele salvate rămân la acea adresă.',
  },
  restore: {
    title: 'Restaurezi jurnalul?',
    intro: 'Serverul de acasă are copii de rezervă. Alege una de restaurat sau începe de la zero. Copiile vechi se păstrează oricum.',
    startEmpty: 'Începe de la zero',
    confirm: (when) => `Înlocuiești datele de pe acest telefon cu copia din ${when}?`,
    failed: 'Copia nu a putut fi restaurată. Nu s-a schimbat nimic.',
    counts: (cars, entries, reminders) =>
      `${roCount(cars, 'mașină', 'mașini')} · ${roCount(entries, 'înregistrare', 'înregistrări')} · ${roCount(reminders, 'memento', 'mementouri')}`,
  },
}

export const STRINGS: Record<Language, Strings> = { en, ro }

export const languageOf = (prefs: { language?: Language }): Language => prefs.language ?? 'en'

export const phoneLanguage = (tag: string): Language => (tag.toLowerCase().startsWith('ro') ? 'ro' : 'en')

const roPlural = new Intl.PluralRules('ro')

/** Romanian counting: "1 lună", "19 luni", "20 de luni". */
export function roCount(n: number, one: string, many: string): string {
  const form = roPlural.select(n)
  return form === 'one' ? `${n} ${one}` : form === 'few' ? `${n} ${many}` : `${n} de ${many}`
}
