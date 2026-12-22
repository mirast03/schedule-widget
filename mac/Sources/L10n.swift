// Widget and menu texts in English (default), Kazakh and Russian.
// The widget texts match editor/src/i18n.ts.
import Foundation

enum Key: String, CaseIterable {
    case now, left, untilStart, firstClass, nextClass, next, inTime
    case noClassesToday, doneForToday, nextOn, tomorrow, emptyTitle, emptyHint, settings
    case yesterday, today, noClassesDay, prevDay, nextDay
    case updated, showWidget, hideWidget, editSchedule, pasteSchedule, openFile, quit
    case importFailed, errEmptyClipboard, errNotSchedule, errNewerVersion, errInvalid
}

private let texts: [String: [Key: String]] = [
    "en": [
        .now: "NOW", .left: "left", .untilStart: "until start", .firstClass: "FIRST CLASS", .nextClass: "NEXT CLASS",
        .next: "Next", .inTime: "in {t}", .noClassesToday: "No classes today 🎉", .doneForToday: "Done for today 🎉",
        .nextOn: "Next: {day}, {time}", .tomorrow: "tomorrow", .emptyTitle: "No schedule yet",
        .emptyHint: "Click ⚙ to add your classes", .settings: "Settings",
        .yesterday: "yesterday", .today: "Today", .noClassesDay: "No classes on this day",
        .prevDay: "Previous day", .nextDay: "Next day",
        .updated: "Schedule updated", .showWidget: "Show widget", .hideWidget: "Hide widget",
        .editSchedule: "Edit schedule…", .pasteSchedule: "Paste schedule from clipboard", .openFile: "Open schedule file…",
        .quit: "Quit", .importFailed: "Could not load the schedule",
        .errEmptyClipboard: "The clipboard is empty. Copy the schedule code in the editor first.",
        .errNotSchedule: "This is not a schedule file or code.",
        .errNewerVersion: "This schedule was made by a newer version. Update the app.",
        .errInvalid: "The schedule is damaged ({detail}).",
    ],
    "ru": [
        .now: "СЕЙЧАС", .left: "осталось", .untilStart: "до начала", .firstClass: "ПЕРВАЯ ПАРА", .nextClass: "СЛЕДУЮЩАЯ ПАРА",
        .next: "Далее", .inTime: "через {t}", .noClassesToday: "Сегодня пар нет 🎉", .doneForToday: "На сегодня всё 🎉",
        .nextOn: "Дальше: {day}, {time}", .tomorrow: "завтра", .emptyTitle: "Расписания пока нет",
        .emptyHint: "Нажмите ⚙, чтобы добавить пары", .settings: "Настройки",
        .yesterday: "вчера", .today: "Сегодня", .noClassesDay: "В этот день пар нет",
        .prevDay: "Предыдущий день", .nextDay: "Следующий день",
        .updated: "Расписание обновлено", .showWidget: "Показать виджет", .hideWidget: "Скрыть виджет",
        .editSchedule: "Изменить расписание…", .pasteSchedule: "Вставить расписание из буфера", .openFile: "Открыть файл расписания…",
        .quit: "Выйти", .importFailed: "Не удалось загрузить расписание",
        .errEmptyClipboard: "Буфер обмена пуст. Сначала скопируйте код расписания в редакторе.",
        .errNotSchedule: "Это не файл и не код расписания.",
        .errNewerVersion: "Расписание создано более новой версией. Обновите приложение.",
        .errInvalid: "Расписание повреждено ({detail}).",
    ],
    "kk": [
        .now: "ҚАЗІР", .left: "қалды", .untilStart: "басталуына", .firstClass: "АЛҒАШҚЫ САБАҚ", .nextClass: "КЕЛЕСІ САБАҚ",
        .next: "Келесі", .inTime: "{t} кейін", .noClassesToday: "Бүгін сабақ жоқ 🎉", .doneForToday: "Бүгінгі сабақтар бітті 🎉",
        .nextOn: "Келесі: {day}, {time}", .tomorrow: "ертең", .emptyTitle: "Кесте әлі жоқ",
        .emptyHint: "Сабақтарды қосу үшін ⚙ басыңыз", .settings: "Баптаулар",
        .yesterday: "кеше", .today: "Бүгін", .noClassesDay: "Бұл күні сабақ жоқ",
        .prevDay: "Алдыңғы күн", .nextDay: "Келесі күн",
        .updated: "Кесте жаңартылды", .showWidget: "Виджетті көрсету", .hideWidget: "Виджетті жасыру",
        .editSchedule: "Кестені өзгерту…", .pasteSchedule: "Кестені буферден қою", .openFile: "Кесте файлын ашу…",
        .quit: "Шығу", .importFailed: "Кестені жүктеу мүмкін болмады",
        .errEmptyClipboard: "Буфер бос. Алдымен редакторда кесте кодын көшіріңіз.",
        .errNotSchedule: "Бұл кесте файлы немесе коды емес.",
        .errNewerVersion: "Кесте жаңарақ нұсқада жасалған. Қолданбаны жаңартыңыз.",
        .errInvalid: "Кесте бүлінген ({detail}).",
    ],
]

