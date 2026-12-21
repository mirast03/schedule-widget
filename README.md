# Schedule Widget

A class schedule with widgets: see the current or next class, its room, a live countdown and today's list at a glance.

No server and no sign-up. Your schedule stays on your devices and moves between them as a file or a short code.

| Part | Technology | Status |
|---|---|---|
| Editor (web app, works offline) | TypeScript, React, Vite, PWA | in progress |
| Mac widget | SwiftUI | planned |
| iPhone widget | [Scriptable](https://scriptable.app) (free app) | planned |
| Android widget | Capacitor + Jetpack Glance | later |
| Windows widget | Tauri 2 | later |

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
