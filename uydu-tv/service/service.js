/* Uydu TV privileged Luna service v1.3.0 (Node.js v0.10 ES5 compatible) */
"use strict";

process.on("uncaughtException", function () {});

var Service = require("webos-service");
var service = new Service("org.local.uydutv.service");

/* Force outgoing Luna calls onto the private bus once elevated via Homebrew */
if (service.privateHandle) {
  service.sendingHandle = service.privateHandle;
}
if (service.activityManager) {
  service.activityManager.idleTimeout = 30;
}

var APP_ID = "org.local.uydutv";
var MAX_EPG_CACHE = 180;
var lastChannelPersistTimer = null;

var state = {
  broadcastId: null,
  opening: false,
  vsmConnected: false,
  currentChannel: null,
  previousChannelId: null,
  lastChannelId: null,
  videoSignalState: "unknown",
  tunerLock: false,
  tuneStartedAt: 0,
  tuneTargetId: null,
  lastCallMs: null,
  lastLockMs: null,
  lastVideoMs: null,
  channelModeName: "Uydu",
  channelCache: null,
  channelCacheAt: 0
};

/* Serialized tune queue: prevents overlapping changeChannel calls to tvservice */
var tuneQueue = {
  inFlight: false,
  watchdog: null,
  pending: null
};

var epgCache = {};
var epgOrder = [];

var subs = {
  currentChannel: null,
  changeResult: null,
  channelState: null,
  vsmState: null
};

var watchers = {};

function nowMs() {
  return Date.now();
}

function broadcastEvent(payload) {
  var keys = Object.keys(watchers);
  var i;
  for (i = 0; i < keys.length; i++) {
    try {
      watchers[keys[i]].respond(payload);
    } catch (e) {
      delete watchers[keys[i]];
    }
  }
}

function signalKeyFromChannelId(cid) {
  /* "7_113_5_0_40601_10100_1070" -> "40601_10100_1070" */
  if (!cid || typeof cid !== "string") { return ""; }
  var p = cid.split("_");
  if (p.length >= 7) {
    return p[4] + "_" + p[5] + "_" + p[6];
  }
  return "";
}

function parseEpgDate(str) {
  if (!str || typeof str !== "string") { return null; }
  var p = str.split(",");
  if (p.length < 6) { return null; }
  var y = parseInt(p[0], 10);
  var m = parseInt(p[1], 10) - 1;
  var d = parseInt(p[2], 10);
  var hh = parseInt(p[3], 10);
  var mm = parseInt(p[4], 10);
  var ss = parseInt(p[5], 10);
  if (isNaN(y) || isNaN(hh)) { return null; }
  var dt = new Date(y, m, d, hh, mm, ss);
  var hhStr = hh < 10 ? "0" + hh : String(hh);
  var mmStr = mm < 10 ? "0" + mm : String(mm);
  return {
    ms: dt.getTime(),
    hm: hhStr + ":" + mmStr
  };
}

function extractDescription(item) {
  if (!item) { return ""; }
  if (item.description && item.description.length > 0) {
    return item.description.slice(0, 220);
  }
  if (item.extendedDescription && item.extendedDescription.length > 0) {
    var parts = [];
    var i;
    for (i = 0; i < item.extendedDescription.length; i++) {
      if (item.extendedDescription[i] && item.extendedDescription[i].extendedText) {
        parts.push(item.extendedDescription[i].extendedText);
      }
    }
    var joined = parts.join("");
    return joined.length > 220 ? (joined.slice(0, 217) + "…") : joined;
  }
  return "";
}

function formatProgramItem(item) {
  if (!item) { return null; }
  var title = item.programName || item.programMainTitle || "";
  if (!title) { return null; }
  var st = parseEpgDate(item.localStartTime || item.DSTStartTime);
  var en = parseEpgDate(item.localEndTime || item.DSTEndTime);
  return {
    title: title,
    start: st ? st.hm : "",
    end: en ? en.hm : "",
    startMs: st ? st.ms : 0,
    endMs: en ? en.ms : 0,
    desc: extractDescription(item)
  };
}

function putEpgCache(channelId, data, expiresAt) {
  if (!epgCache[channelId]) {
    epgOrder.push(channelId);
    if (epgOrder.length > MAX_EPG_CACHE) {
      var oldest = epgOrder.shift();
      delete epgCache[oldest];
    }
  }
  epgCache[channelId] = {
    data: data,
    expiresAt: expiresAt
  };
}

