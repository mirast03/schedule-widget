// The widget. Design and behaviour come from the original macOS widget.
import AppKit
import SwiftUI

/// Redraws the widget only as often as its contents change, and not at all while it is paused.
final class Clock: ObservableObject {
    @Published var now = Date()
    /// When to redraw next, given the current time.
    var nextTick: (Date) -> Date = { $0 }
    /// Called after every redraw.
    var onTick: () -> Void = {}
    private var timer: Timer?
    private(set) var isPaused = true

    init(now: Date = Date()) { self.now = now }

    func pause() {
        isPaused = true
        timer?.invalidate()
        timer = nil
    }

    /// Redraws now and schedules the next redraw.
    func resume() {
        isPaused = false
        tick()
    }

    private func tick() {
        timer?.invalidate()
        guard !isPaused else { return }
        now = Date()
        onTick()
        let next = nextTick(now)
        let t = Timer(fire: next, interval: 0, repeats: false) { [weak self] _ in self?.tick() }
        // Lets macOS group the wake-up with others; small enough that the clock never looks late.
        t.tolerance = next.timeIntervalSince(now) > 2 ? 0.5 : 0.05
        RunLoop.main.add(t, forMode: .common)
        timer = t
    }
}

extension Color {
    /// "#RRGGBB"
    init(hex: String) {
        let v = UInt32(hex.dropFirst(), radix: 16) ?? 0x8E8E93
        self.init(red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255)
    }
}

/// Sizes in the header. Invisible AppKit buttons sit on top of the gear, the arrows and the "Today" pill
/// to catch clicks (App.swift), so these frames are fixed.
let gearSize: CGFloat = 13
let arrowSize: CGFloat = 14
let todayWidth: CGFloat = 54
let headerSpacing: CGFloat = 6
let widgetPadding: CGFloat = 12
let widgetWidth: CGFloat = 252

/// Ticks every second, but only while a countdown with seconds is on screen (App.swift turns it on and off).
final class SecondsClock: ObservableObject {
    @Published private(set) var now = Date()
    private var timer: Timer?
    var isRunning: Bool { timer != nil }

    func run(_ on: Bool) {
        guard on != isRunning else { return }
        timer?.invalidate()
        timer = nil
        guard on else { return }
        now = Date()
        let nextSecond = Date(timeIntervalSinceReferenceDate: now.timeIntervalSinceReferenceDate.rounded(.down) + 1)
        let t = Timer(fire: nextSecond, interval: 1, repeats: true) { [weak self] _ in self?.now = Date() }
        t.tolerance = 0.1
        RunLoop.main.add(t, forMode: .common)
        timer = t
    }
}

/// "29:59", "2h 5m". Watches the seconds clock by itself, so a tick redraws just this text.
struct Countdown: View {
    @ObservedObject var seconds: SecondsClock
    let minuteNow: Date
    let target: Date
    let l: L10n
    let format: (String) -> String

    var body: some View {
        let now = seconds.isRunning ? max(seconds.now, minuteNow) : minuteNow
        Text(format(l.countdown(Int(target.timeIntervalSince(now).rounded(.down)))))
    }
}

struct WidgetView: View {
    @ObservedObject var clock: Clock
    var seconds = SecondsClock()
    @ObservedObject var store: Store
    /// ImageRenderer cannot draw the system blur, so snapshots use a plain background.
    var snapshot = false

