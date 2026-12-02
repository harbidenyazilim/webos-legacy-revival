/* YouTube Lite v2.0.0 — Elevated Luna Service + Crash-Proof MSE/MP4 Proxy + YouTube TV OAuth (Node v0.10 ES5) */
"use strict";

var Service = require("webos-service");
var http = require("http");
var https = require("https");
var urlMod = require("url");
var fs = require("fs");

process.on("uncaughtException", function (err) {
  try {
    fs.appendFileSync("/tmp/ytlite_service_err.log", new Date().toISOString() + " UNCAUGHT: " + (err && err.stack ? err.stack : String(err)) + "\n");
  } catch (e) {}
});

var service = new Service("org.local.ytlite.service");
if (service.privateHandle) {
  service.sendingHandle = service.privateHandle;
}
if (service.activityManager) {
  service.activityManager.idleTimeout = 30;
}

var PROXY_PORT = 18088;
var proxyServer = null;
var proxyReady = false;

var AUTH_FILE = "/var/lib/webosbrew/ytlite_auth.json";
var AUTH_FALLBACK = "/tmp/ytlite_auth.json";
var TV_CLIENT_ID = "861556708454-d6dlm3lh05idd8npek18k6be8ba3oc68.apps.googleusercontent.com";
var TV_CLIENT_SECRET = "SboVhoG9s0rNafixCSGGKXAT";
var TV_OAUTH_SCOPE = "http://gdata.youtube.com https://www.googleapis.com/auth/youtube-paid-content";
var TV_UA = "Mozilla/5.0 (ChromiumStylePlatform) Cobalt/Version";

var VR_VERSION = "1.65.10";
var VR_UA = "com.google.android.apps.youtube.vr.oculus/1.65.10 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip";

var streamCache = {}; /* videoId -> { fetchedAt, durationSec, formatsByItag, segmapCache } */
var keepAliveTokens = {};
var cachedVisitorData = "";
var visitorFetchedAt = 0;
var authData = null;

var SB_LABELS = {
  sponsor: "Sponsor",
  selfpromo: "Kendi Tanıtımı",
  interaction: "Abone/Beğeni Hatırlatma",
  intro: "Giriş",
  outro: "Bitiş",
  preview: "Özet / Önizleme",
  music_offtopic: "Müzik Dışı Bölüm"
};

var CATEGORY_QUERIES = {
  discover: "Türkiye yeni popüler videolar",
  music: "Türkçe müzik resmi klip",
  tech: "teknoloji inceleme Türkçe",
  doc: "belgesel Türkçe HD",
  sports: "futbol spor özet Türkiye",
  gaming: "oyun Türkçe",
  news: "son dakika haber Türkiye"
};

var BROWSE_IDS = {
  home: "default",
  subscriptions: "FEsubscriptions",
  history: "FEhistory",
  liked: "VLLL"
};

function loadAuthFromDisk() {
  if (authData) { return authData; }
  var paths = [AUTH_FILE, AUTH_FALLBACK];
  var i, raw, parsed;
  for (i = 0; i < paths.length; i++) {
    try {
      if (fs.existsSync(paths[i])) {
        raw = fs.readFileSync(paths[i], "utf8");
        parsed = JSON.parse(raw);
        if (parsed && parsed.refreshToken) {
          authData = parsed;
          return authData;
        }
      }
    } catch (e) {}
  }
  return authData;
}

function saveAuthToDisk(data) {
  authData = data;
  var json = JSON.stringify(data, null, 2);
  try {
    fs.writeFileSync(AUTH_FILE, json, { mode: 384 });
    return;
  } catch (e) {}
  try {
    fs.writeFileSync(AUTH_FALLBACK, json, { mode: 384 });
  } catch (e) {}
}

function clearAuthFromDisk() {
  authData = null;
  try { if (fs.existsSync(AUTH_FILE)) { fs.unlinkSync(AUTH_FILE); } } catch (e) {}
  try { if (fs.existsSync(AUTH_FALLBACK)) { fs.unlinkSync(AUTH_FALLBACK); } } catch (e) {}
}

function httpsJson(method, fullUrl, bodyObj, headers, timeoutMs, cb) {
  var u = urlMod.parse(fullUrl);
  var bodyStr = bodyObj ? JSON.stringify(bodyObj) : null;
  var reqHeaders = {};
  var hk;
  if (headers) {
    for (hk in headers) {
      if (headers.hasOwnProperty(hk)) { reqHeaders[hk] = headers[hk]; }
    }
  }
  if (bodyStr) {
    reqHeaders["Content-Type"] = "application/json";
    reqHeaders["Content-Length"] = Buffer.byteLength(bodyStr, "utf8");
  }
  reqHeaders["User-Agent"] = reqHeaders["User-Agent"] || "Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/120.0.0.0";

  var opts = {
    hostname: u.hostname,
    port: u.port || 443,
    path: u.path,
    method: method,
    headers: reqHeaders,
    rejectUnauthorized: false
  };

  var done = false;
  var req = https.request(opts, function (res) {
    var chunks = [];
    res.on("data", function (c) { chunks.push(c); });
    res.on("error", function (err) {
      if (done) { return; }
      done = true;
      cb(err, null, res.statusCode || 0);
    });
    res.on("end", function () {
      if (done) { return; }
      done = true;
      var raw = Buffer.concat(chunks).toString("utf8");
      var parsed = null;
      try { parsed = JSON.parse(raw); } catch (e) {}
      if (res.statusCode >= 400) {
        cb(new Error("HTTP " + res.statusCode), parsed, res.statusCode);
        return;
      }
      if (!parsed) {
        cb(new Error("JSON okunamadı"), null, res.statusCode);
        return;
      }
      cb(null, parsed, res.statusCode);
    });
  });

  req.setTimeout(timeoutMs || 9000, function () {
    if (done) { return; }
    done = true;
    try { req.abort(); } catch (e) {}
    cb(new Error("Zaman aşımı"), null, 0);
  });

  req.on("error", function (err) {
    if (done) { return; }
    done = true;
    cb(err, null, 0);
  });

  if (bodyStr) { req.write(bodyStr); }
  req.end();
}