function fetchProgramsBatch(channelIds, forceRefresh, cb) {
  var tNow = nowMs();
  var out = {};
  var missing = [];
  var sigToId = {};
  var i, cid, cached, sk;

  for (i = 0; i < channelIds.length; i++) {
    cid = channelIds[i];
    if (!cid) { continue; }
    cached = epgCache[cid];
    if (!forceRefresh && cached && tNow < cached.expiresAt) {
      out[cid] = cached.data;
    } else {
      missing.push(cid);
      sk = signalKeyFromChannelId(cid);
      if (sk) { sigToId[sk] = cid; }
    }
  }

  if (missing.length === 0) {
    cb({ returnValue: true, cached: true, programs: out });
    return;
  }

  service.call(
    "luna://com.webos.service.iepg/getCurrentNextEventList",
    { dataType: 0, sort: 0, channelId: missing },
    function (msg) {
      var p = msg.payload || {};
      var list = (p.returnValue && p.programList) ? p.programList : [];
      var grouped = {};
      var j, raw, targetId, fmt, entry, exp;

      for (j = 0; j < list.length; j++) {
        raw = list[j];
        targetId = (raw.channelId && raw.channelId.length > 0)
          ? raw.channelId
          : (sigToId[raw.signalChannelId] || (missing.length === 1 ? missing[0] : ""));
        if (!targetId) { continue; }
        if (!grouped[targetId]) { grouped[targetId] = { now: null, next: null }; }
        fmt = formatProgramItem(raw);
        if (!fmt) { continue; }
        if (raw.isPresent && !grouped[targetId].now) {
          grouped[targetId].now = fmt;
        } else if (!raw.isPresent && !grouped[targetId].next) {
          grouped[targetId].next = fmt;
        } else if (!grouped[targetId].now) {
          grouped[targetId].now = fmt;
        } else if (!grouped[targetId].next && grouped[targetId].now.title !== fmt.title) {
          grouped[targetId].next = fmt;
        }
      }

      for (j = 0; j < missing.length; j++) {
        cid = missing[j];
        entry = grouped[cid] || { now: null, next: null };
        exp = tNow + (entry.now ? 180000 : 45000);
        if (entry.now && entry.now.endMs > tNow && entry.now.endMs < exp) {
          exp = entry.now.endMs + 2000;
        }
        putEpgCache(cid, entry, exp);
        out[cid] = entry;
      }

      cb({ returnValue: true, cached: false, programs: out });
    }
  );
}

function cancelInternalSubs() {
  var names = ["currentChannel", "changeResult", "channelState", "vsmState"];
  var i;
  for (i = 0; i < names.length; i++) {
    if (subs[names[i]]) {
      try {
        subs[names[i]].cancel();
      } catch (e) {}
      subs[names[i]] = null;
    }
  }
}