    var body: some View {
        let now = clock.now
        let s = store.schedule
        let l = L10n(s?.lang)
        let hasClasses = !(s?.isEmpty ?? true)
        let shown = hasClasses ? store.shownDay : nil

        VStack(alignment: .leading, spacing: 9) {
            HStack(spacing: headerSpacing) {
                Text(shown.map(l.shortDate) ?? l.widgetDate(now)).lineLimit(1).minimumScaleFactor(0.85)
                Spacer(minLength: 4)
                if shown != nil {
                    Text(l.t(.today))
                        .font(.system(size: 10, weight: .semibold)).lineLimit(1).minimumScaleFactor(0.7)
                        .foregroundStyle(.white)
                        .frame(width: todayWidth, height: 16)
                        .background(Capsule().fill(Color(hex: "#5C9EFF")))
                } else {
                    Text(l.clock(now)).monospacedDigit()
                }
                if hasClasses {
                    ForEach(["chevron.left", "chevron.right"], id: \.self) { name in
                        Image(systemName: name)
                            .font(.system(size: 10.5, weight: .bold))
                            .frame(width: arrowSize, height: gearSize)
                            .foregroundStyle(.white.opacity(0.6))
                    }
                }
                Image(systemName: "gearshape.fill")
                    .font(.system(size: 11.5))
                    .frame(width: gearSize, height: gearSize)
                    .foregroundStyle(.white.opacity(0.55))
            }
            .font(.system(size: 11, weight: .semibold))
            .foregroundStyle(.white.opacity(0.7))

            if let notice = store.notice {
                Label(notice, systemImage: "checkmark.circle.fill")
                    .font(.system(size: 11, weight: .semibold))
                    .foregroundStyle(Color(hex: "#6BD98C"))
            }

            if let s, let d = shown {
                dayView(s.lessons(on: d), day: d, now: now, l: l)
            } else if let s, !s.isEmpty {
                content(s.state(at: now), now: now, l: l)
            } else {
                VStack(alignment: .leading, spacing: 4) {
                    Text(l.t(.emptyTitle)).font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
                    Text(l.t(.emptyHint)).font(.system(size: 11)).foregroundStyle(.white.opacity(0.75))
                }
            }
        }
        .padding(widgetPadding)
        .frame(width: widgetWidth)
        .background(
            RoundedRectangle(cornerRadius: 18, style: .continuous)
                .fill(Color.black.opacity(0.22))
                .background(
                    Group {
                        if snapshot { Color(white: 0.16) } else { VisualEffect().opacity(0.55) }
                    }
                    .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
                )
        )
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Color.white.opacity(0.10), lineWidth: 1))
        .fixedSize()
    }

    @ViewBuilder
    func content(_ st: WidgetState, now: Date, l: L10n) -> some View {
        let nextToday = st.nextDaysAhead == 0 ? st.next : nil

        if let c = st.current {
            let total = c.end.timeIntervalSince(c.start)
            mainCard(label: l.t(.now), o: c, timer: countdown(to: c.end, l: l), timerLabel: l.t(.left),
                     progress: now.timeIntervalSince(c.start) / total)
            if let n = nextToday {
                smallNext(title: l.t(.next), o: n, l: l)
            }
        } else if let n = nextToday {
            let noneStarted = st.today.first.map { $0.start > now } ?? false
            mainCard(label: l.t(noneStarted ? .firstClass : .nextClass), o: n, timer: countdown(to: n.start, l: l),
                     timerLabel: l.t(.untilStart), progress: nil)
        } else {
            VStack(alignment: .leading, spacing: 4) {
                Text(l.t(st.today.isEmpty ? .noClassesToday : .doneForToday))
                    .font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
                if let n = st.next {
                    let day = st.nextDaysAhead == 1 ? l.t(.tomorrow) : l.weekdayLong(n.day)
                    Text(l.t(.nextOn, ["day": day, "time": formatTime(n.startMin)]))
                        .font(.system(size: 11)).foregroundStyle(.white.opacity(0.75))
                    smallNext(title: "", o: n, l: l)
                        .padding(.top, 4)
                }
            }
        }

        if !st.today.isEmpty {
            Divider().overlay(Color.white.opacity(0.15))
            VStack(alignment: .leading, spacing: 3) {
                ForEach(st.today, id: \.lesson.id) { o in
                    row(o, done: now >= o.end, isNow: st.current?.lesson.id == o.lesson.id)
                }
            }
        }
    }

    /// Another day, opened with the arrows: its classes, without countdowns.
    @ViewBuilder
    func dayView(_ list: [Occurrence], day: Day, now: Date, l: L10n) -> some View {
        let ahead = Day(now).days(to: day)
        let title = ahead == 1 ? l.t(.tomorrow) : ahead == -1 ? l.t(.yesterday) : l.weekdayLong(day)
        VStack(alignment: .leading, spacing: 4) {
            Text(title.capitalizedFirst).font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
            Text(list.isEmpty ? l.t(.noClassesDay) : l.classes(list.count))
                .font(.system(size: 11)).foregroundStyle(.white.opacity(0.75))
        }
        if !list.isEmpty {
            Divider().overlay(Color.white.opacity(0.15))
            VStack(alignment: .leading, spacing: 3) {
                ForEach(list, id: \.lesson.id) { o in row(o, done: false, isNow: false) }
            }
        }
    }

    func row(_ o: Occurrence, done: Bool, isNow: Bool) -> some View {
        HStack(spacing: 6) {
            RoundedRectangle(cornerRadius: 2).fill(Color(hex: o.subject.color).opacity(done ? 0.5 : 1))
                .frame(width: 3, height: 14)
            Text(span(o)).font(.system(size: 10.5).monospacedDigit())
                .lineLimit(1).fixedSize().frame(width: 72, alignment: .leading)
            Text(o.subject.name).font(.system(size: 10.5, weight: .semibold)).lineLimit(1)
            Spacer(minLength: 6)
            Text(o.lesson.room).font(.system(size: 10.5, design: .monospaced)).lineLimit(1).fixedSize()
        }
        .foregroundStyle(.white.opacity(done ? 0.35 : 0.9))
        .strikethrough(done, color: .white.opacity(0.35))
        .padding(.vertical, 2).padding(.horizontal, 6)
        .background(RoundedRectangle(cornerRadius: 6).fill(isNow ? Color.white.opacity(0.12) : .clear))
    }

    func span(_ o: Occurrence) -> String { "\(formatTime(o.startMin))–\(formatTime(o.endMin))" }

    /// A countdown text. Only these texts redraw every second (see Countdown), not the whole widget.
    func countdown(to target: Date, l: L10n, format: @escaping (String) -> String = { $0 }) -> Countdown {
        Countdown(seconds: seconds, minuteNow: clock.now, target: target, l: l, format: format)
    }

    func mainCard(label: String, o: Occurrence, timer: Countdown, timerLabel: String, progress: Double?) -> some View {
        let color = Color(hex: o.subject.color)
        return VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.system(size: 9.5, weight: .bold)).kerning(1).foregroundStyle(color)
            HStack(alignment: .firstTextBaseline) {
                Text(o.subject.name).font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
                    .fixedSize(horizontal: false, vertical: true)
                Spacer()
                VStack(alignment: .trailing, spacing: 0) {
                    timer.font(.system(size: 17, weight: .bold).monospacedDigit()).foregroundStyle(.white)
                    Text(timerLabel).font(.system(size: 9.5)).foregroundStyle(.white.opacity(0.6))
                }
            }
            HStack(spacing: 14) {
                if !o.lesson.room.isEmpty { Label(o.lesson.room, systemImage: "door.left.hand.open") }
                Label(span(o), systemImage: "clock")
            }
            .font(.system(size: 11.5, weight: .medium)).foregroundStyle(.white.opacity(0.85))
            if let p = progress {
                GeometryReader { g in
                    ZStack(alignment: .leading) {
                        Capsule().fill(Color.white.opacity(0.15))
                        Capsule().fill(color).frame(width: g.size.width * min(max(p, 0), 1))
                    }
                }.frame(height: 4).padding(.top, 2)
            }
        }
        .padding(10)
        .background(RoundedRectangle(cornerRadius: 12).fill(color.opacity(0.14)))
    }

    func smallNext(title: String, o: Occurrence, l: L10n) -> some View {
        HStack(spacing: 8) {
            RoundedRectangle(cornerRadius: 2).fill(Color(hex: o.subject.color)).frame(width: 3, height: 26)
            VStack(alignment: .leading, spacing: 1) {
                Text((title.isEmpty ? "" : title + ": ") + o.subject.name + (o.lesson.room.isEmpty ? "" : " · " + o.lesson.room))
                    .font(.system(size: 11, weight: .semibold)).foregroundStyle(.white)
                countdown(to: o.start, l: l) { "\(l.weekdayShort(o.day)) \(span(o)) · " + l.t(.inTime, ["t": $0]) }
                    .font(.system(size: 10).monospacedDigit()).foregroundStyle(.white.opacity(0.65))
            }
        }
    }
}

struct VisualEffect: NSViewRepresentable {
    func makeNSView(context: Context) -> NSVisualEffectView {
        let v = NSVisualEffectView()
        v.material = .hudWindow; v.blendingMode = .behindWindow; v.state = .active
        return v
    }
    func updateNSView(_ nsView: NSVisualEffectView, context: Context) {}
}
