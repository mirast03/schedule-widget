// The shared schedule file (schema/schedule.schema.json) and the logic that reads it.
// Mirrors editor/src/core/schedule.ts; both are checked against schema/test-cases.json.
import Foundation

struct Subject: Decodable {
    let id: String
    let name: String
    let color: String
}

struct Lesson: Decodable {
    enum Repeat: String, Decodable { case weekly, once }

    let id: String
    let subjectId: String
    let repeatMode: Repeat
    /// ISO weekday: 1 = Monday ... 7 = Sunday (weekly classes).
    let weekday: Int?
    /// "YYYY-MM-DD" (one-off classes).
    let date: String?
    /// "HH:MM"
    let start: String
    /// Minutes.
    let duration: Int
    let room: String

    enum CodingKeys: String, CodingKey {
        case id, subjectId, repeatMode = "repeat", weekday, date, start, duration, room
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        id = try c.decode(String.self, forKey: .id)
        subjectId = try c.decode(String.self, forKey: .subjectId)
        repeatMode = try c.decode(Repeat.self, forKey: .repeatMode)
        weekday = try c.decodeIfPresent(Int.self, forKey: .weekday)
        date = try c.decodeIfPresent(String.self, forKey: .date)
        start = try c.decode(String.self, forKey: .start)
        duration = try c.decode(Int.self, forKey: .duration)
        room = try c.decodeIfPresent(String.self, forKey: .room) ?? ""
    }

    var startMin: Int {
        let p = start.split(separator: ":")
        return (Int(p[0]) ?? 0) * 60 + (Int(p.count > 1 ? p[1] : "0") ?? 0)
    }
}

struct Schedule: Decodable {
    let lang: String?
    let subjects: [Subject]
    let lessons: [Lesson]

    var isEmpty: Bool { lessons.isEmpty }
}

// MARK: - Reading files and schedule codes

enum ImportError: Error, Equatable {
    case empty, notSchedule, newerVersion, invalid(String)
}

enum ScheduleFile {
    static let codePrefix = "SW1."

    /// Accepts a schedule code ("SW1." + base64url JSON), a link with `code=...`, or JSON text.
    /// Returns the JSON bytes.
    static func jsonData(fromInput text: String) throws -> Data {
        var input = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if input.isEmpty { throw ImportError.empty }
        if let re = try? NSRegularExpression(pattern: "[?&#]code=([^&#\\s]+)"),
           let m = re.firstMatch(in: input, range: NSRange(input.startIndex..., in: input)),
           let r = Range(m.range(at: 1), in: input) {
            input = String(input[r]).removingPercentEncoding ?? String(input[r])
        }
        if input.hasPrefix(codePrefix) {
            var b64 = String(input.dropFirst(codePrefix.count))
                .filter { !$0.isWhitespace }
                .replacingOccurrences(of: "-", with: "+")
                .replacingOccurrences(of: "_", with: "/")
            b64 += String(repeating: "=", count: (4 - b64.count % 4) % 4)
            guard let data = Data(base64Encoded: b64) else { throw ImportError.invalid("broken code") }
            return data
        }
        return Data(input.utf8)
    }

    /// The schedule code of a schedule file: "SW1." + base64url of the JSON (the editor reads it).
    static func code(_ data: Data) -> String {
        codePrefix + data.base64EncodedString()
            .replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }

    /// Checks the JSON and decodes it. Unknown fields are ignored.
    static func parse(_ data: Data) throws -> Schedule {
        guard let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              obj["format"] as? String == "schedule-widget" else { throw ImportError.notSchedule }
        guard let version = obj["version"] as? Int else { throw ImportError.invalid("no version") }
        if version > 1 { throw ImportError.newerVersion }

        let s: Schedule
        do { s = try JSONDecoder().decode(Schedule.self, from: data) } catch { throw ImportError.invalid("unreadable") }

        let ids = Set(s.subjects.map(\.id))
        for (i, x) in s.subjects.enumerated() where x.id.isEmpty || !matches(x.color, "^#[0-9A-Fa-f]{6}$") {
            throw ImportError.invalid("subject #\(i + 1)")
        }
        for (i, l) in s.lessons.enumerated() {
            let ok = ids.contains(l.subjectId)
                && matches(l.start, "^([01]\\d|2[0-3]):[0-5]\\d$")
                && (1...1440).contains(l.duration)
                && (l.repeatMode == .weekly ? (1...7).contains(l.weekday ?? 0) : matches(l.date ?? "", "^\\d{4}-\\d{2}-\\d{2}$"))
            if !ok { throw ImportError.invalid("lesson #\(i + 1)") }
        }
        return s
    }

    private static func matches(_ s: String, _ pattern: String) -> Bool {
        s.range(of: pattern, options: .regularExpression) != nil
    }
}

// MARK: - Days

/// A local calendar day.
struct Day: Equatable {
    let year: Int, month: Int, day: Int

