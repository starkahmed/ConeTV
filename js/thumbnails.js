/* ============================================================
   ConeTV Player — Accurate & Persistent Video Thumbnails
   - Lazy viewport generation via IntersectionObserver
   - Max 2 concurrent jobs; uses metadata/keyframe only
   - Native Android MediaMetadataRetriever path when available
   - Persistent IndexedDB cache keyed by stable video identity
   - Consistent neutral placeholder when unavailable
   ============================================================ */
(function (global) {
    'use strict';

    var DEFAULT_PLACEHOLDER = 'assets/default_video_placeholder.svg';
    var DB_NAME = 'conetv_thumbnails_v1';
    var STORE_NAME = 'thumbs';
    var MAX_CONCURRENT = 2;
    var MAX_CACHE_ENTRIES = 250;
    var THUMB_WIDTH = 320;
    var THUMB_HEIGHT = 180;
    var CAPTURE_TIMEOUT_MS = 8000;
    var UNSUPPORTED_VIDEO_EXTS = { mkv: 1, avi: 1, wmv: 1, flv: 1, ts: 1, m2ts: 1, mpg: 1, mpeg: 1 };

    var dbPromise = null;
    var memCache = new Map();     // key -> { dataUrl, duration }
    var failedKeys = new Set();   // keys that failed this session (to avoid thrashing)
    var pendingByKey = new Map(); // key -> { item, imgRefs: Set<HTMLImageElement>, onMeta: [] }
    var queue = [];               // array of keys waiting to run
    var activeCount = 0;
    var observer = null;
    var nativeCallbacks = new Map(); // reqId -> { resolve, timer }
    var nativeReqCounter = 0;

    // Receive asynchronous thumbnail extraction results from Android native bridge
    global.__coneOnNativeThumbnail = function (reqId, dataUrl, durationSec) {
        var entry = nativeCallbacks.get(String(reqId));
        if (!entry) return;
        nativeCallbacks.delete(String(reqId));
        clearTimeout(entry.timer);
        entry.resolve(dataUrl ? { dataUrl: dataUrl, duration: Number(durationSec) || 0 } : null);
    };

    function isPlaceholder(src) {
        return !src || src === DEFAULT_PLACEHOLDER || src.indexOf('default_video_placeholder.svg') !== -1;
    }

    function openDB() {
        if (dbPromise) return dbPromise;
        dbPromise = new Promise(function (resolve) {
            if (!global.indexedDB) {
                resolve(null);
                return;
            }
            try {
                var req = global.indexedDB.open(DB_NAME, 1);
                req.onupgradeneeded = function (e) {
                    var db = e.target.result;
                    if (!db.objectStoreNames.contains(STORE_NAME)) {
                        var store = db.createObjectStore(STORE_NAME, { keyPath: 'key' });
                        store.createIndex('updatedAt', 'updatedAt', { unique: false });
                    }
                };
                req.onsuccess = function (e) { resolve(e.target.result); };
                req.onerror = function () { resolve(null); };
            } catch (err) {
                resolve(null);
            }
        });
        return dbPromise;
    }

    function readFromDB(key) {
        if (memCache.has(key)) {
            return Promise.resolve(memCache.get(key));
        }
        return openDB().then(function (db) {
            if (!db) return null;
            return new Promise(function (resolve) {
                try {
                    var tx = db.transaction(STORE_NAME, 'readonly');
                    var req = tx.objectStore(STORE_NAME).get(key);
                    req.onsuccess = function () {
                        var rec = req.result;
                        if (rec && rec.dataUrl) {
                            var val = { dataUrl: rec.dataUrl, duration: rec.duration || 0 };
                            memCache.set(key, val);
                            resolve(val);
                        } else {
                            resolve(null);
                        }
                    };
                    req.onerror = function () { resolve(null); };
                } catch (err) {
                    resolve(null);
                }
            });
        });
    }

    function writeToDB(key, dataUrl, duration) {
        var rec = {
            key: key,
            dataUrl: dataUrl,
            duration: duration && isFinite(duration) ? Math.floor(duration) : 0,
            updatedAt: Date.now()
        };
        memCache.set(key, { dataUrl: rec.dataUrl, duration: rec.duration });
        return openDB().then(function (db) {
            if (!db) return;
            try {
                var tx = db.transaction(STORE_NAME, 'readwrite');
                var store = tx.objectStore(STORE_NAME);
                store.put(rec);
                // Keep cache size bounded (evict oldest records when over limit)
                var countReq = store.count();
                countReq.onsuccess = function () {
                    var excess = countReq.result - MAX_CACHE_ENTRIES;
                    if (excess <= 0) return;
                    var idx = store.index('updatedAt');
                    var cursorReq = idx.openCursor();
                    var removed = 0;
                    cursorReq.onsuccess = function (ev) {
                        var cursor = ev.target.result;
                        if (cursor && removed < excess) {
                            store.delete(cursor.primaryKey);
                            removed++;
                            cursor.continue();
                        }
                    };
                };
            } catch (err) {
                /* Ignore quota or transaction errors */
            }
        });
    }

    function getThumbKey(item) {
        if (!item) return '';
        return item.thumbKey || item.id || '';
    }

    function getFileExt(item) {
        var src = (item.fileName || item.url || '').split('?')[0];
        var dot = src.lastIndexOf('.');
        return dot === -1 ? '' : src.slice(dot + 1).toLowerCase();
    }

    function canGenerateForItem(item) {
        if (!item) return false;
        // Never overwrite curated demo items or explicit non-placeholder posters
        if (item.engineMode === 'demo') return false;
        if (item.isLive) return false;
        var hasNative = hasNativeThumbnailBridge();
        if (item.isLocal) {
            if (hasNative && item.nativeUri) return true;
            if (item.localFile || (item.url && (item.url.indexOf('blob:') === 0 || item.url.indexOf('https://conetv.local/saf-media') === 0))) {
                return true;
            }
            return false;
        }
        // For direct non-HLS HTTP(S) MP4/WebM streams, only try if format is browser-decodable
        var ext = getFileExt(item);
        if (ext === 'm3u8' || ext === 'mpd' || item.format === 'HLS' || item.format === 'DASH') return false;
        if (UNSUPPORTED_VIDEO_EXTS[ext]) return false;
        if (item.url && /^https?:\/\//i.test(item.url) && (ext === 'mp4' || ext === 'webm' || ext === 'mov')) {
            return true;
        }
        return false;
    }

    function hasNativeThumbnailBridge() {
        return typeof global.ConeNative !== 'undefined' &&
               typeof global.ConeNative.requestVideoThumbnail === 'function';
    }

    function applyToMatchingImages(key, result) {
        var safeKey = String(key);
        // Update registered image references only if they still belong to this exact video key
        var pending = pendingByKey.get(safeKey);
        if (pending && pending.imgRefs) {
            pending.imgRefs.forEach(function (img) {
                if (img && img.getAttribute('data-thumb-key') === safeKey) {
                    applyResultToImg(img, result);
                }
            });
            if (result && pending.onMeta) {
                pending.onMeta.forEach(function (cb) {
                    try { cb(result); } catch (e) {}
                });
            }
        }
        // Also update any other currently rendered card img matching this exact thumbKey
        var imgs = document.querySelectorAll('img[data-thumb-key]');
        for (var i = 0; i < imgs.length; i++) {
            if (imgs[i].getAttribute('data-thumb-key') === safeKey) {
                applyResultToImg(imgs[i], result);
            }
        }
    }

    function applyResultToImg(img, result) {
        if (result && result.dataUrl) {
            if (img.getAttribute('src') !== result.dataUrl) {
                img.setAttribute('src', result.dataUrl);
            }
            img.setAttribute('data-thumb-status', 'ready');
            img.classList.remove('thumb-placeholder');
        } else {
            img.setAttribute('src', DEFAULT_PLACEHOLDER);
            img.setAttribute('data-thumb-status', 'fallback');
            img.classList.add('thumb-placeholder');
        }
    }

    function isUniformDarkFrame(ctx, w, h) {
        try {
            var data = ctx.getImageData(0, 0, w, h).data;
            var total = 0;
            var samples = 0;
            var step = Math.max(4, Math.floor((data.length / 4) / 240)) * 4;
            for (var i = 0; i < data.length; i += step) {
                var lum = data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
                total += lum;
                samples++;
            }
            return samples > 0 && (total / samples) < 6;
        } catch (err) {
            return false;
        }
    }

    function extractViaNative(item) {
        return new Promise(function (resolve) {
            if (!hasNativeThumbnailBridge() || !item.nativeUri) {
                resolve(null);
                return;
            }
            var reqId = String(++nativeReqCounter);
            var timer = setTimeout(function () {
                nativeCallbacks.delete(reqId);
                resolve(null);
            }, CAPTURE_TIMEOUT_MS);
            nativeCallbacks.set(reqId, { resolve: resolve, timer: timer });
            try {
                global.ConeNative.requestVideoThumbnail(item.nativeUri, reqId);
            } catch (err) {
                nativeCallbacks.delete(reqId);
                clearTimeout(timer);
                resolve(null);
            }
        });
    }

    function extractViaHTML5Video(item) {
        return new Promise(function (resolve) {
            var srcUrl = '';
            var createdBlobUrl = false;

            if (item.localFile) {
                try {
                    srcUrl = URL.createObjectURL(item.localFile);
                    createdBlobUrl = true;
                } catch (err) {
                    resolve(null);
                    return;
                }
            } else if (item.url) {
                srcUrl = item.url;
            } else {
                resolve(null);
                return;
            }

            var video = document.createElement('video');
            var done = false;
            var triedFallbackSeek = false;
            var timer = setTimeout(function () { finish(null); }, CAPTURE_TIMEOUT_MS);

            video.muted = true;
            video.playsInline = true;
            video.preload = 'metadata';
            video.setAttribute('playsinline', '');
            if (!createdBlobUrl && /^https?:\/\//i.test(srcUrl) && srcUrl.indexOf(global.location.origin) !== 0) {
                video.crossOrigin = 'anonymous';
            }

            function cleanup() {
                clearTimeout(timer);
                video.onloadedmetadata = null;
                video.onseeked = null;
                video.onerror = null;
                try {
                    video.pause();
                    video.removeAttribute('src');
                    video.load();
                } catch (err) {}
                if (createdBlobUrl) {
                    try { URL.revokeObjectURL(srcUrl); } catch (err) {}
                }
            }

            function finish(result) {
                if (done) return;
                done = true;
                cleanup();
                resolve(result);
            }

            function drawAndCapture() {
                var vw = video.videoWidth || 0;
                var vh = video.videoHeight || 0;
                if (!vw || !vh) {
                    finish(null);
                    return;
                }

                var canvas = document.createElement('canvas');
                canvas.width = THUMB_WIDTH;
                canvas.height = THUMB_HEIGHT;
                var ctx = canvas.getContext('2d');
                ctx.fillStyle = '#0d0f14';
                ctx.fillRect(0, 0, THUMB_WIDTH, THUMB_HEIGHT);

                // Cover-crop cleanly to 16:9 card aspect
                var vRatio = vw / vh;
                var cRatio = THUMB_WIDTH / THUMB_HEIGHT;
                var dw = THUMB_WIDTH;
                var dh = THUMB_HEIGHT;
                var dx = 0;
                var dy = 0;
                if (vRatio > cRatio) {
                    dw = THUMB_HEIGHT * vRatio;
                    dx = (THUMB_WIDTH - dw) / 2;
                } else {
                    dh = THUMB_WIDTH / vRatio;
                    dy = (THUMB_HEIGHT - dh) / 2;
                }
                try {
                    ctx.drawImage(video, dx, dy, dw, dh);
                    // Retry once deeper into the video if the first frame is pure black fade-in
                    var dur = isFinite(video.duration) ? video.duration : 0;
                    if (!triedFallbackSeek && dur > 3 && isUniformDarkFrame(ctx, THUMB_WIDTH, THUMB_HEIGHT)) {
                        triedFallbackSeek = true;
                        video.currentTime = Math.min(Math.max(dur * 0.25, 2.5), 12, Math.max(dur - 0.5, 0));
                        return;
                    }
                    var dataUrl = canvas.toDataURL('image/jpeg', 0.72);
                    finish({ dataUrl: dataUrl, duration: dur });
                } catch (err) {
                    // CORS-tainted canvas or encode failure
                    finish(null);
                }
            }

            video.onloadedmetadata = function () {
                var dur = isFinite(video.duration) ? video.duration : 0;
                var target = 0;
                if (dur > 1.2) {
                    target = Math.min(Math.max(dur * 0.1, 0.8), 5, dur - 0.25);
                } else if (dur > 0.2) {
                    target = dur * 0.5;
                }
                try {
                    video.currentTime = target;
                } catch (err) {
                    drawAndCapture();
                }
            };
            video.onseeked = drawAndCapture;
            video.onerror = function () { finish(null); };

            try {
                video.src = srcUrl;
                video.load();
            } catch (err) {
                finish(null);
            }
        });
    }

    function runJob(key) {
        var entry = pendingByKey.get(key);
        if (!entry) {
            pumpQueue();
            return;
        }
        activeCount++;

        var item = entry.item;
        var extPromise;
        if (hasNativeThumbnailBridge() && item.nativeUri) {
            extPromise = extractViaNative(item).then(function (res) {
                if (res && res.dataUrl) return res;
                return extractViaHTML5Video(item);
            });
        } else {
            extPromise = extractViaHTML5Video(item);
        }

        extPromise.then(function (res) {
            if (res && res.dataUrl) {
                failedKeys.delete(key);
                return writeToDB(key, res.dataUrl, res.duration).then(function () {
                    if (item) {
                        item._generatedThumb = res.dataUrl;
                        if (res.duration > 0 && !item.duration) item.duration = res.duration;
                    }
                    applyToMatchingImages(key, res);
                });
            } else {
                failedKeys.add(key);
                applyToMatchingImages(key, null);
            }
        }).catch(function () {
            failedKeys.add(key);
            applyToMatchingImages(key, null);
        }).then(function () {
            pendingByKey.delete(key);
            activeCount--;
            pumpQueue();
        });
    }

    function pumpQueue() {
        while (activeCount < MAX_CONCURRENT && queue.length > 0) {
            var nextKey = queue.shift();
            runJob(nextKey);
        }
    }

    function enqueue(item, img, onMeta) {
        var key = getThumbKey(item);
        if (!key) {
            applyResultToImg(img, null);
            return;
        }
        // Check persistent cache first so thumbnails match immediately after refresh/reopen
        readFromDB(key).then(function (cached) {
            if (img.getAttribute('data-thumb-key') !== key) return;
            if (cached && cached.dataUrl) {
                item._generatedThumb = cached.dataUrl;
                if (cached.duration > 0 && !item.duration) item.duration = cached.duration;
                applyResultToImg(img, cached);
                if (typeof onMeta === 'function') onMeta(cached);
                return;
            }
            if (!canGenerateForItem(item) || failedKeys.has(key)) {
                applyResultToImg(img, null);
                return;
            }
            if (pendingByKey.has(key)) {
                var existing = pendingByKey.get(key);
                existing.imgRefs.add(img);
                if (typeof onMeta === 'function') existing.onMeta.push(onMeta);
                return;
            }
            var refs = new Set();
            refs.add(img);
            pendingByKey.set(key, {
                item: item,
                imgRefs: refs,
                onMeta: typeof onMeta === 'function' ? [onMeta] : []
            });
            queue.push(key);
            pumpQueue();
        });
    }

    function ensureObserver() {
        if (observer || !global.IntersectionObserver) return observer;
        observer = new global.IntersectionObserver(function (entries) {
            entries.forEach(function (ev) {
                if (!ev.isIntersecting) return;
                var img = ev.target;
                observer.unobserve(img);
                var payload = img.__coneThumbPayload;
                if (payload) {
                    enqueue(payload.item, img, payload.onMeta);
                }
            });
        }, { rootMargin: '240px 0px' });
        return observer;
    }

    function observe(img, item, onMeta) {
        var key = getThumbKey(item);
        if (!img || !item || !key) return;
        img.setAttribute('data-thumb-key', key);

        // If item already has an explicit valid poster (curated showcase/M3U logo), keep it
        if (item.poster && !isPlaceholder(item.poster)) {
            img.setAttribute('src', item.poster);
            img.setAttribute('data-thumb-status', 'explicit');
            img.classList.remove('thumb-placeholder');
            return;
        }

        // If already generated in memory for this session, apply immediately with zero I/O
        if (memCache.has(key)) {
            var hit = memCache.get(key);
            item._generatedThumb = hit.dataUrl;
            if (hit.duration > 0 && !item.duration) item.duration = hit.duration;
            applyResultToImg(img, hit);
            if (typeof onMeta === 'function') onMeta(hit);
            return;
        }

        // Show consistent placeholder until exact matching thumbnail loads/generates
        applyResultToImg(img, null);
        img.setAttribute('data-thumb-status', 'pending');
        img.__coneThumbPayload = { item: item, onMeta: onMeta };

        // Check persistent IndexedDB cache right away (cheap!), then lazily generate if missing
        readFromDB(key).then(function (cached) {
            if (img.getAttribute('data-thumb-key') !== key) return;
            if (cached && cached.dataUrl) {
                item._generatedThumb = cached.dataUrl;
                if (cached.duration > 0 && !item.duration) item.duration = cached.duration;
                applyResultToImg(img, cached);
                if (typeof onMeta === 'function') onMeta(cached);
                return;
            }
            if (!canGenerateForItem(item) || failedKeys.has(key)) {
                applyResultToImg(img, null);
                return;
            }
            var obs = ensureObserver();
            if (obs) {
                obs.observe(img);
            } else {
                enqueue(item, img, onMeta);
            }
        });
    }

    function getDisplaySrc(item) {
        if (!item) return DEFAULT_PLACEHOLDER;
        if (item.poster && !isPlaceholder(item.poster)) return item.poster;
        var key = getThumbKey(item);
        if (key && memCache.has(key)) return memCache.get(key).dataUrl;
        if (item._generatedThumb && !isPlaceholder(item._generatedThumb)) return item._generatedThumb;
        return DEFAULT_PLACEHOLDER;
    }

    global.ConeThumbnails = {
        DEFAULT_PLACEHOLDER: DEFAULT_PLACEHOLDER,
        isPlaceholder: isPlaceholder,
        getThumbKey: getThumbKey,
        getDisplaySrc: getDisplaySrc,
        observe: observe,
        getCached: function (key) { return readFromDB(key); },
        clearFailed: function () { failedKeys.clear(); }
    };
})(window);
