#!/bin/sh
# Schedule widget for macOS.
#   ./build.sh            build "build/Schedule Widget.app"
#   ./build.sh test       run the shared test cases (schema/test-cases.json)
#   ./build.sh install    build, copy to ~/Applications, start now and at login
#   ./build.sh uninstall  stop it and remove the app and the login item (your schedule file is kept)
set -e
cd "$(dirname "$0")"

# Not "Schedule.app": Safari's "Add to Dock" names the editor web app that way in ~/Applications.
APP="build/Schedule Widget.app"
EXE=ScheduleDesktopWidget
LABEL=io.github.mirast03.schedulewidget
INSTALLED="$HOME/Applications/Schedule Widget.app"
AGENT="$HOME/Library/LaunchAgents/$LABEL.plist"
LSREGISTER=/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister

build() {
  rm -rf "$APP"
  mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources" build/obj
  cp Info.plist "$APP/Contents/Info.plist"
  # One binary for Apple silicon and Intel Macs.
  for arch in arm64 x86_64; do
    swiftc -parse-as-library -O -target "$arch-apple-macos13" Sources/*.swift -o "build/obj/Schedule-$arch"
  done
  lipo -create build/obj/Schedule-arm64 build/obj/Schedule-x86_64 -output "$APP/Contents/MacOS/$EXE"
  # App icon from the editor's icon.
  set_dir=build/obj/AppIcon.iconset
  rm -rf "$set_dir" && mkdir -p "$set_dir"
  for s in 16 32 128 256 512; do
    sips -z $s $s ../editor/public/pwa-512x512.png --out "$set_dir/icon_${s}x${s}.png" >/dev/null
    d=$((s * 2)); [ $d -gt 512 ] && d=512
    sips -z $d $d ../editor/public/pwa-512x512.png --out "$set_dir/icon_${s}x${s}@2x.png" >/dev/null
  done
  iconutil -c icns "$set_dir" -o "$APP/Contents/Resources/AppIcon.icns"
  codesign --force --sign - "$APP"
  echo "Built $APP"
}

stop() {
  launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
  pkill -x "$EXE" 2>/dev/null || true
}

# Refuse to replace an app at the install path that is not this widget.
check_target() {
  [ -e "$INSTALLED" ] || return 0
  id=$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$INSTALLED/Contents/Info.plist" 2>/dev/null || true)
  if [ "$id" != "$LABEL" ]; then
    echo "$INSTALLED belongs to another app ($id); not touching it." >&2
    exit 1
  fi
}

case "$1" in
  test)
    mkdir -p build
    swiftc Sources/Model.swift Sources/L10n.swift Tests/main.swift -o build/tests
    ./build/tests ../schema
    ;;
  install)
    check_target
    build
    stop
    mkdir -p "$HOME/Applications" "$HOME/Library/LaunchAgents"
    rm -rf "$INSTALLED"
    cp -R "$APP" "$INSTALLED"
    # Only the installed copy should answer schedulewidget:// links.
    "$LSREGISTER" -u "$PWD/$APP" 2>/dev/null || true
    "$LSREGISTER" -f "$INSTALLED"
    cat > "$AGENT" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>$LABEL</string>
<key>ProgramArguments</key><array><string>$INSTALLED/Contents/MacOS/$EXE</string></array>
<key>RunAtLoad</key><true/>
</dict></plist>
PLIST
    sleep 1
    launchctl bootstrap "gui/$(id -u)" "$AGENT"
    echo "Installed $INSTALLED; it starts at login."
    ;;
  uninstall)
    check_target
    stop
    rm -f "$AGENT"
    [ -d "$INSTALLED" ] && "$LSREGISTER" -u "$INSTALLED" 2>/dev/null || true
    rm -rf "$INSTALLED"
    echo "Removed. The schedule is still in ~/Library/Application Support/$LABEL/"
    ;;
  "")
    build
    ;;
  *)
    echo "Usage: $0 [test|install|uninstall]" >&2
    exit 1
    ;;
esac
