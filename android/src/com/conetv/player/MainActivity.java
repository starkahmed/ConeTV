package com.conetv.player;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.UriPermission;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.content.res.AssetManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.provider.Settings;
import android.util.Base64;
import android.view.KeyEvent;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final String APP_HOST = "conetv.local";
    private static final String APP_URL = "https://conetv.local/index.html";
    private static final String SAF_MEDIA_PATH = "/saf-media";

    private static final int REQ_FILE_CHOOSER = 1001;
    private static final int REQ_SAF_FILES = 1002;
    private static final int REQ_SAF_FOLDER = 1003;
    private static final int REQ_MEDIA_PERMISSION = 1004;

    private static final String PREFS_NAME = "conetv_saf_prefs";
    private static final String KEY_SAVED_FOLDERS = "saved_folders_json";
    private static final String KEY_ASKED_PERMISSION = "asked_media_permission";

    private static final Set<String> VIDEO_EXTS = new HashSet<String>();
    private static final Set<String> SUB_EXTS = new HashSet<String>();

    static {
        Collections.addAll(VIDEO_EXTS,
                "mp4", "mkv", "avi", "mov", "webm", "wmv", "ts", "m2ts",
                "mpg", "mpeg", "flv", "3gp", "m3u8");
        Collections.addAll(SUB_EXTS, "srt", "vtt", "ass", "ssa", "sub");
    }

    private WebView webView;
    private ValueCallback<Uri[]> fileChooserCallback;
    private final Set<String> sessionGrantedUris = Collections.synchronizedSet(new HashSet<String>());
    private final ExecutorService ioExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService thumbExecutor = Executors.newFixedThreadPool(2);

    /** Video handed over by another app, held until the web UI asks for it. */
    private volatile Uri pendingOpenUri;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        webView.setBackgroundColor(Color.BLACK);
        webView.setFocusable(true);
        webView.setFocusableInTouchMode(true);
        setContentView(webView);

        hideSystemUi();

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowContentAccess(true);
        settings.setAllowFileAccess(false);
        settings.setDatabaseEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }

        webView.addJavascriptInterface(new ConeNativeBridge(), "ConeNative");
        webView.setWebViewClient(new ConeWebViewClient());
        webView.setWebChromeClient(new ConeWebChromeClient());

        // Skip when recreated or relaunched from Recents, so an old video does not replay.
        if (savedInstanceState == null) {
            captureOpenIntent(getIntent());
        }

        webView.loadUrl(APP_URL);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (captureOpenIntent(intent)) {
            // No-op if the page is still loading; it pulls the video itself on start.
            evalJs("window.__coneOnOpenRequest && window.__coneOnOpenRequest()");
        }
    }

    private boolean captureOpenIntent(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) return false;
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return false;
        Uri uri = intent.getData();
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) return false;
        sessionGrantedUris.add(uri.toString());
        pendingOpenUri = uri;
        return true;
    }

    private String buildOpenRequestJson(Uri uri) {
        String name = queryDisplayName(uri);
        long size = 0;
        Cursor c = null;
        try {
            c = getContentResolver().query(uri, new String[]{OpenableColumns.SIZE}, null, null, null);
            if (c != null && c.moveToFirst() && !c.isNull(0)) size = c.getLong(0);
        } catch (Exception ignored) {
        } finally {
            if (c != null) c.close();
        }
        try {
            JSONObject video = new JSONObject();
            video.put("uri", uri.toString());
            video.put("name", name);
            video.put("size", size);
            video.put("folderName", "Opened File");
            return new JSONObject().put("videos", new JSONArray().put(video)).toString();
        } catch (Exception e) {
            return "";
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemUi();
        }
    }

    @Override
    protected void onDestroy() {
        ioExecutor.shutdownNow();
        thumbExecutor.shutdownNow();
        if (webView != null) {
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    private void hideSystemUi() {
        View decor = getWindow().getDecorView();
        decor.setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                        | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_FULLSCREEN
        );
    }

    private String getMediaPermissionName() {
        if (Build.VERSION.SDK_INT >= 33) {
            return Manifest.permission.READ_MEDIA_VIDEO;
        }
        return Manifest.permission.READ_EXTERNAL_STORAGE;
    }

    private boolean hasMediaPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            return true;
        }
        return checkSelfPermission(getMediaPermissionName()) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean isUriAuthorized(Uri uri) {
        if (uri == null) return false;
        String raw = uri.toString();
        if (sessionGrantedUris.contains(raw)) return true;

        ContentResolver cr = getContentResolver();
        List<UriPermission> perms = cr.getPersistedUriPermissions();
        for (UriPermission perm : perms) {
            if (!perm.isReadPermission()) continue;
            Uri granted = perm.getUri();
            if (granted.equals(uri)) return true;
            if (raw.startsWith(granted.toString())) return true;
            try {
                if (DocumentsContract.isTreeUri(granted)
                        && granted.getAuthority() != null
                        && granted.getAuthority().equals(uri.getAuthority())) {
                    String treeId = DocumentsContract.getTreeDocumentId(granted);
                    String docId = DocumentsContract.getDocumentId(uri);
                    if (docId != null && treeId != null && docId.startsWith(treeId)) {
                        return true;
                    }
                }
            } catch (Exception ignored) {
                /* Not a matching document URI */
            }
        }
        // Allow MediaStore video URIs when video-only permission is granted
        if ("media".equals(uri.getAuthority()) && hasMediaPermission()) {
            return true;
        }
        return false;
    }

    private void evalJs(final String script) {
        if (webView == null) return;
        runOnUiThread(new Runnable() {
            @Override
            public void run() {
                if (webView != null) {
                    webView.evaluateJavascript(script, null);
                }
            }
        });
    }

    private String jsQuote(String s) {
        if (s == null) return "''";
        return JSONObject.quote(s);
    }

    private void saveFolderMetadata(Uri treeUri, String displayName) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(prefs.getString(KEY_SAVED_FOLDERS, "[]"));
            JSONArray out = new JSONArray();
            JSONObject rec = new JSONObject();
            rec.put("uri", treeUri.toString());
            rec.put("name", displayName);
            rec.put("addedAt", System.currentTimeMillis());
            out.put(rec);
            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item != null && !treeUri.toString().equals(item.optString("uri"))) {
                    out.put(item);
                }
            }
            prefs.edit().putString(KEY_SAVED_FOLDERS, out.toString()).apply();
        } catch (Exception ignored) {}
    }

    private void removeFolderMetadata(String uriStr) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        try {
            JSONArray arr = new JSONArray(prefs.getString(KEY_SAVED_FOLDERS, "[]"));
            JSONArray out = new JSONArray();
            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item != null && !uriStr.equals(item.optString("uri"))) {
                    out.put(item);
                }
            }
            prefs.edit().putString(KEY_SAVED_FOLDERS, out.toString()).apply();
        } catch (Exception ignored) {}
    }

    private JSONArray buildSavedFoldersJson() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        Set<String> persisted = new HashSet<String>();
        for (UriPermission perm : getContentResolver().getPersistedUriPermissions()) {
            if (perm.isReadPermission()) {
                persisted.add(perm.getUri().toString());
            }
        }
        JSONArray out = new JSONArray();
        try {
            JSONArray arr = new JSONArray(prefs.getString(KEY_SAVED_FOLDERS, "[]"));
            for (int i = 0; i < arr.length(); i++) {
                JSONObject item = arr.optJSONObject(i);
                if (item == null) continue;
                String u = item.optString("uri");
                if (u == null || u.isEmpty()) continue;
                JSONObject copy = new JSONObject();
                copy.put("uri", u);
                copy.put("name", item.optString("name", "Saved Folder"));
                copy.put("addedAt", item.optLong("addedAt", 0));
                copy.put("persisted", persisted.contains(u));
                out.put(copy);
            }
        } catch (Exception ignored) {}
        return out;
    }

    private String queryDisplayName(Uri uri) {
        if (uri == null) return "Folder";
        Cursor c = null;
        try {
            c = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null);
            if (c != null && c.moveToFirst()) {
                String n = c.getString(0);
                if (n != null && !n.isEmpty()) return n;
            }
        } catch (Exception ignored) {
        } finally {
            if (c != null) c.close();
        }
        String last = uri.getLastPathSegment();
        if (last != null) {
            int colon = last.lastIndexOf(':');
            if (colon >= 0 && colon < last.length() - 1) return last.substring(colon + 1);
            return last;
        }
        return "Folder";
    }

    private String queryTreeDisplayName(Uri treeUri) {
        try {
            String docId = DocumentsContract.getTreeDocumentId(treeUri);
            Uri docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, docId);
            String n = queryDisplayName(docUri);
            if (n != null && !n.isEmpty()) return n;
        } catch (Exception ignored) {}
        return queryDisplayName(treeUri);
    }

    private static String getExt(String name) {
        if (name == null) return "";
        int idx = name.lastIndexOf('.');
        return idx == -1 ? "" : name.substring(idx + 1).toLowerCase(Locale.US);
    }

    private static String getBaseName(String name) {
        if (name == null) return "";
        int idx = name.lastIndexOf('.');
        return idx == -1 ? name : name.substring(0, idx);
    }

    private static boolean isVideoEntry(String name, String mime) {
        if (mime != null && mime.startsWith("video/")) return true;
        return VIDEO_EXTS.contains(getExt(name));
    }

    private JSONObject scanTreeUri(Uri treeUri, String folderName) {
        JSONObject result = new JSONObject();
        JSONArray videos = new JSONArray();
        Map<String, Uri> subsByBase = new HashMap<String, Uri>();
        Map<String, String> subNamesByBase = new HashMap<String, String>();
        List<JSONObject> rawVideos = new ArrayList<JSONObject>();

        try {
            String rootDocId = DocumentsContract.getTreeDocumentId(treeUri);
            walkDocumentTree(treeUri, rootDocId, folderName, 0, rawVideos, subsByBase, subNamesByBase);

            for (JSONObject vid : rawVideos) {
                String base = getBaseName(vid.optString("name")).toLowerCase(Locale.US);
                Uri subUri = subsByBase.get(base);
                if (subUri != null) {
                    sessionGrantedUris.add(subUri.toString());
                    vid.put("subtitleUri", subUri.toString());
                    vid.put("subtitleName", subNamesByBase.get(base));
                }
                videos.put(vid);
            }

            JSONObject folderObj = new JSONObject();
            folderObj.put("uri", treeUri.toString());
            folderObj.put("name", folderName);

            result.put("videos", videos);
            result.put("subtitleCount", subsByBase.size());
            result.put("folder", folderObj);
        } catch (Exception e) {
            try {
                result.put("videos", videos);
                result.put("error", "Unable to read folder (check access or reconnect USB drive).");
            } catch (Exception ignored) {}
        }
        return result;
    }

    private void walkDocumentTree(
            Uri treeUri,
            String docId,
            String folderName,
            int depth,
            List<JSONObject> videos,
            Map<String, Uri> subsByBase,
            Map<String, String> subNamesByBase
    ) {
        if (depth > 4) return;
        Uri childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, docId);
        String[] projection = new String[]{
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE,
                DocumentsContract.Document.COLUMN_SIZE,
                DocumentsContract.Document.COLUMN_LAST_MODIFIED
        };
        Cursor cursor = null;
        try {
            cursor = getContentResolver().query(childrenUri, projection, null, null, null);
            if (cursor == null) return;
            while (cursor.moveToNext()) {
                String childId = cursor.getString(0);
                String name = cursor.getString(1);
                String mime = cursor.getString(2);
                long size = cursor.isNull(3) ? 0 : cursor.getLong(3);
                long modified = cursor.isNull(4) ? 0 : cursor.getLong(4);

                if (name == null || name.startsWith(".")) continue;

                if (DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)) {
                    walkDocumentTree(treeUri, childId, folderName, depth + 1, videos, subsByBase, subNamesByBase);
                } else {
                    Uri docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, childId);
                    String ext = getExt(name);
                    if (SUB_EXTS.contains(ext)) {
                        String key = getBaseName(name).toLowerCase(Locale.US);
                        subsByBase.put(key, docUri);
                        subNamesByBase.put(key, name);
                    } else if (isVideoEntry(name, mime)) {
                        sessionGrantedUris.add(docUri.toString());
                        JSONObject obj = new JSONObject();
                        try {
                            obj.put("uri", docUri.toString());
                            obj.put("name", name);
                            obj.put("size", size);
                            obj.put("lastModified", modified);
                            obj.put("folderName", folderName);
                            videos.add(obj);
                        } catch (Exception ignored) {}
                    }
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (cursor != null) cursor.close();
        }
    }

    private JSONObject scanPickedFilesIntent(Intent data) {
        JSONObject result = new JSONObject();
        JSONArray videos = new JSONArray();
        List<Uri> uris = new ArrayList<Uri>();

        if (data.getClipData() != null) {
            ClipData clip = data.getClipData();
            for (int i = 0; i < clip.getItemCount(); i++) {
                Uri u = clip.getItemAt(i).getUri();
                if (u != null) uris.add(u);
            }
        } else if (data.getData() != null) {
            uris.add(data.getData());
        }

        Map<String, Uri> subsByBase = new HashMap<String, Uri>();
        Map<String, String> subNamesByBase = new HashMap<String, String>();
        List<JSONObject> rawVideos = new ArrayList<JSONObject>();

        for (Uri uri : uris) {
            sessionGrantedUris.add(uri.toString());
            try {
                int takeFlags = data.getFlags() & Intent.FLAG_GRANT_READ_URI_PERMISSION;
                if (takeFlags != 0) {
                    getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
                }
            } catch (Exception ignored) {
                /* Provider may not support persistable permission for single files */
            }

            String name = queryDisplayName(uri);
            long size = 0;
            long modified = 0;
            Cursor c = null;
            try {
                c = getContentResolver().query(uri, new String[]{
                        OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE
                }, null, null, null);
                if (c != null && c.moveToFirst()) {
                    if (!c.isNull(0)) name = c.getString(0);
                    if (!c.isNull(1)) size = c.getLong(1);
                }
            } catch (Exception ignored) {
            } finally {
                if (c != null) c.close();
            }

            String mime = null;
            try { mime = getContentResolver().getType(uri); } catch (Exception ignored) {}
            if (SUB_EXTS.contains(getExt(name))) {
                String base = getBaseName(name).toLowerCase(Locale.US);
                subsByBase.put(base, uri);
                subNamesByBase.put(base, name);
            } else if (isVideoEntry(name, mime)) {
                JSONObject obj = new JSONObject();
                try {
                    obj.put("uri", uri.toString());
                    obj.put("name", name);
                    obj.put("size", size);
                    obj.put("lastModified", modified);
                    obj.put("folderName", "Local File");
                    rawVideos.add(obj);
                } catch (Exception ignored) {}
            }
        }

        try {
            for (JSONObject vid : rawVideos) {
                String base = getBaseName(vid.optString("name")).toLowerCase(Locale.US);
                Uri subUri = subsByBase.get(base);
                if (subUri != null) {
                    vid.put("subtitleUri", subUri.toString());
                    vid.put("subtitleName", subNamesByBase.get(base));
                }
                videos.put(vid);
            }
            result.put("videos", videos);
            result.put("subtitleCount", subsByBase.size());
        } catch (Exception ignored) {}
        return result;
    }

    private JSONObject scanMediaStoreVideos() {
        JSONObject result = new JSONObject();
        JSONArray videos = new JSONArray();
        String[] projection = new String[]{
                MediaStore.Video.Media._ID,
                MediaStore.Video.Media.DISPLAY_NAME,
                MediaStore.Video.Media.SIZE,
                MediaStore.Video.Media.DURATION,
                MediaStore.Video.Media.DATE_MODIFIED
        };
        Cursor cursor = null;
        try {
            cursor = getContentResolver().query(
                    MediaStore.Video.Media.EXTERNAL_CONTENT_URI,
                    projection,
                    null,
                    null,
                    MediaStore.Video.Media.DATE_MODIFIED + " DESC"
            );
            if (cursor != null) {
                int count = 0;
                while (cursor.moveToNext() && count < 300) {
                    long id = cursor.getLong(0);
                    String name = cursor.getString(1);
                    long size = cursor.isNull(2) ? 0 : cursor.getLong(2);
                    long dur = cursor.isNull(3) ? 0 : cursor.getLong(3);
                    long mod = cursor.isNull(4) ? 0 : cursor.getLong(4) * 1000L;
                    Uri contentUri = ContentUris.withAppendedId(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, id);
                    sessionGrantedUris.add(contentUri.toString());

                    JSONObject obj = new JSONObject();
                    obj.put("uri", contentUri.toString());
                    obj.put("name", name != null ? name : ("Video " + id));
                    obj.put("size", size);
                    obj.put("duration", dur);
                    obj.put("lastModified", mod);
                    obj.put("folderName", "Device Videos");
                    videos.put(obj);
                    count++;
                }
            }
            result.put("videos", videos);
            result.put("subtitleCount", 0);
        } catch (Exception e) {
            try {
                result.put("videos", videos);
                result.put("error", "Unable to scan device videos.");
            } catch (Exception ignored) {}
        } finally {
            if (cursor != null) cursor.close();
        }
        return result;
    }

    private boolean isBitmapMostlyBlack(Bitmap bmp) {
        int w = bmp.getWidth();
        int h = bmp.getHeight();
        if (w <= 0 || h <= 0) return true;
        long total = 0;
        int samples = 0;
        int stepX = Math.max(1, w / 12);
        int stepY = Math.max(1, h / 8);
        for (int y = 0; y < h; y += stepY) {
            for (int x = 0; x < w; x += stepX) {
                int p = bmp.getPixel(x, y);
                int lum = (int) (Color.red(p) * 0.299 + Color.green(p) * 0.587 + Color.blue(p) * 0.114);
                total += lum;
                samples++;
            }
        }
        return samples > 0 && (total / samples) < 6;
    }

    private void extractThumbnailAsync(final String uriStr, final String reqId) {
        thumbExecutor.execute(new Runnable() {
            @Override
            public void run() {
                MediaMetadataRetriever mmr = new MediaMetadataRetriever();
                String dataUrl = null;
                double durationSec = 0;
                Bitmap frame = null;
                try {
                    Uri uri = Uri.parse(uriStr);
                    if (!isUriAuthorized(uri)) {
                        evalJs("window.__coneOnNativeThumbnail(" + jsQuote(reqId) + ",null,0)");
                        return;
                    }
                    mmr.setDataSource(MainActivity.this, uri);
                    String durStr = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION);
                    long durMs = durStr != null ? Long.parseLong(durStr) : 0L;
                    durationSec = durMs / 1000.0;

                    long timeUs = durMs > 1500
                            ? Math.min(Math.max((durMs * 100L), 800_000L), 5_000_000L)
                            : 0L;

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
                        frame = mmr.getScaledFrameAtTime(timeUs, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, 320, 180);
                    } else {
                        frame = mmr.getFrameAtTime(timeUs, MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
                    }

                    // Retry once deeper into the video if the captured frame is pure black
                    if (frame != null && durMs > 3000 && isBitmapMostlyBlack(frame)) {
                        long retryUs = Math.min(Math.max(durMs * 250L, 2_500_000L), 12_000_000L);
                        Bitmap second;
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
                            second = mmr.getScaledFrameAtTime(retryUs, MediaMetadataRetriever.OPTION_CLOSEST_SYNC, 320, 180);
                        } else {
                            second = mmr.getFrameAtTime(retryUs, MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
                        }
                        if (second != null) {
                            frame.recycle();
                            frame = second;
                        }
                    }

                    if (frame != null) {
                        Bitmap scaled = frame;
                        if (frame.getWidth() > 320 || frame.getHeight() > 180) {
                            float ratio = Math.min(320f / frame.getWidth(), 180f / frame.getHeight());
                            int tw = Math.max(1, Math.round(frame.getWidth() * ratio));
                            int th = Math.max(1, Math.round(frame.getHeight() * ratio));
                            scaled = Bitmap.createScaledBitmap(frame, tw, th, true);
                        }
                        ByteArrayOutputStream baos = new ByteArrayOutputStream();
                        scaled.compress(Bitmap.CompressFormat.JPEG, 72, baos);
                        String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);
                        dataUrl = "data:image/jpeg;base64," + b64;
                        if (scaled != frame) scaled.recycle();
                    }
                } catch (Exception ignored) {
                    dataUrl = null;
                } finally {
                    if (frame != null) frame.recycle();
                    try { mmr.release(); } catch (Exception ignored) {}
                }
                evalJs("window.__coneOnNativeThumbnail(" + jsQuote(reqId) + "," +
                        (dataUrl != null ? jsQuote(dataUrl) : "null") + "," + durationSec + ")");
            }
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);

        if (requestCode == REQ_FILE_CHOOSER) {
            if (fileChooserCallback != null) {
                Uri[] results = null;
                if (resultCode == RESULT_OK && data != null) {
                    if (data.getClipData() != null) {
                        ClipData clip = data.getClipData();
                        results = new Uri[clip.getItemCount()];
                        for (int i = 0; i < clip.getItemCount(); i++) {
                            results[i] = clip.getItemAt(i).getUri();
                            sessionGrantedUris.add(results[i].toString());
                        }
                    } else if (data.getData() != null) {
                        results = new Uri[]{data.getData()};
                        sessionGrantedUris.add(data.getData().toString());
                    }
                }
                fileChooserCallback.onReceiveValue(results);
                fileChooserCallback = null;
            }
            return;
        }

        if (requestCode == REQ_SAF_FILES) {
            if (resultCode != RESULT_OK || data == null) {
                evalJs("window.__coneOnNativeFilesResult(" + jsQuote("{\"canceled\":true,\"videos\":[]}") + ")");
                return;
            }
            final Intent picked = data;
            ioExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    JSONObject res = scanPickedFilesIntent(picked);
                    evalJs("window.__coneOnNativeFilesResult(" + jsQuote(res.toString()) + ")");
                }
            });
            return;
        }

        if (requestCode == REQ_SAF_FOLDER) {
            if (resultCode != RESULT_OK || data == null || data.getData() == null) {
                evalJs("window.__coneOnNativeFolderResult(" + jsQuote("{\"canceled\":true,\"videos\":[]}") + ")");
                return;
            }
            final Uri treeUri = data.getData();
            try {
                getContentResolver().takePersistableUriPermission(treeUri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (Exception ignored) {
                /* Some providers may not allow persistable grants; session access still works */
            }
            sessionGrantedUris.add(treeUri.toString());
            final String name = queryTreeDisplayName(treeUri);
            saveFolderMetadata(treeUri, name);
            ioExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    JSONObject res = scanTreeUri(treeUri, name);
                    evalJs("window.__coneOnNativeFolderResult(" + jsQuote(res.toString()) + ")");
                }
            });
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQ_MEDIA_PERMISSION) return;
        boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
        boolean permanentlyDenied = false;
        if (!granted && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            boolean askedBefore = prefs.getBoolean(KEY_ASKED_PERMISSION, false);
            permanentlyDenied = askedBefore && !shouldShowRequestPermissionRationale(getMediaPermissionName());
            prefs.edit().putBoolean(KEY_ASKED_PERMISSION, true).apply();
        }
        evalJs("window.__coneOnNativePermissionResult(" + granted + "," + permanentlyDenied + ")");
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (event.getAction() == KeyEvent.ACTION_DOWN) {
            int code = event.getKeyCode();
            if (code == KeyEvent.KEYCODE_BACK) {
                if (webView != null) {
                    webView.evaluateJavascript(
                            "(function(){var p=document.getElementById('player-overlay');var m=document.getElementById('permission-modal');var open=(p&&!p.classList.contains('hidden'))||(m&&!m.classList.contains('hidden'));var ev=new KeyboardEvent('keydown',{key:'Escape',keyCode:27,which:27,bubbles:true,cancelable:true});document.dispatchEvent(ev);return open?'handled':'maybe';})()",
                            new ValueCallback<String>() {
                                @Override
                                public void onReceiveValue(String value) {
                                    if (!"\"handled\"".equals(value) && webView != null) {
                                        webView.evaluateJavascript(
                                                "(document.getElementById('view-home')&&document.getElementById('view-home').classList.contains('active'))",
                                                new ValueCallback<String>() {
                                                    @Override
                                                    public void onReceiveValue(String isHome) {
                                                        if ("true".equals(isHome)) {
                                                            finish();
                                                        }
                                                    }
                                                }
                                        );
                                    }
                                }
                            }
                    );
                    return true;
                }
            }
            // Forward dedicated Android TV hardware media buttons cleanly
            String mediaKey = null;
            if (code == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE) mediaKey = "MediaPlayPause";
            else if (code == KeyEvent.KEYCODE_MEDIA_PLAY) mediaKey = "MediaPlay";
            else if (code == KeyEvent.KEYCODE_MEDIA_PAUSE) mediaKey = "MediaPause";
            else if (code == KeyEvent.KEYCODE_MEDIA_STOP) mediaKey = "MediaStop";
            else if (code == KeyEvent.KEYCODE_MEDIA_REWIND) mediaKey = "MediaRewind";
            else if (code == KeyEvent.KEYCODE_MEDIA_FAST_FORWARD) mediaKey = "MediaFastForward";
            else if (code == KeyEvent.KEYCODE_MEDIA_NEXT) mediaKey = "MediaTrackNext";
            else if (code == KeyEvent.KEYCODE_MEDIA_PREVIOUS) mediaKey = "MediaTrackPrevious";

            if (mediaKey != null && webView != null) {
                evalJs("document.dispatchEvent(new KeyboardEvent('keydown',{key:" + jsQuote(mediaKey) +
                        ",keyCode:" + code + ",which:" + code + ",bubbles:true,cancelable:true}))");
                return true;
            }
        }
        return super.dispatchKeyEvent(event);
    }

    private final class ConeNativeBridge {
        @JavascriptInterface
        public String getStoragePermissionStatus() {
            JSONObject obj = new JSONObject();
            try {
                boolean granted = hasMediaPermission();
                boolean permanentlyDenied = false;
                if (!granted && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                    boolean asked = prefs.getBoolean(KEY_ASKED_PERMISSION, false);
                    permanentlyDenied = asked && !shouldShowRequestPermissionRationale(getMediaPermissionName());
                }
                obj.put("granted", granted);
                obj.put("permanentlyDenied", permanentlyDenied);
                obj.put("supported", true);
                obj.put("usesSaf", true);
            } catch (Exception ignored) {}
            return obj.toString();
        }

        @JavascriptInterface
        public void requestMediaPermission() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (hasMediaPermission()) {
                        evalJs("window.__coneOnNativePermissionResult(true,false)");
                        return;
                    }
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        requestPermissions(new String[]{getMediaPermissionName()}, REQ_MEDIA_PERMISSION);
                    }
                }
            });
        }

        @JavascriptInterface
        public void openAppSettings() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                        intent.setData(Uri.fromParts("package", getPackageName(), null));
                        startActivity(intent);
                    } catch (Exception ignored) {}
                }
            });
        }

        @JavascriptInterface
        public void pickFiles() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                            "video/*",
                            "application/x-subrip",
                            "text/vtt",
                            "text/plain"
                    });
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                    try {
                        startActivityForResult(intent, REQ_SAF_FILES);
                    } catch (Exception e) {
                        evalJs("window.__coneOnNativeFilesResult(" + jsQuote("{\"error\":\"No file picker available on this device.\",\"videos\":[]}") + ")");
                    }
                }
            });
        }

        @JavascriptInterface
        public void pickFolder() {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                    intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                    try {
                        startActivityForResult(intent, REQ_SAF_FOLDER);
                    } catch (Exception e) {
                        evalJs("window.__coneOnNativeFolderResult(" + jsQuote("{\"error\":\"Folder picker unavailable on this Android TV device. Try Select Media Files.\",\"videos\":[]}") + ")");
                    }
                }
            });
        }

        /** Returns the pending "Open with" video once, or an empty string. */
        @JavascriptInterface
        public String consumeOpenRequest() {
            Uri uri = pendingOpenUri;
            pendingOpenUri = null;
            return uri == null ? "" : buildOpenRequestJson(uri);
        }

        @JavascriptInterface
        public String getSavedFolders() {
            return buildSavedFoldersJson().toString();
        }

        @JavascriptInterface
        public void forgetFolder(String uriStr) {
            if (uriStr == null || uriStr.isEmpty()) return;
            try {
                getContentResolver().releasePersistableUriPermission(
                        Uri.parse(uriStr), Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } catch (Exception ignored) {}
            removeFolderMetadata(uriStr);
        }

        @JavascriptInterface
        public void scanSavedFolders(final String targetUriStr) {
            ioExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    JSONArray saved = buildSavedFoldersJson();
                    JSONArray allVideos = new JSONArray();
                    int subCount = 0;
                    String lastLabel = "Saved Folders";
                    for (int i = 0; i < saved.length(); i++) {
                        JSONObject f = saved.optJSONObject(i);
                        if (f == null || !f.optBoolean("persisted")) continue;
                        String u = f.optString("uri");
                        if (targetUriStr != null && !targetUriStr.isEmpty() && !targetUriStr.equals(u)) continue;
                        lastLabel = f.optString("name", lastLabel);
                        JSONObject scanned = scanTreeUri(Uri.parse(u), lastLabel);
                        JSONArray vids = scanned.optJSONArray("videos");
                        if (vids != null) {
                            for (int j = 0; j < vids.length(); j++) {
                                allVideos.put(vids.opt(j));
                            }
                        }
                        subCount += scanned.optInt("subtitleCount", 0);
                    }
                    JSONObject out = new JSONObject();
                    try {
                        out.put("videos", allVideos);
                        out.put("subtitleCount", subCount);
                        JSONObject fo = new JSONObject();
                        fo.put("name", lastLabel);
                        out.put("folder", fo);
                    } catch (Exception ignored) {}
                    evalJs("window.__coneOnNativeScanResult(" + jsQuote(out.toString()) + ")");
                }
            });
        }

        @JavascriptInterface
        public void scanDeviceVideos() {
            ioExecutor.execute(new Runnable() {
                @Override
                public void run() {
                    if (!hasMediaPermission()) {
                        evalJs("window.__coneOnNativeScanResult(" + jsQuote("{\"denied\":true,\"videos\":[]}") + ")");
                        return;
                    }
                    JSONObject res = scanMediaStoreVideos();
                    evalJs("window.__coneOnNativeScanResult(" + jsQuote(res.toString()) + ")");
                }
            });
        }

        @JavascriptInterface
        public void requestVideoThumbnail(String uriStr, String reqId) {
            if (uriStr == null || uriStr.isEmpty() || reqId == null) return;
            extractThumbnailAsync(uriStr, reqId);
        }
    }

    private final class ConeWebChromeClient extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileChooserCallback != null) {
                fileChooserCallback.onReceiveValue(null);
            }
            fileChooserCallback = callback;
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType("*/*");
            intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            intent.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{
                    "video/*", "application/x-subrip", "text/vtt", "text/plain"
            });
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
            try {
                startActivityForResult(intent, REQ_FILE_CHOOSER);
                return true;
            } catch (Exception e) {
                fileChooserCallback = null;
                return false;
            }
        }
    }

    private final class ConeWebViewClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (url == null || !APP_HOST.equals(url.getHost())) {
                return super.shouldInterceptRequest(view, request);
            }

            String path = url.getPath();
            if (SAF_MEDIA_PATH.equals(path)) {
                return serveSafMedia(url, request.getRequestHeaders());
            }

            if (path == null || path.isEmpty() || "/".equals(path)) {
                path = "/index.html";
            }
            if (path.contains("..")) {
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", null, null);
            }

            String assetPath = "www" + path;
            try {
                AssetManager assets = getAssets();
                InputStream is = assets.open(assetPath);
                return new WebResourceResponse(guessMimeType(path), "UTF-8", is);
            } catch (IOException e) {
                return super.shouldInterceptRequest(view, request);
            }
        }

        private WebResourceResponse serveSafMedia(Uri requestUrl, Map<String, String> headers) {
            String targetStr = requestUrl.getQueryParameter("uri");
            if (targetStr == null || targetStr.isEmpty()) {
                return new WebResourceResponse("text/plain", "UTF-8", 400, "Bad Request", null, null);
            }
            Uri targetUri = Uri.parse(targetStr);
            if (!isUriAuthorized(targetUri)) {
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", null, null);
            }

            try {
                ContentResolver cr = getContentResolver();
                String mime = cr.getType(targetUri);
                if (mime == null || mime.isEmpty()) {
                    mime = guessMimeType(queryDisplayName(targetUri));
                }

                AssetFileDescriptor afd = cr.openAssetFileDescriptor(targetUri, "r");
                if (afd == null) {
                    return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
                }

                long totalLength = afd.getLength();
                String rangeHeader = headers != null ? headers.get("Range") : null;
                if (rangeHeader == null && headers != null) rangeHeader = headers.get("range");

                Map<String, String> respHeaders = new HashMap<String, String>();
                respHeaders.put("Accept-Ranges", "bytes");
                respHeaders.put("Cache-Control", "no-store");

                InputStream baseStream = afd.createInputStream();
                if (rangeHeader != null && rangeHeader.startsWith("bytes=") && totalLength > 0) {
                    String spec = rangeHeader.substring(6).split(",")[0].trim();
                    long start = 0;
                    long end = totalLength - 1;
                    int dash = spec.indexOf('-');
                    if (dash >= 0) {
                        String sPart = spec.substring(0, dash).trim();
                        String ePart = spec.substring(dash + 1).trim();
                        if (!sPart.isEmpty()) start = Long.parseLong(sPart);
                        if (!ePart.isEmpty()) end = Math.min(totalLength - 1, Long.parseLong(ePart));
                        if (sPart.isEmpty() && !ePart.isEmpty()) {
                            long suffix = Long.parseLong(ePart);
                            start = Math.max(0, totalLength - suffix);
                            end = totalLength - 1;
                        }
                    }
                    if (start < 0 || start >= totalLength || end < start) {
                        baseStream.close();
                        afd.close();
                        respHeaders.put("Content-Range", "bytes */" + totalLength);
                        return new WebResourceResponse("text/plain", "UTF-8", 416, "Range Not Satisfiable", respHeaders, null);
                    }
                    long skipRemaining = start;
                    while (skipRemaining > 0) {
                        long skipped = baseStream.skip(skipRemaining);
                        if (skipped <= 0) break;
                        skipRemaining -= skipped;
                    }
                    long contentLength = end - start + 1;
                    respHeaders.put("Content-Range", "bytes " + start + "-" + end + "/" + totalLength);
                    respHeaders.put("Content-Length", String.valueOf(contentLength));
                    return new WebResourceResponse(mime, null, 206, "Partial Content", respHeaders, new LimitedInputStream(baseStream, contentLength, afd));
                }

                if (totalLength > 0) {
                    respHeaders.put("Content-Length", String.valueOf(totalLength));
                }
                return new WebResourceResponse(mime, null, 200, "OK", respHeaders, new LimitedInputStream(baseStream, totalLength > 0 ? totalLength : Long.MAX_VALUE, afd));
            } catch (Exception e) {
                return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", null, null);
            }
        }

        private String guessMimeType(String path) {
            String ext = getExt(path);
            switch (ext) {
                case "html": return "text/html";
                case "js": return "application/javascript";
                case "css": return "text/css";
                case "json": return "application/json";
                case "svg": return "image/svg+xml";
                case "png": return "image/png";
                case "jpg":
                case "jpeg": return "image/jpeg";
                case "webp": return "image/webp";
                case "mp4": return "video/mp4";
                case "webm": return "video/webm";
                case "mkv": return "video/x-matroska";
                case "mov": return "video/quicktime";
                case "avi": return "video/x-msvideo";
                case "ts":
                case "m2ts": return "video/mp2t";
                case "srt": return "application/x-subrip";
                case "vtt": return "text/vtt";
                case "txt": return "text/plain";
                case "woff2": return "font/woff2";
                default:
                    String guessed = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                    return guessed != null ? guessed : "application/octet-stream";
            }
        }
    }

    private static final class LimitedInputStream extends InputStream {
        private final InputStream delegate;
        private final AssetFileDescriptor afd;
        private long remaining;

        LimitedInputStream(InputStream delegate, long maxBytes, AssetFileDescriptor afd) {
            this.delegate = delegate;
            this.remaining = maxBytes;
            this.afd = afd;
        }

        @Override
        public int read() throws IOException {
            if (remaining <= 0) return -1;
            int b = delegate.read();
            if (b >= 0) remaining--;
            return b;
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            if (remaining <= 0) return -1;
            int toRead = (int) Math.min(len, remaining);
            int n = delegate.read(b, off, toRead);
            if (n > 0) remaining -= n;
            return n;
        }

        @Override
        public void close() throws IOException {
            try { delegate.close(); } finally {
                try { afd.close(); } catch (IOException ignored) {}
            }
        }
    }
}
