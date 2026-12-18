/* 音效與背景音樂：全部用 Web Audio 即時合成（8-bit 風格），不需要音檔、沒有版權問題 */
(function () {
  var KEY = "heroRPG_audio";           // 0 全開、1 只有音效、2 靜音（只記音量偏好，不記登入）
  var mode = +(localStorage.getItem(KEY) || 0);
  var ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;
  var cur = null, want = null, timer = null, step = 0, nextT = 0;

  function init() {
    if (ctx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    applyMode();
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return true;
  }
  function applyMode() {
    if (!ctx) return;
    musicBus.gain.value = mode === 0 ? 0.05 : 0;
    sfxBus.gain.value = mode === 2 ? 0 : 0.16;
  }
  // 瀏覽器規定要使用者點擊後才能出聲
  function unlock() {
    if (!init()) return;
    if (ctx.state === "suspended") ctx.resume();
    if (want && !cur) startMusic(want);
  }
  ["pointerdown", "keydown", "touchstart"].forEach(function (ev) {
    document.addEventListener(ev, unlock, { capture: true, passive: true });
  });

  function midi(n) { return 440 * Math.pow(2, (n - 69) / 12); }

  function tone(freq, t, dur, type, vol, slide, bus) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "square";
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.5, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, vol, hp) {
    var s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = noiseBuf; f.type = "highpass"; f.frequency.value = hp || 800;
    g.gain.setValueAtTime(vol || 0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(sfxBus);
    s.start(t); s.stop(t + dur);
  }
  function arp(notes, t, gap, dur, type, vol) {
    notes.forEach(function (n, i) { tone(midi(n), t + i * gap, dur, type || "square", vol || 0.4); });
  }

  var SFX = {
    click: function (t) { tone(880, t, 0.05, "square", 0.25); },
    select: function (t) { tone(660, t, 0.05, "square", 0.3); tone(990, t + 0.05, 0.08, "square", 0.3); },
    hit: function (t) { noise(t, 0.12, 0.6, 1200); tone(260, t, 0.12, "square", 0.45, 90); },
    crit: function (t) { noise(t, 0.2, 0.8, 600); tone(180, t, 0.18, "sawtooth", 0.5, 60); arp([84, 91], t + 0.05, 0.06, 0.12, "square", 0.35); },
    ult: function (t) { tone(220, t, 0.45, "sawtooth", 0.5, 1760); noise(t + 0.35, 0.4, 0.9, 300); arp([72, 76, 79, 84], t + 0.4, 0.06, 0.2, "square", 0.35); },
    wrong: function (t) { tone(330, t, 0.14, "sawtooth", 0.4, 300); tone(260, t + 0.14, 0.24, "sawtooth", 0.4, 180); },
    hurt: function (t) { noise(t, 0.18, 0.7, 400); tone(140, t, 0.2, "square", 0.45, 70); },
    shield: function (t) { tone(1200, t, 0.25, "triangle", 0.4, 1800); tone(900, t + 0.05, 0.25, "sine", 0.3); },
    coin: function (t) { tone(988, t, 0.06, "square", 0.3); tone(1319, t + 0.06, 0.18, "square", 0.3); },
    kill: function (t) { noise(t, 0.25, 0.5, 2000); arp([72, 76, 79], t + 0.05, 0.05, 0.1, "square", 0.3); },
    familiar: function (t) { arp([79, 83, 86, 91], t, 0.07, 0.16, "triangle", 0.45); },
    revenge: function (t) { arp([67, 71, 74, 79, 83], t, 0.05, 0.12, "square", 0.35); },
    buff: function (t) { arp([76, 81, 88], t, 0.08, 0.2, "triangle", 0.45); },
    boss: function (t) { tone(70, t, 0.9, "sawtooth", 0.6, 45); tone(105, t + 0.1, 0.8, "square", 0.3, 60); },
    chest: function (t) { arp([60, 64, 67, 72, 76, 79, 84], t, 0.06, 0.2, "square", 0.35); },
    legend: function (t) { arp([60, 64, 67, 72, 76, 79, 84, 88, 91, 96], t, 0.07, 0.3, "square", 0.35); arp([84, 88, 91, 96], t + 0.8, 0.12, 0.5, "triangle", 0.4); },
    win: function (t) { arp([72, 72, 72], t, 0.12, 0.1, "square", 0.4); tone(midi(76), t + 0.4, 0.5, "square", 0.4); arp([74, 77, 79], t + 0.95, 0.12, 0.1, "square", 0.4); tone(midi(84), t + 1.35, 0.7, "square", 0.45); },
    lose: function (t) { arp([67, 66, 65], t, 0.25, 0.24, "triangle", 0.45); tone(midi(64), t + 0.75, 0.9, "triangle", 0.45, midi(52)); },
    unlock: function (t) { arp([72, 79, 84, 88], t, 0.1, 0.3, "triangle", 0.45); },
    tick: function (t) { tone(1500, t, 0.03, "square", 0.2); },
    perfect: function (t) { arp([84, 88, 91, 96], t, 0.04, 0.12, "square", 0.3); },
    great: function (t) { arp([79, 84, 88], t, 0.05, 0.12, "square", 0.3); }
  };

  function sfx(name) {
    if (mode === 2 || !SFX[name]) return;
    if (!init()) return;
    if (ctx.state === "suspended") return;
    SFX[name](ctx.currentTime + 0.01);
  }

  // ───── 背景音樂（8 分音符步進的小型編曲） ─────
  function bars(roots, pat) {
    var out = [];
    roots.forEach(function (r) { pat.forEach(function (p) { out.push(p == null ? null : r + p); }); });
    return out;
  }
  var _ = null;
  var TRACKS = {
    town: {
      bpm: 112,
      mel: [72, _, 76, 79, 77, 76, 74, _, 72, _, 74, 76, 74, _, 67, _, 69, _, 72, 76, 77, 76, 74, 72, 74, 76, 77, 74, 71, _, 67, _,
            72, _, 76, 79, 81, 79, 77, 76, 77, _, 76, 74, 72, _, 69, _, 74, 76, 77, 79, 77, 76, 74, 71, 72, _, _, _, 67, _, _, _],
      bass: bars([48, 45, 41, 43, 48, 45, 41, 43], [0, _, 12, _, 7, _, 12, _])
    },
    battle: {
      bpm: 150,
      mel: [69, _, 72, 69, 76, _, 74, 72, 71, _, 72, 74, 71, _, 67, _, 69, _, 72, 69, 76, _, 79, 77, 76, 74, 72, 71, 69, _, _, _,
            72, _, 74, 76, 77, _, 76, 74, 72, _, 71, 72, 74, _, 76, _, 77, 76, 74, 72, 71, 72, 74, 71, 69, _, 64, _, 69, _, _, _],
      bass: bars([45, 41, 43, 40, 45, 41, 43, 40], [0, 0, 12, 0, 0, 0, 12, 7])
    },
    boss: {
      bpm: 168,
      mel: [62, 65, 69, 65, 74, _, 72, 70, 69, _, 65, _, 64, 65, 67, 64, 62, 65, 69, 65, 74, _, 77, 76, 74, 72, 70, 69, 73, _, _, _,
            74, _, 73, 74, 77, _, 76, 74, 70, _, 69, 70, 72, _, 69, _, 70, 69, 67, 65, 64, 65, 67, 64, 62, _, 61, _, 62, _, _, _],
      bass: bars([38, 38, 46, 45, 38, 38, 46, 45], [0, 0, 12, 0, 0, 12, 0, 12])
    }
  };

  function startMusic(name) {
    stopMusic();
    if (!ctx || !TRACKS[name]) return;
    cur = name; step = 0; nextT = ctx.currentTime + 0.1;
    timer = setInterval(schedule, 30);
  }
  function stopMusic() { clearInterval(timer); timer = null; cur = null; }
  function schedule() {
    var tr = TRACKS[cur]; if (!tr) return;
    var dt = 60 / tr.bpm / 2;
    while (nextT < ctx.currentTime + 0.15) {
      var m = tr.mel[step % tr.mel.length], b = tr.bass[step % tr.bass.length];
      if (m != null) tone(midi(m), nextT, dt * 0.9, "square", 0.35, null, musicBus);
      if (b != null) tone(midi(b), nextT, dt * 0.95, "triangle", 0.7, null, musicBus);
      if (cur !== "town" && step % 2 === 0) { // 戰鬥加鼓點
        var s = ctx.createBufferSource(), g = ctx.createGain();
        s.buffer = noiseBuf; g.gain.setValueAtTime(step % 4 === 0 ? 0.5 : 0.2, nextT); g.gain.exponentialRampToValueAtTime(0.0001, nextT + 0.05);
        s.connect(g); g.connect(musicBus); s.start(nextT); s.stop(nextT + 0.06);
      }
      nextT += dt; step++;
    }
  }
  function music(name) {
    want = name || null;
    if (!want) return stopMusic();
    if (want === cur) return;
    if (!ctx || ctx.state === "suspended") return; // 等第一次點擊後自動開始
    startMusic(want);
  }

  var LABELS = ["🔊", "🎵✕", "🔇"], TITLES = ["音樂＋音效", "只有音效", "靜音"];
  function cycle() {
    mode = (mode + 1) % 3;
    localStorage.setItem(KEY, mode);
    applyMode();
    return mode;
  }

  window.Sound = {
    sfx: sfx, music: music, cycle: cycle, unlock: unlock,
    mode: function () { return mode; },
    label: function () { return LABELS[mode]; },
    title: function () { return TITLES[mode]; }
  };
})();
