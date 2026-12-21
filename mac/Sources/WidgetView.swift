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

/// Size of the gear in the header; an invisible AppKit button sits on top of it to catch clicks.
let gearSize: CGFloat = 13
let widgetPadding: CGFloat = 12
let widgetWidth: CGFloat = 252

struct WidgetView: View {
    @ObservedObject var clock: Clock
    @ObservedObject var store: Store
    /// ImageRenderer cannot draw the system blur, so snapshots use a plain background.
    var snapshot = false

    var body: some View {
        let now = clock.now
        let s = store.schedule
        let l = L10n(s?.lang)

        VStack(alignment: .leading, spacing: 9) {
            HStack(spacing: 6) {
                Text(l.widgetDate(now))
                Spacer()
                Text(l.clock(now)).monospacedDigit()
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

            if let s, !s.isEmpty {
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
        let secs = { (d: Date) in Int(d.timeIntervalSince(now).rounded(.down)) }
        let nextToday = st.nextDaysAhead == 0 ? st.next : nil

        if let c = st.current {
            let total = c.end.timeIntervalSince(c.start)
            mainCard(label: l.t(.now), o: c, timer: l.countdown(secs(c.end)), timerLabel: l.t(.left),
                     progress: now.timeIntervalSince(c.start) / total)
            if let n = nextToday {
                smallNext(title: l.t(.next), o: n, after: l.t(.inTime, ["t": l.countdown(secs(n.start))]), l: l)
            }
        } else if let n = nextToday {
            let noneStarted = st.today.first.map { $0.start > now } ?? false
            mainCard(label: l.t(noneStarted ? .firstClass : .nextClass), o: n, timer: l.countdown(secs(n.start)),
                     timerLabel: l.t(.untilStart), progress: nil)
        } else {
            VStack(alignment: .leading, spacing: 4) {
                Text(l.t(st.today.isEmpty ? .noClassesToday : .doneForToday))
                    .font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
                if let n = st.next {
                    let day = st.nextDaysAhead == 1 ? l.t(.tomorrow) : l.weekdayLong(n.day)
                    Text(l.t(.nextOn, ["day": day, "time": formatTime(n.startMin)]))
                        .font(.system(size: 11)).foregroundStyle(.white.opacity(0.75))
                    smallNext(title: "", o: n, after: l.t(.inTime, ["t": l.countdown(secs(n.start))]), l: l)
                        .padding(.top, 4)
                }
            }
        }

        if !st.today.isEmpty {
            Divider().overlay(Color.white.opacity(0.15))
            VStack(alignment: .leading, spacing: 3) {
                ForEach(st.today, id: \.lesson.id) { o in
                    let done = now >= o.end
                    let isNow = st.current?.lesson.id == o.lesson.id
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
            }
        }
    }

    func span(_ o: Occurrence) -> String { "\(formatTime(o.startMin))–\(formatTime(o.endMin))" }

    func mainCard(label: String, o: Occurrence, timer: String, timerLabel: String, progress: Double?) -> some View {
        let color = Color(hex: o.subject.color)
        return VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.system(size: 9.5, weight: .bold)).kerning(1).foregroundStyle(color)
            HStack(alignment: .firstTextBaseline) {
                Text(o.subject.name).font(.system(size: 16, weight: .bold)).foregroundStyle(.white)
                    .fixedSize(horizontal: false, vertical: true)
                Spacer()
                VStack(alignment: .trailing, spacing: 0) {
                    Text(timer).font(.system(size: 17, weight: .bold).monospacedDigit()).foregroundStyle(.white)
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

    func smallNext(title: String, o: Occurrence, after: String, l: L10n) -> some View {
        HStack(spacing: 8) {
            RoundedRectangle(cornerRadius: 2).fill(Color(hex: o.subject.color)).frame(width: 3, height: 26)
            VStack(alignment: .leading, spacing: 1) {
                Text((title.isEmpty ? "" : title + ": ") + o.subject.name + (o.lesson.room.isEmpty ? "" : " · " + o.lesson.room))
                    .font(.system(size: 11, weight: .semibold)).foregroundStyle(.white)
                Text("\(l.weekdayShort(o.day)) \(span(o)) · \(after)")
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
