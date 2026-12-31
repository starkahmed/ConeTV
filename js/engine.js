/* ============================================================
   ConeTV Player — Dual-Engine Playback Core
   1. TizenAVPlayEngine  — Native Samsung Smart TV webapis.avplay
   2. HTML5Engine        — Browser MP4/WebM/Local/HLS (.m3u8)
   3. CinemaDemoEngine   — Built-in animated Canvas cinema demo
      so every built-in title plays smoothly offline too
   ============================================================ */
(function (global) {
    'use strict';

    function hasTizenAVPlay() {
        return typeof global.webapis !== 'undefined' && typeof global.webapis.avplay !== 'undefined';
    }

    function noop() {}

    function createEmitter() {
        var listeners = {};
        return {
            on: function (evt, fn) {
                (listeners[evt] = listeners[evt] || []).push(fn);
            },
            emit: function (evt, data) {
                var list = listeners[evt];
                if (!list) return;
                for (var i = 0; i < list.length; i++) {
                    list[i](data);
                }
            }
        };
    }

    /* --------------------------------------------------------
       1. Tizen AVPlay Engine (Samsung Smart TV Hardware Core)
       -------------------------------------------------------- */
    function createTizenAVPlayEngine() {
        var emitter = createEmitter();
        var avplay = global.webapis.avplay;
        var state = 'IDLE';
        var speed = 1;
        var currentAspect = 'contain';
        var volume = 1;
        var muted = false;
        var cachedDuration = 0;
        var cachedTime = 0;

        function applyDisplayMethod(mode) {
            currentAspect = mode;
            try {
                if (mode === 'cover') {
                    avplay.setDisplayMethod('PLAYER_DISPLAY_MODE_AUTO_ASPECT_RATIO');
                } else if (mode === 'fill') {
                    avplay.setDisplayMethod('PLAYER_DISPLAY_MODE_FULL_SCREEN');
                } else if (mode === '16:9') {
                    avplay.setDisplayMethod('PLAYER_DISPLAY_MODE_FULL_SCREEN');
                } else if (mode === '4:3') {
                    avplay.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX');
                } else {
                    avplay.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX');
                }
            } catch (err) { /* ignore */ }
        }

        return {
            name: 'Tizen AVPlay (Hardware)',
            on: emitter.on,
            load: function (item, startTime) {
                try {
                    try { avplay.stop(); } catch (e) {}
                    try { avplay.close(); } catch (e) {}

                    state = 'LOADING';
                    emitter.emit('buffering', true);
                    avplay.open(item.url);
                    avplay.setDisplayRect(0, 0, window.innerWidth || 1920, window.innerHeight || 1080);
                    applyDisplayMethod(currentAspect);

                    avplay.setListener({
                        onbufferingstart: function () { emitter.emit('buffering', true); },
                        onbufferingcomplete: function () { emitter.emit('buffering', false); },
                        oncurrentplaytime: function (ms) {
                            cachedTime = ms / 1000;
                            emitter.emit('timeupdate', { currentTime: cachedTime, duration: cachedDuration });
                        },
                        onsubtitlechange: function (duration, text) {
                            emitter.emit('nativesubtitle', text || '');
                        },
                        onstreamcompleted: function () {
                            state = 'ENDED';
                            emitter.emit('ended');
                        },
                        onerror: function (err) {
                            state = 'ERROR';
                            emitter.emit('buffering', false);
                            emitter.emit('error', 'AVPlay error: ' + err);
                        }
                    });

                    if (item.subtitlePath) {
                        try { avplay.setExternalSubtitlePath(item.subtitlePath); } catch (e) {}
                    }

                    avplay.prepareAsync(function () {
                        cachedDuration = (avplay.getDuration() || 0) / 1000;
                        if (startTime && startTime > 2) {
                            try { avplay.seekTo(Math.floor(startTime * 1000)); } catch (e) {}
                        }
                        avplay.play();
                        state = 'PLAYING';
                        emitter.emit('buffering', false);
                        emitter.emit('ready', { duration: cachedDuration, tracks: this.getTracks() });
                        emitter.emit('state', state);
                    }.bind(this), function (err) {
                        state = 'ERROR';
                        emitter.emit('buffering', false);
                        emitter.emit('error', 'Failed to prepare stream: ' + err);
                    });
                } catch (err) {
                    state = 'ERROR';
                    emitter.emit('buffering', false);
                    emitter.emit('error', err.message || String(err));
                }
            },
            play: function () {
                try { avplay.play(); state = 'PLAYING'; emitter.emit('state', state); } catch (e) {}
            },
            pause: function () {
                try { avplay.pause(); state = 'PAUSED'; emitter.emit('state', state); } catch (e) {}
            },
            togglePlay: function () {
                if (state === 'PLAYING') this.pause(); else this.play();
            },
            stop: function () {
                try { avplay.stop(); avplay.close(); } catch (e) {}
                state = 'IDLE';
                emitter.emit('state', state);
            },
            seek: function (sec) {
                var target = Math.max(0, Math.min(cachedDuration || sec, sec));
                try {
                    avplay.seekTo(Math.floor(target * 1000));
                    cachedTime = target;
                    emitter.emit('timeupdate', { currentTime: cachedTime, duration: cachedDuration });
                } catch (e) {}
            },
            setSpeed: function (rate) {
                speed = rate;
                try { avplay.setSpeed(rate); } catch (e) {}
                emitter.emit('speed', rate);
            },
            getSpeed: function () { return speed; },
            setVolume: function (v) { volume = v; },
            getVolume: function () { return volume; },
            setMuted: function (m) { muted = m; },
            isMuted: function () { return muted; },
            setAspect: applyDisplayMethod,
            setEqualizer: noop,
            getCurrentTime: function () { return cachedTime; },
            getDuration: function () { return cachedDuration; },
            getState: function () { return state; },
            setExternalSubtitle: function (path) {
                try { avplay.setExternalSubtitlePath(path); } catch (e) {}
            },
            getTracks: function () {
                var audio = [];
                var subs = [];
                try {
                    var info = avplay.getTotalTrackInfo() || [];
                    info.forEach(function (t) {
                        var extra = {};
                        try { extra = JSON.parse(t.extra_info || '{}'); } catch (e) {}
                        if (t.type === 'AUDIO') {
                            audio.push({
                                index: t.index,
                                label: (extra.language || 'Track ' + (audio.length + 1)).toUpperCase() + (extra.channels ? ' · ' + extra.channels + 'ch' : ''),
                                codec: extra.fourCC || 'AAC',
                                channels: extra.channels || '2.0'
                            });
                        } else if (t.type === 'TEXT') {
                            subs.push({
                                index: t.index,
                                label: (extra.track_lang || 'Subtitle ' + (subs.length + 1)).toUpperCase(),
                                lang: extra.track_lang || 'und'
                            });
                        }
                    });
                } catch (e) {}
                return { audio: audio, subtitles: subs };
            },
            selectAudioTrack: function (index) {
                try { avplay.setSelectTrack('AUDIO', index); } catch (e) {}
            },
            selectSubtitleTrack: function (index) {
                try {
                    if (index === -1) avplay.setSilentSubtitle(true);
                    else {
                        avplay.setSilentSubtitle(false);
                        avplay.setSelectTrack('TEXT', index);
                    }
                } catch (e) {}
            },
            getMediaInfo: function () {
                var w = 1920, h = 1080, codec = 'H.264 / HEVC';
                try {
                    var streamInfo = avplay.getCurrentStreamInfo() || [];
                    streamInfo.forEach(function (s) {
                        if (s.type === 'VIDEO') {
                            var extra = JSON.parse(s.extra_info || '{}');
                            w = extra.Width || w;
                            h = extra.Height || h;
                            codec = extra.fourCC || codec;
                        }
                    });
                } catch (e) {}
                return {
                    engine: 'Tizen AVPlay (Hardware)',
                    resolution: w + ' × ' + h,
                    videoCodec: codec,
                    audioCodec: 'AC3 / AAC',
                    decoder: 'Hardware Surface',
                    fps: '24 / 60 fps'
                };
            }
        };
    }

    /* --------------------------------------------------------
       2. HTML5 Video Engine (Browser MP4, WebM, Local, HLS)
       -------------------------------------------------------- */
    function createHTML5Engine(videoEl) {
        var emitter = createEmitter();
        var state = 'IDLE';
        var hlsInstance = null;
        var currentItem = null;
        var currentAspect = 'contain';

        function applyVisuals(aspect, eq) {
            if (aspect) currentAspect = aspect;
            videoEl.style.objectFit = 'contain';
            videoEl.style.transform = '';
            videoEl.style.width = '100%';
            videoEl.style.height = '100%';

            if (currentAspect === 'cover') {
                videoEl.style.objectFit = 'cover';
            } else if (currentAspect === 'fill') {
                videoEl.style.objectFit = 'fill';
            } else if (currentAspect === '16:9') {
                videoEl.style.objectFit = 'contain';
                videoEl.style.transform = 'scale(1.0)';
            } else if (currentAspect === '4:3') {
                videoEl.style.objectFit = 'fill';
                videoEl.style.width = '75%';
                videoEl.style.height = '100%';
            } else if (currentAspect === '2.35:1') {
                videoEl.style.objectFit = 'cover';
                videoEl.style.height = '76%';
            } else if (currentAspect === 'zoom') {
                videoEl.style.objectFit = 'cover';
                videoEl.style.transform = 'scale(1.18)';
            }

            if (eq) {
                videoEl.style.filter =
                    'brightness(' + (eq.brightness / 100) + ') ' +
                    'contrast(' + (eq.contrast / 100) + ') ' +
                    'saturate(' + (eq.saturation / 100) + ')';
            }
        }

        function cleanupHls() {
            if (hlsInstance) {
                try { hlsInstance.destroy(); } catch (e) {}
                hlsInstance = null;
            }
        }

        videoEl.addEventListener('waiting', function () { emitter.emit('buffering', true); });
        videoEl.addEventListener('playing', function () {
            state = 'PLAYING';
            emitter.emit('buffering', false);
            emitter.emit('state', state);
        });
        videoEl.addEventListener('pause', function () {
            if (state !== 'IDLE' && state !== 'ENDED') {
                state = 'PAUSED';
                emitter.emit('state', state);
            }
        });
        videoEl.addEventListener('ended', function () {
            state = 'ENDED';
            emitter.emit('ended');
        });
        videoEl.addEventListener('timeupdate', function () {
            emitter.emit('timeupdate', {
                currentTime: videoEl.currentTime || 0,
                duration: isFinite(videoEl.duration) ? videoEl.duration : 0,
                buffered: getBufferedEnd()
            });
        });
        videoEl.addEventListener('error', function () {
            if (state === 'IDLE') return;
            state = 'ERROR';
            emitter.emit('buffering', false);
            var err = videoEl.error;
            var msg = 'Unable to decode this stream in browser.';
            if (err && err.code === 2) msg = 'Network error while fetching stream (check URL or CORS).';
            else if (err && err.code === 3) msg = 'Media decode error (unsupported codec in browser — works via AVPlay on Samsung TV).';
            else if (err && err.code === 4) msg = 'Stream format not supported by browser. Use Samsung TV AVPlay for MKV/AVI/RTSP.';
            emitter.emit('error', msg);
        });

        function getBufferedEnd() {
            try {
                if (videoEl.buffered && videoEl.buffered.length > 0) {
                    return videoEl.buffered.end(videoEl.buffered.length - 1);
                }
            } catch (e) {}
            return 0;
        }

        var api = {
            name: 'HTML5 Video Engine',
            on: emitter.on,
            load: function (item, startTime) {
                currentItem = item;
                cleanupHls();
                state = 'LOADING';
                emitter.emit('buffering', true);
                videoEl.style.display = 'block';
                videoEl.poster = (item.poster && item.poster.indexOf('default_video_placeholder.svg') === -1) ? item.poster : '';

                var url = item.url || '';
                var isHls = /\.m3u8(\?|$)/i.test(url) || (item.format === 'HLS');

                function onMeta() {
                    videoEl.removeEventListener('loadedmetadata', onMeta);
                    if (startTime && startTime > 2 && isFinite(videoEl.duration) && startTime < videoEl.duration - 2) {
                        videoEl.currentTime = startTime;
                    }
                    var p = videoEl.play();
                    if (p && p.catch) {
                        p.catch(function () {
                            state = 'PAUSED';
                            emitter.emit('buffering', false);
                            emitter.emit('state', state);
                        });
                    }
                    emitter.emit('ready', {
                        duration: isFinite(videoEl.duration) ? videoEl.duration : 0,
                        tracks: api.getTracks()
                    });
                }

                videoEl.addEventListener('loadedmetadata', onMeta);

                if (isHls && global.Hls && global.Hls.isSupported()) {
                    hlsInstance = new global.Hls({ enableWorker: true });
                    hlsInstance.loadSource(url);
                    hlsInstance.attachMedia(videoEl);
                    hlsInstance.on(global.Hls.Events.MANIFEST_PARSED, function () {
                        var p = videoEl.play();
                        if (p && p.catch) p.catch(noop);
                    });
                    hlsInstance.on(global.Hls.Events.ERROR, function (_, data) {
                        if (data && data.fatal) {
                            state = 'ERROR';
                            emitter.emit('buffering', false);
                            emitter.emit('error', 'HLS stream error: ' + (data.details || data.type));
                        }
                    });
                } else {
                    videoEl.src = url;
                    videoEl.load();
                }
            },
            play: function () {
                var p = videoEl.play();
                if (p && p.catch) p.catch(noop);
            },
            pause: function () { videoEl.pause(); },
            togglePlay: function () {
                if (videoEl.paused) this.play(); else this.pause();
            },
            stop: function () {
                state = 'IDLE';
                cleanupHls();
                try {
                    videoEl.pause();
                    videoEl.removeAttribute('src');
                    videoEl.load();
                } catch (e) {}
                videoEl.style.display = 'none';
                emitter.emit('state', state);
            },
            seek: function (sec) {
                if (isFinite(videoEl.duration)) {
                    videoEl.currentTime = Math.max(0, Math.min(videoEl.duration, sec));
                }
            },
            setSpeed: function (rate) {
                videoEl.playbackRate = rate;
                emitter.emit('speed', rate);
            },
            getSpeed: function () { return videoEl.playbackRate || 1; },
            setVolume: function (v) { videoEl.volume = Math.max(0, Math.min(1, v)); },
            getVolume: function () { return videoEl.volume; },
            setMuted: function (m) { videoEl.muted = !!m; },
            isMuted: function () { return videoEl.muted; },
            setAspect: function (mode) { applyVisuals(mode, null); },
            setEqualizer: function (eq) { applyVisuals(null, eq); },
            getCurrentTime: function () { return videoEl.currentTime || 0; },
            getDuration: function () { return isFinite(videoEl.duration) ? videoEl.duration : 0; },
            getState: function () { return state; },
            getTracks: function () {
                var audio = [];
                try {
                    if (videoEl.audioTracks && videoEl.audioTracks.length) {
                        for (var i = 0; i < videoEl.audioTracks.length; i++) {
                            var t = videoEl.audioTracks[i];
                            audio.push({ index: i, label: t.label || t.language || ('Track ' + (i + 1)), codec: 'Native' });
                        }
                    }
                } catch (e) {}
                if (audio.length === 0) {
                    audio.push({ index: 0, label: 'Default Audio · Stereo', codec: 'AAC / MP4' });
                }
                return { audio: audio, subtitles: [] };
            },
            selectAudioTrack: function (index) {
                try {
                    if (videoEl.audioTracks) {
                        for (var i = 0; i < videoEl.audioTracks.length; i++) {
                            videoEl.audioTracks[i].enabled = (i === index);
                        }
                    }
                } catch (e) {}
            },
            selectSubtitleTrack: noop,
            getMediaInfo: function () {
                var w = videoEl.videoWidth || 0;
                var h = videoEl.videoHeight || 0;
                return {
                    engine: hlsInstance ? 'HTML5 + HLS.js' : 'HTML5 Video Engine',
                    resolution: w && h ? (w + ' × ' + h) : 'Adaptive',
                    videoCodec: (currentItem && currentItem.format) || 'H.264 / MP4',
                    audioCodec: 'AAC · 48 kHz',
                    decoder: 'Browser GPU Compositor',
                    fps: 'Auto'
                };
            }
        };
        return api;
    }

    /* --------------------------------------------------------
       3. Cinema Demo Engine (Offline Animated Canvas Showcase)
       Smooth Ken Burns cinema motion using real poster frames
       -------------------------------------------------------- */
    function createCinemaDemoEngine(canvasEl) {
        var emitter = createEmitter();
        var ctx = canvasEl.getContext('2d');
        var state = 'IDLE';
        var currentItem = null;
        var currentTime = 0;
        var duration = 180;
        var speed = 1;
        var volume = 0.85;
        var muted = false;
        var rafId = null;
        var lastTs = 0;
        var img = new Image();
        var imgReady = false;
        var currentAspect = 'contain';
        var currentEq = { brightness: 100, contrast: 100, saturation: 100 };

        // Subtle atmospheric cinema particles
        var motes = [];
        for (var i = 0; i < 28; i++) {
            motes.push({
                x: Math.random(),
                y: Math.random(),
                r: 0.6 + Math.random() * 1.6,
                vx: (Math.random() - 0.5) * 0.008,
                vy: -0.004 - Math.random() * 0.009,
                a: 0.08 + Math.random() * 0.22
            });
        }

        function resize() {
            var dpr = Math.min(window.devicePixelRatio || 1, 2);
            var w = canvasEl.clientWidth || window.innerWidth || 1280;
            var h = canvasEl.clientHeight || window.innerHeight || 720;
            if (canvasEl.width !== Math.floor(w * dpr) || canvasEl.height !== Math.floor(h * dpr)) {
                canvasEl.width = Math.floor(w * dpr);
                canvasEl.height = Math.floor(h * dpr);
            }
        }

        function drawFrame() {
            resize();
            var w = canvasEl.width;
            var h = canvasEl.height;
            ctx.save();
            ctx.fillStyle = '#050607';
            ctx.fillRect(0, 0, w, h);

            // Calculate viewport rect for aspect ratio modes
            var vx = 0, vy = 0, vw = w, vh = h;
            if (currentAspect === '4:3') {
                vw = h * (4 / 3);
                vx = (w - vw) / 2;
            } else if (currentAspect === '2.35:1') {
                vh = w / 2.35;
                vy = (h - vh) / 2;
            } else if (currentAspect === '16:9') {
                vh = w / (16 / 9);
                if (vh > h) { vh = h; vw = h * (16 / 9); }
                vx = (w - vw) / 2;
                vy = (h - vh) / 2;
            }

            ctx.beginPath();
            ctx.rect(vx, vy, vw, vh);
            ctx.clip();

            if (imgReady && img.naturalWidth > 0) {
                var progress = (currentTime % 45) / 45;
                var smooth = 0.5 - 0.5 * Math.cos(progress * Math.PI * 2);
                var kbZoom = (currentAspect === 'zoom' ? 1.24 : 1.04) + smooth * 0.08;
                var panX = (Math.sin(currentTime * 0.08) * 0.03) * vw;
                var panY = (Math.cos(currentTime * 0.06) * 0.02) * vh;

                var imgRatio = img.naturalWidth / img.naturalHeight;
                var viewRatio = vw / vh;
                var dw, dh;
                if (currentAspect === 'fill') {
                    dw = vw * (1.03 + smooth * 0.04);
                    dh = vh * (1.03 + smooth * 0.04);
                } else if (imgRatio > viewRatio) {
                    dh = vh * kbZoom;
                    dw = dh * imgRatio;
                } else {
                    dw = vw * kbZoom;
                    dh = dw / imgRatio;
                }
                ctx.drawImage(img, vx + (vw - dw) / 2 + panX, vy + (vh - dh) / 2 + panY, dw, dh);
            } else {
                var grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 50, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
                grad.addColorStop(0, '#26211c');
                grad.addColorStop(1, '#090a0c');
                ctx.fillStyle = grad;
                ctx.fillRect(vx, vy, vw, vh);
            }

            // Subtle cinema vignette
            var vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(vw, vh) * 0.35, w / 2, h / 2, Math.max(vw, vh) * 0.78);
            vig.addColorStop(0, 'rgba(0,0,0,0)');
            vig.addColorStop(1, 'rgba(0,0,0,0.42)');
            ctx.fillStyle = vig;
            ctx.fillRect(vx, vy, vw, vh);

            // Drifting atmospheric dust motes (gives genuine motion cue)
            ctx.fillStyle = '#fff5e6';
            for (var i = 0; i < motes.length; i++) {
                var m = motes[i];
                var px = ((m.x + currentTime * m.vx) % 1 + 1) % 1;
                var py = ((m.y + currentTime * m.vy) % 1 + 1) % 1;
                ctx.globalAlpha = m.a;
                ctx.beginPath();
                ctx.arc(vx + px * vw, vy + py * vh, m.r * (w / 1280), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;

            ctx.restore();

            // Apply equalizer filter via CSS for crisp GPU performance
            canvasEl.style.filter =
                'brightness(' + (currentEq.brightness / 100) + ') ' +
                'contrast(' + (currentEq.contrast / 100) + ') ' +
                'saturate(' + (currentEq.saturation / 100) + ')';
        }

        function tick(ts) {
            if (state === 'IDLE') return;
            if (!lastTs) lastTs = ts;
            var dt = Math.min(0.1, (ts - lastTs) / 1000);
            lastTs = ts;

            if (state === 'PLAYING') {
                currentTime += dt * speed;
                if (currentTime >= duration) {
                    currentTime = duration;
                    state = 'ENDED';
                    drawFrame();
                    emitter.emit('timeupdate', { currentTime: currentTime, duration: duration, buffered: duration });
                    emitter.emit('ended');
                    return;
                }
                emitter.emit('timeupdate', {
                    currentTime: currentTime,
                    duration: duration,
                    buffered: Math.min(duration, currentTime + 25)
                });
            }
            drawFrame();
            rafId = requestAnimationFrame(tick);
        }

        return {
            name: 'Cinema Preview Engine (Offline-Ready)',
            on: emitter.on,
            load: function (item, startTime) {
                currentItem = item;
                duration = item.duration || 180;
                currentTime = (startTime && startTime > 2 && startTime < duration - 2) ? startTime : 0;
                imgReady = false;
                canvasEl.style.display = 'block';
                emitter.emit('buffering', true);

                img = new Image();
                img.onload = function () { imgReady = true; drawFrame(); };
                img.src = item.poster || 'assets/poster_ocean.jpg';

                setTimeout(function () {
                    if (state === 'IDLE') return;
                    emitter.emit('buffering', false);
                    emitter.emit('ready', { duration: duration, tracks: this.getTracks() });
                    state = 'PLAYING';
                    emitter.emit('state', state);
                }.bind(this), 180);

                state = 'LOADING';
                lastTs = 0;
                if (rafId) cancelAnimationFrame(rafId);
                rafId = requestAnimationFrame(tick);
            },
            play: function () {
                if (state === 'ENDED') currentTime = 0;
                state = 'PLAYING';
                lastTs = 0;
                emitter.emit('state', state);
                if (rafId) cancelAnimationFrame(rafId);
                rafId = requestAnimationFrame(tick);
            },
            pause: function () {
                state = 'PAUSED';
                emitter.emit('state', state);
            },
            togglePlay: function () {
                if (state === 'PLAYING') this.pause(); else this.play();
            },
            stop: function () {
                state = 'IDLE';
                if (rafId) cancelAnimationFrame(rafId);
                rafId = null;
                canvasEl.style.display = 'none';
                emitter.emit('state', state);
            },
            seek: function (sec) {
                currentTime = Math.max(0, Math.min(duration, sec));
                drawFrame();
                emitter.emit('timeupdate', {
                    currentTime: currentTime,
                    duration: duration,
                    buffered: Math.min(duration, currentTime + 25)
                });
            },
            setSpeed: function (rate) {
                speed = rate;
                emitter.emit('speed', rate);
            },
            getSpeed: function () { return speed; },
            setVolume: function (v) { volume = Math.max(0, Math.min(1, v)); },
            getVolume: function () { return volume; },
            setMuted: function (m) { muted = !!m; },
            isMuted: function () { return muted; },
            setAspect: function (mode) { currentAspect = mode; drawFrame(); },
            setEqualizer: function (eq) { currentEq = Object.assign({}, currentEq, eq); drawFrame(); },
            getCurrentTime: function () { return currentTime; },
            getDuration: function () { return duration; },
            getState: function () { return state; },
            getTracks: function () {
                return {
                    audio: (currentItem && currentItem.audioTracks) || [
                        { index: 0, label: 'English · Dolby Digital 5.1', codec: 'E-AC3 · 640 kbps' },
                        { index: 1, label: 'Hindi · Stereo 2.0', codec: 'AAC · 192 kbps' },
                        { index: 2, label: 'Spanish · Surround 5.1', codec: 'AC3 · 448 kbps' },
                        { index: 3, label: 'Director Commentary · 2.0', codec: 'AAC · 128 kbps' }
                    ],
                    subtitles: [
                        { index: 0, label: 'English [SRT]', lang: 'en' },
                        { index: 1, label: 'Spanish [VTT]', lang: 'es' },
                        { index: 2, label: 'Hindi [SRT]', lang: 'hi' }
                    ]
                };
            },
            selectAudioTrack: noop,
            selectSubtitleTrack: noop,
            getMediaInfo: function () {
                return {
                    engine: 'Cinema Preview (Offline Demo)',
                    resolution: (currentItem && currentItem.resolution) || '3840 × 2160 (4K UHD)',
                    videoCodec: (currentItem && currentItem.codec) || 'HEVC / H.265 Main10',
                    audioCodec: 'E-AC3 · 5.1 · 48 kHz',
                    decoder: 'Canvas 2D GPU / Tizen AVPlay Ready',
                    fps: '24.000 fps'
                };
            }
        };
    }

    global.ConeEngine = {
        hasTizenAVPlay: hasTizenAVPlay,
        createTizenAVPlayEngine: createTizenAVPlayEngine,
        createHTML5Engine: createHTML5Engine,
        createCinemaDemoEngine: createCinemaDemoEngine
    };
})(window);
