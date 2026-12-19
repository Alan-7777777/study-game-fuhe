/* 遊戲設定：老師可以直接修改這個檔案調整節奏。 */
window.GAME_CONFIG = {
  // 部署 Google Apps Script 後，把「網頁應用程式」網址貼在這裡（見 docs/部署說明.md）。
  // 留空時只能用「試玩模式」，不會記錄成績與進度。
  GAS_URL: "https://script.google.com/macros/s/AKfycbwzgypewTXTIoXwko1597TRqMyJrJnkJyO1QVJ0_vo82ImydprakHeZ4Dl2azHqW524/exec",

  // ── 出題節奏（熟練度分批推進）──
  DUNGEON_SIZE: 25,        // 每個副本（樓層）的題數，依題號順序切分
  BATCH_SIZE: 5,           // 每次開放幾題新題進入練習池
  FAMILIAR_STREAK: 2,      // 連續答對幾次算「熟悉」，練習池全部熟悉才開放下一批
  UNLOCK_MASTERY: 0.8,     // 本層熟悉比例達到多少（且打倒過 Boss）才解鎖下一層
  REVENGE_DELAY: [3, 5],   // 答錯後隔幾題由「復仇怪」重考
  // 間隔複習：熟練等級 0–5 各自隔多少題後再出現（以答題數計）
  REVIEW_INTERVALS: [2, 4, 10, 25, 60, 150],
  OLD_REVIEW_RATIO: 0.3,   // 有到期的舊題時，每隻小怪改出舊題的機率

  // ── 關卡 ──
  MINIONS_PER_STAGE: 6,    // 每關小怪數（之後是 Boss）
  BUFF_EVERY: 2,           // 每打倒幾隻小怪可三選一 Buff
  BASE_TIME: 25,           // 每題基本作答秒數
  REVEAL_MIN_MS: 1500,     // 答錯時正解至少顯示多久才能按「我記住了」

  // ── 數值 ──
  BASE_HP: 100,
  BASE_ATK: 10,
  BASE_CRIT: 0.05,
  MINION_HP: 10,           // 小怪基礎血量（每層 +2）
  BOSS_HP: 45,             // Boss 基礎血量（每層 +25%）
  MINION_ATK: 12,
  BOSS_ATK: 20,

  // ── 戰鬥趣味機制 ──
  SHUFFLE_OPTIONS: false,  // 選項順序維持題庫原樣（Alan 2026-12-19 要求）
  BOSS_SHIELD: 3,          // Boss 護盾格數：連續答對這麼多題才破盾（答錯會補滿），破盾後傷害 ×2
  GOLDEN_RATE: 0.12,       // 每隻小怪變成「金色史萊姆」的機率（只在練習/複習題）
  GOLDEN_TIME: 10,         // 金色史萊姆限時秒數
  PERFECT_AT: 0.3,         // 速答評價：用掉 30% 時間內答對 = PERFECT（傷害 ×1.5）
  GREAT_AT: 0.6            // 用掉 60% 時間內 = GREAT（×1.2）；只對學過的題目計算
};
