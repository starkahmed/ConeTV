/* ============================================================
   ConeTV — Application Controller & Spatial D-pad Focus Engine
   Unified for Samsung Smart TV (Tizen AVPlay), Android TV Remotes,
   and modern desktop browser preview.
   ============================================================ */
(function () {
    'use strict';

    /* --------------------------------------------------------
       Curated Showcase Library (Offline-Ready Cinema Previews)
       -------------------------------------------------------- */
    var SHOWCASE_LIBRARY = [
        {
            id: 'demo_pacific',
            title: 'Pacific Swell',
            category: 'Documentary',
            poster: 'assets/poster_ocean.jpg',
            format: '4K HEVC',
            resolution: '3840 × 2160 (4K UHD)',
            codec: 'HEVC / H.265 Main10',
            audioLabel: 'Dolby 5.1',
            duration: 185,
            desc: 'A sweeping coastal study captured at dusk along volcanic basalt shores. Demonstrates full subtitle sync, aspect ratio modes, and smooth 10-foot playback controls.',
            engineMode: 'demo'
        },
        {
            id: 'demo_alpenglow',
            title: 'Alpenglow',
            category: 'Documentary',
            poster: 'assets/poster_mountains.jpg',
            format: '4K HDR',
            resolution: '3840 × 2160 (4K HDR10)',
            codec: 'HEVC / H.265 Main10',
            audioLabel: 'Stereo 2.0',
            duration: 214,
            desc: 'Aerial twilight crossings above alpine ridges glowing through misty cloud inversions.',
            engineMode: 'demo'
        },
        {
            id: 'demo_rain_alley',
            title: 'After the Rain',
            category: 'Cinema',
            poster: 'assets/poster_city.jpg',
            format: 'MKV',
            resolution: '2560 × 1440 (QHD)',
            codec: 'H.264 High@L5.1',
            audioLabel: 'Dolby Digital 5.1',
            duration: 242,
            desc: 'A quiet nocturnal portrait lit by tungsten lanterns and rain-soaked reflections.',
            engineMode: 'demo'
        },
        {
            id: 'demo_orbital',
            title: 'First Horizon',
            category: 'Cinema',
            poster: 'assets/poster_space.jpg',
            format: '4K DOLBY',
            resolution: '3840 × 2160 (4K UHD)',
            codec: 'AV1 Main Profile',
            audioLabel: 'Atmos / E-AC3',
            duration: 198,
            desc: 'Sunrise breaks across a crescent planetary limb in ultra-crisp deep space contrast.',
            engineMode: 'demo'
        },
        {
            id: 'demo_dunes',
            title: 'Stillness',
            category: 'Documentary',
            poster: 'assets/poster_desert.jpg',
            format: '4K HEVC',
            resolution: '3840 × 2160 (4K UHD)',
            codec: 'HEVC / H.265 Main10',
            audioLabel: 'Dolby 5.1',
            duration: 164,
            desc: 'Windswept desert geometry shifting under indigo twilight skies.',
            engineMode: 'demo'
        },
        {
            id: 'demo_redwoods',
            title: 'Canopy Light',
            category: 'Documentary',
            poster: 'assets/poster_forest.jpg',
            format: 'MKV',
            resolution: '3840 × 2160 (4K UHD)',
            codec: 'H.264 / FLAC',
            audioLabel: 'FLAC Lossless',
            duration: 228,
            desc: 'Morning sunbeams drifting quietly through ancient coastal redwood mist.',
            engineMode: 'demo'
        }
    ];

    var ONLINE_PRESETS = [
        {
            id: 'stream_mux_hls',
            title: 'Mux Adaptive Stream',
            category: 'Online',
            url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
            poster: 'assets/poster_ocean.jpg',
            format: 'HLS',
            resolution: 'Adaptive 1080p',
            codec: 'H.264 / AAC',
            audioLabel: 'AAC Stereo',
            duration: 634,
            isLive: false,
            desc: 'Adaptive bitrate HLS (.m3u8) test stream — uses HLS.js in browser and native AVPlay on Samsung TV.',
            engineMode: 'stream'
        },
        {
            id: 'stream_tears_hls',
            title: 'Tears of Steel (HLS)',
            category: 'Online',
            url: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
            poster: 'assets/poster_space.jpg',
            format: 'HLS',
            resolution: 'Adaptive 1080p',
            codec: 'H.264 / AAC',
            audioLabel: 'AAC Stereo',
            duration: 734,
            desc: 'Blender open-movie adaptive stream.',
            engineMode: 'stream'
        },
        {
            id: 'stream_bbb_mp4',
            title: 'Big Buck Bunny (MP4)',
            category: 'Online',
            url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
            poster: 'assets/poster_forest.jpg',
            format: 'MP4',
            resolution: '1280 × 720',
            codec: 'H.264 / MP4',
            audioLabel: 'AAC Stereo',
            duration: 596,
            desc: 'Classic open-source MP4 sample stream.',
            engineMode: 'stream'
        },
        {
            id: 'stream_sintel_mp4',
            title: 'Sintel (MP4)',
            category: 'Online',
            url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
            poster: 'assets/poster_mountains.jpg',
            format: 'MP4',
            resolution: '1280 × 720',
            codec: 'H.264 / MP4',
            audioLabel: 'AAC Stereo',
            duration: 888,
            desc: 'Open-source animated short film hosted over HTTPS.',
            engineMode: 'stream'
        }
    ];

    var ASPECT_MODES = [
        { id: 'contain', label: 'Fit' },
        { id: 'cover', label: 'Fill' },
        { id: 'fill', label: 'Stretch' },
        { id: '16:9', label: '16:9' },
        { id: '4:3', label: '4:3' },
        { id: '2.35:1', label: '2.35:1' },
        { id: 'zoom', label: 'Zoom' }
    ];

    var SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

    /* --------------------------------------------------------
       Application State
       -------------------------------------------------------- */
    var appState = {
        view: 'home',
        homeFilter: 'all',
        heroItem: SHOWCASE_LIBRARY[0],
        localFiles: [],
        activePlaylistId: null,
        queue: SHOWCASE_LIBRARY.slice(),
        queueIndex: 0,
        playerOpen: false,
        drawerOpen: false,
        drawerTab: 'audio',
        infoHudOpen: false,
        osdVisible: true,
        currentItem: null,
        activeEngine: null,
        tracks: { audio: [], subtitles: [] },
        selectedAudio: 0,
        selectedSub: 0, // -1 = Off
        externalSubCues: null,
        externalSubName: '',
        subDelaySec: 0,
        aspect: ConeStorage.getPrefs().defaultAspect || 'contain',
        speed: ConeStorage.getPrefs().defaultSpeed || 1,
        eq: { brightness: 100, contrast: 100, saturation: 100 },
        abA: null,
        abB: null,
        sleepMinutes: 0,
        sleepTimerId: null,
        lastSavedTime: 0,
        osdTimerId: null,
        osdMouseRevealAt: 0,
        toastTimerId: null,
        appToastTimerId: null,
        focusedEl: null,
        permissionModalOpen: false,
        permissionPendingAction: null,
        lastPermissionAction: null,
        savedFolders: [],
        preModalFocusEl: null
    };

    /* --------------------------------------------------------
       Engines
       -------------------------------------------------------- */
    var videoEl = document.getElementById('html5-video');
    var canvasEl = document.getElementById('demo-canvas');
    var engines = {
        tizen: ConeEngine.hasTizenAVPlay() ? ConeEngine.createTizenAVPlayEngine() : null,
        html5: ConeEngine.createHTML5Engine(videoEl),
        demo: ConeEngine.createCinemaDemoEngine(canvasEl)
    };

    function bindEngineEvents(eng) {
        if (!eng) return;
        eng.on('buffering', function (isBuf) {
            if (appState.activeEngine !== eng) return;
            el('player-spinner').classList.toggle('hidden', !isBuf);
        });
        eng.on('state', function (st) {
            if (appState.activeEngine !== eng) return;
            updatePlayIcon(st === 'PLAYING');
            if (st === 'PLAYING') scheduleOsdHide();
            else showOsd();
        });
        eng.on('ready', function (info) {
            if (appState.activeEngine !== eng) return;
            appState.tracks = info.tracks || { audio: [], subtitles: [] };
            if (appState.currentItem && info.duration > 0) {
                appState.currentItem.duration = info.duration;
            }
            eng.setSpeed(appState.speed);
            eng.setAspect(appState.aspect);
            eng.setEqualizer(appState.eq);
            eng.setMuted(false);
            eng.setVolume((parseInt(el('volume-slider').value, 10) || 85) / 100);
            updateQuickBadges();
            updateInfoHud();
            if (appState.drawerOpen) renderDrawer();
        });
        eng.on('timeupdate', function (t) {
            if (appState.activeEngine !== eng) return;
            onTimeUpdate(t.currentTime, t.duration, t.buffered);
        });
        eng.on('nativesubtitle', function (text) {
            if (appState.activeEngine !== eng) return;
            if (appState.selectedSub !== -1 && !appState.externalSubCues) {
                renderSubtitleText(text);
            }
        });
        eng.on('ended', function () {
            if (appState.activeEngine !== eng) return;
            if (appState.currentItem) ConeStorage.clearPosition(appState.currentItem.id);
            if (appState.queueIndex < appState.queue.length - 1) {
                playNext();
            } else {
                updatePlayIcon(false);
                showOsd();
            }
        });
        eng.on('error', function (msg) {
            if (appState.activeEngine !== eng) return;
            el('player-error-msg').textContent = msg;
            el('player-error').classList.remove('hidden');
            showOsd();
            setFocus(el('btn-error-preview'));
        });
    }

    bindEngineEvents(engines.tizen);
    bindEngineEvents(engines.html5);
    bindEngineEvents(engines.demo);

    function el(id) { return document.getElementById(id); }

    function formatTime(sec) {
        if (!sec || !isFinite(sec) || sec < 0) return '00:00';
        var total = Math.floor(sec);
        var h = Math.floor(total / 3600);
        var m = Math.floor((total % 3600) / 60);
        var s = total % 60;
        var pad = function (n) { return n < 10 ? '0' + n : '' + n; };
        return h > 0 ? (h + ':' + pad(m) + ':' + pad(s)) : (pad(m) + ':' + pad(s));
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    /* --------------------------------------------------------
       Toasts & Clock
       -------------------------------------------------------- */
    function showAppToast(msg) {
        var t = el('app-toast');
        t.textContent = msg;
        t.classList.remove('hidden');
        clearTimeout(appState.appToastTimerId);
        appState.appToastTimerId = setTimeout(function () { t.classList.add('hidden'); }, 2600);
    }

    function showPlayerToast(msg) {
        var t = el('player-toast');
        t.textContent = msg;
        t.classList.remove('hidden');
        clearTimeout(appState.toastTimerId);
        appState.toastTimerId = setTimeout(function () { t.classList.add('hidden'); }, 1700);
    }

    function updateClock() {
        var d = new Date();
        var h = d.getHours();
        var m = d.getMinutes();
        el('tv-clock').textContent = (h < 10 ? '0' + h : h) + ':' + (m < 10 ? '0' + m : m);
    }

    /* --------------------------------------------------------
       Combined Media Catalog & Card Rendering
       -------------------------------------------------------- */
    function getAllKnownMedia() {
        var map = {};
        var add = function (list) {
            list.forEach(function (item) { if (item && item.id) map[item.id] = item; });
        };
        add(SHOWCASE_LIBRARY);
        add(ONLINE_PRESETS);
        add(ConeStorage.getCustomMedia());
        add(appState.localFiles);
        ConeStorage.getPlaylists().forEach(function (pl) { add(pl.items || []); });
        add(ConeStorage.getHistory());
        return map;
    }

    function createMediaCard(item, queueRef) {
        var btn = document.createElement('button');
        btn.className = 'media-card focusable';
        btn.setAttribute('data-zone', 'main');
        btn.setAttribute('data-id', item.id);

        var pos = ConeStorage.getProgressMap()[item.id];
        var pct = (pos && pos.duration > 0) ? Math.min(100, Math.round((pos.time / pos.duration) * 100)) : 0;
        var durLabel = item.isLive ? 'LIVE' : (item.duration ? formatTime(item.duration) : (item.sizeBytes ? ConeFS.formatBytes(item.sizeBytes) : ''));

        var badgeClass = item.isLive ? 'badge-format badge-live' : 'badge-format';
        var subBadge = item.subtitleFile || item.subtitlePath ? '<span class="badge-format">CC</span>' : '';
        var initialSrc = ConeThumbnails.getDisplaySrc(item);
        var isPlaceholder = ConeThumbnails.isPlaceholder(initialSrc);

        btn.innerHTML =
            '<div class="card-thumb">' +
                '<img src="' + escapeHtml(initialSrc) + '" alt="' + escapeHtml(item.title) + '" class="' + (isPlaceholder ? 'thumb-placeholder' : '') + '" loading="lazy">' +
                '<div class="card-scrim"></div>' +
                '<div class="card-badges">' +
                    '<span class="' + badgeClass + '">' + escapeHtml(item.format || 'HD') + '</span>' +
                    subBadge +
                '</div>' +
                '<div class="card-play-hover">' +
                    '<svg class="icon" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>' +
                '</div>' +
                (durLabel ? '<span class="card-duration">' + escapeHtml(durLabel) + '</span>' : '<span class="card-duration hidden"></span>') +
                (pct > 2 && pct < 96 ? '<div class="card-progress-track"><div class="card-progress-fill" style="width:' + pct + '%"></div></div>' : '') +
            '</div>' +
            '<div class="card-body">' +
                '<div class="card-title">' + escapeHtml(item.title) + '</div>' +
                '<div class="card-meta">' + escapeHtml(item.category || 'Media') + (item.audioLabel ? ' · ' + escapeHtml(item.audioLabel) : '') + '</div>' +
            '</div>';

        var imgEl = btn.querySelector('.card-thumb img');
        var durEl = btn.querySelector('.card-duration');
        imgEl.addEventListener('error', function () {
            if (!ConeThumbnails.isPlaceholder(imgEl.getAttribute('src'))) {
                imgEl.setAttribute('src', ConeThumbnails.DEFAULT_PLACEHOLDER);
                imgEl.classList.add('thumb-placeholder');
            }
        });
        ConeThumbnails.observe(imgEl, item, function (meta) {
            if (meta && meta.duration > 0 && !item.isLive && durEl) {
                item.duration = meta.duration;
                durEl.textContent = formatTime(meta.duration);
                durEl.classList.remove('hidden');
            }
        });

        btn.addEventListener('click', function () {
            openPlayer(item, queueRef);
        });
        btn.addEventListener('focus', function () {
            if (appState.view === 'home') updateHero(item);
        });
        btn.addEventListener('mouseenter', function () {
            if (appState.view === 'home') updateHero(item);
        });
        return btn;
    }

    function updateHero(item) {
        appState.heroItem = item;
        var heroSrc = ConeThumbnails.getDisplaySrc(item);
        el('hero-backdrop').style.backgroundImage = 'url("' + heroSrc.replace(/"/g, '\\"') + '")';
        el('hero-title').textContent = item.title;
        el('hero-meta').innerHTML =
            escapeHtml(item.format || '4K UHD') +
            ' <span class="dot-sep"></span> ' +
            escapeHtml(item.codec || 'HEVC') +
            ' <span class="dot-sep"></span> ' +
            escapeHtml(item.audioLabel || 'Stereo');
        el('hero-desc').textContent = item.desc || 'Press Play to launch full-screen cinema playback with remote-first controls.';

        var savedPos = ConeStorage.getPosition(item.id);
        el('hero-play-label').textContent = savedPos > 5 ? ('Resume ' + formatTime(savedPos)) : 'Play';
        var isFav = ConeStorage.isFavorite(item.id);
        el('hero-fav-label').textContent = isFav ? 'Saved' : 'Up Next';
    }

    function renderHome() {
        updateHero(appState.heroItem || SHOWCASE_LIBRARY[0]);

        // Continue watching shelf
        var map = getAllKnownMedia();
        var prog = ConeStorage.getProgressMap();
        var contItems = Object.keys(prog)
            .map(function (id) { return { item: map[id], meta: prog[id] }; })
            .filter(function (entry) {
                return entry.item && entry.meta.time > 4 && (entry.meta.duration === 0 || entry.meta.time / entry.meta.duration < 0.96);
            })
            .sort(function (a, b) { return (b.meta.updatedAt || 0) - (a.meta.updatedAt || 0); })
            .slice(0, 4)
            .map(function (entry) { return entry.item; });

        var contSec = el('continue-section');
        var contGrid = el('continue-grid');
        contGrid.innerHTML = '';
        if (contItems.length > 0) {
            contSec.classList.remove('hidden');
            contItems.forEach(function (it) { contGrid.appendChild(createMediaCard(it, contItems)); });
        } else {
            contSec.classList.add('hidden');
        }

        // Main library grid
        var custom = ConeStorage.getCustomMedia();
        var pool = SHOWCASE_LIBRARY.concat(custom, ONLINE_PRESETS);
        var filtered = appState.homeFilter === 'all'
            ? pool
            : pool.filter(function (m) {
                if (appState.homeFilter === 'Online') return m.category === 'Online' || m.engineMode === 'stream';
                return m.category === appState.homeFilter;
            });

        var grid = el('library-grid');
        grid.innerHTML = '';
        filtered.forEach(function (it) { grid.appendChild(createMediaCard(it, filtered)); });

        // Network presets
        var npGrid = el('network-presets-grid');
        npGrid.innerHTML = '';
        ONLINE_PRESETS.forEach(function (it) { npGrid.appendChild(createMediaCard(it, ONLINE_PRESETS)); });
    }

    function mergeLocalVideos(newItems) {
        var byId = {};
        var merged = [];
        newItems.forEach(function (it) {
            if (!it || !it.id || byId[it.id]) return;
            byId[it.id] = true;
            merged.push(it);
        });
        appState.localFiles.forEach(function (it) {
            if (!it || !it.id || byId[it.id]) return;
            byId[it.id] = true;
            merged.push(it);
        });
        appState.localFiles = merged;
    }

    function renderSavedFolders() {
        var sec = el('saved-folders-section');
        var listEl = el('saved-folders-list');
        if (!sec || !listEl) return;

        var folders = [];
        if (ConeFS.hasNativeBridge()) {
            folders = ConeFS.getSavedNativeFolders().map(function (f) {
                return { kind: 'native', id: f.uri, uri: f.uri, name: f.name || 'Saved Folder', persisted: f.persisted !== false };
            });
            appState.savedFolders = folders;
            drawSavedFoldersList(sec, listEl, folders);
        } else if (ConeFS.canPickDirectoryHandle()) {
            ConeFS.getSavedDirectoryHandles().then(function (recs) {
                folders = recs.map(function (r) {
                    return { kind: 'handle', id: r.id, name: r.name || 'Saved Folder', handle: r.handle, persisted: true };
                });
                appState.savedFolders = folders;
                drawSavedFoldersList(sec, listEl, folders);
            });
        } else {
            appState.savedFolders = [];
            sec.classList.add('hidden');
            listEl.innerHTML = '';
        }
    }

    function drawSavedFoldersList(sec, listEl, folders) {
        listEl.innerHTML = '';
        if (!folders || folders.length === 0) {
            sec.classList.add('hidden');
            return;
        }
        sec.classList.remove('hidden');
        folders.forEach(function (folder) {
            var chip = document.createElement('div');
            chip.className = 'folder-chip';

            var openBtn = document.createElement('button');
            openBtn.className = 'folder-chip-open focusable';
            openBtn.setAttribute('data-zone', 'main');
            openBtn.innerHTML =
                '<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>' +
                '<span>' + escapeHtml(folder.name) + (folder.persisted === false ? ' (Needs Access)' : '') + '</span>';
            openBtn.addEventListener('click', function () {
                reopenSavedFolder(folder);
            });

            var remBtn = document.createElement('button');
            remBtn.className = 'folder-chip-remove focusable';
            remBtn.setAttribute('data-zone', 'main');
            remBtn.setAttribute('aria-label', 'Remove ' + folder.name);
            remBtn.title = 'Forget saved folder';
            remBtn.textContent = '×';
            remBtn.addEventListener('click', function (e) {
                e.stopPropagation();
                forgetSavedFolder(folder);
            });

            chip.appendChild(openBtn);
            chip.appendChild(remBtn);
            listEl.appendChild(chip);
        });
    }

    function reopenSavedFolder(folder) {
        if (folder.kind === 'native' && ConeFS.hasNativeBridge()) {
            if (!folder.persisted) {
                showPermissionBanner(
                    'Folder access expired',
                    'Access to "' + folder.name + '" is no longer active. Select the folder again to restore access.',
                    { retryAction: 'pickFolder', showSettings: false }
                );
                return;
            }
            el('fs-status').textContent = 'Opening ' + folder.name + '…';
            try {
                ConeNative.scanSavedFolders(folder.uri);
            } catch (err) {
                showAppToast('Could not open saved folder');
            }
        } else if (folder.kind === 'handle' && folder.handle) {
            var handle = folder.handle;
            var proceedScan = function () {
                el('fs-status').textContent = 'Scanning ' + folder.name + '…';
                ConeFS.scanDirectoryHandle(handle).then(function (parsed) {
                    hidePermissionBanner();
                    if (parsed.videos.length === 0) {
                        el('fs-status').textContent = 'No supported videos in ' + folder.name;
                        showAppToast('No supported video files in ' + folder.name);
                        return;
                    }
                    mergeLocalVideos(parsed.videos);
                    el('files-search').value = '';
                    el('fs-status').textContent = 'Loaded ' + parsed.videos.length + ' video(s) from ' + folder.name +
                        (parsed.subtitleCount ? (' · ' + parsed.subtitleCount + ' subtitle(s) paired') : '');
                    renderFiles();
                    showAppToast('Loaded ' + parsed.videos.length + ' video(s)');
                }).catch(function () {
                    showPermissionBanner(
                        'Folder access needed',
                        'Permission to read "' + folder.name + '" was declined or the drive was disconnected.',
                        { retryAction: function () { reopenSavedFolder(folder); }, showSettings: false }
                    );
                });
            };

            if (typeof handle.queryPermission === 'function') {
                handle.queryPermission({ mode: 'read' }).then(function (status) {
                    if (status === 'granted') {
                        proceedScan();
                    } else {
                        showPermissionRationale({
                            title: 'Re-authorize "' + folder.name + '"',
                            desc: 'ConeTV needs your permission again to read videos and matching subtitles inside "' + folder.name + '".',
                            confirmLabel: 'Allow Access'
                        }, function () {
                            handle.requestPermission({ mode: 'read' }).then(function (res) {
                                if (res === 'granted') proceedScan();
                                else {
                                    showPermissionBanner(
                                        'Folder access denied',
                                        'Access to "' + folder.name + '" was not granted. You can grant it again anytime.',
                                        { retryAction: function () { reopenSavedFolder(folder); }, showSettings: false }
                                    );
                                }
                            }).catch(function () {
                                showPermissionBanner(
                                    'Folder access denied',
                                    'Could not restore access to "' + folder.name + '". Select the folder again to continue.',
                                    { retryAction: 'pickFolder', showSettings: false }
                                );
                            });
                        });
                    }
                });
            } else {
                proceedScan();
            }
        }
    }

    function forgetSavedFolder(folder) {
        if (folder.kind === 'native' && ConeFS.hasNativeBridge() && typeof ConeNative.forgetFolder === 'function') {
            try { ConeNative.forgetFolder(folder.uri); } catch (err) {}
            renderSavedFolders();
            showAppToast('Removed "' + folder.name + '"');
        } else if (folder.kind === 'handle') {
            ConeFS.forgetDirectoryHandle(folder.id).then(function () {
                renderSavedFolders();
                showAppToast('Removed "' + folder.name + '"');
            });
        }
    }

    function showPermissionBanner(title, desc, opts) {
        opts = opts || {};
        var banner = el('fs-permission-banner');
        if (!banner) return;
        el('fs-permission-title').textContent = title || 'Storage access needed';
        el('fs-permission-desc').textContent = desc || 'Grant access to browse videos from internal storage or USB drives.';
        banner.classList.remove('hidden');
        banner.classList.toggle('denied', opts.denied !== false);
        appState.lastPermissionAction = opts.retryAction || 'pickFiles';
        var settingsBtn = el('btn-open-app-settings');
        if (settingsBtn) {
            settingsBtn.classList.toggle('hidden', !opts.showSettings);
        }
    }

    function hidePermissionBanner() {
        var banner = el('fs-permission-banner');
        if (banner) banner.classList.add('hidden');
    }

    function showPermissionRationale(opts, onContinue) {
        opts = opts || {};
        var modal = el('permission-modal');
        if (!modal) {
            if (typeof onContinue === 'function') onContinue();
            return;
        }
        appState.preModalFocusEl = appState.focusedEl;
        appState.permissionModalOpen = true;
        appState.permissionPendingAction = onContinue;
        el('permission-modal-title').textContent = opts.title || 'Allow Local Media Access';
        el('permission-modal-desc').textContent = opts.desc ||
            'ConeTV needs access to the video files or folders you select so it can play local media from internal storage or USB drives, pair subtitles, and show video preview thumbnails.';
        el('btn-perm-continue').textContent = opts.confirmLabel || 'Allow & Continue';
        modal.classList.remove('hidden');
        setFocus(el('btn-perm-continue'));
    }

    function hidePermissionRationale(runAction) {
        var modal = el('permission-modal');
        var action = appState.permissionPendingAction;
        appState.permissionModalOpen = false;
        appState.permissionPendingAction = null;
        if (modal) modal.classList.add('hidden');
        if (runAction && typeof action === 'function') {
            action();
        } else if (appState.preModalFocusEl) {
            setFocus(appState.preModalFocusEl);
        }
        appState.preModalFocusEl = null;
    }

    function filterAndSort(items, query, sort) {
        var words = query.toLowerCase().split(/\s+/).filter(Boolean);
        var out = items.filter(function (it) {
            var hay = [it.title, it.fileName, it.category].join(' ').toLowerCase();
            return words.every(function (w) { return hay.indexOf(w) !== -1; });
        });
        var byName = function (a, b) {
            return String(a.title || '').localeCompare(String(b.title || ''), undefined, { numeric: true, sensitivity: 'base' });
        };
        if (sort === 'name') out.sort(byName);
        else if (sort === 'newest') out.sort(function (a, b) { return (b.lastModified || 0) - (a.lastModified || 0) || byName(a, b); });
        else if (sort === 'largest') out.sort(function (a, b) { return (b.sizeBytes || 0) - (a.sizeBytes || 0) || byName(a, b); });
        return out;
    }

    // Fills one searchable grid; the shown order is also the Previous/Next order.
    function renderList(prefix, items, sort) {
        var grid = el(prefix + '-grid');
        var shown = filterAndSort(items, el(prefix + '-search').value, sort);
        grid.innerHTML = '';
        shown.forEach(function (it) { grid.appendChild(createMediaCard(it, shown)); });
        el(prefix + '-no-match').classList.toggle('hidden', shown.length > 0 || items.length === 0);
        el(prefix + '-sort').querySelectorAll('.pill').forEach(function (p) {
            p.classList.toggle('active', p.getAttribute('data-sort') === sort);
        });
    }

    function renderFilesList() {
        renderList('files', appState.localFiles, ConeStorage.getPrefs().filesSort);
    }

    function renderPlaylistItems() {
        var active = ConeStorage.getPlaylists().filter(function (p) { return p.id === appState.activePlaylistId; })[0];
        renderList('iptv', active ? active.items : [], ConeStorage.getPrefs().playlistSort);
    }

    function bindListControls(prefix, prefKey, render) {
        var timer = null;
        el(prefix + '-search').addEventListener('input', function () {
            clearTimeout(timer);
            timer = setTimeout(render, 150);
        });
        el(prefix + '-sort').addEventListener('click', function (e) {
            var pill = e.target.closest('.pill');
            if (!pill) return;
            ConeStorage.updatePref(prefKey, pill.getAttribute('data-sort'));
            render();
        });
    }

    function renderFiles() {
        renderSavedFolders();
        var empty = el('files-empty');
        if (appState.localFiles.length === 0) {
            empty.classList.remove('hidden');
            el('files-heading').textContent = 'Detected Media';
        } else {
            empty.classList.add('hidden');
            el('files-heading').textContent = 'Detected Media (' + appState.localFiles.length + ')';
        }
        renderFilesList();
    }

    function renderPlaylists() {
        var map = getAllKnownMedia();

        // Favorites
        var favs = ConeStorage.getFavorites().map(function (id) { return map[id]; }).filter(Boolean);
        var fg = el('favorites-grid');
        fg.innerHTML = '';
        el('favorites-empty').classList.toggle('hidden', favs.length > 0);
        favs.forEach(function (it) { fg.appendChild(createMediaCard(it, favs)); });

        // Imported IPTV playlists
        var pls = ConeStorage.getPlaylists();
        var tabs = el('iptv-playlist-tabs');
        tabs.innerHTML = '';

        if (pls.length === 0) {
            el('iptv-empty').classList.remove('hidden');
        } else {
            el('iptv-empty').classList.add('hidden');
            if (!appState.activePlaylistId || !pls.some(function (p) { return p.id === appState.activePlaylistId; })) {
                appState.activePlaylistId = pls[0].id;
            }
            pls.forEach(function (pl) {
                var b = document.createElement('button');
                b.className = 'pill focusable' + (pl.id === appState.activePlaylistId ? ' active' : '');
                b.setAttribute('data-zone', 'main');
                b.textContent = pl.name + ' (' + pl.items.length + ')';
                b.addEventListener('click', function () {
                    appState.activePlaylistId = pl.id;
                    el('iptv-search').value = '';
                    renderPlaylists();
                });
                tabs.appendChild(b);
            });
        }

        renderPlaylistItems();

        // History
        var hist = ConeStorage.getHistory();
        var hg = el('history-grid');
        hg.innerHTML = '';
        el('history-empty').classList.toggle('hidden', hist.length > 0);
        hist.forEach(function (it) {
            var full = map[it.id] || it;
            hg.appendChild(createMediaCard(full, hist));
        });
    }

    function syncSettingsUI() {
        var prefs = ConeStorage.getPrefs();
        el('pref-seek-step').value = String(prefs.seekStep);
        el('pref-speed').value = String(prefs.defaultSpeed);
        el('pref-aspect').value = prefs.defaultAspect;
        el('pref-sub-size').value = prefs.subSize;
        el('pref-sub-color').value = prefs.subColor;
        el('pref-sub-bg').value = prefs.subBg;

        var setToggle = function (id, on) {
            var btn = el(id);
            btn.classList.toggle('active', !!on);
            btn.textContent = on ? 'ON' : 'OFF';
            btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        };
        setToggle('pref-autoresume', prefs.autoResume);
        setToggle('pref-hwdecoder', prefs.hwDecoder);

        el('rew-label').textContent = String(prefs.seekStep);
        el('fwd-label').textContent = String(prefs.seekStep);
        applySubtitleStyles();
    }

    function applySubtitleStyles() {
        var prefs = ConeStorage.getPrefs();
        var classes = 'sub-cue sub-size-' + prefs.subSize + ' sub-bg-' + prefs.subBg;
        var cueEl = el('subtitle-cue');
        var prevEl = el('settings-sub-preview');
        if (cueEl) {
            cueEl.className = classes + (cueEl.textContent ? '' : ' hidden');
            cueEl.style.color = prefs.subColor;
        }
        if (prevEl) {
            prevEl.className = classes;
            prevEl.style.color = prefs.subColor;
        }
    }

    /* --------------------------------------------------------
       View Switching
       -------------------------------------------------------- */
    function switchView(name, fromPointer) {
        appState.view = name;
        document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('active'); });
        el('view-' + name).classList.add('active');
        var activeBtn = null;
        document.querySelectorAll('.nav-item').forEach(function (btn) {
            var isActive = btn.getAttribute('data-nav') === name;
            btn.classList.toggle('active', isActive);
            btn.setAttribute('aria-selected', isActive ? 'true' : 'false');
            if (isActive) activeBtn = btn;
        });
        el('main-stage').scrollTop = 0;
        updateTopbarBackdrop();

        if (name === 'home') renderHome();
        else if (name === 'files') renderFiles();
        else if (name === 'playlists') renderPlaylists();
        else if (name === 'settings') syncSettingsUI();

        if (fromPointer && activeBtn) {
            setFocus(activeBtn);
        }
    }

    function updateTopbarBackdrop() {
        var scrolled = el('main-stage').scrollTop > 24 || appState.view !== 'home';
        el('topbar').classList.toggle('scrolled', scrolled);
    }

    /* --------------------------------------------------------
       Player Lifecycle & Controls
       -------------------------------------------------------- */
    function chooseEngineFor(item) {
        if (item.engineMode === 'demo') return engines.demo;
        if (engines.tizen && item.url && !item.localFile) return engines.tizen;
        return engines.html5;
    }

    function openPlayer(item, queueRef) {
        if (!item) return;
        stopActiveEngine();

        appState.queue = (Array.isArray(queueRef) && queueRef.length > 0) ? queueRef.slice() : [item];
        var idx = appState.queue.findIndex(function (q) { return q.id === item.id; });
        appState.queueIndex = idx >= 0 ? idx : 0;
        appState.currentItem = item;
        appState.playerOpen = true;
        appState.drawerOpen = false;
        appState.abA = null;
        appState.abB = null;
        appState.subDelaySec = 0;
        appState.externalSubCues = null;
        appState.externalSubName = '';
        appState.selectedAudio = 0;
        appState.selectedSub = (item.engineMode === 'demo' || item.subtitleFile) ? 0 : -1;
        appState.speed = ConeStorage.getPrefs().defaultSpeed || 1;
        appState.aspect = ConeStorage.getPrefs().defaultAspect || 'contain';

        el('player-error').classList.add('hidden');
        el('player-drawer').classList.add('hidden');
        el('player-overlay').classList.remove('hidden');
        el('player-title').textContent = item.title;
        el('player-ab-badge').classList.add('hidden');
        el('timeline-ab').classList.add('hidden');
        renderSubtitleText('');
        updateFavButton();
        updateQuickBadges();

        // Hide inactive surface
        videoEl.style.display = 'none';
        canvasEl.style.display = 'none';

        var eng = chooseEngineFor(item);
        appState.activeEngine = eng;
        el('player-subtitle-meta').textContent =
            (item.format || 'HD') + (item.resolution ? ' · ' + item.resolution : '') + ' · ' + eng.name;

        // Auto-load paired local subtitle file if present
        if (item.subtitleFile) {
            var reader = new FileReader();
            reader.onload = function () {
                appState.externalSubCues = ConeSubtitles.parse(reader.result);
                appState.externalSubName = item.subtitleFile.name;
                appState.selectedSub = 0;
                showPlayerToast('Loaded subtitle: ' + item.subtitleFile.name);
            };
            reader.readAsText(item.subtitleFile);
        }

        ConeStorage.recordHistory(item);

        var startTime = ConeStorage.getPrefs().autoResume ? ConeStorage.getPosition(item.id) : 0;
        eng.load(item, startTime);
        if (startTime > 4) showPlayerToast('Resuming at ' + formatTime(startTime));

        showOsd();
        setFocus(el('btn-play-pause'));
    }

    function stopActiveEngine() {
        if (appState.activeEngine && appState.currentItem) {
            ConeStorage.savePosition(
                appState.currentItem.id,
                appState.activeEngine.getCurrentTime(),
                appState.activeEngine.getDuration()
            );
        }
        if (appState.activeEngine) {
            appState.activeEngine.stop();
        }
        appState.activeEngine = null;
    }

    function closePlayer() {
        stopActiveEngine();
        appState.playerOpen = false;
        appState.drawerOpen = false;
        clearTimeout(appState.osdTimerId);
        el('player-overlay').classList.add('hidden');
        el('player-overlay').classList.remove('drawer-open');
        el('player-drawer').classList.add('hidden');
        el('info-hud').classList.add('hidden');
        appState.infoHudOpen = false;

        if (appState.view === 'home') renderHome();
        else if (appState.view === 'playlists') renderPlaylists();

        setFocus(document.querySelector('.nav-item.active'));
    }

    function playPrev() {
        if (appState.queueIndex > 0) {
            openPlayer(appState.queue[appState.queueIndex - 1], appState.queue);
        } else {
            seekRelative(-9999);
        }
    }

    function playNext() {
        if (appState.queueIndex < appState.queue.length - 1) {
            openPlayer(appState.queue[appState.queueIndex + 1], appState.queue);
        } else {
            showPlayerToast('End of queue');
        }
    }

    function seekRelative(deltaSec) {
        if (!appState.activeEngine) return;
        var target = appState.activeEngine.getCurrentTime() + deltaSec;
        appState.activeEngine.seek(target);
        showOsd();
        showPlayerToast((deltaSec > 0 ? '+' : '') + deltaSec + 's');
    }

    function onTimeUpdate(current, duration, buffered) {
        el('time-current').textContent = formatTime(current);
        el('time-duration').textContent = duration > 0 ? formatTime(duration) : (appState.currentItem && appState.currentItem.isLive ? 'LIVE' : '--:--');

        var pct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
        el('timeline-played').style.width = pct + '%';
        el('timeline-thumb').style.left = pct + '%';
        var bufPct = (duration > 0 && buffered) ? Math.min(100, (buffered / duration) * 100) : 0;
        el('timeline-buffered').style.width = bufPct + '%';

        // A-B Loop enforcement
        if (appState.abA !== null && appState.abB !== null && current >= appState.abB) {
            appState.activeEngine.seek(appState.abA);
        }

        // Subtitle rendering
        if (appState.selectedSub !== -1) {
            var cues = null;
            if (appState.externalSubCues) {
                cues = appState.externalSubCues;
            } else if (appState.currentItem && appState.currentItem.engineMode === 'demo') {
                var track = appState.tracks.subtitles[appState.selectedSub];
                cues = ConeSubtitles.getDemoCues(track ? track.lang : 'en');
            }
            if (cues) {
                var cue = ConeSubtitles.findActiveCue(cues, current, appState.subDelaySec);
                renderSubtitleText(cue ? cue.text : '');
            }
        } else {
            renderSubtitleText('');
        }

        // Save position periodically
        if (Math.abs(current - appState.lastSavedTime) >= 4 && appState.currentItem) {
            appState.lastSavedTime = current;
            ConeStorage.savePosition(appState.currentItem.id, current, duration);
        }
    }

    function renderSubtitleText(htmlText) {
        var cueEl = el('subtitle-cue');
        if (!htmlText) {
            cueEl.textContent = '';
            cueEl.classList.add('hidden');
            return;
        }
        // Only allow basic <b>, <i>, <u> tags safely
        var safe = htmlText.replace(/<(?!\/?(i|b|u)\b)[^>]+>/gi, '');
        cueEl.innerHTML = safe;
        cueEl.classList.remove('hidden');
    }

    function updatePlayIcon(playing) {
        var btn = el('btn-play-pause');
        el('icon-play').classList.toggle('hidden', playing);
        el('icon-pause').classList.toggle('hidden', !playing);
        if (btn) {
            btn.setAttribute('data-action', playing ? 'pause' : 'play');
            btn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
            btn.setAttribute('title', playing ? 'Pause' : 'Play');
        }
    }

    function updateFavButton() {
        if (!appState.currentItem) return;
        var fav = ConeStorage.isFavorite(appState.currentItem.id);
        el('btn-player-fav').classList.toggle('fav-active', fav);
    }

    function updateQuickBadges() {
        el('btn-speed-quick').textContent = (appState.speed === 1 ? '1×' : appState.speed + '×');
        var found = ASPECT_MODES.filter(function (a) { return a.id === appState.aspect; })[0];
        el('btn-aspect-quick').textContent = found ? found.label : 'Fit';
    }

    function updateInfoHud() {
        if (!appState.activeEngine) return;
        var info = appState.activeEngine.getMediaInfo();
        el('hud-engine').textContent = info.engine;
        el('hud-res').textContent = info.resolution;
        el('hud-vcodec').textContent = info.videoCodec;
        el('hud-acodec').textContent = info.audioCodec;
        el('hud-decoder').textContent = info.decoder;
        el('hud-speed').textContent = appState.speed + '×';
        var found = ASPECT_MODES.filter(function (a) { return a.id === appState.aspect; })[0];
        el('hud-aspect').textContent = found ? found.label : appState.aspect;
        el('hud-subdelay').textContent = Math.round(appState.subDelaySec * 1000) + ' ms';
    }

    function showOsd() {
        appState.osdVisible = true;
        el('player-osd').classList.add('visible');
        el('player-overlay').classList.add('osd-open');
        el('player-overlay').classList.remove('cursor-hidden');
        scheduleOsdHide();
    }

    function hideOsd() {
        if (!appState.playerOpen || appState.drawerOpen) return;
        clearTimeout(appState.osdTimerId);
        appState.osdVisible = false;
        el('player-osd').classList.remove('visible');
        el('player-overlay').classList.remove('osd-open');
        el('player-overlay').classList.add('cursor-hidden');
    }

    function scheduleOsdHide() {
        clearTimeout(appState.osdTimerId);
        if (!appState.playerOpen || appState.drawerOpen) return;
        if (!appState.activeEngine || appState.activeEngine.getState() !== 'PLAYING') return;
        appState.osdTimerId = setTimeout(function () {
            hideOsd();
        }, ConeStorage.getPrefs().osdTimeout || 4500);
    }

    /* --------------------------------------------------------
       VLC-Grade Quick Controls & Slide-Over Drawer
       -------------------------------------------------------- */
    function cycleAspect() {
        var idx = ASPECT_MODES.findIndex(function (a) { return a.id === appState.aspect; });
        var next = ASPECT_MODES[(idx + 1) % ASPECT_MODES.length];
        appState.aspect = next.id;
        if (appState.activeEngine) appState.activeEngine.setAspect(next.id);
        updateQuickBadges();
        updateInfoHud();
        showPlayerToast('Aspect: ' + next.label);
    }

    function cycleSpeed(dir) {
        var idx = SPEED_OPTIONS.indexOf(appState.speed);
        if (idx === -1) idx = 3;
        var nextIdx = Math.max(0, Math.min(SPEED_OPTIONS.length - 1, idx + dir));
        appState.speed = SPEED_OPTIONS[nextIdx];
        if (appState.activeEngine) appState.activeEngine.setSpeed(appState.speed);
        updateQuickBadges();
        updateInfoHud();
        showPlayerToast('Speed: ' + appState.speed + '×');
    }

    function cycleAudio() {
        var list = appState.tracks.audio || [];
        if (list.length === 0) { showPlayerToast('No alternate audio tracks'); return; }
        appState.selectedAudio = (appState.selectedAudio + 1) % list.length;
        if (appState.activeEngine) appState.activeEngine.selectAudioTrack(list[appState.selectedAudio].index);
        showPlayerToast('Audio: ' + list[appState.selectedAudio].label);
        if (appState.drawerOpen) renderDrawer();
    }

    function cycleSubtitle() {
        var list = appState.tracks.subtitles || [];
        if (appState.externalSubCues) {
            appState.selectedSub = appState.selectedSub === -1 ? 0 : -1;
            showPlayerToast(appState.selectedSub === -1 ? 'Subtitles: Off' : 'Subtitle: ' + appState.externalSubName);
            return;
        }
        if (list.length === 0) { showPlayerToast('No subtitle tracks loaded'); return; }
        appState.selectedSub = appState.selectedSub >= list.length - 1 ? -1 : appState.selectedSub + 1;
        if (appState.activeEngine) {
            appState.activeEngine.selectSubtitleTrack(appState.selectedSub === -1 ? -1 : list[appState.selectedSub].index);
        }
        showPlayerToast(appState.selectedSub === -1 ? 'Subtitles: Off' : 'Subtitle: ' + list[appState.selectedSub].label);
        if (appState.drawerOpen) renderDrawer();
    }

    function toggleInfoHud() {
        appState.infoHudOpen = !appState.infoHudOpen;
        el('info-hud').classList.toggle('hidden', !appState.infoHudOpen);
        if (appState.infoHudOpen) updateInfoHud();
    }

    function openDrawer(tab) {
        appState.drawerTab = tab || appState.drawerTab;
        appState.drawerOpen = true;
        clearTimeout(appState.osdTimerId);
        el('player-drawer').classList.remove('hidden');
        el('player-overlay').classList.add('drawer-open');
        document.querySelectorAll('.drawer-tab').forEach(function (t) {
            t.classList.toggle('active', t.getAttribute('data-tab') === appState.drawerTab);
        });
        renderDrawer();
        var first = el('drawer-body').querySelector('.focusable') || el('btn-close-drawer');
        setFocus(first);
    }

    function closeDrawer() {
        appState.drawerOpen = false;
        el('player-drawer').classList.add('hidden');
        el('player-overlay').classList.remove('drawer-open');
        scheduleOsdHide();
        setFocus(el('btn-play-pause'));
    }

    function renderDrawer() {
        var body = el('drawer-body');
        var tab = appState.drawerTab;
        body.innerHTML = '';

        if (tab === 'audio') {
            body.innerHTML = '<div class="drawer-section-label">Audio Tracks</div>';
            var audios = appState.tracks.audio || [];
            if (audios.length === 0) {
                body.innerHTML += '<p class="status-note" style="margin:0;">Default system audio active.</p>';
            } else {
                audios.forEach(function (t, i) {
                    var btn = document.createElement('button');
                    btn.className = 'drawer-option focusable' + (i === appState.selectedAudio ? ' active' : '');
                    btn.setAttribute('data-zone', 'drawer');
                    btn.innerHTML = '<div>' + escapeHtml(t.label) + '<span class="opt-sub">' + escapeHtml(t.codec || '') + '</span></div>' +
                        (i === appState.selectedAudio ? '<span class="drawer-check">✓</span>' : '');
                    btn.addEventListener('click', function () {
                        appState.selectedAudio = i;
                        if (appState.activeEngine) appState.activeEngine.selectAudioTrack(t.index);
                        showPlayerToast('Audio: ' + t.label);
                        renderDrawer();
                    });
                    body.appendChild(btn);
                });
            }
        } else if (tab === 'subs') {
            body.innerHTML = '<div class="drawer-section-label">Subtitle Tracks</div>';
            var offBtn = document.createElement('button');
            offBtn.className = 'drawer-option focusable' + (appState.selectedSub === -1 ? ' active' : '');
            offBtn.setAttribute('data-zone', 'drawer');
            offBtn.innerHTML = '<div>Off</div>' + (appState.selectedSub === -1 ? '<span class="drawer-check">✓</span>' : '');
            offBtn.addEventListener('click', function () {
                appState.selectedSub = -1;
                if (appState.activeEngine) appState.activeEngine.selectSubtitleTrack(-1);
                renderSubtitleText('');
                renderDrawer();
            });
            body.appendChild(offBtn);

            if (appState.externalSubCues) {
                var extBtn = document.createElement('button');
                extBtn.className = 'drawer-option focusable' + (appState.selectedSub === 0 ? ' active' : '');
                extBtn.setAttribute('data-zone', 'drawer');
                extBtn.innerHTML = '<div>' + escapeHtml(appState.externalSubName || 'External Subtitle') + '<span class="opt-sub">SRT / VTT File</span></div>' +
                    (appState.selectedSub === 0 ? '<span class="drawer-check">✓</span>' : '');
                extBtn.addEventListener('click', function () {
                    appState.selectedSub = 0;
                    renderDrawer();
                });
                body.appendChild(extBtn);
            } else {
                (appState.tracks.subtitles || []).forEach(function (s, i) {
                    var sb = document.createElement('button');
                    sb.className = 'drawer-option focusable' + (i === appState.selectedSub ? ' active' : '');
                    sb.setAttribute('data-zone', 'drawer');
                    sb.innerHTML = '<div>' + escapeHtml(s.label) + '</div>' + (i === appState.selectedSub ? '<span class="drawer-check">✓</span>' : '');
                    sb.addEventListener('click', function () {
                        appState.selectedSub = i;
                        if (appState.activeEngine) appState.activeEngine.selectSubtitleTrack(s.index);
                        renderDrawer();
                    });
                    body.appendChild(sb);
                });
            }

            var loadBtn = document.createElement('button');
            loadBtn.className = 'btn btn-secondary focusable';
            loadBtn.setAttribute('data-zone', 'drawer');
            loadBtn.style.width = '100%';
            loadBtn.style.marginTop = '10px';
            loadBtn.textContent = 'Load External .srt / .vtt';
            loadBtn.addEventListener('click', function () { el('input-sub-file').click(); });
            body.appendChild(loadBtn);

            var syncLabel = document.createElement('div');
            syncLabel.className = 'drawer-section-label';
            syncLabel.textContent = 'Timing Sync (' + Math.round(appState.subDelaySec * 1000) + ' ms)';
            body.appendChild(syncLabel);

            var syncGrid = document.createElement('div');
            syncGrid.className = 'drawer-chip-grid';
            [-0.5, -0.1, 0, 0.1, 0.5, 1].forEach(function (delta) {
                var c = document.createElement('button');
                c.className = 'drawer-chip focusable';
                c.setAttribute('data-zone', 'drawer');
                c.textContent = delta === 0 ? 'Reset' : ((delta > 0 ? '+' : '') + (delta * 1000) + 'ms');
                c.addEventListener('click', function () {
                    appState.subDelaySec = delta === 0 ? 0 : +(appState.subDelaySec + delta).toFixed(2);
                    updateInfoHud();
                    showPlayerToast('Subtitle delay: ' + Math.round(appState.subDelaySec * 1000) + ' ms');
                    renderDrawer();
                });
                syncGrid.appendChild(c);
            });
            body.appendChild(syncGrid);
        } else if (tab === 'video') {
            body.innerHTML = '<div class="drawer-section-label">Aspect &amp; Framing</div>';
            var ag = document.createElement('div');
            ag.className = 'drawer-chip-grid';
            ASPECT_MODES.forEach(function (m) {
                var c = document.createElement('button');
                c.className = 'drawer-chip focusable' + (m.id === appState.aspect ? ' active' : '');
                c.setAttribute('data-zone', 'drawer');
                c.textContent = m.label;
                c.addEventListener('click', function () {
                    appState.aspect = m.id;
                    if (appState.activeEngine) appState.activeEngine.setAspect(m.id);
                    updateQuickBadges();
                    updateInfoHud();
                    renderDrawer();
                });
                ag.appendChild(c);
            });
            body.appendChild(ag);

            var eqLbl = document.createElement('div');
            eqLbl.className = 'drawer-section-label';
            eqLbl.textContent = 'Image Adjustments';
            body.appendChild(eqLbl);

            [
                { key: 'brightness', label: 'Brightness', min: 50, max: 160 },
                { key: 'contrast', label: 'Contrast', min: 50, max: 160 },
                { key: 'saturation', label: 'Saturation', min: 0, max: 200 }
            ].forEach(function (spec) {
                var wrap = document.createElement('div');
                wrap.className = 'eq-row';
                wrap.innerHTML =
                    '<div class="eq-row-head"><span>' + spec.label + '</span><strong id="eq-val-' + spec.key + '">' + appState.eq[spec.key] + '%</strong></div>' +
                    '<input type="range" class="eq-slider focusable" data-zone="drawer" min="' + spec.min + '" max="' + spec.max + '" value="' + appState.eq[spec.key] + '">';
                var input = wrap.querySelector('input');
                input.addEventListener('input', function () {
                    appState.eq[spec.key] = parseInt(input.value, 10);
                    el('eq-val-' + spec.key).textContent = appState.eq[spec.key] + '%';
                    if (appState.activeEngine) appState.activeEngine.setEqualizer(appState.eq);
                });
                body.appendChild(wrap);
            });

            var resetEq = document.createElement('button');
            resetEq.className = 'btn btn-ghost focusable';
            resetEq.setAttribute('data-zone', 'drawer');
            resetEq.style.width = '100%';
            resetEq.textContent = 'Reset Image Adjustments';
            resetEq.addEventListener('click', function () {
                appState.eq = { brightness: 100, contrast: 100, saturation: 100 };
                if (appState.activeEngine) appState.activeEngine.setEqualizer(appState.eq);
                renderDrawer();
            });
            body.appendChild(resetEq);
        } else if (tab === 'speed') {
            body.innerHTML = '<div class="drawer-section-label">Playback Speed</div>';
            var sg = document.createElement('div');
            sg.className = 'drawer-chip-grid';
            SPEED_OPTIONS.forEach(function (r) {
                var c = document.createElement('button');
                c.className = 'drawer-chip focusable' + (r === appState.speed ? ' active' : '');
                c.setAttribute('data-zone', 'drawer');
                c.textContent = r + '×';
                c.addEventListener('click', function () {
                    appState.speed = r;
                    if (appState.activeEngine) appState.activeEngine.setSpeed(r);
                    updateQuickBadges();
                    updateInfoHud();
                    showPlayerToast('Speed: ' + r + '×');
                    renderDrawer();
                });
                sg.appendChild(c);
            });
            body.appendChild(sg);
        } else if (tab === 'tools') {
            body.innerHTML = '<div class="drawer-section-label">A–B Segment Loop</div>';
            var abRow = document.createElement('div');
            abRow.className = 'drawer-chip-grid';
            [
                { label: 'Set A' + (appState.abA !== null ? ' (' + formatTime(appState.abA) + ')' : ''), fn: function () {
                    appState.abA = appState.activeEngine ? appState.activeEngine.getCurrentTime() : 0;
                    updateABBar();
                    showPlayerToast('Loop Point A: ' + formatTime(appState.abA));
                    renderDrawer();
                }},
                { label: 'Set B' + (appState.abB !== null ? ' (' + formatTime(appState.abB) + ')' : ''), fn: function () {
                    var now = appState.activeEngine ? appState.activeEngine.getCurrentTime() : 0;
                    if (appState.abA !== null && now > appState.abA + 1) {
                        appState.abB = now;
                        updateABBar();
                        showPlayerToast('A–B Loop active');
                    } else {
                        showPlayerToast('Set Point A first');
                    }
                    renderDrawer();
                }},
                { label: 'Clear', fn: function () {
                    appState.abA = null; appState.abB = null;
                    updateABBar();
                    showPlayerToast('A–B Loop cleared');
                    renderDrawer();
                }}
            ].forEach(function (cfg) {
                var b = document.createElement('button');
                b.className = 'drawer-chip focusable';
                b.setAttribute('data-zone', 'drawer');
                b.style.fontFamily = 'inherit';
                b.textContent = cfg.label;
                b.addEventListener('click', cfg.fn);
                abRow.appendChild(b);
            });
            body.appendChild(abRow);

            var sleepLbl = document.createElement('div');
            sleepLbl.className = 'drawer-section-label';
            sleepLbl.textContent = 'Sleep Timer';
            body.appendChild(sleepLbl);
            var slg = document.createElement('div');
            slg.className = 'drawer-chip-grid';
            [0, 15, 30, 45, 60, 90].forEach(function (mins) {
                var b = document.createElement('button');
                b.className = 'drawer-chip focusable' + (appState.sleepMinutes === mins ? ' active' : '');
                b.setAttribute('data-zone', 'drawer');
                b.textContent = mins === 0 ? 'Off' : (mins + 'm');
                b.addEventListener('click', function () {
                    clearTimeout(appState.sleepTimerId);
                    appState.sleepMinutes = mins;
                    if (mins > 0) {
                        el('player-sleep-badge').textContent = mins + 'M';
                        el('player-sleep-badge').classList.remove('hidden');
                        appState.sleepTimerId = setTimeout(function () {
                            if (appState.activeEngine) appState.activeEngine.pause();
                            el('player-sleep-badge').classList.add('hidden');
                            showPlayerToast('Sleep timer paused playback');
                        }, mins * 60000);
                        showPlayerToast('Sleep timer: ' + mins + ' min');
                    } else {
                        el('player-sleep-badge').classList.add('hidden');
                        showPlayerToast('Sleep timer off');
                    }
                    renderDrawer();
                });
                slg.appendChild(b);
            });
            body.appendChild(slg);

            var hudLbl = document.createElement('div');
            hudLbl.className = 'drawer-section-label';
            hudLbl.textContent = 'Diagnostics';
            body.appendChild(hudLbl);
            var hudBtn = document.createElement('button');
            hudBtn.className = 'drawer-option focusable' + (appState.infoHudOpen ? ' active' : '');
            hudBtn.setAttribute('data-zone', 'drawer');
            hudBtn.innerHTML = '<div>Codec &amp; Pipeline Overlay</div>' + (appState.infoHudOpen ? '<span class="drawer-check">✓</span>' : '');
            hudBtn.addEventListener('click', function () { toggleInfoHud(); renderDrawer(); });
            body.appendChild(hudBtn);
        }
    }

    function updateABBar() {
        var bar = el('timeline-ab');
        var badge = el('player-ab-badge');
        var dur = appState.activeEngine ? appState.activeEngine.getDuration() : 0;
        if (appState.abA !== null && appState.abB !== null && dur > 0) {
            var left = (appState.abA / dur) * 100;
            var width = ((appState.abB - appState.abA) / dur) * 100;
            bar.style.left = left + '%';
            bar.style.width = Math.max(1, width) + '%';
            bar.classList.remove('hidden');
            badge.classList.remove('hidden');
        } else {
            bar.classList.add('hidden');
            badge.classList.add('hidden');
        }
    }

    /* --------------------------------------------------------
       Spatial 2D D-Pad Focus Engine (TV Remote First)
       -------------------------------------------------------- */
    function setFocus(target) {
        if (!target) return;
        if (appState.focusedEl) appState.focusedEl.classList.remove('tv-focused');
        appState.focusedEl = target;
        target.classList.add('tv-focused');
        try {
            target.focus({ preventScroll: true });
        } catch (e) {}
        if (target.scrollIntoView) {
            target.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
        }
    }

    function getActiveFocusables() {
        var root;
        if (appState.playerOpen) {
            if (!el('player-error').classList.contains('hidden')) root = el('player-error');
            else if (appState.drawerOpen) root = el('player-drawer');
            else root = el('player-osd');
        } else {
            root = el('app');
        }
        return Array.prototype.slice.call(root.querySelectorAll('.focusable')).filter(function (node) {
            if (node.closest('.hidden')) return false;
            var style = window.getComputedStyle(node);
            if (style.display === 'none' || style.visibility === 'hidden') return false;
            var rect = node.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
        });
    }

    function moveSpatialFocus(direction) {
        var candidates = getActiveFocusables();
        if (candidates.length === 0) return;

        var current = appState.focusedEl;
        if (!current || candidates.indexOf(current) === -1) {
            setFocus(candidates[0]);
            return;
        }

        // Special: when timeline bar is focused in player, Left/Right scrubs video!
        if (current.id === 'timeline-bar' && (direction === 'LEFT' || direction === 'RIGHT')) {
            var step = ConeStorage.getPrefs().seekStep || 10;
            seekRelative(direction === 'RIGHT' ? step : -step);
            return;
        }

        var cr = current.getBoundingClientRect();
        var cx = cr.left + cr.width / 2;
        var cy = cr.top + cr.height / 2;

        var best = null;
        var bestScore = Infinity;

        candidates.forEach(function (node) {
            if (node === current) return;
            var r = node.getBoundingClientRect();
            var nx = r.left + r.width / 2;
            var ny = r.top + r.height / 2;
            var dx = nx - cx;
            var dy = ny - cy;

            var valid = false;
            var primary = 0;
            var secondary = 0;
            if (direction === 'RIGHT' && dx > 6) { valid = true; primary = dx; secondary = Math.abs(dy); }
            else if (direction === 'LEFT' && dx < -6) { valid = true; primary = -dx; secondary = Math.abs(dy); }
            else if (direction === 'DOWN' && dy > 6) { valid = true; primary = dy; secondary = Math.abs(dx); }
            else if (direction === 'UP' && dy < -6) { valid = true; primary = -dy; secondary = Math.abs(dx); }

            if (!valid) return;
            // Weight perpendicular offset heavier so grid rows/columns snap naturally
            var score = primary + secondary * 2.2;
            if (score < bestScore) {
                bestScore = score;
                best = node;
            }
        });

        if (best) {
            setFocus(best);
        }
    }

    /* --------------------------------------------------------
       Wire DOM Events & Remote Control Listener
       -------------------------------------------------------- */
    function bindUIEvents() {
        // Keep frosted topbar crisp when scrolling content beneath it
        el('main-stage').addEventListener('scroll', updateTopbarBackdrop, { passive: true });

        // Top nav tabs
        document.querySelectorAll('.nav-item').forEach(function (btn) {
            btn.addEventListener('click', function () {
                switchView(btn.getAttribute('data-nav'), true);
            });
        });

        // Hero controls
        el('hero-play-btn').addEventListener('click', function () {
            openPlayer(appState.heroItem, SHOWCASE_LIBRARY);
        });
        el('hero-fav-btn').addEventListener('click', function () {
            var added = ConeStorage.toggleFavorite(appState.heroItem.id);
            el('hero-fav-label').textContent = added ? 'Saved' : 'Up Next';
            showAppToast(added ? 'Added to Up Next' : 'Removed from Up Next');
        });
        // Hero quick open local file (goes through rationale explanation first)
        el('hero-quick-local').addEventListener('click', function () {
            triggerPickFiles();
        });

        // Home filter pills
        el('home-filters').addEventListener('click', function (e) {
            var pill = e.target.closest('.pill');
            if (!pill) return;
            appState.homeFilter = pill.getAttribute('data-filter');
            el('home-filters').querySelectorAll('.pill').forEach(function (p) {
                p.classList.toggle('active', p === pill);
            });
            renderHome();
        });

        // Permission rationale modal buttons
        el('btn-perm-continue').addEventListener('click', function () {
            hidePermissionRationale(true);
        });
        el('btn-perm-cancel').addEventListener('click', function () {
            hidePermissionRationale(false);
            showPermissionBanner(
                'Local access was not enabled',
                'ConeTV needs your permission to browse videos from internal storage or USB drives. You can grant access anytime.',
                { retryAction: appState.lastPermissionAction || 'pickFiles', showSettings: false }
            );
            el('fs-status').textContent = 'Access skipped — tap Grant Access to retry';
        });
        el('btn-retry-permission').addEventListener('click', function () {
            var act = appState.lastPermissionAction || 'pickFiles';
            if (typeof act === 'function') act();
            else if (act === 'pickFolder') triggerPickFolder();
            else if (act === 'scanStorage') triggerScanStorage();
            else triggerPickFiles();
        });
        el('btn-open-app-settings').addEventListener('click', function () {
            if (ConeFS.hasNativeBridge() && typeof ConeNative.openAppSettings === 'function') {
                try { ConeNative.openAppSettings(); } catch (err) {}
            }
        });

        function applyLoadedLocalResult(parsed, sourceLabel) {
            if (parsed.canceled) {
                el('fs-status').textContent = 'Selection canceled';
                showPermissionBanner(
                    'No files selected',
                    'You canceled the file picker. Grant access whenever you are ready to browse local videos or USB drives.',
                    { retryAction: appState.lastPermissionAction || 'pickFiles', showSettings: false, denied: false }
                );
                return;
            }
            if (parsed.denied) {
                el('fs-status').textContent = 'Permission denied';
                showPermissionBanner(
                    'Storage permission denied',
                    parsed.permanentlyDenied
                        ? 'Video storage permission was permanently denied. Open App Settings to allow video access, or use Select Media Files / Open Folder with Android\'s system picker.'
                        : 'ConeTV cannot scan internal storage without video access. Grant access again or pick specific files/folders with Android\'s system picker.',
                    { retryAction: 'scanStorage', showSettings: !!parsed.permanentlyDenied, denied: true }
                );
                return;
            }
            if (parsed.error) {
                el('fs-status').textContent = parsed.error;
                showAppToast(parsed.error);
                return;
            }
            hidePermissionBanner();
            if (!parsed.videos || parsed.videos.length === 0) {
                el('fs-status').textContent = 'No supported videos found' + (sourceLabel ? ' in ' + sourceLabel : '');
                showAppToast('No supported video files detected');
                renderSavedFolders();
                return;
            }
            mergeLocalVideos(parsed.videos);
            el('files-search').value = '';
            el('fs-status').textContent = 'Loaded ' + parsed.videos.length + ' video(s)' +
                (sourceLabel ? (' from ' + sourceLabel) : '') +
                (parsed.subtitleCount ? (' · ' + parsed.subtitleCount + ' subtitle(s) paired') : '');
            switchView('files');
            showAppToast('Loaded ' + parsed.videos.length + ' video(s)');
        }

        // Video sent from another app via "Open with"
        window.__coneOnOpenRequest = function () {
            if (!ConeFS.hasNativeBridge() || typeof ConeNative.consumeOpenRequest !== 'function') return;
            var json = ConeNative.consumeOpenRequest();
            if (!json) return;
            var item = ConeFS.parseNativePayload(json).videos[0];
            if (!item) return;
            if (appState.permissionModalOpen) hidePermissionRationale(false);
            mergeLocalVideos([item]);
            openPlayer(item, [item]);
        };

        // Android native bridge callbacks
        window.__coneOnNativeFilesResult = function (jsonStr) {
            var parsed = ConeFS.parseNativePayload(jsonStr);
            applyLoadedLocalResult(parsed, '');
        };
        window.__coneOnNativeFolderResult = function (jsonStr) {
            var parsed = ConeFS.parseNativePayload(jsonStr);
            applyLoadedLocalResult(parsed, parsed.folder ? parsed.folder.name : 'folder');
            renderSavedFolders();
        };
        window.__coneOnNativeScanResult = function (jsonStr) {
            var parsed = ConeFS.parseNativePayload(jsonStr);
            applyLoadedLocalResult(parsed, parsed.folder ? parsed.folder.name : 'storage');
            renderSavedFolders();
        };
        window.__coneOnNativePermissionResult = function (granted, permanentlyDenied) {
            if (granted) {
                hidePermissionBanner();
                el('fs-status').textContent = 'Scanning local video storage…';
                try { ConeNative.scanDeviceVideos(); } catch (err) {}
            } else {
                applyLoadedLocalResult({
                    videos: [],
                    denied: true,
                    permanentlyDenied: !!permanentlyDenied
                }, '');
            }
        };

        function triggerPickFiles() {
            appState.lastPermissionAction = 'pickFiles';
            showPermissionRationale({
                title: 'Select Local Videos',
                desc: 'ConeTV opens Android\'s system file picker so you can choose specific videos or subtitles from internal storage or USB drives—no broad storage permission needed.',
                confirmLabel: 'Choose Files'
            }, function () {
                if (ConeFS.hasNativeBridge() && typeof ConeNative.pickFiles === 'function') {
                    try { ConeNative.pickFiles(); } catch (err) { el('input-local-files').click(); }
                } else {
                    el('input-local-files').click();
                }
            });
        }

        function triggerPickFolder() {
            appState.lastPermissionAction = 'pickFolder';
            showPermissionRationale({
                title: 'Select a Video Folder',
                desc: 'Grant access to a folder on internal storage or a USB drive so ConeTV can list its videos, pair matching .srt/.vtt subtitles, and remember that folder next time you open the app.',
                confirmLabel: 'Choose Folder'
            }, function () {
                if (ConeFS.hasNativeBridge() && typeof ConeNative.pickFolder === 'function') {
                    try { ConeNative.pickFolder(); } catch (err) { el('input-local-folder').click(); }
                } else if (ConeFS.canPickDirectoryHandle()) {
                    window.showDirectoryPicker({ mode: 'read' }).then(function (dirHandle) {
                        return ConeFS.saveDirectoryHandle(dirHandle).then(function () {
                            renderSavedFolders();
                            el('fs-status').textContent = 'Scanning ' + dirHandle.name + '…';
                            return ConeFS.scanDirectoryHandle(dirHandle).then(function (parsed) {
                                applyLoadedLocalResult(parsed, dirHandle.name);
                            });
                        });
                    }).catch(function (err) {
                        if (err && err.name === 'AbortError') {
                            applyLoadedLocalResult({ videos: [], canceled: true }, '');
                        } else {
                            applyLoadedLocalResult({ videos: [], denied: true }, '');
                        }
                    });
                } else {
                    el('input-local-folder').click();
                }
            });
        }

        function triggerScanStorage() {
            appState.lastPermissionAction = 'scanStorage';
            if (ConeFS.isTizenFS()) {
                el('fs-status').textContent = 'Scanning storages…';
                ConeFS.scanTizenStorages(function (found, meta) {
                    appState.localFiles = found;
                    el('fs-status').textContent = found.length
                        ? ('Found ' + found.length + ' videos on ' + meta.storages.join(', '))
                        : 'No mounted USB media found';
                    renderFiles();
                });
                return;
            }
            if (ConeFS.hasNativeBridge()) {
                var status = ConeFS.getNativePermissionStatus();
                if (status.granted) {
                    hidePermissionBanner();
                    el('fs-status').textContent = 'Scanning local video storage…';
                    try { ConeNative.scanDeviceVideos(); } catch (err) {}
                    return;
                }
                showPermissionRationale({
                    title: 'Allow Video Storage Access',
                    desc: 'To automatically find videos saved on this device, ConeTV needs read-only access to your video library. You can also skip this and choose individual folders via Android\'s system picker.',
                    confirmLabel: 'Continue'
                }, function () {
                    try { ConeNative.requestMediaPermission(); } catch (err) {
                        applyLoadedLocalResult({ videos: [], denied: true }, '');
                    }
                });
                return;
            }
            // Browser preview fallback
            triggerPickFolder();
        }

        // Files & USB buttons
        bindListControls('files', 'filesSort', renderFilesList);
        bindListControls('iptv', 'playlistSort', renderPlaylistItems);
        el('btn-scan-usb').addEventListener('click', triggerScanStorage);
        el('btn-pick-files').addEventListener('click', triggerPickFiles);
        el('btn-pick-folder').addEventListener('click', triggerPickFolder);

        function handleSelectedFiles(fileList) {
            var parsed = ConeFS.parseBrowserFiles(fileList);
            if (parsed.videos.length === 0) {
                showAppToast('No supported video files detected');
                return;
            }
            applyLoadedLocalResult(parsed, '');
        }

        el('input-local-files').addEventListener('change', function (e) { handleSelectedFiles(e.target.files); e.target.value = ''; });
        el('input-local-folder').addEventListener('change', function (e) { handleSelectedFiles(e.target.files); e.target.value = ''; });

        el('input-sub-file').addEventListener('change', function (e) {
            var f = e.target.files && e.target.files[0];
            if (!f) return;
            var reader = new FileReader();
            reader.onload = function () {
                appState.externalSubCues = ConeSubtitles.parse(reader.result);
                appState.externalSubName = f.name;
                appState.selectedSub = 0;
                showPlayerToast('Loaded subtitle: ' + f.name);
                if (appState.drawerOpen) renderDrawer();
            };
            reader.readAsText(f);
            e.target.value = '';
        });

        // Network URL & M3U
        function buildUrlItem() {
            var url = (el('stream-url-input').value || '').trim();
            if (!url) { showAppToast('Enter a valid media stream URL'); return null; }
            var title = (el('stream-title-input').value || '').trim() || url.split('/').pop().split('?')[0] || 'Network Stream';
            var fmt = ConeM3U.detectFormat(url);
            return {
                id: 'url_' + Math.abs(url.split('').reduce(function (a, c) { return ((a << 5) - a) + c.charCodeAt(0) | 0; }, 0)).toString(36),
                title: title,
                url: url,
                poster: '',
                format: fmt,
                category: 'Online',
                isLive: fmt === 'HLS',
                engineMode: 'stream'
            };
        }
        el('btn-play-url').addEventListener('click', function () {
            var item = buildUrlItem();
            if (item) openPlayer(item, [item]);
        });
        el('btn-save-url').addEventListener('click', function () {
            var item = buildUrlItem();
            if (!item) return;
            ConeStorage.addCustomMedia(item);
            showAppToast('Saved "' + item.title + '" to Library');
            renderHome();
        });
        el('btn-load-sample-m3u').addEventListener('click', function () {
            el('m3u-name-input').value = 'Showcase IPTV';
            el('m3u-text-input').value = ConeM3U.SAMPLE_M3U;
            showAppToast('Sample M3U loaded — click Import');
        });
        el('btn-parse-m3u').addEventListener('click', function () {
            var raw = el('m3u-text-input').value;
            var items = ConeM3U.parse(raw);
            if (items.length === 0) { showAppToast('No valid stream URLs found in M3U'); return; }
            var name = (el('m3u-name-input').value || '').trim() || 'Imported Playlist';
            var pl = { id: 'pl_' + Date.now(), name: name, items: items };
            ConeStorage.savePlaylist(pl);
            appState.activePlaylistId = pl.id;
            showAppToast('Imported ' + items.length + ' channels');
            switchView('playlists');
        });
        el('btn-load-m3u-file').addEventListener('click', function () { el('input-m3u-file').click(); });
        el('input-m3u-file').addEventListener('change', function (e) {
            var f = e.target.files && e.target.files[0];
            if (!f) return;
            var reader = new FileReader();
            reader.onload = function () {
                el('m3u-name-input').value = f.name.replace(/\.(m3u8?|txt)$/i, '');
                el('m3u-text-input').value = reader.result;
                showAppToast('Loaded ' + f.name + ' — click Import');
            };
            reader.readAsText(f);
            e.target.value = '';
        });

        // Clear history
        el('btn-clear-history').addEventListener('click', function () {
            ConeStorage.clearHistory();
            renderPlaylists();
            renderHome();
            showAppToast('Viewing history cleared');
        });

        // Settings
        el('pref-seek-step').addEventListener('change', function (e) {
            ConeStorage.updatePref('seekStep', parseInt(e.target.value, 10));
            syncSettingsUI();
        });
        el('pref-speed').addEventListener('change', function (e) {
            ConeStorage.updatePref('defaultSpeed', parseFloat(e.target.value));
        });
        el('pref-aspect').addEventListener('change', function (e) {
            ConeStorage.updatePref('defaultAspect', e.target.value);
        });
        el('pref-sub-size').addEventListener('change', function (e) {
            ConeStorage.updatePref('subSize', e.target.value);
            applySubtitleStyles();
        });
        el('pref-sub-color').addEventListener('change', function (e) {
            ConeStorage.updatePref('subColor', e.target.value);
            applySubtitleStyles();
        });
        el('pref-sub-bg').addEventListener('change', function (e) {
            ConeStorage.updatePref('subBg', e.target.value);
            applySubtitleStyles();
        });
        el('pref-autoresume').addEventListener('click', function () {
            ConeStorage.updatePref('autoResume', !ConeStorage.getPrefs().autoResume);
            syncSettingsUI();
        });
        el('pref-hwdecoder').addEventListener('click', function () {
            ConeStorage.updatePref('hwDecoder', !ConeStorage.getPrefs().hwDecoder);
            syncSettingsUI();
        });
        el('btn-reset-settings').addEventListener('click', function () {
            ConeStorage.resetPrefs();
            syncSettingsUI();
            showAppToast('Settings reset to defaults');
        });

        // Player OSD buttons
        el('btn-player-back').addEventListener('click', closePlayer);
        el('btn-error-back').addEventListener('click', closePlayer);
        el('btn-error-preview').addEventListener('click', function () {
            openPlayer(SHOWCASE_LIBRARY[0], SHOWCASE_LIBRARY);
        });
        el('btn-player-fav').addEventListener('click', function () {
            if (!appState.currentItem) return;
            var added = ConeStorage.toggleFavorite(appState.currentItem.id);
            updateFavButton();
            showPlayerToast(added ? 'Saved to Up Next' : 'Removed from Up Next');
        });
        el('btn-player-info').addEventListener('click', toggleInfoHud);
        el('btn-play-pause').addEventListener('click', function (e) {
            e.stopPropagation();
            if (!appState.activeEngine) return;
            var mode = this.getAttribute('data-action');
            if (mode === 'pause') appState.activeEngine.pause();
            else if (mode === 'play') appState.activeEngine.play();
        });
        el('btn-rew').addEventListener('click', function () { seekRelative(-(ConeStorage.getPrefs().seekStep || 10)); });
        el('btn-fwd').addEventListener('click', function () { seekRelative(ConeStorage.getPrefs().seekStep || 10); });
        el('btn-prev').addEventListener('click', playPrev);
        el('btn-next').addEventListener('click', playNext);
        el('btn-mute').addEventListener('click', function () {
            if (!appState.activeEngine) return;
            var m = !appState.activeEngine.isMuted();
            appState.activeEngine.setMuted(m);
            showPlayerToast(m ? 'Muted' : 'Unmuted');
        });
        el('volume-slider').addEventListener('input', function (e) {
            if (!appState.activeEngine) return;
            var v = parseInt(e.target.value, 10) / 100;
            appState.activeEngine.setMuted(v === 0);
            appState.activeEngine.setVolume(v);
        });
        el('btn-speed-quick').addEventListener('click', function () { openDrawer('speed'); });
        el('btn-aspect-quick').addEventListener('click', cycleAspect);
        el('btn-audio-menu').addEventListener('click', function () { openDrawer('audio'); });
        el('btn-sub-menu').addEventListener('click', function () { openDrawer('subs'); });
        el('btn-tools-menu').addEventListener('click', function () { openDrawer('video'); });
        el('btn-close-drawer').addEventListener('click', closeDrawer);
        el('btn-fullscreen').addEventListener('click', function () {
            if (!document.fullscreenElement) {
                el('player-overlay').requestFullscreen && el('player-overlay').requestFullscreen().catch(function () {});
            } else {
                document.exitFullscreen && document.exitFullscreen().catch(function () {});
            }
        });

        document.querySelectorAll('.osd-top, .osd-dock').forEach(function (area) {
            area.addEventListener('click', function (e) { e.stopPropagation(); });
        });

        document.querySelectorAll('.drawer-tab').forEach(function (tabBtn) {
            tabBtn.addEventListener('click', function () {
                openDrawer(tabBtn.getAttribute('data-tab'));
            });
        });

        // Timeline click/hover scrub
        var tBar = el('timeline-bar');
        tBar.addEventListener('click', function (e) {
            e.stopPropagation();
            if (!appState.activeEngine) return;
            var rect = tBar.getBoundingClientRect();
            var ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            var dur = appState.activeEngine.getDuration();
            if (dur > 0) appState.activeEngine.seek(ratio * dur);
        });
        tBar.addEventListener('mousemove', function (e) {
            if (!appState.activeEngine) return;
            var rect = tBar.getBoundingClientRect();
            var ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            var dur = appState.activeEngine.getDuration();
            var tip = el('timeline-tooltip');
            if (dur > 0) {
                tip.style.left = (ratio * 100) + '%';
                tip.textContent = formatTime(ratio * dur);
                tip.classList.remove('hidden');
            }
        });
        tBar.addEventListener('mouseleave', function () {
            el('timeline-tooltip').classList.add('hidden');
        });

        // Clicking or tapping the video screen ONLY shows/hides controls (or closes drawer);
        // it must NEVER pause or resume playback.
        el('video-stage').addEventListener('click', function () {
            if (appState.drawerOpen) { closeDrawer(); return; }
            if (appState.osdVisible) {
                // If a mousemove right before this click just revealed the OSD, keep it visible
                if (Date.now() - appState.osdMouseRevealAt < 400) {
                    appState.osdMouseRevealAt = 0;
                    return;
                }
                hideOsd();
            } else {
                showOsd();
            }
        });
        el('player-overlay').addEventListener('mousemove', function (e) {
            if (!appState.playerOpen) return;
            // Ignore synthetic mousemove generated by touch taps
            if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
            if (!appState.osdVisible) {
                appState.osdMouseRevealAt = Date.now();
                showOsd();
            } else {
                scheduleOsdHide();
            }
        });

        // Drag & Drop anywhere on window
        var dragDepth = 0;
        window.addEventListener('dragenter', function (e) {
            e.preventDefault();
            dragDepth++;
            el('drop-overlay').classList.remove('hidden');
        });
        window.addEventListener('dragleave', function () {
            dragDepth = Math.max(0, dragDepth - 1);
            if (dragDepth === 0) el('drop-overlay').classList.add('hidden');
        });
        window.addEventListener('dragover', function (e) { e.preventDefault(); });
        window.addEventListener('drop', function (e) {
            e.preventDefault();
            dragDepth = 0;
            el('drop-overlay').classList.add('hidden');
            if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
                handleSelectedFiles(e.dataTransfer.files);
                if (appState.localFiles.length > 0 && e.dataTransfer.files[0].type.indexOf('video/') === 0) {
                    openPlayer(appState.localFiles[0], appState.localFiles);
                }
            }
        });

        // Unified Remote Control + Keyboard Handler
        document.addEventListener('keydown', function (e) {
            var action = ConeRemote.mapEvent(e);
            if (!action) return;

            if (action === 'INPUT_ENTER') return;
            e.preventDefault();

            // A tapped text box has native focus but not remote focus yet
            if (e.target.tagName === 'INPUT' && e.target !== appState.focusedEl) setFocus(e.target);

            // Trap D-pad / OK / Back cleanly when permission rationale modal is visible
            if (appState.permissionModalOpen) {
                if (action === 'BACK') {
                    hidePermissionRationale(false);
                } else if (action === 'UP' || action === 'DOWN' || action === 'LEFT' || action === 'RIGHT') {
                    moveSpatialFocus(action);
                } else if (action === 'ENTER' && appState.focusedEl) {
                    appState.focusedEl.click();
                }
                return;
            }

            if (appState.playerOpen) {
                var wasOsdVisible = appState.osdVisible;
                showOsd();
                if (action === 'BACK') {
                    if (appState.drawerOpen) closeDrawer();
                    else if (appState.infoHudOpen) toggleInfoHud();
                    else closePlayer();
                    return;
                }
                if (action === 'PLAY_PAUSE') { if (appState.activeEngine) appState.activeEngine.togglePlay(); return; }
                if (action === 'PLAY') { if (appState.activeEngine) appState.activeEngine.play(); return; }
                if (action === 'PAUSE') { if (appState.activeEngine) appState.activeEngine.pause(); return; }
                if (action === 'STOP') { closePlayer(); return; }
                if (action === 'REWIND') { seekRelative(-(ConeStorage.getPrefs().seekStep || 10)); return; }
                if (action === 'FAST_FORWARD') { seekRelative(ConeStorage.getPrefs().seekStep || 10); return; }
                if (action === 'PREV') { playPrev(); return; }
                if (action === 'NEXT') { playNext(); return; }
                if (action === 'ASPECT' || action === 'RED') { cycleAspect(); return; }
                if (action === 'SUBTITLE' || action === 'GREEN') { cycleSubtitle(); return; }
                if (action === 'AUDIO' || action === 'YELLOW') { cycleAudio(); return; }
                if (action === 'INFO' || action === 'BLUE') { toggleInfoHud(); return; }
                if (action === 'EQUALIZER') { openDrawer('video'); return; }
                if (action === 'SPEED_UP') { cycleSpeed(1); return; }
                if (action === 'SPEED_DOWN') { cycleSpeed(-1); return; }
                if (action === 'MUTE') { el('btn-mute').click(); return; }
                if (action === 'FULLSCREEN') { el('btn-fullscreen').click(); return; }

                // When controls were hidden on Android TV, first DPAD/OK press reveals OSD
                // without clicking a hidden button or interrupting playback.
                if (!wasOsdVisible && (action === 'ENTER' || action === 'UP' || action === 'DOWN' || action === 'LEFT' || action === 'RIGHT')) {
                    if (!appState.focusedEl || !el('player-osd').contains(appState.focusedEl)) {
                        setFocus(el('btn-play-pause'));
                    }
                    return;
                }

                if (action === 'UP' || action === 'DOWN' || action === 'LEFT' || action === 'RIGHT') {
                    moveSpatialFocus(action);
                    return;
                }
                if (action === 'ENTER' && appState.focusedEl) {
                    appState.focusedEl.click();
                    return;
                }
                return;
            }

            // Library / App Navigation Mode
            if (action === 'UP' || action === 'DOWN' || action === 'LEFT' || action === 'RIGHT') {
                moveSpatialFocus(action);
            } else if (action === 'ENTER' && appState.focusedEl) {
                appState.focusedEl.click();
            } else if (action === 'BACK') {
                if (appState.view !== 'home') {
                    switchView('home');
                    setFocus(el('hero-play-btn'));
                } else {
                    ConeRemote.exitApp();
                }
            }
        });
    }

    /* --------------------------------------------------------
       Bootstrap
       -------------------------------------------------------- */
    function init() {
        var hasTizen = ConeEngine.hasTizenAVPlay();
        var hasNative = ConeFS.hasNativeBridge();
        ConeRemote.registerTizenKeys();
        el('env-badge').textContent = hasTizen ? 'Tizen AVPlay' : (hasNative ? 'Android TV' : 'TV Preview');

        updateClock();
        setInterval(updateClock, 15000);

        syncSettingsUI();
        renderHome();
        renderFiles();
        bindUIEvents();

        // Automatically restore remembered SAF folder contents on Android reopen (metadata only)
        if (hasNative && typeof ConeNative.scanSavedFolders === 'function') {
            var saved = ConeFS.getSavedNativeFolders();
            if (saved.some(function (f) { return f.persisted !== false; })) {
                try { ConeNative.scanSavedFolders(''); } catch (err) {}
            }
        }

        // App was launched by "Open with"
        window.__coneOnOpenRequest();

        // Set initial visible remote focus on Play CTA for immediate 10-foot clarity
        setTimeout(function () {
            if (appState.playerOpen) return;
            setFocus(el('hero-play-btn'));
        }, 120);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
