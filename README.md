# ConeTV

Minimalist universal media player for Android tablets, Android TV, and Samsung Smart TV (Tizen OS).

## Run locally

ConeTV is a static web app; it has no npm install or build step. From the repository root, serve the files over HTTP:

```bash
python3 -m http.server 8080
```

Then open `http://127.0.0.1:8080/`. Serving over HTTP (rather than opening `index.html` as a `file://` URL) is important for browser storage, module-independent script loading, and media-folder APIs.

The browser preview uses HTML5/HLS.js playback and the built-in Cinema Demo. For HLS.js, the page loads it from jsDelivr, so network access is required unless an offline copy is added and referenced by `index.html`.

## Platform packaging

- **Samsung Tizen:** Serve or package the repository's web files as a Tizen web app. Native AVPlay and USB storage features are available only when `webapis.avplay` and `tizen.filesystem` exist. The repository does not include a Tizen `config.xml` or packaging script.
- **Android:** `MainActivity.java` is a WebView wrapper that serves the app from `app/src/main/assets/www` through `https://conetv.local`. The repository does not currently contain a Gradle project or those assets. Copy `index.html`, `manifest.json`, `css/`, `js/`, and `assets/` into `app/src/main/assets/www/`, then integrate `android/src/com/conetv/player/MainActivity.java` and `android/res/` into a standard Android app module.
- **Permissions:** Android storage is scoped by the SAF picker and video-only runtime permission declared in `AndroidManifest.xml`; broad storage access is not requested.

## Structure

- `index.html`, `manifest.json`, `css/styles.css` — Web player UI and 10-foot TV focus styles
- `js/app.js` — Main application controller, spatial D-pad focus engine, and permission rationale flow
- `js/engine.js` — Playback engine (Tizen AVPlay, HTML5 Video/HLS.js, offline Cinema Preview)
- `js/thumbnails.js` — Lazy, concurrency-capped video thumbnail generator with IndexedDB cache and Android native bridge support
- `js/tizen-fs.js` — Tizen USB scanner, Android SAF / persisted folder bridge, browser File System Access API folder handles, and deterministic local media IDs
- `js/remote.js` — Unified Samsung Tizen, Android TV remote, and keyboard handler
- `js/storage.js` — LocalStorage state (positions, favorites, history, playlists, preferences)
- `js/subtitles.js` — SRT/VTT subtitle parsing and sync
- `js/m3u.js` — M3U/M3U8 playlist parsing
- `assets/default_video_placeholder.svg` — Consistent neutral placeholder shown when a video thumbnail cannot be generated
- `android/` — Android TV / mobile WebView wrapper (`com.conetv.player`) with:
  - Storage Access Framework (`ACTION_OPEN_DOCUMENT` / `ACTION_OPEN_DOCUMENT_TREE`) for internal storage and USB drives
  - Persistent folder URI grants (`takePersistableUriPermission`)
  - Minimal video-only runtime permissions (`READ_MEDIA_VIDEO` / `READ_EXTERNAL_STORAGE` maxSdk 32 — no broad all-files access)
  - Secure same-origin byte-range streaming (`https://conetv.local/saf-media`)
  - Background `MediaMetadataRetriever` thumbnail extraction

## Recent Fixes

1. **Pause/Play Interaction**: Clicking or tapping the video screen only toggles playback controls (never pauses/resumes). Playback pauses/resumes only via the dedicated Pause/Play button (or hardware media keys), and the first Android TV `DPAD_CENTER` press while controls are hidden reveals controls without clicking a hidden button. Fixed the `keyCode 19` collision between Android `DPAD_UP` and Tizen `MediaPause`.
2. **Accurate Video Thumbnails**: Removed all random/unrelated stock poster fallbacks for local, USB, history, and M3U-without-logo items. Generates actual frames lazily (`IntersectionObserver`, max 2 concurrent, metadata/keyframe only) and caches them in IndexedDB keyed by deterministic file identity.
3. **Local File Access Permissions**: Added pre-authorization rationale dialog, graceful denial/retry banner (plus App Settings link if permanently denied), SAF file/folder selection for internal storage and USB drives, and remembered folder access across restarts.