function getVisitorData(forceRefresh, cb) {
  if (!forceRefresh && cachedVisitorData && (Date.now() - visitorFetchedAt) < 1800000) {
    cb(cachedVisitorData);
    return;
  }
  var body = {
    context: {
      client: {
        clientName: "ANDROID_VR",
        clientVersion: VR_VERSION,
        hl: "tr",
        gl: "TR"
      }
    }
  };
  httpsJson(
    "POST",
    "https://www.youtube.com/youtubei/v1/visitor_id?prettyPrint=false",
    body,
    { "User-Agent": VR_UA },
    6000,
    function (err, data) {
      var vd = data && data.responseContext && data.responseContext.visitorData;
      if (!err && vd) {
        cachedVisitorData = vd;
        visitorFetchedAt = Date.now();
      }
      cb(cachedVisitorData || "");
    }
  );
}

function getValidAccessToken(forceRefresh, cb) {
  var auth = loadAuthFromDisk();
  if (!auth || !auth.refreshToken) {
    cb(null, null);
    return;
  }
  if (!forceRefresh && auth.accessToken && auth.expiresAt && Date.now() < (auth.expiresAt - 120000)) {
    cb(null, auth.accessToken);
    return;
  }
  var body = {
    client_id: TV_CLIENT_ID,
    client_secret: TV_CLIENT_SECRET,
    refresh_token: auth.refreshToken,
    grant_type: "refresh_token"
  };
  httpsJson("POST", "https://www.youtube.com/o/oauth2/token", body, { "User-Agent": TV_UA }, 9000, function (err, data) {
    if (err || !data || !data.access_token) {
      if (data && (data.error === "invalid_grant" || data.error === "unauthorized_client")) {
        clearAuthFromDisk();
      }
      cb(err || new Error("Token yenilenemedi"), null);
      return;
    }
    auth.accessToken = data.access_token;
    auth.expiresAt = Date.now() + ((data.expires_in || 3500) * 1000);
    saveAuthToDisk(auth);
    cb(null, auth.accessToken);
  });
}

function fetchAccountProfile(accessToken, cb) {
  var body = {
    context: {
      client: {
        clientName: "TVHTML5",
        clientVersion: "7.20250501.00.00",
        hl: "tr",
        gl: "TR"
      }
    }
  };
  var hdrs = {
    "User-Agent": TV_UA,
    "Authorization": "Bearer " + accessToken
  };
  httpsJson("POST", "https://www.youtube.com/youtubei/v1/account/account_menu?prettyPrint=false", body, hdrs, 8000, function (err, data) {
    if (err || !data) {
      cb("YouTube Hesabı", "");
      return;
    }
    var name = "";
    var handle = "";
    function scan(n, d) {
      if (!n || typeof n !== "object" || d > 20 || (name && handle)) { return; }
      if (n.accountName && !name) { name = textOf(n.accountName); }
      if (n.channelHandle && !handle) { handle = textOf(n.channelHandle); }
      if (n.email && !handle) { handle = textOf(n.email); }
      if (Array.isArray(n)) {
        var i;
        for (i = 0; i < n.length; i++) { scan(n[i], d + 1); }
      } else {
        var ks = Object.keys(n);
        var k;
        for (k = 0; k < ks.length; k++) { scan(n[ks[k]], d + 1); }
      }
    }
    scan(data, 0);
    cb(name || "YouTube Hesabı", handle || "");
  });
}

function textOf(obj) {
  if (!obj) { return ""; }
  if (typeof obj === "string") { return obj; }
  if (obj.simpleText) { return obj.simpleText; }
  if (obj.content) { return obj.content; }
  if (obj.runs && obj.runs.length) {
    var out = "";
    var i;
    for (i = 0; i < obj.runs.length; i++) {
      out += obj.runs[i].text || "";
    }
    return out;
  }
  return "";
}

