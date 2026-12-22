// iPhone widget for the free Scriptable app (https://scriptable.app).
// Built into "ios-scriptable/Schedule Widget.js" by `npm run build:scriptable` in editor/.
// It shares the schedule logic and texts with the editor (editor/src/core, editor/src/i18n.ts).
//
// - Run from the editor's "Send to iPhone widget" button (scriptable:///run/Schedule%20Widget?code=SW1...):
//   saves the schedule.
// - Run inside Scriptable: a menu (paste from clipboard, previews, open the editor).
// - Run as a widget: draws the current or next class. iOS decides when widgets refresh; the widget asks
//   for the next refresh at the next class boundary and does no network or background work.
import { decodeInput, encodeCode, ImportError, parseSchedule } from '../../editor/src/core/code'
import { widgetState, type Occurrence, type WidgetState } from '../../editor/src/core/schedule'
import { addDays, dateKey, formatTime, momentOf, parseDateKey } from '../../editor/src/core/time'
import type { Lang, Schedule } from '../../editor/src/core/types'
import { makeI18n, type I18n } from '../../editor/src/i18n'

const SCRIPT_NAME = 'Schedule Widget'
const EDITOR = 'https://mirast03.github.io/schedule-widget/'

/**
 * A link to the editor that carries this schedule (?code=...): Safari keeps its own copy of the
 * schedule, which may be empty or old, and the editor takes the newer one.
 * `day` opens the editor's home screen on that day; `settings` opens the settings.
 */
function editorLink(s: Schedule | undefined, opts: { day?: string; settings?: boolean } = {}): string {
  const q: string[] = []
  if (opts.day) q.push(`day=${opts.day}`)
  if (s && (s.lessons.length || s.subjects.length)) q.push(`code=${encodeURIComponent(encodeCode(s))}`)
  return `${EDITOR}${q.length ? `?${q.join('&')}` : ''}${opts.settings ? '#/settings' : ''}`
}

// ---------- storage ----------

const fm = FileManager.local()
const FILE = fm.joinPath(fm.documentsDirectory(), 'schedule-widget.json')

function loadSchedule(): Schedule | undefined {
  if (!fm.fileExists(FILE)) return undefined
  try {
    return parseSchedule(JSON.parse(fm.readString(FILE)))
  } catch {
    return undefined
  }
}

function importSchedule(text: string): Schedule {
  const s = decodeInput(text)
  fm.writeString(FILE, JSON.stringify(s))
  return s
}

// ---------- texts only the iPhone script needs ----------

const TEXTS: Record<Lang, Record<string, string>> = {
  en: {
    updated: 'Schedule updated',
    updatedText:
      'Classes saved: {n}. To add the widget: touch and hold the Home Screen → + → Scriptable → Add Widget, then tap it and choose “Schedule Widget” as the Script.',
    menuPaste: 'Paste schedule from clipboard',
    menuSmall: 'Preview small widget',
    menuMedium: 'Preview medium widget',
    menuLarge: 'Preview large widget',
    menuEditor: 'Open the editor',
    failed: 'Could not load the schedule',
    emptyClipboard: 'The clipboard is empty. Copy the schedule code in the editor first.',
    ok: 'OK',
    cancel: 'Cancel',
  },
  ru: {
    updated: 'Расписание обновлено',
    updatedText:
      'Сохранено пар: {n}. Чтобы добавить виджет: удерживайте палец на экране «Домой» → + → Scriptable → «Добавить виджет», затем нажмите на него и выберите Script «Schedule Widget».',
    menuPaste: 'Вставить расписание из буфера',
    menuSmall: 'Показать маленький виджет',
    menuMedium: 'Показать средний виджет',
    menuLarge: 'Показать большой виджет',
    menuEditor: 'Открыть редактор',
    failed: 'Не удалось загрузить расписание',
    emptyClipboard: 'Буфер обмена пуст. Сначала скопируйте код расписания в редакторе.',
    ok: 'OK',
    cancel: 'Отмена',
  },
  kk: {
    updated: 'Кесте жаңартылды',
    updatedText:
      'Сақталған сабақтар: {n}. Виджетті қосу үшін: «Басты экранды» басып тұрыңыз → + → Scriptable → «Виджет қосу», содан кейін оны басып, Script ретінде «Schedule Widget» таңдаңыз.',
    menuPaste: 'Кестені буферден қою',
    menuSmall: 'Кіші виджетті көрсету',
    menuMedium: 'Орташа виджетті көрсету',
    menuLarge: 'Үлкен виджетті көрсету',
    menuEditor: 'Редакторды ашу',
    failed: 'Кестені жүктеу мүмкін болмады',
    emptyClipboard: 'Буфер бос. Алдымен редакторда кесте кодын көшіріңіз.',
    ok: 'OK',
    cancel: 'Болдырмау',
  },
}

