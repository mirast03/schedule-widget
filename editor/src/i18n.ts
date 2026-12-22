// UI texts in English (default), Kazakh and Russian.
import type { Lang, Weekday } from './core/types'

const en = {
  // widget
  now: 'NOW',
  left: 'left',
  untilStart: 'until start',
  firstClass: 'FIRST CLASS',
  nextClass: 'NEXT CLASS',
  next: 'Next',
  inTime: 'in {t}',
  noClassesToday: 'No classes today 🎉',
  doneForToday: 'Done for today 🎉',
  nextOn: 'Next: {day}, {time}',
  tomorrow: 'tomorrow',
  yesterday: 'yesterday',
  prevDay: 'Previous day',
  nextDay: 'Next day',
  emptyTitle: 'No schedule yet',
  emptyHint: 'Tap ⚙ to add your classes',
  addSchedule: 'Add schedule',
  settings: 'Settings',
  // settings
  title: 'Schedule',
  back: 'Back',
  today: 'Today',
  prevMonth: 'Previous month',
  nextMonth: 'Next month',
  everyHint: 'Classes of this day repeat every week',
  noClassesDay: 'No classes on this day',
  addClass: 'Add class',
  copyDay: 'Copy day',
  onlyDate: 'only {date}',
  overlapsWith: 'Overlaps with {name} {time}',
  // class form
  newClass: 'New class',
  editClass: 'Edit class',
  subject: 'Subject',
  subjectPlaceholder: 'e.g. Calculus',
  color: 'Color',
  customColor: 'Custom color',
  colorShared: 'Every “{name}” class has this color',
  start: 'Start',
  duration: 'Duration, min',
  ends: 'Ends at {time}',
  room: 'Room',
  roomPlaceholder: 'e.g. A-204',
  repeatsWeekly: 'Repeats: {every}',
  onlyOn: 'Only on {date}',
  afterMidnight: 'The class must end before midnight',
  save: 'Save',
  cancel: 'Cancel',
  delete: 'Delete',
  deleteClassQ: 'Delete this class?',
  deleteWeeklyNote: 'It repeats every week and will be removed from all weeks.',
  // weekly switch
  weeklyOffTitle: 'Keep these classes only on {date}?',
  weeklyOffText: 'They will disappear from other weeks.',
  weeklyOffOk: 'Only this date',
  // copy day
  copyTitle: 'Copy {day} to…',
  copyPick: 'Pick a day',
  copyHasClasses: 'That day already has classes: {n}.',
  copyAdd: 'Add to them',
  copyReplace: 'Replace them',
  copyDo: 'Copy',
  copied: 'Copied to {date}',
  copyNothing: 'These classes already repeat on that day.',
  // subjects
  subjects: 'Subjects',
  noSubjects: 'Subjects appear here when you add classes',
  deleteSubjectQ: 'Delete “{name}”?',
  deleteSubjectText: 'Its classes will be deleted too: {n}.',
  // language
  language: 'Language',
  // backup and transfer
  data: 'Backup & transfer',
  dataHint: 'Your schedule is stored only on this device. Save a file or copy the code to move it to another device.',
  exportFile: 'Save file',
  copyCode: 'Copy code',
  codeCopied: 'Code copied',
  copyFailed: 'Could not copy. Select the code and copy it by hand:',
  import: 'Import',
  importTitle: 'Import a schedule',
  importPaste: 'Paste a schedule code or JSON',
  chooseFile: 'Choose file',
  importReplaceQ: 'Replace your schedule with the imported one?',
  importSummary: 'Subjects: {subjects}, classes: {classes}.',
  imported: 'Schedule imported',
  errEmpty: 'Paste a code or choose a file',
  errNotSchedule: 'This is not a schedule file or code',
  errNewerVersion: 'This schedule was made by a newer version. Update the app.',
  errInvalid: 'The schedule is damaged ({detail})',
  loadExample: 'Load example',
  loadExampleQ: 'Replace your schedule with an example?',
  clearAll: 'Delete everything',
  clearAllQ: 'Delete all subjects and classes?',
  clearAllText: 'Save a file first if you may need it later.',
  widgets: 'Widgets',
  sendToMac: 'Send to Mac widget',
  sendToMacHint: 'Opens the Schedule Widget app on this Mac and updates its widget. Send again after every change.',
  howToInstall: 'How to install the Mac widget',
  iphoneStep1: '1. Install the free Scriptable app.',
  openAppStore: 'Open the App Store',
  iphoneStep2: '2. Copy the widget script. In Scriptable tap +, paste it, and rename the script to “Schedule Widget”.',
  copyScript: 'Copy widget script',
  scriptCopied: 'Script copied',
  scriptCopyFailed: 'Could not copy. Select the script below and copy it by hand:',
  iphoneStep3: '3. Send your schedule to the widget. Send again after every change.',
  sendToIphone: 'Send to iPhone widget',
  iphoneStep4: '4. Touch and hold the Home Screen → + → Scriptable → Add Widget. Tap the new widget and choose “Schedule Widget” as the Script.',
  stepByStep: 'Step-by-step guide',
  fromWidget: 'Schedule loaded from the widget',
  keptNewer: 'This editor has newer changes than the widget. Send them to the widget.',
  notSent: 'The widget does not have your latest changes yet.',
  deleted: 'Deleted',
  nameTaken: 'Another subject already has this name',
  changeColor: 'Change color',
  ok: 'OK',
}