    static var calendar: Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = .current
        return c
    }

    init(year: Int, month: Int, day: Int) {
        self.year = year; self.month = month; self.day = day
    }

    init(_ date: Date) {
        let c = Day.calendar.dateComponents([.year, .month, .day], from: date)
        self.init(year: c.year!, month: c.month!, day: c.day!)
    }

    /// "YYYY-MM-DD"
    init?(key: String) {
        let p = key.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return nil }
        self.init(year: p[0], month: p[1], day: p[2])
    }

    var key: String { String(format: "%04d-%02d-%02d", year, month, day) }

    /// The local moment `minutes` after midnight of this day (wall-clock time).
    func moment(_ minutes: Int) -> Date {
        let c = DateComponents(year: year, month: month, day: day + minutes / 1440,
                               hour: (minutes % 1440) / 60, minute: minutes % 60)
        return Day.calendar.date(from: c)!
    }

    func adding(days n: Int) -> Day {
        Day(Day.calendar.date(byAdding: .day, value: n, to: moment(12 * 60))!)
    }

    /// 1 = Monday ... 7 = Sunday
    var isoWeekday: Int {
        let w = Day.calendar.component(.weekday, from: moment(12 * 60))  // 1 = Sunday
        return (w + 5) % 7 + 1
    }

    /// Whole calendar days from `self` to `other`.
    func days(to other: Day) -> Int {
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = TimeZone(identifier: "UTC")!
        let a = utc.date(from: DateComponents(year: year, month: month, day: day))!
        let b = utc.date(from: DateComponents(year: other.year, month: other.month, day: other.day))!
        return Int((b.timeIntervalSince(a) / 86400).rounded())
    }
}

// MARK: - Which class is now and which is next

struct Occurrence {
    let lesson: Lesson
    let subject: Subject
    let day: Day
    let startMin: Int
    let endMin: Int
    var start: Date { day.moment(startMin) }
    var end: Date { day.moment(endMin) }
}

struct WidgetState {
    let day: Day
    let today: [Occurrence]
    let current: Occurrence?
    let next: Occurrence?
    /// 0 = today, 1 = tomorrow, ...
    let nextDaysAhead: Int
}

extension Schedule {
    func subject(_ id: String) -> Subject {
        subjects.first { $0.id == id } ?? Subject(id: "", name: "?", color: "#8E8E93")
    }

    func occurs(_ l: Lesson, on day: Day) -> Bool {
        l.repeatMode == .weekly ? l.weekday == day.isoWeekday : l.date == day.key
    }

    /// All classes on `day`, sorted by start time.
    func lessons(on day: Day) -> [Occurrence] {
        lessons.filter { occurs($0, on: day) }
            .map { Occurrence(lesson: $0, subject: subject($0.subjectId), day: day, startMin: $0.startMin, endMin: $0.startMin + $0.duration) }
            .sorted { ($0.startMin, $0.endMin) < ($1.startMin, $1.endMin) }
    }

    /// Everything a widget shows at `now`. Start is inclusive, end is exclusive.
    func state(at now: Date) -> WidgetState {
        let day = Day(now)
        let today = lessons(on: day)
        let current = today.first { $0.start <= now && now < $0.end }
        var next = today.first { $0.start > now }
        var ahead = 0
        if next == nil {
            // Weekly classes repeat within 7 days; otherwise look as far as the last one-off class.
            let hasWeekly = lessons.contains { $0.repeatMode == .weekly }
            let lastOnce = lessons.compactMap { $0.repeatMode == .once ? $0.date : nil }.max() ?? day.key
            let limit = max(hasWeekly ? 7 : 0, day.days(to: Day(key: lastOnce) ?? day))
            var i = 1
            while i <= limit && next == nil {
                next = lessons(on: day.adding(days: i)).first
                ahead = i
                i += 1
            }
        }
        return WidgetState(day: day, today: today, current: current, next: next, nextDaysAhead: next == nil ? 0 : ahead)
    }
}

// MARK: - Redrawing

/// The next moment the widget looks different apart from the seconds of a countdown: the next whole minute.
/// The clock, class starts and ends, "2h 5m" and the switch to a seconds countdown all happen on whole minutes.
func nextRedraw(_ schedule: Schedule?, now: Date) -> Date {
    let t = now.timeIntervalSinceReferenceDate
    return Date(timeIntervalSinceReferenceDate: (t / 60).rounded(.down) * 60 + 60)
}

/// Whether a countdown shows seconds ("29:59": under an hour to the end of the current class or the next
/// start), so the seconds clock must tick.
func showsSeconds(_ schedule: Schedule?, now: Date) -> Bool {
    guard let s = schedule, !s.isEmpty else { return false }
    let st = s.state(at: now)
    return [st.current?.end, st.next?.start].compactMap { $0 }.contains { $0.timeIntervalSince(now) <= 3600 }
}