const tx = (lang: Lang, key: string, vars: Record<string, string | number> = {}) =>
  TEXTS[lang][key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''))

function errorText(i: I18n, e: unknown): string {
  if (!(e instanceof ImportError)) return String(e)
  if (e.kind === 'empty') return tx(i.lang, 'emptyClipboard')
  const key = ({ notSchedule: 'errNotSchedule', newerVersion: 'errNewerVersion', invalid: 'errInvalid' } as const)[e.kind]
  return i.t(key, { detail: e.message })
}

// ---------- drawing ----------

const WHITE = '#FFFFFF'
const color = (hex: string, alpha = 1) => new Color(hex, alpha)
const span = (o: Occurrence) => `${formatTime(o.startMin)}–${formatTime(o.endMin)}`

function text(parent: WidgetStack | ListWidget, value: string, font: Font, opacity = 1, hex = WHITE): WidgetText {
  const t = parent.addText(value)
  t.font = font
  t.textColor = color(hex)
  t.textOpacity = opacity
  return t
}

function hstack(parent: WidgetStack | ListWidget, spacing = 0): WidgetStack {
  const s = parent.addStack()
  s.layoutHorizontally()
  s.centerAlignContent()
  s.spacing = spacing
  return s
}

function vstack(parent: WidgetStack | ListWidget, spacing = 0): WidgetStack {
  const s = parent.addStack()
  s.layoutVertically()
  s.spacing = spacing
  return s
}

function bar(parent: WidgetStack, hex: string, height: number, alpha = 1) {
  const b = parent.addStack()
  b.size = new Size(3, height)
  b.cornerRadius = 1.5
  b.backgroundColor = color(hex, alpha)
}

/** A live countdown to `date`, drawn by iOS (it keeps ticking between refreshes). */
function timer(parent: WidgetStack, date: Date, size: number) {
  const d = parent.addDate(date)
  d.applyTimerStyle()
  d.font = Font.boldMonospacedSystemFont(size)
  d.textColor = color(WHITE)
  d.rightAlignText()
  d.lineLimit = 1
  d.minimumScaleFactor = 0.6
}

/** A small tappable symbol in the header: the gear or an arrow. */
function headerButton(parent: WidgetStack, symbol: string, url: string) {
  const b = parent.addStack()
  b.url = url
  // A larger target than the symbol, for fingers.
  b.setPadding(2, 5, 2, 5)
  const sym = SFSymbol.named(symbol)
  sym.applyFont(Font.boldSystemFont(11))
  const img = b.addImage(sym.image)
  img.imageSize = new Size(12, 12)
  img.tintColor = color(WHITE)
  img.imageOpacity = 0.6
}

interface View {
  i: I18n
  now: Date
  st: WidgetState
  /** The class the main card is about, and how to label it. */
  main?: { o: Occurrence; label: string; until: Date; untilLabel: string }
  nextToday?: Occurrence
}

function view(s: Schedule, now: Date): View {
  const i = makeI18n(s.lang ?? 'en')
  const st = widgetState(s, now)
  const nextToday = st.next && st.nextDaysAhead === 0 ? st.next : undefined
  const startedYet = st.today.length > 0 && momentOf(st.today[0].date, st.today[0].startMin) <= now
  let main: View['main']
  if (st.current) {
    main = { o: st.current, label: i.t('now'), until: momentOf(st.current.date, st.current.endMin), untilLabel: i.t('left') }
  } else if (nextToday) {
    main = {
      o: nextToday,
      label: i.t(startedYet ? 'nextClass' : 'firstClass'),
      until: momentOf(nextToday.date, nextToday.startMin),
      untilLabel: i.t('untilStart'),
    }
  }
  return { i, now, st, main, nextToday: st.current ? nextToday : undefined }
}

