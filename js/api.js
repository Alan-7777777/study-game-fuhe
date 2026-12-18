/* 與 Google Apps Script 後台溝通：登入查名單、上傳進度與成績。
 * 登入狀態不存在裝置上；只有「尚未成功上傳」的資料會暫存在本機，連線後自動補傳。 */
(function () {
  var C = window.GAME_CONFIG;
  var PENDING = "heroRPG_pending_";

  function enabled() { return !!C.GAS_URL; }

  function getJSON(params) {
    var q = Object.keys(params).map(function (k) { return k + "=" + encodeURIComponent(params[k]); }).join("&");
    return fetch(C.GAS_URL + "?" + q, { method: "GET", redirect: "follow" })
      .then(function (r) { return r.json(); });
  }
  function postJSON(body) {
    // text/plain 可避免 CORS 預檢，GAS 以 e.postData.contents 讀取
    return fetch(C.GAS_URL, {
      method: "POST", redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body)
    }).then(function (r) { return r.json(); });
  }

  function readPending(sid) {
    try { return JSON.parse(localStorage.getItem(PENDING + sid) || "null"); } catch (e) { return null; }
  }
  function writePending(sid, p) {
    try {
      if (p) localStorage.setItem(PENDING + sid, JSON.stringify(p));
      else localStorage.removeItem(PENDING + sid);
    } catch (e) { /* 無痕模式等情況：略過暫存 */ }
  }

  // 登入：回傳 { ok, sid, name, group, save }
  function login(sid) {
    return getJSON({ action: "login", sid: sid }).then(function (res) {
      if (!res.ok) return res;
      var cloud = null;
      try { cloud = res.save ? JSON.parse(res.save) : null; } catch (e) { cloud = null; }
      var pend = readPending(sid);
      // 本機有比雲端新的未上傳進度，以本機為準並立即補傳
      if (pend && pend.save && (!cloud || (pend.save.ts || 0) > (cloud.ts || 0))) {
        res.saveObj = pend.save;
        res.hadPending = true;
      } else {
        res.saveObj = cloud;
        if (pend && !(pend.runs && pend.runs.length)) writePending(sid, null);
      }
      return res;
    });
  }

  var flushing = false, listeners = [];
  function onStatus(fn) { listeners.push(fn); }
  function emit(s) { listeners.forEach(function (fn) { fn(s); }); }

  // 存檔：先寫入暫存，再嘗試上傳；成功後清掉暫存
  function save(sid, name, bank, saveObj, run, meta) {
    if (!enabled() || !sid) return Promise.resolve({ ok: false, offline: true });
    var p = readPending(sid) || { runs: [] };
    p.save = saveObj; p.bank = bank; p.name = name; p.meta = meta || p.meta || {};
    if (run) p.runs.push(run);
    writePending(sid, p);
    return flush(sid);
  }

  function flush(sid) {
    var p = readPending(sid);
    if (!p || !enabled()) return Promise.resolve({ ok: true });
    if (flushing) return Promise.resolve({ ok: false, busy: true });
    flushing = true; emit("saving");
    var sentRuns = p.runs.length;
    var meta = p.meta || {};
    return postJSON({ action: "save", sid: sid, bank: p.bank, save: JSON.stringify(p.save), runs: p.runs, total: meta.total, highest: meta.highest })
      .then(function (res) {
        flushing = false;
        if (res && res.ok) {
          var now = readPending(sid);
          if (now) {
            now.runs = now.runs.slice(sentRuns);
            // 上傳期間若又有新存檔，保留待下次上傳
            if (!now.runs.length && now.save && now.save.ts === p.save.ts) writePending(sid, null);
            else writePending(sid, now);
          }
          emit("saved");
        } else emit("error");
        return res;
      })
      .catch(function () { flushing = false; emit("offline"); return { ok: false, offline: true }; });
  }

  window.Api = { enabled: enabled, login: login, save: save, flush: flush, onStatus: onStatus };
})();