function attachInternalSubs(broadcastId) {
  cancelInternalSubs();

  subs.currentChannel = service.subscribe(
    "luna://com.webos.service.tv.broadcast/getCurrentChannel",
    { broadcastId: broadcastId, subscribe: true }
  );
  subs.currentChannel.on("response", function (msg) {
    var p = msg.payload || {};
    if (p.returnValue && p.channel) {
      var prevId = state.currentChannel ? state.currentChannel.channelId : null;
      if (prevId && prevId !== p.channel.channelId) {
        state.previousChannelId = prevId;
      }
      state.currentChannel = {
        channelId: p.channel.channelId,
        channelNumber: p.channel.channelNumber,
        channelName: p.channel.channelName,
        channelTypeId: p.channel.channelTypeId,
        channelTypeName: p.channel.channelTypeName,
        isScrambled: !!p.channel.isScrambled,
        isLocked: !!p.channel.isLocked,
        physicalNumber: p.channel.physicalNumber || 0
      };
      state.lastChannelId = p.channel.channelId;
      broadcastEvent({
        returnValue: true,
        event: "channel",
        broadcastId: state.broadcastId,
        channel: state.currentChannel,
        previousChannelId: state.previousChannelId
      });
    }
  });

  subs.changeResult = service.subscribe(
    "luna://com.webos.service.tv.broadcast/getChannelChangeResult",
    { broadcastId: broadcastId, subscribe: true }
  );
  subs.changeResult.on("response", function (msg) {
    var p = msg.payload || {};
    if (typeof p.tunerLock === "boolean") {
      state.tunerLock = p.tunerLock;
      if (p.tunerLock && state.tuneStartedAt > 0 && state.lastLockMs === null) {
        state.lastLockMs = nowMs() - state.tuneStartedAt;
      }
      broadcastEvent({
        returnValue: true,
        event: "tuner",
        tunerLock: state.tunerLock,
        changeResult: p.changeResult || "",
        callMs: state.lastCallMs,
        lockMs: state.lastLockMs,
        videoMs: state.lastVideoMs
      });
    }
  });

  subs.channelState = service.subscribe(
    "luna://com.webos.service.tv.broadcast/getChannelState",
    { broadcastId: broadcastId, subscribe: true }
  );
  subs.channelState.on("response", function (msg) {
    var p = msg.payload || {};
    if (p.channelState && p.channelState.videoSignalState) {
      var vs = p.channelState.videoSignalState;
      state.videoSignalState = vs;
      if (vs === "good" && state.tuneStartedAt > 0 && state.lastVideoMs === null) {
        state.lastVideoMs = nowMs() - state.tuneStartedAt;
      }
      broadcastEvent({
        returnValue: true,
        event: "signal",
        videoSignalState: vs,
        screensaver: p.channelState.channelScreensaverType || "",
        callMs: state.lastCallMs,
        lockMs: state.lastLockMs,
        videoMs: state.lastVideoMs
      });
    }
  });

  subs.vsmState = service.subscribe(
    "luna://com.webos.service.videosinkmanager/getConnectionState",
    { context: broadcastId, subscribe: true }
  );
  subs.vsmState.on("response", function (msg) {
    var p = msg.payload || {};
    if (p.returnValue && p.context === state.broadcastId) {
      state.vsmConnected = !!p.connected;
      if (p.connected === false && p.conflict === true) {
        broadcastEvent({
          returnValue: true,
          event: "conflict",
          broadcastId: state.broadcastId
        });
      }
    }
  });
}

function clearTuneQueue() {
  if (tuneQueue.watchdog) {
    clearTimeout(tuneQueue.watchdog);
    tuneQueue.watchdog = null;
  }
  if (lastChannelPersistTimer) {
    clearTimeout(lastChannelPersistTimer);
    lastChannelPersistTimer = null;
  }
  tuneQueue.inFlight = false;
  if (tuneQueue.pending) {
    try {
      tuneQueue.pending.message.respond({ returnValue: false, errorText: "Yayın hattı kapatıldı" });
    } catch (e) {}
    tuneQueue.pending = null;
  }
}

function schedulePersistLastChannel(channelId) {
  if (lastChannelPersistTimer) {
    clearTimeout(lastChannelPersistTimer);
    lastChannelPersistTimer = null;
  }
  if (!channelId) { return; }
  lastChannelPersistTimer = setTimeout(function () {
    lastChannelPersistTimer = null;
    if (!tuneQueue.inFlight && !tuneQueue.pending && state.lastChannelId === channelId) {
      service.call(
        "luna://com.webos.service.tv.channel/setLastChannelId",
        { channelId: channelId },
        function () {}
      );
    }
  }, 2500);
}

function teardownPipeline(cb) {
  var bid = state.broadcastId;
  clearTuneQueue();
  cancelInternalSubs();
  state.broadcastId = null;
  state.vsmConnected = false;
  state.opening = false;
  state.tuneStartedAt = 0;

  if (!bid) {
    if (cb) { cb(); }
    return;
  }

  service.call("luna://com.webos.service.videosinkmanager/disconnect", { context: bid }, function () {
    service.call("luna://com.webos.service.tv.broadcast/stop", { broadcastId: bid }, function () {
      service.call("luna://com.webos.service.tv.broadcast/close", { broadcastId: bid }, function () {
        if (cb) { cb(); }
      });
    });
  });
}