export type Key = keyof typeof en
type Dict = Record<Key, string>

const ru: Dict = {
  now: 'СЕЙЧАС',
  left: 'осталось',
  untilStart: 'до начала',
  firstClass: 'ПЕРВАЯ ПАРА',
  nextClass: 'СЛЕДУЮЩАЯ ПАРА',
  next: 'Далее',
  inTime: 'через {t}',
  noClassesToday: 'Сегодня пар нет 🎉',
  doneForToday: 'На сегодня всё 🎉',
  nextOn: 'Дальше: {day}, {time}',
  tomorrow: 'завтра',
  yesterday: 'вчера',
  prevDay: 'Предыдущий день',
  nextDay: 'Следующий день',
  emptyTitle: 'Расписания пока нет',
  emptyHint: 'Нажмите ⚙, чтобы добавить пары',
  addSchedule: 'Добавить расписание',
  settings: 'Настройки',
  title: 'Расписание',
  back: 'Назад',
  today: 'Сегодня',
  prevMonth: 'Предыдущий месяц',
  nextMonth: 'Следующий месяц',
  everyHint: 'Пары этого дня повторяются каждую неделю',
  noClassesDay: 'В этот день пар нет',
  addClass: 'Добавить пару',
  copyDay: 'Скопировать день',
  onlyDate: 'только {date}',
  overlapsWith: 'Пересекается с {name} {time}',
  newClass: 'Новая пара',
  editClass: 'Изменить пару',
  subject: 'Предмет',
  subjectPlaceholder: 'например, Математика',
  color: 'Цвет',
  customColor: 'Свой цвет',
  colorShared: 'Этот цвет у всех пар «{name}»',
  start: 'Начало',
  duration: 'Длительность, мин',
  ends: 'Закончится в {time}',
  room: 'Кабинет',
  roomPlaceholder: 'например, 204',
  repeatsWeekly: 'Повтор: {every}',
  onlyOn: 'Только {date}',
  afterMidnight: 'Пара должна закончиться до полуночи',
  save: 'Сохранить',
  cancel: 'Отмена',
  delete: 'Удалить',
  deleteClassQ: 'Удалить эту пару?',
  deleteWeeklyNote: 'Она повторяется каждую неделю и удалится из всех недель.',
  weeklyOffTitle: 'Оставить эти пары только на {date}?',
  weeklyOffText: 'Из других недель они пропадут.',
  weeklyOffOk: 'Только эта дата',
  copyTitle: 'Скопировать {day} на…',
  copyPick: 'Выберите день',
  copyHasClasses: 'В этот день уже есть пары: {n}.',
  copyAdd: 'Добавить к ним',
  copyReplace: 'Заменить их',
  copyDo: 'Скопировать',
  copied: 'Скопировано на {date}',
  copyNothing: 'Эти пары уже повторяются в тот день.',
  subjects: 'Предметы',
  noSubjects: 'Предметы появятся, когда вы добавите пары',
  deleteSubjectQ: 'Удалить «{name}»?',
  deleteSubjectText: 'Его пары тоже удалятся: {n}.',
  language: 'Язык',
  data: 'Копия и перенос',
  dataHint: 'Расписание хранится только на этом устройстве. Чтобы перенести его, сохраните файл или скопируйте код.',
  exportFile: 'Сохранить файл',
  copyCode: 'Скопировать код',
  codeCopied: 'Код скопирован',
  copyFailed: 'Не удалось скопировать. Выделите код и скопируйте вручную:',
  import: 'Импорт',
  importTitle: 'Импорт расписания',
  importPaste: 'Вставьте код расписания или JSON',
  chooseFile: 'Выбрать файл',
  importReplaceQ: 'Заменить ваше расписание импортированным?',
  importSummary: 'Предметов: {subjects}, пар: {classes}.',
  imported: 'Расписание импортировано',
  errEmpty: 'Вставьте код или выберите файл',
  errNotSchedule: 'Это не файл и не код расписания',
  errNewerVersion: 'Расписание создано более новой версией. Обновите приложение.',
  errInvalid: 'Расписание повреждено ({detail})',
  loadExample: 'Загрузить пример',
  loadExampleQ: 'Заменить ваше расписание примером?',
  clearAll: 'Удалить всё',
  clearAllQ: 'Удалить все предметы и пары?',
  clearAllText: 'Если может пригодиться, сначала сохраните файл.',
  widgets: 'Виджеты',
  sendToMac: 'Отправить в виджет Mac',
  sendToMacHint: 'Откроет приложение Schedule Widget на этом Mac и обновит виджет. Отправляйте после каждого изменения.',
  howToInstall: 'Как установить виджет для Mac',
  iphoneStep1: '1. Установите бесплатное приложение Scriptable.',
  openAppStore: 'Открыть App Store',
  iphoneStep2: '2. Скопируйте скрипт виджета. В Scriptable нажмите +, вставьте его и переименуйте скрипт в «Schedule Widget».',
  copyScript: 'Скопировать скрипт виджета',
  scriptCopied: 'Скрипт скопирован',
  scriptCopyFailed: 'Не удалось скопировать. Выделите скрипт ниже и скопируйте вручную:',
  iphoneStep3: '3. Отправьте расписание в виджет. Отправляйте после каждого изменения.',
  sendToIphone: 'Отправить в виджет iPhone',
  iphoneStep4: '4. Удерживайте палец на экране «Домой» → + → Scriptable → «Добавить виджет». Нажмите на новый виджет и выберите Script «Schedule Widget».',
  stepByStep: 'Подробная инструкция',
  fromWidget: 'Расписание загружено из виджета',
  keptNewer: 'В редакторе изменения новее, чем в виджете. Отправьте их в виджет.',
  notSent: 'В виджете ещё нет ваших последних изменений.',
  deleted: 'Удалено',
  nameTaken: 'Предмет с таким названием уже есть',
  changeColor: 'Изменить цвет',
  ok: 'OK',
}