/** The card with the current or next class. */
function mainCard(parent: WidgetStack | ListWidget, v: View, compact: boolean) {
  const { o, label, until, untilLabel } = v.main!
  const card = vstack(parent, compact ? 2 : 4)
  card.backgroundColor = color(o.subject.color, 0.16)
  card.cornerRadius = 12
  card.setPadding(compact ? 8 : 10, 10, compact ? 8 : 10, 10)

  const top = hstack(card)
  text(top, label, Font.boldSystemFont(compact ? 9 : 10), 1, o.subject.color).lineLimit = 1
  top.addSpacer()

  const row = hstack(card, 6)
  const name = text(row, o.subject.name, Font.boldSystemFont(compact ? 15 : 17))
  name.lineLimit = compact ? 2 : 1
  name.minimumScaleFactor = 0.7
  if (!compact) {
    row.addSpacer()
    const right = vstack(row)
    timer(right, until, 18)
    text(right, untilLabel, Font.systemFont(9.5), 0.6).rightAlignText()
  }

  const meta = hstack(card, 8)
  if (o.lesson.room) text(meta, o.lesson.room, Font.semiboldSystemFont(compact ? 11 : 12), 0.9).lineLimit = 1
  text(meta, span(o), Font.mediumSystemFont(compact ? 11 : 12), 0.75).lineLimit = 1

  if (compact) {
    const t = hstack(card, 4)
    timer(t, until, 15)
    text(t, untilLabel, Font.systemFont(9.5), 0.6).lineLimit = 1
  }
}

/** "Next: Physics · Lab 2" and "Mon 11:00–11:50". */
function smallNext(parent: WidgetStack | ListWidget, v: View, o: Occurrence, title: string) {
  const row = hstack(parent, 7)
  bar(row, o.subject.color, 24)
  const col = vstack(row, 1)
  const head = `${title ? `${title}: ` : ''}${o.subject.name}${o.lesson.room ? ` · ${o.lesson.room}` : ''}`
  text(col, head, Font.semiboldSystemFont(11.5)).lineLimit = 1
  const when = `${v.i.weekdayShort(parseDateKey(o.date))} ${span(o)}`
  text(col, when, Font.systemFont(10.5), 0.65).lineLimit = 1
}

/** "No classes today" / "Done for today" and the next class on a later day. */
function doneBlock(parent: WidgetStack | ListWidget, v: View, compact: boolean) {
  const { i, st } = v
  const col = vstack(parent, 4)
  const title = text(col, i.t(st.today.length ? 'doneForToday' : 'noClassesToday'), Font.boldSystemFont(compact ? 14 : 16))
  title.lineLimit = 2
  title.minimumScaleFactor = 0.7
  if (st.next) {
    const day = st.nextDaysAhead === 1 ? i.t('tomorrow') : i.weekdayLong(parseDateKey(st.next.date))
    text(col, i.t('nextOn', { day, time: formatTime(st.next.startMin) }), Font.systemFont(11), 0.75).lineLimit = 2
    col.addSpacer(2)
    smallNext(col, v, st.next, '')
  }
}

/** Today's classes. `compact` (medium widget) shows only the start time, to leave room for the name. */
function todayList(parent: WidgetStack | ListWidget, v: View, max: number, compact = false) {
  const { st, now } = v
  // Keep the current and upcoming classes when the list is too long.
  const firstUpcoming = st.today.findIndex((o) => momentOf(o.date, o.endMin) > now)
  const from = Math.max(0, Math.min(firstUpcoming < 0 ? st.today.length : firstUpcoming, st.today.length - max))
  const list = vstack(parent, 3)
  for (const o of st.today.slice(from, from + max)) {
    const done = momentOf(o.date, o.endMin) <= now
    const row = hstack(list, 6)
    if (st.current?.lesson.id === o.lesson.id) {
      row.backgroundColor = color(WHITE, 0.12)
      row.cornerRadius = 6
    }
    row.setPadding(2, 5, 2, 5)
    const opacity = done ? 0.35 : 0.9
    bar(row, o.subject.color, 13, done ? 0.5 : 1)
    const size = compact ? 10.5 : 11
    const time = text(row, compact ? formatTime(o.startMin) : span(o), Font.regularMonospacedSystemFont(size), opacity)
    time.lineLimit = 1
    const name = text(row, o.subject.name, Font.semiboldSystemFont(size), opacity)
    name.lineLimit = 1
    name.minimumScaleFactor = 0.8
    row.addSpacer()
    if (o.lesson.room) text(row, o.lesson.room, Font.regularMonospacedSystemFont(size), opacity).lineLimit = 1
  }
}

