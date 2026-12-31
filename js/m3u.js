/* ============================================================
   ConeTV Player — M3U / M3U8 IPTV Playlist Parser
   Parses #EXTM3U / #EXTINF entries with tvg-logo & group-title
   ============================================================ */
(function (global) {
    'use strict';

    function parseAttr(line, attrName) {
        var re = new RegExp(attrName + '="([^"]*)"', 'i');
        var m = line.match(re);
        return m ? m[1].trim() : '';
    }

    function hashId(str) {
        var h = 0;
        for (var i = 0; i < str.length; i++) {
            h = ((h << 5) - h) + str.charCodeAt(i);
            h |= 0;
        }
        return 'm3u_' + Math.abs(h).toString(36);
    }

    function parse(text) {
        if (!text || typeof text !== 'string') return [];
        var lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
        var items = [];
        var current = null;

        for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();
            if (!line) continue;

            if (line.indexOf('#EXTINF:') === 0) {
                var commaIdx = line.lastIndexOf(',');
                var title = commaIdx !== -1 ? line.slice(commaIdx + 1).trim() : 'Untitled Channel';
                var group = parseAttr(line, 'group-title') || 'IPTV';
                var logo = parseAttr(line, 'tvg-logo') || '';
                var durMatch = line.match(/^#EXTINF:(-?\d+)/);
                var dur = durMatch ? parseInt(durMatch[1], 10) : -1;
                current = {
                    title: title,
                    group: group,
                    logo: logo,
                    isLive: dur === -1
                };
            } else if (line.charAt(0) === '#') {
                // Ignore other directives (#EXTM3U, #EXTVLCOPT, etc.)
                continue;
            } else if (/^(https?|rtsp|rtmp|udp|file):\/\//i.test(line)) {
                var meta = current || { title: line.split('/').pop() || 'Stream', group: 'Stream', logo: '', isLive: false };
                var ext = detectFormat(line);
                items.push({
                    id: hashId(line),
                    title: meta.title,
                    category: meta.group,
                    url: line,
                    poster: meta.logo || 'assets/poster_space.jpg',
                    format: ext,
                    isLive: meta.isLive || ext === 'HLS',
                    duration: meta.isLive ? 0 : 0,
                    engineMode: 'stream'
                });
                current = null;
            }
        }
        return items;
    }

    function detectFormat(url) {
        var lower = (url || '').toLowerCase().split('?')[0];
        if (lower.endsWith('.m3u8')) return 'HLS';
        if (lower.endsWith('.mpd')) return 'DASH';
        if (lower.endsWith('.mkv')) return 'MKV';
        if (lower.endsWith('.mp4')) return 'MP4';
        if (lower.endsWith('.webm')) return 'WEBM';
        if (lower.endsWith('.avi')) return 'AVI';
        if (lower.endsWith('.mov')) return 'MOV';
        if (lower.endsWith('.ts')) return 'MPEG-TS';
        if (lower.indexOf('rtsp://') === 0) return 'RTSP';
        return 'STREAM';
    }

    var SAMPLE_M3U = [
        '#EXTM3U',
        '#EXTINF:-1 tvg-logo="assets/poster_ocean.jpg" group-title="4K Nature",Coastal Horizon Live',
        'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
        '#EXTINF:-1 tvg-logo="assets/poster_space.jpg" group-title="Sci-Fi",Tears of Steel (HLS Demo)',
        'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
        '#EXTINF:-1 tvg-logo="assets/poster_mountains.jpg" group-title="Cinema",Sintel Open Movie (MP4)',
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
        '#EXTINF:-1 tvg-logo="assets/poster_desert.jpg" group-title="Cinema",Big Buck Bunny (MP4)',
        'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'
    ].join('\n');

    global.ConeM3U = {
        parse: parse,
        detectFormat: detectFormat,
        SAMPLE_M3U: SAMPLE_M3U
    };
})(window);
