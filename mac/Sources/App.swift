// The desktop widget app: a borderless window on the desktop and a menu bar icon.
import AppKit
import Combine
import OSLog
import SwiftUI
import UniformTypeIdentifiers

let editorBase = "https://mirast03.github.io/schedule-widget/"
/// See it with: log stream --predicate 'subsystem == "io.github.mirast03.schedulewidget"' --level debug
let log = Logger(subsystem: "io.github.mirast03.schedulewidget", category: "widget")

/// Keeps the schedule in ~/Library/Application Support/io.github.mirast03.schedulewidget/schedule.json.
final class Store: ObservableObject {
    static let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("io.github.mirast03.schedulewidget", isDirectory: true)

    let file: URL
    @Published private(set) var schedule: Schedule?
    @Published var notice: String?
    /// Another day shown with the arrows; nil = today, live.
    @Published var shownDay: Day?
    private var loadedModified: Date?
    private var noticeTimer: Timer?

    private var watcher: DispatchSourceFileSystemObject?

    /// SW_SCHEDULE_FILE=/path/to/schedule.json runs the widget on another file (for measuring and testing).
    init(file: URL = ProcessInfo.processInfo.environment["SW_SCHEDULE_FILE"].map { URL(fileURLWithPath: $0) }
            ?? Store.folder.appendingPathComponent("schedule.json")) {
        self.file = file
        load()
    }

    /// Reloads when the schedule file changes on disk (macOS tells us; nothing is polled).
    func watch() {
        let dir = file.deletingLastPathComponent()
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        let fd = open(dir.path, O_EVTONLY)
        guard fd >= 0 else { return }
        let source = DispatchSource.makeFileSystemObjectSource(fileDescriptor: fd, eventMask: [.write, .rename, .delete], queue: .main)
        source.setEventHandler { [weak self] in self?.reloadIfChanged() }
        source.setCancelHandler { close(fd) }
        source.resume()
        watcher = source
    }

    private var modified: Date? {
        (try? FileManager.default.attributesOfItem(atPath: file.path))?[.modificationDate] as? Date
    }

    func load() {
        loadedModified = modified
        guard let data = try? Data(contentsOf: file) else { schedule = nil; return }
        // An unreadable file is left untouched; it is only replaced by a successful import.
        schedule = try? ScheduleFile.parse(data)
    }

    /// Picks up changes made to the file by other programs.
    func reloadIfChanged() {
        if modified != loadedModified { load() }
    }

    /// A link to the editor that carries this schedule (?code=...), because the browser keeps its own copy,
    /// which may be empty or old. The editor takes the newer one.
    func editorLink(settings: Bool) -> URL {
        var url = editorBase
        if schedule != nil, let data = try? Data(contentsOf: file) {
            // Compact JSON keeps the link short.
            let compact = (try? JSONSerialization.jsonObject(with: data)).flatMap { try? JSONSerialization.data(withJSONObject: $0) }
            url += "?code=" + ScheduleFile.code(compact ?? data)
        }
        return URL(string: url + (settings ? "#/settings" : ""))!
    }

    /// Imports a schedule code, an import link or JSON text. The previous file is kept as schedule.previous.json.
    func importInput(_ text: String) throws {
        let data = try ScheduleFile.jsonData(fromInput: text)
        let s = try ScheduleFile.parse(data)
        let fm = FileManager.default
        try fm.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        let backup = file.deletingLastPathComponent().appendingPathComponent("schedule.previous.json")
        if fm.fileExists(atPath: file.path) {
            try? fm.removeItem(at: backup)
            try? fm.copyItem(at: file, to: backup)
        }
        try data.write(to: file, options: .atomic)
        loadedModified = modified
        schedule = s
        notice = L10n(s.lang).t(.updated)
        noticeTimer?.invalidate()
        noticeTimer = Timer.scheduledTimer(withTimeInterval: 4, repeats: false) { [weak self] _ in self?.notice = nil }
    }
}

/// A button that reacts to the first click even when the app is not active.
final class ClickButton: NSButton {
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
}