/**
 * The date and, on medium and large widgets, the buttons: ‹ › open the editor on the previous and next day
 * (Scriptable widgets cannot change in place: every tap opens an app), ⚙ opens the settings.
 * Small widgets have one tap target only (iOS), so they get no buttons.
 */
function header(parent: ListWidget, i: I18n, now: Date, s: Schedule | undefined, buttons: boolean) {
  const h = hstack(parent, 0)
  text(h, i.widgetDate(now), Font.semiboldSystemFont(11.5), 0.7).lineLimit = 1
  h.addSpacer()
  if (!buttons) return
  if (s?.lessons.length) {
    const day = (delta: number) => dateKey(addDays(now, delta))
    headerButton(h, 'chevron.left', editorLink(s, { day: day(-1) }))
    headerButton(h, 'chevron.right', editorLink(s, { day: day(1) }))
  }
  headerButton(h, 'gearshape.fill', editorLink(s, { settings: true }))
}

function divider(parent: ListWidget) {
  const d = parent.addStack()
  d.size = new Size(0, 1)
  d.backgroundColor = color(WHITE, 0.15)
}

function emptyBlock(parent: ListWidget, i: I18n) {
  text(parent, i.t('emptyTitle'), Font.boldSystemFont(16))
  parent.addSpacer(4)
  text(parent, i.t('emptyHint'), Font.systemFont(11.5), 0.75).lineLimit = 3
}

/** The next moment the widget content changes, so iOS can refresh it then. */
function nextChange(v: View): Date {
  const { st, now } = v
  const midnight = momentOf(st.date, 24 * 60)
  const times = st.today
    .flatMap((o) => [momentOf(o.date, o.startMin), momentOf(o.date, o.endMin)])
    .filter((d) => d > now)
  return times.length ? new Date(Math.min(...times.map((d) => d.getTime()))) : midnight
}

type Family = NonNullable<typeof config.widgetFamily>

function buildWidget(s: Schedule | undefined, family: Family, now = new Date()): ListWidget {
  const w = new ListWidget()
  const g = new LinearGradient()
  g.colors = [color('#1E2129'), color('#14161C')]
  g.locations = [0, 1]
  w.backgroundGradient = g
  // Tapping the widget outside its buttons. An empty widget goes straight to the settings to add classes.
  w.url = editorLink(s, { settings: !s?.lessons.length })

  const i = makeI18n(s?.lang ?? 'en')
  if (family.startsWith('accessory')) return accessory(w, s, family, now)

  w.setPadding(12, 12, 12, 12)
  if (!s || s.lessons.length === 0) {
    header(w, i, now, s, family !== 'small')
    w.addSpacer(8)
    emptyBlock(w, i)
    w.addSpacer()
    w.refreshAfterDate = new Date(now.getTime() + 6 * 3600_000)
    return w
  }

  const v = view(s, now)
  w.refreshAfterDate = nextChange(v)

  if (family === 'small') {
    header(w, v.i, now, s, false)
    w.addSpacer(6)
    if (v.main) mainCard(w, v, true)
    else doneBlock(w, v, true)
    w.addSpacer()
    return w
  }

  if (family === 'medium') {
    header(w, v.i, now, s, true)
    w.addSpacer(6)
    const row = hstack(w, 10)
    row.topAlignContent()
    const left = vstack(row)
    left.size = new Size(150, 0)
    if (v.main) mainCard(left, v, true)
    else doneBlock(left, v, true)
    const right = vstack(row, 4)
    if (v.nextToday) smallNext(right, v, v.nextToday, v.i.t('next'))
    if (v.st.today.length) todayList(right, v, v.nextToday ? 3 : 4, true)
    w.addSpacer()
    return w
  }

  // large and extraLarge: the full layout of the Mac widget
  header(w, v.i, now, s, true)
  w.addSpacer(8)
  if (v.main) {
    mainCard(w, v, false)
    if (v.nextToday) {
      w.addSpacer(8)
      smallNext(w, v, v.nextToday, v.i.t('next'))
    }
  } else {
    doneBlock(w, v, false)
  }
  if (v.st.today.length) {
    w.addSpacer(9)
    divider(w)
    w.addSpacer(8)
    todayList(w, v, 8)
  }
  w.addSpacer()
  return w
}