const kk: Dict = {
  now: 'ҚАЗІР',
  left: 'қалды',
  untilStart: 'басталуына',
  firstClass: 'АЛҒАШҚЫ САБАҚ',
  nextClass: 'КЕЛЕСІ САБАҚ',
  next: 'Келесі',
  inTime: '{t} кейін',
  noClassesToday: 'Бүгін сабақ жоқ 🎉',
  doneForToday: 'Бүгінгі сабақтар бітті 🎉',
  nextOn: 'Келесі: {day}, {time}',
  tomorrow: 'ертең',
  yesterday: 'кеше',
  prevDay: 'Алдыңғы күн',
  nextDay: 'Келесі күн',
  emptyTitle: 'Кесте әлі жоқ',
  emptyHint: 'Сабақтарды қосу үшін ⚙ басыңыз',
  addSchedule: 'Кесте қосу',
  settings: 'Баптаулар',
  title: 'Кесте',
  back: 'Артқа',
  today: 'Бүгін',
  prevMonth: 'Алдыңғы ай',
  nextMonth: 'Келесі ай',
  everyHint: 'Осы күннің сабақтары әр апта қайталанады',
  noClassesDay: 'Бұл күні сабақ жоқ',
  addClass: 'Сабақ қосу',
  copyDay: 'Күнді көшіру',
  onlyDate: 'тек {date}',
  overlapsWith: '{name} {time} сабағымен қабаттасады',
  newClass: 'Жаңа сабақ',
  editClass: 'Сабақты өзгерту',
  subject: 'Пән',
  subjectPlaceholder: 'мысалы, Математика',
  color: 'Түсі',
  customColor: 'Өз түсі',
  colorShared: 'Бұл түс барлық «{name}» сабақтарында',
  start: 'Басталуы',
  duration: 'Ұзақтығы, мин',
  ends: 'Аяқталуы: {time}',
  room: 'Аудитория',
  roomPlaceholder: 'мысалы, 204',
  repeatsWeekly: 'Қайталау: {every}',
  onlyOn: 'Тек {date}',
  afterMidnight: 'Сабақ түн ортасына дейін аяқталуы керек',
  save: 'Сақтау',
  cancel: 'Болдырмау',
  delete: 'Жою',
  deleteClassQ: 'Бұл сабақты жою керек пе?',
  deleteWeeklyNote: 'Ол әр апта қайталанады және барлық апталардан жойылады.',
  weeklyOffTitle: 'Бұл сабақтарды тек {date} күніне қалдыру керек пе?',
  weeklyOffText: 'Басқа апталардан олар жоғалады.',
  weeklyOffOk: 'Тек осы күн',
  copyTitle: '{day} күнін көшіру…',
  copyPick: 'Күнді таңдаңыз',
  copyHasClasses: 'Ол күні сабақтар бар: {n}.',
  copyAdd: 'Оларға қосу',
  copyReplace: 'Оларды ауыстыру',
  copyDo: 'Көшіру',
  copied: '{date} күніне көшірілді',
  copyNothing: 'Бұл сабақтар ол күні қайталанып тұр.',
  subjects: 'Пәндер',
  noSubjects: 'Сабақ қосқанда пәндер осында шығады',
  deleteSubjectQ: '«{name}» пәнін жою керек пе?',
  deleteSubjectText: 'Оның сабақтары да жойылады: {n}.',
  language: 'Тіл',
  data: 'Сақтық көшірме және тасымалдау',
  dataHint: 'Кесте тек осы құрылғыда сақталады. Басқа құрылғыға көшіру үшін файлды сақтаңыз немесе кодты көшіріңіз.',
  exportFile: 'Файлды сақтау',
  copyCode: 'Кодты көшіру',
  codeCopied: 'Код көшірілді',
  copyFailed: 'Көшіру мүмкін болмады. Кодты белгілеп, қолмен көшіріңіз:',
  import: 'Импорттау',
  importTitle: 'Кестені импорттау',
  importPaste: 'Кесте кодын немесе JSON қойыңыз',
  chooseFile: 'Файлды таңдау',
  importReplaceQ: 'Кестеңізді импортталғанмен ауыстыру керек пе?',
  importSummary: 'Пәндер: {subjects}, сабақтар: {classes}.',
  imported: 'Кесте импортталды',
  errEmpty: 'Кодты қойыңыз немесе файлды таңдаңыз',
  errNotSchedule: 'Бұл кесте файлы немесе коды емес',
  errNewerVersion: 'Кесте жаңарақ нұсқада жасалған. Қолданбаны жаңартыңыз.',
  errInvalid: 'Кесте бүлінген ({detail})',
  loadExample: 'Мысалды жүктеу',
  loadExampleQ: 'Кестеңізді мысалмен ауыстыру керек пе?',
  clearAll: 'Барлығын жою',
  clearAllQ: 'Барлық пәндер мен сабақтарды жою керек пе?',
  clearAllText: 'Кейін қажет болуы мүмкін болса, алдымен файлды сақтаңыз.',
  widgets: 'Виджеттер',
  sendToMac: 'Mac виджетіне жіберу',
  sendToMacHint: 'Осы Mac-тағы Schedule Widget қолданбасын ашып, виджетті жаңартады. Әр өзгерістен кейін қайта жіберіңіз.',
  howToInstall: 'Mac виджетін қалай орнату',
  iphoneStep1: '1. Тегін Scriptable қолданбасын орнатыңыз.',
  openAppStore: 'App Store ашу',
  iphoneStep2: '2. Виджет скриптін көшіріңіз. Scriptable-да + басып, қойыңыз және скриптің атын «Schedule Widget» деп өзгертіңіз.',
  copyScript: 'Виджет скриптін көшіру',
  scriptCopied: 'Скрипт көшірілді',
  scriptCopyFailed: 'Көшіру мүмкін болмады. Төмендегі скриптті белгілеп, қолмен көшіріңіз:',
  iphoneStep3: '3. Кестені виджетке жіберіңіз. Әр өзгерістен кейін қайта жіберіңіз.',
  sendToIphone: 'iPhone виджетіне жіберу',
  iphoneStep4: '4. «Басты экранды» басып тұрыңыз → + → Scriptable → «Виджет қосу». Жаңа виджетті басып, Script ретінде «Schedule Widget» таңдаңыз.',
  stepByStep: 'Толық нұсқаулық',
  fromWidget: 'Кесте виджеттен жүктелді',
  keptNewer: 'Редактордағы өзгерістер виджеттегіден жаңа. Оларды виджетке жіберіңіз.',
  notSent: 'Виджетте соңғы өзгерістеріңіз әлі жоқ.',
  deleted: 'Жойылды',
  nameTaken: 'Мұндай атаумен пән бар',
  changeColor: 'Түсін өзгерту',
  ok: 'OK',
}

