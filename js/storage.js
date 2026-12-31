/* ============================================================
   ConeTV Player — LocalStorage Persistence Layer
   Resume positions, favorites, history, playlists, preferences
   ============================================================ */
(function (global) {
    'use strict';

    var STORAGE_KEY = 'conetv_state_v1';

    var DEFAULT_PREFS = {
        seekStep: 10,             // seconds (5, 10, 15, 30, 60)
        defaultSpeed: 1,          // 0.25 - 4
        defaultAspect: 'contain', // contain, cover, fill, 16:9, 4:3, 2.35:1
        subSize: 'medium',        // small, medium, large, xlarge
        subColor: '#FFFFFF',      // #FFFFFF, #FFE169, #9BF6FF
        subBg: 'pill',            // pill, none, solid
        subBottomOffset: 10,      // percentage
        autoResume: true,
        hwDecoder: true,          // Tizen AVPlay hardware acceleration hint
        osdTimeout: 4500,         // ms
        filesSort: 'name',        // name, newest, largest
        playlistSort: 'original'  // original, name
    };

    var DEFAULT_STATE = {
        prefs: Object.assign({}, DEFAULT_PREFS),
        positions: {},   // { [mediaId]: { time, duration, updatedAt } }
        favorites: [],   // [mediaId]
        history: [],     // [{ id, title, url, poster, duration, format, playedAt }]
        customMedia: [], // User-added URL streams / IPTV channels
        playlists: []    // [{ id, name, source, count, items: [...] }]
    };

    function load() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return cloneDefault();
            var parsed = JSON.parse(raw);
            return {
                prefs: Object.assign({}, DEFAULT_PREFS, parsed.prefs || {}),
                positions: parsed.positions || {},
                favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
                history: Array.isArray(parsed.history) ? parsed.history : [],
                customMedia: Array.isArray(parsed.customMedia) ? parsed.customMedia : [],
                playlists: Array.isArray(parsed.playlists) ? parsed.playlists : []
            };
        } catch (err) {
            return cloneDefault();
        }
    }

    function cloneDefault() {
        return JSON.parse(JSON.stringify(DEFAULT_STATE));
    }

    function save(state) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        } catch (err) {
            /* Storage quota exceeded or unavailable */
        }
    }

    var state = load();

    global.ConeStorage = {
        getState: function () { return state; },
        getPrefs: function () { return state.prefs; },
        updatePref: function (key, value) {
            state.prefs[key] = value;
            save(state);
            return state.prefs;
        },
        resetPrefs: function () {
            state.prefs = Object.assign({}, DEFAULT_PREFS);
            save(state);
            return state.prefs;
        },
        getPosition: function (id) {
            if (!id || !state.positions[id]) return 0;
            var rec = state.positions[id];
            if (rec.duration > 0 && rec.time / rec.duration > 0.96) return 0;
            return rec.time || 0;
        },
        getProgressMap: function () { return state.positions; },
        savePosition: function (id, time, duration) {
            if (!id || !isFinite(time) || time < 2) return;
            state.positions[id] = {
                time: Math.floor(time),
                duration: isFinite(duration) ? Math.floor(duration) : 0,
                updatedAt: Date.now()
            };
            save(state);
        },
        clearPosition: function (id) {
            delete state.positions[id];
            save(state);
        },
        isFavorite: function (id) {
            return state.favorites.indexOf(id) !== -1;
        },
        toggleFavorite: function (id) {
            var idx = state.favorites.indexOf(id);
            if (idx === -1) state.favorites.unshift(id);
            else state.favorites.splice(idx, 1);
            save(state);
            return idx === -1;
        },
        getFavorites: function () { return state.favorites.slice(); },
        recordHistory: function (item) {
            if (!item || !item.id) return;
            var safePoster = (item.poster && item.poster.indexOf('data:') !== 0) ? item.poster : '';
            state.history = state.history.filter(function (h) { return h.id !== item.id; });
            state.history.unshift({
                id: item.id,
                thumbKey: item.thumbKey || item.id,
                title: item.title,
                url: item.url,
                poster: safePoster,
                duration: item.duration || 0,
                format: item.format || 'STREAM',
                category: item.category || 'Stream',
                isLocal: !!item.isLocal,
                nativeUri: item.nativeUri || '',
                fileName: item.fileName || '',
                playedAt: Date.now()
            });
            if (state.history.length > 40) state.history.length = 40;
            save(state);
        },
        getHistory: function () { return state.history.slice(); },
        clearHistory: function () {
            state.history = [];
            state.positions = {};
            save(state);
        },
        addCustomMedia: function (item) {
            state.customMedia = state.customMedia.filter(function (m) { return m.id !== item.id; });
            state.customMedia.unshift(item);
            save(state);
        },
        removeCustomMedia: function (id) {
            state.customMedia = state.customMedia.filter(function (m) { return m.id !== id; });
            save(state);
        },
        getCustomMedia: function () { return state.customMedia.slice(); },
        savePlaylist: function (playlist) {
            state.playlists = state.playlists.filter(function (p) { return p.id !== playlist.id; });
            state.playlists.unshift(playlist);
            save(state);
        },
        removePlaylist: function (id) {
            state.playlists = state.playlists.filter(function (p) { return p.id !== id; });
            save(state);
        },
        getPlaylists: function () { return state.playlists.slice(); }
    };
})(window);
