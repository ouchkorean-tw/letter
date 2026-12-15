/**
 * 《我的韓文小日子》投稿頁的接收程式（Google Apps Script）
 *
 * 第一次使用：
 *   1. 在 Apps Script 編輯器選「setup」，按「執行」。
 *      它會在你的雲端硬碟建立「韓文小日子投稿」試算表和「韓文小日子投稿照片」資料夾。
 *   2. 部署 → 新增部署作業 → 網頁應用程式
 *      執行身分：我　／　誰可以存取：所有人
 *   3. 把拿到的網址（結尾是 /exec）貼進每冊 config.js 的 endpoint。
 *
 * 新的一冊：不用改這個檔案。到試算表的「冊設定」分頁新增一列（冊號、截止時間）就好。
 *
 * 試算表和照片資料夾只有你看得到，不會公開分享。
 */

var SHEET_NAME = '投稿';
var SETTINGS_NAME = '冊設定';
var HEADERS = [
  '送出時間', '冊號', '暱稱', '顏色任務的韓文字', '開始學韓文的原因', '其他原因',
  '作品', '照片連結', '照片想說的話', '通知 Email', '同意刊登'
];
var LIMIT_SHORT = 50;
var LIMIT_LONG = 200;
var PHOTO_MAX_BYTES = 5 * 1024 * 1024;
var MIN_FILL_MS = 3000; // 少於 3 秒就送出的，當成機器人

/** 第一次使用時執行一次：建立試算表、照片資料夾，並記下它們的位置。 */
function setup() {
  var props = PropertiesService.getScriptProperties();

  var ssId = props.getProperty('SHEET_ID');
  var ss = ssId ? SpreadsheetApp.openById(ssId) : SpreadsheetApp.create('韓文小日子投稿');
  props.setProperty('SHEET_ID', ss.getId());

  var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  sheet.setName(SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }

  var settings = ss.getSheetByName(SETTINGS_NAME) || ss.insertSheet(SETTINGS_NAME);
  if (settings.getLastRow() === 0) {
    settings.appendRow(['冊號', '截止時間（台灣時間）']);
    settings.appendRow([1, '2027-02-18 23:59']);
    settings.setFrozenRows(1);
    settings.getRange('B:B').setNumberFormat('@'); // 當成文字，避免被自動改格式
    settings.getRange(2, 2).setValue('2027-02-18 23:59');
  }

  var folderId = props.getProperty('FOLDER_ID');
  var folder = folderId ? DriveApp.getFolderById(folderId) : DriveApp.createFolder('韓文小日子投稿照片');
  props.setProperty('FOLDER_ID', folder.getId());

  Logger.log('試算表：' + ss.getUrl());
  Logger.log('照片資料夾：' + folder.getUrl());
}

function doGet() {
  return json({ ok: true, message: '投稿接收程式正常運作中。' });
}

function doPost(e) {
  var data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json({ ok: false, error: 'invalid', message: '資料格式不對，請重新整理頁面再試一次。' });
  }

  // 防機器人：隱藏欄位有填、或填太快，就假裝成功但不存
  if (data.website || Number(data.elapsed) < MIN_FILL_MS) {
    return json({ ok: true });
  }

  var volume = parseInt(data.volume, 10);
  var deadline = getDeadline(volume);
  if (!deadline) {
    return json({ ok: false, error: 'invalid', message: '找不到這一冊的設定。' });
  }
  if (new Date() > deadline) {
    return json({ ok: false, error: 'closed' });
  }

  var nickname = clean(data.nickname, LIMIT_SHORT);
  var word = clean(data.word, LIMIT_SHORT);
  var notify = data.notify === true;
  var email = notify ? clean(data.email, 100) : '';

  if (!nickname || !word) {
    return json({ ok: false, error: 'invalid', message: '請填暱稱和你找到的韓文字。' });
  }
  if (data.consent !== true) {
    return json({ ok: false, error: 'invalid', message: '要勾選同意，才能寄出喔。' });
  }
  if (notify && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ ok: false, error: 'invalid', message: 'Email 格式好像不對，再檢查一下。' });
  }

  var reasons = Array.isArray(data.reasons) ? data.reasons.slice(0, 20).map(function (r) { return clean(r, LIMIT_SHORT); }) : [];
  var otherReason = reasons.indexOf('其他') > -1 ? clean(data.otherReason, LIMIT_SHORT) : '';
  var work = clean(data.work, LIMIT_SHORT);
  var photoNote = clean(data.photoNote, LIMIT_LONG);

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var now = new Date();
    var stamp = Utilities.formatDate(now, 'Asia/Taipei', 'yyyy-MM-dd HH:mm:ss');

    var photoUrl = '';
    if (data.photo && data.photo.base64) {
      photoUrl = savePhoto(data.photo, now, nickname);
    }

    var sheet = SpreadsheetApp.openById(prop('SHEET_ID')).getSheetByName(SHEET_NAME);
    sheet.appendRow([
      stamp,
      volume,
      safe(nickname),
      safe(word),
      safe(reasons.join('、')),
      safe(otherReason),
      safe(work),
      photoUrl,
      safe(photoNote),
      safe(email),
      '是'
    ]);
  } finally {
    lock.releaseLock();
  }

  return json({ ok: true });
}

function savePhoto(photo, now, nickname) {
  var mime = String(photo.mime || '');
  if (!/^image\/(jpeg|png|webp|gif)$/.test(mime)) return '';
  var bytes = Utilities.base64Decode(photo.base64);
  if (bytes.length > PHOTO_MAX_BYTES) return '';

  var ext = mime === 'image/jpeg' ? 'jpg' : mime.split('/')[1];
  var name = Utilities.formatDate(now, 'Asia/Taipei', 'yyyy-MM-dd_HH-mm-ss') + '_' +
    nickname.replace(/[\\\/:*?"<>|\s]+/g, '_') + '.' + ext;
  var blob = Utilities.newBlob(bytes, mime, name);
  var file = DriveApp.getFolderById(prop('FOLDER_ID')).createFile(blob);
  return file.getUrl();
}

/** 從「冊設定」分頁讀截止時間（台灣時間）。 */
function getDeadline(volume) {
  var ss = SpreadsheetApp.openById(prop('SHEET_ID'));
  var rows = ss.getSheetByName(SETTINGS_NAME).getDataRange().getDisplayValues();
  for (var i = 1; i < rows.length; i++) {
    if (parseInt(rows[i][0], 10) === volume) {
      var m = String(rows[i][1]).match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})\D+(\d{1,2}):(\d{2})/);
      if (!m) return null;
      // 台灣時間 = UTC+8；截止那一分鐘的 59 秒都還收
      return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 8, +m[5], 59));
    }
  }
  return null;
}

function prop(key) {
  var v = PropertiesService.getScriptProperties().getProperty(key);
  if (!v) throw new Error('還沒執行 setup。');
  return v;
}

function clean(value, max) {
  return Array.from(String(value == null ? '' : value).replace(/[\u0000-\u001f\u007f]/g, ' ').trim())
    .slice(0, max).join('');
}

/** 避免被 Excel 當成公式執行 */
function safe(s) {
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
