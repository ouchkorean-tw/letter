/*
 * 「跟著女孩聽」跟讀頁。
 * 內容（文字和音檔）都是加密的，要有解鎖碼才打得開：
 *   - 從小誌 PDF 的播放圖示點進來，網址最後的 #碼 會自動解鎖，並記在這支手機裡。
 *   - 沒有碼的話，會看到買家限定的說明、購買連結和輸入解鎖碼的地方。
 * 每冊的設定在 volN/listen/config.js，內容用 tools/build_listen.py 產生。
 */
(function () {
  'use strict';

  var C = window.LISTEN_CONFIG;
  var app = document.getElementById('app');
  var STORE = 'zine-listen-v' + C.volume;
  var root = document.documentElement.style;
  root.setProperty('--main', C.colors.main);
  root.setProperty('--main-dark', C.colors.mainDark);
  root.setProperty('--paper', C.colors.paper);

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function save(k, v) { try { localStorage.setItem(STORE + k, v); } catch (e) { /* 無痕模式存不了也沒關係 */ } }
  function load(k) { try { return localStorage.getItem(STORE + k); } catch (e) { return null; } }
  function drop(k) { try { localStorage.removeItem(STORE + k); } catch (e) { /* 同上 */ } }

  /* ── 解密 ── */
  var meta, key, data;

  function b64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function fetchBin(name) {
    return fetch('data/' + name + '.bin').then(function (r) {
      if (!r.ok) throw new Error('net');
      return r.arrayBuffer();
    });
  }
  function decrypt(buf, k) {
    var u = new Uint8Array(buf);
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12) }, k, u.slice(12));
  }
  function normalize(code) { return String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  async function unlock(code) {
    code = normalize(code);
    if (!code) return false;
    var base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveKey']);
    var k = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: b64(meta.salt), iterations: meta.iter, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    var buf = await fetchBin('content');
    try {
      var plain = await decrypt(buf, k);
      data = JSON.parse(new TextDecoder().decode(plain));
    } catch (e) {
      return false;
    }
    key = k;
    save('', code);
    return true;
  }

  /* ── 播放 ── */
  var audio = new Audio();
  audio.preload = 'auto';
  var urls = {};
  var loading = {};
  var rate = 1;
  var token = 0;
  var finish = null;

  function getUrl(name) {
    if (urls[name]) return Promise.resolve(urls[name]);
    if (!loading[name]) {
      loading[name] = fetchBin(name).then(function (b) { return decrypt(b, key); }).then(function (p) {
        urls[name] = URL.createObjectURL(new Blob([p], { type: 'audio/mpeg' }));
        return urls[name];
      });
    }
    return loading[name];
  }

  function prefetch() {
    var names = [];
    data.pages.forEach(function (p) { p.groups.forEach(function (g) { g.lines.forEach(function (l) { names.push(l.a); }); }); });
    var i = 0;
    function next() {
      if (i >= names.length) return;
      getUrl(names[i++]).catch(function () { delete loading[names[i - 1]]; }).then(next);
    }
    for (var n = 0; n < 4; n++) next();
  }

  function marks(on) {
    document.querySelectorAll('.is-playing').forEach(function (e) { if (e !== on) e.classList.remove('is-playing'); });
    if (on) on.classList.add('is-playing');
  }

  function stop() {
    token++;
    audio.pause();
    if (finish) { finish(false); finish = null; }
    marks(null);
    document.querySelectorAll('.is-running').forEach(function (e) { e.classList.remove('is-running'); });
  }

  // 先檢查有沒有已經解好的音檔：有的話馬上播，iPhone 才不會擋。
  async function playOne(name, t) {
    var u = urls[name] || await getUrl(name);
    if (t !== token) return false;
    audio.src = u;
    audio.defaultPlaybackRate = rate;
    audio.playbackRate = rate;
    return new Promise(function (resolve) {
      finish = resolve;
      audio.onended = function () { finish = null; resolve(true); };
      audio.onerror = function () { finish = null; resolve(false); };
      var p = audio.play();
      if (p && p.catch) p.catch(function () { finish = null; resolve(false); });
    });
  }

  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // items: [{a: 音檔, el: 要亮起來的元素}]
  async function playList(items, gap) {
    stop();
    var t = token;
    for (var i = 0; i < items.length; i++) {
      marks(items[i].el);
      var ok = await playOne(items[i].a, t);
      if (t !== token) return;
      if (!ok) break;
      if (i < items.length - 1) await wait(gap);
      if (t !== token) return;
    }
    marks(null);
  }

  /* ── 畫面：頁首 ── */
  function header() {
    return '' +
      '<header class="top">' +
        '<img class="logo" src="../../assets/img/logo.webp" alt="奧韓文 Ouchkorean" width="400" height="492">' +
        '<div class="series"><span class="series-name">我的韓文小日子</span>' +
        '<span class="series-vol">' + esc(C.volumeLabel) + '｜' + esc(C.volumeTheme) + '</span></div>' +
      '</header>' +
      '<section class="hero">' +
        '<div class="hero-band"></div>' +
        '<div class="hero-girl"><img src="../../assets/img/girl-note.webp" alt="拿著筆記的藍髮女孩" width="410" height="410"></div>' +
        '<h1><span class="ko">같이 들어요</span><span class="zh">跟著女孩聽</span></h1>' +
      '</section>';
  }

  function footer() {
    return '<footer class="foot"><p>有問題可以到 IG 私訊 <a href="https://www.instagram.com/' + esc(C.instagram) +
      '/" target="_blank" rel="noopener">@' + esc(C.instagram) + '</a></p>' +
      '<p class="small">© 奧韓文 Ouchkorean・音檔與內容僅供買家個人學習使用，請勿轉傳</p></footer>';
  }

  /* ── 畫面：鎖住 ── */
  function locked(msg, sample) {
    var buy = (C.buyLinks || []).filter(function (b) { return b && b.url; });
    var buyHtml = buy.length
      ? buy.map(function (b) {
          return '<a class="send" href="' + esc(b.url) + '" target="_blank" rel="noopener">到 ' + esc(b.name) + ' 購買</a>';
        }).join('')
      : (C.dmUrl ? '<a class="send" href="' + esc(C.dmUrl) + '" target="_blank" rel="noopener">私訊 IG 購買</a>' : '');

    var sampleHtml = (sample || []).map(function (g) {
      g.lines.forEach(function (l) { urls[l.a] = 'data/' + l.a + '.mp3'; });
      return '<div class="sample">' +
        '<div class="g-head"><span class="g-label">p.' + esc(g.page) + ' ' + esc(g.title) + '</span>' +
        '<button type="button" class="play-all" data-gap="700">' + PLAY + '全部播放</button></div>' +
        '<ul class="lines">' + g.lines.map(lineHtml).join('') + '</ul></div>';
    }).join('');

    app.innerHTML = header() +
      '<p class="intro">' + C.pitch.title + '</p>' +
      '<section class="card lock">' +
        (sampleHtml ? '<p class="badge">免費試聽</p><p class="lock-sub">點一句，聽聽女孩的聲音 ↓</p>' + sampleHtml : '') +
        '<p class="badge">買家限定</p>' +
        '<h2 class="lock-title">買了這一冊，就能一起帶走</h2>' +
        '<ul class="perks">' + C.pitch.perks.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
        '<h2 class="lock-title">這一冊有這些頁面可以聽</h2>' +
        '<ul class="toc">' + C.toc.map(function (t) {
          return '<li><span class="pno">p.' + esc(t[0]) + '</span>' + esc(t[1]) + '</li>';
        }).join('') + '</ul>' +
        (buyHtml ? '<div class="buy">' + buyHtml + '</div>' : '') +
        '<form class="code-form" novalidate>' +
          '<p class="code-help">已經買了？從小誌上的「播放」圖示點進來，就會自動打開。<br>也可以輸入小誌上的解鎖碼：</p>' +
          '<div class="code-row"><input type="text" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" ' +
            'placeholder="解鎖碼" aria-label="解鎖碼" maxlength="20"><button class="code-btn" type="submit">解鎖</button></div>' +
          '<p class="form-msg" role="alert">' + (msg ? esc(msg) : '') + '</p>' +
        '</form>' +
      '</section>' + footer();

    var form = app.querySelector('.code-form');
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      var btn = form.querySelector('button');
      var out = form.querySelector('.form-msg');
      btn.disabled = true;
      out.textContent = '';
      try {
        if (await unlock(form.code.value)) { stop(); render(); return; }
        out.textContent = '解鎖碼不對，請再確認一次小誌上的碼。';
      } catch (err) {
        out.textContent = '沒有連上網路，請稍後再試一次。';
      }
      btn.disabled = false;
    });
  }

  /* ── 畫面：內容 ── */
  var PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>';
  var allWords = [];

  function lineHtml(l, i) {
    var who = l.who ? '<span class="who who-' + l.who + '">' + (l.who === 'B' ? '男' : '女') + '</span>' : '';
    return '<li><button type="button" class="line' + (l.heading ? ' heading' : '') + '" data-a="' + esc(l.a) + '" data-i="' + i + '">' +
      '<span class="ic">' + PLAY + '</span>' + who +
      '<span class="txt"><span class="ko">' + esc(l.ko) + '</span><span class="zh">' + esc(l.zh) + '</span></span></button></li>';
  }

  function wordHtml(l, i) {
    return '<li><button type="button" class="word line" data-a="' + esc(l.a) + '" data-i="' + i + '">' +
      '<span class="ic">' + PLAY + '</span><span class="txt"><span class="ko">' + esc(l.ko) + '</span>' +
      '<span class="zh">' + esc(l.zh) + '</span></span></button></li>';
  }

  function groupHtml(g, gi) {
    var head = '<div class="g-head">' + (g.label ? '<span class="g-label">' + esc(g.label) + '</span>' : '<span></span>') +
      '<button type="button" class="play-all">' + PLAY + (g.type === 'dialog' ? '播放整段對話' : '全部播放') + '</button></div>';
    var list;
    if (g.type === 'words') list = '<ul class="words">' + g.lines.map(wordHtml).join('') + '</ul>';
    else list = '<ul class="lines' + (g.type === 'dialog' ? ' dialog' : '') + '">' + g.lines.map(lineHtml).join('') + '</ul>';
    if (g.hidden) {
      list = '<button type="button" class="reveal-btn" aria-expanded="false">看腳本</button><div class="script" hidden>' + list + '</div>';
    }
    var extra = '';
    if (g.quiz) extra = '<div class="drill" data-kind="quiz"></div>';
    if (g.spell) extra = '<div class="drill" data-kind="spell"></div>';
    return '<div class="group" data-g="' + gi + '">' + head + list + extra + '</div>';
  }

  function render(target) {
    target = target || new URLSearchParams(location.search).get('p');
    allWords = [];
    data.pages.forEach(function (p) {
      p.groups.forEach(function (g) {
        if (g.type === 'words') g.lines.forEach(function (l) { allWords.push(l); });
      });
    });

    var nav = data.pages.map(function (p) {
      return '<a href="#" data-to="' + esc(p.id) + '">' + esc(p.id) + '</a>';
    }).join('');

    var showZh = load(':zh') !== '0';
    rate = load(':rate') === '0.8' ? 0.8 : 1;

    app.innerHTML = header() +
      '<p class="intro">點一句、聽一句，跟著女孩唸唸看！<br>上面的頁碼可以換到小誌的其他頁。</p>' +
      '<div class="bar">' +
        '<nav class="pages" aria-label="跳到小誌頁碼"><span class="bar-label">頁碼</span>' + nav + '</nav>' +
        '<div class="tools">' +
          '<button type="button" class="tog" data-t="zh" aria-pressed="' + showZh + '">中文</button>' +
          '<button type="button" class="tog" data-t="rate" aria-pressed="' + (rate !== 1) + '">慢速</button>' +
        '</div>' +
      '</div>' +
      '<section class="card toc-card" id="toc" hidden>' +
        '<h2 class="lock-title">想聽哪一頁？</h2>' +
        '<ul class="toc toc-links">' + data.pages.map(function (p) {
          return '<li><a href="#" data-to="' + esc(p.id) + '"><span class="pno">p.' + esc(p.id) + '</span>' + esc(p.title) + '</a></li>';
        }).join('') + '</ul>' +
      '</section>' +
      data.pages.map(function (p, pi) {
        return '<section class="card sec" id="p' + esc(p.id) + '" data-p="' + pi + '" hidden>' +
          '<h2 class="sec-title"><span class="pno">p.' + esc(p.id) + (p.also ? '–' + esc(p.also) : '') + '</span>' + esc(p.title) + '</h2>' +
          '<p class="timer" aria-live="off">⏱ 和女孩一起學了 <b class="t-min">不到 1</b> 分鐘</p>' +
          '<div class="tip-slot"></div>' +
          (p.lead ? '<p class="lead">' + esc(p.lead) + '</p>' : '') +
          p.groups.map(groupHtml).join('') +
          recordHtml(p) +
        '</section>';
      }).join('') + footer();

    if (!showZh) app.classList.add('no-zh');
    app.querySelectorAll('.drill').forEach(function (d) {
      if (d.dataset.kind === 'quiz') quizIntro(d); else spellIntro(d);
    });
    prefetch();

    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    var first = findPage(target);
    show(first ? first.id : null, !!first);
  }

  function findPage(id) {
    if (!id) return null;
    id = String(id).replace(/^0?(\d)$/, '0$1');
    for (var i = 0; i < data.pages.length; i++) {
      if (data.pages[i].id === id || data.pages[i].also === id) return data.pages[i];
    }
    return null;
  }

  /* ── 一次只顯示一頁 ── */
  var current = null;

  function show(id, scroll) {
    stop();
    timerPause();
    current = id;
    app.querySelectorAll('.sec, .toc-card').forEach(function (s) { s.hidden = true; });
    app.querySelectorAll('.pages a').forEach(function (a) {
      if (a.dataset.to === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var sec = id ? document.getElementById('p' + id) : document.getElementById('toc');
    sec.hidden = false;
    var url = location.pathname + (id ? '?p=' + id : '');
    history.replaceState(null, '', url);
    if (id) {
      tip(sec);
      timerStart(id);
      var chip = app.querySelector('.pages a[aria-current]');
      var nav = app.querySelector('.pages');
      if (chip) nav.scrollLeft = chip.offsetLeft - nav.offsetLeft - nav.clientWidth / 2 + chip.offsetWidth / 2;
    }
    if (scroll) {
      var bar = app.querySelector('.bar');
      setTimeout(function () { window.scrollTo(0, bar.offsetTop); }, 0);
    }
  }

  /* ── 計時（切到別的 App 會暫停；同一天同一頁會接著累加） ── */
  var tPage = null, tStart = 0, tTick = null;

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function tKey(id) { return ':time:' + today() + ':' + id; }
  function spent(id) {
    var ms = +(load(tKey(id)) || 0);
    if (id === tPage && tStart) ms += Date.now() - tStart;
    return ms;
  }
  function minutes(ms) { return Math.max(1, Math.round(ms / 60000)); }

  function paint() {
    if (!tPage) return;
    var sec = document.getElementById('p' + tPage);
    if (!sec) return;
    var ms = spent(tPage);
    sec.querySelector('.t-min').textContent = ms < 60000 ? '不到 1' : String(Math.floor(ms / 60000));
    var m = sec.querySelector('.r-min');
    if (m) m.textContent = minutes(ms);
  }

  function timerStart(id) {
    tPage = id;
    if (load(':done:' + today() + ':' + id)) {
      paint();
      markDone(document.getElementById('p' + id), true);
      return;
    }
    tStart = Date.now();
    paint();
    clearInterval(tTick);
    tTick = setInterval(paint, 10000);
  }

  function timerPause() {
    if (tPage && tStart) save(tKey(tPage), String(spent(tPage)));
    tStart = 0;
    clearInterval(tTick);
    paint();
  }

  document.addEventListener('visibilitychange', function () {
    if (!tPage) return;
    if (document.hidden) { if (tStart) timerPause(); }
    else if (!load(':done:' + today() + ':' + tPage)) { tStart = Date.now(); paint(); clearInterval(tTick); tTick = setInterval(paint, 10000); }
  });
  window.addEventListener('pagehide', function () { if (tStart) timerPause(); });

  /* ── 引導：第一次進來的小卡 ── */
  function tip(sec) {
    if (load(':tip')) return;
    save(':tip', '1');
    var slot = sec.querySelector('.tip-slot');
    slot.innerHTML = '<div class="tip"><button type="button" class="tip-close" aria-label="知道了">×</button>' +
      '<p class="tip-title">這一頁開始計時囉！</p>' +
      '<p>聽一聽、跟著唸、做做小練習，<br>最後到頁面最下面看看你花了幾分鐘，<br>寫進小誌第 20 頁的「學習記錄」。</p></div>';
  }

  /* ── 頁面最下面：今天的學習記錄 ── */
  function pickWord(p) {
    var c = [];
    p.groups.forEach(function (g) {
      g.lines.forEach(function (l) {
        var k = l.ko.replace(/[.?!,…]/g, '').trim();
        if (g.type === 'words' || k.replace(/\s/g, '').length <= 5) c.push(k);
      });
    });
    if (!c.length) c = allWords.map(function (w) { return w.ko; });
    return c[Math.floor(Math.random() * c.length)];
  }

  function recordHtml(p) {
    var d = new Date();
    var write = p.groups.some(function (g) { return g.spell; });
    function box(name, on) { return '<span class="r-box' + (on ? ' on' : '') + '">' + name + '</span>'; }
    return '<div class="record">' +
      '<p class="r-title">今天的學習記錄</p>' +
      '<p class="r-help">打開小誌第 20 頁「學習記錄」，把這一行寫上去吧！</p>' +
      '<div class="r-table">' +
        '<div class="r-h">日期</div><div class="r-h">做了什麼</div><div class="r-h">分鐘</div><div class="r-h">一個字</div>' +
        '<div class="r-c">' + (d.getMonth() + 1) + '/' + d.getDate() + '</div>' +
        '<div class="r-c r-boxes">' + box('聽', true) + box('讀', false) + box('寫', write) + '</div>' +
        '<div class="r-c"><b class="r-min">1</b> 分</div>' +
        '<div class="r-c"><span class="r-eg">例</span><span class="ko">' + esc(pickWord(p)) + '</span></div>' +
      '</div>' +
      '<p class="r-note">一個字可以寫上面的例子，也可以寫你自己記得的字。</p>' +
      '<button type="button" class="drill-start r-done">我寫好了</button>' +
      '<div class="r-after" hidden><p class="r-quote">這些小小的時間，<br>都是你靠近韓文的證明。</p>' +
        '<button type="button" class="mini r-again">再多學一下（繼續計時）</button></div>' +
    '</div>';
  }

  function markDone(sec, done) {
    sec.querySelector('.r-done').hidden = done;
    sec.querySelector('.r-after').hidden = !done;
    sec.querySelector('.timer').classList.toggle('paused', done);
  }

  function groupOf(el) {
    var sec = el.closest('.sec');
    var g = el.closest('.group');
    return data.pages[+sec.dataset.p].groups[+g.dataset.g];
  }

  app.addEventListener('click', function (e) {
    var t = e.target.closest('button, a[data-to]');
    if (!t) return;
    if (!data && !t.closest('.sample')) return;

    if (t.dataset.to) {
      e.preventDefault();
      show(t.dataset.to, true);
      return;
    }
    if (t.classList.contains('tip-close')) {
      t.closest('.tip').remove();
      return;
    }
    if (t.classList.contains('r-done')) {
      timerPause();
      save(':done:' + today() + ':' + current, '1');
      markDone(t.closest('.sec'), true);
      return;
    }
    if (t.classList.contains('r-again')) {
      drop(':done:' + today() + ':' + current);
      markDone(t.closest('.sec'), false);
      timerStart(current);
      return;
    }
    if (t.classList.contains('line')) {
      if (t.classList.contains('is-playing')) { stop(); return; }
      playList([{ a: t.dataset.a, el: t }], 0);
      return;
    }
    if (t.classList.contains('play-all')) {
      if (t.classList.contains('is-running')) { stop(); return; }
      var box = t.closest('.group');
      var btns = box.querySelectorAll('.line');
      var items = [];
      btns.forEach(function (b) { items.push({ a: b.dataset.a, el: b }); });
      playAllWithButton(t, items, t.dataset.gap ? +t.dataset.gap : (groupOf(t).type === 'dialog' ? 450 : 700));
      return;
    }
    if (t.classList.contains('reveal-btn')) {
      var sc = t.nextElementSibling;
      var open = sc.hidden;
      sc.hidden = !open;
      t.setAttribute('aria-expanded', String(open));
      t.textContent = open ? '收起腳本' : '看腳本';
      return;
    }
    if (t.classList.contains('tog')) {
      var on = t.getAttribute('aria-pressed') !== 'true';
      t.setAttribute('aria-pressed', String(on));
      if (t.dataset.t === 'zh') { app.classList.toggle('no-zh', !on); save(':zh', on ? '1' : '0'); }
      else { rate = on ? 0.8 : 1; audio.playbackRate = rate; save(':rate', String(rate)); }
    }
  });

  async function playAllWithButton(btn, items, gap) {
    var p = playList(items, gap);
    btn.classList.add('is-running');
    await p;
    btn.classList.remove('is-running');
  }

  /* ── 練習一：聽音選意思 ── */
  function best(id, score, total) {
    var k = ':best:' + id;
    var old = +(load(k) || 0);
    if (score > old) save(k, String(score));
    return Math.max(old, score) + ' / ' + total;
  }

  function drillId(box) { return box.closest('.sec').id; }

  function quizIntro(box) {
    var g = groupOf(box);
    var b = load(':best:' + drillId(box));
    box.innerHTML = '<div class="drill-head"><span class="drill-title">小練習｜聽音選意思</span>' +
      (b ? '<span class="drill-best">最佳 ' + b + ' / ' + g.lines.length + '</span>' : '') + '</div>' +
      '<p class="drill-help">聽一個單字，選出它的中文意思。</p>' +
      '<button type="button" class="drill-start">開始練習</button>';
    box.querySelector('.drill-start').onclick = function () { quizRun(box, g); };
  }

  function quizRun(box, g) {
    var order = shuffle(g.lines);
    var n = 0, score = 0;

    function ask() {
      var w = order[n];
      var wrong = shuffle(allWords.filter(function (x) { return x.zh !== w.zh; }).map(function (x) { return x.zh; }))
        .filter(function (v, i, a) { return a.indexOf(v) === i; }).slice(0, 3);
      var opts = shuffle(wrong.concat([w.zh]));
      box.innerHTML = '<div class="drill-head"><span class="drill-title">聽音選意思</span>' +
        '<span class="drill-best">' + (n + 1) + ' / ' + order.length + '</span></div>' +
        '<button type="button" class="big-play">' + PLAY + '<span>再聽一次</span></button>' +
        '<div class="opts">' + opts.map(function (o) {
          return '<button type="button" class="opt-btn">' + esc(o) + '</button>';
        }).join('') + '</div>' +
        '<p class="drill-msg" aria-live="polite"></p>';
      var bp = box.querySelector('.big-play');
      bp.onclick = function () { playList([{ a: w.a, el: bp }], 0); };
      playList([{ a: w.a, el: bp }], 0);
      box.querySelectorAll('.opt-btn').forEach(function (o) {
        o.onclick = function () {
          var ok = o.textContent === w.zh;
          if (ok) score++;
          box.querySelectorAll('.opt-btn').forEach(function (x) {
            x.disabled = true;
            if (x.textContent === w.zh) x.classList.add('right');
          });
          if (!ok) o.classList.add('wrong');
          box.querySelector('.drill-msg').innerHTML = (ok ? '答對了！' : '答案是「' + esc(w.zh) + '」') +
            '　<span class="ko">' + esc(w.ko) + '</span>';
          var nx = document.createElement('button');
          nx.type = 'button';
          nx.className = 'drill-start';
          nx.textContent = n + 1 < order.length ? '下一題' : '看結果';
          nx.onclick = function () { n++; if (n < order.length) ask(); else done(); };
          box.appendChild(nx);
        };
      });
    }

    function done() {
      stop();
      var b = best(drillId(box), score, order.length);
      box.innerHTML = '<div class="drill-head"><span class="drill-title">聽音選意思</span></div>' +
        '<p class="result">答對 <b>' + score + '</b> / ' + order.length + '</p>' +
        '<p class="drill-help center-t">' + (score === order.length ? '全對！女孩幫你拍拍手 👏' : '最佳紀錄 ' + b) + '</p>' +
        '<button type="button" class="drill-start">再玩一次</button>';
      box.querySelector('.drill-start').onclick = function () { quizRun(box, g); };
    }
    ask();
  }

  /* ── 練習二：聽音拼字 ── */
  var CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  var JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  var JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  function jamo(word) {
    var out = [];
    for (var i = 0; i < word.length; i++) {
      var c = word.charCodeAt(i) - 0xAC00;
      if (c < 0 || c > 11171) continue;
      out.push(CHO[Math.floor(c / 588)], JUNG[Math.floor((c % 588) / 28)]);
      if (c % 28) out.push(JONG[c % 28]);
    }
    return out;
  }

  function compose(seq) {
    var s = '';
    var i = 0;
    while (i < seq.length) {
      var l = CHO.indexOf(seq[i]);
      var v = i + 1 < seq.length ? JUNG.indexOf(seq[i + 1]) : -1;
      if (l >= 0 && v >= 0) {
        i += 2;
        var t = 0;
        if (i < seq.length && JONG.indexOf(seq[i]) > 0 && !(i + 1 < seq.length && JUNG.indexOf(seq[i + 1]) >= 0)) {
          t = JONG.indexOf(seq[i]);
          i++;
        }
        s += String.fromCharCode(0xAC00 + l * 588 + v * 28 + t);
      } else {
        s += seq[i];
        i++;
      }
    }
    return s;
  }

  function spellIntro(box) {
    var g = groupOf(box);
    var b = load(':best:' + drillId(box));
    box.innerHTML = '<div class="drill-head"><span class="drill-title">小練習｜聽音拼字</span>' +
      (b ? '<span class="drill-best">最佳 ' + b + ' / ' + g.lines.length + '</span>' : '') + '</div>' +
      '<p class="drill-help">聽一個單字，用下面的字母把它拼出來。</p>' +
      '<button type="button" class="drill-start">開始練習</button>';
    box.querySelector('.drill-start').onclick = function () { spellRun(box, g); };
  }

  function spellRun(box, g) {
    var order = shuffle(g.lines);
    var n = 0, score = 0;
    var EXTRA = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅎㅏㅓㅗㅜㅡㅣ';

    function ask() {
      var w = order[n];
      var target = jamo(w.ko);
      var pool = EXTRA.split('').filter(function (c) { return target.indexOf(c) < 0; });
      var tiles = shuffle(target.concat(shuffle(pool).slice(0, 3)));
      var picked = [];
      var tries = 0;

      box.innerHTML = '<div class="drill-head"><span class="drill-title">聽音拼字</span>' +
        '<span class="drill-best">' + (n + 1) + ' / ' + order.length + '</span></div>' +
        '<button type="button" class="big-play">' + PLAY + '<span>再聽一次</span></button>' +
        '<p class="drill-help center-t">提示：' + esc(w.zh) + '</p>' +
        '<div class="spell-out ko" aria-live="polite"></div>' +
        '<div class="tiles">' + tiles.map(function (c, i) {
          return '<button type="button" class="tile ko" data-i="' + i + '">' + c + '</button>';
        }).join('') + '</div>' +
        '<div class="spell-tools"><button type="button" class="mini back">⌫ 刪一個</button>' +
        '<button type="button" class="mini clear">重來</button></div>' +
        '<p class="drill-msg" aria-live="polite"></p>' +
        '<button type="button" class="drill-start check-btn">確認</button>';

      var out = box.querySelector('.spell-out');
      var msg = box.querySelector('.drill-msg');
      var bp = box.querySelector('.big-play');
      function show() { out.textContent = compose(picked.map(function (i) { return tiles[i]; })); }
      bp.onclick = function () { playList([{ a: w.a, el: bp }], 0); };
      playList([{ a: w.a, el: bp }], 0);

      box.querySelectorAll('.tile').forEach(function (b) {
        b.onclick = function () { picked.push(+b.dataset.i); b.disabled = true; msg.textContent = ''; show(); };
      });
      box.querySelector('.back').onclick = function () {
        var i = picked.pop();
        if (i !== undefined) box.querySelector('.tile[data-i="' + i + '"]').disabled = false;
        show();
      };
      box.querySelector('.clear').onclick = function () {
        picked = [];
        box.querySelectorAll('.tile').forEach(function (b) { b.disabled = false; });
        show();
      };
      box.querySelector('.check-btn').onclick = function () {
        var ok = compose(picked.map(function (i) { return tiles[i]; })) === w.ko;
        if (ok) {
          if (tries === 0) score++;
          finishWord('答對了！', true);
        } else {
          tries++;
          out.classList.remove('shake'); void out.offsetWidth; out.classList.add('shake');
          if (tries >= 2) finishWord('答案是', false);
          else msg.textContent = '還差一點，再聽一次試試看！';
        }
      };

      function finishWord(text, ok) {
        out.textContent = w.ko;
        out.classList.toggle('good', ok);
        msg.innerHTML = text + (ok ? '' : '「<span class="ko">' + esc(w.ko) + '</span>」');
        box.querySelectorAll('.tile, .mini').forEach(function (b) { b.disabled = true; });
        var c = box.querySelector('.check-btn');
        c.textContent = n + 1 < order.length ? '下一題' : '看結果';
        c.onclick = function () { n++; if (n < order.length) ask(); else done(); };
      }
    }

    function done() {
      stop();
      var b = best(drillId(box), score, order.length);
      box.innerHTML = '<div class="drill-head"><span class="drill-title">聽音拼字</span></div>' +
        '<p class="result">一次就拼對 <b>' + score + '</b> / ' + order.length + '</p>' +
        '<p class="drill-help center-t">' + (score === order.length ? '全對！你已經會拼這些字了 👏' : '最佳紀錄 ' + b) + '</p>' +
        '<button type="button" class="drill-start">再玩一次</button>';
      box.querySelector('.drill-start').onclick = function () { spellRun(box, g); };
    }
    ask();
  }

  /* ── 開始 ── */
  async function init() {
    app.innerHTML = header() + '<p class="intro">打開中…</p>';
    var hash = '';
    try { hash = decodeURIComponent(location.hash.slice(1)); } catch (e) { hash = ''; }
    var code = hash || load('') || '';
    try {
      meta = await (await fetch('data/meta.json', { cache: 'no-cache' })).json();
      if (code && await unlock(code)) { render(); return; }
    } catch (e) {
      app.innerHTML = header() + '<p class="intro">沒有連上網路，請稍後再重新整理一次。</p>';
      return;
    }
    if (!hash && code) drop('');
    if (hash) history.replaceState(null, '', location.pathname + location.search);
    var sample = [];
    try { sample = await (await fetch('data/sample.json', { cache: 'no-cache' })).json(); } catch (e) { sample = []; }
    locked(hash ? '這個連結的解鎖碼不對，請從小誌上的播放圖示再點一次，或輸入解鎖碼。' : '', sample);
  }

  if (!window.crypto || !crypto.subtle) {
    app.innerHTML = header() + '<p class="intro">這個瀏覽器太舊了，請改用手機內建的 Safari 或 Chrome 打開。</p>';
  } else {
    init();
  }
})();
