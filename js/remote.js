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
            return null;
        }

        // Samsung TV Return key (10009), Android TV Back (4), browser Escape
        if (code === 10009 || code === 27 || code === 4 || key === 'Escape' || key === 'GoBack') return 'BACK';
        if (code === 8 && !isTyping) return 'BACK'; // Backspace in browser

        // D-pad (Samsung TV, Android TV DPAD_CENTER 23, desktop arrows)
        if (code === 37 || key === 'ArrowLeft') return 'LEFT';
        if (code === 38 || key === 'ArrowUp') return 'UP';
        if (code === 39 || key === 'ArrowRight') return 'RIGHT';
        if (code === 40 || key === 'ArrowDown') return 'DOWN';
        if (code === 13 || code === 23 || key === 'Enter') return 'ENTER';

        // Samsung TV Media Keys
        if (code === 10252 || key === 'MediaPlayPause') return 'PLAY_PAUSE';
        if (code === 415 || key === 'MediaPlay') return 'PLAY';
        if (code === 19 || key === 'MediaPause') return 'PAUSE';
        if (code === 413 || key === 'MediaStop') return 'STOP';
        if (code === 412 || key === 'MediaRewind') return 'REWIND';
        if (code === 417 || key === 'MediaFastForward') return 'FAST_FORWARD';
        if (code === 10232) return 'PREV';
        if (code === 10233) return 'NEXT';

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