const dicts: Record<Lang, Dict> = { en, kk, ru }

export const LANG_NAMES: Record<Lang, string> = { en: 'English', kk: 'Қазақша', ru: 'Русский' }

/** "Every Monday" for each ISO weekday (index 1..7). Russian needs the right gender for each day. */
const EVERY: Record<Lang, string[]> = {
  en: ['', 'Every Monday', 'Every Tuesday', 'Every Wednesday', 'Every Thursday', 'Every Friday', 'Every Saturday', 'Every Sunday'],
  ru: ['', 'Каждый понедельник', 'Каждый вторник', 'Каждую среду', 'Каждый четверг', 'Каждую пятницу', 'Каждую субботу', 'Каждое воскресенье'],
  kk: ['', 'Әр дүйсенбі', 'Әр сейсенбі', 'Әр сәрсенбі', 'Әр бейсенбі', 'Әр жұма', 'Әр сенбі', 'Әр жексенбі'],
}

const LOCALES: Record<Lang, string> = { en: 'en-US', kk: 'kk-KZ', ru: 'ru-RU' }

const UNITS: Record<Lang, { d: string; h: string; m: string }> = {
  en: { d: 'd', h: 'h', m: 'm' },
  ru: { d: ' д', h: ' ч', m: ' мин' },
  kk: { d: ' күн', h: ' сағ', m: ' мин' },
}

