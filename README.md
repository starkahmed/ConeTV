# ConeTV

Minimalist universal media player for Android tablets, Android TV, and Samsung Smart TV (Tizen OS).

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

## Library Features

- **Open with ConeTV** (Android): play a video from a file manager or another app
- **Search and sort**: local files by name, newest or largest; playlist channels by playlist order or name

## Recent Fixes

1. **Pause/Play Interaction**: Clicking or tapping the video screen only toggles playback controls (never pauses/resumes). Playback pauses/resumes only via the dedicated Pause/Play button (or hardware media keys), and the first Android TV `DPAD_CENTER` press while controls are hidden reveals controls without clicking a hidden button. Fixed the `keyCode 19` collision between Android `DPAD_UP` and Tizen `MediaPause`.
2. **Accurate Video Thumbnails**: Removed all random/unrelated stock poster fallbacks for local, USB, history, and M3U-without-logo items. Generates actual frames lazily (`IntersectionObserver`, max 2 concurrent, metadata/keyframe only) and caches them in IndexedDB keyed by deterministic file identity.
3. **Local File Access Permissions**: Added pre-authorization rationale dialog, graceful denial/retry banner (plus App Settings link if permanently denied), SAF file/folder selection for internal storage and USB drives, and remembered folder access across restarts.
