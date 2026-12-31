/* ============================================================
   ConeTV Player — Local Storage, USB & SAF Filesystem Layer
   - Samsung Tizen USB scanning (preserved)
   - Android native SAF bridge (internal storage + USB drives,
     persisted folder URI permissions, video-only permission flow)
   - Browser File System Access API (persisted folder handles)
   - Standard file / folder picker fallback
   - Deterministic file IDs (no unrelated stock posters)
   ============================================================ */
(function (global) {
    'use strict';

    var VIDEO_EXTS = ['mp4', 'mkv', 'avi', 'mov', 'webm', 'wmv', 'ts', 'm2ts', 'mpg', 'mpeg', 'flv', '3gp', 'm3u8'];
    var SUB_EXTS = ['srt', 'vtt', 'ass', 'ssa', 'sub'];
    var HANDLE_DB = 'conetv_handles_v1';
    var HANDLE_STORE = 'folders';

    function getExt(name) {
        var idx = (name || '').lastIndexOf('.');
        return idx === -1 ? '' : name.slice(idx + 1).toLowerCase();
    }

    function getBaseName(name) {
        var idx = (name || '').lastIndexOf('.');
        return idx === -1 ? (name || '') : name.slice(0, idx);
    }

    function isVideoFile(name, mimeType) {
        var ext = getExt(name);
        return VIDEO_EXTS.indexOf(ext) !== -1 || (!!mimeType && mimeType.indexOf('video/') === 0);
    }

    function isSubtitleFile(name) {
        return SUB_EXTS.indexOf(getExt(name)) !== -1;
    }

    function stableHash(str) {
        // FNV-1a 32-bit hash (deterministic across sessions and pick orders)
        var h = 2166136261;
        var s = String(str || '');
        for (var i = 0; i < s.length; i++) {
            h ^= s.charCodeAt(i);
            h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
        }
        return h.toString(36);
    }

    function makeLocalId(prefix, sig) {
        return prefix + '_' + stableHash(sig);
    }

    /* --------------------------------------------------------
       Tizen Smart TV Filesystem (preserved)
       -------------------------------------------------------- */
    function isTizenFS() {
        return typeof global.tizen !== 'undefined' && global.tizen.filesystem;
    }

    function scanTizenStorages(onComplete) {
        if (!isTizenFS()) {
            onComplete([], { source: 'browser', storages: [] });
            return;
        }

        var results = [];
        var subMap = {}; // baseName.toLowerCase() -> file:// path
        var pendingDirs = 0;
        var storageNames = [];

        function doneOne() {
            pendingDirs--;
            if (pendingDirs <= 0) {
                results.forEach(function (item) {
                    var key = getBaseName(item.fileName).toLowerCase();
                    if (subMap[key]) {
                        item.subtitlePath = subMap[key];
                    }
                });
                onComplete(results, { source: 'tizen', storages: storageNames });
            }
        }

        function walk(dirHandle, label, depth) {
            if (depth > 4) {
                doneOne();
                return;
            }
            dirHandle.listFiles(function (files) {
                files.forEach(function (file) {
                    if (file.isDirectory && file.name.charAt(0) !== '.') {
                        pendingDirs++;
                        try {
                            dirHandle.resolve(file.name, function (subDir) {
                                walk(subDir, label, depth + 1);
                            }, doneOne);
                        } catch (e) {
                            doneOne();
                        }
                    } else if (file.isFile) {
                        var ext = getExt(file.name);
                        if (SUB_EXTS.indexOf(ext) !== -1) {
                            subMap[getBaseName(file.name).toLowerCase()] = file.toURI();
                        } else if (VIDEO_EXTS.indexOf(ext) !== -1) {
                            var uri = file.toURI();
                            var stableId = makeLocalId('usb', uri + '|' + (file.fileSize || 0));
                            results.push({
                                id: stableId,
                                thumbKey: stableId,
                                title: getBaseName(file.name).replace(/[._]/g, ' '),
                                fileName: file.name,
                                url: uri,
                                poster: '', // Populated only from real video thumbnail or consistent placeholder
                                format: ext.toUpperCase(),
                                category: label || 'USB Drive',
                                sizeBytes: file.fileSize || 0,
                                lastModified: file.modified ? new Date(file.modified).getTime() : 0,
                                isLocal: true,
                                engineMode: 'stream'
                            });
                        }
                    }
                });
                doneOne();
            }, doneOne);
        }

        try {
            global.tizen.filesystem.listStorages(function (storages) {
                var removable = storages.filter(function (s) {
                    return s.state === 'MOUNTED' && (s.type === 'EXTERNAL' || s.label === 'videos');
                });
                if (removable.length === 0) {
                    onComplete([], { source: 'tizen', storages: [] });
                    return;
                }
                pendingDirs = removable.length;
                removable.forEach(function (st) {
                    storageNames.push(st.label || 'USB');
                    try {
                        global.tizen.filesystem.resolve(st.label, function (dir) {
                            walk(dir, st.label, 0);
                        }, doneOne, 'r');
                    } catch (e) {
                        doneOne();
                    }
                });
            }, function () {
                onComplete([], { source: 'tizen', storages: [] });
            });
        } catch (err) {
            onComplete([], { source: 'tizen', storages: [] });
        }
    }

    /* --------------------------------------------------------
       Android Native SAF & Permission Bridge
       -------------------------------------------------------- */
    function hasNativeBridge() {
        return typeof global.ConeNative !== 'undefined' && !!global.ConeNative;
    }

    function getNativePermissionStatus() {
        if (!hasNativeBridge() || typeof global.ConeNative.getStoragePermissionStatus !== 'function') {
            return { granted: false, permanentlyDenied: false, supported: false, usesSaf: false };
        }
        try {
            return JSON.parse(global.ConeNative.getStoragePermissionStatus());
        } catch (err) {
            return { granted: false, permanentlyDenied: false, supported: true, usesSaf: true };
        }
    }

    function normalizeNativeVideo(raw) {
        var name = raw.name || 'Video';
        var ext = getExt(name) || 'VIDEO';
        var uri = raw.uri || '';
        var sig = uri + '|' + name + '|' + (raw.size || 0) + '|' + (raw.lastModified || 0);
        var id = makeLocalId('saf', sig);
        var mediaUrl = uri
            ? ('https://conetv.local/saf-media?uri=' + encodeURIComponent(uri))
            : '';
        var item = {
            id: id,
            thumbKey: id,
            title: getBaseName(name).replace(/[._]/g, ' '),
            fileName: name,
            url: mediaUrl,
            nativeUri: uri,
            poster: '', // Real thumbnail fetched lazily via MediaMetadataRetriever / HTML5 metadata
            format: ext.toUpperCase(),
            category: raw.folderName || 'Local File',
            sizeBytes: raw.size || 0,
            lastModified: raw.lastModified || 0,
            duration: raw.duration ? Math.floor(raw.duration / 1000) : 0,
            isLocal: true,
            engineMode: 'stream'
        };
        if (raw.subtitleUri) {
            item.subtitlePath = 'https://conetv.local/saf-media?uri=' + encodeURIComponent(raw.subtitleUri);
            item.subtitleName = raw.subtitleName || '';
        }
        return item;
    }

    function parseNativePayload(jsonStr) {
        try {
            var data = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : (jsonStr || {});
            var videos = (data.videos || []).map(normalizeNativeVideo);
            return {
                videos: videos,
                subtitleCount: data.subtitleCount || 0,
                folder: data.folder || null,
                canceled: !!data.canceled,
                denied: !!data.denied,
                permanentlyDenied: !!data.permanentlyDenied,
                error: data.error || ''
            };
        } catch (err) {
            return { videos: [], subtitleCount: 0, canceled: false, denied: false, error: 'Failed to read media list' };
        }
    }

    function getSavedNativeFolders() {
        if (!hasNativeBridge() || typeof global.ConeNative.getSavedFolders !== 'function') {
            return [];
        }
        try {
            var list = JSON.parse(global.ConeNative.getSavedFolders());
            return Array.isArray(list) ? list : [];
        } catch (err) {
            return [];
        }
    }

    /* --------------------------------------------------------
       Browser File System Access API (Persistent Folder Handles)
       -------------------------------------------------------- */
    function canPickDirectoryHandle() {
        return typeof global.showDirectoryPicker === 'function' && !!global.indexedDB;
    }

    function openHandleDB() {
        return new Promise(function (resolve) {
            if (!global.indexedDB) { resolve(null); return; }
            try {
                var req = global.indexedDB.open(HANDLE_DB, 1);
                req.onupgradeneeded = function (e) {
                    var db = e.target.result;
                    if (!db.objectStoreNames.contains(HANDLE_STORE)) {
                        db.createObjectStore(HANDLE_STORE, { keyPath: 'id' });
                    }
                };
                req.onsuccess = function (e) { resolve(e.target.result); };
                req.onerror = function () { resolve(null); };
            } catch (err) {
                resolve(null);
            }
        });
    }

    function saveDirectoryHandle(handle) {
        var id = makeLocalId('dir', handle.name);
        return openHandleDB().then(function (db) {
            if (!db) return id;
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(HANDLE_STORE, 'readwrite');
                    tx.objectStore(HANDLE_STORE).put({
                        id: id,
                        name: handle.name,
                        handle: handle,
                        addedAt: Date.now()
                    });
                    tx.oncomplete = function () { resolve(id); };
                    tx.onerror = function () { resolve(id); };
                } catch (err) {
                    resolve(id);
                }
            });
        });
    }

    function getSavedDirectoryHandles() {
        return openHandleDB().then(function (db) {
            if (!db) return [];
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(HANDLE_STORE, 'readonly');
                    var req = tx.objectStore(HANDLE_STORE).getAll();
                    req.onsuccess = function () { resolve(req.result || []); };
                    req.onerror = function () { resolve([]); };
                } catch (err) {
                    resolve([]);
                }
            });
        });
    }

    function forgetDirectoryHandle(id) {
        return openHandleDB().then(function (db) {
            if (!db) return;
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(HANDLE_STORE, 'readwrite');
                    tx.objectStore(HANDLE_STORE).delete(id);
                    tx.oncomplete = function () { resolve(); };
                    tx.onerror = function () { resolve(); };
                } catch (err) {
                    resolve();
                }
            });
        });
    }

    function scanDirectoryHandle(handle, maxDepth) {
        var limit = typeof maxDepth === 'number' ? maxDepth : 3;
        var collected = [];

        function walkDir(dirHandle, relPrefix, depth) {
            if (depth > limit) return Promise.resolve();
            var jobs = [];
            return (async function () {
                for await (var entry of dirHandle.values()) {
                    if (entry.name && entry.name.charAt(0) === '.') continue;
                    var relPath = relPrefix ? (relPrefix + '/' + entry.name) : entry.name;
                    if (entry.kind === 'directory') {
                        jobs.push(walkDir(entry, relPath, depth + 1));
                    } else if (entry.kind === 'file') {
                        if (isVideoFile(entry.name, '') || isSubtitleFile(entry.name)) {
                            try {
                                var file = await entry.getFile();
                                collected.push({ file: file, relPath: relPath, folderName: handle.name });
                            } catch (e) { /* skip unreadable file */ }
                        }
                    }
                }
                for (var i = 0; i < jobs.length; i++) {
                    await jobs[i];
                }
            })();
        }

        return walkDir(handle, handle.name || '', 0).then(function () {
            return parseBrowserFileEntries(collected);
        });
    }

    /* --------------------------------------------------------
       Standard Browser File Parsing (deterministic identity!)
       -------------------------------------------------------- */
    function parseBrowserFileEntries(entries) {
        var videos = [];
        var subs = {};

        entries.forEach(function (entry) {
            var f = entry.file;
            if (!f) return;
            var ext = getExt(f.name);
            if (SUB_EXTS.indexOf(ext) !== -1) {
                subs[getBaseName(f.name).toLowerCase()] = f;
            }
        });

        entries.forEach(function (entry) {
            var f = entry.file;
            if (!f) return;
            var ext = getExt(f.name);
            if (isVideoFile(f.name, f.type)) {
                var base = getBaseName(f.name);
                var matchedSub = subs[base.toLowerCase()] || null;
                var relPath = entry.relPath || f.webkitRelativePath || f.name;
                // Deterministic ID independent of selection order!
                var sig = relPath + '|' + f.size + '|' + (f.lastModified || 0);
                var stableId = makeLocalId('local', sig);
                videos.push({
                    id: stableId,
                    thumbKey: stableId,
                    title: base.replace(/[._]/g, ' '),
                    fileName: f.name,
                    url: URL.createObjectURL(f),
                    poster: '', // Real thumbnail generated lazily via ConeThumbnails
                    format: (ext || 'VIDEO').toUpperCase(),
                    category: entry.folderName || 'Local File',
                    sizeBytes: f.size,
                    lastModified: f.lastModified || 0,
                    isLocal: true,
                    localFile: f,
                    subtitleFile: matchedSub,
                    engineMode: 'stream'
                });
            }
        });

        return { videos: videos, subtitleCount: Object.keys(subs).length };
    }

    function parseBrowserFiles(fileList) {
        var files = Array.prototype.slice.call(fileList || []);
        var entries = files.map(function (f) {
            var rel = f.webkitRelativePath || '';
            var folderName = rel ? rel.split('/')[0] : 'Local File';
            return { file: f, relPath: rel || f.name, folderName: folderName };
        });
        return parseBrowserFileEntries(entries);
    }

    function formatBytes(bytes) {
        if (!bytes || bytes <= 0) return '';
        var units = ['B', 'KB', 'MB', 'GB'];
        var i = 0;
        var val = bytes;
        while (val >= 1024 && i < units.length - 1) {
            val /= 1024;
            i++;
        }
        return val.toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
    }

    global.ConeFS = {
        isTizenFS: isTizenFS,
        scanTizenStorages: scanTizenStorages,
        hasNativeBridge: hasNativeBridge,
        getNativePermissionStatus: getNativePermissionStatus,
        parseNativePayload: parseNativePayload,
        getSavedNativeFolders: getSavedNativeFolders,
        canPickDirectoryHandle: canPickDirectoryHandle,
        saveDirectoryHandle: saveDirectoryHandle,
        getSavedDirectoryHandles: getSavedDirectoryHandles,
        forgetDirectoryHandle: forgetDirectoryHandle,
        scanDirectoryHandle: scanDirectoryHandle,
        parseBrowserFiles: parseBrowserFiles,
        formatBytes: formatBytes,
        makeLocalId: makeLocalId
    };
})(window);