function parseVideos(root, maxItems) {
  var limit = maxItems || 32;
  var results = [];
  var seen = {};

  function pushItem(id, title, author, dur, views) {
    if (!id || id.length !== 11 || seen[id] || !title) { return; }
    seen[id] = true;
    results.push({
      id: id,
      title: title,
      author: author || "",
      duration: dur || "",
      views: views || "",
      thumb: "http://127.0.0.1:" + PROXY_PORT + "/thumb/" + id + ".jpg"
    });
  }

  function walk(node, depth) {
    if (!node || typeof node !== "object" || depth > 42 || results.length >= limit) { return; }
    if (node.adSlotRenderer || node.promotedSparklesWebRenderer || node.promotedVideoRenderer || node.displayAdRenderer) {
      return;
    }

    if (node.videoRenderer && node.videoRenderer.videoId) {
      var vr = node.videoRenderer;
      pushItem(
        vr.videoId,
        textOf(vr.title),
        textOf(vr.ownerText) || textOf(vr.longBylineText) || textOf(vr.shortBylineText),
        textOf(vr.lengthText),
        textOf(vr.shortViewCountText) || textOf(vr.viewCountText)
      );
      return;
    }

    if (node.gridVideoRenderer && node.gridVideoRenderer.videoId) {
      var gv = node.gridVideoRenderer;
      var gdur = "";
      try {
        var govs = gv.thumbnailOverlays || [];
        var gi;
        for (gi = 0; gi < govs.length; gi++) {
          if (govs[gi].thumbnailOverlayTimeStatusRenderer) {
            gdur = textOf(govs[gi].thumbnailOverlayTimeStatusRenderer.text);
            break;
          }
        }
      } catch (e) {}
      pushItem(
        gv.videoId,
        textOf(gv.title),
        textOf(gv.shortBylineText) || textOf(gv.longBylineText),
        gdur,
        textOf(gv.shortViewCountText) || textOf(gv.viewCountText)
      );
      return;
    }

    if (node.compactVideoRenderer && node.compactVideoRenderer.videoId) {
      var cv = node.compactVideoRenderer;
      pushItem(
        cv.videoId,
        textOf(cv.title),
        textOf(cv.shortBylineText) || textOf(cv.longBylineText),
        textOf(cv.lengthText),
        textOf(cv.shortViewCountText)
      );
      return;
    }

    if (node.tileRenderer) {
      var tr = node.tileRenderer;
      var tid = tr.contentId || (tr.onSelectCommand && tr.onSelectCommand.watchEndpoint && tr.onSelectCommand.watchEndpoint.videoId) || "";
      if (tid && tid.length === 11 && tr.contentType !== "TILE_CONTENT_TYPE_CHANNEL") {
        var tmeta = tr.metadata && tr.metadata.tileMetadataRenderer;
        var ttitle = tmeta ? textOf(tmeta.title) : "";
        var tauthor = "";
        var tviews = "";
        var tdur = "";
        try {
          var lines = (tmeta && tmeta.lines) || [];
          var li, items, lineText;
          for (li = 0; li < lines.length; li++) {
            items = lines[li].lineRenderer && lines[li].lineRenderer.items;
            if (items && items.length) {
              lineText = textOf(items[0].lineItemRenderer && items[0].lineItemRenderer.text);
              if (!tauthor) { tauthor = lineText; }
              else if (!tviews) { tviews = lineText; }
            }
          }
        } catch (e) {}
        try {
          var tovs = (tr.header && tr.header.tileHeaderRenderer && tr.header.tileHeaderRenderer.thumbnailOverlays) || [];
          var ti;
          for (ti = 0; ti < tovs.length; ti++) {
            if (tovs[ti].thumbnailOverlayTimeStatusRenderer) {
              tdur = textOf(tovs[ti].thumbnailOverlayTimeStatusRenderer.text);
              break;
            }
          }
        } catch (e) {}
        if (ttitle) {
          pushItem(tid, ttitle, tauthor, tdur, tviews);
        }
      }
      return;
    }

    if (node.lockupViewModel && node.lockupViewModel.contentId) {
      var lv = node.lockupViewModel;
      var cid = lv.contentId;
      var meta = lv.metadata && lv.metadata.lockupMetadataViewModel;
      var title2 = meta ? textOf(meta.title) : "";
      var author2 = "";
      var views2 = "";
      var dur2 = "";
      try {
        var rows = meta.metadata.contentMetadataViewModel.metadataRows || [];
        if (rows[0] && rows[0].metadataParts && rows[0].metadataParts[0]) {
          author2 = textOf(rows[0].metadataParts[0].text);
        }
        if (rows[1] && rows[1].metadataParts && rows[1].metadataParts[0]) {
          views2 = textOf(rows[1].metadataParts[0].text);
        }
      } catch (e) {}
      try {
        var ovs = lv.contentImage.thumbnailViewModel.overlays || [];
        var oi;
        for (oi = 0; oi < ovs.length; oi++) {
          var b = ovs[oi].thumbnailBottomOverlayViewModel && ovs[oi].thumbnailBottomOverlayViewModel.badges;
          if (b && b[0] && b[0].thumbnailBadgeViewModel && b[0].thumbnailBadgeViewModel.text) {
            dur2 = b[0].thumbnailBadgeViewModel.text;
            break;
          }
        }
      } catch (e) {}
      if (cid.length === 11 && title2) {
        pushItem(cid, title2, author2, dur2, views2);
      }
      return;
    }

    if (Array.isArray(node)) {
      var i;
      for (i = 0; i < node.length; i++) {
        walk(node[i], depth + 1);
      }
    } else {
      var keys = Object.keys(node);
      var k;
      for (k = 0; k < keys.length; k++) {
        walk(node[keys[k]], depth + 1);
      }
    }
  }

  walk(root, 0);
  return results;
}

function fetchBufferRange(remoteUrl, rangeStr, redirects, cb) {
  if (redirects > 3) {
    cb(new Error("Too many redirects"), null);
    return;
  }
  var u = urlMod.parse(remoteUrl);
  var mod = (u.protocol === "http:") ? http : https;
  var opts = {
    hostname: u.hostname,
    port: u.port || (u.protocol === "http:" ? 80 : 443),
    path: u.path,
    method: "GET",
    headers: {
      "User-Agent": VR_UA,
      "Range": "bytes=" + rangeStr
    },
    rejectUnauthorized: false
  };
  var done = false;
  var req = mod.request(opts, function (res) {
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
      res.resume();
      done = true;
      fetchBufferRange(res.headers.location, rangeStr, redirects + 1, cb);
      return;
    }
    var chunks = [];
    res.on("data", function (c) { chunks.push(c); });
    res.on("error", function (err) {
      if (done) { return; }
      done = true;
      cb(err, null);
    });
    res.on("end", function () {
      if (done) { return; }
      done = true;
      if (res.statusCode >= 400) {
        cb(new Error("HTTP " + res.statusCode), null);
        return;
      }
      cb(null, Buffer.concat(chunks));
    });
  });
  req.setTimeout(10000, function () {
    if (done) { return; }
    done = true;
    try { req.abort(); } catch (e) {}
    cb(new Error("range timeout"), null);
  });
  req.on("error", function (err) {
    if (done) { return; }
    done = true;
    cb(err, null);
  });
  req.end();
}

