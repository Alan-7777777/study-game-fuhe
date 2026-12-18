/* Q 版卡通 SVG：勇者（隨裝備換外觀）、怪物、寶箱 */
(function () {
  var RC = ["#c9d1d9", "#4c9bff", "#b86bff", "#ffc533"];   // 稀有度主色
  var RD = ["#8b949e", "#1f6feb", "#8a3ffc", "#d99100"];   // 稀有度暗色

  function face(cx, cy, s, mood) {
    s = s || 1;
    var eyeY = cy - 2 * s, dx = 9 * s;
    var eyes;
    if (mood === "angry") {
      eyes = '<path d="M' + (cx - dx - 5 * s) + ' ' + (eyeY - 7 * s) + ' l' + 9 * s + ' ' + 4 * s + '" stroke="#2b2b2b" stroke-width="' + 2.5 * s + '" stroke-linecap="round"/>' +
             '<path d="M' + (cx + dx + 5 * s) + ' ' + (eyeY - 7 * s) + ' l' + (-9 * s) + ' ' + 4 * s + '" stroke="#2b2b2b" stroke-width="' + 2.5 * s + '" stroke-linecap="round"/>';
    } else eyes = "";
    eyes += '<ellipse cx="' + (cx - dx) + '" cy="' + eyeY + '" rx="' + 3.6 * s + '" ry="' + 4.6 * s + '" fill="#2b2b2b"/>' +
            '<ellipse cx="' + (cx + dx) + '" cy="' + eyeY + '" rx="' + 3.6 * s + '" ry="' + 4.6 * s + '" fill="#2b2b2b"/>' +
            '<circle cx="' + (cx - dx + 1.3 * s) + '" cy="' + (eyeY - 1.8 * s) + '" r="' + 1.4 * s + '" fill="#fff"/>' +
            '<circle cx="' + (cx + dx + 1.3 * s) + '" cy="' + (eyeY - 1.8 * s) + '" r="' + 1.4 * s + '" fill="#fff"/>';
    var mouth = mood === "angry"
      ? '<path d="M' + (cx - 5 * s) + ' ' + (cy + 9 * s) + ' q' + 5 * s + ' ' + (-5 * s) + ' ' + 10 * s + ' 0" stroke="#2b2b2b" stroke-width="' + 2 * s + '" fill="none" stroke-linecap="round"/>'
      : mood === "hurt"
      ? '<ellipse cx="' + cx + '" cy="' + (cy + 8 * s) + '" rx="' + 3 * s + '" ry="' + 3.5 * s + '" fill="#2b2b2b"/>'
      : '<path d="M' + (cx - 5 * s) + ' ' + (cy + 6 * s) + ' q' + 5 * s + ' ' + 5 * s + ' ' + 10 * s + ' 0" stroke="#2b2b2b" stroke-width="' + 2 * s + '" fill="none" stroke-linecap="round"/>';
    var cheeks = '<ellipse cx="' + (cx - dx - 5 * s) + '" cy="' + (cy + 5 * s) + '" rx="' + 4 * s + '" ry="' + 2.5 * s + '" fill="#ff8fa3" opacity=".55"/>' +
                 '<ellipse cx="' + (cx + dx + 5 * s) + '" cy="' + (cy + 5 * s) + '" rx="' + 4 * s + '" ry="' + 2.5 * s + '" fill="#ff8fa3" opacity=".55"/>';
    return eyes + mouth + cheeks;
  }

  function weaponSVG(r) {
    if (r == null) return "";
    var g = '<g class="hero-weapon" transform="translate(90 92) rotate(28)">';
    if (r === 0) g += '<rect x="-3" y="-38" width="6" height="36" rx="3" fill="#c48b4a" stroke="#7a4f22" stroke-width="1.5"/>';
    else {
      var blade = ["", "#dfe8f2", "#d9b8ff", "#fff1b8"][r];
      var edge = ["", "#7d8fa3", "#8a3ffc", "#e0a100"][r];
      g += '<path d="M-5 -4 L-5 -40 L0 -50 L5 -40 L5 -4 Z" fill="' + blade + '" stroke="' + edge + '" stroke-width="1.8"/>';
      g += '<line x1="0" y1="-44" x2="0" y2="-8" stroke="' + edge + '" stroke-width="1" opacity=".6"/>';
      if (r >= 2) g += '<path d="M-5 -4 L-5 -40 L0 -50 L5 -40 L5 -4 Z" fill="none" stroke="' + RC[r] + '" stroke-width="5" opacity=".35"/>';
      if (r === 3) g += '<path d="M0 -50 q6 -8 0 -16 q-6 8 0 16" fill="#ff7a00" opacity=".9"><animate attributeName="opacity" values=".9;.4;.9" dur="1s" repeatCount="indefinite"/></path>';
    }
    g += '<rect x="-10" y="-4" width="20" height="5" rx="2.5" fill="' + (r == null ? "#888" : RD[r]) + '"/>';
    g += '<rect x="-2.5" y="1" width="5" height="11" rx="2" fill="#6b4423"/>';
    return g + "</g>";
  }

  function armorSVG(r) {
    // 身體（含護甲）
    var base = r == null ? "#f2c48d" : ["#e8e1d6", "#4c9bff", "#9b5cf6", "#f5b301"][r];
    var dark = r == null ? "#c99560" : ["#b8afa1", "#1f6feb", "#6d28d9", "#c27c00"][r];
    var s = "";
    if (r === 3) s += '<path d="M38 78 Q60 70 82 78 L90 128 Q60 120 30 128 Z" fill="#d7263d" stroke="#9e1b2c" stroke-width="2"/>';
    s += '<rect x="42" y="76" width="36" height="34" rx="12" fill="' + base + '" stroke="' + dark + '" stroke-width="2.5"/>';
    if (r != null && r >= 1) s += '<path d="M60 80 L60 106" stroke="' + dark + '" stroke-width="2" opacity=".5"/>';
    if (r != null && r >= 2) {
      s += '<ellipse cx="42" cy="80" rx="9" ry="6" fill="' + base + '" stroke="' + dark + '" stroke-width="2"/>';
      s += '<ellipse cx="78" cy="80" rx="9" ry="6" fill="' + base + '" stroke="' + dark + '" stroke-width="2"/>';
      s += '<circle cx="60" cy="90" r="4" fill="' + (r === 3 ? "#ff4d6d" : "#e9d5ff") + '" stroke="' + dark + '" stroke-width="1.5"/>';
    }
    return s;
  }

  function helmetSVG(r) {
    if (r == null) {
      // 頭髮
      return '<path d="M34 50 Q36 22 60 22 Q84 22 86 50 Q80 36 70 38 Q64 30 56 36 Q44 32 34 50 Z" fill="#5b3a29"/>';
    }
    var c = RC[r], d = RD[r], s = "";
    if (r === 0) s += '<path d="M33 48 Q35 20 60 20 Q85 20 87 48 Q60 40 33 48 Z" fill="#b07a45" stroke="#7a4f22" stroke-width="2"/>';
    else {
      s += '<path d="M32 50 Q33 16 60 16 Q87 16 88 50 L84 50 Q60 42 36 50 Z" fill="' + c + '" stroke="' + d + '" stroke-width="2.5"/>';
      s += '<rect x="56" y="16" width="8" height="30" rx="3" fill="' + d + '" opacity=".35"/>';
      if (r === 2) s += '<path d="M36 30 L24 14 L40 24 Z M84 30 L96 14 L80 24 Z" fill="#e9d5ff" stroke="' + d + '" stroke-width="1.5"/>';
      if (r === 3) s += '<path d="M40 20 L44 4 L52 16 L60 0 L68 16 L76 4 L80 20 Z" fill="#ffd84d" stroke="#c27c00" stroke-width="2"/><circle cx="60" cy="10" r="3" fill="#ff4d6d"/>';
    }
    return s;
  }

  function petSVG(r) {
    if (r == null) return "";
    var g = '<g class="hero-pet" transform="translate(6 100)">';
    if (r === 0) g += '<ellipse cx="14" cy="18" rx="13" ry="12" fill="#ffe066" stroke="#d4a500" stroke-width="1.5"/><path d="M25 17 l6 2 l-6 2z" fill="#ff922b"/>' + face(14, 15, 0.38);
    else if (r === 1) g += '<path d="M2 28 Q2 4 14 4 Q26 4 26 28 Z" fill="#74c0fc" stroke="#1c7ed6" stroke-width="1.5"/>' + face(14, 17, 0.38);
    else if (r === 2) g += '<path d="M3 10 L6 0 L12 7 L18 7 L24 0 L26 10 Q30 30 14 30 Q-2 30 3 10 Z" fill="#b197fc" stroke="#7048e8" stroke-width="1.5"/>' + face(14, 16, 0.38);
    else g += '<path d="M2 22 Q0 6 14 6 Q28 6 26 22 Q26 30 14 30 Q2 30 2 22 Z" fill="#ffd43b" stroke="#e67700" stroke-width="1.5"/><path d="M6 8 L4 0 L10 6 Z M22 8 L24 0 L18 6 Z" fill="#ff922b"/><path d="M-2 18 q-8 -10 2 -12 M30 18 q8 -10 -2 -12" stroke="#e67700" stroke-width="2" fill="none"/>' + face(14, 18, 0.38);
    g += '<animateTransform attributeName="transform" type="translate" values="6 100;6 96;6 100" dur="1.6s" repeatCount="indefinite"/>';
    return g + "</g>";
  }

  // 勇者：eq = {weapon: r|null, armor, helmet, pet}
  function hero(eq, mood) {
    eq = eq || {};
    var aura = eq.weapon === 3 || eq.armor === 3 || eq.helmet === 3
      ? '<ellipse cx="60" cy="80" rx="52" ry="62" fill="url(#gAura)" opacity=".6"><animate attributeName="opacity" values=".35;.7;.35" dur="2s" repeatCount="indefinite"/></ellipse>' : "";
    return '<svg viewBox="0 0 120 140" class="hero-svg" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><radialGradient id="gAura"><stop offset="0" stop-color="#fff3b0"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></radialGradient></defs>' +
      aura +
      '<ellipse cx="60" cy="134" rx="30" ry="5" fill="#000" opacity=".15"/>' +
      '<rect x="47" y="106" width="10" height="22" rx="5" fill="#5c4033"/><rect x="63" y="106" width="10" height="22" rx="5" fill="#5c4033"/>' +
      armorSVG(eq.armor) +
      '<circle cx="40" cy="92" r="7" fill="#ffd8b1" stroke="#e0a875" stroke-width="1.5"/>' +
      '<circle cx="88" cy="88" r="7" fill="#ffd8b1" stroke="#e0a875" stroke-width="1.5"/>' +
      '<circle cx="60" cy="50" r="28" fill="#ffe0bd" stroke="#e0a875" stroke-width="2"/>' +
      face(60, 54, 1, mood) +
      helmetSVG(eq.helmet) +
      weaponSVG(eq.weapon) +
      petSVG(eq.pet) +
      "</svg>";
  }

  // 怪物造型依職群主題變化
  var THEMES = {
    "01114": ["gear", "nut", "blob", "bolt"],
    "04114": ["pudding", "cup", "onigiri", "donut"]
  };
  var PALETTE = ["#7bd88f", "#ffa94d", "#74c0fc", "#f783ac", "#b197fc", "#ffd43b", "#63e6be", "#ff8787"];

  function monsterBody(shape, c, d) {
    switch (shape) {
      case "gear":
        var teeth = "";
        for (var k = 0; k < 8; k++) teeth += '<rect x="54" y="8" width="12" height="18" rx="3" fill="' + c + '" stroke="' + d + '" stroke-width="2" transform="rotate(' + k * 45 + ' 60 64)"/>';
        return teeth + '<circle cx="60" cy="64" r="40" fill="' + c + '" stroke="' + d + '" stroke-width="3"/>';
      case "nut":
        return '<polygon points="60,18 100,41 100,87 60,110 20,87 20,41" fill="' + c + '" stroke="' + d + '" stroke-width="3" stroke-linejoin="round"/>';
      case "bolt":
        return '<rect x="40" y="86" width="40" height="30" rx="6" fill="' + d + '" opacity=".7"/><rect x="18" y="24" width="84" height="70" rx="20" fill="' + c + '" stroke="' + d + '" stroke-width="3"/>';
      case "pudding":
        return '<path d="M24 108 L34 40 Q60 30 86 40 L96 108 Z" fill="#ffd27a" stroke="#d99100" stroke-width="3"/><path d="M33 46 Q60 22 87 46 Q80 56 72 48 Q64 58 56 48 Q48 58 40 48 Q36 54 33 46Z" fill="#8b4513"/>';
      case "cup":
        return '<path d="M96 56 q22 4 6 30" stroke="' + d + '" stroke-width="7" fill="none"/><path d="M20 36 L100 36 L92 108 Q60 116 28 108 Z" fill="' + c + '" stroke="' + d + '" stroke-width="3"/><path d="M48 28 q-6 -10 0 -18 M66 28 q-6 -10 0 -18" stroke="#adb5bd" stroke-width="3" fill="none"/>';
      case "onigiri":
        return '<path d="M60 16 Q100 70 98 96 Q96 112 60 112 Q24 112 22 96 Q20 70 60 16Z" fill="#fff" stroke="#adb5bd" stroke-width="3"/><rect x="38" y="86" width="44" height="26" rx="4" fill="#2b2b2b"/>';
      case "donut":
        return '<circle cx="60" cy="66" r="46" fill="#e8a76b" stroke="#b5703a" stroke-width="3"/><path d="M18 60 Q24 24 60 22 Q96 24 102 60 Q90 70 78 60 Q66 72 54 60 Q40 72 30 60 Q22 68 18 60Z" fill="' + c + '"/>';
      default:
        return '<path d="M14 108 Q10 30 60 24 Q110 30 106 108 Z" fill="' + c + '" stroke="' + d + '" stroke-width="3"/><ellipse cx="44" cy="44" rx="10" ry="6" fill="#fff" opacity=".45"/>';
    }
  }

  function shade(hex) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, (n >> 16) - 60), g = Math.max(0, ((n >> 8) & 255) - 60), b = Math.max(0, (n & 255) - 60);
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  // kind: practice/new/revenge/review；boss: 是否為 Boss
  function monster(bankId, seed, kind, boss, mood) {
    var shapes = THEMES[bankId] || ["blob", "gear", "pudding", "nut"];
    var shape = kind === "golden" ? "blob" : shapes[seed % shapes.length];
    var c = kind === "golden" ? "#ffd43b" : kind === "revenge" ? "#ff6b6b" : kind === "review" ? "#a5b4c3" : PALETTE[seed % PALETTE.length];
    if (boss) c = PALETTE[(seed + 3) % PALETTE.length];
    var d = shade(c);
    var aura = "";
    if (kind === "golden") aura = '<g fill="#fff3bf">' + [[10, 20], [108, 30], [18, 90], [104, 96], [60, -2]].map(function (p, i) {
      return '<path d="M' + p[0] + ' ' + (p[1] - 8) + ' L' + (p[0] + 3) + ' ' + (p[1] - 2) + ' L' + (p[0] + 9) + ' ' + p[1] + ' L' + (p[0] + 3) + ' ' + (p[1] + 2) + ' L' + p[0] + ' ' + (p[1] + 8) + ' L' + (p[0] - 3) + ' ' + (p[1] + 2) + ' L' + (p[0] - 9) + ' ' + p[1] + ' L' + (p[0] - 3) + ' ' + (p[1] - 2) + 'Z"><animate attributeName="opacity" values="1;.2;1" dur="' + (0.6 + i * 0.15) + 's" repeatCount="indefinite"/></path>';
    }).join("") + "</g>";
    if (kind === "revenge") aura = '<ellipse cx="60" cy="68" rx="58" ry="56" fill="#ff0000" opacity=".18"><animate attributeName="rx" values="54;60;54" dur=".8s" repeatCount="indefinite"/></ellipse>';
    var crown = boss ? '<path d="M38 26 L42 4 L52 18 L60 0 L68 18 L78 4 L82 26 Z" fill="#ffd43b" stroke="#e67700" stroke-width="2.5"/><circle cx="60" cy="12" r="3.5" fill="#e03131"/>' : "";
    var faceY = shape === "onigiri" ? 70 : shape === "bolt" ? 58 : 68;
    return '<svg viewBox="-4 -6 128 132" class="monster-svg' + (boss ? " boss" : "") + '" xmlns="http://www.w3.org/2000/svg">' +
      aura + '<ellipse cx="60" cy="118" rx="40" ry="6" fill="#000" opacity=".15"/>' +
      monsterBody(shape, c, d) + face(60, faceY, 1.15, mood || (boss || kind === "revenge" ? "angry" : null)) + crown + "</svg>";
  }

  function chest(r) {
    var c = r == null ? "#c48b4a" : RC[r], d = r == null ? "#7a4f22" : RD[r];
    return '<svg viewBox="0 0 120 100" class="chest-svg" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="14" y="44" width="92" height="50" rx="8" fill="' + c + '" stroke="' + d + '" stroke-width="3"/>' +
      '<path class="chest-lid" d="M14 46 Q14 14 60 14 Q106 14 106 46 Z" fill="' + c + '" stroke="' + d + '" stroke-width="3"/>' +
      '<rect x="52" y="38" width="16" height="20" rx="3" fill="#ffd43b" stroke="#e67700" stroke-width="2"/>' +
      '<rect x="14" y="58" width="92" height="6" fill="' + d + '" opacity=".4"/></svg>';
  }

  function itemIcon(it) {
    var eq = {}; eq[it.slot] = it.r;
    if (it.slot === "weapon") return '<svg viewBox="72 40 52 70" class="item-svg">' + weaponSVG(it.r) + "</svg>";
    if (it.slot === "pet") return '<svg viewBox="0 96 40 40" class="item-svg">' + petSVG(it.r) + "</svg>";
    if (it.slot === "helmet") return '<svg viewBox="20 -4 80 60" class="item-svg">' + helmetSVG(it.r) + "</svg>";
    return '<svg viewBox="26 66 68 52" class="item-svg">' + armorSVG(it.r) + "</svg>";
  }

  window.Art = { hero: hero, monster: monster, chest: chest, itemIcon: itemIcon, RC: RC };
})();
