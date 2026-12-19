/* 熟練度與出題排程（熟練度分批推進＋復仇怪＋間隔複習）
 *
 * 每題狀態 q[num] = [b, s, n, w, c, d, r, i]
 *   b 熟練等級 0–5（答對 +1，答錯歸 0；b >= FAMILIAR_STREAK 視為「熟悉」）
 *   s 目前連續答對次數   n 出現次數   w 累計答錯   c 累計答對
 *   d 下次到期的答題序號（turn）     r 1 = 待復仇（答錯後要重考）
 *   i 1 = 已開放（已進入練習池）
 */
(function () {
  var C = window.GAME_CONFIG;
  var B = 0, S = 1, N = 2, W = 3, CC = 4, D = 5, R = 6, I = 7;

  function Learn(bank, save) {
    this.bank = bank;
    this.save = save;
    if (!save.q) save.q = {};
    if (!save.turn) save.turn = 0;
    this.byNum = {};
    for (var k = 0; k < bank.questions.length; k++) this.byNum[bank.questions[k].num] = bank.questions[k];
    this.recent = [];
  }

  Learn.prototype.dungeonCount = function () {
    return Math.ceil(this.bank.questions.length / C.DUNGEON_SIZE);
  };
  Learn.prototype.dungeonNums = function (d) {
    var qs = this.bank.questions.slice(d * C.DUNGEON_SIZE, (d + 1) * C.DUNGEON_SIZE);
    return qs.map(function (q) { return q.num; });
  };
  Learn.prototype.dungeonOf = function (num) {
    for (var d = 0; d < this.dungeonCount(); d++) if (this.dungeonNums(d).indexOf(num) >= 0) return d;
    return 0;
  };
  Learn.prototype.st = function (num) { return this.save.q[num]; };
  Learn.prototype.isFamiliar = function (num) {
    var s = this.st(num);
    return !!s && s[B] >= C.FAMILIAR_STREAK;
  };
  Learn.prototype.level = function (num) { var s = this.st(num); return s ? s[B] : -1; };

  Learn.prototype.stats = function (d) {
    var nums = this.dungeonNums(d), self = this;
    var introduced = 0, familiar = 0, mastered = 0;
    nums.forEach(function (n) {
      var s = self.st(n);
      if (s && s[I]) introduced++;
      if (s && s[B] >= C.FAMILIAR_STREAK) familiar++;
      if (s && s[B] >= 4) mastered++;
    });
    return { total: nums.length, introduced: introduced, familiar: familiar, mastered: mastered,
             mastery: nums.length ? familiar / nums.length : 0 };
  };
  Learn.prototype.totalStats = function () {
    var fam = 0, intro = 0, self = this, total = this.bank.questions.length;
    this.bank.questions.forEach(function (q) {
      var s = self.st(q.num);
      if (s && s[I]) intro++;
      if (s && s[B] >= C.FAMILIAR_STREAK) fam++;
    });
    return { total: total, introduced: intro, familiar: fam, mastery: total ? fam / total : 0 };
  };
  Learn.prototype.bossBeaten = function (d) {
    return !!(this.save.dun && this.save.dun[d] && this.save.dun[d].boss);
  };
  Learn.prototype.isUnlocked = function (d) {
    if (d === 0) return true;
    var prev = this.stats(d - 1);
    // 上一層：打倒過 Boss、全部題目都已開放、熟悉比例達標
    return this.bossBeaten(d - 1) && prev.introduced >= prev.total && prev.mastery >= C.UNLOCK_MASTERY;
  };
  Learn.prototype.highestUnlocked = function () {
    var h = 0;
    for (var d = 0; d < this.dungeonCount(); d++) if (this.isUnlocked(d)) h = d;
    return h;
  };

  // 練習池：已開放但還不熟悉的題目
  Learn.prototype.pool = function (d) {
    var self = this;
    return this.dungeonNums(d).filter(function (n) {
      var s = self.st(n);
      return s && s[I] && s[B] < C.FAMILIAR_STREAK;
    });
  };
  // 練習池清空時開放下一批新題
  Learn.prototype.introduceBatch = function (d) {
    var self = this, added = [];
    var nums = this.dungeonNums(d).filter(function (n) { var s = self.st(n); return !(s && s[I]); });
    var size = C.BATCH_SIZES ? C.BATCH_SIZES[window.World ? World.regionOf(d, this.dungeonCount()) : 0] || C.BATCH_SIZE : C.BATCH_SIZE;
    nums.slice(0, size).forEach(function (n) {
      self.save.q[n] = [0, 0, 0, 0, 0, self.save.turn, 0, 1];
      added.push(n);
    });
    return added;
  };

  function rand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

  /* 為下一隻怪物選題。回傳 { num, kind }，kind：
   *  new 新題（先秀情報卡）/ revenge 復仇怪 / review 老對手（舊層複習）/ practice 練習 */
  Learn.prototype.pick = function (d, opts) {
    opts = opts || {};
    var self = this, turn = this.save.turn, recent = this.recent;
    var notRecent = function (n) { return recent.indexOf(n) < 0; };
    var allIntro = Object.keys(this.save.q).map(Number).filter(function (n) {
      return self.byNum[n] && self.save.q[n][I];
    });

    // 1. 到期的復仇題（任何一層）
    var rev = allIntro.filter(function (n) { var s = self.st(n); return s[R] && s[D] <= turn && notRecent(n); });
    if (rev.length) { rev.sort(function (a, b) { return self.st(a)[D] - self.st(b)[D]; }); return { num: rev[0], kind: "revenge" }; }

    var inD = this.dungeonNums(d);
    var poolD = this.pool(d);

    // 2. Boss：從本層已開放的題目中挑，偏重較不熟的
    if (opts.boss) {
      var intro = inD.filter(function (n) { var s = self.st(n); return s && s[I] && notRecent(n); });
      if (!intro.length) intro = inD.filter(function (n) { var s = self.st(n); return s && s[I]; });
      if (intro.length) {
        intro.sort(function (a, b) {
          var sa = self.st(a), sb = self.st(b);
          return (sa[B] - sb[B]) || (sa[D] - sb[D]) || (Math.random() - 0.5);
        });
        var top = intro.slice(0, Math.max(3, Math.ceil(intro.length / 2)));
        return { num: top[rand(0, top.length - 1)], kind: "practice" };
      }
    }

    // 3. 其他層到期題（老對手）：含已熟悉題的間隔複習，以及上一層還沒練熟的題目
    if (Math.random() < C.OLD_REVIEW_RATIO) {
      var old = allIntro.filter(function (n) {
        var s = self.st(n);
        return inD.indexOf(n) < 0 && s[D] <= turn && notRecent(n);
      });
      if (old.length) { old.sort(function (a, b) { return self.st(a)[D] - self.st(b)[D]; }); return { num: old[0], kind: "review" }; }
    }

    // 4. 練習池清空 → 開放新一批
    if (!poolD.length) {
      var added = this.introduceBatch(d);
      if (added.length) return { num: added[0], kind: "new" };
    }
    // 4b. 練習池裡還沒見過的新題
    var unseen = poolD.filter(function (n) { return self.st(n)[N] === 0; });
    // 5. 練習池到期題
    var duePool = poolD.filter(function (n) { return self.st(n)[D] <= turn && self.st(n)[N] > 0 && notRecent(n); });
    if (duePool.length) { duePool.sort(function (a, b) { return self.st(a)[D] - self.st(b)[D]; }); return { num: duePool[0], kind: "practice" }; }
    if (unseen.length) return { num: unseen[0], kind: "new" };
    // 6. 練習池中最久沒出現的（避免連續重複）
    var rest = poolD.filter(notRecent);
    if (rest.length) { rest.sort(function (a, b) { return self.st(a)[D] - self.st(b)[D]; }); return { num: rest[0], kind: "practice" }; }
    // 7. 本層已熟悉題目中最該複習的
    var fam = inD.filter(function (n) { var s = self.st(n); return s && s[I] && notRecent(n); });
    if (fam.length) { fam.sort(function (a, b) { return self.st(a)[D] - self.st(b)[D]; }); return { num: fam[0], kind: fam.length && self.st(fam[0])[B] >= C.FAMILIAR_STREAK ? "review" : "practice" }; }
    // 8. 都沒有：任選本層題目
    var any = poolD.length ? poolD : inD;
    return { num: any[rand(0, any.length - 1)], kind: "practice" };
  };

  /* 複習大魔王：從指定題號（整個區域）中已開放的題目出題。
   * 到期的復仇題優先，其次挑「較不熟、答錯較多、最久沒考」的前半段隨機出。 */
  Learn.prototype.pickReview = function (nums) {
    var self = this, turn = this.save.turn, recent = this.recent;
    var intro = nums.filter(function (n) { var s = self.st(n); return s && s[I]; });
    if (!intro.length) intro = nums.slice();
    var cand = intro.filter(function (n) { return recent.indexOf(n) < 0; });
    if (!cand.length) cand = intro;
    var rev = cand.filter(function (n) { var s = self.st(n); return s && s[R] && s[D] <= turn; });
    if (rev.length) return { num: rev[0], kind: "revenge" };
    var score = function (n) { var s = self.st(n); return s ? s[B] * 10 - s[W] * 3 + (s[D] - turn) / 50 : -99; };
    cand.sort(function (a, b) { return score(a) - score(b); });
    var top = cand.slice(0, Math.max(5, Math.ceil(cand.length / 2)));
    return { num: top[rand(0, top.length - 1)], kind: "review" };
  };

  /* 記錄作答結果。intro=true 表示剛看過情報卡的第一次作答：不計入熟練度。 */
  Learn.prototype.record = function (num, correct, intro) {
    var s = this.save.q[num];
    if (!s) { s = this.save.q[num] = [0, 0, 0, 0, 0, this.save.turn, 0, 1]; }
    this.save.turn++;
    var turn = this.save.turn;
    s[N]++;
    this.recent.push(num);
    if (this.recent.length > 2) this.recent.shift();
    var wasRevenge = !!s[R];
    if (intro) {
      // 看過答案後的第一次作答只算「見過」，隔兩題再正式考
      s[D] = turn + 2;
      return { wasRevenge: false, familiarNow: false, levelUp: false };
    }
    var before = s[B];
    if (correct) {
      s[CC]++; s[S]++; s[B] = Math.min(5, s[B] + 1); s[R] = 0;
      s[D] = turn + C.REVIEW_INTERVALS[s[B]];
    } else {
      s[W]++; s[S] = 0; s[B] = 0; s[R] = 1;
      s[D] = turn + rand(C.REVENGE_DELAY[0], C.REVENGE_DELAY[1]);
    }
    return {
      wasRevenge: wasRevenge,
      familiarNow: before < C.FAMILIAR_STREAK && s[B] >= C.FAMILIAR_STREAK,
      levelUp: s[B] > before
    };
  };

  Learn.prototype.wrongList = function () {
    var self = this;
    return Object.keys(this.save.q).map(Number).filter(function (n) {
      return self.byNum[n] && self.save.q[n][W] > 0;
    }).sort(function (a, b) {
      var sa = self.st(a), sb = self.st(b);
      return (sa[B] - sb[B]) || (sb[W] - sa[W]) || (a - b);
    });
  };

  window.Learn = Learn;
})();
