# Schedule Widget

A class schedule with widgets: see the current or next class, its room, a live countdown and today's list at a glance.

No server and no sign-up. Your schedule stays on your devices and moves between them as a file or a short code.

| Part | Technology | Status |
|---|---|---|
| Editor (web app, works offline) | TypeScript, React, Vite, PWA | ready: https://mirast03.github.io/schedule-widget/ |
| Mac widget | SwiftUI | ready: see [Mac widget](#mac-widget) |
| iPhone widget | [Scriptable](https://scriptable.app) (free app) | ready: see [iPhone widget](#iphone-widget) |
| Android widget | Capacitor + Jetpack Glance | later |
| Windows widget | Tauri 2 | later |

## Editor

Open https://mirast03.github.io/schedule-widget/. The main screen is the widget: the ‹ › arrows (or the ← → keys) show the classes of other days, **Today** goes back, and the small gear opens the settings:

- **Calendar**: pick a day. Dots show its classes in their subject colors.
- **Every Monday** (bottom left of the calendar): on, the day's classes repeat every week; off, they stay only on that date.
- **Add class**: subject, color, start (10 minutes after the previous class), duration (50 minutes by default), room. Overlapping classes get a warning.
- **Copy day** to another day, adding to or replacing its classes.
- **Subjects**, **Language** (English, Kazakh, Russian), **Backup & transfer** (file, code, import).

Install it as an app: on iPhone, Safari → Share → *Add to Home Screen*; on a computer, the install icon in Chrome's or Edge's address bar, or *File → Add to Dock* in Safari. It works offline.

### Run locally

Needs Node.js 20.19 or newer.

```sh
cd editor
npm install
npm run dev      # http://localhost:5173/schedule-widget/ (also on your phone via the Network address)
npm test         # logic tests, including schema/test-cases.json
npm run build    # production build in editor/dist
```

For checking: `?now=2027-01-11T09:20` fakes the clock, `?demo` shows the example schedule without saving anything.

The widgets open the editor with their schedule in the link (`?code=SW1…`, plus `day=YYYY-MM-DD` from the arrows), because each browser keeps its own copy, which may be empty or old. The editor takes the widget's schedule when it is the same age or newer (keeping the replaced one in `localStorage["schedule-widget.previous"]`), keeps its own when that is newer, and then removes the code from the address. When the widget is known to have an older schedule, the settings show a **Send to … widget** reminder.

Every push to `main` that touches `editor/` or `schema/` is tested, built and published to GitHub Pages by [.github/workflows/editor.yml](.github/workflows/editor.yml).

## Mac widget

A small widget on the desktop: the current or next class, its room, a live countdown and today's list. Drag it anywhere. The ‹ › arrows show the classes of other days right in the widget; **Today** (or two minutes without clicks) goes back. The × (on hover) or a right click hides it; the calendar icon in the menu bar shows it again. The ⚙ opens the editor with the widget's schedule.

Needs macOS 13 or newer and Swift (Xcode or the Command Line Tools: `xcode-select --install`).

```sh
cd mac
./build.sh install     # build, copy to ~/Applications/Schedule Widget.app, start now and at login
./build.sh uninstall   # remove the app and the login item (your schedule is kept)
./build.sh test        # run schema/test-cases.json against the Swift code
./build.sh             # only build mac/build/Schedule Widget.app
```

Energy: the widget stops completely while it is covered by windows, hidden, or the screen is off or locked. Otherwise it redraws once a minute; only in the hour before and during a class, when a countdown shows seconds, the countdown text alone redraws every second. Measured on an Apple silicon Mac: 0.0% CPU when covered or far from a class, about 0.4% while a seconds countdown is visible. To measure: `SW_ASSUME_VISIBLE=1 SW_SCHEDULE_FILE=test.json "build/Schedule Widget.app/Contents/MacOS/ScheduleDesktopWidget"` and `top -pid <pid> -stats pid,cpu,idlew,power`.

Check that clicks reach the header buttons (no Accessibility access needed): `SW_SELFTEST=1 "build/Schedule Widget.app/Contents/MacOS/ScheduleDesktopWidget"` clicks the gear, the arrows and *Today* with synthetic events and prints what happened.

### Getting the schedule into the widget

1. Open the editor in a browser on the Mac → ⚙ → **Widgets** → **Send to Mac widget**.
2. The browser asks whether to open “Schedule Widget”: allow it. The widget shows the new schedule at once.

Send again after every change in the editor. Other ways, from the menu bar icon: **Paste schedule from clipboard** (after *Copy code* in the editor) or **Open schedule file…** (a `schedule.json` saved by the editor).

The widget keeps the schedule in `~/Library/Application Support/io.github.mirast03.schedulewidget/schedule.json` (the previous one in `schedule.previous.json`) and reloads it when the file changes.

GitHub Actions tests and builds the app on every change ([.github/workflows/mac.yml](.github/workflows/mac.yml)); the zipped app is attached to each run. The app is called *Schedule Widget* so it does not clash with the editor installed from Safari (*File → Add to Dock*), which macOS names *Schedule*. The app is not notarized, so a downloaded copy needs a right click → *Open* the first time. Building it yourself with `./build.sh install` avoids that.

## iPhone widget

Home Screen widgets (small, medium, large) and Lock Screen widgets, made with the free app [Scriptable](https://apps.apple.com/app/scriptable/id1405459188). No paid Apple developer account is needed.

### Install once

1. Install **Scriptable** from the App Store.
2. Open the editor on the iPhone → ⚙ → **Widgets** → **Copy widget script**.
3. In Scriptable tap **+**, paste, then tap the title at the top and rename the script to **Schedule Widget** (exactly this name: the editor's button calls it by name).
4. In the editor tap **Send to iPhone widget** and allow opening Scriptable. It says “Schedule updated” and shows a preview.
5. Touch and hold the Home Screen → **+** → **Scriptable** → pick a size → **Add Widget**. Tap the new widget (while the icons jiggle) and set **Script** to *Schedule Widget*. Lock Screen: customize the Lock Screen → add a Scriptable widget → choose the same script.

After every change in the editor tap **Send to iPhone widget** again. After an update of the script (new features), copy it again in the editor and paste it over the old one in Scriptable. Without the editor: copy the schedule code, open the script in Scriptable and choose **Paste schedule from clipboard**.

The script is also in this repository: [ios-scriptable/Schedule Widget.js](ios-scriptable/Schedule%20Widget.js).

### How it behaves

- Countdowns tick live: iOS draws them itself.
- iOS decides when a widget is redrawn. The script asks for a redraw at the next start or end of a class, but switching to the next class can lag a few minutes. Until then a finished countdown counts up from 0.
- Medium and large widgets have ‹ › and ⚙ in the top right corner. Scriptable widgets cannot change in place (every tap opens an app), so the arrows open the editor in Safari on the previous or next day, where the arrows keep flipping days; ⚙ opens the settings. Small widgets get one tap target from iOS, so they have no buttons: a tap opens the editor.
- Every tap sends the widget's schedule to the editor with the link, so Safari always shows it, even when its own copy is empty.
- It works offline and uses no battery in the background: the script runs only when iOS redraws the widget.

### Develop

The script is TypeScript in `ios-scriptable/src`, sharing `editor/src/core` and `editor/src/i18n.ts`. From `editor/`:

```sh
npm run build:scriptable   # writes ios-scriptable/Schedule Widget.js
npm test                   # also runs ios-scriptable/test against a stand-in for the Scriptable API
```

## Repository layout

```
schema/    the shared schedule format, an example schedule and cross-platform test cases
editor/    the schedule editor (PWA, deployed to GitHub Pages)
mac/       the macOS desktop widget (SwiftUI)
ios-scriptable/  the iPhone widget for Scriptable: sources in src/, the ready script in “Schedule Widget.js”
```

## Schedule format

All widgets read one JSON file. See [schema/schedule.schema.json](schema/schedule.schema.json) and the invented example in [schema/example.json](schema/example.json).

- `subjects`: name and color. Every class of a subject shares its color.
- `lessons`: `start` (`HH:MM`), `duration` in minutes and `room`.
  - `"repeat": "weekly"` with `weekday` (1 = Monday ... 7 = Sunday) repeats every week.
  - `"repeat": "once"` with `date` (`YYYY-MM-DD`) happens on that date only.
- The end time is not stored. It is always `start + duration`.
- Readers ignore fields they do not know, so new features can add fields without breaking old widgets.

A **schedule code** is the same JSON in one line: `SW1.` followed by the base64url-encoded UTF-8 JSON. It can be pasted, sent in a chat or put in a link.

[schema/test-cases.json](schema/test-cases.json) lists moments in time and the expected current and next class. Every platform runs these checks.

## Privacy

This repository is public. It contains only the invented example schedule. A real schedule is stored on the device and never committed. `private/` and `*.private.json` are git-ignored for local files.
