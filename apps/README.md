# OpenCraft native applications

The native clients are separate projects from the React web application.

- desktop/ is a Tauri 2 Windows shell with its own local server picker and a native Change server menu.
- android/ is a Kotlin Android application with a native URL picker, secure WebView, server switcher and retry screen.

## One server per installation

Each client stores the selected OpenCraft server URL locally. It then loads that server's own web application, which supplies the matching Supabase URL, authentication configuration and data API. The native app does not contain service-role keys, Cloudflare API tokens or another installation's database credentials.

Cloudflare hosts each web deployment; it does not provide one universal end-user login for these separate installations. Users authenticate through the provider configured by the server they connect to.

## Offline behavior

The native launcher and server picker are bundled locally. Android displays a retry/change-server screen when its server cannot be reached. After a web app has been visited, its service worker can cache the app shell; sign-in, editing sync and cloud saves still require the server to be reachable. Full offline-first document sync is a separate feature.

## Windows voice typing

In a focused OpenCraft editor field on Windows, press Win + H to open Windows voice typing. This is an operating-system feature and requires an internet connection and microphone.

## CI artifacts

- .github/workflows/desktop.yml builds Windows NSIS EXE and MSI installers.
- .github/workflows/android.yml builds a debug APK. A signed Play Store release will need a release keystore stored as GitHub Actions secrets.
