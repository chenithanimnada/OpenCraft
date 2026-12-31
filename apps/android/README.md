# OpenCraft Android

This is an independent Kotlin Android client. It stores the chosen OpenCraft server URL in app-private preferences, opens that server in a secure WebView, and lets users switch servers from the native toolbar.

## Build

With JDK 17 and Android SDK installed:

```shell
gradle :app:assembleDebug
```

The debug APK is written to `app/build/outputs/apk/debug/app-debug.apk`. Debug APKs are for testing. Production distribution requires a release signing key and a signed release build.
