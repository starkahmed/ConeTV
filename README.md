# ConeTV

Web application source extracted from `ConeTV.apk` (`assets/www/`).

**ConeTV Player** is a minimalist universal media player designed for Android tablets, Android TV, and Samsung Smart TV. The Android APK wraps this web app inside a `WebView` (`com.conetv.player.MainActivity`) served at `https://conetv.local/index.html` with remote/D-pad key forwarding.

## Structure

- `index.html` — Main application entry point
- `manifest.json` — Web app manifest
- `css/styles.css` — Application styling
- `js/app.js` — Main UI and app logic
- `js/engine.js` — Playback engine
- `js/m3u.js` — M3U playlist parsing
- `js/remote.js` — TV remote / D-pad navigation handling
- `js/storage.js` — Local storage persistence
- `js/subtitles.js` — Subtitle parsing and display
- `js/tizen-fs.js` — Samsung Tizen filesystem support
- `assets/` & `icon.png` — App icons and poster artwork

## Note

Compiled Android wrapper files (`AndroidManifest.xml`, `res/`, `classes.dex`) and APK signing metadata (`META-INF/`) were excluded from this initial upload.
