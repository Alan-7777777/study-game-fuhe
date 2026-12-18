/* 世界觀：職群地圖分區、美術圖檔（有圖用圖，沒圖用程式繪製的臨時版） */
(function () {
  // 每個職群 3 個區域。樓層依比例分配：前 30% / 中 40% / 後 30%（10 層 → 1–3、4–7、8–10）
  // pos：臨時 SVG 地圖上的節點位置；img：Gemini 地圖圖上的節點位置（百分比，左上為 0,0）
  var THEMES = {
    "01114": {
      regions: [
        { name: "齒輪前哨", icon: "⚙️", color: "#2bb3a3", pos: [20, 74], img: [24, 64] },
        { name: "鍛造要塞", icon: "🔥", color: "#f76707", pos: [50, 47], img: [50, 64] },
        { name: "星鐵王城", icon: "🏰", color: "#4263eb", pos: [80, 21], img: [78, 44] }
      ]
    },
    "04114": {
      regions: [
        { name: "港口市集", icon: "🐟", color: "#1c7ed6", pos: [20, 74], img: [26, 60] },
        { name: "星光大飯店", icon: "🍽️", color: "#ae3ec9", pos: [50, 47], img: [38, 40] },
        { name: "美食王宮", icon: "👑", color: "#f59f00", pos: [80, 21], img: [86, 52] }
      ]
    },
    _default: {
      regions: [
        { name: "新手草原", icon: "🌱", color: "#37b24d", pos: [20, 74] },
        { name: "試煉峽谷", icon: "⛰️", color: "#f76707", pos: [50, 47] },
        { name: "王者之城", icon: "🏰", color: "#4263eb", pos: [80, 21] }
      ]
    }
  };

  function theme(bankId) { return THEMES[bankId] || THEMES._default; }

  function regionRanges(n) {
    var a = Math.max(1, Math.round(n * 0.3)), b = Math.max(a + 1, Math.round(n * 0.7));
    if (n < 3) return [[0, n - 1], [n, n - 1], [n, n - 1]];
    return [[0, a - 1], [a, b - 1], [b, n - 1]];
  }
  function regionOf(d, n) {
    var rr = regionRanges(n);
    for (var i = 0; i < 3; i++) if (d >= rr[i][0] && d <= rr[i][1]) return i;
    return 2;
  }

  // 圖檔：assets/manifest.js 列出實際存在的檔名，沒列的就用程式畫的臨時版
  function asset(name) {
    var list = window.ASSET_FILES || [];
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (f === name + ".webp" || f === name + ".jpg" || f === name + ".png") return "assets/" + f;
    }
    return null;
  }

  // ───── 臨時美術（SVG） ─────
  function cloud(x, y, s) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')" fill="#fff" opacity=".9">' +
      '<ellipse cx="0" cy="0" rx="60" ry="26"/><ellipse cx="-40" cy="8" rx="38" ry="20"/><ellipse cx="44" cy="8" rx="42" ry="20"/><ellipse cx="6" cy="-18" rx="36" ry="24"/></g>';
  }
  function tree(x, y, s) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')"><rect x="-5" y="0" width="10" height="22" fill="#8d5a2b"/>' +
      '<path d="M0 -60 L28 -10 L14 -10 L34 18 L-34 18 L-14 -10 L-28 -10Z" fill="#2f9e44"/><path d="M0 -60 L28 -10 L14 -10 L0 -24Z" fill="#40c057"/></g>';
  }

  function landmark(bankId, i, x, y, color) {
    var g = '<g transform="translate(' + x + " " + y + ')">';
    var food = bankId === "04114";
    if (i === 0) {
      g += food
        ? '<rect x="-90" y="-50" width="180" height="70" rx="10" fill="#fff4e6" stroke="#d9480f" stroke-width="4"/>' +
          '<path d="M-100 -50 L100 -50 L90 -90 L-90 -90Z" fill="' + color + '"/><path d="M-60 -50 L-50 -90 M-20 -50 L-15 -90 M20 -50 L15 -90 M60 -50 L50 -90" stroke="#fff" stroke-width="10"/>' +
          '<circle cx="-50" cy="-15" r="14" fill="#ff922b"/><circle cx="-20" cy="-15" r="14" fill="#ffd43b"/><circle cx="10" cy="-15" r="14" fill="#ff6b6b"/><circle cx="45" cy="-12" r="16" fill="#69db7c"/>'
        : '<rect x="-80" y="-60" width="160" height="80" rx="8" fill="#e9c46a" stroke="#8d5a2b" stroke-width="4"/>' +
          '<path d="M-95 -60 L0 -120 L95 -60Z" fill="' + color + '" stroke="#0b7285" stroke-width="4"/>' +
          '<g transform="translate(95 -30)"><circle r="40" fill="none" stroke="#b08968" stroke-width="12" stroke-dasharray="14 8"/><circle r="12" fill="#b08968"/></g>' +
          '<rect x="-20" y="-20" width="40" height="40" rx="6" fill="#7a4f22"/>';
    } else if (i === 1) {
      g += food
        ? '<rect x="-110" y="-120" width="220" height="140" rx="12" fill="#f8f0fc" stroke="' + color + '" stroke-width="5"/>' +
          '<path d="M-60 -120 Q0 -200 60 -120Z" fill="' + color + '"/><circle cx="0" cy="-185" r="10" fill="#ffd43b"/>' +
          '<g fill="#d0bfff">' + [-80, -40, 0, 40, 80].map(function (x) { return '<rect x="' + (x - 12) + '" y="-90" width="24" height="34" rx="12"/>'; }).join("") + "</g>" +
          '<rect x="-24" y="-30" width="48" height="50" rx="24" fill="#862e9c"/>'
        : '<path d="M-150 30 L-40 -150 L40 -150 L150 30Z" fill="#6b4f3a" stroke="#3b2a1f" stroke-width="5"/>' +
          '<path d="M-40 -150 Q0 -120 40 -150 L20 -60 Q0 -40 -20 -60Z" fill="#ff922b"/><path d="M-14 -150 Q0 -190 14 -150" fill="#ffd43b"/>' +
          '<rect x="-80" y="-40" width="160" height="70" rx="6" fill="#495057" stroke="#212529" stroke-width="4"/>' +
          '<path d="M-30 30 L-30 -10 Q0 -40 30 -10 L30 30Z" fill="#ff6b00"/><rect x="60" y="-110" width="22" height="80" fill="#495057"/>' +
          '<ellipse cx="71" cy="-125" rx="26" ry="14" fill="#dee2e6" opacity=".9"/>';
    } else {
      g += '<rect x="-120" y="-110" width="240" height="130" fill="#f8f9fa" stroke="' + color + '" stroke-width="5"/>' +
        [-120, -60, 60, 120].map(function (x) {
          return '<rect x="' + (x - 20) + '" y="-170" width="40" height="190" fill="#fff" stroke="' + color + '" stroke-width="4"/>' +
            '<path d="M' + (x - 26) + ' -170 L' + x + ' -220 L' + (x + 26) + ' -170Z" fill="' + color + '"/>';
        }).join("") +
        '<rect x="-30" y="-200" width="60" height="220" fill="#fff" stroke="' + color + '" stroke-width="4"/>' +
        '<path d="M-38 -200 L0 -270 L38 -200Z" fill="' + color + '"/>' +
        (food ? '<path d="M-26 -290 Q-40 -330 0 -330 Q40 -330 26 -290Z" fill="#fff" stroke="#adb5bd" stroke-width="3"/>'
              : '<path d="M0 -330 L8 -305 L34 -305 L13 -290 L21 -265 L0 -280 L-21 -265 L-13 -290 L-34 -305 L-8 -305Z" fill="#ffd43b" stroke="#e67700" stroke-width="3"/>') +
        '<path d="M-28 20 L-28 -30 Q0 -60 28 -30 L28 20Z" fill="' + color + '" opacity=".8"/>';
    }
    return g + "</g>";
  }

  function mapSVG(bankId) {
    var T = theme(bankId), R = T.regions;
    var P = R.map(function (r) { return [r.pos[0] * 16, r.pos[1] * 9]; });
    var road = "M 60 860 Q " + (P[0][0] - 120) + " " + (P[0][1] + 60) + " " + P[0][0] + " " + P[0][1] +
      " T " + P[1][0] + " " + P[1][1] + " T " + P[2][0] + " " + P[2][1];
    var trees = "";
    var spots = [[80, 520], [150, 600], [620, 760], [700, 690], [980, 760], [1080, 700], [1450, 520], [1520, 600], [380, 380], [300, 300], [1150, 430], [1240, 520], [860, 650], [560, 250]];
    spots.forEach(function (s, i) { trees += tree(s[0], s[1], 0.9 + (i % 3) * 0.2); });
    return '<svg class="map-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="msky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9bd8ff"/><stop offset="1" stop-color="#e3f6ff"/></linearGradient>' +
      '<linearGradient id="mland" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b2f2bb"/><stop offset="1" stop-color="#69db7c"/></linearGradient></defs>' +
      '<rect width="1600" height="900" fill="url(#msky)"/>' +
      '<path d="M0 230 L160 120 L300 210 L460 80 L640 220 L820 100 L1000 210 L1180 60 L1380 200 L1600 110 L1600 300 L0 300Z" fill="#c5d4e8"/>' +
      '<path d="M460 80 L500 110 L430 110Z M1180 60 L1225 95 L1140 95Z M820 100 L855 125 L790 125Z" fill="#fff"/>' +
      cloud(260, 90, 1) + cloud(1000, 60, 0.8) + cloud(1420, 150, 0.9) +
      '<path d="M0 260 Q400 200 800 250 T1600 230 L1600 900 L0 900Z" fill="url(#mland)"/>' +
      '<path d="M1600 420 Q1300 470 1250 600 Q1200 760 1000 820 Q900 860 860 900 L1010 900 Q1100 840 1300 780 Q1450 720 1600 700Z" fill="#74c0fc" opacity=".85"/>' +
      trees +
      '<path d="' + road + '" fill="none" stroke="#c08b4a" stroke-width="46" stroke-linecap="round"/>' +
      '<path d="' + road + '" fill="none" stroke="#ffe066" stroke-width="34" stroke-linecap="round"/>' +
      '<path d="' + road + '" fill="none" stroke="#fff3bf" stroke-width="4" stroke-dasharray="18 22" stroke-linecap="round"/>' +
      R.map(function (r, i) {
        var sc = [0.8, 0.8, 0.55][i];
        return '<g transform="translate(' + (P[i][0] + 70) + " " + (P[i][1] - 60) + ") scale(" + sc + ')">' + landmark(bankId, i, 0, 0, r.color) + "</g>";
      }).join("") +
      "</svg>";
  }

  function titleSVG() {
    var stars = "";
    for (var i = 0; i < 26; i++) stars += '<circle cx="' + ((i * 137) % 1600) + '" cy="' + ((i * 71) % 300 + 20) + '" r="' + (2 + (i % 3)) + '" fill="#fff" opacity=".7"><animate attributeName="opacity" values=".2;.9;.2" dur="' + (2 + (i % 4)) + 's" repeatCount="indefinite"/></circle>';
    return '<svg class="title-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="tsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5f3dc4"/><stop offset=".45" stop-color="#f783ac"/><stop offset=".75" stop-color="#ffc078"/><stop offset="1" stop-color="#ffe8a3"/></linearGradient>' +
      '<radialGradient id="tsun"><stop offset="0" stop-color="#fff9db"/><stop offset="1" stop-color="#ffd43b" stop-opacity="0"/></radialGradient></defs>' +
      '<rect width="1600" height="900" fill="url(#tsky)"/>' + stars +
      '<circle cx="800" cy="560" r="300" fill="url(#tsun)"/>' +
      cloud(220, 260, 1.4) + cloud(1350, 200, 1.2) + cloud(700, 140, 0.9) +
      '<g fill="#7048e8" opacity=".55"><path d="M0 640 L200 470 L380 600 L560 430 L760 610 L960 450 L1160 600 L1380 420 L1600 580 L1600 900 L0 900Z"/></g>' +
      '<g transform="translate(800 520)" fill="#3b2a6b" opacity=".85">' +
      '<rect x="-90" y="-80" width="180" height="120"/><rect x="-130" y="-140" width="40" height="180"/><rect x="90" y="-140" width="40" height="180"/>' +
      '<rect x="-25" y="-200" width="50" height="240"/><path d="M-140 -140 L-110 -190 L-80 -140Z M80 -140 L110 -190 L140 -140Z M-35 -200 L0 -260 L35 -200Z"/>' +
      '<path d="M0 -290 L6 -272 L25 -272 L10 -261 L16 -243 L0 -254 L-16 -243 L-10 -261 L-25 -272 L-6 -272Z" fill="#ffd43b"/></g>' +
      '<path d="M0 700 Q400 600 800 680 T1600 640 L1600 900 L0 900Z" fill="#51cf66"/>' +
      '<path d="M0 780 Q500 700 900 780 T1600 760 L1600 900 L0 900Z" fill="#37b24d"/>' +
      '<path d="M800 900 Q760 800 800 700" stroke="#ffe066" stroke-width="40" fill="none" stroke-linecap="round"/>' +
      tree(160, 760, 1.4) + tree(260, 800, 1.1) + tree(1400, 770, 1.4) + tree(1500, 820, 1.2) +
      "</svg>";
  }

  // 戰鬥背景（臨時版）：依區域換色調
  var BG_TINTS = [
    ["#bfe9ff", "#e8f8ff", "#b8e69a", "#7cc061"],
    ["#ffc9a8", "#ffe8d6", "#b0896b", "#7a5a43"],
    ["#c5d0ff", "#eef1ff", "#e9ecef", "#adb5bd"]
  ];
  function battleBg(bankId, region) {
    var img = asset("bg-" + bankId + "-" + (region + 1));
    if (img) return "url('" + img + "') center / cover no-repeat";
    var t = BG_TINTS[region] || BG_TINTS[0];
    return "linear-gradient(180deg, " + t[0] + " 0, " + t[1] + " 58%, " + t[2] + " 58%, " + t[3] + " 100%)";
  }

  window.World = {
    theme: theme, regionRanges: regionRanges, regionOf: regionOf, asset: asset,
    mapSVG: mapSVG, titleSVG: titleSVG, battleBg: battleBg
  };
})();
