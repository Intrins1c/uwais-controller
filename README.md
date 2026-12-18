![Uwais Controller](assets/banner.png)

# Uwais Controller

Turns an Android phone or handheld into a Bluetooth gamepad, keyboard and mouse
for PCs, Steam Deck, Android TV and anything else that accepts standard
Bluetooth input devices. Supports both native **Xbox Series X|S (BLE)** and
**Classic HID** emulation modes. No software is needed on the host.

## Download

- **[Download latest APK (GitHub Release)](https://github.com/bamlak-t/uwais-controller/releases/latest/download/uwais-controller.apk)** — or browse [Releases](https://github.com/bamlak-t/uwais-controller/releases/latest).
- Direct repository download: [target/uwais-controller.apk](target/uwais-controller.apk?raw=1)

Transfer the APK to your Android phone and open it to install (you may need to
enable installing unknown apps for your browser or file manager).

## Requirements

- An Android 9+ phone whose Bluetooth stack supports the HID device profile
  (most do; the app tells you if yours does not).
- Node 22+, JDK 17 and the Android SDK to build.

Game consoles only accept their own controllers and will not connect.

## Running

```sh
npm install
npm run android   # with the phone plugged in and USB debugging on
```

Emulators have no real Bluetooth. Turn on **Settings → Demo mode** to use the
app without a host.

## Pairing

1. Tap **Pair new device** on the home screen to make the phone visible.
2. On the computer, add a Bluetooth device and pick the phone.
3. Accept the request on both sides. The host now sees a gamepad, keyboard and
   mouse.
4. Next time, tap the host under **Paired devices**.

If the phone was paired with the computer before the app was installed, remove
it on the computer and pair again so the host learns about the controller.

Choose an emulation mode in **Settings → Emulation Mode**:

- **Xbox (BLE)** presents the device as an Xbox Series X|S wireless controller
  over Bluetooth LE for native XInput support on Windows without Steam Input or
  other remappers.
- **Classic** exposes a combo gamepad, keyboard and mouse over Bluetooth HID.

If you switch emulation modes after pairing, remove the device in the
computer's Bluetooth settings and pair again so the host picks up the new
profile.

## Features

- **Emulation modes**: Xbox Series X|S over BLE (native Windows XInput, real
  device battery reporting, and host rumble feedback) and Classic HID (gamepad,
  keyboard & mouse combo).
- **Physical gamepad passthrough**: forwards USB/Bluetooth controllers and
  built-in Android handheld controls alongside on-screen controls, with
  separate **Button inputs** (`Xbox layout` / `Nintendo layout`) and
  **On-screen layout** (`Match theme` / `Xbox layout` / `Nintendo layout`)
  dropdowns in Settings, plus an **AMOLED dim screen** mode (double-tap to wake).
- **Per-host profiles**: automatically remembers mode, layout preset, and
  button layout per paired Bluetooth device.
- **Pause menu quick settings**: adjust button layout, gyro mode, haptics,
  rumble, input monitor, and opacity without leaving the controller screen.
- **Gyro aiming**: drive the right stick or mouse cursor using the device
  gyroscope (always on or while holding L2/LT or R2/RT).
- **Layouts**: offset sticks (Xbox-style), symmetric sticks (PlayStation-style),
  retro pad, shooter, racing with analog pedals, arcade stick (Vewlix),
  leverless, keyboard & mouse with trackpad, and a full keyboard. Export and
  import custom layouts as JSON to back up or share.
- **Editor**: drag controls, resize and stretch them, rebind any button to a
  gamepad button, key, mouse button, or optional **combo chord** (e.g.
  `Alt+Tab`, `Win+G`, `LB+RB`), choose **Normal / Toggle / Turbo** behaviour,
  and add sticks, d-pads, triggers or trackpads. Presets are copied before they
  are changed.
- **Themes**: seven presets plus overrides for control style, button glyphs
  (Xbox, PlayStation, Nintendo), accent, background, coloured face buttons and
  opacity.
- Multi-touch with slide-between-buttons, haptics, stick deadzone, pointer
  speed, auto reconnect, an input monitor overlay and an **About** version
  display in Settings.

## Project layout

```
android/app/src/main/java/com/uwaiscontroller/hid   Bluetooth HID, BLE Xbox, and physical gamepad native modules
src/specs        TurboModule spec for the native module
src/hid          HID report formats and encoders
src/bluetooth    Transport (native and mock), permissions, connection state
src/input        Touch routing, physical gamepad merging, state resolution, report dispatch
src/layouts      Layout model, presets and editing helpers
src/controls     Control renderers
src/themes       Theme presets, colour helpers, glyphs
src/settings     Persisted user settings
src/components   Shared UI pieces
src/screens      App screens
src/navigation   Navigation stack
```

The HID report descriptors in `HidDescriptor.kt` and `BleXboxDescriptor.kt` and
the encoders in `src/hid/reports.ts` must stay in sync.

## Checks

```sh
npm test
npx tsc --noEmit
npm run lint
```