/** Lock Screen widgets. iOS tints them, so they use plain white. */
function accessory(w: ListWidget, s: Schedule | undefined, family: Family, now: Date): ListWidget {
  w.setPadding(0, 0, 0, 0)
  const i = makeI18n(s?.lang ?? 'en')
  if (!s || s.lessons.length === 0) {
    text(w, family === 'accessoryCircular' ? '—' : i.t('emptyTitle'), Font.semiboldSystemFont(12))
    return w
  }
  const v = view(s, now)
  w.refreshAfterDate = nextChange(v)
  const o = v.main?.o ?? v.st.next
  if (!o) {
    text(w, i.t('noClassesToday'), Font.semiboldSystemFont(12))
    return w
  }
  const room = o.lesson.room ? ` · ${o.lesson.room}` : ''

  if (family === 'accessoryInline') {
    text(w, `${o.subject.name} ${formatTime(o.startMin)}${room}`, Font.systemFont(12))
    return w
  }
  if (family === 'accessoryCircular') {
    w.addSpacer()
    const t = text(w, formatTime(o.startMin), Font.boldSystemFont(13))
    t.minimumScaleFactor = 0.6
    const n = text(w, o.lesson.room || o.subject.name, Font.systemFont(9))
    n.minimumScaleFactor = 0.6
    n.lineLimit = 1
    w.addSpacer()
    return w
  }
  // accessoryRectangular
  const label = v.main?.label ?? (v.st.nextDaysAhead === 1 ? i.t('tomorrow') : i.weekdayLong(parseDateKey(o.date)))
  text(w, `${label} · ${o.subject.name}`, Font.boldSystemFont(13)).lineLimit = 1
  text(w, `${span(o)}${room}`, Font.systemFont(12)).lineLimit = 1
  if (v.main) {
    const row = hstack(w, 4)
    const d = row.addDate(v.main.until)
    d.applyTimerStyle()
    d.font = Font.semiboldSystemFont(12)
    text(row, v.main.untilLabel, Font.systemFont(12), 0.8)
  }
  return w
}

// ---------- running inside the Scriptable app ----------

async function message(title: string, body: string, ok: string) {
  const a = new Alert()
  a.title = title
  a.message = body
  a.addAction(ok)
  await a.presentAlert()
}

async function tryImport(input: string, lang: Lang): Promise<Schedule | undefined> {
  try {
    const s = importSchedule(input)
    const l = s.lang ?? 'en'
    await message(tx(l, 'updated'), tx(l, 'updatedText', { n: s.lessons.length }), tx(l, 'ok'))
    return s
  } catch (e) {
    await message(tx(lang, 'failed'), errorText(makeI18n(lang), e), tx(lang, 'ok'))
    return undefined
  }
}

async function menu(s: Schedule | undefined) {
  const lang = s?.lang ?? 'en'
  const a = new Alert()
  a.title = SCRIPT_NAME
  const actions = ['menuPaste', 'menuSmall', 'menuMedium', 'menuLarge', 'menuEditor']
  for (const key of actions) a.addAction(tx(lang, key))
  a.addCancelAction(tx(lang, 'cancel'))
  const choice = actions[await a.presentSheet()]
  if (choice === 'menuPaste') {
    const imported = await tryImport(Pasteboard.paste() ?? '', lang)
    if (imported) await buildWidget(imported, 'medium').presentMedium()
  } else if (choice === 'menuSmall') await buildWidget(s, 'small').presentSmall()
  else if (choice === 'menuMedium') await buildWidget(s, 'medium').presentMedium()
  else if (choice === 'menuLarge') await buildWidget(s, 'large').presentLarge()
  else if (choice === 'menuEditor') Safari.open(editorLink(s, { settings: true }))
}

export async function run() {
  const stored = loadSchedule()
  if (config.runsInWidget) {
    Script.setWidget(buildWidget(stored, config.widgetFamily ?? 'medium'))
  } else if (args.queryParameters?.code) {
    const imported = await tryImport(args.queryParameters.code, stored?.lang ?? 'en')
    if (imported) await buildWidget(imported, 'medium').presentMedium()
  } else {
    await menu(stored)
  }
  Script.complete()
}

// Exposed for tests (ios-scriptable/test).
export { buildWidget, nextChange, view }