// Some browsers (desktop Chrome) ship without Kazakh date names, so Kazakh is spelled out here.
const KK_MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан']
const KK_MONTHS_SHORT = ['қаң.', 'ақп.', 'нау.', 'сәу.', 'мам.', 'мау.', 'шіл.', 'там.', 'қыр.', 'қаз.', 'қар.', 'жел.']
const KK_WEEKDAYS = ['жексенбі', 'дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі']
const KK_WEEKDAYS_SHORT = ['Жс', 'Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сб']

const cap = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1)

export interface I18n {
  lang: Lang
  t: (key: Key, vars?: Record<string, string | number>) => string
  every: (weekday: Weekday) => string
  /** "Monday, January 11" */
  dayTitle: (d: Date) => string
  /** "Monday, Jan 11" (widget header) */
  widgetDate: (d: Date) => string
  /** "14:05" */
  clock: (d: Date) => string
  /** "Jan 11" */
  shortDate: (d: Date) => string
  /** "Mon" */
  weekdayShort: (d: Date) => string
  weekdayLong: (d: Date) => string
  /** "December 2026" */
  monthTitle: (d: Date) => string
  /** "1d 3h", "2h 5m", "4:09" */
  countdown: (seconds: number) => string
  /** "1 class", "3 classes" */
  classes: (n: number) => string
}

