# OKEY Furkan

[**Türkçe kılavuz**](README.tr.md) · [Android test builds](../../releases) · [JavaScript engine](engine) · [Report a bug](../../issues/new/choose)

Play 101 Okey against three bots on Android 8 or newer. Arrange tiles by hand, sort runs or pairs, then open with 101 points or five identical pairs. The interface is in Turkish. The lowest total wins.

![Home screen showing game settings](docs/home.png)

## Try a hand

Choose a bot level and start a game. You begin with 22 tiles. Tap **Seri diz** to group runs or **Çift diz** to check pairs. Select a tile and tap **Taş at** to discard. On the next turn, draw from the stock or take the previous discard. A tile taken from the left must be used to open if you have not opened yet.

![101 Okey table with a sorted rack](docs/table.png)

Both screenshots show the bundled interface running in Chromium with a simulated Android bridge. The table uses local test players.

## Build and test

Install JDK 17, Android SDK 35 and Node.js 22. Run from the repository root.

```sh
node scripts/sync-engine.cjs
node --test engine/engine.test.cjs tests/game.test.cjs functions/room.test.js
./gradlew :app:testDebugUnitTest :app:assembleDebug
```

The APK is at `app/build/outputs/apk/debug/app-debug.apk`. The public debug build supports offline play. Use a spare device or emulator if a previous installation has a different signing key. Uninstalling erases local saves.

To test the UI, install Playwright and Chromium, then run `node tests/online-ui.cjs`. Set CHROMIUM_PATH to an existing Chrome executable if needed. Set CAPTURE=1 to refresh these screenshots.

## Developer guide

- [Engine](engine/README.md) contains the standalone rules and bots. Edit engine/index.js and run `node scripts/sync-engine.cjs --write` to update both deployment copies.
- [Firebase setup](README.tr.md#firebase-kurulumu-zorunlu-çevrimiçi-oyun-için) covers optional rooms for 2–4 people. Register com.okey101.app, enable anonymous sign-in, configure Realtime Database and deploy the rules and Functions to your own project. Keep app/google-services.json local. Check provider billing before deploying.
- [Testing and contributions](CONTRIBUTING.md) explains how to reproduce an issue or propose a rule change.

## License

Original project code is available under the [MIT License](LICENSE). Artwork, screenshots and third-party materials are excluded from this grant. [Nunito](app/src/main/assets/nunito.txt) and [Lobster](app/src/main/assets/lobster.txt) are distributed under SIL OFL 1.1. The Gradle wrapper and external dependencies retain their own licenses.
