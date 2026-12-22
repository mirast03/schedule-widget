// Runs schema/test-cases.json and a few extra checks against the Swift model.
// Usage: ./build.sh test
import Foundation

let schemaDir = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "../schema")
var failures = 0
func check(_ ok: Bool, _ name: String, _ detail: @autoclosure () -> String = "") {
    if ok { print("  ✓ \(name)") } else { failures += 1; print("  ✗ \(name) \(detail())") }
}

let exampleData = try! Data(contentsOf: schemaDir.appendingPathComponent("example.json"))
let example = try! ScheduleFile.parse(exampleData)

struct Cases: Decodable {
    struct Case: Decodable { let name: String; let now: String; let current: String?; let next: String?; let nextDate: String? }
    let cases: [Case]
}
let cases = try! JSONDecoder().decode(Cases.self, from: Data(contentsOf: schemaDir.appendingPathComponent("test-cases.json")))

func local(_ s: String) -> Date {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = .current
    f.dateFormat = "yyyy-MM-dd'T'HH:mm:ss"
    return f.date(from: s)!
}

print("Shared test cases (\(TimeZone.current.identifier))")
for c in cases.cases {
    let st = example.state(at: local(c.now))
    let got = (st.current?.lesson.id, st.next?.lesson.id, st.next?.day.key)
    check(got == (c.current, c.next, c.nextDate), c.name, "got \(got)")
}

print("Codes and files")
let code = "SW1." + exampleData.base64EncodedString()
    .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
check((try? ScheduleFile.parse(ScheduleFile.jsonData(fromInput: code)))?.lessons.count == 13, "reads a schedule code")
check((try? ScheduleFile.parse(ScheduleFile.jsonData(fromInput: "schedulewidget://import?code=\(code)")))?.subjects.count == 6, "reads an import link")
func error(_ text: String) -> ImportError? {
    do { _ = try ScheduleFile.parse(ScheduleFile.jsonData(fromInput: text)); return nil } catch { return error as? ImportError }
}
check((try? ScheduleFile.parse(ScheduleFile.jsonData(fromInput: "https://x/?code=\(code)#/settings")))?.lessons.count == 13, "reads an editor link")
check(ScheduleFile.code(exampleData) == code, "writes the editor's schedule code")
check(error("") == .empty, "empty input")
check(error("hello") == .notSchedule, "not a schedule")
check(error("{\"format\":\"schedule-widget\",\"version\":2}") == .newerVersion, "newer version")
check(error("SW1.@@@") == .invalid("broken code"), "broken code")
let badStart = String(data: exampleData, encoding: .utf8)!.replacingOccurrences(of: "\"09:00\"", with: "\"25:00\"")
check(error(badStart) == .invalid("lesson #1"), "bad start time")

print("Texts")
let monday = Day(key: "2027-01-11")!
check(monday.isoWeekday == 1, "Monday is weekday 1")
check(Day(key: "2027-01-17")!.isoWeekday == 7, "Sunday is weekday 7")
check(monday.moment(1440) == Day(key: "2027-01-12")!.moment(0), "minute 1440 is next midnight")
check(L10n("en").countdown(249) == "4:09" && L10n("en").countdown(7500) == "2h 5m" && L10n("en").countdown(97200) == "1d 3h", "countdown")
check(L10n("ru").countdown(3700) == "1 ч 1 мин", "Russian countdown")
check(L10n("en").widgetDate(monday.moment(600)) == "Monday, Jan 11", "English date", L10n("en").widgetDate(monday.moment(600)))
check(L10n("ru").widgetDate(monday.moment(600)) == "Понедельник, 11 янв.", "Russian date", L10n("ru").widgetDate(monday.moment(600)))
check(L10n("kk").widgetDate(monday.moment(600)) == "Дүйсенбі, 11 қаң.", "Kazakh date")
check(L10n("ru").weekdayLong(monday) == "понедельник" && L10n("ru").weekdayShort(monday) == "Пн", "Russian weekdays",
      L10n("ru").weekdayLong(monday) + " " + L10n("ru").weekdayShort(monday))
check(L10n("en").shortDate(monday) == "Mon, Jan 11" && L10n("ru").shortDate(monday) == "Пн, 11 янв."
      && L10n("kk").shortDate(monday) == "Дс, 11 қаң.", "short dates", L10n("ru").shortDate(monday))
check(L10n("xx").lang == "en", "unknown language falls back to English")

check(L10n("ru").classes(1) == "1 пара" && L10n("ru").classes(3) == "3 пары" && L10n("ru").classes(5) == "5 пар"
      && L10n("ru").classes(12) == "12 пар" && L10n("ru").classes(21) == "21 пара", "Russian plural of classes")
check(L10n("en").classes(1) == "1 class" && L10n("en").classes(2) == "2 classes", "English plural of classes")

print("Redraw timing")
let tz = TimeZone.current
func at(_ s: String) -> Date { local(s) }
// Monday 07:00: next class at 09:00 is 2 h away -> once a minute.
check(nextRedraw(example, now: at("2027-01-11T07:00:30")) == at("2027-01-11T07:01:00"), "far from a class: next minute")
// Monday 08:30:10: class in 30 min; macOS counts the seconds -> still the next minute.
check(nextRedraw(example, now: at("2027-01-11T08:30:10")) == at("2027-01-11T08:31:00"), "countdown under an hour: next minute")
check(nextRedraw(example, now: at("2027-01-11T09:20:00")) == at("2027-01-11T09:21:00"), "during a class: next minute")
// Saturday: next class on Monday -> once a minute.
check(nextRedraw(example, now: at("2027-01-09T12:00:05")) == at("2027-01-09T12:01:00"), "weekend: next minute")
check(nextRedraw(nil, now: at("2027-01-09T12:00:05")) == at("2027-01-09T12:01:00"), "no schedule: next minute")
check(!showsSeconds(example, now: at("2027-01-11T07:00:30")), "2 h before the first class: no seconds")
check(showsSeconds(example, now: at("2027-01-11T08:30:10")) && showsSeconds(example, now: at("2027-01-11T09:20:00")), "under an hour, during a class: seconds")
check(!showsSeconds(example, now: at("2027-01-09T12:00:05")) && !showsSeconds(nil, now: at("2027-01-09T12:00:05")), "weekend, no schedule: no seconds")
_ = tz

if failures > 0 { print("\(failures) FAILED"); exit(1) }
print("All passed")