function escapeXml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseSidxBox(buf, indexEnd) {
  if (!buf || buf.length < 32) { return null; }
  if (buf.toString("ascii", 4, 8) !== "sidx") { return null; }
  var ver = buf[8];
  var timescale = buf.readUInt32BE(16);
  if (!timescale) { return null; }
  var pos = (ver === 0) ? 28 : 36;
  if (buf.length < pos + 4) { return null; }
  var refCount = buf.readUInt16BE(pos + 2);
  pos += 4;
  var curOff = parseInt(indexEnd, 10) + 1;
  var curTime = 0;
  var totalDur = 0;
  var segs = [];
  var i, sz, dur, durSec;
  for (i = 0; i < refCount && (pos + 12) <= buf.length; i++) {
    sz = buf.readUInt32BE(pos) & 0x7fffffff;
    dur = buf.readUInt32BE(pos + 4);
    durSec = dur / timescale;
    segs.push({
      start: Math.round(curTime * 1000) / 1000,
      end: Math.round((curTime + durSec) * 1000) / 1000,
      range: curOff + "-" + (curOff + sz - 1),
      dur: dur
    });
    curOff += sz;
    curTime += durSec;
    totalDur += dur;
    pos += 12;
  }
  if (segs.length === 0) { return null; }
  return {
    timescale: timescale,
    avgDur: Math.max(1, Math.round(totalDur / segs.length)),
    totalSec: Math.round(curTime * 1000) / 1000,
    segs: segs
  };
}

function buildSegmentListXml(mediaUrl, initRange, sidx) {
  var out = '        <SegmentList timescale="' + sidx.timescale + '" duration="' + sidx.avgDur + '">\n';
  out += '          <Initialization sourceURL="' + escapeXml(mediaUrl) + '" range="' + initRange + '"/>\n';
  var i;
  for (i = 0; i < sidx.segs.length; i++) {
    out += '          <SegmentURL media="' + escapeXml(mediaUrl) + '" mediaRange="' + sidx.segs[i].range + '"/>\n';
  }
  out += '        </SegmentList>\n';
  return out;
}

function buildDashMpd(videoId, vFmt, aFmt, durationSec, vSidx, aSidx) {
  var dur = durationSec > 0 ? durationSec : Math.round((parseInt(vFmt.approxDurationMs || "0", 10) || 60000) / 1000);
  var vMime = (vFmt.mimeType || "video/mp4").split(";")[0].trim();
  var vCodecMatch = (vFmt.mimeType || "").match(/codecs="([^"]+)"/);
  var vCodec = vCodecMatch ? vCodecMatch[1] : "avc1.4d401f";
  var aMime = (aFmt.mimeType || "audio/mp4").split(";")[0].trim();
  var aCodecMatch = (aFmt.mimeType || "").match(/codecs="([^"]+)"/);
  var aCodec = aCodecMatch ? aCodecMatch[1] : "mp4a.40.2";

  var vUrl = "http://127.0.0.1:" + PROXY_PORT + "/stream/" + videoId + "/" + vFmt.itag;
  var aUrl = "http://127.0.0.1:" + PROXY_PORT + "/stream/" + videoId + "/" + aFmt.itag;
  var vInit = vFmt.initRange.start + "-" + vFmt.initRange.end;
  var aInit = aFmt.initRange.start + "-" + aFmt.initRange.end;

  return '<?xml version="1.0" encoding="UTF-8"?>\n'
    + '<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static" '
    + 'mediaPresentationDuration="PT' + dur + 'S" minBufferTime="PT2S" '
    + 'profiles="urn:mpeg:dash:profile:isoff-main:2011">\n'
    + '  <Period duration="PT' + dur + 'S">\n'
    + '    <AdaptationSet mimeType="' + escapeXml(vMime) + '">\n'
    + '      <Representation id="v' + vFmt.itag + '" codecs="' + escapeXml(vCodec) + '" '
    + 'width="' + (vFmt.width || 1280) + '" height="' + (vFmt.height || 720) + '" '
    + 'bandwidth="' + (vFmt.bitrate || 2000000) + '">\n'
    + buildSegmentListXml(vUrl, vInit, vSidx)
    + '      </Representation>\n'
    + '    </AdaptationSet>\n'
    + '    <AdaptationSet mimeType="' + escapeXml(aMime) + '">\n'
    + '      <Representation id="a' + aFmt.itag + '" codecs="' + escapeXml(aCodec) + '" '
    + 'bandwidth="' + (aFmt.bitrate || 128000) + '">\n'
    + '        <AudioChannelConfiguration schemeIdUri="urn:mpeg:dash:23003:3:audio_channel_configuration:2011" value="2"/>\n'
    + buildSegmentListXml(aUrl, aInit, aSidx)
    + '      </Representation>\n'
    + '    </AdaptationSet>\n'
    + '  </Period>\n'
    + '</MPD>\n';
}

function pipeUpstream(remoteUrl, forcedRange, clientReq, clientRes, redirects) {
  if (redirects > 3) {
    try {
      if (!clientRes.headersSent) { clientRes.writeHead(502); }
      clientRes.end("Too many redirects");
    } catch (e) {}
    return;
  }
  var u = urlMod.parse(remoteUrl);
  var mod = (u.protocol === "http:") ? http : https;
  var headers = { "User-Agent": VR_UA };
  if (forcedRange) {
    headers["Range"] = "bytes=" + forcedRange;
  } else if (clientReq.headers && clientReq.headers.range) {
    headers["Range"] = clientReq.headers.range;
  }

  var opts = {
    hostname: u.hostname,
    port: u.port || (u.protocol === "http:" ? 80 : 443),
    path: u.path,
    method: clientReq.method === "HEAD" ? "HEAD" : "GET",
    headers: headers,
    rejectUnauthorized: false
  };

  var aborted = false;
  var upReq = mod.request(opts, function (upRes) {
    if (aborted) {
      try { upRes.resume(); } catch (e) {}
      return;
    }
    if (upRes.statusCode >= 300 && upRes.statusCode < 400 && upRes.headers.location) {
      try { upRes.resume(); } catch (e) {}
      pipeUpstream(upRes.headers.location, forcedRange, clientReq, clientRes, redirects + 1);
      return;
    }

    var outHeaders = {};
    var copy = ["content-type", "content-length", "cache-control"];
    if (!forcedRange) {
      copy.push("content-range");
      copy.push("accept-ranges");
    }
    var i, h;
    for (i = 0; i < copy.length; i++) {
      h = copy[i];
      if (upRes.headers[h]) { outHeaders[h] = upRes.headers[h]; }
    }
    if (!forcedRange && !outHeaders["accept-ranges"]) {
      outHeaders["accept-ranges"] = "bytes";
    }
    outHeaders["Access-Control-Allow-Origin"] = "*";

    /* For /chunk/... return 200 OK so Qt5WebKit XHR handles it cleanly */
    var outStatus = forcedRange ? (upRes.statusCode === 206 ? 200 : upRes.statusCode) : upRes.statusCode;

    upRes.on("error", function () {
      try { clientRes.end(); } catch (e) {}
    });

    try {
      clientRes.writeHead(outStatus, outHeaders);
      upRes.pipe(clientRes);
    } catch (e) {
      try { upReq.abort(); } catch (e2) {}
    }
  });

  upReq.setTimeout(25000, function () {
    aborted = true;
    try { upReq.abort(); } catch (e) {}
    try { clientRes.end(); } catch (e) {}
  });

  upReq.on("error", function () {
    if (aborted) { return; }
    try {
      if (!clientRes.headersSent) { clientRes.writeHead(502, { "Access-Control-Allow-Origin": "*" }); }
      clientRes.end();
    } catch (e) {}
  });

  clientRes.on("error", function () {
    aborted = true;
    try { upReq.abort(); } catch (e) {}
  });

  clientRes.on("close", function () {
    if (!clientRes.finished) {
      aborted = true;
      try { upReq.abort(); } catch (e) {}
    }
  });

  upReq.end();
}

