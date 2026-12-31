/* ============================================================
   ConeTV Player — Samsung Smart TV Remote & Keyboard Handler
   Registers Tizen hardware keys and maps desktop shortcuts
   ============================================================ */
(function (global) {
    'use strict';

    var TIZEN_KEYS = [
        'MediaPlayPause',
        'MediaPlay',
        'MediaPause',
        'MediaStop',
        'MediaRewind',
        'MediaFastForward',
        'MediaTrackPrevious',
        'MediaTrackNext',
        'ColorF0Red',
        'ColorF1Green',
        'ColorF2Yellow',
        'ColorF3Blue',
        'Info',
        'Caption',
        '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'
    ];

    function registerTizenKeys() {
        if (typeof global.tizen === 'undefined' || !global.tizen.tvinputdevice) {
            return false;
        }
        var registered = 0;
        TIZEN_KEYS.forEach(function (name) {
            try {
                global.tizen.tvinputdevice.registerKey(name);
                registered++;
            } catch (err) {
                /* Key unsupported on this TV model */
            }
        });
        return registered > 0;
    }

    function mapEvent(e) {
        var code = e.keyCode || e.which;
        var key = e.key || '';

        // Skip navigation mapping when typing inside inputs/textareas
        var tag = e.target && e.target.tagName ? e.target.tagName.toLowerCase() : '';
        var isTyping = tag === 'input' || tag === 'textarea' || tag === 'select';
        if (isTyping) {
            if (code === 10009 || code === 27) return 'BACK';
            if (code === 13 && tag === 'input') return 'INPUT_ENTER';
            // Let a TV remote move out of single-line text boxes
            if (tag === 'input' && (key === 'ArrowUp' || code === 38 || code === 19)) return 'UP';
            if (tag === 'input' && (key === 'ArrowDown' || code === 40 || code === 20)) return 'DOWN';
            return null;
        }

        // Samsung TV Return key (10009), Android TV Back (4), browser Escape
        if (code === 10009 || code === 27 || code === 4 || key === 'Escape' || key === 'GoBack') return 'BACK';
        if (code === 8 && !isTyping) return 'BACK'; // Backspace in browser

        // D-pad (check e.key before numeric codes because Android DPAD_UP is keyCode 19,
        // which collides with Samsung Tizen MediaPause keyCode 19)
        if (key === 'ArrowLeft' || code === 37) return 'LEFT';
        if (key === 'ArrowUp' || code === 38) return 'UP';
        if (key === 'ArrowRight' || code === 39) return 'RIGHT';
        if (key === 'ArrowDown' || code === 40) return 'DOWN';
        if (key === 'Enter' || code === 13 || code === 23) return 'ENTER';

        // Standard Media Keys (W3C e.key + Samsung Tizen + Android TV)
        if (key === 'MediaPlayPause' || code === 10252 || code === 85) return 'PLAY_PAUSE';
        if (key === 'MediaPlay' || code === 415 || code === 126) return 'PLAY';
        if (key === 'MediaPause' || code === 127 || (code === 19 && typeof global.tizen !== 'undefined')) return 'PAUSE';
        if (key === 'MediaStop' || code === 413 || code === 86) return 'STOP';
        if (key === 'MediaRewind' || code === 412 || code === 89) return 'REWIND';
        if (key === 'MediaFastForward' || code === 417 || code === 90) return 'FAST_FORWARD';
        if (key === 'MediaTrackPrevious' || code === 10232 || code === 88) return 'PREV';
        if (key === 'MediaTrackNext' || code === 10233 || code === 87) return 'NEXT';
        if (key === 'AudioVolumeMute' || code === 164) return 'MUTE';

        // Android TV DPAD_UP fallback (when not Tizen)
        if (code === 19) return 'UP';

        // Samsung TV Color Buttons
        if (code === 403) return 'RED';    // Aspect Ratio
        if (code === 404) return 'GREEN';  // Subtitles
        if (code === 405) return 'YELLOW'; // Audio Track
        if (code === 406) return 'BLUE';   // Info / Equalizer

        // Samsung Info / Caption
        if (code === 457) return 'INFO';
        if (code === 10221) return 'SUBTITLE';

        // Desktop Keyboard Shortcuts (for browser preview & testing)
        var lower = key.toLowerCase();
        if (lower === ' ' || lower === 'k') return 'PLAY_PAUSE';
        if (lower === 'j') return 'REWIND';
        if (lower === 'l') return 'FAST_FORWARD';
        if (lower === 'm') return 'MUTE';
        if (lower === 'c' || lower === 's') return 'SUBTITLE';
        if (lower === 'a') return 'AUDIO';
        if (lower === 'r') return 'ASPECT';
        if (lower === 'i') return 'INFO';
        if (lower === 'e') return 'EQUALIZER';
        if (lower === 'f') return 'FULLSCREEN';
        if (lower === '[') return 'SPEED_DOWN';
        if (lower === ']') return 'SPEED_UP';
        if (lower === 'p') return 'PREV';
        if (lower === 'n') return 'NEXT';

        return null;
    }

    function exitApp() {
        try {
            if (global.tizen && global.tizen.application) {
                global.tizen.application.getCurrentApplication().exit();
            }
        } catch (err) {
            /* Browser context */
        }
    }

    global.ConeRemote = {
        registerTizenKeys: registerTizenKeys,
        mapEvent: mapEvent,
        exitApp: exitApp
    };
})(window);
