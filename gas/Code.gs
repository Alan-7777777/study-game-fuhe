/**
 * 勇者闖關背誦 RPG － 成績與進度後台（Google Apps Script）
 *
 * 安裝方式見 docs/部署說明.md。本程式綁定在一份 Google 試算表上，會用到四個分頁：
 *   名單      老師維護：班級座號｜姓名｜職群
 *   成績      每一局自動新增一列
 *   進度總覽  每位學生一列，自動更新
 *   存檔      每位學生的遊戲進度（JSON），自動更新；請勿手動修改
 */

var SHEETS = {
  roster: { name: '名單', header: ['班級座號', '姓名', '職群'] },
  runs: { name: '成績', header: ['時間', '班級座號', '姓名', '職群', '樓層', '結果', '答對', '答錯', '正確率(%)', '本層熟悉度(%)', '全題庫熟悉度(%)', '已熟悉題數', '本局新學題數', '用時(秒)', '答錯題號'] },
  overview: { name: '進度總覽', header: ['班級座號', '姓名', '職群', '最後遊玩', '累計局數', '累計答對', '累計答錯', '已熟悉題數', '全題庫熟悉度(%)', '已解鎖最高樓層'] },
  saves: { name: '存檔', header: ['班級座號', '職群', '更新時間', '存檔資料（請勿修改）'] }
};

/** 第一次使用：在 Apps Script 編輯器選擇 setup 執行一次，建立四個分頁與標題列。 */
function setup() {
  Object.keys(SHEETS).forEach(function (k) { sheet_(k); });
  var roster = sheet_('roster');
  roster.getRange('A:A').setNumberFormat('@');  // 班級座號以文字保存，避免開頭 0 消失
}

function sheet_(key) {
  var def = SHEETS[key];
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(def.name);
  if (!sh) {
    sh = ss.insertSheet(def.name);
    sh.getRange(1, 1, 1, def.header.length).setValues([def.header]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function norm_(v) { return String(v == null ? '' : v).replace(/\s/g, ''); }

function findRoster_(sid) {
  var values = sheet_('roster').getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (norm_(values[i][0]) === sid) return { name: String(values[i][1] || ''), group: String(values[i][2] || '') };
  }
  return null;
}

function findRow_(sh, sid, group) {
  var values = sh.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (norm_(values[i][0]) === sid && (group == null || norm_(values[i][1]) === norm_(group) || norm_(values[i][2]) === norm_(group))) return i + 1;
  }
  return 0;
}

/** GET ?action=login&sid=80105 → 回傳姓名、職群與雲端存檔 */
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'ping') return json_({ ok: true });
  if (p.action !== 'login') return json_({ ok: false, error: '未知的動作' });
  var sid = norm_(p.sid);
  if (!/^\d{5}$/.test(sid)) return json_({ ok: false, error: '班級座號格式不正確' });
  var r = findRoster_(sid);
  if (!r) return json_({ ok: false, error: '名單中找不到 ' + sid + '，請確認班級座號或詢問老師。' });
  var save = '';
  var sh = sheet_('saves');
  var values = sh.getDataRange().getValues();
  for (var i = 1; i < values.length; i++) {
    if (norm_(values[i][0]) === sid) { save = String(values[i][3] || ''); break; }
  }
  return json_({ ok: true, sid: sid, name: r.name, group: r.group, save: save });
}

/** POST {action:'save', sid, bank, save:'<json>', runs:[...]} → 寫入存檔、成績、進度總覽 */
function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: '資料格式錯誤' }); }
  if (body.action !== 'save') return json_({ ok: false, error: '未知的動作' });
  var sid = norm_(body.sid);
  var r = findRoster_(sid);
  if (!r) return json_({ ok: false, error: '名單中找不到 ' + sid });

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var now = new Date();
    var saveStr = String(body.save || '');
    if (saveStr.length > 49000) return json_({ ok: false, error: '存檔過大' });

    // 存檔（每位學生一列）
    var ssv = sheet_('saves');
    var row = findRow_(ssv, sid, null);
    var rowVals = [[sid, body.bank || '', now, saveStr]];
    if (row) ssv.getRange(row, 1, 1, 4).setValues(rowVals);
    else ssv.appendRow(rowVals[0]);

    // 成績（每局一列）
    var runs = body.runs || [];
    if (runs.length) {
      var rs = sheet_('runs');
      var rows = runs.map(function (x) {
        return [now, sid, r.name, r.group, x.dungeon, x.result, x.correct, x.wrong, x.accuracy, x.floorMastery, x.totalMastery, x.familiar, x.learned, x.seconds, x.wrongNums || ''];
      });
      rs.getRange(rs.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    }

    // 進度總覽（每位學生一列）
    var s = {};
    try { s = JSON.parse(saveStr) || {}; } catch (err) { s = {}; }
    var fam = 0;
    var q = s.q || {};
    Object.keys(q).forEach(function (k) { if (q[k] && q[k][0] >= 2) fam++; });
    var total = Number(body.total) || 0;
    var dun = s.dun || {};
    var maxFloor = 1;
    Object.keys(dun).forEach(function (k) { if (dun[k] && dun[k].boss) maxFloor = Math.max(maxFloor, Number(k) + 2); });
    var tot = s.tot || {};
    var last = runs.length ? runs[runs.length - 1] : null;
    var totalMastery = last ? last.totalMastery : (total ? Math.round(fam / total * 100) : '');
    var ov = sheet_('overview');
    var orow = findRow_(ov, sid, null);
    var ovVals = [[sid, r.name, r.group, now, tot.runs || 0, tot.c || 0, tot.w || 0, fam, totalMastery, body.highest || maxFloor]];
    if (orow) ov.getRange(orow, 1, 1, ovVals[0].length).setValues(ovVals);
    else ov.appendRow(ovVals[0]);
    return json_({ ok: true });
  } finally {
    lock.releaseLock();
  }
}