function executeTune(channelId, message) {
  if (!state.broadcastId) {
    message.respond({ returnValue: false, errorText: "Yayın hattı açık değil" });
    return;
  }

  tuneQueue.inFlight = true;
  if (tuneQueue.watchdog) { clearTimeout(tuneQueue.watchdog); }
  var finished = false;

  function finishAndDrain() {
    if (finished) { return; }
    finished = true;
    if (tuneQueue.watchdog) {
      clearTimeout(tuneQueue.watchdog);
      tuneQueue.watchdog = null;
    }
    tuneQueue.inFlight = false;
    if (tuneQueue.pending) {
      var nextReq = tuneQueue.pending;
      tuneQueue.pending = null;
      executeTune(nextReq.channelId, nextReq.message);
    }
  }

  tuneQueue.watchdog = setTimeout(function () {
    if (!finished) {
      try {
        message.respond({ returnValue: false, errorText: "Kanal geçişi zaman aşımına uğradı" });
      } catch (e) {}
      finishAndDrain();
    }
  }, 3800);

  if (lastChannelPersistTimer) {
    clearTimeout(lastChannelPersistTimer);
    lastChannelPersistTimer = null;
  }

  var prevId = state.currentChannel ? state.currentChannel.channelId : state.lastChannelId;
  if (prevId && prevId !== channelId) {
    state.previousChannelId = prevId;
  }

  state.tuneStartedAt = nowMs();
  state.tuneTargetId = channelId;
  state.lastCallMs = null;
  state.lastLockMs = null;
  state.lastVideoMs = null;
  state.tunerLock = false;
  state.videoSignalState = "tuning";

  service.call(
    "luna://com.webos.service.tv.broadcast/changeChannel",
    { broadcastId: state.broadcastId, channelId: channelId },
    function (chMsg) {
      if (finished) { return; }
      var p = chMsg.payload || {};
      var nextId = p.nextChannelId || channelId;
      var elapsed = nowMs() - state.tuneStartedAt;
      if (p.returnValue) {
        state.lastCallMs = elapsed;
        state.lastChannelId = nextId;
        schedulePersistLastChannel(nextId);
      }
      try {
        message.respond({
          returnValue: !!p.returnValue,
          channelId: nextId,
          previousChannelId: state.previousChannelId,
          callMs: elapsed,
          errorCode: p.errorCode || null,
          errorText: p.errorText || null
        });
      } catch (e) {}
      finishAndDrain();
    }
  );
}

function connectAndTune(bid, targetChannelId, done) {
  service.call(
    "luna://com.webos.service.videosinkmanager/connect",
    { context: bid, sinkType: "MAIN" },
    function (vsmMsg) {
      state.vsmConnected = !!(vsmMsg.payload && vsmMsg.payload.returnValue);
      service.call(
        "luna://com.webos.service.tv.display/setDisplayWindow",
        { context: bid, fullScreen: true },
        function () {
          service.call(
            "luna://com.webos.service.tv.avblock/stopAvMute",
            { context: bid, muteOwner: APP_ID },
            function () {}
          );
          attachInternalSubs(bid);

          function doTune(cid) {
            if (!cid) {
              done({
                returnValue: true,
                broadcastId: bid,
                vsmConnected: state.vsmConnected,
                channelId: null
              });
              return;
            }
            state.tuneStartedAt = nowMs();
            state.tuneTargetId = cid;
            state.lastCallMs = null;
            state.lastLockMs = null;
            state.lastVideoMs = null;
            service.call(
              "luna://com.webos.service.tv.broadcast/changeChannel",
              { broadcastId: bid, channelId: cid },
              function (chMsg) {
                var p = chMsg.payload || {};
                state.lastCallMs = nowMs() - state.tuneStartedAt;
                done({
                  returnValue: true,
                  broadcastId: bid,
                  vsmConnected: state.vsmConnected,
                  channelId: p.nextChannelId || cid,
                  tuneOk: !!p.returnValue,
                  callMs: state.lastCallMs,
                  tuneError: p.errorText || null
                });
              }
            );
          }

          if (targetChannelId) {
            doTune(targetChannelId);
          } else {
            service.call(
              "luna://com.webos.service.tv.channel/getLastChannelId",
              { sourceType: "INPUTSOURCE_NONE" },
              function (lastMsg) {
                var lp = lastMsg.payload || {};
                var cid = lp.channelId || state.lastChannelId || null;
                doTune(cid);
              }
            );
          }
        }
      );
    }
  );
}

