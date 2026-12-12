# Visitor Log Prototype (MOB-010)

A standalone React Native (Expo) app to record fictional visitor entries and check-outs.
All data is synthetic and stored locally on the device. No permissions are requested.

## Run it

```bash
npx create-expo-app visitor-log --template blank
cd visitor-log
npx expo install @react-native-async-storage/async-storage
# replace the generated App.js with the App.js from this folder
npx expo start
```

Then press `a` for the Android emulator, or scan the QR code with Expo Go on a phone.

## Features

- Visitor list with **Inside** and **Left** tabs and live counts
- New visitor form with inline validation (empty fields, too-short or invalid names, duplicate active visitor)
- Cancel on the form asks before discarding typed text (Android back button does the same)
- Visitor detail screen with check-in/out times, time on site, and a confirmed **Check out**
- Data persists across app restarts using AsyncStorage
- First launch seeds four fictional visitors; "Reset demo data" restores them
- Layout uses flexible widths and scrolling, so it works on small screens

## Permissions

None. The app only uses local storage inside its own sandbox.

## Test checklist

1. Add a visitor, then fully close and reopen the app: the entry is still there.
2. Submit the form empty: each field shows an error.
3. Add the same name twice while the first is still inside: blocked.
4. Type something, press Cancel: a discard confirmation appears.
5. Open a visitor, press Check out, confirm: they move to the Left tab.
6. Try a small emulator (e.g. 360x640) and check nothing is cut off.