const RU_CLASSES: Record<string, string> = { one: 'пара', few: 'пары', many: 'пар', other: 'пары' }
const ruPlural = new Intl.PluralRules('ru-RU')

export function makeI18n(lang: Lang): I18n {
  const dict = dicts[lang]
  const loc = LOCALES[lang]
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, o)
  const dayF = f({ weekday: 'long', month: 'long', day: 'numeric' })
  const widgetF = f({ weekday: 'long', month: 'short', day: 'numeric' })
  const shortF = f({ month: 'short', day: 'numeric' })
  const wdShortF = f({ weekday: 'short' })
  const wdLongF = f({ weekday: 'long' })
  const monthF = f({ month: 'long' })
  const u = UNITS[lang]
  const kk = lang === 'kk'

  return {
    lang,
    t: (key, vars) => dict[key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars?.[k] ?? `{${k}}`)),
    every: (wd) => EVERY[lang][wd],
    dayTitle: (d) => (kk ? `${d.getDate()} ${KK_MONTHS[d.getMonth()]}, ${KK_WEEKDAYS[d.getDay()]}` : cap(dayF.format(d))),
    widgetDate: (d) =>
      kk ? `${cap(KK_WEEKDAYS[d.getDay()])}, ${d.getDate()} ${KK_MONTHS_SHORT[d.getMonth()]}` : cap(widgetF.format(d)),
    clock: (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
    shortDate: (d) => (kk ? `${d.getDate()} ${KK_MONTHS_SHORT[d.getMonth()]}` : shortF.format(d)),
    weekdayShort: (d) => (kk ? KK_WEEKDAYS_SHORT[d.getDay()] : cap(wdShortF.format(d).replace('.', ''))),
    weekdayLong: (d) => (kk ? KK_WEEKDAYS[d.getDay()] : wdLongF.format(d)),
    monthTitle: (d) => `${cap(kk ? KK_MONTHS[d.getMonth()] : monthF.format(d))} ${d.getFullYear()}`,
    countdown: (seconds) => {
      const s = Math.max(0, seconds)
      const d = Math.floor(s / 86400)
      const h = Math.floor((s % 86400) / 3600)
      const m = Math.floor((s % 3600) / 60)
      if (d > 0) return `${d}${u.d} ${h}${u.h}`
      if (h > 0) return `${h}${u.h} ${m}${u.m}`
      return `${m}:${String(s % 60).padStart(2, '0')}`
    },
    classes: (n) =>
      lang === 'en' ? `${n} ${n === 1 ? 'class' : 'classes'}` : lang === 'ru' ? `${n} ${RU_CLASSES[ruPlural.select(n)]}` : `${n} сабақ`,
  }
}
