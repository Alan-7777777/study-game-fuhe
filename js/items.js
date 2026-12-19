/* 裝備：稀有度、數值、答題輔助效果、強化與寶箱 */
(function () {
  var RARITY = [
    { key: "white", name: "普通", color: "#9aa3ad", weight: 55 },
    { key: "blue", name: "稀有", color: "#3b8cff", weight: 30 },
    { key: "purple", name: "史詩", color: "#a855f7", weight: 12 },
    { key: "gold", name: "傳說", color: "#f5b301", weight: 3 }
  ];
  var SLOTS = {
    weapon: { name: "武器", icon: "⚔️" },
    armor: { name: "防具", icon: "🛡️" },
    helmet: { name: "頭盔", icon: "⛑️" },
    pet: { name: "寵物", icon: "🐾" }
  };
  var NAMES = {
    weapon: [["木劍", "練習短劍", "竹刀"], ["鋼鐵長劍", "蒼藍之刃", "騎士劍"], ["紫晶魔劍", "幻影之刃", "星辰劍"], ["炎龍聖劍", "黃金王者之劍", "破曉神劍"]],
    armor: [["布衣", "皮背心", "新手外套"], ["鎖子甲", "蒼藍胸甲", "守衛鎧甲"], ["紫晶戰甲", "魔紋鎧", "星辰鎧甲"], ["黃金聖鎧", "龍鱗戰袍", "不滅之鎧"]],
    helmet: [["皮帽", "布頭巾", "新手帽"], ["鋼盔", "蒼藍眼鏡", "學者頭帶"], ["紫晶頭盔", "智者眼鏡", "星辰頭冠"], ["黃金王冠", "賢者之冠", "全知眼鏡"]],
    pet: [["小雞", "小白兔", "毛毛球"], ["藍色史萊姆", "機靈松鼠", "水滴精靈"], ["紫貓", "星光狐", "魔法貓頭鷹"], ["黃金小龍", "鳳凰雛鳥", "幸運麒麟"]]
  };
  var MULT = [1, 1.6, 2.4, 3.5];

  function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  function make(slot, r) {
    var names = NAMES[slot][r];
    return { id: uid(), slot: slot, r: r, lv: 0, name: names[rint(0, names.length - 1)], roll: rint(0, 2) };
  }

  // 裝備數值（含強化加成）。效果只輔助作答，答錯一律無法攻擊。
  function stats(it) {
    if (!it) return {};
    var r = it.r, up = 1 + 0.1 * it.lv, m = MULT[r];
    var s = {};
    if (it.slot === "weapon") {
      s.atk = Math.round((3 + it.roll) * m * up);
      s.crit = [0, 0.04, 0.08, 0.12][r];
      if (r === 3) s.comboPlus = 1;
    } else if (it.slot === "armor") {
      s.hp = Math.round((15 + it.roll * 4) * m * up);
      s.shield = [0, 0, 1, 1][r];
      if (r === 3) s.regen = 5;
    } else if (it.slot === "helmet") {
      s.time = Math.round([2, 3, 5, 7][r] + it.lv * 0.5);
      s.fifty = [0, 1, 1, 2][r];
    } else if (it.slot === "pet") {
      s.gold = Math.round([5, 10, 20, 30][r] * up) / 100;
      s.luck = [0, 0.05, 0.1, 0.2][r];
      s.hint = [0, 0, 1, 2][r];
    }
    return s;
  }

  function describe(it) {
    var s = stats(it), out = [];
    if (s.atk) out.push("攻擊 +" + s.atk);
    if (s.crit) out.push("暴擊率 +" + Math.round(s.crit * 100) + "%（答對造成 2 倍傷害）");
    if (s.comboPlus) out.push("答對時連擊數額外 +1");
    if (s.hp) out.push("生命 +" + s.hp);
    if (s.shield) out.push("護盾：每關免費抵擋 " + s.shield + " 次答錯");
    if (s.regen) out.push("每打倒一隻怪回復 " + s.regen + " 生命");
    if (s.time) out.push("作答時間 +" + s.time + " 秒");
    if (s.fifty) out.push("技能「刪去錯誤選項」每關 " + s.fifty + " 次");
    if (s.gold) out.push("金幣 +" + Math.round(s.gold * 100) + "%（連擊越高加成越多）");
    if (s.luck) out.push("寶箱稀有度提升 " + Math.round(s.luck * 100) + "%");
    if (s.hint) out.push("技能「首字提示」每關 " + s.hint + " 次");
    return out;
  }

  // 寶箱：稀有度抽選（含保底：10 箱內必出史詩以上、30 箱內必出傳說）
  function rollChest(save, luck, minR) {
    save.pity = save.pity || { p: 0, g: 0 };
    var w = RARITY.map(function (x) { return x.weight; });
    w[2] *= 1 + luck * 2; w[3] *= 1 + luck * 3;
    var total = w.reduce(function (a, b) { return a + b; }, 0);
    var x = Math.random() * total, r = 0;
    for (var i = 0; i < 4; i++) { if (x < w[i]) { r = i; break; } x -= w[i]; }
    if (save.pity.g >= 29) r = 3;
    else if (save.pity.p >= 9 && r < 2) r = 2;
    if (minR && r < minR) r = minR;
    save.pity.p = r >= 2 ? 0 : save.pity.p + 1;
    save.pity.g = r === 3 ? 0 : save.pity.g + 1;
    var slots = Object.keys(SLOTS);
    return make(slots[rint(0, slots.length - 1)], r);
  }

  function maxLevel(smithLv) { return 1 + smithLv * 2; }
  function upgradeCost(it) { return { gold: 20 * (it.lv + 1) * (it.r + 1), stones: it.lv + 1 }; }
  function salvageValue(it) { return [1, 2, 4, 8][it.r] + it.lv; }
  function smithCost(smithLv) { return 150 * smithLv; }

  window.Items = {
    RARITY: RARITY, SLOTS: SLOTS, make: make, stats: stats, describe: describe, rollChest: rollChest,
    maxLevel: maxLevel, upgradeCost: upgradeCost, salvageValue: salvageValue, smithCost: smithCost, SMITH_MAX: 5
  };
})();
