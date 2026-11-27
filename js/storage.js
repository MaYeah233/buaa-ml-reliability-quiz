/**
 * 本地持久化 + JSON导入导出 + PHP 极简云同步管理（独立命名空间）
 */
(function (global) {
  "use strict";

  var STATE_KEY = "ml_reliability_quiz_v1";
  var SYNC_CFG_KEY = "ml_reliability_sync_cfg_v1";

  function defaultState() {
    return {
      version: 1,
      updatedAt: 0,
      theme: "dark",
      filter: {
        lesson: "all",
        source: "all",
        type: "all",
        status: "all",
        order: "seq",
        query: ""
      },
      lastQuestionId: null,
      records: {}
    };
  }

  function sanitizeState(raw) {
    var base = defaultState();
    if (!raw || typeof raw !== "object") return base;
    base.updatedAt = typeof raw.updatedAt === "number" ? raw.updatedAt : Date.now();
    base.theme = raw.theme === "light" ? "light" : "dark";
    if (raw.filter && typeof raw.filter === "object") {
      base.filter = {
        lesson: String(raw.filter.lesson || "all"),
        source: String(raw.filter.source || "all"),
        type: String(raw.filter.type || "all"),
        status: String(raw.filter.status || "all"),
        order: raw.filter.order === "random" ? "random" : "seq",
        query: String(raw.filter.query || "")
      };
    }
    base.lastQuestionId = typeof raw.lastQuestionId === "string" ? raw.lastQuestionId : null;
    if (raw.records && typeof raw.records === "object") {
      Object.keys(raw.records).forEach(function (qid) {
        var r = raw.records[qid];
        if (!r || typeof r !== "object") return;
        base.records[qid] = {
          status: r.status || null,
          userAnswer: r.userAnswer !== undefined ? r.userAnswer : null,
          draft: typeof r.draft === "string" ? r.draft : "",
          starred: Boolean(r.starred),
          wrongCount: typeof r.wrongCount === "number" ? r.wrongCount : 0,
          updatedAt: typeof r.updatedAt === "number" ? r.updatedAt : 0
        };
      });
    }
    return base;
  }

  function loadState() {
    try {
      var str = global.localStorage.getItem(STATE_KEY);
      if (!str) return defaultState();
      return sanitizeState(JSON.parse(str));
    } catch (e) {
      return defaultState();
    }
  }

  function saveState(state) {
    state.updatedAt = Date.now();
    try {
      global.localStorage.setItem(STATE_KEY, JSON.stringify(state));
      return true;
    } catch (e) {
      return false;
    }
  }

  function mergeStates(local, remote) {
    var a = sanitizeState(local);
    var b = sanitizeState(remote);
    var merged = sanitizeState(a);
    merged.updatedAt = Math.max(a.updatedAt || 0, b.updatedAt || 0, Date.now());
    if ((b.updatedAt || 0) > (a.updatedAt || 0)) {
      merged.lastQuestionId = b.lastQuestionId || a.lastQuestionId;
    }

    var allIds = {};
    Object.keys(a.records).forEach(function (k) { allIds[k] = true; });
    Object.keys(b.records).forEach(function (k) { allIds[k] = true; });

    Object.keys(allIds).forEach(function (qid) {
      var ra = a.records[qid];
      var rb = b.records[qid];
      if (!ra) {
        merged.records[qid] = rb;
      } else if (!rb) {
        merged.records[qid] = ra;
      } else {
        var winner = (rb.updatedAt || 0) > (ra.updatedAt || 0) ? rb : ra;
        merged.records[qid] = {
          status: winner.status,
          userAnswer: winner.userAnswer,
          draft: winner.draft || (ra.draft || rb.draft || ""),
          starred: Boolean(winner.starred),
          wrongCount: Math.max(ra.wrongCount || 0, rb.wrongCount || 0),
          updatedAt: Math.max(ra.updatedAt || 0, rb.updatedAt || 0)
        };
      }
    });
    return merged;
  }

  function loadSyncCfg() {
    try {
      var raw = global.localStorage.getItem(SYNC_CFG_KEY);
      if (!raw) return { passphrase: "", lastSyncAt: 0 };
      var parsed = JSON.parse(raw);
      return {
        passphrase: typeof parsed.passphrase === "string" ? parsed.passphrase : "",
        lastSyncAt: typeof parsed.lastSyncAt === "number" ? parsed.lastSyncAt : 0
      };
    } catch (e) {
      return { passphrase: "", lastSyncAt: 0 };
    }
  }

  function saveSyncCfg(cfg) {
    try {
      global.localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(cfg));
    } catch (e) {}
  }

  function passphraseToToken(passphrase) {
    var clean = String(passphrase || "").trim();
    if (!clean) return "";
    return global.sha256Hex("ml-rel-quiz-v1:" + clean);
  }

  var syncState = {
    env: "checking",
    statusText: "检测运行环境中…",
    busy: false,
    timer: null,
    listeners: []
  };

  function emitSyncStatus() {
    syncState.listeners.forEach(function (fn) {
      try { fn(syncState); } catch (e) {}
    });
  }

  function onSyncChange(fn) {
    syncState.listeners.push(fn);
  }

  function probeEnvironment() {
    if (global.location && global.location.protocol === "file:") {
      syncState.env = "offline";
      syncState.statusText = "本地离线模式（浏览器自动保存）";
      emitSyncStatus();
      return Promise.resolve("offline");
    }

    var controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timeoutId = controller ? setTimeout(function () { controller.abort(); }, 3000) : null;

    return fetch("api/sync.php?action=ping", {
      method: "GET",
      cache: "no-store",
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        if (timeoutId) clearTimeout(timeoutId);
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (json) {
        if (json && json.ok) {
          syncState.env = "php";
          var cfg = loadSyncCfg();
          syncState.statusText = cfg.passphrase ? "云同步已就绪" : "PHP 云同步可用（未设同步口令）";
        } else {
          syncState.env = "static";
          syncState.statusText = "纯静态托管（本地自动保存）";
        }
        emitSyncStatus();
        return syncState.env;
      })
      .catch(function () {
        if (timeoutId) clearTimeout(timeoutId);
        syncState.env = "static";
        syncState.statusText = "纯静态托管（本地自动保存）";
        emitSyncStatus();
        return "static";
      });
  }

  function pushToCloud(state, passphrase) {
    var token = passphraseToToken(passphrase);
    if (syncState.env !== "php" || !token) return Promise.resolve({ ok: false, skipped: true });
    return fetch("api/sync.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "push", token: token, data: state })
    })
      .then(function (res) { return res.json(); })
      .then(function (json) {
        if (json && json.ok) {
          var cfg = loadSyncCfg();
          cfg.lastSyncAt = Date.now();
          saveSyncCfg(cfg);
          syncState.statusText = "已同步至云端 " + formatTime(cfg.lastSyncAt);
          emitSyncStatus();
        } else {
          syncState.statusText = "云端写入失败";
          emitSyncStatus();
        }
        return json;
      })
      .catch(function () {
        syncState.statusText = "云端连接异常（已本地保存）";
        emitSyncStatus();
        return { ok: false };
      });
  }

  function syncWithCloud(localState, passphraseOverride) {
    var cfg = loadSyncCfg();
    var pass = passphraseOverride !== undefined ? passphraseOverride : cfg.passphrase;
    var token = passphraseToToken(pass);
    if (syncState.env !== "php") {
      return Promise.resolve({ ok: false, reason: "not_php", state: localState });
    }
    if (!token) {
      return Promise.resolve({ ok: false, reason: "no_passphrase", state: localState });
    }

    syncState.busy = true;
    syncState.statusText = "正在与云端合并进度…";
    emitSyncStatus();

    return fetch("api/sync.php?action=pull&token=" + encodeURIComponent(token), {
      method: "GET",
      cache: "no-store"
    })
      .then(function (res) { return res.json(); })
      .then(function (json) {
        if (!json || !json.ok) throw new Error("pull failed");
        var merged = localState;
        var needPush = false;
        if (json.exists && json.data) {
          merged = mergeStates(localState, json.data);
          if (JSON.stringify(merged.records) !== JSON.stringify(sanitizeState(json.data).records)) {
            needPush = true;
          }
        } else if (Object.keys(localState.records).length > 0) {
          needPush = true;
        }
        saveState(merged);
        if (needPush) {
          return pushToCloud(merged, pass).then(function (pRes) {
            syncState.busy = false;
            emitSyncStatus();
            return { ok: Boolean(pRes && pRes.ok), state: merged, merged: true };
          });
        } else {
          cfg.lastSyncAt = Date.now();
          saveSyncCfg(cfg);
          syncState.busy = false;
          syncState.statusText = "已同步至最新 " + formatTime(cfg.lastSyncAt);
          emitSyncStatus();
          return { ok: true, state: merged, merged: true };
        }
      })
      .catch(function () {
        syncState.busy = false;
        syncState.statusText = "同步失败（已保留本地记录）";
        emitSyncStatus();
        return { ok: false, state: localState };
      });
  }

  function schedulePush(state) {
    if (syncState.env !== "php") return;
    var cfg = loadSyncCfg();
    if (!cfg.passphrase) return;
    if (syncState.timer) clearTimeout(syncState.timer);
    syncState.statusText = "等待上传云端…";
    emitSyncStatus();
    syncState.timer = setTimeout(function () {
      pushToCloud(state, cfg.passphrase);
    }, 1500);
  }

  function formatTime(ts) {
    if (!ts) return "";
    var d = new Date(ts);
    var hh = String(d.getHours()).padStart(2, "0");
    var mm = String(d.getMinutes()).padStart(2, "0");
    var ss = String(d.getSeconds()).padStart(2, "0");
    return hh + ":" + mm + ":" + ss;
  }

  function exportJson(state) {
    var payload = JSON.stringify(state, null, 2);
    var blob = new Blob([payload], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var d = new Date();
    var dateStr = d.getFullYear() +
      String(d.getMonth() + 1).padStart(2, "0") +
      String(d.getDate()).padStart(2, "0");
    var a = document.createElement("a");
    a.href = url;
    a.download = "ml-reliability-progress-" + dateStr + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  global.QuizStorage = {
    defaultState: defaultState,
    sanitizeState: sanitizeState,
    loadState: loadState,
    saveState: saveState,
    mergeStates: mergeStates,
    loadSyncCfg: loadSyncCfg,
    saveSyncCfg: saveSyncCfg,
    probeEnvironment: probeEnvironment,
    syncWithCloud: syncWithCloud,
    schedulePush: schedulePush,
    exportJson: exportJson,
    onSyncChange: onSyncChange,
    getSyncInfo: function () { return syncState; }
  };
})(window);