function sendJson(res, code, obj) {
  var body = JSON.stringify(obj);
  try {
    res.writeHead(code, {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Length": Buffer.byteLength(body, "utf8"),
      "Access-Control-Allow-Origin": "*"
    });
    res.end(body);
  } catch (e) {}
}

function ensureProxyServer(cb) {
  if (proxyReady && proxyServer) {
    if (cb) { cb(); }
    return;
  }
  proxyServer = http.createServer(function (req, res) {
    try {
      if (req.setTimeout) { req.setTimeout(0); }
      if (res.setTimeout) { res.setTimeout(0); }
    } catch (e) {}

    res.on("error", function () {});
    req.on("error", function () {});

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
        "Access-Control-Allow-Headers": "Range"
      });
      res.end();
      return;
    }

    var parsed = urlMod.parse(req.url, true);
    var p = parsed.pathname || "";

    /* 0. App debug log sink: /log?m=... */
    if (p === "/log") {
      var msg = (parsed.query && parsed.query.m) || "";
      if (msg) {
        try {
          fs.appendFileSync("/tmp/ytlite_app.log", new Date().toISOString() + " " + msg.slice(0, 400) + "\n");
        } catch (e) {}
      }
      res.writeHead(200, { "Access-Control-Allow-Origin": "*", "Content-Length": 2 });
      res.end("ok");
      return;
    }

    /* 1. Thumbnail proxy: /thumb/<videoId>.jpg */
    var mThumb = p.match(/^\/thumb\/([A-Za-z0-9_-]{11})\.jpg$/);
    if (mThumb) {
      pipeUpstream("https://i.ytimg.com/vi/" + mThumb[1] + "/mqdefault.jpg", null, req, res, 0);
      return;
    }

    /* 2a. Native webOS MPEG-DASH SegmentList manifest: /dash/<videoId>/<itag>.mpd */
    var mDash = p.match(/^\/dash\/([A-Za-z0-9_-]{11})\/(\d+)\.mpd$/);
    if (mDash) {
      var dvid = mDash[1];
      var ditag = mDash[2];
      var dEntry = streamCache[dvid];
      var dvFmt = dEntry && dEntry.formatsByItag[ditag];
      var daFmt = dEntry && dEntry.formatsByItag["140"];
      if (!dEntry || !dvFmt || !daFmt || !dvFmt.initRange || !dvFmt.indexRange || !daFmt.initRange || !daFmt.indexRange) {
        res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
        res.end("Manifest unavailable");
        return;
      }
      dEntry.mpdCache = dEntry.mpdCache || {};
      if (dEntry.mpdCache[ditag]) {
        var cMpd = dEntry.mpdCache[ditag];
        res.writeHead(200, {
          "Content-Type": "application/dash+xml",
          "Content-Length": Buffer.byteLength(cMpd, "utf8"),
          "Access-Control-Allow-Origin": "*"
        });
        res.end(cMpd);
        return;
      }
      var dvIdx = dvFmt.indexRange.start + "-" + dvFmt.indexRange.end;
      var daIdx = daFmt.indexRange.start + "-" + daFmt.indexRange.end;
      var dvSidx = null;
      var daSidx = null;
      var dPending = 2;
      var finishDash = function () {
        dPending--;
        if (dPending > 0) { return; }
        if (!dvSidx || !daSidx) {
          res.writeHead(502, { "Access-Control-Allow-Origin": "*" });
          res.end("SIDX unavailable");
          return;
        }
        var mpd = buildDashMpd(dvid, dvFmt, daFmt, dEntry.durationSec, dvSidx, daSidx);
        dEntry.mpdCache[ditag] = mpd;
        res.writeHead(200, {
          "Content-Type": "application/dash+xml",
          "Content-Length": Buffer.byteLength(mpd, "utf8"),
          "Access-Control-Allow-Origin": "*"
        });
        res.end(mpd);
      };
      fetchBufferRange(dvFmt.url, dvIdx, 0, function (err, buf) {
        if (!err && buf) { dvSidx = parseSidxBox(buf, dvFmt.indexRange.end); }
        finishDash();
      });
      fetchBufferRange(daFmt.url, daIdx, 0, function (err, buf) {
        if (!err && buf) { daSidx = parseSidxBox(buf, daFmt.indexRange.end); }
        finishDash();
      });
      return;
    }

    /* 2b. MSE segment map JSON: /segmap/<videoId>/<vItag> */
    var mSeg = p.match(/^\/segmap\/([A-Za-z0-9_-]{11})\/(\d+)$/);
    if (mSeg) {
      var vid = mSeg[1];
      var vItag = mSeg[2];
      var entry = streamCache[vid];
      var vFmt = entry && entry.formatsByItag[vItag];
      var aFmt = entry && entry.formatsByItag["140"];
      if (!entry || !vFmt || !aFmt || !vFmt.initRange || !vFmt.indexRange || !aFmt.initRange || !aFmt.indexRange) {
        sendJson(res, 404, { ok: false, error: "Akış haritası yok" });
        return;
      }
      entry.segmapCache = entry.segmapCache || {};
      if (entry.segmapCache[vItag]) {
        sendJson(res, 200, entry.segmapCache[vItag]);
        return;
      }
      var vIdxRange = vFmt.indexRange.start + "-" + vFmt.indexRange.end;
      var aIdxRange = aFmt.indexRange.start + "-" + aFmt.indexRange.end;
      var vSidx = null;
      var aSidx = null;
      var pending = 2;
      var finishSegmap = function () {
        pending--;
        if (pending > 0) { return; }
        if (!vSidx || !aSidx) {
          sendJson(res, 502, { ok: false, error: "Segment indeksi okunamadı" });
          return;
        }
        var out = {
          ok: true,
          durationSec: entry.durationSec || Math.round(vSidx.totalSec),
          video: {
            itag: vItag,
            mime: vFmt.mimeType || 'video/mp4; codecs="avc1.4d401f"',
            initRange: vFmt.initRange.start + "-" + vFmt.initRange.end,
            segs: vSidx.segs
          },
          audio: {
            itag: "140",
            mime: aFmt.mimeType || 'audio/mp4; codecs="mp4a.40.2"',
            initRange: aFmt.initRange.start + "-" + aFmt.initRange.end,
            segs: aSidx.segs
          }
        };
        entry.segmapCache[vItag] = out;
        sendJson(res, 200, out);
      };
      fetchBufferRange(vFmt.url, vIdxRange, 0, function (err, buf) {
        if (!err && buf) { vSidx = parseSidxBox(buf, vFmt.indexRange.end); }
        finishSegmap();
      });
      fetchBufferRange(aFmt.url, aIdxRange, 0, function (err, buf) {
        if (!err && buf) { aSidx = parseSidxBox(buf, aFmt.indexRange.end); }
        finishSegmap();
      });
      return;
    }

    /* 3. Simple CORS-free chunk proxy for MSE: /chunk/<videoId>/<itag>/<start>-<end> */
    var mChunk = p.match(/^\/chunk\/([A-Za-z0-9_-]{11})\/(\d+)\/(\d+-\d+)$/);
    if (mChunk) {
      var cEntry = streamCache[mChunk[1]];
      var cFmt = cEntry && cEntry.formatsByItag[mChunk[2]];
      if (!cFmt || !cFmt.url) {
        res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
        res.end("Expired");
        return;
      }
      pipeUpstream(cFmt.url, mChunk[3], req, res, 0);
      return;
    }

    /* 4. Direct media byte-range stream proxy (MP4 fallback): /stream/<videoId>/<itag> */
    var mStream = p.match(/^\/stream\/([A-Za-z0-9_-]{11})\/(\d+)$/);
    if (mStream) {
      var stEntry = streamCache[mStream[1]];
      var fmt = stEntry && stEntry.formatsByItag[mStream[2]];
      if (!fmt || !fmt.url) {
        res.writeHead(404, { "Access-Control-Allow-Origin": "*" });
        res.end("Stream expired");
        return;
      }
      pipeUpstream(fmt.url, null, req, res, 0);
      return;
    }

    res.writeHead(404);
    res.end("Not found");
  });

  proxyServer.on("error", function () {
    proxyReady = true;
    if (cb) { cb(); }
  });

  proxyServer.listen(PROXY_PORT, "127.0.0.1", function () {
    proxyReady = true;
    if (cb) { cb(); }
  });
}