service.register("init", function (message) {
  var reqChannelId = (message.payload && message.payload.channelId) || null;
  var forceReopen = !!(message.payload && message.payload.reopen);

  service.call("luna://com.webos.service.tv.channel/getChannelMode", {}, function (modeMsg) {
    var mp = modeMsg.payload || {};
    if (mp.returnValue && mp.channelMode && mp.channelMode.channelModeName) {
      state.channelModeName = mp.channelMode.channelModeName === "Satellite"
        ? "Uydu"
        : mp.channelMode.channelModeName;
    }
  });

  if (state.broadcastId && !forceReopen) {
    connectAndTune(state.broadcastId, reqChannelId || state.lastChannelId, function (res) {
      res.channelModeName = state.channelModeName;
      res.currentChannel = state.currentChannel;
      message.respond(res);
    });
    return;
  }

  teardownPipeline(function () {
    state.opening = true;
    service.call("luna://com.webos.service.tv.broadcast/open", {}, function (openMsg) {
      state.opening = false;
      var op = openMsg.payload || {};
      if (!op.returnValue || !op.broadcastId) {
        message.respond({
          returnValue: false,
          errorText: op.errorText || "broadcast/open başarısız",
          raw: op
        });
        return;
      }
      state.broadcastId = op.broadcastId;
      connectAndTune(state.broadcastId, reqChannelId, function (res) {
        res.channelModeName = state.channelModeName;
        res.currentChannel = state.currentChannel;
        message.respond(res);
      });
    });
  });
});

service.register("tune", function (message) {
  var payload = message.payload || {};
  var channelId = payload.channelId;
  if (!state.broadcastId) {
    message.respond({ returnValue: false, needReinit: true, errorText: "Yayın hattı açık değil" });
    return;
  }
  if (!channelId) {
    message.respond({ returnValue: false, errorText: "channelId gerekli" });
    return;
  }

  /* Skip redundant hardware tune if already on this exact channel and idle */
  if (!tuneQueue.inFlight && state.lastChannelId === channelId && state.currentChannel && state.currentChannel.channelId === channelId) {
    message.respond({
      returnValue: true,
      alreadyTuned: true,
      channelId: channelId,
      previousChannelId: state.previousChannelId,
      callMs: 0
    });
    return;
  }

  /* If a tune is already running, coalesce cleanly to ONLY the latest target */
  if (tuneQueue.inFlight) {
    if (channelId === state.tuneTargetId) {
      if (tuneQueue.pending) {
        try {
          tuneQueue.pending.message.respond({ returnValue: true, superseded: true, channelId: channelId });
        } catch (e) {}
        tuneQueue.pending = null;
      }
      message.respond({ returnValue: true, superseded: true, channelId: channelId });
      return;
    }
    if (tuneQueue.pending) {
      try {
        tuneQueue.pending.message.respond({ returnValue: true, superseded: true, channelId: channelId });
      } catch (e) {}
    }
    tuneQueue.pending = { channelId: channelId, message: message };
    return;
  }

  executeTune(channelId, message);
});

service.register("tuneStep", function (message) {
  var dir = (message.payload && message.payload.direction) || "up";
  if (!state.broadcastId) {
    message.respond({ returnValue: false, errorText: "Yayın hattı açık değil" });
    return;
  }
  var method = "changeChannelUp";
  if (dir === "down") { method = "changeChannelDown"; }
  else if (dir === "prev") { method = "changeChannelPrevious"; }

  state.tuneStartedAt = nowMs();
  state.lastCallMs = null;
  state.lastLockMs = null;
  state.lastVideoMs = null;
  state.tunerLock = false;
  state.videoSignalState = "tuning";

  service.call(
    "luna://com.webos.service.tv.broadcast/" + method,
    { broadcastId: state.broadcastId },
    function (chMsg) {
      var p = chMsg.payload || {};
      var elapsed = nowMs() - state.tuneStartedAt;
      if (p.returnValue) { state.lastCallMs = elapsed; }
      message.respond({
        returnValue: !!p.returnValue,
        channelId: p.nextChannelId || null,
        callMs: elapsed,
        errorText: p.errorText || null
      });
    }
  );
});

