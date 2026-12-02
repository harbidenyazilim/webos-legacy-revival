/* Uydu TV v1.4.0 — Smart Categorized Channels & Fast Live TV for LG webOS 2.2 (strict ES5) */
(function () {
  "use strict";

  var SERVICE = "luna://org.local.uydutv.service/";
  var NORMAL_ROWS = 10;
  var KB_ROWS = 6;
  var OSD_HIDE_MS = 3500;
  var SINGLE_SAME_TP_MS = 100;
  var SINGLE_ZAP_MS = 160;
  var RAPID_BROWSE_MS = 280;
  var RAPID_WINDOW_MS = 650;
  var SETTLE_RECALL_MS = 1200;
  var DEAD_SIGNAL_MS = 4500;
  var CURSOR_DISMISS_GUARD_MS = 420;
  var DIGIT_TIMEOUT_MS = 750;
  var EPG_DELAY_MS = 180;
  var LIST_EPG_DELAY_MS = 220;
  var FAV_STORAGE_KEY = "uydutv_local_favs_v1";
  var DEAD_STORAGE_KEY = "uydutv_dead_v1";

  var CAT_THEMES = {
    ulusal:   { label: "ULUSAL",   tab: "Ulusal",   accent: "#cf0652", light: "#ff6699", bg: "rgba(38, 16, 26, 0.93)", border: "rgba(207, 6, 82, 0.65)",  pillBg: "rgba(207, 6, 82, 0.28)" },
    haber:    { label: "HABER",    tab: "Haber",    accent: "#1e88e5", light: "#64b5f6", bg: "rgba(14, 24, 38, 0.93)", border: "rgba(30, 136, 229, 0.65)", pillBg: "rgba(30, 136, 229, 0.28)" },
    spor:     { label: "SPOR",     tab: "Spor",     accent: "#00c853", light: "#69f0ae", bg: "rgba(14, 32, 22, 0.93)", border: "rgba(0, 200, 83, 0.65)",  pillBg: "rgba(0, 200, 83, 0.26)" },
    belgesel: { label: "BELGESEL", tab: "Belgesel", accent: "#f59e0b", light: "#fcd34d", bg: "rgba(34, 26, 14, 0.93)", border: "rgba(245, 158, 11, 0.65)", pillBg: "rgba(245, 158, 11, 0.26)" },
    cocuk:    { label: "ÇOCUK",    tab: "Çocuk",    accent: "#00bcd4", light: "#67e8f9", bg: "rgba(13, 30, 36, 0.93)", border: "rgba(0, 188, 212, 0.65)", pillBg: "rgba(0, 188, 212, 0.26)" },
    muzik:    { label: "MÜZİK",    tab: "Müzik",    accent: "#d946ef", light: "#f0abfc", bg: "rgba(32, 16, 36, 0.93)", border: "rgba(217, 70, 239, 0.65)", pillBg: "rgba(217, 70, 239, 0.26)" },
    yerel:    { label: "YEREL",    tab: "Yerel",    accent: "#14b8a6", light: "#5eead4", bg: "rgba(14, 30, 30, 0.93)", border: "rgba(20, 184, 166, 0.60)", pillBg: "rgba(20, 184, 166, 0.24)" },
    radyo:    { label: "RADYO",    tab: "Radyo",    accent: "#6366f1", light: "#a5b4fc", bg: "rgba(20, 20, 38, 0.93)", border: "rgba(99, 102, 241, 0.60)", pillBg: "rgba(99, 102, 241, 0.26)" }
  };

  var TABS = [
    { key: "all", label: "Tümü" },
    { key: "ulusal", label: "Ulusal" },
    { key: "haber", label: "Haber" },
    { key: "spor", label: "Spor" },
    { key: "belgesel", label: "Belgesel" },
    { key: "cocuk", label: "Çocuk" },
    { key: "muzik", label: "Müzik" },
    { key: "yerel", label: "Yerel" },
    { key: "fav", label: "Favori ★" },
    { key: "radio", label: "Radyo" }
  ];

  var POPULAR_KEYS = [
    /* Ulusal (1..25) */
    "trt1", "kanald", "atv", "show", "startv", "now", "tv8", "kanal7",
    "beyaztv", "360", "tv2", "a2", "cnbce", "trt2", "trt4k", "tv4",
    "flashtv", "showmax", "tgrt", "showturk", "kanal1", "trtturk", "trtavaz",
    "eurod", "eurostar",
    /* Haber (26..52) */
    "ntv", "cnnturk", "haberturk", "trthaber", "ahaber", "szc", "halktv",
    "haberglobal", "tv100", "tele1", "tgrthaber", "24", "ulketv",
    "bloomberght", "krttv", "tvnet", "ekoturk", "apara", "ekoltv",
    "liderhaber", "benguturk", "akittv", "gzt", "ulusal1tv", "trtworld",
    /* Spor (53..62) */
    "trtspor", "trtsporyildiz", "aspor", "tv85", "htspor", "beinsportshaber",
    "fbtv", "taytv", "trt3spor",
    /* Belgesel (63..72) */
    "trtbelgesel", "dmax", "tlc", "tgrtbelgesel", "habitattv", "ciftcitv",
    "agrotv", "tarimormanekrani", "cgtndocumentary",
    /* Çocuk (73..80) */
    "trtcocuk", "cartoonnetwork", "minikacocuk", "minikago",
    "trtdiyanetcocuk", "trtgenc", "trteba", "zaroktv",
    /* Müzik (81..88) */
    "dreamturk", "powerturktv", "nr1turktv", "trtmuzik", "tmbtv", "ekinturktv"
  ];

  var POPULAR_RANK_MAP = {};
  (function () {
    var i;
    for (i = 0; i < POPULAR_KEYS.length; i++) {
      POPULAR_RANK_MAP[POPULAR_KEYS[i]] = i + 1;
    }
  }());

  var FOREIGN_PROMO_KEYS = {
    turksattanitim: 1, kabloinfo: 1, nhkworldjpn: 1, cgtn: 1, rtrplaneta: 1,
    russia24: 1, ntvstyle: 1, ntvpravo: 1, ntvserial: 1, ntvmir: 1,
    domashniyinternational: 1, izvestiya: 1, reninternational: 1, stsinternational: 1,
    peretsinternational: 1, "5international": 1, tntint: 1, tntmusic: 1, umka: 1,
    startepic: 1, startair: 1, startworld: 1, moscow24: 1, rtvi: 1,
    alquranalkareemtv: 1, alquranalkareem: 1, alsunnahalnabawiyah: 1,
    alsunnahalnabawiyahtv: 1, alhadathnewschannel: 1, alzahratv: 1,
    witnesseye: 1, persianaturkiye: 1, "24kztv": 1, freedom: 1, luystv: 1,
    anews: 1, trtarabi: 1, trtkurdi: 1
  };

  var KB_LAYOUT = [
    ["A", "B", "C", "Ç", "D", "E", "F", "G", "Ğ", "H", "I", "İ", "J", "K"],
    ["L", "M", "N", "O", "Ö", "P", "R", "S", "Ş", "T", "U", "Ü", "V", "Y"],
    ["Z", "W", "X", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
    [
      { label: "Boşluk", act: "space", wide: true },
      { label: "Sil ⌫", act: "bs", wide: true },
      { label: "Temizle", act: "clear", wide: true },
      { label: "Listeye İn ▼", act: "done", wide: true }
    ]
  ];

  var el = {
    stage: document.getElementById("stage"),
    bootCard: document.getElementById("boot-card"),
    bootMsg: document.getElementById("boot-msg"),
    digitBox: document.getElementById("digit-box"),
    digitNum: document.getElementById("digit-num"),
    digitMatch: document.getElementById("digit-match"),
    toast: document.getElementById("toast"),
    osd: document.getElementById("osd"),
    osdAccent: document.getElementById("osd-accent"),
    osdNumCol: document.getElementById("osd-num-col"),
    osdNum: document.getElementById("osd-num"),
    osdMode: document.getElementById("osd-mode"),
    osdName: document.getElementById("osd-name"),
    osdBadges: document.getElementById("osd-badges"),
    osdEpg: document.getElementById("osd-epg"),
    epgNowTitle: document.getElementById("epg-now-title"),
    epgNowTime: document.getElementById("epg-now-time"),
    epgFill: document.getElementById("epg-fill"),
    epgNext: document.getElementById("epg-next"),
    osdDot: document.getElementById("osd-dot"),
    osdStatus: document.getElementById("osd-status"),
    osdTiming: document.getElementById("osd-timing"),
    osdClock: document.getElementById("osd-clock"),
    osdCount: document.getElementById("osd-count"),
    actList: document.getElementById("act-list"),
    actPrev: document.getElementById("act-prev"),
    actAudio: document.getElementById("act-audio"),
    actInfo: document.getElementById("act-info"),
    listPanel: document.getElementById("list-panel"),
    searchBox: document.getElementById("search-box"),
    searchText: document.getElementById("search-text"),
    listTabs: document.getElementById("list-tabs"),
    kbWrap: document.getElementById("kb-wrap"),
    kbGrid: document.getElementById("kb-grid"),
    listRows: document.getElementById("list-rows"),
    listEpg: document.getElementById("list-epg"),
    listPos: document.getElementById("list-pos"),
    infoPanel: document.getElementById("info-panel"),
    infoProg: document.getElementById("info-prog"),
    infoProgTitle: document.getElementById("info-prog-title"),
    infoProgTime: document.getElementById("info-prog-time"),
    infoProgDesc: document.getElementById("info-prog-desc"),
    infoBody: document.getElementById("info-body")
  };

  var state = {
    ready: false,
    broadcastId: null,
    channelModeName: "Uydu",
    rawChannels: [],
    allChannels: [],
    radioChannels: [],
    byId: {},
    byNum: {},
    zapList: [],
    zapPos: -1,
    currentId: null,
    previousId: null,
    settledChannelId: null,
    previewChannel: null,
    browsingChannel: null,
    lastStepAt: 0,
    stepBurstCount: 0,
    lastTp: "",
    tuning: false,
    tuneSeq: 0,
    tunerLock: false,
    videoState: "unknown",
    callMs: null,
    lockMs: null,
    videoMs: null,
    sameTpLast: false,
    osdVisible: false,
    epgById: {},
    epgPreloadRunning: false,
    localFavs: {},
    deadChannels: {},
    listOpen: false,
    tabIndex: 0,
    filtered: [],
    listCursor: 0,
    searchQuery: "",
    kbOpen: false,
    kbRow: 0,
    kbCol: 0,
    infoOpen: false,
    digits: "",
    backArmUntil: 0,
    audioLangs: [],
    audioIdx: 0,
    keyHistory: [],
    cursorVisible: false,
    cursorHiddenAt: 0,
    lastWheelAt: 0,
    suspended: false
  };

  var timers = {
    osd: null,
    zap: null,
    digit: null,
    toast: null,
    epg: null,
    listEpg: null,
    settle: null,
    deadCheck: null
  };

  var watchBridge = null;
  var rowPool = [];

  function normText(str) {
    return String(str || "")
      .replace(/İ/g, "i").replace(/I/g, "i").replace(/ı/g, "i")
      .replace(/Ş/g, "s").replace(/ş/g, "s")
      .replace(/Ğ/g, "g").replace(/ğ/g, "g")
      .replace(/Ü/g, "u").replace(/ü/g, "u")
      .replace(/Ö/g, "o").replace(/ö/g, "o")
      .replace(/Ç/g, "c").replace(/ç/g, "c")
      .toLowerCase();
  }

  function loadLocalFavs() {
    try {
      var raw = window.localStorage.getItem(FAV_STORAGE_KEY);
      if (raw) { state.localFavs = JSON.parse(raw) || {}; }
    } catch (e) {
      state.localFavs = {};
    }
  }

  function saveLocalFavs() {
    try {
      window.localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(state.localFavs));
    } catch (e) {}
  }

  function isFav(ch) {
    return !!(ch && (ch.fav || state.localFavs[ch.id]));
  }

  function loadDeadChannels() {
    try {
      var raw = window.localStorage.getItem(DEAD_STORAGE_KEY);
      if (raw) { state.deadChannels = JSON.parse(raw) || {}; }
    } catch (e) {
      state.deadChannels = {};
    }
  }

  function saveDeadChannels() {
    try {
      window.localStorage.setItem(DEAD_STORAGE_KEY, JSON.stringify(state.deadChannels));
    } catch (e) {}
  }

  function baseKey(normName) {
    var s = String(normName || "");
    if (s !== "trt 4k" && s !== "trt4k") {
      s = s.replace(/\s+(hd|sd|uhd|4k)\b/g, "");
    }
    return s.replace(/[^a-z0-9]/g, "");
  }

  function isJunkChannel(ch) {
    if (!ch || ch.scr || ch.skip) { return true; }
    var name = String(ch.name || "").replace(/^\s+|\s+$/g, "");
    if (!name || /^[-._\s0-9]+$/.test(name)) { return true; }
    var n = normText(name);
    if (/\b(test|oad|dvbssu|ssu|suspend|replacement|dmdu|bu_t|hd3501|hm9506|dt61420|ticari)\b/.test(n)) {
      return true;
    }
    if (/^tivibu\s*spor/.test(n)) { return true; }
    return false;
  }

  function classifyChannel(ch) {
    if (ch.type === 7) { return "radyo"; }
    var n = ch._n || normText(ch.name);
    var k = ch._k || baseKey(n);

    if (k === "tv85" || /(spor|sport|\bfb tv|\bbjk|\bgs tv|t\.a\.y|tay tv|yaristayiz)/.test(n)) {
      return "spor";
    }
    if (k === "trtgenc" || k === "umka" || /(cocuk|cartoon|minika|zarok|\beba\b|stoon)/.test(n)) {
      return "cocuk";
    }
    if (/(muzik|music|dream turk|powerturk|power turk|\bnr1|\bkral|\btmb\b|ekinturk)/.test(n)) {
      return "muzik";
    }
    if (/(belgesel|dmax|\btlc\b|habitat|ciftci|agro|tarim|yaban|documentary|somine)/.test(n)) {
      return "belgesel";
    }
    if (k === "ntv" || k === "24" || /(haber|\bcnn|szc|sozcu|halk tv|tele 1|tele1|tv 100|tv100|ulke tv|bloomberg|\bkrt\b|tvnet|ekoturk|a para|ekol tv|bengu|akit|\bgzt\b|ulusal 1|telenews|a news|trt world|russia 24|moscow 24|izvestiya|24kz|al hadath)/.test(n)) {
      return "haber";
    }
    if (/^(trt1|trt 1|kanal d|atv|show|star tv|now|tv8|kanal 7|beyaz tv|360|tv2|teve2|a2|cnbc|trt2|trt 2|trt 4k|tv 4|flash|tgrt hd|trt turk|trt avaz|kanal 1|euro d|eurostar|bi kanal|tv 8 int)/.test(n)) {
      return "ulusal";
    }
    return "yerel";
  }

  function popularityRank(ch) {
    if (state.deadChannels[ch.id]) { return 900; }
    var k = ch._k || "";
    if (POPULAR_RANK_MAP[k]) { return POPULAR_RANK_MAP[k]; }
    if (FOREIGN_PROMO_KEYS[k]) { return 500; }
    return ch.hd ? 200 : 300;
  }

  function lunaCall(method, params, onOk, onErr, timeoutMs) {
    var bridge;
    var done = false;
    var timer = null;
    try {
      bridge = new window.PalmServiceBridge();
    } catch (e) {
      if (onErr) { onErr("PalmServiceBridge kullanılamıyor"); }
      return null;
    }
    if (timeoutMs && timeoutMs > 0) {
      timer = window.setTimeout(function () {
        if (done) { return; }
        done = true;
        try { if (bridge.cancel) { bridge.cancel(); } } catch (e) {}
        if (onErr) { onErr("Servis yanıt vermedi (" + method + ")"); }
      }, timeoutMs);
    }
    bridge.onservicecallback = function (raw) {
      if (done) { return; }
      done = true;
      if (timer) { window.clearTimeout(timer); }
      try {
        var res = JSON.parse(raw);
        if (onOk) { onOk(res); }
      } catch (e) {
        if (onErr) { onErr("Yanıt ayrıştırılamadı"); }
      }
    };
    bridge.call(SERVICE + method, JSON.stringify(params || {}));
    return bridge;
  }

  function startWatcher() {
    stopWatcher();
    try {
      watchBridge = new window.PalmServiceBridge();
      watchBridge.onservicecallback = function (raw) {
        var msg;
        try { msg = JSON.parse(raw); } catch (e) { return; }
        handleWatchEvent(msg);
      };
      watchBridge.call(SERVICE + "watchState", JSON.stringify({ subscribe: true }));
    } catch (e) {}
  }

  function stopWatcher() {
    if (watchBridge) {
      try { if (watchBridge.cancel) { watchBridge.cancel(); } } catch (e) {}
      watchBridge = null;
    }
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function updateClock() {
    var d = new Date();
    el.osdClock.textContent = pad2(d.getHours()) + ":" + pad2(d.getMinutes());
  }

  function showToast(text, ms) {
    el.toast.textContent = text;
    el.toast.className = "toast";
    if (timers.toast) { window.clearTimeout(timers.toast); }
    timers.toast = window.setTimeout(function () {
      el.toast.className = "toast hidden";
    }, ms || 2200);
  }

  function openOsd(keepOpen) {
    updateClock();
    state.osdVisible = true;
    el.osd.className = "osd";
    if (timers.osd) { window.clearTimeout(timers.osd); timers.osd = null; }
    if (!keepOpen) {
      timers.osd = window.setTimeout(function () {
        if (!state.tuning && !state.browsingChannel && !state.listOpen) {
          hideOsd();
        }
      }, OSD_HIDE_MS);
    }
  }

  function hideOsd() {
    if (timers.osd) { window.clearTimeout(timers.osd); timers.osd = null; }
    state.osdVisible = false;
    el.osd.className = "osd hidden";
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function formatSec(ms) {
    if (typeof ms !== "number" || ms <= 0) { return ""; }
    return (ms / 1000).toFixed(2).replace(".", ",") + " sn";
  }

  /* EPG Caching & Batch Preloading for Instant Preview During Rapid Zapping */
  function renderEpgInOsd(channelId) {
    var epg = state.epgById[channelId];
    if (!epg || (!epg.now && !epg.next)) {
      el.osdEpg.className = "osd-epg hidden";
      return;
    }
    el.osdEpg.className = "osd-epg";
    if (epg.now) {
      el.epgNowTitle.textContent = epg.now.title;
      el.epgNowTime.textContent = (epg.now.start && epg.now.end)
        ? (epg.now.start + " – " + epg.now.end)
        : "";
      var pct = 0;
      if (epg.now.startMs > 0 && epg.now.endMs > epg.now.startMs) {
        pct = Math.round(((Date.now() - epg.now.startMs) * 100) / (epg.now.endMs - epg.now.startMs));
        if (pct < 0) { pct = 0; }
        if (pct > 100) { pct = 100; }
      }
      el.epgFill.style.width = pct + "%";
    } else {
      el.epgNowTitle.textContent = "Program bilgisi yok";
      el.epgNowTime.textContent = "";
      el.epgFill.style.width = "0%";
    }
    if (epg.next && epg.next.title) {
      el.epgNext.textContent = "Sonraki " + (epg.next.start ? (epg.next.start + " · ") : "") + epg.next.title;
    } else {
      el.epgNext.textContent = "";
    }
  }

  function mergeProgramsToCache(programsMap) {
    if (!programsMap) { return; }
    var now = Date.now();
    var keys = Object.keys(programsMap);
    var i, cid, item;
    for (i = 0; i < keys.length; i++) {
      cid = keys[i];
      item = programsMap[cid];
      if (item) {
        state.epgById[cid] = {
          now: item.now || null,
          next: item.next || null,
          fetchedAt: now
        };
      }
    }
  }

  function preloadEpgWindow(centerIdx, radius) {
    if (state.epgPreloadRunning || state.zapList.length === 0) { return; }
    var now = Date.now();
    var ids = [];
    var len = state.zapList.length;
    var start = Math.max(0, centerIdx - 3);
    var count = Math.min(len, radius || 25);
    var i, idx, ch, cached;
    for (i = 0; i < count; i++) {
      idx = (start + i) % len;
      ch = state.zapList[idx];
      if (!ch) { continue; }
      cached = state.epgById[ch.id];
      if (!cached || now > cached.fetchedAt + 120000) {
        ids.push(ch.id);
      }
    }
    if (ids.length === 0) { return; }
    state.epgPreloadRunning = true;
    lunaCall("preloadPrograms", { channelIds: ids }, function (res) {
      state.epgPreloadRunning = false;
      if (res && res.returnValue && res.programs) {
        mergeProgramsToCache(res.programs);
        var shown = state.browsingChannel || state.previewChannel;
        if (state.osdVisible && shown && res.programs[shown.id]) {
          renderEpgInOsd(shown.id);
        }
      }
    }, function () {
      state.epgPreloadRunning = false;
    }, 3500);
  }

  function requestEpgForChannel(channelId, delayMs, onDone) {
    if (!channelId) { return; }
    var cached = state.epgById[channelId];
    if (cached && Date.now() < cached.fetchedAt + 120000) {
      if (onDone) { onDone(cached); }
      return;
    }
    var run = function () {
      lunaCall("getProgram", { channelId: channelId }, function (res) {
        if (!res || !res.returnValue) { return; }
        var entry = {
          now: res.now || null,
          next: res.next || null,
          fetchedAt: Date.now()
        };
        state.epgById[channelId] = entry;
        if (onDone) { onDone(entry); }
      }, null, 2500);
    };
    if (delayMs && delayMs > 0) {
      if (timers.epg) { window.clearTimeout(timers.epg); }
      timers.epg = window.setTimeout(run, delayMs);
    } else {
      run();
    }
  }

  function applyOsdTheme(ch) {
    var theme = CAT_THEMES[(ch && ch.cat) || "ulusal"] || CAT_THEMES.ulusal;
    if (el.osdAccent) { el.osdAccent.style.background = theme.accent; }
    el.osd.style.background = theme.bg;
    el.osd.style.borderColor = theme.border;
    el.osdMode.textContent = theme.label;
    el.osdMode.style.color = theme.light;
    el.epgFill.style.background = theme.accent;
    return theme;
  }

  function renderOsd(ch, shouldOpen) {
    if (!ch) { return; }
    if (!shouldOpen && !state.osdVisible) {
      return;
    }

    var theme = applyOsdTheme(ch);
    el.osdNum.textContent = ch.num || "--";
    el.osdName.textContent = ch.name || "Kanal";

    var badges = '<span class="badge" style="background:' + theme.pillBg
      + ';color:' + theme.light + ';border-color:' + theme.border + ';">'
      + theme.label + "</span>";
    if (ch.hd) { badges += '<span class="badge badge-hd">HD</span>'; }
    if (isFav(ch)) { badges += '<span class="badge badge-fav">★ FAVORİ</span>'; }
    if (state.deadChannels[ch.id]) { badges += '<span class="badge badge-warn">SİNYAL YOK</span>'; }
    if (state.sameTpLast && !state.browsingChannel) { badges += '<span class="badge badge-tp">AYNI TP</span>'; }
    el.osdBadges.innerHTML = badges;

    renderEpgInOsd(ch.id);

    if (state.browsingChannel) {
      el.osdDot.className = "dot dot-busy";
      el.osdStatus.textContent = "Seçiliyor… (durunca açılır · OK hemen açar)";
      el.osdTiming.textContent = "";
    } else if (state.tuning) {
      el.osdDot.className = "dot dot-busy";
      el.osdStatus.textContent = "Yayın açılıyor…";
      el.osdTiming.textContent = "";
    } else if (state.videoState === "bad") {
      el.osdDot.className = "dot dot-err";
      el.osdStatus.textContent = ch.scr ? "Şifreli kanal / sinyal yok" : "Sinyal bekleniyor…";
      el.osdTiming.textContent = "";
    } else if (state.callMs !== null || state.videoState === "good" || state.tunerLock) {
      el.osdDot.className = "dot dot-ok";
      el.osdStatus.textContent = "Yayın açık";
      el.osdTiming.textContent = (state.callMs && state.callMs > 0) ? formatSec(state.callMs) : (state.lockMs ? formatSec(state.lockMs) : "");
    } else {
      el.osdDot.className = "dot dot-busy";
      el.osdStatus.textContent = "Hazır";
      el.osdTiming.textContent = "";
    }

    if (state.zapList.length > 0) {
      el.osdCount.textContent = state.zapList.length + " TV kanalı";
    }

    if (shouldOpen) {
      openOsd(!!(state.browsingChannel || state.tuning));
    }
  }

  function indexChannels(channels) {
    if (channels) { state.rawChannels = channels; }
    var raw = state.rawChannels || [];
    state.allChannels = [];
    state.radioChannels = [];
    state.byId = {};
    state.byNum = {};
    state.zapList = [];

    var bestTvByKey = {};
    var radioList = [];
    var i, ch, k, origNum, copy;
    for (i = 0; i < raw.length; i++) {
      ch = raw[i];
      if (isJunkChannel(ch)) { continue; }
      origNum = parseInt(ch.origNum || ch.num, 10) || 9999;
      copy = {
        i: ch.i,
        id: ch.id,
        origNum: String(ch.origNum || ch.num || ""),
        _origOrder: origNum,
        num: String(ch.origNum || ch.num || ""),
        name: String(ch.name || "").replace(/^\s+|\s+$/g, ""),
        type: ch.type,
        hd: ch.hd ? 1 : 0,
        scr: 0,
        skip: 0,
        fav: ch.fav ? 1 : 0,
        tp: ch.tp || ""
      };
      copy._n = normText(copy.name);
      copy._k = baseKey(copy._n);
      copy.cat = classifyChannel(copy);

      if (copy.type === 7) {
        radioList.push(copy);
        continue;
      }

      /* Deduplicate SD/east-beam repeats: prefer HD, then lower original number */
      k = copy._k;
      if (k && bestTvByKey[k]) {
        var prev = bestTvByKey[k];
        if ((copy.hd > prev.hd) || (copy.hd === prev.hd && copy._origOrder < prev._origOrder)) {
          bestTvByKey[k] = copy;
        }
      } else if (k) {
        bestTvByKey[k] = copy;
      }
    }

    var tvList = [];
    var tvKeys = Object.keys(bestTvByKey);
    for (i = 0; i < tvKeys.length; i++) {
      copy = bestTvByKey[tvKeys[i]];
      copy._rank = popularityRank(copy);
      tvList.push(copy);
    }

    tvList.sort(function (a, b) {
      if (a._rank !== b._rank) { return a._rank - b._rank; }
      return a._origOrder - b._origOrder;
    });

    for (i = 0; i < tvList.length; i++) {
      ch = tvList[i];
      ch.num = String(i + 1);
      state.allChannels.push(ch);
      state.zapList.push(ch);
      state.byId[ch.id] = ch;
      state.byNum[ch.num] = ch;
    }

    for (i = 0; i < radioList.length; i++) {
      ch = radioList[i];
      ch.num = "R" + (i + 1);
      state.radioChannels.push(ch);
      state.byId[ch.id] = ch;
    }

    syncZapPos();
  }

  function syncZapPos() {
    var i;
    state.zapPos = -1;
    if (!state.currentId) { return; }
    for (i = 0; i < state.zapList.length; i++) {
      if (state.zapList[i].id === state.currentId) {
        state.zapPos = i;
        break;
      }
    }
  }

  /* Execute the actual hardware tune (serialized cleanly by service.js) */
  function commitTune(ch, fromRecall) {
    if (!ch || !ch.id) { return; }
    if (timers.zap) { window.clearTimeout(timers.zap); timers.zap = null; }
    if (timers.settle) { window.clearTimeout(timers.settle); timers.settle = null; }
    if (timers.deadCheck) { window.clearTimeout(timers.deadCheck); timers.deadCheck = null; }

    var alreadyPlaying = (ch.id === state.currentId && !state.tuning && !state.browsingChannel);
    state.browsingChannel = null;
    state.stepBurstCount = 0;
    if (alreadyPlaying) {
      renderOsd(ch, true);
      return;
    }

    var sameTp = !!(state.lastTp && ch.tp && state.lastTp === ch.tp && ch.id !== state.currentId);
    state.sameTpLast = sameTp;
    state.previewChannel = ch;
    state.tuning = true;
    state.tunerLock = false;
    state.videoState = "tuning";
    state.callMs = null;
    state.lockMs = null;
    state.videoMs = null;

    if (!fromRecall) {
      if (state.settledChannelId && state.settledChannelId !== ch.id) {
        state.previousId = state.settledChannelId;
      } else if (!state.previousId && state.currentId && state.currentId !== ch.id) {
        state.previousId = state.currentId;
      }
    }
    state.currentId = ch.id;
    state.lastTp = ch.tp || "";
    syncZapPos();

    var mySeq = ++state.tuneSeq;
    renderOsd(ch, true);

    lunaCall("tune", { channelId: ch.id }, function (res) {
      if (mySeq !== state.tuneSeq) { return; }
      if (res && res.superseded) { return; }
      if (res && res.needReinit) {
        bootPipeline(true);
        return;
      }
      if (!res || !res.returnValue) {
        state.tuning = false;
        if (state.osdVisible) {
          el.osdDot.className = "dot dot-err";
          el.osdStatus.textContent = (res && res.errorText) ? res.errorText : "Kanal değiştirilemedi";
          openOsd(false);
        }
        return;
      }
      if (!fromRecall && res.previousChannelId && !state.previousId) {
        state.previousId = res.previousChannelId;
      }
      if (typeof res.callMs === "number") {
        state.callMs = res.callMs;
      }
      state.tuning = false;
      if (fromRecall) {
        state.settledChannelId = ch.id;
      } else {
        timers.settle = window.setTimeout(function () {
          timers.settle = null;
          if (state.currentId === ch.id && !state.browsingChannel) {
            state.settledChannelId = ch.id;
          }
        }, SETTLE_RECALL_MS);
      }
      if (state.osdVisible) {
        renderOsd(ch, false);
        openOsd(false);
      }
      requestEpgForChannel(ch.id, EPG_DELAY_MS, function () {
        if (state.currentId === ch.id && state.osdVisible && !state.browsingChannel) {
          renderEpgInOsd(ch.id);
        }
      });
    }, function () {
      if (mySeq !== state.tuneSeq) { return; }
      state.tuning = false;
      if (state.osdVisible) {
        renderOsd(ch, false);
        openOsd(false);
      }
    }, 4500);
  }

  /* Adaptive Browse-Then-Tune: 100-160ms on single press, 280ms during rapid surfing */
  function stepChannel(delta) {
    if (state.zapList.length === 0) {
      lunaCall("tuneStep", { direction: delta > 0 ? "up" : "down" }, null, null, 3000);
      return;
    }

    var now = Date.now();
    var isRapid = !!(state.browsingChannel || (now - state.lastStepAt) < RAPID_WINDOW_MS);
    state.lastStepAt = now;
    if (isRapid) {
      state.stepBurstCount++;
    } else {
      state.stepBurstCount = 1;
    }

    if (state.zapPos < 0) {
      state.zapPos = 0;
    } else {
      state.zapPos = (state.zapPos + delta + state.zapList.length) % state.zapList.length;
    }

    var target = state.zapList[state.zapPos];
    state.browsingChannel = target;
    state.previewChannel = target;
    renderOsd(target, true);

    /* Show EPG right away during browse (0ms from cache, or fast fetch if missing) */
    if (!state.epgById[target.id]) {
      requestEpgForChannel(target.id, 40, function () {
        var shown = state.browsingChannel || state.previewChannel;
        if (state.osdVisible && shown && shown.id === target.id) {
          renderEpgInOsd(target.id);
        }
      });
      preloadEpgWindow(state.zapPos, 18);
    }

    var delayMs;
    if (isRapid) {
      delayMs = RAPID_BROWSE_MS;
    } else if (target.tp && state.lastTp && target.tp === state.lastTp) {
      delayMs = SINGLE_SAME_TP_MS;
    } else {
      delayMs = SINGLE_ZAP_MS;
    }

    if (timers.zap) { window.clearTimeout(timers.zap); }
    timers.zap = window.setTimeout(function () {
      timers.zap = null;
      var finalTarget = state.browsingChannel;
      if (finalTarget) {
        commitTune(finalTarget, false);
      }
    }, delayMs);
  }

  function tunePrevious() {
    var prev = state.previousId;
    if (prev && prev !== state.currentId && state.byId[prev]) {
      if (state.currentId) {
        state.previousId = state.currentId;
        state.settledChannelId = state.currentId;
      }
      commitTune(state.byId[prev], true);
      return;
    }
    showToast("Önceki kanal henüz yok (Çıkış için EXIT tuşunu kullanın)", 2000);
  }

  /* Smart Digit Input */
  function clearDigits() {
    if (timers.digit) { window.clearTimeout(timers.digit); timers.digit = null; }
    state.digits = "";
    el.digitBox.className = "digit-box hidden";
  }

  function hasLongerNumberMatch(prefix) {
    var i, num;
    for (i = 0; i < state.allChannels.length; i++) {
      num = state.allChannels[i].num;
      if (num.length > prefix.length && num.indexOf(prefix) === 0) {
        return true;
      }
    }
    return false;
  }

  function commitDigits() {
    var num = state.digits;
    clearDigits();
    if (!num) { return; }
    var ch = state.byNum[num];
    if (ch) {
      commitTune(ch);
    } else {
      showToast("Kanal " + num + " bulunamadı", 1800);
    }
  }

  function pushDigit(d) {
    if (state.listOpen) {
      if (state.kbOpen) {
        appendSearchChar(String(d));
        return;
      }
      closeList();
    }
    if (state.infoOpen) { closeInfo(); }
    if (state.digits.length >= 4) { state.digits = ""; }
    state.digits += String(d);

    var exact = state.byNum[state.digits];
    el.digitNum.textContent = state.digits;
    el.digitMatch.textContent = exact ? exact.name : "Eşleşme aranıyor…";
    el.digitBox.className = "digit-box";

    if (timers.digit) { window.clearTimeout(timers.digit); }
    var delay = (exact && !hasLongerNumberMatch(state.digits)) ? 150 : DIGIT_TIMEOUT_MS;
    timers.digit = window.setTimeout(commitDigits, delay);
  }

  /* Recycled DOM row pool */
  function initRowPool() {
    var i, row, cnum, cname, ctag;
    el.listRows.innerHTML = "";
    rowPool = [];
    for (i = 0; i < NORMAL_ROWS; i++) {
      row = document.createElement("div");
      row.className = "ch-row hidden";
      row.setAttribute("data-idx", "-1");
      cnum = document.createElement("div");
      cnum.className = "ch-cnum";
      cname = document.createElement("div");
      cname.className = "ch-cname";
      ctag = document.createElement("div");
      ctag.className = "ch-ctag";
      row.appendChild(cnum);
      row.appendChild(cname);
      row.appendChild(ctag);
      row.addEventListener("click", (function (r) {
        return function (ev) {
          if (ev && ev.stopPropagation) { ev.stopPropagation(); }
          var idx = parseInt(r.getAttribute("data-idx"), 10);
          if (idx >= 0 && idx < state.filtered.length) {
            var ch = state.filtered[idx];
            closeList();
            commitTune(ch);
          }
        };
      }(row)));
      el.listRows.appendChild(row);
      rowPool.push({ el: row, num: cnum, name: cname, tag: ctag });
    }
  }

  function updateSearchBoxUI() {
    el.searchBox.className = state.kbOpen ? "search-box search-box-active" : "search-box";
    if (state.searchQuery.length > 0) {
      el.searchText.className = "search-text";
      el.searchText.textContent = state.searchQuery + (state.kbOpen ? "_" : "");
    } else {
      el.searchText.className = "search-text search-placeholder";
      el.searchText.textContent = state.kbOpen ? "Harf seçin veya yazın…" : "Sarı tuş ile kanal ara…";
    }
  }

  function renderKeyboard() {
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
        if (r === state.kbRow && c === state.kbCol) { cls += " kb-key-sel"; }
        html += '<span class="' + cls + '" data-r="' + r + '" data-c="' + c + '">' + escapeHtml(label) + "</span>";
      }
      html += "</div>";
    }
    el.kbGrid.innerHTML = html;
  }

  function appendSearchChar(ch) {
    if (state.searchQuery.length >= 20) { return; }
    state.searchQuery += ch;
    updateSearchBoxUI();
    applyTabFilter();
    renderList();
  }

  function applyKeyboardItem(item) {
    if (typeof item === "string") {
      appendSearchChar(item);
    } else if (item.act === "space") {
      if (state.searchQuery.length > 0 && state.searchQuery.charAt(state.searchQuery.length - 1) !== " ") {
        appendSearchChar(" ");
      }
    } else if (item.act === "bs") {
      if (state.searchQuery.length > 0) {
        state.searchQuery = state.searchQuery.slice(0, -1);
        updateSearchBoxUI();
        applyTabFilter();
        renderList();
      }
    } else if (item.act === "clear") {
      state.searchQuery = "";
      updateSearchBoxUI();
      applyTabFilter();
      renderList();
    } else if (item.act === "done") {
      closeKeyboard();
    }
  }

  function openKeyboard() {
    state.kbOpen = true;
    el.kbWrap.className = "kb-wrap";
    updateSearchBoxUI();
    renderKeyboard();
    renderList();
  }

  function closeKeyboard() {
    state.kbOpen = false;
    el.kbWrap.className = "kb-wrap hidden";
    updateSearchBoxUI();
    renderList();
  }

  function applyTabFilter() {
    var key = TABS[state.tabIndex].key;
    var q = normText(state.searchQuery).replace(/^\s+|\s+$/g, "");
    var src = (key === "radio") ? state.radioChannels : state.allChannels;
    if (q.length > 0 && key === "radio") {
      src = state.radioChannels;
    } else if (q.length > 0) {
      src = state.allChannels.concat(state.radioChannels);
    }

    var out = [];
    var i, ch;
    for (i = 0; i < src.length; i++) {
      ch = src[i];
      if (q.length > 0) {
        if (ch._n.indexOf(q) !== -1 || ch.num.indexOf(q) === 0 || (ch.origNum && ch.origNum.indexOf(q) === 0)) {
          out.push(ch);
        }
        continue;
      }
      if (key === "all") { out.push(ch); }
      else if (key === "fav") { if (isFav(ch)) { out.push(ch); } }
      else if (key === "radio") { out.push(ch); }
      else if (ch.cat === key) { out.push(ch); }
    }
    state.filtered = out;
    state.listCursor = 0;
    if (q.length === 0) {
      for (i = 0; i < out.length; i++) {
        if (out[i].id === state.currentId) {
          state.listCursor = i;
          break;
        }
      }
    }
  }

  function scheduleListEpgPreview() {
    if (timers.listEpg) { window.clearTimeout(timers.listEpg); timers.listEpg = null; }
    var ch = state.filtered[state.listCursor];
    if (!ch) {
      el.listEpg.textContent = "";
      return;
    }
    var cached = state.epgById[ch.id];
    if (cached && cached.now) {
      el.listEpg.textContent = "Şu an: " + cached.now.title + (cached.now.start ? (" (" + cached.now.start + "–" + cached.now.end + ")") : "");
      return;
    }
    el.listEpg.textContent = ch.num + " · " + ch.name;
    timers.listEpg = window.setTimeout(function () {
      if (!state.listOpen) { return; }
      var cur = state.filtered[state.listCursor];
      if (!cur || cur.id !== ch.id) { return; }
      requestEpgForChannel(ch.id, 0, function (epg) {
        if (!state.listOpen) { return; }
        var nowSel = state.filtered[state.listCursor];
        if (nowSel && nowSel.id === ch.id && epg && epg.now) {
          el.listEpg.textContent = "Şu an: " + epg.now.title + (epg.now.start ? (" (" + epg.now.start + "–" + epg.now.end + ")") : "");
        }
      });
    }, LIST_EPG_DELAY_MS);
  }

  function renderTabs() {
    var html = "";
    var i, tabKey, th, active, styleStr;
    var panelAccent = "#cf0652";
    for (i = 0; i < TABS.length; i++) {
      tabKey = TABS[i].key;
      th = CAT_THEMES[tabKey];
      active = (state.searchQuery.length === 0 && i === state.tabIndex);
      styleStr = "";
      if (active) {
        panelAccent = th ? th.accent : "#cf0652";
        styleStr = ' style="background:' + panelAccent + ';color:#ffffff;"';
      }
      html += '<span class="tab' + (active ? " tab-active" : "") + '" data-tab="' + i + '"' + styleStr + ">" + TABS[i].label + "</span>";
    }
    el.listTabs.innerHTML = html;
    el.listPanel.style.borderLeftColor = panelAccent;
  }

  function renderList() {
    renderTabs();
    var vis = state.kbOpen ? KB_ROWS : NORMAL_ROWS;
    var total = state.filtered.length;
    var i, slot, ch, cls, tagHtml, th, isDead;

    if (total === 0) {
      for (i = 0; i < rowPool.length; i++) {
        rowPool[i].el.className = "ch-row hidden";
      }
      el.listEpg.textContent = state.searchQuery ? ("\"" + state.searchQuery + "\" için eşleşen kanal bulunamadı.") : "Bu kategoride kanal yok.";
      el.listPos.textContent = "0 / 0";
      return;
    }

    var half = Math.floor(vis / 2);
    var start = state.listCursor - half;
    if (start < 0) { start = 0; }
    if (start + vis > total) { start = Math.max(0, total - vis); }
    var end = Math.min(total, start + vis);

    for (i = 0; i < rowPool.length; i++) {
      slot = rowPool[i];
      var idx = start + i;
      if (i < vis && idx < end) {
        ch = state.filtered[idx];
        isDead = !!state.deadChannels[ch.id];
        th = CAT_THEMES[ch.cat] || CAT_THEMES.ulusal;
        cls = "ch-row";
        if (!state.kbOpen && idx === state.listCursor) { cls += " ch-row-sel"; }
        if (ch.id === state.currentId) { cls += " ch-row-cur"; }
        if (isDead) { cls += " ch-dead"; }

        tagHtml = "";
        if (isDead) { tagHtml += "SİNYAL YOK "; }
        else {
          if (isFav(ch)) { tagHtml += "★ "; }
          if (ch.hd) { tagHtml += "HD "; }
        }
        tagHtml += '<span style="color:' + ((!state.kbOpen && idx === state.listCursor) ? "#ffffff" : th.light) + ';font-weight:bold;">' + th.tab + "</span>";

        slot.el.className = cls;
        slot.el.setAttribute("data-idx", String(idx));
        slot.num.textContent = ch.num;
        slot.name.innerHTML = '<span class="cat-dot" style="background:' + th.accent + ';"></span>' + escapeHtml(ch.name);
        slot.tag.innerHTML = tagHtml;
      } else {
        slot.el.className = "ch-row hidden";
        slot.el.setAttribute("data-idx", "-1");
      }
    }

    el.listPos.textContent = (state.listCursor + 1) + " / " + total;
    scheduleListEpgPreview();
  }

  function openList(withSearch) {
    if (state.infoOpen) { closeInfo(); }
    clearDigits();
    hideOsd();
    state.listOpen = true;
    state.kbOpen = !!withSearch;
    el.kbWrap.className = state.kbOpen ? "kb-wrap" : "kb-wrap hidden";
    updateSearchBoxUI();
    applyTabFilter();
    if (state.kbOpen) { renderKeyboard(); }
    renderList();
    el.listPanel.className = "list-panel";
  }

  function closeList() {
    if (timers.listEpg) { window.clearTimeout(timers.listEpg); timers.listEpg = null; }
    state.listOpen = false;
    state.kbOpen = false;
    el.kbWrap.className = "kb-wrap hidden";
    el.listPanel.className = "list-panel hidden";
  }

  function moveList(delta) {
    var total = state.filtered.length;
    if (total === 0) { return; }
    state.listCursor = (state.listCursor + delta + total) % total;
    renderList();
  }

  function switchTab(delta) {
    if (state.searchQuery.length > 0) {
      state.searchQuery = "";
      updateSearchBoxUI();
    }
    state.tabIndex = (state.tabIndex + delta + TABS.length) % TABS.length;
    applyTabFilter();
    renderList();
  }

  function toggleCurrentListFav() {
    var ch = state.filtered[state.listCursor];
    if (!ch) { return; }
    if (state.localFavs[ch.id]) {
      delete state.localFavs[ch.id];
      showToast(ch.name + " favorilerden çıkarıldı", 1600);
    } else {
      state.localFavs[ch.id] = 1;
      showToast("★ " + ch.name + " favorilere eklendi", 1600);
    }
    saveLocalFavs();
    if (TABS[state.tabIndex].key === "fav") {
      applyTabFilter();
    }
    renderList();
  }

  /* Technical & Program Info Overlay */
  function openInfo() {
    if (state.listOpen) { closeList(); }
    state.infoOpen = true;
    el.infoPanel.className = "info-panel";
    el.infoProg.className = "info-prog hidden";
    el.infoBody.innerHTML = "Yükleniyor…";

    var renderInfoData = function (res, epg) {
      if (!state.infoOpen) { return; }
      var ch = state.byId[state.currentId] || state.previewChannel || {};
      var nowP = (epg && epg.now) ? epg.now : (res.program && res.program.now ? res.program.now : null);
      if (nowP && nowP.title) {
        el.infoProg.className = "info-prog";
        el.infoProgTitle.textContent = nowP.title;
        el.infoProgTime.textContent = (nowP.start && nowP.end) ? (nowP.start + " – " + nowP.end) : "";
        el.infoProgDesc.textContent = nowP.desc || "";
      } else {
        el.infoProg.className = "info-prog hidden";
      }

      var audioText = "-";
      if (res.currentAudio && res.currentAudio.name) {
        audioText = res.currentAudio.name;
      } else if (res.audioLanguages && res.audioLanguages.length) {
        audioText = res.audioLanguages[0].name || "-";
      }
      var resText = "-";
      if (res.videoInfo && res.videoInfo.width) {
        var scan = (res.videoInfo.scanType || "").indexOf("INTERLACED") !== -1 ? "i" : "p";
        resText = res.videoInfo.width + "×" + res.videoInfo.height + scan
          + (res.videoInfo.frameRate ? (" · " + res.videoInfo.frameRate + " Hz") : "");
      }
      var th = CAT_THEMES[(ch && ch.cat) || "ulusal"] || CAT_THEMES.ulusal;
      var rows = [
        ["Kanal", (ch.num || "-") + " · " + (ch.name || "-") + (ch.origNum ? (" (Uydu #" + ch.origNum + ")") : "")],
        ["Kategori", th.label],
        ["Çözünürlük", resText],
        ["Video Durumu", res.videoSignalState === "good" ? "İyi (Canlı)" : (res.videoSignalState || "-")],
        ["Geçiş Yanıtı", res.callMs ? formatSec(res.callMs) : "-"],
        ["Ses Dili", audioText],
        ["Transponder", ch.tp || "-"],
        ["Son Tuşlar", state.keyHistory.length ? state.keyHistory.join(" → ") : "-"]
      ];
      var html = "";
      var i;
      for (i = 0; i < rows.length; i++) {
        html += '<div class="info-row"><span class="info-k">' + escapeHtml(rows[i][0]) + "</span>" + escapeHtml(rows[i][1]) + "</div>";
      }
      el.infoBody.innerHTML = html;
    };

    lunaCall("getSignal", {}, function (res) {
      if (!state.infoOpen) { return; }
      renderInfoData(res, state.epgById[state.currentId]);
      requestEpgForChannel(state.currentId, 0, function (epg) {
        renderInfoData(res, epg);
      });
    }, function (err) {
      el.infoBody.innerHTML = escapeHtml(err);
    }, 3000);
  }

  function closeInfo() {
    state.infoOpen = false;
    el.infoPanel.className = "info-panel hidden";
  }

  function cycleAudio() {
    lunaCall("getSignal", {}, function (res) {
      var list = (res && res.audioLanguages) ? res.audioLanguages : [];
      if (!list || list.length <= 1) {
        var curName = (res && res.currentAudio && res.currentAudio.name) ? (" (" + res.currentAudio.name + ")") : "";
        showToast("Alternatif ses dili yok" + curName, 1800);
        return;
      }
      state.audioLangs = list;
      state.audioIdx = (state.audioIdx + 1) % list.length;
      var nextItem = list[state.audioIdx];
      lunaCall("setAudio", { audioLanguageId: nextItem.id }, function (r2) {
        showToast(r2 && r2.returnValue ? ("Ses dili: " + nextItem.name) : "Ses değiştirilemedi", 2000);
      }, null, 2500);
    }, null, 2500);
  }

  /* Watcher Events — NEVER re-opens hidden OSD! */
  function handleWatchEvent(msg) {
    if (!msg || !msg.returnValue) { return; }

    if (msg.channel && msg.channel.channelId) {
      if (!timers.zap && !state.browsingChannel) {
        state.currentId = msg.channel.channelId;
        var known = state.byId[state.currentId] || {
          id: msg.channel.channelId,
          num: msg.channel.channelNumber,
          name: msg.channel.channelName,
          type: msg.channel.channelTypeId,
          hd: (msg.channel.channelName || "").toUpperCase().indexOf("HD") !== -1 ? 1 : 0,
          scr: msg.channel.isScrambled ? 1 : 0,
          tp: ""
        };
        state.lastTp = known.tp || state.lastTp;
        state.previewChannel = known;
        syncZapPos();
      }
    }

    if (msg.previousChannelId && !state.previousId) { state.previousId = msg.previousChannelId; }
    if (typeof msg.tunerLock === "boolean") { state.tunerLock = msg.tunerLock; }
    if (typeof msg.callMs === "number") { state.callMs = msg.callMs; }
    if (typeof msg.lockMs === "number") { state.lockMs = msg.lockMs; }
    if (typeof msg.videoMs === "number") { state.videoMs = msg.videoMs; }

    if (msg.videoSignalState) {
      state.videoState = msg.videoSignalState;
      if (msg.videoSignalState === "good") {
        if (timers.deadCheck) { window.clearTimeout(timers.deadCheck); timers.deadCheck = null; }
        state.tuning = false;
        el.bootCard.className = "boot-card hidden";
        if (state.currentId && state.deadChannels[state.currentId]) {
          delete state.deadChannels[state.currentId];
          saveDeadChannels();
          indexChannels(null);
          if (state.listOpen) { applyTabFilter(); renderList(); }
        }
      } else if (msg.videoSignalState === "bad" && state.currentId && !state.browsingChannel && !state.deadChannels[state.currentId]) {
        var checkId = state.currentId;
        if (timers.deadCheck) { window.clearTimeout(timers.deadCheck); }
        timers.deadCheck = window.setTimeout(function () {
          timers.deadCheck = null;
          if (state.currentId === checkId && state.videoState === "bad" && !state.browsingChannel && !state.deadChannels[checkId]) {
            state.deadChannels[checkId] = 1;
            saveDeadChannels();
            indexChannels(null);
            if (state.listOpen) { applyTabFilter(); renderList(); }
            showToast("Sinyal yok — kanal listenin sonuna taşındı", 2000);
          }
        }, DEAD_SIGNAL_MS);
      }
    }

    if (msg.event === "conflict") {
      showToast("Yayın kaynağı başka uygulama tarafından alındı", 3000);
      return;
    }

    if (state.osdVisible && !state.listOpen && !state.browsingChannel && state.previewChannel) {
      renderOsd(state.previewChannel, false);
    }
  }

  function cleanExit() {
    if (timers.settle) { window.clearTimeout(timers.settle); timers.settle = null; }
    stopWatcher();
    var leave = function () {
      if (window.PalmSystem && typeof window.PalmSystem.platformBack === "function") {
        window.PalmSystem.platformBack();
      } else {
        window.close();
      }
    };
    lunaCall("close", {}, leave, leave, 1200);
  }

  function handleBack() {
    if (state.browsingChannel) {
      if (timers.zap) { window.clearTimeout(timers.zap); timers.zap = null; }
      state.browsingChannel = null;
      syncZapPos();
      hideOsd();
      return;
    }
    if (state.digits.length > 0) {
      clearDigits();
      return;
    }
    if (state.listOpen) {
      if (state.kbOpen) {
        closeKeyboard();
        return;
      }
      if (state.searchQuery.length > 0) {
        state.searchQuery = "";
        updateSearchBoxUI();
        applyTabFilter();
        renderList();
        return;
      }
      closeList();
      return;
    }
    if (state.infoOpen) {
      closeInfo();
      return;
    }
    tunePrevious();
  }

  function isListKey(k, ev) {
    if (k === 1056 || k === 1006 || k === 1007 || k === 1014 || k === 1015 || k === 1016 || k === 1025 || k === 458 || k === 407 || k === 787 || k === 795 || k === 404) {
      return true;
    }
    var name = ev && (ev.key || ev.keyIdentifier || "");
    if (name && /list|guide/i.test(name)) { return true; }
    return false;
  }

  /* Magic Remote Cursor Visibility Tracking */
  function setCursorVisible(vis) {
    var wasVisible = state.cursorVisible;
    state.cursorVisible = !!vis;
    if (wasVisible && !state.cursorVisible) {
      state.cursorHiddenAt = Date.now();
    }
  }

  function isCursorGuardActive() {
    if (window.PalmSystem && typeof window.PalmSystem.cursorVisibility === "boolean") {
      if (window.PalmSystem.cursorVisibility) {
        state.cursorVisible = true;
        return true;
      }
    }
    if (state.cursorVisible) { return true; }
    return (Date.now() - state.cursorHiddenAt) < CURSOR_DISMISS_GUARD_MS;
  }

  document.addEventListener("cursorStateChange", function (ev) {
    if (ev && ev.detail && typeof ev.detail.visibility === "boolean") {
      setCursorVisible(ev.detail.visibility);
    }
  });

  document.addEventListener("mousemove", function () {
    if (!state.cursorVisible) {
      setCursorVisible(true);
    }
  });

  /* Magic Remote OK Click on Fullscreen Stage => Opens Channel List! */
  el.stage.addEventListener("click", function () {
    if (state.browsingChannel) {
      commitTune(state.browsingChannel);
      return;
    }
    if (state.digits.length > 0) {
      commitDigits();
      return;
    }
    if (state.listOpen) {
      closeList();
      return;
    }
    if (state.infoOpen) {
      closeInfo();
      return;
    }
    openList(false);
  });

  /* Magic Remote Scroll Wheel Support */
  function onWheel(ev) {
    var delta = 0;
    if (typeof ev.wheelDelta === "number") { delta = ev.wheelDelta; }
    else if (typeof ev.deltaY === "number") { delta = -ev.deltaY; }
    if (!delta) { return; }
    var now = Date.now();
    if (now - state.lastWheelAt < 85) { return; }
    state.lastWheelAt = now;
    if (ev.preventDefault) { ev.preventDefault(); }

    if (state.listOpen && !state.kbOpen) {
      moveList(delta > 0 ? -1 : 1);
    } else if (!state.listOpen && !state.infoOpen) {
      stepChannel(delta > 0 ? 1 : -1);
    }
  }
  document.addEventListener("mousewheel", onWheel);
  document.addEventListener("wheel", onWheel);

  /* Clickable OSD Action Hints for Magic Remote Pointer */
  el.actList.addEventListener("click", function (ev) {
    if (ev && ev.stopPropagation) { ev.stopPropagation(); }
    openList(false);
  });
  el.actPrev.addEventListener("click", function (ev) {
    if (ev && ev.stopPropagation) { ev.stopPropagation(); }
    tunePrevious();
  });
  el.actAudio.addEventListener("click", function (ev) {
    if (ev && ev.stopPropagation) { ev.stopPropagation(); }
    cycleAudio();
  });
  el.actInfo.addEventListener("click", function (ev) {
    if (ev && ev.stopPropagation) { ev.stopPropagation(); }
    if (state.infoOpen) { closeInfo(); } else { openInfo(); }
  });

  /* Clickable Channel List Controls */
  el.searchBox.addEventListener("click", function (ev) {
    if (ev && ev.stopPropagation) { ev.stopPropagation(); }
    if (!state.listOpen) { return; }
    if (state.kbOpen) { closeKeyboard(); } else { openKeyboard(); }
  });
  el.listTabs.addEventListener("click", function (ev) {
    if (ev && ev.stopPropagation) { ev.stopPropagation(); }
    var t = ev.target;
    if (t && t.getAttribute && t.getAttribute("data-tab") !== null) {
      state.searchQuery = "";
      state.kbOpen = false;
      el.kbWrap.className = "kb-wrap hidden";
      updateSearchBoxUI();
      state.tabIndex = parseInt(t.getAttribute("data-tab"), 10);
      applyTabFilter();
      renderList();
    }
  });
  el.kbGrid.addEventListener("click", function (ev) {
    if (ev && ev.stopPropagation) { ev.stopPropagation(); }
    var t = ev.target;
    if (t && t.getAttribute && t.getAttribute("data-r") !== null) {
      state.kbRow = parseInt(t.getAttribute("data-r"), 10);
      state.kbCol = parseInt(t.getAttribute("data-c"), 10);
      renderKeyboard();
      applyKeyboardItem(KB_LAYOUT[state.kbRow][state.kbCol]);
    }
  });

  /* Key Handling */
  document.addEventListener("keydown", function (event) {
    var k = event.keyCode;

    /* Magic Remote cursor visibility pseudo-keys */
    if (k === 1536) {
      setCursorVisible(true);
      return;
    }
    if (k === 1537) {
      setCursorVisible(false);
      return;
    }

    /* Record last 4 keyCodes cleanly (never letting Info/Blue erase prior key) */
    if (k !== 406 && k !== 457) {
      state.keyHistory.push(k);
      if (state.keyHistory.length > 4) { state.keyHistory.shift(); }
    }

    /* Hardware keyboard A-Z direct typing while list is open */
    if (state.listOpen && k >= 65 && k <= 90 && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      appendSearchChar(String.fromCharCode(k));
      return;
    }
    if (state.listOpen && k === 32 && state.searchQuery.length > 0) {
      event.preventDefault();
      appendSearchChar(" ");
      return;
    }

    /* Number keys 0-9 */
    if (k >= 48 && k <= 57) {
      event.preventDefault();
      pushDigit(k - 48);
      return;
    }
    if (k >= 96 && k <= 105) {
      event.preventDefault();
      pushDigit(k - 96);
      return;
    }

    /* Back / Escape / Backspace */
    if (k === 461 || k === 27 || k === 8) {
      event.preventDefault();
      if (k === 8 && state.listOpen && state.searchQuery.length > 0) {
        state.searchQuery = state.searchQuery.slice(0, -1);
        updateSearchBoxUI();
        applyTabFilter();
        renderList();
        return;
      }
      handleBack();
      return;
    }

    /* Channel List open navigation */
    if (state.listOpen) {
      if (k === 405) {
        event.preventDefault();
        if (state.kbOpen) { closeKeyboard(); } else { openKeyboard(); }
        return;
      }
      if (isListKey(k, event)) {
        event.preventDefault();
        closeList();
        return;
      }
      if (state.kbOpen) {
        if (k === 37) {
          event.preventDefault();
          var rLen = KB_LAYOUT[state.kbRow].length;
          state.kbCol = (state.kbCol - 1 + rLen) % rLen;
          renderKeyboard();
          return;
        }
        if (k === 39) {
          event.preventDefault();
          var rLen2 = KB_LAYOUT[state.kbRow].length;
          state.kbCol = (state.kbCol + 1) % rLen2;
          renderKeyboard();
          return;
        }
        if (k === 38) {
          event.preventDefault();
          state.kbRow = (state.kbRow - 1 + KB_LAYOUT.length) % KB_LAYOUT.length;
          if (state.kbCol >= KB_LAYOUT[state.kbRow].length) { state.kbCol = KB_LAYOUT[state.kbRow].length - 1; }
          renderKeyboard();
          return;
        }
        if (k === 40) {
          event.preventDefault();
          if (state.kbRow === KB_LAYOUT.length - 1) {
            closeKeyboard();
            return;
          }
          state.kbRow++;
          if (state.kbCol >= KB_LAYOUT[state.kbRow].length) { state.kbCol = KB_LAYOUT[state.kbRow].length - 1; }
          renderKeyboard();
          return;
        }
        if (k === 13) {
          event.preventDefault();
          applyKeyboardItem(KB_LAYOUT[state.kbRow][state.kbCol]);
          return;
        }
        return;
      }

      if (k === 38) { event.preventDefault(); moveList(-1); return; }
      if (k === 40) { event.preventDefault(); moveList(1); return; }
      if (k === 33 || k === 427) { event.preventDefault(); moveList(-10); return; }
      if (k === 34 || k === 428) { event.preventDefault(); moveList(10); return; }
      if (k === 37) { event.preventDefault(); switchTab(-1); return; }
      if (k === 39) { event.preventDefault(); switchTab(1); return; }
      if (k === 403) { event.preventDefault(); toggleCurrentListFav(); return; }
      if (k === 13) {
        event.preventDefault();
        var chosen = state.filtered[state.listCursor];
        closeList();
        if (chosen) { commitTune(chosen); }
        return;
      }
      return;
    }

    /* Fullscreen Mode Controls */
    if (k === 13) {
      event.preventDefault();
      if (state.browsingChannel) {
        commitTune(state.browsingChannel);
      } else if (state.digits.length > 0) {
        commitDigits();
      } else {
        openList(false);
      }
      return;
    }

    /* LIST / GUIDE / Green => Open Channel List */
    if (isListKey(k, event)) {
      event.preventDefault();
      openList(false);
      return;
    }

    /* Dedicated CH+ / CH- ALWAYS browse channels regardless of Magic Remote cursor */
    if (k === 33 || k === 427) {
      event.preventDefault();
      clearDigits();
      stepChannel(1);
      return;
    }
    if (k === 34 || k === 428) {
      event.preventDefault();
      clearDigits();
      stepChannel(-1);
      return;
    }

    /* Guard D-pad arrows when dismissing the Magic Remote cursor so channel NEVER changes accidentally! */
    if (k === 37 || k === 38 || k === 39 || k === 40) {
      if (isCursorGuardActive()) {
        event.preventDefault();
        setCursorVisible(false);
        return;
      }
    }

    /* D-pad Up / Down (only when cursor is already hidden) */
    if (k === 38) {
      event.preventDefault();
      clearDigits();
      stepChannel(1);
      return;
    }
    if (k === 40) {
      event.preventDefault();
      clearDigits();
      stepChannel(-1);
      return;
    }

    /* Red / Flashback / Left => Previous Channel */
    if (k === 403 || k === 1019 || k === 772 || k === 780 || k === 37) {
      event.preventDefault();
      clearDigits();
      tunePrevious();
      return;
    }

    /* Yellow => Audio Language */
    if (k === 405) {
      event.preventDefault();
      cycleAudio();
      return;
    }

    /* Blue / Info => Program & Signal Panel */
    if (k === 406 || k === 457) {
      event.preventDefault();
      if (state.infoOpen) { closeInfo(); } else { openInfo(); }
      return;
    }

    /* Right arrow => Toggle OSD Banner */
    if (k === 39) {
      event.preventDefault();
      if (!state.osdVisible) {
        var curCh = state.previewChannel || state.byId[state.currentId];
        renderOsd(curCh, true);
        if (curCh) {
          requestEpgForChannel(curCh.id, 0, function () {
            if (state.osdVisible && state.currentId === curCh.id) {
              renderEpgInOsd(curCh.id);
            }
          });
        }
      } else {
        hideOsd();
      }
    }
  });

  /* App Visibility / Relaunch Lifecycle */
  function bootPipeline(reopen) {
    state.suspended = false;
    state.browsingChannel = null;
    if (window.PalmSystem && typeof window.PalmSystem.cursorVisibility === "boolean") {
      state.cursorVisible = window.PalmSystem.cursorVisibility;
    }
    el.bootMsg.textContent = "Yayın hattı açılıyor…";
    el.bootCard.className = "boot-card";
    startWatcher();

    lunaCall("init", { channelId: state.currentId, reopen: !!reopen }, function (res) {
      if (!res || !res.returnValue) {
        el.bootMsg.textContent = "Servis başlatılamadı: " + ((res && res.errorText) || "yetki gerekli");
        return;
      }
      state.ready = true;
      state.broadcastId = res.broadcastId;
      if (res.channelModeName) { state.channelModeName = res.channelModeName; }
      if (res.channelId) { state.currentId = res.channelId; }
      if (typeof res.callMs === "number") { state.callMs = res.callMs; }
      el.bootCard.className = "boot-card hidden";

      var showInitial = function () {
        var cur = state.byId[state.currentId] || state.zapList[0];
        if (cur) {
          state.settledChannelId = cur.id;
          state.previewChannel = cur;
          state.lastTp = cur.tp || "";
          renderOsd(cur, true);
          requestEpgForChannel(cur.id, 120, function () {
            if (state.osdVisible && state.currentId === cur.id) {
              renderEpgInOsd(cur.id);
            }
          });
        }
        /* Silently preload Now/Next EPG for first 30 channels after playback starts */
        window.setTimeout(function () {
          preloadEpgWindow(Math.max(0, state.zapPos), 30);
        }, 900);
      };

      if (state.allChannels.length === 0) {
        lunaCall("getChannelList", {}, function (listRes) {
          if (listRes && listRes.returnValue && listRes.channels) {
            indexChannels(listRes.channels);
            if (!state.currentId && listRes.currentChannelId) {
              state.currentId = listRes.currentChannelId;
              syncZapPos();
            }
            showInitial();
          }
        }, null, 8000);
      } else {
        showInitial();
      }
    }, function (err) {
      el.bootMsg.textContent = err + " — Servis yükseltmesini doğrulayın.";
    }, 6000);
  }

  document.addEventListener("webkitvisibilitychange", function () {
    if (document.webkitHidden) {
      if (timers.settle) { window.clearTimeout(timers.settle); timers.settle = null; }
      state.suspended = true;
      stopWatcher();
      lunaCall("suspend", {}, null, null, 1500);
    } else if (state.suspended) {
      bootPipeline(true);
    }
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (!state.suspended) {
        if (timers.settle) { window.clearTimeout(timers.settle); timers.settle = null; }
        state.suspended = true;
        stopWatcher();
        lunaCall("suspend", {}, null, null, 1500);
      }
    } else if (state.suspended) {
      bootPipeline(true);
    }
  });

  document.addEventListener("webOSRelaunch", function () {
    if (state.suspended) {
      bootPipeline(true);
    }
  });

  window.addEventListener("beforeunload", function () {
    stopWatcher();
    lunaCall("close", {}, null, null, 1000);
  });

  loadLocalFavs();
  loadDeadChannels();
  initRowPool();
  updateClock();
  window.setInterval(updateClock, 30000);
  bootPipeline(false);
}());