function stopProxyServer() {
  if (proxyServer) {
    try { proxyServer.close(); } catch (e) {}
    proxyServer = null;
    proxyReady = false;
  }
}

function fetchSponsorBlock(videoId, cb) {
  var cats = encodeURIComponent(JSON.stringify([
    "sponsor", "selfpromo", "interaction", "intro", "outro", "preview", "music_offtopic"
  ]));
  var sbUrl = "https://sponsor.ajay.app/api/skipSegments?videoID=" + encodeURIComponent(videoId) + "&categories=" + cats;
  httpsJson("GET", sbUrl, null, {}, 3500, function (err, data) {
    if (err || !Array.isArray(data)) {
      cb([]);
      return;
    }
    var segs = [];
    var i, item;
    for (i = 0; i < data.length; i++) {
      item = data[i];
      if (item && item.segment && item.segment.length === 2 && item.segment[1] > item.segment[0]) {
        segs.push({
          start: item.segment[0],
          end: item.segment[1],
          category: item.category || "sponsor",
          label: SB_LABELS[item.category] || "Sponsor"
        });
      }
    }
    segs.sort(function (a, b) { return a.start - b.start; });
    cb(segs);
  });
}

/* --- LUNA METHODS --- */

service.register(
  "keepAlive",
  function (message) {
    if (message.isSubscription) {
      keepAliveTokens[message.uniqueToken] = true;
      if (service.activityManager) {
        service.activityManager.exitOnTimeout = false;
        if (service.activityManager._stopTimer) {
          service.activityManager._stopTimer();
        }
      }
    }
    ensureProxyServer(function () {
      message.respond({ returnValue: true, proxyPort: PROXY_PORT });
    });
  },
  function (message) {
    delete keepAliveTokens[message.uniqueToken];
    if (Object.keys(keepAliveTokens).length === 0) {
      stopProxyServer();
      if (service.activityManager) {
        service.activityManager.exitOnTimeout = true;
        service.activityManager.idleTimeout = 5;
        if (service.activityManager._startTimer) {
          service.activityManager._startTimer();
        }
      }
    }
  }
);