service.register("getProgram", function (message) {
  var payload = message.payload || {};
  var cid = payload.channelId || state.lastChannelId;
  if (!cid) {
    message.respond({ returnValue: false, errorText: "channelId gerekli" });
    return;
  }
  fetchProgramsBatch([cid], !!payload.refresh, function (res) {
    var entry = (res.programs && res.programs[cid]) ? res.programs[cid] : { now: null, next: null };
    message.respond({
      returnValue: true,
      cached: !!res.cached,
      channelId: cid,
      now: entry.now,
      next: entry.next
    });
  });
});

service.register("preloadPrograms", function (message) {
  var payload = message.payload || {};
  var ids = payload.channelIds || [];
  if (!ids || ids.length === 0) {
    message.respond({ returnValue: true, programs: {} });
    return;
  }
  /* Cap batch to 30 channels per call to stay ultra-light */
  var slice = ids.slice(0, 30);
  fetchProgramsBatch(slice, !!payload.refresh, function (res) {
    message.respond(res);
  });
});

function compactChannel(ch) {
  var parts = (ch.channelId || "").split("_");
  var tp = parts.length >= 5 ? (parts[1] + "_" + parts[4]) : "";
  var name = ch.channelName || "";
  var isHd = (ch.serviceType === 25) || (name.toUpperCase().indexOf("HD") !== -1);
  return {
    i: ch.index,
    id: ch.channelId,
    num: String(ch.channelNumber || ""),
    name: name,
    type: ch.channelTypeId,
    hd: isHd ? 1 : 0,
    scr: ch.scrambled ? 1 : 0,
    skip: (ch.skipped || ch.inactive || ch.invisible) ? 1 : 0,
    fav: ch.favoriteGroup ? 1 : 0,
    tp: tp
  };
}

function loadFullChannelList(cb) {
  service.call(
    "luna://com.webos.service.tv.channel/getLastChannelId",
    { sourceType: "INPUTSOURCE_NONE" },
    function (lastMsg) {
      var lp = lastMsg.payload || {};
      var startId = lp.channelId || state.lastChannelId;
      if (!startId) {
        cb({ returnValue: false, errorText: "Kanal listesi başlangıç ID bulunamadı" });
        return;
      }

      var byIndex = {};
      var totalCount = 0;
      var rounds = 0;
      var maxRounds = 12;

      function fetchPage(cursorId) {
        rounds++;
        service.call(
          "luna://com.webos.service.tv.channel/getChannelZappingList",
          { channelId: cursorId, count: 100 },
          function (listMsg) {
            var p = listMsg.payload || {};
            if (!p.returnValue || !p.channelList) {
              finish();
              return;
            }
            var before = totalCount;
            var nextCursor = null;
            var g, j, grp, arr, ch;
            for (g = 0; g < p.channelList.length; g++) {
              grp = p.channelList[g];
              arr = grp.channel || [];
              for (j = 0; j < arr.length; j++) {
                ch = arr[j];
                if (typeof ch.index === "number" && ch.index >= 0 && !byIndex[ch.index]) {
                  byIndex[ch.index] = compactChannel(ch);
                  totalCount++;
                }
              }
              if (grp.direction === "CHLIST_FORWARD" && arr.length > 0) {
                nextCursor = arr[arr.length - 1].channelId;
              }
            }
            if (totalCount > before && nextCursor && rounds < maxRounds) {
              fetchPage(nextCursor);
            } else {
              finish();
            }
          }
        );
      }

      function finish() {
        var keys = Object.keys(byIndex).map(function (k) { return parseInt(k, 10); });
        keys.sort(function (a, b) { return a - b; });
        var result = [];
        var k;
        for (k = 0; k < keys.length; k++) {
          result.push(byIndex[keys[k]]);
        }
        state.channelCache = result;
        state.channelCacheAt = nowMs();
        cb({
          returnValue: true,
          count: result.length,
          channels: result,
          currentChannelId: state.lastChannelId || startId
        });
      }

      fetchPage(startId);
    }
  );
}

service.register("getChannelList", function (message) {
  var refresh = !!(message.payload && message.payload.refresh);
  if (!refresh && state.channelCache && state.channelCache.length > 0) {
    message.respond({
      returnValue: true,
      cached: true,
      count: state.channelCache.length,
      channels: state.channelCache,
      currentChannelId: state.lastChannelId
    });
    return;
  }
  loadFullChannelList(function (res) {
    message.respond(res);
  });
});

