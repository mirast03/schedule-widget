// The desktop widget app: a borderless window on the desktop and a menu bar icon.
import AppKit
import Combine
import OSLog
import SwiftUI
import UniformTypeIdentifiers

let editorURL = URL(string: "https://mirast03.github.io/schedule-widget/#/settings")!
/// See it with: log stream --predicate 'subsystem == "io.github.mirast03.schedulewidget"' --level debug
let log = Logger(subsystem: "io.github.mirast03.schedulewidget", category: "widget")

/// Keeps the schedule in ~/Library/Application Support/io.github.mirast03.schedulewidget/schedule.json.
final class Store: ObservableObject {
    static let folder = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        .appendingPathComponent("io.github.mirast03.schedulewidget", isDirectory: true)

    let file: URL
    @Published private(set) var schedule: Schedule?
    @Published var notice: String?
    private var loadedModified: Date?
    private var noticeTimer: Timer?

    private var watcher: DispatchSourceFileSystemObject?

    init(file: URL = Store.folder.appendingPathComponent("schedule.json")) {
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
    var window: WidgetWindow!
    var host: DragHost<WidgetView>!
    var statusItem: NSStatusItem!

    var l: L10n { L10n(store.schedule?.lang) }
    var isHiddenByUser: Bool {
        get { UserDefaults.standard.bool(forKey: "widgetHidden") }
        set { UserDefaults.standard.set(newValue, forKey: "widgetHidden") }
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        host = DragHost(rootView: WidgetView(clock: clock, store: store))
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

        // Invisible button over the gear drawn by SwiftUI: opens the editor
        let hit = gearSize + 8
        let gear = ClickButton(title: "", target: self, action: #selector(openEditor))
        gear.isTransparent = true
        gear.toolTip = l.t(.settings)
        let top = widgetPadding - 4
        gear.frame = NSRect(x: widgetWidth - widgetPadding - gearSize - 4, y: host.isFlipped ? top : host.frame.height - top - hit,
                            width: hit, height: hit)
        gear.autoresizingMask = host.isFlipped ? [.minXMargin, .maxYMargin] : [.minXMargin, .minYMargin]
        host.addSubview(gear)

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
        }
        store.watch()
        storeChanges = store.objectWillChange.sink { [weak self] in
            // After the change: redraw at once (a new schedule may need a different tick).
            DispatchQueue.main.async {
                guard let self else { return }
                if !self.clock.isPaused { self.clock.resume() }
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
    }

    private var storeChanges: AnyCancellable?
    private var screensAsleep = false

    /// Pauses the clock while the widget is hidden, covered by windows, the screen is off or locked.
    @objc func updateRunning(_ note: Notification? = nil) {
        switch note?.name {
        case NSWorkspace.screensDidSleepNotification?, NSWorkspace.sessionDidResignActiveNotification?: screensAsleep = true
        case NSWorkspace.screensDidWakeNotification?, NSWorkspace.sessionDidBecomeActiveNotification?, NSWorkspace.didWakeNotification?: screensAsleep = false
        default: break
        }
        let covered = !window.occlusionState.contains(.visible)
        let visible = !isHiddenByUser && !screensAsleep && !covered
        if visible && clock.isPaused {
            log.notice("resume")
            clock.resume()
        } else if !visible && !clock.isPaused {
            log.notice("pause (hidden: \(self.isHiddenByUser), screen off or locked: \(self.screensAsleep), covered: \(covered))")
            clock.pause()
        }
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

    @objc func openEditor() { NSWorkspace.shared.open(editorURL) }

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
        // Schedule --snapshot out.png "2027-01-11 09:20" [schedule.json]
        if args.count >= 4, args[1] == "--snapshot" {
            let f = DateFormatter()
            f.dateFormat = "yyyy-MM-dd HH:mm"
            let clock = Clock(now: f.date(from: args[3]) ?? Date())
            let store = args.count >= 5 ? Store(file: URL(fileURLWithPath: args[4])) : Store()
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
