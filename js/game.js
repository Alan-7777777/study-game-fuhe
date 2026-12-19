/* 勇者闖關背誦 RPG 主程式：畫面、戰鬥、養成 */
(function () {
  var C = window.GAME_CONFIG, I = window.Items;
  var App = { sid: "", name: "", group: "", bank: null, save: null, learn: null, demo: false, sync: "" };
  window.App = App; // 方便除錯與自動測試

  // ───────── 小工具 ─────────
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rint(0, i); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function pct(x) { return Math.round(x * 100) + "%"; }
  function show(id) {
    $all(".screen").forEach(function (s) { s.classList.toggle("active", s.id === id); });
    window.scrollTo(0, 0);
  }
  function toast(msg, cls) {
    var t = document.createElement("div");
    t.className = "toast " + (cls || "");
    t.textContent = msg;
    $("#toasts").appendChild(t);
    setTimeout(function () { t.classList.add("out"); }, 1800);
    setTimeout(function () { t.remove(); }, 2300);
  }
  function modal(html, cls) {
    var m = document.createElement("div");
    m.className = "modal-bg";
    m.innerHTML = '<div class="modal ' + (cls || "") + '">' + html + "</div>";
    $("#modals").appendChild(m);
    return { el: m, close: function () { m.remove(); } };
  }
  function confirmBox(msg, ok) {
    var m = modal('<p class="confirm-msg">' + esc(msg) + '</p><div class="row"><button class="btn ghost" data-a="no">取消</button><button class="btn" data-a="yes">確定</button></div>');
    m.el.addEventListener("click", function (e) {
      var a = e.target.getAttribute("data-a");
      if (a === "no") m.close();
      if (a === "yes") { m.close(); ok(); }
    });
  }

  // ───────── 存檔 ─────────
  function newSave(bankId) {
    var sword = I.make("weapon", 0); sword.name = "木劍";
    return {
      v: 1, bank: bankId, ts: Date.now(), turn: 0, gold: 0, stones: 0, smith: 1,
      abil: { hp: 0, atk: 0, time: 0 }, inv: [sword], eq: { weapon: sword.id },
      q: {}, dun: {}, pity: { p: 0, g: 0 }, tot: { runs: 0, c: 0, w: 0, chests: 0 }
    };
  }
  function persist(run) {
    App.save.ts = Date.now();
    if (App.demo) return;
    Api.save(App.sid, App.name, App.bank.id, App.save, run,
      { total: App.bank.questions.length, highest: App.learn.highestUnlocked() + 1 });
  }
  function setSync(s) {
    App.sync = s;
    var el = $("#sync");
    if (!el) return;
    var map = {
      demo: "🧪 試玩模式（不記錄）", saving: "⏳ 進度上傳中…", saved: "☁️ 進度已同步",
      offline: "⚠️ 連線失敗，下次自動補傳", error: "⚠️ 上傳失敗，下次自動補傳"
    };
    el.textContent = map[s] || "";
    el.className = "sync " + s;
  }
  Api.onStatus(setSync);

  // ───────── 角色數值 ─────────
  function equipped(slot) {
    var id = App.save.eq[slot];
    for (var k = 0; k < App.save.inv.length; k++) if (App.save.inv[k].id === id) return App.save.inv[k];
    return null;
  }
  function playerStats() {
    var s = App.save, out = {
      hp: C.BASE_HP + s.abil.hp * 10, atk: C.BASE_ATK + s.abil.atk * 2, crit: C.BASE_CRIT,
      time: C.BASE_TIME + s.abil.time, shield: 0, fifty: 0, hint: 0, gold: 0, luck: 0, regen: 0, comboPlus: 0
    };
    Object.keys(I.SLOTS).forEach(function (slot) {
      var st = I.stats(equipped(slot));
      Object.keys(st).forEach(function (k) { out[k] = (out[k] || 0) + st[k]; });
    });
    return out;
  }
  // 主角外觀：有 Gemini 立繪時依「盔甲稀有度」切換 4 套造型，寵物另外疊在旁邊，武器/頭盔稀有度用光暈表現
  function heroArt(eq, g) {
    eq = eq || {};
    g = g || (App.save && App.save.gender) || "m";
    var tier = (eq.armor == null ? 0 : eq.armor) + 1;
    var img = World.asset("hero-" + g + "-" + tier);
    if (!img) return Art.hero(eq);
    var glow = Math.max(eq.weapon == null ? -1 : eq.weapon, eq.helmet == null ? -1 : eq.helmet);
    var pet = eq.pet == null ? null : World.asset("pet-" + (eq.pet + 1));
    return '<div class="hero-art' + (glow >= 1 ? " glow-r" + glow : "") + '"><img class="hero-img" src="' + img + '" alt="勇者">' +
      (pet ? '<img class="pet-img" src="' + pet + '" alt="寵物">' : "") + "</div>";
  }
  function chooseHero(done, canCancel) {
    var cur = App.save.gender;
    var m = modal('<div class="buff-head">選擇你的勇者</div><p class="intro-tip">之後也可以在「背包與裝備」裡更換。</p><div class="hero-pick">' +
      ["m", "f"].map(function (g) {
        return '<button class="pick' + (cur === g ? " on" : "") + '" data-g="' + g + '">' + heroArt({}, g) + "<b>" + (g === "m" ? "男勇者" : "女勇者") + "</b></button>";
      }).join("") + "</div>" + (canCancel ? '<button class="btn ghost" data-g="">取消</button>' : ""), "hero-modal");
    $all("[data-g]", m.el).forEach(function (b) {
      b.addEventListener("click", function () {
        var g = b.getAttribute("data-g");
        m.close();
        if (g) { App.save.gender = g; Sound.sfx("buff"); if (!App.demo) persist(); }
        done();
      });
    });
  }

  function iconOf(it) {
    var pet = it.slot === "pet" ? World.asset("pet-" + (it.r + 1)) : null;
    return pet ? '<img class="item-svg pet-icon" src="' + pet + '" alt="">' : Art.itemIcon(it);
  }

  function heroEq() {
    var e = {};
    Object.keys(I.SLOTS).forEach(function (slot) { var it = equipped(slot); e[slot] = it ? it.r : null; });
    return e;
  }

  // ───────── 題庫載入 ─────────
  function loadBank(id) {
    return new Promise(function (resolve, reject) {
      window.QUESTION_BANKS = window.QUESTION_BANKS || {};
      if (window.QUESTION_BANKS[id]) return resolve(window.QUESTION_BANKS[id]);
      var m = (window.BANK_MANIFEST || []).filter(function (x) { return x.id === id; })[0];
      if (!m) return reject(new Error("找不到題庫 " + id));
      var sc = document.createElement("script");
      sc.src = m.file;
      sc.onload = function () { window.QUESTION_BANKS[id] ? resolve(window.QUESTION_BANKS[id]) : reject(new Error("題庫格式錯誤")); };
      sc.onerror = function () { reject(new Error("題庫載入失敗")); };
      document.head.appendChild(sc);
    });
  }
  // 名單上的「職群」可以填代碼（01114）或名稱（機械、機械群、機械職群）
  function matchBank(group) {
    var g = String(group || "").trim();
    var list = window.BANK_MANIFEST || [];
    for (var k = 0; k < list.length; k++) {
      var m = list[k], short = m.name.replace(/職群$|群$/, "");
      if (m.id === g || m.name === g || g.indexOf(short) >= 0) return m;
    }
    return null;
  }

  // ───────── 登入 ─────────
  function renderLogin(msg) {
    var banks = (window.BANK_MANIFEST || []).map(function (m) {
      return '<button class="btn ghost small" data-demo="' + esc(m.id) + '">' + esc(m.name) + "（" + m.count + " 題）</button>";
    }).join("");
    // 登入背景：總世界地圖 > 各職群地圖輪播 > 開場圖 > 程式繪製
    var world = World.asset("world"), maps = [];
    if (world) maps = [world];
    else (window.BANK_MANIFEST || []).forEach(function (m) { var a = World.asset("map-" + m.id); if (a) maps.push(a); });
    if (!maps.length && World.asset("title")) maps = [World.asset("title")];
    var bgHTML = maps.length ? maps.map(function (u, i) { return '<img class="slide' + (i === 0 ? " on" : "") + '" src="' + u + '" alt="">'; }).join("") : World.titleSVG();
    $("#login").innerHTML =
      '<div class="title-bg map-bg">' + bgHTML + "</div>" +
      '<div class="title-logo"><h1>勇者闖關</h1><p>背誦 RPG</p></div>' +
      '<div class="login-card glass">' +
      '<div class="logo-hero' + (World.asset("hero-m-4") ? " duo" : "") + '">' + (World.asset("hero-m-4") ? heroArt({ armor: 3, weapon: 3 }, "m") + heroArt({ armor: 3, weapon: 3 }, "f") : Art.hero({ weapon: 3, armor: 2, helmet: 1, pet: 3 })) + "</div>" +
      '<p class="sub">答對就能攻擊，記住答案才是最強的裝備！</p>' +
      '<label class="lbl" for="sid">輸入班級座號（例：80105）</label>' +
      '<input id="sid" class="sid-input" inputmode="numeric" pattern="[0-9]*" maxlength="5" autocomplete="off" placeholder="班級 3 碼＋座號 2 碼">' +
      '<button id="btnLogin" class="btn big">開始冒險</button>' +
      '<p class="msg" id="loginMsg">' + esc(msg || "") + "</p>" +
      '<details class="demo"><summary>試玩模式（不記錄成績與進度）</summary><div class="row wrap">' + banks + "</div></details>" +
      "</div>";
    var input = $("#sid");
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") doLogin(); });
    $("#btnLogin").addEventListener("click", doLogin);
    $all("[data-demo]").forEach(function (b) {
      b.addEventListener("click", function () { startDemo(b.getAttribute("data-demo")); });
    });
    clearInterval(renderLogin._t);
    if (maps.length > 1) renderLogin._t = setInterval(function () {
      var sl = $all("#login .slide"); if (!sl.length || !$("#login").classList.contains("active")) return;
      var k = sl.findIndex(function (e) { return e.classList.contains("on"); });
      sl[k].classList.remove("on"); sl[(k + 1) % sl.length].classList.add("on");
    }, 6000);
    Sound.music("town");
    show("login");
  }

  function doLogin() {
    var sid = $("#sid").value.replace(/\D/g, "");
    var msg = $("#loginMsg");
    if (!/^\d{5}$/.test(sid)) { msg.textContent = "請輸入 5 位數字：班級 3 碼＋座號 2 碼。"; return; }
    if (!Api.enabled()) { msg.textContent = "老師還沒設定成績後台，請先用下方的試玩模式。"; return; }
    msg.textContent = "查詢名單中…";
    $("#btnLogin").disabled = true;
    Api.login(sid).then(function (res) {
      $("#btnLogin").disabled = false;
      if (!res.ok) { msg.textContent = res.error || "名單中找不到這個班級座號，請確認或詢問老師。"; return; }
      var m = matchBank(res.group);
      if (!m) { msg.textContent = "你的職群「" + res.group + "」題庫尚未上架，請詢問老師。"; return; }
      return loadBank(m.id).then(function (bank) {
        App.sid = sid; App.name = res.name || sid; App.group = m.name; App.demo = false;
        enterGame(bank, res.saveObj && res.saveObj.bank === bank.id ? res.saveObj : null);
        if (res.hadPending) Api.flush(sid);
        setSync("saved");
      });
    }).catch(function (e) {
      $("#btnLogin").disabled = false;
      msg.textContent = "連線失敗，請確認網路後再試一次。（" + e.message + "）";
    });
  }

  function startDemo(id) {
    loadBank(id).then(function (bank) {
      App.sid = ""; App.name = "試玩勇者"; App.group = bank.name; App.demo = true;
      enterGame(bank, null);
      setSync("demo");
    });
  }

  function enterGame(bank, save) {
    App.bank = bank;
    App.save = save || newSave(bank.id);
    App.learn = new Learn(bank, App.save);
    if (!App.save.gender && World.asset("hero-m-1")) chooseHero(renderHome); else renderHome();
  }

  function logout() {
    confirmBox("確定要登出嗎？進度已自動儲存。", function () {
      var sid = App.sid;
      if (sid) Api.flush(sid);
      App.sid = ""; App.name = ""; App.bank = null; App.save = null; App.learn = null;
      renderLogin("已登出。");
    });
  }

  // ───────── 基地 ─────────
  function topBar(title, back) {
    return '<div class="topbar">' +
      (back ? '<button class="btn ghost small" data-nav="home">← 基地</button>' : '<span class="who">' + esc(App.name) + "<small>" + esc(App.group) + "</small></span>") +
      '<span class="ttl">' + esc(title || "") + "</span>" +
      '<span class="wallet"><b class="gold">🪙 ' + App.save.gold + '</b><b class="stone">💎 ' + App.save.stones + "</b></span></div>";
  }
  function bindNav(root) {
    $all("[data-nav]", root).forEach(function (b) {
      b.addEventListener("click", function () { NAV[b.getAttribute("data-nav")](); });
    });
  }

  function renderHome() {
    var L = App.learn, ts = L.totalStats(), st = playerStats();
    var cur = L.highestUnlocked();
    var cs = L.stats(cur);
    $("#home").innerHTML = topBar("勇者基地") +
      '<div class="home-grid">' +
      '<div class="hero-card"><div class="hero-big">' + heroArt(heroEq()) + "</div>" +
      '<div class="hero-stats"><span>❤️ ' + st.hp + "</span><span>⚔️ " + st.atk + "</span><span>⏱️ " + st.time + "秒</span><span>💥 " + pct(st.crit) + "</span></div></div>" +
      '<div class="progress-card"><h3>學習進度</h3>' +
      '<div class="bar"><i style="width:' + pct(ts.mastery) + '"></i></div>' +
      "<p>全題庫已熟悉 <b>" + ts.familiar + "</b> / " + ts.total + " 題（" + pct(ts.mastery) + "）</p>" +
      "<p>目前樓層：第 " + (cur + 1) + " 層，熟悉 " + cs.familiar + " / " + cs.total + " 題</p>" +
      '<p id="sync" class="sync"></p></div>' +
      "</div>" +
      '<div class="menu">' +
      '<button class="btn big" data-nav="tower">⚔️ 出發闖關</button>' +
      '<button class="btn" data-nav="bag">🎒 背包與裝備</button>' +
      '<button class="btn" data-nav="smith">🔨 鐵匠鋪</button>' +
      '<button class="btn" data-nav="train">💪 勇者修練</button>' +
      '<button class="btn" data-nav="record">📖 學習紀錄・錯題本</button>' +
      '<button class="btn ghost" id="btnLogout">登出</button>' +
      "</div>";
    bindNav($("#home"));
    $("#btnLogout").addEventListener("click", logout);
    setSync(App.demo ? "demo" : App.sync || "saved");
    Sound.music("town");
    show("home");
  }

  // ───────── 世界地圖 ─────────
  function floorState(d) {
    var L = App.learn, s = L.stats(d), un = L.isUnlocked(d), boss = L.bossBeaten(d);
    var state = !un ? "locked" : (boss && s.mastery >= C.UNLOCK_MASTERY ? "clear" : "open");
    var need = !un ? "需第 " + d + " 層熟悉 " + pct(C.UNLOCK_MASTERY) + " 並打倒 Boss" :
      state === "clear" ? "已制霸！可重刷複習、農裝備" : (boss ? "Boss 已倒，熟悉度達 " + pct(C.UNLOCK_MASTERY) + " 解鎖下一層" : "打倒 Boss 並熟悉 " + pct(C.UNLOCK_MASTERY) + " 解鎖下一層");
    return { s: s, state: state, need: need };
  }
  function starStr(m) {
    var n = m >= 1 ? 3 : m >= C.UNLOCK_MASTERY ? 2 : m >= 0.4 ? 1 : 0;
    return "★★★".slice(0, n) + "☆☆☆".slice(0, 3 - n);
  }

  function renderTower(selRegion) {
    var L = App.learn, n = L.dungeonCount(), T = World.theme(App.bank.id), rr = World.regionRanges(n);
    var cur = L.highestUnlocked(), curRegion = World.regionOf(cur, n);
    if (selRegion == null) selRegion = App.mapRegion != null ? App.mapRegion : curRegion;
    App.mapRegion = selRegion;
    var mapImg = World.asset("map-" + App.bank.id);
    function npos(r) { return (mapImg && r.img) || r.pos; }
    var nodes = T.regions.map(function (r, i) {
      var a = rr[i][0], b = rr[i][1], P = npos(r);
      if (a > b) return "";
      var unlocked = L.isUnlocked(a), fam = 0, tot = 0, allClear = true;
      for (var d = a; d <= b; d++) { var fs = floorState(d); fam += fs.s.familiar; tot += fs.s.total; if (fs.state !== "clear") allClear = false; }
      var st = !unlocked ? "locked" : allClear ? "clear" : i === curRegion ? "current" : "open";
      var rv = reviewState(i);
      var badge = st === "locked" ? "🔒 尚未解鎖" : rv && rv.open && !rv.clears ? "👹 魔王出現" : st === "clear" ? "👑 已制霸" : st === "current" ? "◆ 目前關卡" : "可挑戰";
      return '<button class="map-node ' + st + (i === selRegion ? " sel" : "") + (P[0] > 62 ? " flip" : "") + '" data-region="' + i + '" style="left:' + P[0] + "%;top:" + P[1] + "%;--rc:" + r.color + '">' +
        '<span class="pin">' + (st === "locked" ? "🔒" : r.icon) + "</span>" +
        '<span class="chip"><small>' + badge + "</small><b>" + esc(r.name) + "</b><i>第 " + (a + 1) + "–" + (b + 1) + " 層・" + (tot ? Math.round(fam / tot * 100) : 0) + "%</i></span></button>";
    }).join("");
    var hp = npos(T.regions[curRegion]);
    var heroMark = '<div class="map-hero' + (hp[0] > 62 ? " flip" : "") + '" style="left:' + hp[0] + "%;top:" + hp[1] + '%">' + heroArt(heroEq()) + "</div>";
    var R0 = T.regions[selRegion], a0 = rr[selRegion][0], b0 = rr[selRegion][1], floors = "";
    for (var d = a0; d <= b0; d++) {
      var f = floorState(d), nums = L.dungeonNums(d);
      floors += '<button class="floor ' + f.state + '" ' + (f.state !== "locked" ? 'data-floor="' + d + '"' : "disabled") + ">" +
        '<div class="floor-num" style="--rc:' + R0.color + '">' + (d + 1) + "<small>層</small></div>" +
        '<div class="floor-info"><b>' + esc(R0.name) + " 第 " + (d + 1) + " 層" + ' <span class="fstars">' + starStr(f.s.mastery) + "</span></b><small>題 " + nums[0] + "–" + nums[nums.length - 1] + "</small>" +
        '<div class="bar sm"><i style="width:' + pct(f.s.mastery) + '"></i></div>' +
        "<small>熟悉 " + f.s.familiar + "/" + f.s.total + "・已學 " + f.s.introduced + "/" + f.s.total + "</small>" +
        '<small class="need">' + (f.state === "locked" ? "🔒 " : f.state === "clear" ? "👑 " : d === cur ? "⚔️ " : "") + f.need + "</small></div></button>";
    }
    var rv0 = reviewState(selRegion);
    if (rv0) {
      floors += '<button class="floor review-boss ' + (rv0.open ? (rv0.clears ? "clear" : "open") : "locked") + '" ' + (rv0.open ? 'data-review="' + selRegion + '"' : "disabled") + ">" +
        '<div class="floor-num" style="--rc:#3d2c2e">👹<small>魔王</small></div>' +
        '<div class="floor-info"><b>' + esc(R0.name) + " 複習大魔王</b><small>第 " + (rv0.a + 1) + "–" + (rv0.b + 1) + " 層全部題目・約 " + (C.REVIEW_BOSS_QUESTIONS || 30) + " 題</small>" +
        '<small class="need">' + (rv0.open ? (rv0.clears ? "👑 已打倒 " + rv0.clears + " 次・可再挑戰" : "⚔️ 答錯多的題目優先出・保底紫色寶箱") : "🔒 打倒第 " + (rv0.b + 1) + " 層 Boss 後出現") + "</small></div></button>";
    }
    var sq = stageQuestions(a0), bs = C.BATCH_SIZES ? C.BATCH_SIZES[Math.min(selRegion, C.BATCH_SIZES.length - 1)] : C.BATCH_SIZE;
    $("#tower").innerHTML = topBar("世界地圖", true) +
      '<div class="worldmap">' + (mapImg ? '<img class="map-img" src="' + mapImg + '" alt="">' : World.mapSVG(App.bank.id)) + nodes + heroMark + "</div>" +
      '<div class="region-head" style="--rc:' + R0.color + '"><span>' + R0.icon + "</span><b>" + esc(R0.name) + "</b><small>第 " + (a0 + 1) + "–" + (b0 + 1) + " 層</small></div>" +
      '<div class="floors">' + floors + "</div>" +
      '<p class="hint-line">本區每關約 ' + sq + " 題（" + (sq - (C.BOSS_QUESTIONS || 4)) + " 隻小怪＋Boss）。新題目一次開放 " + bs + " 題，連續答對 " + C.FAMILIAR_STREAK + " 次才算熟悉，熟悉了才會出新題。★ 代表熟悉度：40%／80%／100%。</p>";
    bindNav($("#tower"));
    $all("[data-region]").forEach(function (b) {
      b.addEventListener("click", function () { Sound.sfx("select"); renderTower(+b.getAttribute("data-region")); });
    });
    $all("[data-floor]").forEach(function (b) {
      b.addEventListener("click", function () { startRun(+b.getAttribute("data-floor")); });
    });
    $all("[data-review]").forEach(function (b) {
      b.addEventListener("click", function () { startReview(+b.getAttribute("data-review")); });
    });
    Sound.music("town");
    show("tower");
  }

  // ───────── 戰鬥 ─────────
  var R = null; // 本局狀態

  var BUFFS = [
    { id: "atk", name: "力量藥水", desc: "攻擊力 +20%", apply: function () { R.atkMul += 0.2; } },
    { id: "heal", name: "回復藥草", desc: "回復 40% 生命", apply: function () { R.hp = Math.min(R.maxHp, R.hp + Math.round(R.maxHp * 0.4)); } },
    { id: "crit", name: "鷹眼祝福", desc: "暴擊率 +10%", apply: function () { R.crit += 0.1; } },
    { id: "time", name: "沙漏", desc: "作答時間 +5 秒", apply: function () { R.time += 5; } },
    { id: "shield", name: "守護泡泡", desc: "護盾 +1（抵擋 1 次答錯）", apply: function () { R.shield += 1; } },
    { id: "gold", name: "招財貓", desc: "本局金幣 +30%", apply: function () { R.goldMul += 0.3; } },
    { id: "fifty", name: "看穿之眼", desc: "「刪去錯誤選項」+1 次", apply: function () { R.fifty += 1; } },
    { id: "energy", name: "鬥志全開", desc: "必殺能量 +50", apply: function () { R.energy = Math.min(100, R.energy + 50); } }
  ];

  // 每關題數依地圖區域（前段 10／中段 15／後段 25 題）：小怪一題一隻，最後約 BOSS_QUESTIONS 題是 Boss
  function stageQuestions(d) {
    var L = App.learn, r = World.regionOf(d, L.dungeonCount()), arr = C.STAGE_QUESTIONS || [10];
    return arr[Math.min(r, arr.length - 1)];
  }
  function minionsOf(d) { return Math.max(1, stageQuestions(d) - (C.BOSS_QUESTIONS || 4)); }
  function regionFloors(region) { return World.regionRanges(App.learn.dungeonCount())[region]; }
  function reviewState(region) {
    var L = App.learn, rr = regionFloors(region);
    if (!rr || rr[0] > rr[1]) return null;
    var nums = [];
    for (var d = rr[0]; d <= rr[1]; d++) nums = nums.concat(L.dungeonNums(d));
    var rb = (App.save.rb || {})[region] || {};
    return { a: rr[0], b: rr[1], nums: nums, open: L.bossBeaten(rr[1]), clears: rb.c || 0 };
  }
  // 複習大魔王關：整關只有一隻大魔王，約 REVIEW_BOSS_QUESTIONS 題
  function startReview(region) {
    var rs = reviewState(region);
    if (!rs || !rs.open) return;
    startRun(rs.b, { region: region, nums: rs.nums });
  }

  function startRun(d, review) {
    var st = playerStats();
    R = {
      review: review || null, minions: review ? 0 : minionsOf(d),
      d: d, idx: 0, hp: st.hp, maxHp: st.hp, atk: st.atk, atkMul: 1, crit: st.crit, time: st.time,
      shield: st.shield, fifty: st.fifty, hint: st.hint, goldMul: 1 + st.gold, luck: st.luck, regen: st.regen,
      comboPlus: st.comboPlus, combo: 0, energy: 0, ult: false,
      correct: 0, wrong: 0, wrongNums: [], gold: 0, stones: 0, learned: 0, start: Date.now(),
      mon: null, q: null, timer: null, locked: false,
      region: review ? review.region : World.regionOf(d, App.learn.dungeonCount())
    };
    R.buffEvery = Math.max(2, Math.ceil(R.minions / ((C.BUFFS_PER_STAGE || 2) + 1)));
    renderBattleShell();
    spawn();
  }

  function renderBattleShell() {
    $("#battle").innerHTML =
      '<div class="bhead"><button class="btn ghost small" id="btnQuit">撤退</button>' +
      '<span class="stage" id="stage"></span><span class="wallet"><b class="gold" id="runGold">🪙 0</b></span></div>' +
      '<div class="arena" style="background:' + World.battleBg(App.bank.id, R.region) + '">' +
      '<div class="side mon-side"><div class="mon-name" id="monName"></div><div class="hpbar mon"><i id="monHp"></i></div><div class="mon-shield" id="monShield"></div><div class="bubble" id="bubble"></div><div class="mon-wrap" id="monWrap"></div></div>' +
      '<div class="side hero-side"><div class="hero-wrap" id="heroWrap">' + heroArt(heroEq()) + '</div><div class="hpbar hero"><i id="heroHp"></i><span id="heroHpTxt"></span></div>' +
      '<div class="badges"><span id="comboTxt" class="combo"></span><span id="shieldTxt"></span></div></div>' +
      '<div id="fx" class="fx"></div></div>' +
      '<div class="brow"><div class="skills"><button class="btn small skill" id="btnFifty" title="刪去一個錯誤選項"></button><button class="btn small skill" id="btnHint" title="首字提示"></button></div>' +
      '<div class="energy"><i id="energy"></i><button id="btnUlt" class="ult" disabled>必殺技</button></div></div>' +
      '<div class="qcard" id="qcard"></div>';
    $("#btnQuit").addEventListener("click", function () {
      confirmBox("要撤退嗎？已學到的熟練度會保留，但拿不到 Boss 寶箱。", function () { endRun("撤退"); });
    });
    $("#btnUlt").addEventListener("click", function () {
      if (R.energy >= 100 && !R.ult) { R.ult = true; R.energy = 0; updateHud(); toast("必殺技準備！下一題答對造成 3 倍傷害", "ult"); }
    });
    $("#btnFifty").addEventListener("click", function () { useRemove("fifty"); });
    $("#btnHint").addEventListener("click", useHint);
    Sound.music("battle");
    show("battle");
  }

  function updateHud() {
    var stage = "";
    if (R.review) stage = "👹 複習大魔王・已答 " + (R.correct + R.wrong) + " 題";
    else {
      if (R.minions <= 8) { for (var k = 0; k < R.minions; k++) stage += k < R.idx ? "●" : "○"; }
      else stage = "小怪 " + Math.min(R.idx, R.minions) + "/" + R.minions;
      stage = "第 " + (R.d + 1) + " 層　" + stage + (R.idx >= R.minions ? " 👑" : " ♔");
    }
    $("#stage").textContent = stage;
    $("#runGold").textContent = "🪙 " + R.gold;
    $("#heroHp").style.width = pct(Math.max(0, R.hp) / R.maxHp);
    $("#heroHpTxt").textContent = Math.max(0, R.hp) + " / " + R.maxHp;
    if (R.mon) {
      $("#monHp").style.width = pct(Math.max(0, R.mon.hp) / R.mon.maxHp);
      var sh = "";
      if (R.mon.mega) {
        var left = Math.max(0, Math.round(R.mon.hp / R.mon.maxHp * 100));
        sh = '<span>👹 大魔王剩 ' + left + '%</span>';
      } else if (R.mon.boss) {
        if (R.mon.broken) sh = '<span class="broken">💥 護盾已破・傷害 ×2</span>';
        else { for (var j = 0; j < C.BOSS_SHIELD; j++) sh += j < R.mon.shield ? "🛡️" : "▫️"; sh = "<span>護盾 " + sh + "</span>"; }
      }
      $("#monShield").innerHTML = sh;
      $("#monWrap").classList.toggle("rage", !!R.mon.rage);
    }
    $("#comboTxt").textContent = R.combo >= 2 ? R.combo + " 連擊！" : "";
    $("#comboTxt").className = "combo" + (R.combo >= 5 ? " hot" : "");
    $("#shieldTxt").textContent = R.shield > 0 ? "🫧 護盾 ×" + R.shield : "";
    $("#energy").style.width = R.ult ? "100%" : R.energy + "%";
    $(".energy").classList.toggle("full", R.energy >= 100 || R.ult);
    var u = $("#btnUlt");
    u.disabled = !(R.energy >= 100) || R.ult;
    u.textContent = R.ult ? "必殺準備中" : "必殺技";
    $("#btnFifty").textContent = "✂️ 刪錯 ×" + R.fifty;
    $("#btnFifty").disabled = R.fifty <= 0 || R.locked;
    $("#btnHint").textContent = "💡 首字 ×" + R.hint;
    $("#btnHint").disabled = R.hint <= 0 || R.locked;
    $("#btnHint").style.display = R.hint > 0 || playerStats().hint > 0 ? "" : "none";
    $("#btnFifty").style.display = R.fifty > 0 || playerStats().fifty > 0 ? "" : "none";
  }

  var MON_NAMES = {
    "01114": { mon: ["齒輪怪", "螺帽怪", "油汙史萊姆", "螺栓兵"], boss: ["齒輪巨像", "熔鐵巨人", "星鐵騎士王"] },
    "04114": { mon: ["布丁怪", "咖啡杯精", "飯糰怪", "甜甜圈怪"], boss: ["魚市大廚", "蛋糕管家", "美食龍王"] },
    _default: { mon: ["史萊姆", "齒輪怪", "布丁怪", "螺帽怪"], boss: ["草原霸主", "峽谷魔像", "王者巨龍"] }
  };
  var TAUNTS = {
    practice: ["想過去？先答對再說！", "看我的厲害！", "你的背誦功力如何？", "嘿嘿，這題很難喔～"],
    "new": ["我是新來的，先認識一下！", "記好我的弱點喔！", "第一次見面，請多指教！"],
    revenge: ["我又回來了！這次記住了嗎？", "上次你答錯了吧？嘿嘿！", "復仇的時間到了！"],
    review: ["好久不見，還記得我嗎？", "老朋友，再比一場！", "你還記得上次的答案嗎？"],
    boss: ["竟敢闖進我的地盤！", "讓我看看你學會了多少！", "打倒我才能前進！"],
    golden: ["抓得到我就給你寶藏～", "10 秒後我就溜走囉！", "閃閃發光的我，抓不到吧～"]
  };
  function monName(seed, boss, region) {
    var N = MON_NAMES[App.bank.id] || MON_NAMES._default;
    return boss ? N.boss[region] : N.mon[seed % 4];
  }
  function say(lines) {
    var b = $("#bubble"); if (!b) return;
    b.textContent = lines[rint(0, lines.length - 1)];
    b.className = "bubble show";
    clearTimeout(say._t);
    say._t = setTimeout(function () { b.className = "bubble"; }, 2200);
  }

  // 有 Gemini 立繪就用圖，沒有就用程式畫的 Q 版怪
  function monsterHTML(seed, kind, boss, region) {
    var id = App.bank.id;
    if (kind === "golden") return Art.monster(id, seed, kind, false);
    var img = boss ? World.asset("boss-" + id + "-" + (region + 1)) : World.asset("mon-" + id + "-" + (seed % 4 + 1));
    if (img) return '<img class="monster-img ' + kind + (boss ? " boss" : "") + '" src="' + img + '" alt="">';
    return Art.monster(id, seed, kind, boss);
  }

  function pickQ(boss) {
    return R.review ? App.learn.pickReview(R.review.nums) : App.learn.pick(R.d, { boss: boss });
  }

  function spawn() {
    var boss = R.idx >= R.minions, mega = !!R.review;
    var pick = pickQ(boss);
    var d = R.d;
    // 金色史萊姆：只在練習/複習題出現（新題和復仇題不出現），限時 10 秒
    var golden = !boss && (pick.kind === "practice" || pick.kind === "review") && Math.random() < C.GOLDEN_RATE;
    // 小怪答對一次就倒；Boss 血量依勇者攻擊力換算，約 BOSS_QUESTIONS 題（護盾 3 題＋破盾後 1 題）
    var power = R.atk * R.atkMul;
    var hp = mega ? Math.round(power * 1.3 * (C.REVIEW_BOSS_QUESTIONS || 30)) :
      boss ? Math.round(power * (0.8 + 0.6 * Math.max(1, (C.BOSS_QUESTIONS || 4) - 1))) : golden ? 1 : C.MINION_HP;
    // 關卡越長，每次答錯扣的血越少（讓 25 題的關卡不會因為累積失誤太快倒下）
    var scale = 10 / (mega ? (C.REVIEW_BOSS_QUESTIONS || 30) : stageQuestions(d));
    var atk = Math.max(4, Math.round((mega ? C.MINION_ATK + 3 * d : boss ? C.BOSS_ATK + 4 * d : C.MINION_ATK + 3 * d) * Math.min(1, scale)));
    R.mon = {
      boss: boss, mega: mega, hp: hp, maxHp: hp, atk: atk,
      kind: golden ? "golden" : pick.kind, seed: rint(0, 99), double: false, golden: golden,
      shield: boss && !mega ? C.BOSS_SHIELD : 0, broken: false, rage: false
    };
    var nm = golden ? "金色史萊姆" : (mega ? "大魔王・" : "") + monName(R.mon.seed, boss, R.region);
    var tag = mega ? "複習大魔王・約 " + (C.REVIEW_BOSS_QUESTIONS || 30) + " 題" : boss ? "Boss" : golden ? "限時 10 秒！" : pick.kind === "revenge" ? "復仇怪・獎勵 ×2" : pick.kind === "review" ? "老對手・複習" :
      pick.kind === "new" ? "新怪物" : (R.idx + 1) + " / " + R.minions;
    $("#monName").innerHTML = esc(nm) + "<small>" + esc(tag) + "</small>";
    $("#monName").className = "mon-name " + R.mon.kind + (boss ? " boss" : "");
    $("#monWrap").innerHTML = monsterHTML(R.mon.seed, R.mon.kind, boss, R.region);
    if (mega) $("#monWrap").firstChild.classList.add("mega");
    $("#monWrap").className = "mon-wrap enter";
    if (boss) { Sound.music("boss"); Sound.sfx("boss"); bossIntro(nm, mega); }
    if (golden) { Sound.sfx("legend"); toast("✨ 金色史萊姆出現！10 秒內答對就能抓到！", "good"); }
    setTimeout(function () { say(TAUNTS[boss ? "boss" : R.mon.kind] || TAUNTS.practice); }, 350);
    updateHud();
    ask(pick);
  }

  function bossIntro(name, mega) {
    var o = document.createElement("div");
    o.className = "boss-intro" + (mega ? " mega" : "");
    o.innerHTML = "<small>WARNING</small><b>" + esc(name) + "</b><i>" + (mega ?
      "複習大魔王：從本區 " + R.review.nums.length + " 題中出約 " + (C.REVIEW_BOSS_QUESTIONS || 30) + " 題，越常答錯的越容易出現！" :
      "Boss 有 🛡️ 護盾：連續答對 " + C.BOSS_SHIELD + " 題才能破盾，破盾後傷害 ×2") + "</i>";
    document.body.appendChild(o);
    setTimeout(function () { o.remove(); }, 2300);
  }

  function nextQuestionSameMonster() {
    var pick = pickQ(R.mon.boss);
    if (pick.kind === "revenge" && !R.mon.boss) R.mon.kind = "revenge";
    ask(pick);
  }

  function canShuffle(q) {
    if (!C.SHUFFLE_OPTIONS || q.image) return false;
    return !q.options.some(function (o) { return /以上|皆|兩者|二者|均是|均非|\(\d\)|（\d）|甲|乙/.test(o); });
  }

  function ask(pick) {
    var q = App.learn.byNum[pick.num];
    var order = [0, 1, 2, 3];
    if (canShuffle(q)) shuffle(order);
    R.q = { q: q, kind: pick.kind, order: order, intro: pick.kind === "new", removed: [] };
    if (pick.kind === "new") {
      R.learned++;
      showIntro(q, function () { renderQuestion(); });
    } else renderQuestion();
  }

  function stemHTML(q) {
    if (q.image) return '<img class="qimg" src="' + esc(q.image) + '" alt="第 ' + q.num + ' 題">';
    var t = esc(q.stem);
    if (q.tail) t += ' <span class="blank">＿＿</span> ' + esc(q.tail);
    return t;
  }
  function optLabel(q, k) { return q.image ? "（" + (k + 1) + "）" : esc(q.options[k]); }

  function showIntro(q, done) {
    var ans = q.answer - 1;
    var m = modal(
      '<div class="intro-head">📜 新怪物情報</div>' +
      '<p class="intro-tip">先看一次題目和答案，牠馬上就會考你！這一次答錯不扣血。</p>' +
      '<div class="intro-q"><small>第 ' + q.num + " 題</small>" + stemHTML(q) + "</div>" +
      '<div class="intro-a">正解：<b>（' + q.answer + "）" + (q.image ? "" : esc(q.options[ans])) + "</b></div>" +
      '<button class="btn big" data-a="ok">記住了，開戰！</button>', "intro");
    $("[data-a=ok]", m.el).addEventListener("click", function () { m.close(); done(); });
  }

  function renderQuestion() {
    var Q = R.q, q = Q.q;
    var tag = Q.kind === "revenge" ? '<span class="tag revenge">復仇題</span>' : Q.kind === "review" ? '<span class="tag review">複習</span>' :
      Q.intro ? '<span class="tag new">剛學的</span>' : "";
    var lv = App.learn.level(q.num);
    var stars = "";
    for (var k = 0; k < 5; k++) stars += k < lv ? "★" : "☆";
    var opts = Q.order.map(function (k) {
      return '<button class="opt" data-k="' + k + '"><span class="okey">（' + (k + 1) + "）</span><span class=\"otxt\">" + (q.image ? "選第 " + (k + 1) + " 個" : optLabel(q, k)) + "</span></button>";
    }).join("");
    $("#qcard").innerHTML =
      '<div class="qmeta">' + tag + '<div class="timer"><i id="timerBar"></i></div><span class="stars" title="熟練度">' + stars + "</span></div>" +
      '<div class="qtext">' + (q.image ? '<span class="qnum">第 ' + q.num + " 題</span>" : '<span class="qnum">' + q.num + ".</span>") + stemHTML(q) + "</div>" +
      '<div class="opts' + (q.image ? " img-opts" : "") + '">' + opts + "</div>" +
      '<div class="hint-box" id="hintBox"></div>';
    $all(".opt", $("#qcard")).forEach(function (b) {
      b.addEventListener("click", function () { answer(+b.getAttribute("data-k")); });
    });
    var img = $("#qcard .qimg");
    if (img) {
      img.addEventListener("click", function () { $("#qcard .qtext").classList.toggle("zoom"); });
      img.addEventListener("load", fitQuestion);
    }
    fitQuestion();
    R.locked = false;
    updateHud();
    startTimer();
  }

  /* 一屏看完：逐步縮小考卷字級（最小 FIT_MIN_FONT），仍放不下時再壓縮上方戰鬥畫面，
   * 讓整題題目與四個選項不必上下捲動。圖片題則把圖片縮到剩餘空間。 */
  function fitQuestion() {
    var card = $("#qcard"), bt = $("#battle");
    if (!card || !bt) return;
    var max = C.FIT_MAX_FONT || 18, min = C.FIT_MIN_FONT || 14;
    var over = function () { return card.scrollHeight > card.clientHeight + 1; };
    bt.classList.remove("tight", "tighter");
    card.style.setProperty("--qfs", max + "px");
    var img = $(".qimg", card);
    if (img) {
      // 圖片高度 = 考卷可用高度 − 其他內容
      img.style.maxHeight = "";
      var rest = card.scrollHeight - img.offsetHeight;
      img.style.maxHeight = Math.max(80, card.clientHeight - rest - 4) + "px";
    }
    // 先維持大字、縮戰鬥畫面；真的放不下才把字縮到最小值
    var plan = [["", 16], ["tight", 16], ["tighter", 15], ["tighter", min]];
    for (var i = 0; i < plan.length; i++) {
      bt.classList.remove("tight", "tighter");
      if (plan[i][0]) bt.classList.add(plan[i][0]);
      var f = max;
      card.style.setProperty("--qfs", f + "px");
      while (over() && f > plan[i][1]) { f -= 0.5; card.style.setProperty("--qfs", f + "px"); }
      if (!over()) return;
    }
  }
  window.addEventListener("resize", function () { if (R && R.q && $("#battle.active")) fitQuestion(); });
  // 測試用：網址帶 ?fitcheck 時可指定題號重畫考卷（自動化檢查每題是否一屏放得下）
  if (/[?&]fitcheck/.test(location.search)) window.__fitQ = function (num) {
    var q = App.learn.byNum[num];
    R.q = { q: q, kind: "practice", order: [0, 1, 2, 3], intro: false, removed: [] };
    renderQuestion(); clearInterval(R.timer);
    var card = $("#qcard"), bt = $("#battle");
    return { over: card.scrollHeight - card.clientHeight, fs: card.style.getPropertyValue("--qfs"),
             arena: bt.classList.contains("tighter") ? 2 : bt.classList.contains("tight") ? 1 : 0 };
  };

  function startTimer() {
    clearInterval(R.timer);
    var total = (R.mon && R.mon.golden ? C.GOLDEN_TIME : R.time) * 1000, start = Date.now();
    R.qStart = start; R.qTotal = total;
    var bar = $("#timerBar");
    var lastSec = 99;
    R.timer = setInterval(function () {
      var left = Math.max(0, total - (Date.now() - start));
      var sec = Math.ceil(left / 1000);
      if (sec < lastSec && sec <= 5 && sec > 0) Sound.sfx("tick");
      lastSec = sec;
      if (bar) { bar.style.width = (left / total * 100) + "%"; bar.classList.toggle("low", left < 5000); }
      if (left <= 0) { clearInterval(R.timer); if (!R.locked) answer(-1); }
    }, 100);
  }

  function useRemove(kind) {
    if (R.locked) return;
    if (kind === "fifty") { if (R.fifty <= 0) return; R.fifty--; }
    removeWrong(1);
    updateHud();
  }
  function removeWrong(n) {
    var Q = R.q, ans = Q.q.answer - 1;
    var cands = [0, 1, 2, 3].filter(function (k) { return k !== ans && Q.removed.indexOf(k) < 0; });
    shuffle(cands).slice(0, n).forEach(function (k) {
      Q.removed.push(k);
      var b = $('.opt[data-k="' + k + '"]');
      if (b) { b.disabled = true; b.classList.add("removed"); }
    });
  }
  // 首字提示：正解只有 1–2 個字或為圖片題時，改為刪去 1 個錯誤選項（避免直接洩漏答案）
  function useHint() {
    if (R.locked || R.hint <= 0) return;
    R.hint--;
    var q = R.q.q;
    var a = q.image ? "" : q.options[q.answer - 1];
    if (!a || a.length <= 2) { removeWrong(1); $("#hintBox").textContent = "💡 提示：已幫你刪去 1 個錯誤選項。"; }
    else $("#hintBox").textContent = "💡 提示：正解的第一個字是「" + a.charAt(0) + "」";
    fitQuestion();
    updateHud();
  }

  function fx(text, cls) {
    var f = document.createElement("div");
    f.className = "float " + (cls || "");
    f.textContent = text;
    $("#fx").appendChild(f);
    setTimeout(function () { f.remove(); }, 1200);
  }
  function anim(el, cls) {
    if (!el) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
  }

  function answer(k) {
    if (R.locked) return;
    R.locked = true;
    clearInterval(R.timer);
    var Q = R.q, q = Q.q, correct = k === q.answer - 1;
    $all(".opt").forEach(function (b) {
      var kk = +b.getAttribute("data-k");
      b.disabled = true;
      if (kk === q.answer - 1) b.classList.add("right");
      else if (kk === k) b.classList.add("wrong");
    });
    var res = App.learn.record(q.num, correct, Q.intro);
    App.save.tot[correct ? "c" : "w"]++;
    if (correct) {
      R.correct++;
      var prevCombo = R.combo;
      R.combo += 1 + R.comboPlus;
      R.energy = Math.min(100, R.energy + 20);
      if (res.wasRevenge) R.mon.double = true;
      var mon = R.mon;
      // 速答評價：只算「學過的題目」，新題不計速度，避免鼓勵亂猜
      var rate = null, speedMul = 1;
      if (!Q.intro && Q.kind !== "new") {
        var used = (Date.now() - R.qStart) / R.qTotal;
        if (used <= C.PERFECT_AT) { rate = "PERFECT"; speedMul = 1.5; }
        else if (used <= C.GREAT_AT) { rate = "GREAT"; speedMul = 1.2; }
        else rate = "GOOD";
      }
      var crit = Math.random() < R.crit;
      var wasUlt = R.ult; R.ult = false;
      var mult = R.atkMul * (1 + Math.min(R.combo, 10) * 0.05) * (crit ? 2 : 1) * (wasUlt ? 3 : 1) * speedMul;
      // Boss 護盾：護盾在時只造成 30% 傷害，每答對一題削 1 格；破盾後傷害 ×2
      var shieldMsg = "";
      if (mon.boss && !mon.mega && !mon.broken) {
        mult *= 0.3; mon.shield--;
        if (mon.shield <= 0) { mon.broken = true; shieldMsg = "break"; } else shieldMsg = "chip";
      } else if (mon.boss && !mon.mega && mon.broken) mult *= 2;
      if (mon.mega) mult = Math.min(mult, 1.5); // 大魔王：暴擊／必殺加成有上限，題數才不會縮太多
      var dmg = Math.max(1, Math.round(R.atk * mult));
      if (!mon.boss && !mon.golden) dmg = Math.max(dmg, mon.hp); // 小怪一律答對一次就倒
      mon.hp -= dmg;
      anim($("#heroWrap"), "attack");
      Sound.sfx(wasUlt ? "ult" : crit ? "crit" : "hit");
      if (wasUlt) ultCutIn();
      setTimeout(function () { anim($("#monWrap"), "hit"); hurtFace(); }, 180);
      fx((crit ? "暴擊！" : "") + (wasUlt ? "必殺！" : "") + "-" + dmg, crit || wasUlt ? "crit" : "dmg");
      if (crit || wasUlt) anim($(".arena"), "shake");
      if (rate) setTimeout(function () { rating(rate); }, 120);
      if (R.combo >= 3) setTimeout(function () { comboPop(R.combo); }, 250);
      if (shieldMsg === "break") setTimeout(function () { fx("💥 破盾！", "crit up"); Sound.sfx("crit"); anim($(".arena"), "shake"); }, 400);
      else if (shieldMsg === "chip") setTimeout(function () { fx("🛡️ 護盾 -1", "shield-r"); }, 400);
      // 寵物援護：連擊每跨過 5 的倍數
      if (Math.floor(R.combo / 5) > Math.floor(prevCombo / 5) && mon.hp > 0) {
        var pdmg = Math.max(1, Math.round(dmg * 0.5));
        setTimeout(function () {
          if (!R || R.mon !== mon) return;
          mon.hp -= pdmg;
          petAssist(pdmg);
          updateHud();
        }, 450);
      }
      // Boss 狂暴：血量剩一半
      if (mon.boss && !mon.rage && mon.hp > 0 && mon.hp <= mon.maxHp / 2) {
        mon.rage = true; mon.atk = Math.round(mon.atk * 1.5);
        setTimeout(function () { toast("😡 Boss 狂暴化！攻擊力上升", "boss"); Sound.sfx("boss"); say(["你惹火我了！", "我要認真了！"]); }, 700);
      }
      if (res.familiarNow) { toast("🌟 第 " + q.num + " 題已熟悉！", "good"); setTimeout(function () { Sound.sfx("familiar"); }, 300); }
      if (res.wasRevenge) { toast("⚔️ 復仇成功！獎勵 ×2", "good"); setTimeout(function () { Sound.sfx("revenge"); }, 300); }
      updateHud();
      setTimeout(function () {
        if (mon.hp <= 0) killMonster(); else nextQuestionSameMonster();
      }, 950);
    } else {
      R.combo = 0;
      if (!Q.intro) {
        R.wrong++;
        if (R.wrongNums.indexOf(q.num) < 0) R.wrongNums.push(q.num);
      }
      var blocked = false, dmgTaken = 0;
      if (Q.intro || R.mon.golden) { /* 情報卡後第一次答錯、金色史萊姆都不扣血 */ }
      else if (R.shield > 0) { R.shield--; blocked = true; }
      else { dmgTaken = R.mon.atk; R.hp -= dmgTaken; }
      anim($("#monWrap"), "attack-l");
      Sound.sfx("wrong");
      setTimeout(function () {
        anim($("#heroWrap"), "hurt");
        Sound.sfx(blocked ? "shield" : dmgTaken ? "hurt" : "click");
        if (blocked) fx("護盾抵擋！", "shield");
        else if (dmgTaken) { fx("-" + dmgTaken, "hurt"); anim($("#battle"), "shake"); }
        if (R.mon.boss && !R.mon.mega && !R.mon.broken && R.mon.shield < C.BOSS_SHIELD) { R.mon.shield = C.BOSS_SHIELD; fx("🛡️ 護盾回復！", "shield-r"); }
        if (R.mon.golden) say(["掰掰～抓不到我！"]);
        updateHud();
      }, 200);
      setTimeout(function () { reveal(q, k, Q.intro, blocked); }, 650);
    }
  }

  function hurtFace() {
    var m = R.mon, w = $("#monWrap");
    if (!m || !w || m.hp <= 0 || w.querySelector("img")) return;
    w.innerHTML = Art.monster(App.bank.id, m.seed, m.kind, m.boss, "hurt");
    setTimeout(function () { if (R && R.mon === m && m.hp > 0) w.innerHTML = Art.monster(App.bank.id, m.seed, m.kind, m.boss); }, 450);
  }
  function rating(r) {
    var e = document.createElement("div");
    e.className = "rating " + r.toLowerCase();
    e.textContent = r + (r === "PERFECT" ? " ×1.5" : r === "GREAT" ? " ×1.2" : "");
    $("#fx").appendChild(e);
    if (r !== "GOOD") Sound.sfx(r === "PERFECT" ? "perfect" : "great");
    setTimeout(function () { e.remove(); }, 1000);
  }
  function comboPop(n) {
    var e = document.createElement("div");
    e.className = "combo-pop" + (n >= 10 ? " mega" : n >= 5 ? " hot" : "");
    e.innerHTML = "<b>" + n + "</b> COMBO!";
    $("#fx").appendChild(e);
    setTimeout(function () { e.remove(); }, 900);
  }
  function ultCutIn() {
    var o = document.createElement("div");
    o.className = "ult-cut";
    o.innerHTML = '<div class="ult-hero">' + heroArt(heroEq()) + "</div><b>必殺技！</b>";
    document.body.appendChild(o);
    setTimeout(function () { o.remove(); }, 1000);
  }
  function petAssist(dmg) {
    var pet = equipped("pet");
    var e = document.createElement("div");
    e.className = "pet-assist";
    e.innerHTML = (pet ? iconOf(pet) : "<span>⚡</span>") + "<b>" + (pet ? "寵物援護！" : "連擊追擊！") + " -" + dmg + "</b>";
    $("#fx").appendChild(e);
    Sound.sfx("crit");
    anim($("#monWrap"), "hit");
    setTimeout(function () { e.remove(); }, 1100);
  }
  function coinBurst(n) {
    var fxl = $("#fx"); if (!fxl) return;
    for (var i = 0; i < n; i++) {
      var c = document.createElement("i");
      c.className = "coin-p";
      c.style.setProperty("--dx", rint(-90, 90) + "px");
      c.style.setProperty("--dy", rint(-110, -40) + "px");
      c.style.animationDelay = (i * 0.03) + "s";
      fxl.appendChild(c);
      (function (el) { setTimeout(function () { el.remove(); }, 1200); })(c);
    }
  }
  function goldenEscape() {
    anim($("#monWrap"), "escape");
    toast("💨 金色史萊姆逃走了…", "");
    setTimeout(function () {
      R.idx++;
      updateHud();
      if (R.idx === R.minions) toast("👑 Boss 登場！", "boss");
      spawn();
    }, 700);
  }

  // 答錯：先顯示正解，強制停留後才能繼續；3–5 題後會由復仇怪重考
  function reveal(q, k, intro, blocked) {
    var ans = q.answer - 1;
    var m = modal(
      '<div class="reveal-head">' + (k < 0 ? "⏰ 時間到！" : "❌ 答錯了") + "</div>" +
      '<div class="intro-q"><small>第 ' + q.num + " 題</small>" + stemHTML(q) + "</div>" +
      (k >= 0 && !q.image ? '<div class="your">你選的：（' + (k + 1) + "）" + esc(q.options[k]) + "</div>" : k >= 0 ? '<div class="your">你選的：（' + (k + 1) + "）</div>" : "") +
      '<div class="intro-a">正解：<b>（' + q.answer + "）" + (q.image ? "" : esc(q.options[ans])) + "</b></div>" +
      '<p class="intro-tip">' + (intro ? "這次不扣血，等一下牠還會再來考你！" : "這題會在 3～5 題後變成「復仇怪」回來，答對可拿雙倍獎勵！") + "</p>" +
      '<button class="btn big" data-a="ok" disabled>記住了</button>', "reveal");
    var btn = $("[data-a=ok]", m.el);
    setTimeout(function () { btn.disabled = false; }, C.REVEAL_MIN_MS);
    btn.addEventListener("click", function () {
      m.close();
      if (R.hp <= 0) return endRun("失敗");
      if (R.mon.golden) return goldenEscape();
      nextQuestionSameMonster();
    });
  }

  function killMonster() {
    var d = R.d, mon = R.mon;
    var g = mon.mega ? 3 * (30 + 10 * d) : mon.boss ? 30 + 10 * d : mon.golden ? 40 + 10 * d : 5 + 2 * d;
    var comboBonus = R.combo >= 5 ? 1.2 : 1;
    g = Math.round(g * R.goldMul * comboBonus * (mon.double ? 2 : 1));
    var stones = mon.mega ? 3 * (2 + Math.floor(d / 3)) : mon.boss ? 2 + Math.floor(d / 3) : mon.golden ? 3 : (Math.random() < 0.2 + R.luck ? 1 : 0);
    if (mon.double) stones *= 2;
    R.gold += g; R.stones += stones;
    if (R.regen) R.hp = Math.min(R.maxHp, R.hp + R.regen);
    anim($("#monWrap"), "die");
    Sound.sfx("kill"); setTimeout(function () { Sound.sfx("coin"); }, 250);
    coinBurst(mon.golden || mon.boss ? 18 : 8);
    if (mon.golden) toast("✨ 抓到金色史萊姆！大量金幣入袋", "good");
    fx("+" + g + " 🪙" + (stones ? "  +" + stones + " 💎" : ""), "loot");
    updateHud();
    setTimeout(function () {
      if (mon.boss) return winRun();
      R.idx++;
      updateHud();
      if (R.idx % R.buffEvery === 0 && R.idx < R.minions) chooseBuff(spawn);
      else if (R.idx === R.minions) { toast("👑 Boss 登場！", "boss"); spawn(); }
      else spawn();
    }, 900);
  }

  function chooseBuff(done) {
    var opts = shuffle(BUFFS.slice()).slice(0, 3);
    var m = modal('<div class="buff-head">✨ 選擇一個本關祝福</div><div class="buffs">' +
      opts.map(function (b, i) { return '<button class="buff" data-i="' + i + '"><b>' + esc(b.name) + "</b><span>" + esc(b.desc) + "</span></button>"; }).join("") +
      "</div>", "buff-modal");
    $all(".buff", m.el).forEach(function (b) {
      b.addEventListener("click", function () {
        opts[+b.getAttribute("data-i")].apply();
        Sound.sfx("buff");
        m.close(); updateHud(); done();
      });
    });
  }

  function winRun() {
    if (R.review) {
      App.save.rb = App.save.rb || {};
      var rb = App.save.rb[R.review.region] = App.save.rb[R.review.region] || { c: 0 };
      var firstR = !rb.c;
      rb.c++;
      var it = I.rollChest(App.save, R.luck, C.REVIEW_BOSS_MIN_RARITY);
      App.save.tot.chests = (App.save.tot.chests || 0) + 1;
      return openChest(it, function () { endRun("通關", firstR); });
    }
    App.save.dun[R.d] = App.save.dun[R.d] || {};
    var first = !App.save.dun[R.d].boss;
    App.save.dun[R.d].boss = 1;
    var item = I.rollChest(App.save, R.luck);
    App.save.tot.chests = (App.save.tot.chests || 0) + 1;
    openChest(item, function () { endRun("通關", first); });
  }

  function openChest(item, done) {
    var rar = I.RARITY[item.r];
    var m = modal('<div class="chest-stage"><div class="chest-box shake">' + Art.chest(null) + '</div><p>Boss 掉落了寶箱！</p><button class="btn big" data-a="open">打開寶箱</button></div>', "chest-modal");
    $("[data-a=open]", m.el).addEventListener("click", function () {
      var stage = $(".chest-stage", m.el);
      stage.classList.add("opening", "r" + item.r);
      Sound.sfx("click");
      setTimeout(function () { Sound.sfx(item.r === 3 ? "legend" : "chest"); }, 800);
      stage.innerHTML = '<div class="rays r' + item.r + '"></div><div class="chest-box">' + Art.chest(item.r) + "</div>";
      setTimeout(function () {
        stage.innerHTML = '<div class="rays r' + item.r + '"></div>' +
          '<div class="loot-item r' + item.r + '">' + iconOf(item) + "</div>" +
          '<div class="rarity r' + item.r + '">' + (item.r === 3 ? "✨ 傳說 ✨" : rar.name) + "</div>" +
          '<h3 style="color:' + rar.color + '">' + esc(item.name) + "</h3>" +
          "<p class=\"slot\">" + I.SLOTS[item.slot].icon + " " + I.SLOTS[item.slot].name + "</p>" +
          '<ul class="desc">' + I.describe(item).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" +
          '<div class="row"><button class="btn ghost" data-a="keep">收進背包</button><button class="btn" data-a="equip">立即裝備</button></div>';
        if (item.r === 3) confetti(stage);
        App.save.inv.push(item);
        $all("[data-a]", stage).forEach(function (b) {
          b.addEventListener("click", function () {
            if (b.getAttribute("data-a") === "equip") App.save.eq[item.slot] = item.id;
            m.close(); done();
          });
        });
      }, 900);
    });
  }

  function confetti(root) {
    var colors = ["#ffd43b", "#ff6b6b", "#74c0fc", "#b197fc", "#63e6be"];
    for (var k = 0; k < 40; k++) {
      var p = document.createElement("i");
      p.className = "confetti";
      p.style.left = rint(0, 100) + "%";
      p.style.background = colors[k % colors.length];
      p.style.animationDelay = (Math.random() * 0.6) + "s";
      root.appendChild(p);
    }
  }

  function endRun(result, firstClear) {
    clearInterval(R.timer);
    var L = App.learn, s = App.save;
    var gold = result === "失敗" ? Math.round(R.gold / 2) : result === "撤退" ? Math.round(R.gold * 0.8) : R.gold;
    s.gold += gold; s.stones += R.stones;
    s.tot.runs++;
    var fs = L.stats(R.d), ts = L.totalStats();
    if (R.review) {
      var famR = 0, self = L;
      R.review.nums.forEach(function (n) { if (self.isFamiliar(n)) famR++; });
      fs = { familiar: famR, total: R.review.nums.length, mastery: R.review.nums.length ? famR / R.review.nums.length : 0 };
    }
    var answered = R.correct + R.wrong;
    var run = {
      dungeon: R.review ? "複習魔王" + (R.review.region + 1) : R.d + 1, result: result, correct: R.correct, wrong: R.wrong,
      accuracy: answered ? Math.round(R.correct / answered * 100) : 0,
      floorMastery: Math.round(fs.mastery * 100), totalMastery: Math.round(ts.mastery * 100),
      familiar: ts.familiar, learned: R.learned, seconds: Math.round((Date.now() - R.start) / 1000),
      wrongNums: R.wrongNums.join(",")
    };
    persist(run);
    Sound.music(null);
    Sound.sfx(result === "通關" ? "win" : "lose");
    var unlockedNext = !R.review && R.d + 1 < L.dungeonCount() && L.isUnlocked(R.d + 1);
    var m = modal(
      '<div class="result-head ' + (result === "通關" ? "win" : "lose") + '">' + (result === "通關" ? "🎉 通關！" : result === "失敗" ? "💫 勇者倒下了" : "🏃 撤退") + "</div>" +
      '<div class="result-grid">' +
      "<div><b>" + R.correct + "</b><small>答對</small></div><div><b>" + R.wrong + "</b><small>答錯</small></div>" +
      "<div><b>" + run.accuracy + "%</b><small>正確率</small></div><div><b>" + R.learned + "</b><small>新學題目</small></div></div>" +
      "<p>" + (R.review ? "本區" : "本層") + "熟悉度 <b>" + fs.familiar + " / " + fs.total + "</b>（" + run.floorMastery + "%）</p>" +
      '<div class="bar"><i style="width:' + run.floorMastery + '%"></i></div>' +
      "<p>獲得 🪙 " + gold + (result === "失敗" ? "（倒下只拿一半）" : result === "撤退" ? "（撤退拿 8 成）" : "") + "　💎 " + R.stones + "</p>" +
      (unlockedNext && firstClear !== undefined && L.stats(R.d).mastery >= C.UNLOCK_MASTERY ? '<p class="good">🔓 第 ' + (R.d + 2) + " 層已解鎖！</p>" : "") +
      (!R.review && result === "通關" && fs.mastery < C.UNLOCK_MASTERY ? '<p class="hint-line">本層熟悉度達 ' + pct(C.UNLOCK_MASTERY) + " 才能解鎖下一層，再刷一次吧！</p>" : "") +
      (R.wrongNums.length ? '<p class="hint-line">這局答錯的題號：' + R.wrongNums.join("、") + "（可到錯題本複習）</p>" : "") +
      '<div class="row"><button class="btn ghost" data-a="home">回基地</button><button class="btn" data-a="again">' + (R.review ? "再挑戰大魔王" : "再挑戰這層") + '</button></div>', "result");
    $all("[data-a]", m.el).forEach(function (b) {
      b.addEventListener("click", function () {
        m.close();
        if (b.getAttribute("data-a") === "again") { if (R.review) startReview(R.review.region); else startRun(R.d); } else renderHome();
      });
    });
  }

  // ───────── 背包 ─────────
  function itemRow(it, extra) {
    var eqd = App.save.eq[it.slot] === it.id;
    return '<button class="item r' + it.r + (eqd ? " equipped" : "") + '" data-item="' + it.id + '">' +
      '<span class="icon">' + iconOf(it) + "</span>" +
      '<span class="info"><b>' + esc(it.name) + (it.lv ? " +" + it.lv : "") + "</b><small>" + I.SLOTS[it.slot].name + "・" + I.RARITY[it.r].name + (eqd ? "・裝備中" : "") + "</small>" +
      (extra || "") + "</span></button>";
  }
  function sortedInv() {
    var order = Object.keys(I.SLOTS);
    return App.save.inv.slice().sort(function (a, b) {
      var ea = App.save.eq[a.slot] === a.id ? 0 : 1, eb = App.save.eq[b.slot] === b.id ? 0 : 1;
      return ea - eb || order.indexOf(a.slot) - order.indexOf(b.slot) || b.r - a.r || b.lv - a.lv;
    });
  }

  function renderBag() {
    var slots = Object.keys(I.SLOTS).map(function (slot) {
      var it = equipped(slot);
      return '<div class="slot-box ' + (it ? "r" + it.r : "") + '"><small>' + I.SLOTS[slot].icon + " " + I.SLOTS[slot].name + "</small>" +
        (it ? iconOf(it) + "<b>" + esc(it.name) + (it.lv ? " +" + it.lv : "") + "</b>" : "<b class=\"empty\">未裝備</b>") + "</div>";
    }).join("");
    var st = playerStats();
    $("#bag").innerHTML = topBar("背包與裝備", true) +
      '<div class="bag-top"><div class="hero-mid">' + heroArt(heroEq()) + (World.asset("hero-m-1") ? '<button class="btn ghost small" id="btnHero">更換主角</button>' : "") + '</div><div class="slots">' + slots + "</div></div>" +
      '<div class="stat-line">❤️ ' + st.hp + "　⚔️ " + st.atk + "　💥 " + pct(st.crit) + "　⏱️ " + st.time + "秒" +
      (st.shield ? "　🫧 護盾 " + st.shield : "") + (st.fifty ? "　✂️ " + st.fifty : "") + (st.hint ? "　💡 " + st.hint : "") + "</div>" +
      '<h3 class="sec">全部裝備（' + App.save.inv.length + "）</h3>" +
      '<div class="items">' + sortedInv().map(function (it) { return itemRow(it); }).join("") + "</div>";
    bindNav($("#bag"));
    if ($("#btnHero")) $("#btnHero").addEventListener("click", function () { chooseHero(renderBag, true); });
    $all("[data-item]", $("#bag")).forEach(function (b) {
      b.addEventListener("click", function () { itemDetail(b.getAttribute("data-item"), renderBag); });
    });
    show("bag");
  }

  function findItem(id) { return App.save.inv.filter(function (x) { return x.id === id; })[0]; }

  function itemDetail(id, back) {
    var it = findItem(id); if (!it) return;
    var eqd = App.save.eq[it.slot] === it.id;
    var m = modal('<div class="detail r' + it.r + '">' + iconOf(it) + "<h3 style=\"color:" + I.RARITY[it.r].color + '">' + esc(it.name) + (it.lv ? " +" + it.lv : "") + "</h3>" +
      "<p>" + I.SLOTS[it.slot].name + "・" + I.RARITY[it.r].name + "</p><ul class=\"desc\">" +
      I.describe(it).map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>" +
      '<div class="row wrap"><button class="btn ghost" data-a="close">關閉</button>' +
      (eqd ? '<button class="btn ghost" data-a="unequip">卸下</button>' : '<button class="btn" data-a="equip">裝備</button>') +
      (eqd ? "" : '<button class="btn danger" data-a="salvage">分解 +' + I.salvageValue(it) + " 💎</button>") + "</div>");
    $all("[data-a]", m.el).forEach(function (b) {
      b.addEventListener("click", function () {
        var a = b.getAttribute("data-a");
        if (a === "equip") { App.save.eq[it.slot] = it.id; toast("已裝備 " + it.name); }
        if (a === "unequip") { delete App.save.eq[it.slot]; }
        if (a === "salvage") {
          App.save.stones += I.salvageValue(it);
          App.save.inv = App.save.inv.filter(function (x) { return x.id !== it.id; });
          toast("分解獲得 " + I.salvageValue(it) + " 💎");
        }
        m.close();
        if (a !== "close") persist();
        back();
      });
    });
  }

  // ───────── 鐵匠鋪 ─────────
  function renderSmith() {
    var s = App.save, maxLv = I.maxLevel(s.smith);
    var canUp = s.smith < I.SMITH_MAX, cost = I.smithCost(s.smith);
    var list = sortedInv().map(function (it) {
      var c = I.upgradeCost(it), full = it.lv >= maxLv;
      return '<div class="smith-row">' + itemRow(it) +
        '<button class="btn small" data-up="' + it.id + '"' + (full || s.gold < c.gold || s.stones < c.stones ? " disabled" : "") + ">" +
        (full ? "已達上限 +" + maxLv : "強化 +" + (it.lv + 1) + "<small>🪙" + c.gold + " 💎" + c.stones + "</small>") + "</button></div>";
    }).join("");
    $("#smith").innerHTML = topBar("鐵匠鋪", true) +
      '<div class="smith-head"><div class="anvil">🔨</div><div><h3>鐵匠鋪 Lv.' + s.smith + "</h3><p>強化上限 +" + maxLv + "，每 +1 提升裝備數值 10%。</p>" +
      (canUp ? '<button class="btn" id="btnSmithUp"' + (s.gold < cost ? " disabled" : "") + ">升級鐵匠鋪（🪙 " + cost + "）</button>" : "<p>已是最高等級</p>") +
      "</div></div>" +
      '<p class="hint-line">金幣和鍛造石靠答題賺取。重刷已通關的樓層也能賺，順便複習！</p>' +
      '<div class="items">' + list + "</div>";
    bindNav($("#smith"));
    if (canUp) $("#btnSmithUp").addEventListener("click", function () {
      if (s.gold < cost) return;
      s.gold -= cost; s.smith++; persist(); toast("鐵匠鋪升級到 Lv." + s.smith + "！", "good"); renderSmith();
    });
    $all("[data-up]").forEach(function (b) {
      b.addEventListener("click", function () {
        var it = findItem(b.getAttribute("data-up")), c = I.upgradeCost(it);
        if (s.gold < c.gold || s.stones < c.stones) return;
        s.gold -= c.gold; s.stones -= c.stones; it.lv++;
        persist(); toast("🔨 " + it.name + " 強化到 +" + it.lv + "！", "good"); renderSmith();
      });
    });
    $all("[data-item]", $("#smith")).forEach(function (b) {
      b.addEventListener("click", function () { itemDetail(b.getAttribute("data-item"), renderSmith); });
    });
    show("smith");
  }

  // ───────── 修練 ─────────
  var ABIL = [
    { k: "hp", name: "體力", icon: "❤️", desc: "生命 +10" },
    { k: "atk", name: "力量", icon: "⚔️", desc: "攻擊 +2" },
    { k: "time", name: "專注", icon: "⏱️", desc: "作答時間 +1 秒" }
  ];
  var ABIL_MAX = { hp: 20, atk: 20, time: 10 };
  function abilCost(lv) { return Math.round(40 * Math.pow(lv + 1, 1.4)); }
  function renderTrain() {
    var s = App.save;
    $("#train").innerHTML = topBar("勇者修練", true) + '<p class="hint-line">用金幣提升基礎能力。能力再強，答錯一樣無法攻擊喔！</p>' +
      '<div class="abils">' + ABIL.map(function (a) {
        var lv = s.abil[a.k], c = abilCost(lv), max = lv >= ABIL_MAX[a.k];
        return '<div class="abil"><span class="aicon">' + a.icon + "</span><div><b>" + a.name + " Lv." + lv + "</b><small>每級 " + a.desc + "（上限 " + ABIL_MAX[a.k] + " 級）</small></div>" +
          '<button class="btn small" data-ab="' + a.k + '"' + (max || s.gold < c ? " disabled" : "") + ">" + (max ? "已滿級" : "🪙 " + c) + "</button></div>";
      }).join("") + "</div>";
    bindNav($("#train"));
    $all("[data-ab]").forEach(function (b) {
      b.addEventListener("click", function () {
        var k = b.getAttribute("data-ab"), c = abilCost(s.abil[k]);
        if (s.gold < c || s.abil[k] >= ABIL_MAX[k]) return;
        s.gold -= c; s.abil[k]++; persist(); renderTrain();
      });
    });
    show("train");
  }

  // ───────── 學習紀錄・錯題本 ─────────
  function renderRecord(filter) {
    filter = filter || "weak";
    var L = App.learn, ts = L.totalStats(), html = "";
    for (var d = 0; d < L.dungeonCount(); d++) {
      var s = L.stats(d), nums = L.dungeonNums(d);
      html += '<div class="rec-floor"><span>第 ' + (d + 1) + " 層（題 " + nums[0] + "–" + nums[nums.length - 1] + "）</span>" +
        '<div class="bar sm"><i style="width:' + pct(s.mastery) + '"></i></div><small>熟悉 ' + s.familiar + "/" + s.total + "</small></div>";
    }
    var wl = L.wrongList().filter(function (n) { return filter === "all" || !L.isFamiliar(n); });
    var wrongs = wl.map(function (n) {
      var q = L.byNum[n], st = L.st(n);
      return '<div class="wq"><div class="wq-head"><b>第 ' + n + " 題</b><small>答錯 " + st[3] + " 次・答對 " + st[4] + " 次・" + (L.isFamiliar(n) ? "已熟悉" : "尚未熟悉") + "</small></div>" +
        '<div class="wq-q">' + stemHTML(q) + "</div>" +
        '<div class="wq-a">正解：（' + q.answer + "）" + (q.image ? "" : esc(q.options[q.answer - 1])) + "</div></div>";
    }).join("");
    $("#record").innerHTML = topBar("學習紀錄", true) +
      '<div class="progress-card"><p>全題庫熟悉 <b>' + ts.familiar + "</b> / " + ts.total + " 題・已學 " + ts.introduced + " 題・累計答對 " + App.save.tot.c + " 次、答錯 " + App.save.tot.w + " 次</p>" +
      '<div class="bar"><i style="width:' + pct(ts.mastery) + '"></i></div></div>' +
      '<div class="rec-floors">' + html + "</div>" +
      '<h3 class="sec">📕 錯題本</h3><div class="row"><button class="btn small ' + (filter === "weak" ? "" : "ghost") + '" data-f="weak">尚未熟悉</button><button class="btn small ' + (filter === "all" ? "" : "ghost") + '" data-f="all">全部答錯過的</button></div>' +
      '<div class="wlist">' + (wrongs || '<p class="hint-line">目前沒有' + (filter === "weak" ? "尚未熟悉的" : "") + "錯題，太棒了！</p>") + "</div>";
    bindNav($("#record"));
    $all("[data-f]").forEach(function (b) { b.addEventListener("click", function () { renderRecord(b.getAttribute("data-f")); }); });
    show("record");
  }

  var NAV = { home: renderHome, tower: renderTower, bag: renderBag, smith: renderSmith, train: renderTrain, record: renderRecord };

  // 離開頁面前盡量補傳
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden" && App.sid) Api.flush(App.sid);
  });

  // 聲音開關（全開 → 只有音效 → 靜音）
  function bindSound() {
    var b = $("#sndBtn");
    function paint() { b.textContent = Sound.label(); b.title = Sound.title(); }
    paint();
    b.addEventListener("click", function () { Sound.cycle(); paint(); toast(Sound.title()); });
    document.addEventListener("click", function (e) {
      var t = e.target.closest && e.target.closest(".btn");
      if (t && !t.disabled) Sound.sfx("click");
    });
  }

  document.addEventListener("DOMContentLoaded", function () { bindSound(); renderLogin(); });
})();