service.register("authStatus", function (message) {
  var auth = loadAuthFromDisk();
  if (!auth || !auth.refreshToken) {
    message.respond({ returnValue: true, signedIn: false });
    return;
  }
  getValidAccessToken(false, function (err, token) {
    if (err || !token) {
      message.respond({ returnValue: true, signedIn: false });
      return;
    }
    if (auth.accountName) {
      message.respond({
        returnValue: true,
        signedIn: true,
        accountName: auth.accountName,
        accountHandle: auth.accountHandle || ""
      });
      return;
    }
    fetchAccountProfile(token, function (name, handle) {
      auth.accountName = name;
      auth.accountHandle = handle;
      saveAuthToDisk(auth);
      message.respond({
        returnValue: true,
        signedIn: true,
        accountName: name,
        accountHandle: handle
      });
    });
  });
});

service.register("authStart", function (message) {
  var body = {
    client_id: TV_CLIENT_ID,
    scope: TV_OAUTH_SCOPE,
    device_id: "lg-webos-ytlite",
    device_model: "ytlr::lg::webos-tv"
  };
  httpsJson("POST", "https://www.youtube.com/o/oauth2/device/code", body, { "User-Agent": TV_UA }, 9000, function (err, data) {
    if (err || !data || !data.user_code || !data.device_code) {
      message.respond({ returnValue: false, errorText: (err && err.message) || "Aktivasyon kodu alınamadı" });
      return;
    }
    message.respond({
      returnValue: true,
      userCode: data.user_code,
      deviceCode: data.device_code,
      verificationUrl: data.verification_url || "https://www.google.com/device",
      interval: data.interval || 5,
      expiresIn: data.expires_in || 1800
    });
  });
});

service.register("authPoll", function (message) {
  var deviceCode = message.payload && message.payload.deviceCode;
  if (!deviceCode) {
    message.respond({ returnValue: false, status: "error", errorText: "deviceCode yok" });
    return;
  }
  var body = {
    client_id: TV_CLIENT_ID,
    client_secret: TV_CLIENT_SECRET,
    code: deviceCode,
    grant_type: "http://oauth.net/grant_type/device/1.0"
  };
  httpsJson("POST", "https://www.youtube.com/o/oauth2/token", body, { "User-Agent": TV_UA }, 9000, function (err, data) {
    if (data && data.access_token && data.refresh_token) {
      var saved = {
        accessToken: data.access_token,
        refreshToken: data.refresh_token,
        expiresAt: Date.now() + ((data.expires_in || 3500) * 1000),
        accountName: "",
        accountHandle: ""
      };
      saveAuthToDisk(saved);
      fetchAccountProfile(data.access_token, function (name, handle) {
        saved.accountName = name;
        saved.accountHandle = handle;
        saveAuthToDisk(saved);
        message.respond({
          returnValue: true,
          status: "signed_in",
          accountName: name,
          accountHandle: handle
        });
      });
      return;
    }
    var errCode = data && data.error;
    if (errCode === "authorization_pending" || errCode === "slow_down") {
      message.respond({ returnValue: true, status: "pending" });
      return;
    }
    if (errCode === "access_denied" || errCode === "expired_token") {
      message.respond({ returnValue: true, status: "expired", errorText: "Kod süresi doldu veya iptal edildi" });
      return;
    }
    message.respond({ returnValue: true, status: "pending" });
  });
});

service.register("authLogout", function (message) {
  clearAuthFromDisk();
  message.respond({ returnValue: true, signedIn: false });
});

service.register("browse", function (message) {
  var feed = (message.payload && message.payload.feed) || "home";
  var browseId = BROWSE_IDS[feed] || "default";

  ensureProxyServer(function () {
    var doBrowse = function (forceRefresh, retried) {
      getValidAccessToken(forceRefresh, function (err, token) {
        if (err || !token) {
          message.respond({ returnValue: false, needAuth: true, errorText: "Bu bölüm için Google hesabınıza giriş yapın." });
          return;
        }
        var body = {
          context: {
            client: {
              clientName: "TVHTML5",
              clientVersion: "7.20250501.00.00",
              hl: "tr",
              gl: "TR"
            }
          },
          browseId: browseId
        };
        var hdrs = {
          "User-Agent": TV_UA,
          "Authorization": "Bearer " + token
        };
        httpsJson("POST", "https://www.youtube.com/youtubei/v1/browse?prettyPrint=false", body, hdrs, 10000, function (bErr, data, code) {
          if ((code === 401 || code === 403) && !retried) {
            doBrowse(true, true);
            return;
          }
          if (bErr || !data) {
            message.respond({ returnValue: false, errorText: (bErr && bErr.message) || "Akış alınamadı" });
            return;
          }
          var items = parseVideos(data, 32);
          message.respond({ returnValue: true, feed: feed, count: items.length, items: items });
        });
      });
    };
    doBrowse(false, false);
  });
});

service.register("search", function (message) {
  var payload = message.payload || {};
  var query = payload.query;
  if (!query && payload.category) {
    query = CATEGORY_QUERIES[payload.category] || CATEGORY_QUERIES.discover;
  }
  if (!query) { query = CATEGORY_QUERIES.discover; }

  ensureProxyServer(function () {
    var body = {
      context: {
        client: {
          clientName: "WEB",
          clientVersion: "2.20250501.00.00",
          hl: "tr",
          gl: "TR"
        }
      },
      query: query,
      params: "EgIQAQ=="
    };
    httpsJson("POST", "https://www.youtube.com/youtubei/v1/search?prettyPrint=false", body, {}, 9000, function (err, data) {
      if (err || !data) {
        message.respond({ returnValue: false, errorText: (err && err.message) || "Arama başarısız" });
        return;
      }
      var items = parseVideos(data, 28);
      message.respond({ returnValue: true, query: query, count: items.length, items: items });
    });
  });
});