/// Hosting view that drags the whole window by any point of the widget.
final class DragHost<Content: View>: NSHostingView<Content> {
    private var grab: NSPoint = .zero
    override var mouseDownCanMoveWindow: Bool { false }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override func mouseDown(with event: NSEvent) { grab = NSEvent.mouseLocation - (window?.frame.origin ?? .zero) }
    override func mouseDragged(with event: NSEvent) {
        guard let w = window else { return }
        let m = NSEvent.mouseLocation
        w.setFrameOrigin(NSPoint(x: m.x - grab.x, y: m.y - grab.y))
    }
    override func mouseUp(with event: NSEvent) { window?.saveFrame(usingName: "ScheduleWidget") }

    // The close button is visible only while the pointer is over the widget.
    weak var closeButton: NSButton?
    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        trackingAreas.filter { $0.userInfo?["close"] != nil }.forEach(removeTrackingArea)
        addTrackingArea(NSTrackingArea(rect: .zero, options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect],
                                       owner: self, userInfo: ["close": true]))
    }
    override func mouseEntered(with event: NSEvent) { super.mouseEntered(with: event); closeButton?.isHidden = false }
    override func mouseExited(with event: NSEvent) { super.mouseExited(with: event); closeButton?.isHidden = true }
}
func - (a: NSPoint, b: NSPoint) -> NSPoint { NSPoint(x: a.x - b.x, y: a.y - b.y) }