// Kazakh is spelled out so it never depends on the system's locale data.
private let kkMonthsShort = ["қаң.", "ақп.", "нау.", "сәу.", "мам.", "мау.", "шіл.", "там.", "қыр.", "қаз.", "қар.", "жел."]
private let kkWeekdays = ["жексенбі", "дүйсенбі", "сейсенбі", "сәрсенбі", "бейсенбі", "жұма", "сенбі"]  // Sunday first
private let kkWeekdaysShort = ["Жс", "Дс", "Сс", "Ср", "Бс", "Жм", "Сб"]

struct L10n {
    let lang: String

    init(_ lang: String?) {
        self.lang = ["en", "kk", "ru"].contains(lang ?? "") ? lang! : "en"
    }

    func t(_ key: Key, _ vars: [String: String] = [:]) -> String {
        var s = texts[lang]?[key] ?? texts["en"]![key]!
        for (k, v) in vars { s = s.replacingOccurrences(of: "{\(k)}", with: v) }
        return s
    }

    private func format(_ date: Date, _ pattern: String) -> String {
        let f = DateFormatter()
        f.locale = Locale(identifier: lang == "ru" ? "ru_RU" : "en_US")
        f.dateFormat = pattern
        return f.string(from: date)
    }

    private func sundayFirstIndex(_ date: Date) -> Int { Day.calendar.component(.weekday, from: date) - 1 }

    /// "Monday, Jan 11"
    func widgetDate(_ date: Date) -> String {
        if lang == "kk" {
            let c = Day.calendar.dateComponents([.day, .month], from: date)
            return "\(kkWeekdays[sundayFirstIndex(date)].capitalizedFirst), \(c.day!) \(kkMonthsShort[c.month! - 1])"
        }
        return format(date, lang == "ru" ? "EEEE, d MMM" : "EEEE, MMM d").capitalizedFirst
    }

    /// "Sun, Jan 10" (header of another day, next to the "Today" pill)
    func shortDate(_ day: Day) -> String {
        let d = day.moment(12 * 60)
        if lang == "kk" { return "\(weekdayShort(day)), \(day.day) \(kkMonthsShort[day.month - 1])" }
        return "\(weekdayShort(day)), " + format(d, lang == "ru" ? "d MMM" : "MMM d")
    }

    /// "14:05"
    func clock(_ date: Date) -> String {
        let c = Day.calendar.dateComponents([.hour, .minute], from: date)
        return String(format: "%02d:%02d", c.hour!, c.minute!)
    }

    /// "Mon"
    func weekdayShort(_ day: Day) -> String {
        let d = day.moment(12 * 60)
        return lang == "kk" ? kkWeekdaysShort[sundayFirstIndex(d)] : format(d, "EEE").replacingOccurrences(of: ".", with: "").capitalizedFirst
    }

    /// "Monday" (lowercase in Russian and Kazakh, as in "Дальше: понедельник, 9:00")
    func weekdayLong(_ day: Day) -> String {
        let d = day.moment(12 * 60)
        return lang == "kk" ? kkWeekdays[sundayFirstIndex(d)] : format(d, lang == "ru" ? "cccc" : "EEEE")
    }

    /// "1d 3h", "2h 5m", "4:09"
    func countdown(_ seconds: Int) -> String {
        let s = max(0, seconds)
        let d = s / 86400, h = (s % 86400) / 3600, m = (s % 3600) / 60
        let u: (String, String, String) = lang == "ru" ? (" д", " ч", " мин") : lang == "kk" ? (" күн", " сағ", " мин") : ("d", "h", "m")
        if d > 0 { return "\(d)\(u.0) \(h)\(u.1)" }
        if h > 0 { return "\(h)\(u.1) \(m)\(u.2)" }
        return String(format: "%d:%02d", m, s % 60)
    }

    /// "1 class", "3 classes"
    func classes(_ n: Int) -> String {
        switch lang {
        case "ru":
            let word = n % 10 == 1 && n % 100 != 11 ? "пара" : (2...4).contains(n % 10) && !(12...14).contains(n % 100) ? "пары" : "пар"
            return "\(n) \(word)"
        case "kk": return "\(n) сабақ"
        default: return "\(n) \(n == 1 ? "class" : "classes")"
        }
    }

    func message(for error: Error) -> String {
        switch error as? ImportError {
        case .empty: return t(.errEmptyClipboard)
        case .notSchedule: return t(.errNotSchedule)
        case .newerVersion: return t(.errNewerVersion)
        case .invalid(let detail): return t(.errInvalid, ["detail": detail])
        case nil: return error.localizedDescription
        }
    }
}

/// "9:05"
func formatTime(_ minutes: Int) -> String {
    let m = ((minutes % 1440) + 1440) % 1440
    return String(format: "%d:%02d", m / 60, m % 60)
}

extension String {
    var capitalizedFirst: String { prefix(1).uppercased() + dropFirst() }
}