service.register("related", function (message) {
  var videoId = message.payload && message.payload.videoId;
  if (!videoId) {
    message.respond({ returnValue: false, errorText: "videoId gerekli" });
    return;
  }
  ensureProxyServer(function () {
    var body = {
      context: {
        client: {
          clientName: "WEB",
          clientVersion: "2.20250501.00.00",
          hl: "tr",
          gl: "TR"
        }
      },
      videoId: videoId
    };
    httpsJson("POST", "https://www.youtube.com/youtubei/v1/next?prettyPrint=false", body, {}, 9000, function (err, data) {
      if (err || !data) {
        message.respond({ returnValue: false, errorText: (err && err.message) || "Öneriler alınamadı" });
        return;
      }
      var items = parseVideos(data, 24);
      var filtered = [];
      var i;
      for (i = 0; i < items.length; i++) {
        if (items[i].id !== videoId) { filtered.push(items[i]); }
      }
      message.respond({ returnValue: true, count: filtered.length, items: filtered.slice(0, 16) });
    });
  });
});

service.register("resolve", function (message) {
  var videoId = message.payload && message.payload.videoId;
  if (!videoId || videoId.length !== 11) {
    message.respond({ returnValue: false, errorText: "Geçersiz video ID" });
    return;
  }

  ensureProxyServer(function () {
    var playerDone = false;
    var sbDone = false;
    var playerErr = null;
    var playerRes = null;
    var sbSegs = [];

    var maybeRespond = function () {
      if (!playerDone || !sbDone) { return; }
      if (playerErr || !playerRes) {
        message.respond({ returnValue: false, errorText: (playerErr && playerErr.message) || "Video çözümlenemedi" });
        return;
      }
      playerRes.segments = sbSegs;
      message.respond(playerRes);
    };

    fetchSponsorBlock(videoId, function (segs) {
      sbSegs = segs || [];
      sbDone = true;
      maybeRespond();
    });

    var requestPlayer = function (forceFreshVisitor, retried) {
      getVisitorData(forceFreshVisitor, function (visitorData) {
        var body = {
          context: {
            client: {
              clientName: "ANDROID_VR",
              clientVersion: VR_VERSION,
              deviceMake: "Oculus",
              deviceModel: "Quest 3",
              osName: "Android",
              osVersion: "12L",
              androidSdkVersion: 32,
              hl: "tr",
              gl: "TR"
            }
          },
          videoId: videoId,
          contentCheckOk: true,
          racyCheckOk: true
        };
        var vrHeaders = { "User-Agent": VR_UA };
        if (visitorData) {
          body.context.client.visitorData = visitorData;
          vrHeaders["X-Goog-Visitor-Id"] = visitorData;
        }

        httpsJson("POST", "https://www.youtube.com/youtubei/v1/player?prettyPrint=false", body, vrHeaders, 9000, function (err, data) {
          if (err || !data) {
            playerDone = true;
            playerErr = err || new Error("Player yanıtı yok");
            maybeRespond();
            return;
          }
          var ps = data.playabilityStatus || {};
          if (ps.status !== "OK") {
            if (!retried && ps.status === "LOGIN_REQUIRED") {
              requestPlayer(true, true);
              return;
            }
            playerDone = true;
            playerErr = new Error(ps.reason || ("Oynatılamıyor: " + (ps.status || "bilinmiyor")));
            maybeRespond();
            return;
          }

          var vd = data.videoDetails || {};
          var sd = data.streamingData || {};
          var all = (sd.formats || []).concat(sd.adaptiveFormats || []);
          var byItag = {};
          var i, f, key;
          for (i = 0; i < all.length; i++) {
            f = all[i];
            if (f && f.itag && f.url) {
              key = String(f.itag);
              if (!byItag[key] || (f.audioTrack && f.audioTrack.audioIsDefault)) {
                byItag[key] = f;
              }
            }
          }

          var durSec = parseInt(vd.lengthSeconds || "0", 10) || 0;
          var cacheKeys = Object.keys(streamCache);
          if (cacheKeys.length > 8) {
            delete streamCache[cacheKeys[0]];
          }
          streamCache[videoId] = {
            fetchedAt: Date.now(),
            durationSec: durSec,
            formatsByItag: byItag,
            segmapCache: {}
          };

          var qualities = [];
          var hasAudio140 = !!(byItag["140"] && byItag["140"].initRange && byItag["140"].indexRange);
          var mseCandidates = [
            { itags: ["137", "299"], label: "1080p HD" },
            { itags: ["136", "298"], label: "720p HD" },
            { itags: ["135"], label: "480p" }
          ];
          var ci, chosenItag, vf;
          for (i = 0; i < mseCandidates.length; i++) {
            chosenItag = null;
            for (ci = 0; ci < mseCandidates[i].itags.length; ci++) {
              vf = byItag[mseCandidates[i].itags[ci]];
              if (vf && vf.initRange && vf.indexRange) {
                chosenItag = mseCandidates[i].itags[ci];
                break;
              }
            }
            if (hasAudio140 && chosenItag) {
              qualities.push({
                label: mseCandidates[i].label,
                mode: "dash",
                itag: chosenItag,
                url: "http://127.0.0.1:" + PROXY_PORT + "/dash/" + videoId + "/" + chosenItag + ".mpd"
              });
            }
          }

          if (byItag["22"]) {
            qualities.push({
              label: "720p MP4",
              mode: "mp4",
              itag: "22",
              url: "http://127.0.0.1:" + PROXY_PORT + "/stream/" + videoId + "/22"
            });
          }
          if (byItag["18"]) {
            qualities.push({
              label: "360p MP4",
              mode: "mp4",
              itag: "18",
              url: "http://127.0.0.1:" + PROXY_PORT + "/stream/" + videoId + "/18"
            });
          }

          playerDone = true;
          if (qualities.length === 0) {
            playerErr = new Error("Uyumlu H.264/MP4 akışı bulunamadı");
            maybeRespond();
            return;
          }

          playerRes = {
            returnValue: true,
            videoId: videoId,
            title: vd.title || "",
            author: vd.author || "",
            durationSec: durSec,
            views: vd.viewCount || "",
            thumb: "http://127.0.0.1:" + PROXY_PORT + "/thumb/" + videoId + ".jpg",
            qualities: qualities
          };
          maybeRespond();
        });
      });
    };

    requestPlayer(false, false);
  });
});
