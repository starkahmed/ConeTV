/* ============================================================
   ConeTV Player — Tizen USB & Local Filesystem Scanner
   Automatically detects USB drives & pairs matching .srt/.vtt
   ============================================================ */
(function (global) {
    'use strict';

    var VIDEO_EXTS = ['mp4', 'mkv', 'avi', 'mov', 'webm', 'wmv', 'ts', 'm2ts', 'mpg', 'mpeg', 'flv', '3gp', 'm3u8'];
    var SUB_EXTS = ['srt', 'vtt', 'ass', 'ssa', 'sub'];

    function getExt(name) {
        var idx = name.lastIndexOf('.');
        return idx === -1 ? '' : name.slice(idx + 1).toLowerCase();
    }

    function getBaseName(name) {
        var idx = name.lastIndexOf('.');
        return idx === -1 ? name : name.slice(0, idx);
    }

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
                            results.push({
                                id: 'usb_' + btoa(unescape(encodeURIComponent(file.toURI()))).replace(/=/g, '').slice(0, 20),
                                title: getBaseName(file.name).replace(/[._]/g, ' '),
                                fileName: file.name,
                                url: file.toURI(),
                                poster: 'assets/poster_forest.jpg',
                                format: ext.toUpperCase(),
                                category: label || 'USB Drive',
                                sizeBytes: file.fileSize || 0,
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

    function parseBrowserFiles(fileList) {
        var files = Array.prototype.slice.call(fileList || []);
        var videos = [];
        var subs = {};

        files.forEach(function (f) {
            var ext = getExt(f.name);
            if (SUB_EXTS.indexOf(ext) !== -1) {
                subs[getBaseName(f.name).toLowerCase()] = f;
            }
        });

        files.forEach(function (f, idx) {
            var ext = getExt(f.name);
            if (VIDEO_EXTS.indexOf(ext) !== -1 || (f.type && f.type.indexOf('video/') === 0)) {
                var base = getBaseName(f.name);
                var matchedSub = subs[base.toLowerCase()] || null;
                videos.push({
                    id: 'local_' + idx + '_' + f.name.replace(/\W+/g, '').slice(0, 12) + '_' + f.size,
                    title: base.replace(/[._]/g, ' '),
                    fileName: f.name,
                    url: URL.createObjectURL(f),
                    poster: ['assets/poster_forest.jpg', 'assets/poster_city.jpg', 'assets/poster_ocean.jpg', 'assets/poster_mountains.jpg'][idx % 4],
                    format: (ext || 'VIDEO').toUpperCase(),
                    category: 'Local File',
                    sizeBytes: f.size,
                    isLocal: true,
                    localFile: f,
                    subtitleFile: matchedSub,
                    engineMode: 'stream'
                });
            }
        });

        return { videos: videos, subtitleCount: Object.keys(subs).length };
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
        parseBrowserFiles: parseBrowserFiles,
        formatBytes: formatBytes
    };
})(window);
