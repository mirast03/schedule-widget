# Schedule Widget

A class schedule with widgets: see the current or next class, its room, a live countdown and today's list at a glance.

No server and no sign-up. Your schedule stays on your devices and moves between them as a file or a short code.

| Part | Technology | Status |
|---|---|---|
| Editor (web app, works offline) | TypeScript, React, Vite, PWA | ready: https://mirast03.github.io/schedule-widget/ |
| Mac widget | SwiftUI | planned |
| iPhone widget | [Scriptable](https://scriptable.app) (free app) | planned |
| Android widget | Capacitor + Jetpack Glance | later |
| Windows widget | Tauri 2 | later |

## Editor

Open https://mirast03.github.io/schedule-widget/. The main screen is the widget; the small gear opens the settings:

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

Every push to `main` that touches `editor/` or `schema/` is tested, built and published to GitHub Pages by [.github/workflows/editor.yml](.github/workflows/editor.yml).

## Repository layout

```
schema/    the shared schedule format, an example schedule and cross-platform test cases
editor/    the schedule editor (PWA, deployed to GitHub Pages)
mac/       the macOS desktop widget (planned)
ios-scriptable/  the iPhone widget script (planned)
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
