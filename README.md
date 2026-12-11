# 101 Okey Android

Native Android app built with Kotlin and Jetpack Compose. The current build includes a playable local practice table, tile dealing/drawing/discarding, basic run/group validation, and a Firebase Realtime Database room lobby with invite codes.

## Run

1. Open this directory in Android Studio (JDK 17, Android SDK 35).
2. To enable online room creation, add your Firebase Android app to a Firebase project and place its `google-services.json` in `app/`.
3. Enable **Authentication → Anonymous** and create a **Realtime Database**.
4. Build and install the app on Android devices.

Without Firebase configuration, local practice works; online room actions show a setup message. The room lobby synchronizes player names and ready status. Online tile/turn synchronization is not implemented yet, so use the practice table to try the game UI.

## Current rules support

- 2–4 player tile dealing (22 tiles to the starting player, 21 to others).
- Drawing from the stock or discard pile and discarding a selected tile.
- Basic run/group validation and a 101-point opening rule in the game engine.
- Six-digit room codes, room capacity checks, ready status, and shareable invitations.

This is an early prototype. Before public release, add server-authoritative game actions, production Firebase security rules, reconnection handling, and privacy/terms screens.