final class WidgetWindow: NSWindow {
    override var canBecomeKey: Bool { true }
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate {
    let store = Store()
    let clock = Clock()
    let seconds = SecondsClock()
    var window: WidgetWindow!
    var host: DragHost<WidgetView>!
    var statusItem: NSStatusItem!

    var l: L10n { L10n(store.schedule?.lang) }
    var isHiddenByUser: Bool {
        get { UserDefaults.standard.bool(forKey: "widgetHidden") }
        set { UserDefaults.standard.set(newValue, forKey: "widgetHidden") }
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        host = DragHost(rootView: WidgetView(clock: clock, seconds: seconds, store: store))
        host.frame.size = host.fittingSize

        window = WidgetWindow(contentRect: NSRect(origin: .zero, size: host.fittingSize),
                              styleMask: [.borderless], backing: .buffered, defer: false)
        window.contentView = host
        window.isOpaque = false
        window.backgroundColor = .clear
        window.hasShadow = true
        // Just above the desktop icons, below normal windows.
        window.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
        window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        window.isMovableByWindowBackground = false

        if !window.setFrameUsingName("ScheduleWidget"), let s = NSScreen.main?.visibleFrame {
            window.setFrameTopLeftPoint(NSPoint(x: s.maxX - host.fittingSize.width - 24, y: s.maxY - 24))
        }
        window.setFrameAutosaveName("ScheduleWidget")

        // Right click on the widget
        let menu = NSMenu()
        menu.delegate = self
        host.menu = menu

        // Close button in the top left corner (on hover)
        let close = ClickButton(image: NSImage(systemSymbolName: "xmark.circle.fill", accessibilityDescription: "Hide")!,
                                target: self, action: #selector(hideWidget))
        close.isBordered = false
        close.contentTintColor = .white
        close.frame = NSRect(x: 1, y: host.isFlipped ? 1 : host.frame.height - 17, width: 16, height: 16)
        close.autoresizingMask = host.isFlipped ? [.maxXMargin, .maxYMargin] : [.maxXMargin, .minYMargin]
        close.isHidden = true
        host.addSubview(close)
        host.closeButton = close

        // Invisible buttons over the gear, the arrows and the "Today" pill drawn by SwiftUI (WidgetView.swift).
        // From the right edge of the content: gear, ›, ‹, then the pill.
        let right = widgetWidth - widgetPadding
        let gearX = right - gearSize
        let nextX = gearX - headerSpacing - arrowSize
        let prevX = nextX - headerSpacing - arrowSize
        let todayX = prevX - headerSpacing - todayWidth
        let half = headerSpacing / 2
        gearButton = headerButton(x: gearX - half, width: right + 4 - (gearX - half), action: #selector(openEditor))
        nextButton = headerButton(x: nextX - half, width: arrowSize + headerSpacing, action: #selector(nextDay))
        prevButton = headerButton(x: prevX - half, width: arrowSize + headerSpacing, action: #selector(previousDay))
        todayButton = headerButton(x: todayX - 2, width: todayWidth + 4, action: #selector(showToday))
        updateHeaderButtons()

        // Menu bar icon
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        statusItem.button?.image = NSImage(systemSymbolName: "calendar", accessibilityDescription: "Schedule")
        let barMenu = NSMenu()
        barMenu.delegate = self
        statusItem.menu = barMenu

        // Redraw only when something on the widget changes, and only while it can be seen.
        clock.nextTick = { [weak self] now in nextRedraw(self?.store.schedule, now: now) }
        clock.onTick = { [weak self] in
            log.debug("redraw")
            DispatchQueue.main.async { self?.fitWindow() }
            self?.updateSeconds()
        }
        store.watch()
        storeChanges = store.objectWillChange.sink { [weak self] in
            // After the change: redraw at once (a new schedule may need a different tick).
            DispatchQueue.main.async {
                guard let self else { return }
                if !self.clock.isPaused { self.clock.resume() }
                self.updateHeaderButtons()
                self.updateSeconds()
                self.fitWindow()
            }
        }
        let nc = NotificationCenter.default, ws = NSWorkspace.shared.notificationCenter
        nc.addObserver(self, selector: #selector(updateRunning), name: NSWindow.didChangeOcclusionStateNotification, object: window)
        for name in [NSWorkspace.screensDidSleepNotification, NSWorkspace.screensDidWakeNotification,
                     NSWorkspace.sessionDidResignActiveNotification, NSWorkspace.sessionDidBecomeActiveNotification,
                     NSWorkspace.didWakeNotification] {
            ws.addObserver(self, selector: #selector(updateRunning(_:)), name: name, object: nil)
        }

        if !isHiddenByUser { window.orderFront(nil) }
        updateRunning()
        if ProcessInfo.processInfo.environment["SW_SELFTEST"] != nil {
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.selfTest() }
        }
    }

    /// SW_SELFTEST=1: clicks the header with synthetic mouse events, prints what happened and quits.
    /// Checks that the invisible buttons sit on the symbols and get the clicks (no Accessibility access needed).
    func selfTest() {
        func click(_ x: CGFloat) -> String {
            // A point in the middle of the header line, `x` from the widget's left edge.
            let local = NSPoint(x: x, y: host.isFlipped ? widgetPadding + gearSize / 2 : host.bounds.height - widgetPadding - gearSize / 2)
            let inWindow = host.convert(local, to: nil)
            let hit = window.contentView?.superview?.hitTest(window.contentView!.superview!.convert(inWindow, from: nil))
            let name = hit === gearButton ? "gear" : hit === prevButton ? "prev" : hit === nextButton ? "next" : hit === todayButton ? "today" : String(describing: type(of: hit as Any))
            if hit !== gearButton {
                for type in [NSEvent.EventType.leftMouseUp, .leftMouseDown] {
                    let e = NSEvent.mouseEvent(with: type, location: inWindow, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                                               windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1)!
                    if type == .leftMouseUp { NSApp.postEvent(e, atStart: false) } else { window.sendEvent(e) }
                }
            }
            return name
        }
        let right = widgetWidth - widgetPadding
        let today = Day(Date())
        let gearX = right - gearSize / 2, nextX = right - gearSize - headerSpacing - arrowSize / 2
        let prevX = nextX - headerSpacing - arrowSize, pillX = prevX - arrowSize / 2 - headerSpacing - todayWidth / 2
        let shown = { self.store.shownDay?.key ?? "today" }
        let steps: [() -> String] = [
            { "gear symbol -> \(click(gearX))" },
            { "› symbol -> \(click(nextX))" },
            { "  shows \(shown()) (tomorrow is \(today.adding(days: 1).key))" },
            { "‹ symbol -> \(click(prevX))" },
            { "‹ symbol -> \(click(prevX))" },
            { "  shows \(shown()) (yesterday is \(today.adding(days: -1).key))" },
            { "Today pill -> \(click(pillX))" },
            { "  shows \(shown())" },
            { "date text -> \(click(40)) (drags the widget)" },
            {
                let u = self.store.editorLink(settings: true).absoluteString
                let same = (try? ScheduleFile.parse(ScheduleFile.jsonData(fromInput: u)))?.lessons.count == self.store.schedule?.lessons.count
                return "gear link: \(u.count) characters, ends with #/settings: \(u.hasSuffix("#/settings")), carries this schedule: \(same)"
            },
        ]
        func run(_ i: Int) {
            guard i < steps.count else { fflush(stdout); NSApp.terminate(nil); return }
            print(steps[i]())
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { run(i + 1) }
        }
        run(0)
    }

    private var storeChanges: AnyCancellable?
    private var screensAsleep = false
    private var gearButton, prevButton, nextButton, todayButton: NSButton!
    private var backToToday: Timer?

    func headerButton(x: CGFloat, width: CGFloat, action: Selector) -> NSButton {
        let b = ClickButton(title: "", target: self, action: action)
        b.isTransparent = true
        let top = widgetPadding - 4, height = gearSize + 8
        b.frame = NSRect(x: x, y: host.isFlipped ? top : host.frame.height - top - height, width: width, height: height)
        b.autoresizingMask = host.isFlipped ? [.minXMargin, .maxYMargin] : [.minXMargin, .minYMargin]
        host.addSubview(b)
        return b
    }

    /// The arrows exist only with classes; the pill only while another day is shown.
    func updateHeaderButtons() {
        let hasClasses = !(store.schedule?.isEmpty ?? true)
        prevButton.isHidden = !hasClasses
        nextButton.isHidden = !hasClasses
        todayButton.isHidden = !hasClasses || store.shownDay == nil
        gearButton.toolTip = l.t(.settings)
        prevButton.toolTip = l.t(.prevDay)
        nextButton.toolTip = l.t(.nextDay)
    }

    @objc func previousDay() { shiftDay(-1) }
    @objc func nextDay() { shiftDay(1) }
    @objc func showToday() { store.shownDay = nil }

    func shiftDay(_ delta: Int) {
        let today = Day(Date())
        let day = (store.shownDay ?? today).adding(days: delta)
        store.shownDay = day == today ? nil : day
        // Back to today by itself after a while, so the widget never stays on another day by mistake.
        backToToday?.invalidate()
        backToToday = Timer.scheduledTimer(withTimeInterval: 120, repeats: false) { [weak self] _ in self?.store.shownDay = nil }
    }

    /// Pauses the clock while the widget is hidden, covered by windows, the screen is off or locked.
    @objc func updateRunning(_ note: Notification? = nil) {
        switch note?.name {
        case NSWorkspace.screensDidSleepNotification?, NSWorkspace.sessionDidResignActiveNotification?: screensAsleep = true
        case NSWorkspace.screensDidWakeNotification?, NSWorkspace.sessionDidBecomeActiveNotification?, NSWorkspace.didWakeNotification?: screensAsleep = false
        default: break
        }
        // SW_ASSUME_VISIBLE=1 keeps it running when covered, to measure its energy use behind other windows.
        let covered = !window.occlusionState.contains(.visible) && ProcessInfo.processInfo.environment["SW_ASSUME_VISIBLE"] == nil
        let visible = !isHiddenByUser && !screensAsleep && !covered
        if visible && clock.isPaused {
            log.notice("resume")
            clock.resume()
        } else if !visible && !clock.isPaused {
            log.notice("pause (hidden: \(self.isHiddenByUser), screen off or locked: \(self.screensAsleep), covered: \(covered))")
            clock.pause()
        }
        updateSeconds()
    }

    /// The seconds clock runs only while the widget runs and shows a countdown with seconds.
    func updateSeconds() {
        let on = !clock.isPaused && store.shownDay == nil && showsSeconds(store.schedule, now: Date())
        if on != seconds.isRunning { log.debug("seconds \(on ? "on" : "off")") }
        seconds.run(on)
    }

    /// Resizes the window to the widget, keeping its top left corner in place.
    func fitWindow() {
        let size = host.fittingSize
        guard size != window.frame.size else { return }
        let top = window.frame.maxY
        window.setFrame(NSRect(x: window.frame.minX, y: top - size.height, width: size.width, height: size.height), display: true)
    }

    // MARK: Menus

    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        let item = { (title: String, action: Selector) in
            let i = NSMenuItem(title: title, action: action, keyEquivalent: "")
            i.target = self
            menu.addItem(i)
        }
        if menu === statusItem.menu {
            item(isHiddenByUser ? l.t(.showWidget) : l.t(.hideWidget), #selector(toggleWidget))
            menu.addItem(.separator())
            item(l.t(.editSchedule), #selector(openEditor))
            item(l.t(.pasteSchedule), #selector(pasteSchedule))
            item(l.t(.openFile), #selector(openFile))
            menu.addItem(.separator())
            item(l.t(.quit), #selector(NSApplication.terminate(_:)))
        } else {
            item(l.t(.hideWidget), #selector(hideWidget))
            item(l.t(.editSchedule), #selector(openEditor))
        }
    }

    @objc func toggleWidget() { setHidden(!isHiddenByUser) }
    @objc func hideWidget() { setHidden(true) }
    func setHidden(_ hidden: Bool) {
        isHiddenByUser = hidden
        if hidden { window.orderOut(nil) } else { window.orderFront(nil) }
        updateRunning()
    }

    @objc func openEditor() { NSWorkspace.shared.open(store.editorLink(settings: true)) }

    @objc func pasteSchedule() {
        importSchedule(NSPasteboard.general.string(forType: .string) ?? "")
    }

    @objc func openFile() {
        NSApp.activate(ignoringOtherApps: true)
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.json, .plainText]
        guard panel.runModal() == .OK, let url = panel.url else { return }
        importSchedule((try? String(contentsOf: url, encoding: .utf8)) ?? "")
    }

    func importSchedule(_ text: String) {
        do {
            try store.importInput(text)
            setHidden(false)
            fitWindow()
        } catch {
            NSApp.activate(ignoringOtherApps: true)
            let alert = NSAlert()
            alert.messageText = l.t(.importFailed)
            alert.informativeText = l.message(for: error)
            alert.alertStyle = .warning
            alert.runModal()
        }
    }

    // MARK: schedulewidget://import?code=SW1...  (sent by the editor's "Send to Mac widget" button)

    func application(_ application: NSApplication, open urls: [URL]) {
        for url in urls where url.scheme == "schedulewidget" { importSchedule(url.absoluteString) }
    }

    /// Opening the app again (Spotlight, Finder) brings a hidden widget back.
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        setHidden(false)
        return false
    }
}

@main
struct Main {
    static func main() {
        let args = CommandLine.arguments
        // Schedule --snapshot out.png "2027-01-11 09:20" [schedule.json] [shown day YYYY-MM-DD]
        if args.count >= 4, args[1] == "--snapshot" {
            let f = DateFormatter()
            f.dateFormat = "yyyy-MM-dd HH:mm"
            let clock = Clock(now: f.date(from: args[3]) ?? Date())
            let store = args.count >= 5 ? Store(file: URL(fileURLWithPath: args[4])) : Store()
            if args.count >= 6 { store.shownDay = Day(key: args[5]) }
            MainActor.assumeIsolated {
                let r = ImageRenderer(content: WidgetView(clock: clock, store: store, snapshot: true).padding(16).background(Color(white: 0.35)))
                r.scale = 2
                if let img = r.nsImage, let t = img.tiffRepresentation, let rep = NSBitmapImageRep(data: t),
                   let png = rep.representation(using: .png, properties: [:]) {
                    try? png.write(to: URL(fileURLWithPath: args[2]))
                }
            }
            return
        }
        let app = NSApplication.shared
        let delegate = AppDelegate()
        app.delegate = delegate
        app.setActivationPolicy(.accessory)
        app.run()
    }
}
