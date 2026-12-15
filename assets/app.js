/*
 * 投稿頁的程式。每一冊共用這一份，不用改。
 * 每冊不同的內容都放在 volX/config.js。
 */
(function () {
  'use strict';

  var C = window.LETTER_CONFIG;
  var app = document.getElementById('app');
  var LIMIT_SHORT = 50;
  var LIMIT_LONG = 200;
  var PHOTO_MAX_BYTES = 5 * 1024 * 1024;
  var PHOTO_MAX_SIDE = 1600;
  var openedAt = Date.now();
  var photoData = null; // { base64, mime, size }

  var root = document.documentElement.style;
  root.setProperty('--main', C.colors.main);
  root.setProperty('--main-dark', C.colors.mainDark);
  root.setProperty('--paper', C.colors.paper);

  var params = new URLSearchParams(location.search);
  var preview = params.get('preview'); // closed / done：只用來預覽畫面
  var isClosed = preview === 'closed' || Date.now() > Date.parse(C.deadline);

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function header() {
    return '' +
      '<header class="top">' +
        '<img class="logo" src="../assets/img/logo.webp" alt="奧韓文 Ouchkorean" width="400" height="492">' +
        '<div class="series"><span class="series-name">我的韓文小日子</span>' +
        '<span class="series-vol">' + esc(C.volumeLabel) + '｜' + esc(C.volumeTheme) + '</span></div>' +
      '</header>' +
      '<section class="hero">' +
        '<div class="hero-band"></div>' +
        '<div class="hero-girl"><img src="../assets/img/girl-letter.webp" alt="讀著信的藍髮女孩" width="239" height="203"></div>' +
        '<h1><span class="ko">' + esc(C.titleKo) + '</span><span class="zh"><img src="../assets/img/envelope.webp" alt="" width="160" height="130">' + esc(C.titleZh) + '</span></h1>' +
      '</section>';
  }

  function footer() {
    return '' +
      '<footer class="foot">' +
        '<p>IG：<a href="https://www.instagram.com/' + esc(C.instagram) + '/" target="_blank" rel="noopener">@' + esc(C.instagram) + '</a></p>' +
        '<p class="small">© 奧韓文 Ouchkorean</p>' +
      '</footer>';
  }

  function igLine() {
    return '<p class="ig">IG：<a href="https://www.instagram.com/' + esc(C.instagram) + '/" target="_blank" rel="noopener">@' + esc(C.instagram) + '</a></p>';
  }

  function counter(id, max) {
    return '<span class="count" data-for="' + id + '">0/' + max + '</span>';
  }

  function formHtml() {
    var reasons = C.reasons.map(function (r, i) {
      return '<label class="check"><input type="checkbox" name="reasons" value="' + esc(r.zh) + '">' +
        '<span><span class="ko">' + esc(r.ko) + '</span>' + esc(r.zh) + '</span></label>';
    }).join('');

    return '' +
      '<p class="intro">' + C.intro + '</p>' +
      '<form id="letter" class="card" novalidate>' +

        field(1, '暱稱', true,
          '<input id="nickname" name="nickname" type="text" maxlength="' + LIMIT_SHORT + '" autocomplete="nickname" required>' +
          counter('nickname', LIMIT_SHORT),
          '請不要使用真名或社群帳號') +

        field(2, C.wordLabel, true,
          '<input id="word" name="word" type="text" maxlength="' + LIMIT_SHORT + '" lang="ko" placeholder="' + esc(C.wordPlaceholder) + '" required>' +
          counter('word', LIMIT_SHORT),
          '一次寄一個字。想寄很多個的話，送出後可以再寄一次。') +

        '<fieldset class="field" id="f-reasons"><legend><span class="num">3</span>你是因為什麼開始學韓文的？<span class="opt">選填・可複選</span></legend>' +
          '<div class="checks">' + reasons +
            '<label class="check"><input type="checkbox" name="reasons" value="其他" id="reason-other"><span>其他</span></label>' +
          '</div>' +
          '<div class="reveal" id="other-wrap" hidden>' +
            '<input id="otherReason" name="otherReason" type="text" maxlength="' + LIMIT_SHORT + '" placeholder="寫下你的原因" aria-label="其他原因">' +
            counter('otherReason', LIMIT_SHORT) +
          '</div>' +
        '</fieldset>' +

        field(4, '讓你第一次想學韓文的作品是什麼？', false,
          '<input id="work" name="work" type="text" maxlength="' + LIMIT_SHORT + '">' + counter('work', LIMIT_SHORT),
          '劇名、歌名、綜藝都可以') +

        '<div class="field" id="f-photo"><label for="photo"><span class="num">5</span>照片<span class="opt">選填</span></label>' +
          '<p class="hint">請避開臉部、住址、學校等個人資料</p>' +
          '<label class="photo-box" for="photo">' +
            '<input id="photo" name="photo" type="file" accept="image/*">' +
            '<span class="photo-empty">＋ 選一張照片</span>' +
            '<img id="photo-preview" alt="你選的照片" hidden>' +
          '</label>' +
          '<button type="button" class="link" id="photo-remove" hidden>移除照片</button>' +
          '<p class="field-msg" id="photo-msg" aria-live="polite"></p>' +
        '</div>' +

        field(6, '想跟這張照片說的話', false,
          '<textarea id="photoNote" name="photoNote" rows="4" maxlength="' + LIMIT_LONG + '"></textarea>' + counter('photoNote', LIMIT_LONG),
          '女孩會在下一冊回覆幾則精選照片的文字') +

        '<div class="field">' +
          '<label class="check big"><input type="checkbox" id="notify" name="notify"><span>新一冊上架時寄 Email 通知我</span></label>' +
          '<div class="reveal" id="email-wrap" hidden>' +
            '<label for="email" class="sub">Email</label>' +
            '<input id="email" name="email" type="email" maxlength="100" autocomplete="email" inputmode="email">' +
            '<p class="field-msg" data-msg="email"></p>' +
          '</div>' +
        '</div>' +

        '<div class="field">' +
          '<label class="check big"><input type="checkbox" id="consent" name="consent" required><span>我同意以暱稱刊登於下一冊<span class="req">必勾</span></span></label>' +
          '<p class="field-msg" data-msg="consent"></p>' +
        '</div>' +

        // 防機器人：真人看不到這一欄，機器人會自動填
        '<div class="hp" aria-hidden="true"><label>Website<input type="text" name="website" id="website" tabindex="-1" autocomplete="off"></label></div>' +

        '<div class="notes"><p class="notes-title">注意事項</p><ul>' +
          C.notes.map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('') +
        '</ul></div>' +

        '<p class="form-msg" id="form-msg" role="alert" aria-live="assertive"></p>' +
        '<button type="submit" class="send" id="send">' + esc(C.submitText) + '</button>' +
        (C.endpoint ? '' : '<p class="preview-note">預覽模式：還沒接上 Google 試算表，按送出不會寄出資料。</p>') +
      '</form>';
  }

  function field(n, label, required, inner, hint) {
    var id = (inner.match(/id="([^"]+)"/) || [])[1];
    return '<div class="field" id="f-' + id + '">' +
      '<label for="' + id + '"><span class="num">' + n + '</span>' + esc(label) +
      (required ? '<span class="req">必填</span>' : '<span class="opt">選填</span>') + '</label>' +
      (hint ? '<p class="hint">' + esc(hint) + '</p>' : '') +
      '<div class="input-wrap">' + inner + '</div>' +
      '<p class="field-msg" data-msg="' + id + '"></p>' +
    '</div>';
  }

  function renderClosed() {
    app.innerHTML = header() +
      '<section class="card center closed">' +
        '<img class="state-girl" src="../assets/img/girl-note.webp" alt="拿著筆記本的藍髮女孩" width="410" height="410">' +
        '<p class="state-text">' + esc(C.closedText) + '</p>' + igLine() +
      '</section>' + footer();
  }

  function renderDone() {
    app.innerHTML = header() +
      '<section class="card center done" tabindex="-1" id="done">' +
        '<img class="state-girl" src="../assets/img/girl-write.webp" alt="正在寫回信的藍髮女孩" width="235" height="205">' +
        '<p class="state-title">' + esc(C.successTitle) + '</p>' +
        '<p class="state-text">' + esc(C.successText) + '</p>' + igLine() +
        '<button type="button" class="send ghost" id="again">再寄一個字</button>' +
      '</section>' + footer();
    window.scrollTo(0, 0);
    document.getElementById('done').focus();
    document.getElementById('again').addEventListener('click', function () {
      photoData = null;
      openedAt = Date.now();
      renderForm();
      window.scrollTo(0, 0);
    });
  }

  function renderForm() {
    app.innerHTML = header() + formHtml() + footer();
    bindForm();
  }

  function bindForm() {
    var form = document.getElementById('letter');
    var $ = function (id) { return document.getElementById(id); };

    // 字數
    Array.prototype.forEach.call(form.querySelectorAll('.count'), function (el) {
      var input = $(el.getAttribute('data-for'));
      var max = input.getAttribute('maxlength');
      var update = function () { el.textContent = [...input.value].length + '/' + max; };
      input.addEventListener('input', update);
      update();
    });

    // 「其他」、Email 的開合
    $('reason-other').addEventListener('change', function () {
      $('other-wrap').hidden = !this.checked;
      if (this.checked) $('otherReason').focus();
    });
    $('notify').addEventListener('change', function () {
      $('email-wrap').hidden = !this.checked;
      if (this.checked) $('email').focus();
      else setMsg('email', '');
    });

    // 照片
    $('photo').addEventListener('change', function () {
      var file = this.files && this.files[0];
      $('photo-msg').textContent = '';
      if (!file) return;
      if (!/^image\//.test(file.type) && !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name)) {
        clearPhoto();
        $('photo-msg').textContent = '只能上傳圖片檔喔。';
        return;
      }
      $('photo-msg').textContent = '處理照片中…';
      compress(file).then(function (data) {
        photoData = data;
        $('photo-preview').src = 'data:' + data.mime + ';base64,' + data.base64;
        $('photo-preview').hidden = false;
        $('photo-remove').hidden = false;
        form.querySelector('.photo-empty').hidden = true;
        $('photo-msg').textContent = '';
      }).catch(function () {
        clearPhoto();
        $('photo-msg').textContent = '這張照片讀不出來，請換一張 JPG 或 PNG 的照片。';
      });
    });
    $('photo-remove').addEventListener('click', clearPhoto);

    function clearPhoto() {
      photoData = null;
      $('photo').value = '';
      $('photo-preview').hidden = true;
      $('photo-preview').removeAttribute('src');
      $('photo-remove').hidden = true;
      form.querySelector('.photo-empty').hidden = false;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      submit(form);
    });
  }

  function setMsg(id, text) {
    var el = document.querySelector('[data-msg="' + id + '"]');
    if (el) el.textContent = text;
    var input = document.getElementById(id);
    if (input) input.setAttribute('aria-invalid', text ? 'true' : 'false');
  }

  function validate(form) {
    var errors = [];
    var v = function (id) { return document.getElementById(id).value.trim(); };
    ['nickname', 'word', 'email', 'consent'].forEach(function (id) { setMsg(id, ''); });

    if (!v('nickname')) errors.push(['nickname', '請填暱稱。']);
    if (!v('word')) errors.push(['word', '請填你找到的韓文字。']);
    if (document.getElementById('notify').checked) {
      var email = v('email');
      if (!email) errors.push(['email', '勾了 Email 通知的話，請填 Email。']);
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push(['email', 'Email 格式好像不對，再檢查一下。']);
    }
    if (!document.getElementById('consent').checked) errors.push(['consent', '要勾選同意，才能寄出喔。']);

    errors.forEach(function (e) { setMsg(e[0], e[1]); });
    return errors;
  }

  function submit(form) {
    var msg = document.getElementById('form-msg');
    var btn = document.getElementById('send');
    msg.textContent = '';

    if (Date.now() > Date.parse(C.deadline)) { renderClosed(); return; }

    var errors = validate(form);
    if (errors.length) {
      msg.textContent = '還有欄位要補上，請看紅字的地方。';
      var first = document.getElementById(errors[0][0]);
      if (first) first.focus();
      return;
    }

    var v = function (id) { return document.getElementById(id).value.trim(); };
    var reasons = Array.prototype.map.call(form.querySelectorAll('input[name="reasons"]:checked'), function (i) { return i.value; });
    var notify = document.getElementById('notify').checked;

    var payload = {
      volume: C.volume,
      nickname: v('nickname'),
      word: v('word'),
      reasons: reasons,
      otherReason: reasons.indexOf('其他') > -1 ? v('otherReason') : '',
      work: v('work'),
      photoNote: v('photoNote'),
      notify: notify,
      email: notify ? v('email') : '',
      consent: document.getElementById('consent').checked,
      website: document.getElementById('website').value,
      elapsed: Date.now() - openedAt,
      photo: photoData
    };

    btn.disabled = true;
    btn.textContent = '寄送中…';

    send(payload).then(function (res) {
      if (res && res.ok) { renderDone(); return; }
      if (res && res.error === 'closed') { renderClosed(); return; }
      throw new Error((res && res.message) || 'failed');
    }).catch(function (err) {
      btn.disabled = false;
      btn.textContent = C.submitText;
      msg.textContent = err && err.message && err.message !== 'failed' && err.message.length < 60
        ? err.message
        : '沒有寄出去，可能是網路不穩。請稍後再按一次「' + C.submitText + '」。';
    });
  }

  function send(payload) {
    if (!C.endpoint) {
      // 預覽模式：不送資料，假裝成功
      return new Promise(function (resolve) { setTimeout(function () { resolve({ ok: true }); }, 700); });
    }
    // 用 text/plain 送，Google Apps Script 才收得到又不會被瀏覽器擋
    return fetch(C.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow'
    }).then(function (r) { return r.json(); });
  }

  // 照片壓縮：最長邊 1600px、JPEG，並確保在 5MB 以內
  function compress(file) {
    return loadImage(file).then(function (img) {
      var w = img.naturalWidth || img.width;
      var h = img.naturalHeight || img.height;
      var scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(w, h));
      var attempt = function (s, q) {
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(w * s);
        canvas.height = Math.round(h * s);
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        var url = canvas.toDataURL('image/jpeg', q);
        var base64 = url.split(',')[1];
        var size = Math.floor(base64.length * 3 / 4);
        if (size > PHOTO_MAX_BYTES && s > 0.2) return attempt(s * 0.8, Math.max(0.6, q - 0.1));
        return { base64: base64, mime: 'image/jpeg', size: size };
      };
      return attempt(scale, 0.85);
    });
  }

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }

  if (isClosed) renderClosed();
  else if (preview === 'done') renderDone();
  else renderForm();
})();
