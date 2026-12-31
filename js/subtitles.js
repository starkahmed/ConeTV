/* ============================================================
   ConeTV Player — SRT / WebVTT Subtitle Parser & Renderer
   Supports millisecond sync offset, cue lookup, and styling
   ============================================================ */
(function (global) {
    'use strict';

    function parseTimestamp(str) {
        if (!str) return 0;
        var clean = str.trim().replace(',', '.');
        var parts = clean.split(':');
        if (parts.length === 3) {
            return parseFloat(parts[0]) * 3600 + parseFloat(parts[1]) * 60 + parseFloat(parts[2]);
        }
        if (parts.length === 2) {
            return parseFloat(parts[0]) * 60 + parseFloat(parts[1]);
        }
        return parseFloat(clean) || 0;
    }

    function stripTags(text) {
        return text
            .replace(/\{\\[^}]*\}/g, '')        // strip ASS/SSA override tags like {\an8}
            .replace(/<(?!\/?(i|b|u)\b)[^>]+>/gi, '') // allow basic <i>, <b>, <u>
            .trim();
    }

    function parse(rawText) {
        if (!rawText || typeof rawText !== 'string') return [];
        var normalized = rawText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        var blocks = normalized.split(/\n{2,}/);
        var cues = [];

        for (var i = 0; i < blocks.length; i++) {
            var block = blocks[i].trim();
            if (!block) continue;
            if (/^(WEBVTT|NOTE|STYLE|REGION)\b/i.test(block)) continue;

            var lines = block.split('\n');
            var timeLineIdx = -1;
            for (var j = 0; j < lines.length; j++) {
                if (lines[j].indexOf('-->') !== -1) {
                    timeLineIdx = j;
                    break;
                }
            }
            if (timeLineIdx === -1) continue;

            var timeParts = lines[timeLineIdx].split('-->');
            var start = parseTimestamp(timeParts[0]);
            var endRaw = (timeParts[1] || '').trim().split(/\s+/)[0];
            var end = parseTimestamp(endRaw);
            var text = stripTags(lines.slice(timeLineIdx + 1).join('\n'));

            if (text && end > start) {
                cues.push({ start: start, end: end, text: text });
            }
        }

        cues.sort(function (a, b) { return a.start - b.start; });
        return cues;
    }

    function formatTimeSRT(sec) {
        var s = Math.max(0, sec);
        var h = Math.floor(s / 3600);
        var m = Math.floor((s % 3600) / 60);
        var rem = Math.floor(s % 60);
        var ms = Math.floor((s - Math.floor(s)) * 1000);
        return pad(h, 2) + ':' + pad(m, 2) + ':' + pad(rem, 2) + ',' + pad(ms, 3);
    }

    function pad(n, w) {
        var str = String(n);
        while (str.length < w) str = '0' + str;
        return str;
    }

    function findActiveCue(cues, currentTimeSec, delaySec) {
        if (!cues || cues.length === 0) return null;
        var t = currentTimeSec - (delaySec || 0);
        var low = 0;
        var high = cues.length - 1;
        while (low <= high) {
            var mid = (low + high) >> 1;
            var cue = cues[mid];
            if (t < cue.start) {
                high = mid - 1;
            } else if (t > cue.end) {
                low = mid + 1;
            } else {
                return cue;
            }
        }
        return null;
    }

    // Built-in demo subtitle tracks so users can immediately test subtitle toggling, styling, and sync offset
    var DEMO_TRACKS = {
        en: [
            { start: 0.5, end: 4.5, text: 'Welcome to <b>ConeTV Player</b> — built for Samsung Smart TV.' },
            { start: 5.0, end: 9.8, text: 'Powered by native <i>Tizen AVPlay</i> on TV and HTML5 in the browser.' },
            { start: 10.4, end: 15.2, text: 'Press <b>Enter</b> or move the D-pad to summon playback controls.' },
            { start: 16.0, end: 21.0, text: 'Try switching subtitle size, color, or sync offset from the CC menu.' },
            { start: 22.0, end: 27.5, text: 'Cycle aspect ratios, adjust playback speed, or tune the video equalizer.' },
            { start: 28.5, end: 34.0, text: 'Open the <b>Network</b> tab to load HLS streams, MP4 URLs, or M3U playlists.' },
            { start: 35.0, end: 41.0, text: 'Load your own local video and .srt subtitle files directly from USB or disk.' },
            { start: 42.0, end: 48.0, text: 'Use <b>A-B Loop</b> to repeat any scene cleanly while reviewing footage.' },
            { start: 49.0, end: 55.5, text: 'ConeTV remembers your exact playback position so you can resume anytime.' },
            { start: 56.5, end: 64.0, text: 'Designed with crisp 10-foot contrast for comfortable living-room viewing.' },
            { start: 65.0, end: 72.0, text: 'Press <b>I</b> or select Info to inspect live codec, resolution, and buffer telemetry.' }
        ],
        es: [
            { start: 0.5, end: 4.5, text: 'Bienvenido a <b>ConeTV Player</b> para Samsung Smart TV.' },
            { start: 5.0, end: 9.8, text: 'Impulsado por <i>Tizen AVPlay</i> en TV y HTML5 en el navegador.' },
            { start: 10.4, end: 15.2, text: 'Pulsa <b>Enter</b> o usa el mando para mostrar los controles.' },
            { start: 16.0, end: 21.0, text: 'Prueba a cambiar tamaño, color y sincronización en el menú CC.' },
            { start: 22.0, end: 27.5, text: 'Ajusta la relación de aspecto, velocidad o ecualizador de vídeo.' },
            { start: 28.5, end: 34.0, text: 'Abre <b>Network</b> para reproducir HLS, MP4 o listas IPTV M3U.' }
        ],
        hi: [
            { start: 0.5, end: 4.5, text: 'सैमसंग स्मार्ट टीवी के लिए <b>ConeTV Player</b> में आपका स्वागत है।' },
            { start: 5.0, end: 9.8, text: 'टीवी पर <i>Tizen AVPlay</i> और ब्राउज़र में HTML5 द्वारा संचालित।' },
            { start: 10.4, end: 15.2, text: 'कंट्रोल देखने के लिए <b>Enter</b> दबाएँ या रिमोट डी-पैड चलाएँ।' },
            { start: 16.0, end: 21.0, text: 'CC मेनू से सबटाइटल साइज़, रंग और सिंक ऑफ़सेट बदलें।' },
            { start: 22.0, end: 27.5, text: 'आस्पेक्ट रेशियो, स्पीड और वीडियो इक्वलाइज़र तुरंत एडजस्ट करें।' }
        ]
    };

    global.ConeSubtitles = {
        parse: parse,
        findActiveCue: findActiveCue,
        formatTimeSRT: formatTimeSRT,
        getDemoCues: function (lang) {
            return DEMO_TRACKS[lang] ? DEMO_TRACKS[lang].slice() : DEMO_TRACKS.en.slice();
        }
    };
})(window);
