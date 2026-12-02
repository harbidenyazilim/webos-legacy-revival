/* YouTube Lite v2.0.0 — Crash-Proof MSE 1.0 HD + SponsorBlock + Google TV OAuth (strict ES5) */
(function () {
  "use strict";

  var SERVICE = "luna://org.local.ytlite.service/";
  var PROXY_BASE = "http://127.0.0.1:18088";
  var COLS = 4;
  var PAGE_SIZE = 8;
  var OSD_HIDE_MS = 4000;
  var STORAGE_FAVS = "ytlite_favs_v1";
  var STORAGE_HIST = "ytlite_hist_v1";
  var STORAGE_SEARCH = "ytlite_search_v1";
  var STORAGE_QUAL = "ytlite_pref_qual_v2";

  var BASE_TABS = [
    { key: "search", label: "⌕ Ara" },
    { key: "discover", label: "Keşfet" },
    { key: "music", label: "Müzik" },
    { key: "tech", label: "Teknoloji" },
    { key: "doc", label: "Belgesel" },
    { key: "sports", label: "Spor" },
    { key: "gaming", label: "Oyun" },
    { key: "news", label: "Haber" },
    { key: "favs", label: "Favori ★" },
    { key: "history", label: "Geçmiş" }
  ];

  var AUTH_TABS = [
    { key: "search", label: "⌕ Ara" },
    { key: "home", label: "Ana Sayfa", auth: true },
    { key: "subscriptions", label: "Abonelikler", auth: true },
    { key: "discover", label: "Keşfet" },
    { key: "music", label: "Müzik" },
    { key: "tech", label: "Teknoloji" },
    { key: "doc", label: "Belgesel" },
    { key: "liked", label: "Beğenilen", auth: true },
    { key: "history", label: "Geçmiş" },
    { key: "favs", label: "Favori ★" }
  ];

  var KB_LAYOUT = [
    ["A", "B", "C", "Ç", "D", "E", "F", "G", "Ğ", "H", "I", "İ", "J", "K", "L"],
    ["M", "N", "O", "Ö", "P", "R", "S", "Ş", "T", "U", "Ü", "V", "Y", "Z", "W"],
    ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9",
      { label: "Boşluk", act: "space", wide: true },
      { label: "Sil ⌫", act: "bs", wide: true },
      { label: "Temizle", act: "clear", wide: true },
      { label: "ARA ↵", act: "go", wide: true, go: true }
    ]
  ];

  var SB_COLORS = {
    sponsor: "#00d400",
    selfpromo: "#ffff00",
    interaction: "#cc00ff",
    intro: "#00ffff",
    outro: "#3a7bff",
    preview: "#008fd6",
    music_offtopic: "#ff9900"
  };

  var el = {
    toast: document.getElementById("toast"),
    browseView: document.getElementById("browse-view"),
    navTabs: document.getElementById("nav-tabs"),
    btnAccount: document.getElementById("btn-account"),
    authModal: document.getElementById("auth-modal"),
    authBody: document.getElementById("auth-body"),
    authSigned: document.getElementById("auth-signed"),
    authUrl: document.getElementById("auth-url"),
    authCode: document.getElementById("auth-code"),
    authStatus: document.getElementById("auth-status"),
    authUserName: document.getElementById("auth-user-name"),
    authUserHandle: document.getElementById("auth-user-handle"),
    btnAuthLogout: document.getElementById("btn-auth-logout"),
    btnAuthClose: document.getElementById("btn-auth-close"),
    searchDrawer: document.getElementById("search-drawer"),
    searchQuery: document.getElementById("search-query"),
    recentChips: document.getElementById("recent-chips"),
    kbGrid: document.getElementById("kb-grid"),
    gridTitle: document.getElementById("grid-title"),
    gridStatus: document.getElementById("grid-status"),
    cardGrid: document.getElementById("card-grid"),
    gridPage: document.getElementById("grid-page"),
    playerView: document.getElementById("player-view"),
    video: document.getElementById("video"),
    videoHit: document.getElementById("video-hit"),
    playerLoading: document.getElementById("player-loading"),
    loadingTitle: document.getElementById("loading-title"),
    loadingSub: document.getElementById("loading-sub"),
    playerOsd: document.getElementById("player-osd"),
    posdTitle: document.getElementById("posd-title"),
    posdMeta: document.getElementById("posd-meta"),
    seekWrap: document.getElementById("seek-wrap"),
    seekBuf: document.getElementById("seek-buf"),
    seekFill: document.getElementById("seek-fill"),
    sbMarkers: document.getElementById("sb-markers"),
    btnPlay: document.getElementById("btn-play"),
    posdTime: document.getElementById("posd-time"),
    btnRel: document.getElementById("btn-rel"),
    btnFav: document.getElementById("btn-fav"),
    btnSb: document.getElementById("btn-sb"),
    btnQual: document.getElementById("btn-qual"),
    relDrawer: document.getElementById("rel-drawer"),
    relRow: document.getElementById("rel-row")
  };

  var state = {
    mode: "browse",
    zone: "grid",
    tabs: BASE_TABS,
    tabIdx: 1,
    items: [],
    gridIdx: 0,
    kbOpen: false,
    kbRow: 0,
    kbCol: 0,
    query: "",
    favs: [],
    history: [],
    recentSearches: [],
    prefQuality: "720p HD",
    /* Auth */
    authOpen: false,
    signedIn: false,
    accountName: "",
    accountHandle: "",
    deviceCode: "",
    /* Player */
    playSession: 0,
    playingItem: null,
    qualities: [],
    qualIdx: 0,
    segments: [],
    skippedSegs: {},
    sbEnabled: true,
    osdVisible: true,
    related: [],
    relOpen: false,
    relIdx: 0,
    backArmUntil: 0,
    pendingSeekTime: 0
  };

  var timers = {
    toast: null,
    osd: null,
    autoNext: null,
    loadWatchdog: null,
    authPoll: null
  };

  var keepAliveBridge = null;

  /* --- Diagnostic Logging to local proxy --- */
  function dlog(msg) {
    try {
      var x = new window.XMLHttpRequest();
      x.open("GET", PROXY_BASE + "/log?m=" + encodeURIComponent(String(msg || "")), true);
      x.send(null);
    } catch (e) {}
  }

  window.onerror = function (msg, url, line) {
    dlog("JS_ERR " + msg + " @" + line);
    return true;
  };

  function loadJson(key, def) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw) { return JSON.parse(raw) || def; }
    } catch (e) {}
    return def;
  }

  function saveJson(key, val) {
    try { window.localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtTime(sec) {
    if (!sec || isNaN(sec) || sec < 0) { return "00:00"; }
    var s = Math.floor(sec);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    var mm = m < 10 ? "0" + m : String(m);
    var rr = r < 10 ? "0" + r : String(r);
    return h > 0 ? (h + ":" + mm + ":" + rr) : (mm + ":" + rr);
  }

  function showToast(text, ms) {
    el.toast.textContent = text;
    el.toast.className = "toast";
    if (timers.toast) { window.clearTimeout(timers.toast); }
    timers.toast = window.setTimeout(function () {
      el.toast.className = "toast hidden";
    }, ms || 2400);
  }

  function lunaCall(method, params, onOk, onErr, timeoutMs) {
    var b;
    var done = false;
    var timer = null;
    try {
      b = new window.PalmServiceBridge();
    } catch (e) {
      if (onErr) { onErr("Servis köprüsü yok"); }
      return null;
    }
    if (timeoutMs) {
      timer = window.setTimeout(function () {
        if (done) { return; }
        done = true;
        try { if (b.cancel) { b.cancel(); } } catch (e) {}
        if (onErr) { onErr("Zaman aşımı"); }
      }, timeoutMs);
    }
    b.onservicecallback = function (raw) {
      if (done) { return; }
      done = true;
      if (timer) { window.clearTimeout(timer); }
      try {
        var j = JSON.parse(raw);
        if (onOk) { onOk(j); }
      } catch (e) {
        if (onErr) { onErr("Yanıt okunamadı"); }
      }
    };
    b.call(SERVICE + method, JSON.stringify(params || {}));
    return b;
  }

  function startKeepAlive(cb) {
    if (keepAliveBridge) {
      if (cb) { cb(); }
      return;
    }
    try {
      keepAliveBridge = new window.PalmServiceBridge();
      var fired = false;
      keepAliveBridge.onservicecallback = function (raw) {
        if (!fired) {
          fired = true;
          var parsed = null;
          try { parsed = JSON.parse(raw); } catch (e) {}
          if (cb) { cb(parsed); }
        }
      };
      keepAliveBridge.call(SERVICE + "keepAlive", JSON.stringify({ subscribe: true }));
    } catch (e) {
      if (cb) { cb(); }
    }
  }

  function stopKeepAlive() {
    if (keepAliveBridge) {
      try { if (keepAliveBridge.cancel) { keepAliveBridge.cancel(); } } catch (e) {}
      keepAliveBridge = null;
    }
  }

  /* =========================================================================
     NATIVE HARDWARE MSE 1.0 STREAMING ENGINE (Qt5WebKit 5.2 / webOS 2.2)
     ========================================================================= */
  var mse = {
    active: false,
    session: 0,
    videoId: "",
    ms: null,
    objUrl: "",
    segmap: null,
    pumpTimer: null,
    segmapXhr: null,
    endedSignaled: false,
    tracks: {} /* video / audio track state */
  };

  function getMediaSourceCtor() {
    return window.MediaSource || window.WebKitMediaSource || null;
  }

  function abortTrackXhr(tr) {
    if (tr && tr.xhr) {
      try { tr.xhr.abort(); } catch (e) {}
      tr.xhr = null;
      tr.fetching = false;
    }
  }

  function destroyMse() {
    mse.active = false;
    mse.session++;
    if (mse.pumpTimer) { window.clearInterval(mse.pumpTimer); mse.pumpTimer = null; }
    if (mse.segmapXhr) { try { mse.segmapXhr.abort(); } catch (e) {} mse.segmapXhr = null; }
    abortTrackXhr(mse.tracks.video);
    abortTrackXhr(mse.tracks.audio);
    mse.tracks = {};
    mse.segmap = null;
    mse.ms = null;
    mse.endedSignaled = false;
    if (mse.objUrl) {
      try {
        var U = window.URL || window.webkitURL;
        if (U && U.revokeObjectURL) { U.revokeObjectURL(mse.objUrl); }
      } catch (e) {}
      mse.objUrl = "";
    }
  }

  function findSegIdxForTime(segs, sec) {
    var i;
    for (i = 0; i < segs.length; i++) {
      if (sec < segs[i].end - 0.05) { return i; }
    }
    return Math.max(0, segs.length - 1);
  }

  function trackBufferedAhead(tr, cur) {
    try {
      if (!tr || !tr.sb || !tr.sb.buffered || tr.sb.buffered.length === 0) { return 0; }
      var i, s, e;
      for (i = 0; i < tr.sb.buffered.length; i++) {
        s = tr.sb.buffered.start(i);
        e = tr.sb.buffered.end(i);
        if (cur >= s - 1.0 && cur <= e + 0.5) {
          return Math.max(0, e - cur);
        }
      }
    } catch (e) {}
    return 0;
  }

  function fetchChunk(videoId, itag, rangeStr, attempt, sessionId, onDone) {
    var xhr = new window.XMLHttpRequest();
    var url = PROXY_BASE + "/chunk/" + videoId + "/" + itag + "/" + rangeStr;
    xhr.open("GET", url, true);
    xhr.responseType = "arraybuffer";
    xhr.timeout = 18000;
    xhr.onload = function () {
      if (mse.session !== sessionId || !mse.active) { return; }
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response && xhr.response.byteLength > 0) {
        onDone(null, new window.Uint8Array(xhr.response));
      } else if (attempt < 3) {
        window.setTimeout(function () {
          if (mse.session === sessionId && mse.active) {
            fetchChunk(videoId, itag, rangeStr, attempt + 1, sessionId, onDone);
          }
        }, 400 * attempt);
      } else {
        onDone(new Error("HTTP " + xhr.status), null);
      }
    };
    xhr.onerror = xhr.ontimeout = function () {
      if (mse.session !== sessionId || !mse.active) { return; }
      if (attempt < 3) {
        window.setTimeout(function () {
          if (mse.session === sessionId && mse.active) {
            fetchChunk(videoId, itag, rangeStr, attempt + 1, sessionId, onDone);
          }
        }, 450 * attempt);
      } else {
        onDone(new Error("Ağ hatası"), null);
      }
    };
    xhr.send(null);
    return xhr;
  }

  function appendToTrack(tr, bytes, sessionId, onAppended) {
    if (mse.session !== sessionId || !mse.active || !tr || !tr.sb || !mse.ms || mse.ms.readyState !== "open") {
      return;
    }
    if (tr.sb.updating) {
      tr.pendingBuf = bytes;
      tr.pendingCb = onAppended;
      return;
    }
    try {
      dlog("APP_CALL " + tr.kind + " len=" + bytes.byteLength + " init=" + tr.initDone);
      tr.afterUpdateCb = onAppended;
      tr.sb.appendBuffer(bytes);
    } catch (e) {
      dlog("APPEND_ERR " + tr.kind + " " + (e && e.message ? e.message : e));
      /* If QuotaExceededError, evict old buffer aggressively and retry once */
      if (e && (e.name === "QuotaExceededError" || e.code === 22)) {
        try {
          var cur = el.video.currentTime || 0;
          if (cur > 8 && !tr.sb.updating) {
            tr.pendingBuf = bytes;
            tr.pendingCb = onAppended;
            tr.sb.remove(0, cur - 6);
            return;
          }
        } catch (e2) {}
      }
      onAppended(e);
    }
  }

  function pumpTrack(tr, sessionId) {
    if (mse.session !== sessionId || !mse.active || !tr || !tr.sb) { return; }
    if (tr.fetching || tr.sb.updating || tr.pendingBuf) { return; }
    if (!tr.initDone) {
      tr.fetching = true;
      tr.xhr = fetchChunk(mse.videoId, tr.itag, tr.initRange, 1, sessionId, function (err, bytes) {
        tr.xhr = null;
        if (mse.session !== sessionId || !mse.active) { return; }
        if (err || !bytes) {
          tr.fetching = false;
          dlog("INIT_ERR " + tr.kind + " " + (err && err.message));
          fallbackFromMse("init_err");
          return;
        }
        appendToTrack(tr, bytes, sessionId, function (aErr) {
          tr.fetching = false;
          if (aErr) { fallbackFromMse("init_append_err"); return; }
          tr.initDone = true;
          pumpTrack(tr, sessionId);
        });
      });
      return;
    }

    var cur = el.video.currentTime || 0;

    /* Evict old buffer > 25s behind playhead to keep TV RAM tiny */
    try {
      if (tr.sb.buffered && tr.sb.buffered.length > 0) {
        var bStart = tr.sb.buffered.start(0);
        if (cur - bStart > 28 && cur > 25) {
          tr.sb.remove(0, cur - 20);
          return;
        }
      }
    } catch (e) {}

    if (tr.nextIdx >= tr.segs.length) {
      tr.done = true;
      maybeEndMseStream(sessionId);
      return;
    }

    var ahead = trackBufferedAhead(tr, cur);
    var targetAhead = (tr.kind === "video") ? 18 : 22;
    if (ahead >= targetAhead) { return; }

    var seg = tr.segs[tr.nextIdx];
    tr.fetching = true;
    tr.xhr = fetchChunk(mse.videoId, tr.itag, seg.range, 1, sessionId, function (err, bytes) {
      tr.xhr = null;
      if (mse.session !== sessionId || !mse.active) { return; }
      if (err || !bytes) {
        tr.fetching = false;
        dlog("SEG_ERR " + tr.kind + "#" + tr.nextIdx + " " + (err && err.message));
        return; /* Pump timer will retry cleanly without crashing */
      }
      var appendedIdx = tr.nextIdx;
      appendToTrack(tr, bytes, sessionId, function (aErr) {
        tr.fetching = false;
        if (!aErr && tr.nextIdx === appendedIdx) {
          tr.nextIdx++;
          if (tr.nextIdx >= tr.segs.length) {
            tr.done = true;
            maybeEndMseStream(sessionId);
          } else {
            pumpTrack(tr, sessionId);
          }
        }
      });
    });
  }

  function maybeEndMseStream(sessionId) {
    if (mse.session !== sessionId || !mse.active || mse.endedSignaled) { return; }
    var v = mse.tracks.video;
    var a = mse.tracks.audio;
    if (v && a && v.done && a.done && !v.sb.updating && !a.sb.updating && mse.ms && mse.ms.readyState === "open") {
      mse.endedSignaled = true;
      try { mse.ms.endOfStream(); } catch (e) {}
    }
  }

  function handleMseSeek(targetSec) {
    if (!mse.active || !mse.segmap) { return; }
    var sid = mse.session;
    var kinds = ["video", "audio"];
    var i, tr;
    mse.endedSignaled = false;
    for (i = 0; i < kinds.length; i++) {
      tr = mse.tracks[kinds[i]];
      if (!tr) { continue; }
      abortTrackXhr(tr);
      tr.pendingBuf = null;
      tr.pendingCb = null;
      tr.done = false;
      tr.nextIdx = findSegIdxForTime(tr.segs, targetSec);
      pumpTrack(tr, sid);
    }
  }

  function fallbackFromMse(reason) {
    dlog("MSE_FALLBACK " + reason);
    destroyMse();
    /* Jump directly to first muxed MP4 quality instead of looping other MSE qualities */
    var i;
    for (i = 0; i < state.qualities.length; i++) {
      if (state.qualities[i].mode === "mp4") {
        state.qualIdx = i;
        showToast("MP4 moduna geçildi (" + state.qualities[i].label + ")", 2200);
        loadCurrentQuality(el.video.currentTime || state.pendingSeekTime || 0);
        return;
      }
    }
    el.loadingSub.textContent = "Bu video bu cihazda oynatılamadı (" + reason + ").";
  }

  function startMseQuality(q, seekToSec) {
    destroyMse();
    var MS = getMediaSourceCtor();
    if (!MS) {
      fallbackFromMse("no_mse_api");
      return;
    }

    var sid = ++mse.session;
    mse.active = true;
    mse.videoId = state.playingItem.id;
    dlog("MSE_START " + mse.videoId + " " + q.label);

    var xhr = new window.XMLHttpRequest();
    mse.segmapXhr = xhr;
    xhr.open("GET", q.segmapUrl, true);
    xhr.timeout = 12000;
    xhr.onload = function () {
      mse.segmapXhr = null;
      if (mse.session !== sid || !mse.active) { return; }
      var map = null;
      try { map = JSON.parse(xhr.responseText); } catch (e) {}
      if (!map || !map.ok || !map.video || !map.audio) {
        fallbackFromMse("segmap_bad");
        return;
      }

      var vMime = map.video.mime;
      var aMime = map.audio.mime;
      var vOk = false;
      var aOk = false;
      try {
        vOk = MS.isTypeSupported(vMime);
        aOk = MS.isTypeSupported(aMime);
      } catch (e) {}
      dlog("MSE_SUPPORT v=" + vOk + "(" + vMime + ") a=" + aOk + "(" + aMime + ")");
      if (!vOk || !aOk) {
        fallbackFromMse("codec_unsup");
        return;
      }

      mse.segmap = map;
      var ms = new MS();
      mse.ms = ms;
      var U = window.URL || window.webkitURL;
      mse.objUrl = U.createObjectURL(ms);

      var onOpen = function () {
        if (mse.session !== sid || !mse.active) { return; }
        dlog("MSE_OPEN dur=" + map.durationSec);
        try {
          var vSb = ms.addSourceBuffer(vMime);
          var aSb = ms.addSourceBuffer(aMime);
          dlog("MSE_ADDED_SBS");

          var initTrack = function (kind, sb, info) {
            var tr = {
              kind: kind,
              sb: sb,
              itag: info.itag,
              initRange: info.initRange,
              segs: info.segs,
              initDone: false,
              nextIdx: seekToSec > 1 ? findSegIdxForTime(info.segs, seekToSec) : 0,
              fetching: false,
              xhr: null,
              done: false,
              pendingBuf: null,
              pendingCb: null,
              afterUpdateCb: null
            };
            sb.addEventListener("updateend", function () {
              if (mse.session !== sid || !mse.active) { return; }
              var cb = tr.afterUpdateCb;
              tr.afterUpdateCb = null;
              if (tr.pendingBuf) {
                var b = tr.pendingBuf;
                var pcb = tr.pendingCb;
                tr.pendingBuf = null;
                tr.pendingCb = null;
                appendToTrack(tr, b, sid, pcb);
                return;
              }
              if (cb) { cb(null); }
            });
            sb.addEventListener("error", function () {
              dlog("SB_ERR " + kind);
            });
            return tr;
          };

          mse.tracks.video = initTrack("video", vSb, map.video);
          mse.tracks.audio = initTrack("audio", aSb, map.audio);

          pumpTrack(mse.tracks.video, sid);
          pumpTrack(mse.tracks.audio, sid);

          mse.pumpTimer = window.setInterval(function () {
            if (mse.session !== sid || !mse.active) { return; }
            pumpTrack(mse.tracks.video, sid);
            pumpTrack(mse.tracks.audio, sid);
          }, 400);

          if (seekToSec > 1) {
            try { el.video.currentTime = seekToSec; } catch (e) {}
          }
          try { el.video.play(); } catch (e) {}
        } catch (e) {
          dlog("MSE_OPEN_EXC " + (e && e.message ? e.message : e));
          fallbackFromMse("open_exc");
        }
      };

      ms.addEventListener("sourceopen", onOpen);
      ms.addEventListener("webkitsourceopen", onOpen);

      try { el.video.pause(); } catch (e) {}
      el.video.innerHTML = "";
      el.video.src = mse.objUrl;
      el.video.load();
    };
    xhr.onerror = xhr.ontimeout = function () {
      mse.segmapXhr = null;
      if (mse.session !== sid || !mse.active) { return; }
      fallbackFromMse("segmap_net");
    };
    xhr.send(null);
  }

  /* =========================================================================
     GOOGLE ACCOUNT TV OAUTH (google.com/device)
     ========================================================================= */
  function updateAccountUi() {
    if (state.signedIn) {
      el.btnAccount.textContent = "● " + (state.accountName || "Hesap");
      el.btnAccount.className = "acc-pill signed";
      state.tabs = AUTH_TABS;
    } else {
      el.btnAccount.textContent = "👤 Giriş Yap";
      el.btnAccount.className = "acc-pill";
      state.tabs = BASE_TABS;
    }
    if (state.tabIdx >= state.tabs.length) { state.tabIdx = 1; }
    renderNav();
  }

  function stopAuthPoll() {
    if (timers.authPoll) {
      window.clearInterval(timers.authPoll);
      timers.authPoll = null;
    }
  }

  function closeAuthModal() {
    stopAuthPoll();
    state.authOpen = false;
    el.authModal.className = "auth-modal hidden";
  }

  function openAuthModal() {
    state.authOpen = true;
    el.authModal.className = "auth-modal";
    stopAuthPoll();

    if (state.signedIn) {
      el.authBody.className = "auth-body hidden";
      el.authSigned.className = "auth-signed";
      el.btnAuthLogout.className = "abtn abtn-danger";
      el.authUserName.textContent = state.accountName || "YouTube Hesabı";
      el.authUserHandle.textContent = state.accountHandle || "";
      return;
    }

    el.authSigned.className = "auth-signed hidden";
    el.btnAuthLogout.className = "abtn abtn-danger hidden";
    el.authBody.className = "auth-body";
    el.authCode.textContent = "---- ----";
    el.authStatus.textContent = "Aktivasyon kodu alınıyor…";

    lunaCall("authStart", {}, function (res) {
      if (!state.authOpen) { return; }
      if (!res || !res.returnValue || !res.userCode) {
        el.authStatus.textContent = (res && res.errorText) || "Kod alınamadı, tekrar deneyin.";
        return;
      }
      state.deviceCode = res.deviceCode;
      el.authUrl.textContent = String(res.verificationUrl || "google.com/device").replace(/^https?:\/\/(www\.)?/, "");
      el.authCode.textContent = res.userCode;
      el.authStatus.textContent = "Onay bekleniyor… Telefonunuzda kodu onaylayın.";

      var pollMs = Math.max(5000, (res.interval || 5) * 1000);
      timers.authPoll = window.setInterval(function () {
        if (!state.authOpen || !state.deviceCode) { stopAuthPoll(); return; }
        lunaCall("authPoll", { deviceCode: state.deviceCode }, function (pr) {
          if (!state.authOpen || !pr) { return; }
          if (pr.status === "signed_in") {
            stopAuthPoll();
            state.signedIn = true;
            state.accountName = pr.accountName || "YouTube Hesabı";
            state.accountHandle = pr.accountHandle || "";
            updateAccountUi();
            closeAuthModal();
            showToast("Hoş geldiniz, " + state.accountName + "!", 3000);
            loadCategory(1); /* Load personal Home feed */
          } else if (pr.status === "expired") {
            stopAuthPoll();
            el.authStatus.textContent = pr.errorText || "Kod süresi doldu. Kapatıp tekrar açın.";
          }
        }, null, 8000);
      }, pollMs);
    }, function (err) {
      el.authStatus.textContent = err;
    }, 10000);
  }

  function doLogout() {
    lunaCall("authLogout", {}, function () {
      state.signedIn = false;
      state.accountName = "";
      state.accountHandle = "";
      updateAccountUi();
      closeAuthModal();
      showToast("Hesaptan çıkış yapıldı", 2200);
      loadCategory(1);
    }, null, 6000);
  }

  /* =========================================================================
     FAVORITES, HISTORY & BROWSE UI
     ========================================================================= */
  function isFavId(id) {
    var i;
    for (i = 0; i < state.favs.length; i++) {
      if (state.favs[i].id === id) { return true; }
    }
    return false;
  }

  function toggleFavItem(item) {
    if (!item || !item.id) { return; }
    var i;
    for (i = 0; i < state.favs.length; i++) {
      if (state.favs[i].id === item.id) {
        state.favs.splice(i, 1);
        saveJson(STORAGE_FAVS, state.favs);
        showToast("Favorilerden çıkarıldı", 1600);
        if (state.mode === "player") { updatePlayerFavBtn(); }
        if (state.tabs[state.tabIdx].key === "favs") { state.items = state.favs.slice(0); renderGrid(); }
        else if (state.mode === "browse") { renderGrid(); }
        return;
      }
    }
    state.favs.unshift({
      id: item.id,
      title: item.title || "",
      author: item.author || "",
      duration: item.duration || "",
      views: item.views || "",
      thumb: item.thumb || (PROXY_BASE + "/thumb/" + item.id + ".jpg")
    });
    if (state.favs.length > 60) { state.favs.length = 60; }
    saveJson(STORAGE_FAVS, state.favs);
    showToast("★ Favorilere eklendi", 1600);
    if (state.mode === "player") { updatePlayerFavBtn(); }
    else { renderGrid(); }
  }

  function pushHistory(item) {
    if (!item || !item.id) { return; }
    var out = [{
      id: item.id,
      title: item.title || "",
      author: item.author || "",
      duration: item.duration || "",
      views: item.views || "",
      thumb: item.thumb || (PROXY_BASE + "/thumb/" + item.id + ".jpg")
    }];
    var i;
    for (i = 0; i < state.history.length && out.length < 40; i++) {
      if (state.history[i].id !== item.id) { out.push(state.history[i]); }
    }
    state.history = out;
    saveJson(STORAGE_HIST, state.history);
  }

  function pushRecentSearch(q) {
    var clean = String(q || "").replace(/^\s+|\s+$/g, "");
    if (!clean) { return; }
    var out = [clean];
    var i;
    for (i = 0; i < state.recentSearches.length && out.length < 6; i++) {
      if (state.recentSearches[i].toLowerCase() !== clean.toLowerCase()) {
        out.push(state.recentSearches[i]);
      }
    }
    state.recentSearches = out;
    saveJson(STORAGE_SEARCH, out);
  }

  function renderNav() {
    var html = "";
    var i, cls;
    for (i = 0; i < state.tabs.length; i++) {
      cls = "ntab";
      if (i === state.tabIdx) { cls += " ntab-active"; }
      if (state.zone === "nav" && i === state.tabIdx) { cls += " ntab-focus"; }
      html += '<span class="' + cls + '" data-tab="' + i + '">' + state.tabs[i].label + "</span>";
    }
    el.navTabs.innerHTML = html;
  }

  function renderKeyboard() {
    el.searchQuery.textContent = state.query + "_";
    var chips = "";
    var i;
    for (i = 0; i < state.recentSearches.length; i++) {
      chips += '<span class="rchip" data-rq="' + escapeHtml(state.recentSearches[i]) + '">' + escapeHtml(state.recentSearches[i]) + "</span>";
    }
    el.recentChips.innerHTML = chips;

    var html = "";
    var r, c, row, item, label, cls;
    for (r = 0; r < KB_LAYOUT.length; r++) {
      row = KB_LAYOUT[r];
      html += '<div class="kb-row">';
      for (c = 0; c < row.length; c++) {
        item = row[c];
        label = typeof item === "string" ? item : item.label;
        cls = "kb-key";
        if (typeof item === "object" && item.wide) { cls += " kb-key-wide"; }
        if (typeof item === "object" && item.go) { cls += " kb-key-go"; }
        if (state.zone === "kb" && r === state.kbRow && c === state.kbCol) { cls += " kb-key-sel"; }
        html += '<span class="' + cls + '" data-r="' + r + '" data-c="' + c + '">' + escapeHtml(label) + "</span>";
      }
      html += "</div>";
    }
    el.kbGrid.innerHTML = html;
  }

  function openSearchDrawer() {
    state.kbOpen = true;
    state.tabIdx = 0;
    state.zone = "kb";
    el.searchDrawer.className = "search-drawer";
    renderNav();
    renderKeyboard();
    renderGrid();
  }

  function closeSearchDrawer() {
    state.kbOpen = false;
    el.searchDrawer.className = "search-drawer hidden";
    if (state.zone === "kb") {
      state.zone = state.items.length > 0 ? "grid" : "nav";
    }
    renderNav();
    renderGrid();
  }

  function renderGrid() {
    var total = state.items.length;
    if (total === 0) {
      el.cardGrid.innerHTML = '<div style="padding:36px 12px;font-size:19px;color:#939cab;">Video bulunamadı.</div>';
      el.gridPage.textContent = "";
      return;
    }
    if (state.gridIdx >= total) { state.gridIdx = total - 1; }
    if (state.gridIdx < 0) { state.gridIdx = 0; }

    var pageSize = state.kbOpen ? COLS : PAGE_SIZE;
    var page = Math.floor(state.gridIdx / pageSize);
    var start = page * pageSize;
    var end = Math.min(total, start + pageSize);
    var totalPages = Math.ceil(total / pageSize);

    var html = "";
    var i, it, cls, meta;
    for (i = start; i < end; i++) {
      it = state.items[i];
      cls = "vcard" + (state.zone === "grid" && i === state.gridIdx ? " vcard-focus" : "");
      meta = it.author || "";
      if (it.views) { meta += (meta ? " · " : "") + it.views; }
      html += '<div class="' + cls + '" data-idx="' + i + '">'
        + '<div class="vthumb-wrap">'
        + '<img class="vthumb" src="' + escapeHtml(it.thumb) + '">'
        + (isFavId(it.id) ? '<span class="vfav">★</span>' : "")
        + (it.duration ? '<span class="vdur">' + escapeHtml(it.duration) + "</span>" : "")
        + "</div>"
        + '<div class="vinfo">'
        + '<div class="vtitle">' + escapeHtml(it.title) + "</div>"
        + '<div class="vmeta">' + escapeHtml(meta) + "</div>"
        + "</div></div>";
    }
    el.cardGrid.innerHTML = html;
    el.gridPage.textContent = "Sayfa " + (page + 1) + " / " + totalPages + " (" + total + " video)";
  }

  function loadCategory(tabIndex) {
    state.tabIdx = tabIndex;
    var tab = state.tabs[tabIndex];
    if (!tab) { return; }
    renderNav();

    if (tab.key === "search") {
      openSearchDrawer();
      return;
    }

    closeSearchDrawer();
    el.gridTitle.textContent = tab.label;

    if (tab.key === "favs") {
      state.items = state.favs.slice(0);
      state.gridIdx = 0;
      el.gridStatus.textContent = state.items.length + " kayıtlı video";
      renderGrid();
      return;
    }

    if (tab.key === "history" && !state.signedIn) {
      state.items = state.history.slice(0);
      state.gridIdx = 0;
      el.gridStatus.textContent = state.items.length + " izlenen video";
      renderGrid();
      return;
    }

    if (tab.auth || (tab.key === "history" && state.signedIn)) {
      el.gridStatus.textContent = "Hesaptan yükleniyor…";
      lunaCall("browse", { feed: tab.key }, function (res) {
        if (!res || !res.returnValue) {
          if (tab.key === "history") {
            state.items = state.history.slice(0);
            state.gridIdx = 0;
            el.gridStatus.textContent = state.items.length + " yerel geçmiş";
            renderGrid();
            return;
          }
          el.gridStatus.textContent = (res && res.errorText) || "Yüklenemedi";
          return;
        }
        state.items = res.items || [];
        state.gridIdx = 0;
        el.gridStatus.textContent = state.items.length + " video";
        if (state.zone !== "nav") { state.zone = "grid"; }
        renderNav();
        renderGrid();
      }, function (err) {
        el.gridStatus.textContent = err;
      }, 11000);
      return;
    }

    el.gridStatus.textContent = "Yükleniyor…";
    lunaCall("search", { category: tab.key }, function (res) {
      if (!res || !res.returnValue) {
        el.gridStatus.textContent = (res && res.errorText) || "Yüklenemedi";
        return;
      }
      state.items = res.items || [];
      state.gridIdx = 0;
      el.gridStatus.textContent = state.items.length + " video";
      if (state.zone !== "nav") { state.zone = "grid"; }
      renderNav();
      renderGrid();
    }, function (err) {
      el.gridStatus.textContent = err;
    }, 10000);
  }

  function runSearch(queryText) {
    var q = String(queryText || state.query).replace(/^\s+|\s+$/g, "");
    if (!q) {
      showToast("Aranacak kelimeyi yazın", 1600);
      return;
    }
    state.query = q;
    pushRecentSearch(q);
    closeSearchDrawer();
    el.gridTitle.textContent = "Arama: " + q;
    el.gridStatus.textContent = "Aranıyor…";

    lunaCall("search", { query: q }, function (res) {
      if (!res || !res.returnValue) {
        el.gridStatus.textContent = (res && res.errorText) || "Arama başarısız";
        return;
      }
      state.items = res.items || [];
      state.gridIdx = 0;
      state.zone = "grid";
      el.gridStatus.textContent = state.items.length + " sonuç";
      renderNav();
      renderGrid();
    }, function (err) {
      el.gridStatus.textContent = err;
    }, 10000);
  }

  /* =========================================================================
     HARDWARE VIDEO PLAYER + SPONSORBLOCK
     ========================================================================= */
  function clearLoadWatchdog() {
    if (timers.loadWatchdog) {
      window.clearTimeout(timers.loadWatchdog);
      timers.loadWatchdog = null;
    }
  }

  function showPlayerOsd(keepOpen) {
    state.osdVisible = true;
    el.playerOsd.className = "player-osd";
    if (timers.osd) { window.clearTimeout(timers.osd); timers.osd = null; }
    if (!keepOpen && !el.video.paused && !state.relOpen) {
      timers.osd = window.setTimeout(function () {
        if (!el.video.paused && !state.relOpen) {
          hidePlayerOsd();
        }
      }, OSD_HIDE_MS);
    }
  }

  function hidePlayerOsd() {
    if (timers.osd) { window.clearTimeout(timers.osd); timers.osd = null; }
    state.osdVisible = false;
    el.playerOsd.className = "player-osd hidden";
  }

  function updatePlayerFavBtn() {
    var f = state.playingItem && isFavId(state.playingItem.id);
    el.btnFav.textContent = f ? "★ Favoride" : "☆ Favori";
  }

  function updateSbBtn() {
    var cnt = state.segments.length;
    el.btnSb.textContent = "SponsorBlock: " + (state.sbEnabled ? ("AÇIK" + (cnt ? " (" + cnt + ")" : "")) : "KAPALI");
    el.btnSb.style.color = state.sbEnabled ? "#7ee8a8" : "#9ba4b3";
  }

  function renderSbMarkers() {
    var dur = (el.video.duration && isFinite(el.video.duration)) ? el.video.duration : ((state.playingItem && state.playingItem.durationSec) || 0);
    if (!dur || dur <= 0 || state.segments.length === 0) {
      el.sbMarkers.innerHTML = "";
      return;
    }
    var html = "";
    var i, seg, left, width, color;
    for (i = 0; i < state.segments.length; i++) {
      seg = state.segments[i];
      left = Math.max(0, Math.min(100, (seg.start / dur) * 100));
      width = Math.max(0.5, Math.min(100 - left, ((seg.end - seg.start) / dur) * 100));
      color = SB_COLORS[seg.category] || "#00d400";
      html += '<div class="sb-seg" style="left:' + left.toFixed(2) + '%;width:' + width.toFixed(2) + '%;background:' + color + ';"></div>';
    }
    el.sbMarkers.innerHTML = html;
  }

  function pickPreferredQualityIdx(qualities) {
    var i;
    for (i = 0; i < qualities.length; i++) {
      if (qualities[i].label === state.prefQuality) { return i; }
    }
    /* Default to 720p HD for fastest startup & low RAM */
    for (i = 0; i < qualities.length; i++) {
      if (qualities[i].label === "720p HD") { return i; }
    }
    return 0;
  }

  function loadCurrentQuality(seekToSec) {
    var q = state.qualities[state.qualIdx];
    if (!q) { return; }
    clearLoadWatchdog();
    destroyMse();
    state.pendingSeekTime = seekToSec || 0;
    el.btnQual.textContent = q.label;
    el.loadingSub.textContent = q.label + " yükleniyor…";
    el.playerLoading.className = "player-loading";

    var mySession = state.playSession;
    var attemptedIdx = state.qualIdx;

    try { el.video.pause(); } catch (e) {}
    try { el.video.removeAttribute("src"); } catch (e) {}
    el.video.innerHTML = "";

    var src = document.createElement("source");
    src.src = q.url;
    if (q.mode === "dash") {
      var opt = encodeURIComponent(JSON.stringify({ mediaTransportType: "MPEG-DASH" }));
      src.type = "application/dash+xml;mediaOption=" + opt;
      dlog("DASH_START " + state.playingItem.id + " " + q.label);
    } else {
      src.type = "video/mp4";
      dlog("MP4_START " + state.playingItem.id + " " + q.label);
    }
    src.addEventListener("error", function () {
      if (state.mode === "player" && state.playSession === mySession && state.qualIdx === attemptedIdx) {
        dlog("SRC_ERR " + q.label);
        fallbackFromDashOrMp4("src_err");
      }
    });
    el.video.appendChild(src);
    el.video.load();
    try { el.video.play(); } catch (e) {}

    timers.loadWatchdog = window.setTimeout(function () {
      if (state.mode === "player" && state.playSession === mySession && state.qualIdx === attemptedIdx && el.video.readyState < 2) {
        dlog("WATCHDOG_FALLBACK " + q.label + " rs=" + el.video.readyState);
        fallbackFromDashOrMp4("timeout");
      }
    }, 7000);
  }

  function fallbackFromDashOrMp4(reason) {
    var curQ = state.qualities[state.qualIdx];
    if (curQ && curQ.mode === "dash") {
      /* Jump straight to MP4 fallback instead of waiting on 3 DASH modes! */
      var i;
      for (i = 0; i < state.qualities.length; i++) {
        if (state.qualities[i].mode === "mp4") {
          state.qualIdx = i;
          showToast("HD DASH açılamadı (" + reason + "), " + state.qualities[i].label + " açılıyor…", 2200);
          loadCurrentQuality(el.video.currentTime || state.pendingSeekTime || 0);
          return;
        }
      }
    }
    fallbackQuality();
  }

  function fallbackQuality() {
    if (state.qualIdx + 1 < state.qualities.length) {
      var prevLabel = state.qualities[state.qualIdx].label;
      state.qualIdx++;
      showToast(prevLabel + " açılamadı, " + state.qualities[state.qualIdx].label + " deneniyor…", 2200);
      loadCurrentQuality(el.video.currentTime || state.pendingSeekTime || 0);
    } else {
      el.loadingSub.textContent = "Bu video bu cihazda oynatılamadı.";
    }
  }

  function cycleQuality() {
    if (state.qualities.length <= 1) {
      showToast("Tek kalite mevcut: " + (state.qualities[0] ? state.qualities[0].label : "-"), 1800);
      return;
    }
    var pos = el.video.currentTime || 0;
    state.qualIdx = (state.qualIdx + 1) % state.qualities.length;
    state.prefQuality = state.qualities[state.qualIdx].label;
    saveJson(STORAGE_QUAL, state.prefQuality);
    showToast("Kalite: " + state.qualities[state.qualIdx].label, 1800);
    loadCurrentQuality(pos);
  }

  function openVideo(item) {
    if (!item || !item.id) { return; }
    clearLoadWatchdog();
    destroyMse();
    if (timers.autoNext) { window.clearTimeout(timers.autoNext); timers.autoNext = null; }

    var mySession = ++state.playSession;
    state.mode = "player";
    state.playingItem = item;
    state.qualities = [];
    state.qualIdx = 0;
    state.segments = [];
    state.skippedSegs = {};
    state.related = [];
    state.relOpen = false;
    state.relIdx = 0;

    el.browseView.className = "browse-view hidden";
    el.playerView.className = "player-view";
    el.relDrawer.className = "rel-drawer hidden";
    el.sbMarkers.innerHTML = "";
    el.seekFill.style.width = "0%";
    el.seekBuf.style.width = "0%";
    el.posdTime.textContent = "00:00 / 00:00";

    el.loadingTitle.textContent = item.title || "Video yükleniyor…";
    el.loadingSub.textContent = "Reklamsız akış ve SponsorBlock hazırlanıyor…";
    el.playerLoading.className = "player-loading";
    el.posdTitle.textContent = item.title || "";
    el.posdMeta.textContent = item.author || "";
    updatePlayerFavBtn();
    updateSbBtn();
    showPlayerOsd(true);

    dlog("OPEN_VIDEO " + item.id);
    lunaCall("resolve", { videoId: item.id }, function (res) {
      if (state.mode !== "player" || state.playSession !== mySession) { return; }
      if (!res || !res.returnValue || !res.qualities || res.qualities.length === 0) {
        dlog("RESOLVE_FAIL " + item.id + " " + (res && res.errorText));
        el.loadingSub.textContent = (res && res.errorText) ? res.errorText : "Video açılamadı.";
        return;
      }

      state.playingItem = {
        id: res.videoId,
        title: res.title || item.title,
        author: res.author || item.author,
        duration: item.duration || fmtTime(res.durationSec),
        durationSec: res.durationSec || 0,
        views: item.views || "",
        thumb: res.thumb
      };
      pushHistory(state.playingItem);

      state.qualities = res.qualities;
      state.qualIdx = pickPreferredQualityIdx(res.qualities);
      state.segments = res.segments || [];
      el.posdTitle.textContent = state.playingItem.title;
      el.posdMeta.textContent = state.playingItem.author + (state.segments.length ? (" · " + state.segments.length + " SponsorBlock bölümü") : " · Reklamsız");
      updatePlayerFavBtn();
      updateSbBtn();
      renderSbMarkers();
      loadCurrentQuality(0);

      lunaCall("related", { videoId: item.id }, function (relRes) {
        if (state.mode === "player" && state.playSession === mySession && relRes && relRes.returnValue && relRes.items) {
          state.related = relRes.items;
          if (state.relOpen) { renderRelated(); }
        }
      }, null, 9000);
    }, function (err) {
      if (state.playSession === mySession) { el.loadingSub.textContent = err; }
    }, 11000);
  }

  function closePlayer() {
    state.playSession++;
    clearLoadWatchdog();
    destroyMse();
    if (timers.autoNext) { window.clearTimeout(timers.autoNext); timers.autoNext = null; }
    if (timers.osd) { window.clearTimeout(timers.osd); timers.osd = null; }
    try { el.video.pause(); } catch (e) {}
    try { el.video.removeAttribute("src"); } catch (e) {}
    el.video.innerHTML = "";
    try { el.video.load(); } catch (e) {}

    state.mode = "browse";
    state.relOpen = false;
    el.playerView.className = "player-view hidden";
    el.browseView.className = "browse-view";
    renderGrid();
  }

  function renderRelated() {
    if (state.related.length === 0) {
      el.relRow.innerHTML = '<div style="padding:20px;font-size:17px;color:#9ba4b3;">Önerilen video yükleniyor…</div>';
      return;
    }
    var start = Math.max(0, Math.min(state.relIdx - 1, Math.max(0, state.related.length - 4)));
    var end = Math.min(state.related.length, start + 4);
    var html = "";
    var i, r, cls;
    for (i = start; i < end; i++) {
      r = state.related[i];
      cls = "rcard" + (i === state.relIdx ? " rcard-focus" : "");
      html += '<div class="' + cls + '" data-ridx="' + i + '">'
        + '<img class="rthumb" src="' + escapeHtml(r.thumb) + '">'
        + '<div class="rtitle">' + escapeHtml(r.title) + "</div></div>";
    }
    el.relRow.innerHTML = html;
  }

  function openRelatedDrawer() {
    state.relOpen = true;
    state.relIdx = 0;
    hidePlayerOsd();
    el.relDrawer.className = "rel-drawer";
    renderRelated();
  }

  function closeRelatedDrawer() {
    state.relOpen = false;
    el.relDrawer.className = "rel-drawer hidden";
    showPlayerOsd(false);
  }

  function togglePlayPause() {
    if (el.video.paused) {
      try { el.video.play(); } catch (e) {}
      el.btnPlay.textContent = "❚❚ Duraklat";
      showPlayerOsd(false);
    } else {
      try { el.video.pause(); } catch (e) {}
      el.btnPlay.textContent = "▶ Oynat";
      showPlayerOsd(true);
    }
  }

  function seekToAbsolute(targetSec) {
    var dur = (el.video.duration && isFinite(el.video.duration)) ? el.video.duration : ((state.playingItem && state.playingItem.durationSec) || 0);
    if (!dur || dur <= 0) { return; }
    var target = Math.max(0, Math.min(dur - 1, targetSec));
    if (mse.active) { handleMseSeek(target); }
    try { el.video.currentTime = target; } catch (e) {}
    showPlayerOsd(false);
  }

  function seekBy(deltaSec) {
    seekToAbsolute((el.video.currentTime || 0) + deltaSec);
  }

  /* Video Events + Real-Time SponsorBlock Skip */
  el.video.addEventListener("playing", function () {
    clearLoadWatchdog();
    dlog("PLAYING " + (state.playingItem ? state.playingItem.id : "") + " t=" + Math.round(el.video.currentTime || 0));
    el.playerLoading.className = "player-loading hidden";
    el.btnPlay.textContent = "❚❚ Duraklat";
    if (state.pendingSeekTime > 1 && Math.abs((el.video.currentTime || 0) - state.pendingSeekTime) > 2) {
      var pt = state.pendingSeekTime;
      state.pendingSeekTime = 0;
      seekToAbsolute(pt);
    } else {
      state.pendingSeekTime = 0;
    }
    renderSbMarkers();
    showPlayerOsd(false);
  });

  el.video.addEventListener("loadeddata", function () {
    clearLoadWatchdog();
    dlog("LOADEDDATA rs=" + el.video.readyState);
  });

  el.video.addEventListener("loadedmetadata", function () {
    renderSbMarkers();
  });

  el.video.addEventListener("waiting", function () {
    if (state.mode === "player") {
      el.loadingSub.textContent = "Ara belleğe alınıyor…";
      el.playerLoading.className = "player-loading";
    }
  });

  el.video.addEventListener("error", function () {
    if (state.mode !== "player") { return; }
    var code = el.video.error ? el.video.error.code : 0;
    dlog("VIDEO_ERR code=" + code);
    fallbackFromDashOrMp4("video_err_" + code);
  });

  el.video.addEventListener("timeupdate", function () {
    if (state.mode !== "player") { return; }
    var cur = el.video.currentTime || 0;
    var dur = (el.video.duration && isFinite(el.video.duration)) ? el.video.duration : ((state.playingItem && state.playingItem.durationSec) || 0);

    if (state.sbEnabled && state.segments.length > 0) {
      var i, seg, key;
      for (i = 0; i < state.segments.length; i++) {
        seg = state.segments[i];
        key = seg.start + "_" + seg.end;
        if (!state.skippedSegs[key] && cur >= seg.start && cur < seg.end - 0.6) {
          state.skippedSegs[key] = true;
          var jump = Math.round(seg.end - cur);
          seekToAbsolute(seg.end);
          showToast(seg.label + " geçildi (+" + jump + " sn)", 2400);
          break;
        }
      }
    }

    if (dur > 0) {
      var bucket = Math.floor(cur / 5) * 5;
      if (bucket > 0 && bucket !== state.lastLogSec && bucket <= 20) {
        state.lastLogSec = bucket;
        dlog("PLAY_PROGRESS t=" + bucket + "/" + Math.round(dur) + " mode=" + (mse.active ? "mse" : "mp4"));
      }
      el.seekFill.style.width = Math.min(100, (cur / dur) * 100).toFixed(2) + "%";
      el.posdTime.textContent = fmtTime(cur) + " / " + fmtTime(dur);
      try {
        if (el.video.buffered && el.video.buffered.length > 0) {
          var bEnd = el.video.buffered.end(el.video.buffered.length - 1);
          el.seekBuf.style.width = Math.min(100, (bEnd / dur) * 100).toFixed(2) + "%";
        }
      } catch (e) {}
    }
  });

  el.video.addEventListener("ended", function () {
    if (state.mode !== "player") { return; }
    dlog("ENDED t=" + Math.round(el.video.currentTime || 0));
    if (state.related.length > 0) {
      var nxt = state.related[0];
      showToast("Sonraki: " + nxt.title, 4000);
      timers.autoNext = window.setTimeout(function () {
        if (state.mode === "player") { openVideo(nxt); }
      }, 4200);
    } else {
      showPlayerOsd(true);
    }
  });

  /* =========================================================================
     MAGIC REMOTE & CLICK HANDLERS
     ========================================================================= */
  el.btnAccount.addEventListener("click", openAuthModal);
  el.btnAuthClose.addEventListener("click", closeAuthModal);
  el.btnAuthLogout.addEventListener("click", doLogout);

  el.navTabs.addEventListener("click", function (ev) {
    var t = ev.target;
    if (t && t.getAttribute && t.getAttribute("data-tab") !== null) {
      loadCategory(parseInt(t.getAttribute("data-tab"), 10));
    }
  });

  el.recentChips.addEventListener("click", function (ev) {
    var t = ev.target;
    if (t && t.getAttribute && t.getAttribute("data-rq")) {
      runSearch(t.getAttribute("data-rq"));
    }
  });

  function applyKbItem(item) {
    if (typeof item === "string") {
      if (state.query.length < 40) { state.query += item; }
      renderKeyboard();
    } else if (item.act === "space") {
      if (state.query.length > 0 && state.query.charAt(state.query.length - 1) !== " ") { state.query += " "; }
      renderKeyboard();
    } else if (item.act === "bs") {
      state.query = state.query.slice(0, -1);
      renderKeyboard();
    } else if (item.act === "clear") {
      state.query = "";
      renderKeyboard();
    } else if (item.act === "go") {
      runSearch(state.query);
    }
  }

  el.kbGrid.addEventListener("click", function (ev) {
    var t = ev.target;
    if (t && t.getAttribute && t.getAttribute("data-r") !== null) {
      state.kbRow = parseInt(t.getAttribute("data-r"), 10);
      state.kbCol = parseInt(t.getAttribute("data-c"), 10);
      applyKbItem(KB_LAYOUT[state.kbRow][state.kbCol]);
    }
  });

  el.cardGrid.addEventListener("click", function (ev) {
    var node = ev.target;
    while (node && node !== el.cardGrid) {
      if (node.getAttribute && node.getAttribute("data-idx") !== null) {
        var idx = parseInt(node.getAttribute("data-idx"), 10);
        if (state.items[idx]) {
          state.gridIdx = idx;
          openVideo(state.items[idx]);
        }
        return;
      }
      node = node.parentNode;
    }
  });

  el.videoHit.addEventListener("click", function () {
    if (state.relOpen) { closeRelatedDrawer(); return; }
    if (!state.osdVisible) { showPlayerOsd(false); } else { togglePlayPause(); }
  });

  el.seekWrap.addEventListener("click", function (ev) {
    var dur = (el.video.duration && isFinite(el.video.duration)) ? el.video.duration : ((state.playingItem && state.playingItem.durationSec) || 0);
    if (!dur || dur <= 0) { return; }
    var rect = el.seekWrap.getBoundingClientRect();
    var frac = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
    seekToAbsolute(frac * dur);
  });

  el.btnPlay.addEventListener("click", togglePlayPause);
  el.btnRel.addEventListener("click", function () {
    if (state.relOpen) { closeRelatedDrawer(); } else { openRelatedDrawer(); }
  });
  el.btnFav.addEventListener("click", function () { toggleFavItem(state.playingItem); });
  el.btnSb.addEventListener("click", function () {
    state.sbEnabled = !state.sbEnabled;
    updateSbBtn();
    showToast("SponsorBlock " + (state.sbEnabled ? "açıldı" : "kapatıldı"), 1800);
  });
  el.btnQual.addEventListener("click", cycleQuality);

  el.relRow.addEventListener("click", function (ev) {
    var node = ev.target;
    while (node && node !== el.relRow) {
      if (node.getAttribute && node.getAttribute("data-ridx") !== null) {
        var idx = parseInt(node.getAttribute("data-ridx"), 10);
        if (state.related[idx]) { openVideo(state.related[idx]); }
        return;
      }
      node = node.parentNode;
    }
  });

  /* Remote Control Keys */
  function cleanExit() {
    closePlayer();
    stopAuthPoll();
    stopKeepAlive();
    if (window.PalmSystem && typeof window.PalmSystem.platformBack === "function") {
      window.PalmSystem.platformBack();
    } else {
      window.close();
    }
  }

  document.addEventListener("keydown", function (ev) {
    var k = ev.keyCode;
    if (k === 1536 || k === 1537) { return; }

    /* AUTH MODAL KEYS */
    if (state.authOpen) {
      if (k === 461 || k === 27 || k === 8 || k === 13) {
        ev.preventDefault();
        closeAuthModal();
      } else if (k === 403 && state.signedIn) {
        ev.preventDefault();
        doLogout();
      }
      return;
    }

    if (state.mode === "browse" && state.kbOpen && k >= 65 && k <= 90 && !ev.ctrlKey && !ev.altKey) {
      ev.preventDefault();
      if (state.query.length < 40) { state.query += String.fromCharCode(k); renderKeyboard(); }
      return;
    }

    /* PLAYER MODE KEYS */
    if (state.mode === "player") {
      if (k === 461 || k === 27 || k === 8) {
        ev.preventDefault();
        if (timers.autoNext) { window.clearTimeout(timers.autoNext); timers.autoNext = null; showToast("Otomatik oynatma iptal edildi", 1500); return; }
        if (state.relOpen) { closeRelatedDrawer(); return; }
        closePlayer();
        return;
      }
      if (state.relOpen) {
        if (k === 37) { ev.preventDefault(); state.relIdx = (state.relIdx - 1 + state.related.length) % Math.max(1, state.related.length); renderRelated(); return; }
        if (k === 39) { ev.preventDefault(); state.relIdx = (state.relIdx + 1) % Math.max(1, state.related.length); renderRelated(); return; }
        if (k === 38) { ev.preventDefault(); closeRelatedDrawer(); return; }
        if (k === 13) { ev.preventDefault(); if (state.related[state.relIdx]) { openVideo(state.related[state.relIdx]); } return; }
        return;
      }
      if (k === 13 || k === 415 || k === 19 || k === 32) { ev.preventDefault(); togglePlayPause(); return; }
      if (k === 37 || k === 412) { ev.preventDefault(); seekBy(-10); return; }
      if (k === 39 || k === 417) { ev.preventDefault(); seekBy(10); return; }
      if (k === 40) { ev.preventDefault(); openRelatedDrawer(); return; }
      if (k === 38) { ev.preventDefault(); if (state.osdVisible) { hidePlayerOsd(); } else { showPlayerOsd(false); } return; }
      if (k === 403) { ev.preventDefault(); toggleFavItem(state.playingItem); return; }
      if (k === 405) { ev.preventDefault(); state.sbEnabled = !state.sbEnabled; updateSbBtn(); showToast("SponsorBlock " + (state.sbEnabled ? "açıldı" : "kapatıldı"), 1800); return; }
      if (k === 406) { ev.preventDefault(); cycleQuality(); return; }
      return;
    }

    /* BROWSE MODE KEYS */
    if (k === 461 || k === 27) {
      ev.preventDefault();
      if (state.kbOpen) { closeSearchDrawer(); return; }
      var now = Date.now();
      if (now < state.backArmUntil) { cleanExit(); return; }
      state.backArmUntil = now + 2400;
      showToast("Çıkmak için tekrar Geri tuşuna basın", 2400);
      return;
    }

    if (k === 404) { /* Green => Account / Sign-in */
      ev.preventDefault();
      openAuthModal();
      return;
    }

    if (k === 405) { /* Yellow => Quick Search */
      ev.preventDefault();
      if (state.kbOpen) { closeSearchDrawer(); } else { openSearchDrawer(); }
      return;
    }

    if (k === 403 && state.zone === "grid" && state.items[state.gridIdx]) {
      ev.preventDefault();
      toggleFavItem(state.items[state.gridIdx]);
      return;
    }

    if (state.zone === "nav") {
      if (k === 37) { ev.preventDefault(); loadCategory((state.tabIdx - 1 + state.tabs.length) % state.tabs.length); return; }
      if (k === 39) { ev.preventDefault(); loadCategory((state.tabIdx + 1) % state.tabs.length); return; }
      if (k === 40) {
        ev.preventDefault();
        if (state.kbOpen) { state.zone = "kb"; renderNav(); renderKeyboard(); }
        else if (state.items.length > 0) { state.zone = "grid"; renderNav(); renderGrid(); }
        return;
      }
      if (k === 13) { ev.preventDefault(); loadCategory(state.tabIdx); return; }
      return;
    }

    if (state.zone === "kb") {
      var rLen = KB_LAYOUT[state.kbRow].length;
      if (k === 37) { ev.preventDefault(); state.kbCol = (state.kbCol - 1 + rLen) % rLen; renderKeyboard(); return; }
      if (k === 39) { ev.preventDefault(); state.kbCol = (state.kbCol + 1) % rLen; renderKeyboard(); return; }
      if (k === 38) {
        ev.preventDefault();
        if (state.kbRow === 0) { state.zone = "nav"; renderNav(); renderKeyboard(); return; }
        state.kbRow--;
        if (state.kbCol >= KB_LAYOUT[state.kbRow].length) { state.kbCol = KB_LAYOUT[state.kbRow].length - 1; }
        renderKeyboard();
        return;
      }
      if (k === 40) {
        ev.preventDefault();
        if (state.kbRow === KB_LAYOUT.length - 1) {
          if (state.items.length > 0) { state.zone = "grid"; renderKeyboard(); renderGrid(); }
          return;
        }
        state.kbRow++;
        if (state.kbCol >= KB_LAYOUT[state.kbRow].length) { state.kbCol = KB_LAYOUT[state.kbRow].length - 1; }
        renderKeyboard();
        return;
      }
      if (k === 13) { ev.preventDefault(); applyKbItem(KB_LAYOUT[state.kbRow][state.kbCol]); return; }
      if (k === 8) { ev.preventDefault(); state.query = state.query.slice(0, -1); renderKeyboard(); return; }
      return;
    }

    if (state.zone === "grid") {
      if (k === 37) { ev.preventDefault(); if (state.gridIdx > 0) { state.gridIdx--; renderGrid(); } return; }
      if (k === 39) { ev.preventDefault(); if (state.gridIdx + 1 < state.items.length) { state.gridIdx++; renderGrid(); } return; }
      if (k === 38) {
        ev.preventDefault();
        if (state.gridIdx < COLS) {
          state.zone = state.kbOpen ? "kb" : "nav";
          renderNav();
          if (state.kbOpen) { renderKeyboard(); }
          renderGrid();
        } else {
          state.gridIdx -= COLS;
          renderGrid();
        }
        return;
      }
      if (k === 40) { ev.preventDefault(); if (state.gridIdx + COLS < state.items.length) { state.gridIdx += COLS; renderGrid(); } return; }
      if (k === 33) { ev.preventDefault(); state.gridIdx = Math.max(0, state.gridIdx - PAGE_SIZE); renderGrid(); return; }
      if (k === 34) { ev.preventDefault(); state.gridIdx = Math.min(state.items.length - 1, state.gridIdx + PAGE_SIZE); renderGrid(); return; }
      if (k === 13 && state.items[state.gridIdx]) { ev.preventDefault(); openVideo(state.items[state.gridIdx]); }
    }
  });

  document.addEventListener("mousewheel", function (ev) {
    if (state.mode !== "browse" || state.authOpen || state.items.length === 0) { return; }
    var pageSize = state.kbOpen ? COLS : PAGE_SIZE;
    if (ev.wheelDelta < 0) {
      state.gridIdx = Math.min(state.items.length - 1, state.gridIdx + pageSize);
      renderGrid();
    } else if (ev.wheelDelta > 0) {
      state.gridIdx = Math.max(0, state.gridIdx - pageSize);
      renderGrid();
    }
  });

  window.addEventListener("beforeunload", function () {
    closePlayer();
    stopAuthPoll();
    stopKeepAlive();
  });

  function handleLaunchParams(raw) {
    try {
      var p = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (p && p.playVideoId && String(p.playVideoId).length === 11) {
        openVideo({ id: String(p.playVideoId), title: p.title || "Video" });
        return true;
      }
    } catch (e) {}
    return false;
  }

  document.addEventListener("webOSRelaunch", function (ev) {
    if (ev && ev.detail) { handleLaunchParams(ev.detail); }
  });

  /* Boot */
  state.favs = loadJson(STORAGE_FAVS, []);
  state.history = loadJson(STORAGE_HIST, []);
  state.recentSearches = loadJson(STORAGE_SEARCH, ["Barış Özcan", "Belgesel Türkçe", "Müzik"]);
  state.prefQuality = loadJson(STORAGE_QUAL, "720p HD");

  updateAccountUi();
  startKeepAlive(function (kaRes) {
    dlog("BOOT_OK mse=" + (!!getMediaSourceCtor()));
    var autoPlayed = false;
    if (window.PalmSystem && window.PalmSystem.launchParams) {
      autoPlayed = handleLaunchParams(window.PalmSystem.launchParams);
    }
    lunaCall("authStatus", {}, function (res) {
      if (res && res.returnValue && res.signedIn) {
        state.signedIn = true;
        state.accountName = res.accountName || "YouTube Hesabı";
        state.accountHandle = res.accountHandle || "";
        updateAccountUi();
      }
      if (!autoPlayed) { loadCategory(1); }
    }, function () {
      if (!autoPlayed) { loadCategory(1); }
    }, 6000);
  });
}());