service.register(
  "watchState",
  function (message) {
    if (message.isSubscription) {
      watchers[message.uniqueToken] = message;
      if (service.activityManager) {
        service.activityManager.exitOnTimeout = false;
        if (service.activityManager._stopTimer) {
          service.activityManager._stopTimer();
        }
      }
    }
    message.respond({
      returnValue: true,
      event: "snapshot",
      broadcastId: state.broadcastId,
      vsmConnected: state.vsmConnected,
      channelModeName: state.channelModeName,
      channel: state.currentChannel,
      previousChannelId: state.previousChannelId,
      tunerLock: state.tunerLock,
      videoSignalState: state.videoSignalState,
      callMs: state.lastCallMs,
      lockMs: state.lastLockMs,
      videoMs: state.lastVideoMs
    });
  },
  function (message) {
    delete watchers[message.uniqueToken];
    if (Object.keys(watchers).length === 0) {
      if (state.broadcastId) {
        teardownPipeline();
      }
      if (service.activityManager) {
        service.activityManager.exitOnTimeout = true;
        service.activityManager.idleTimeout = 10;
        if (service.activityManager._startTimer) {
          service.activityManager._startTimer();
        }
      }
    }
  }
);

function formatAudioItem(item) {
  if (!item || typeof item !== "object") { return null; }
  return {
    id: item.audioLanguageId,
    name: item.translatedAudioLanguageName || item.audioLanguageName || String(item.audioLanguageId),
    codec: item.audioCodecType || ""
  };
}

service.register("getSignal", function (message) {
  var result = {
    returnValue: true,
    broadcastId: state.broadcastId,
    channel: state.currentChannel,
    tunerLock: state.tunerLock,
    videoSignalState: state.videoSignalState,
    callMs: state.lastCallMs,
    lockMs: state.lastLockMs,
    videoMs: state.lastVideoMs,
    videoInfo: null,
    audioLanguages: [],
    currentAudio: null,
    program: null
  };

  var cid = state.lastChannelId || (state.currentChannel && state.currentChannel.channelId);
  if (cid && epgCache[cid]) {
    result.program = epgCache[cid].data;
  }

  if (!state.broadcastId) {
    message.respond(result);
    return;
  }

  service.call(
    "luna://com.webos.service.tv.display/getCurrentVideo",
    { context: state.broadcastId },
    function (vidMsg) {
      var vp = vidMsg.payload || {};
      if (vp.returnValue && vp.width) {
        result.videoInfo = {
          width: vp.width,
          height: vp.height,
          frameRate: vp.frameRate || 0,
          scanType: vp.scanType || "",
          ratio: vp.ratio || ""
        };
      }
      service.call(
        "luna://com.webos.service.tv.channel/getAudioLanguageList",
        { broadcastId: state.broadcastId },
        function (alMsg) {
          var ap = alMsg.payload || {};
          var i, fmt;
          if (ap.returnValue && ap.audioLanguageList) {
            for (i = 0; i < ap.audioLanguageList.length; i++) {
              fmt = formatAudioItem(ap.audioLanguageList[i]);
              if (fmt) { result.audioLanguages.push(fmt); }
            }
          }
          service.call(
            "luna://com.webos.service.tv.channel/getCurrentAudioLanguage",
            { broadcastId: state.broadcastId },
            function (curMsg) {
              var cp = curMsg.payload || {};
              if (cp.returnValue) {
                result.currentAudio = formatAudioItem(cp.audioLanguage || cp);
              }
              message.respond(result);
            }
          );
        }
      );
    }
  );
});

service.register("setAudio", function (message) {
  var payload = message.payload || {};
  var langId = payload.audioLanguageId;
  if (!state.broadcastId || typeof langId !== "number") {
    message.respond({ returnValue: false, errorText: "broadcastId veya audioLanguageId eksik" });
    return;
  }
  service.call(
    "luna://com.webos.service.tv.channel/setAudioLanguage",
    { broadcastId: state.broadcastId, audioLanguageId: langId },
    function (msg) {
      var p = msg.payload || {};
      message.respond({
        returnValue: !!p.returnValue,
        audioLanguageId: langId,
        errorText: p.errorText || null
      });
    }
  );
});

service.register("suspend", function (message) {
  teardownPipeline(function () {
    message.respond({ returnValue: true, suspended: true });
  });
});

service.register("close", function (message) {
  teardownPipeline(function () {
    message.respond({ returnValue: true, closed: true });
  });
});
