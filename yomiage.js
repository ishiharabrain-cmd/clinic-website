/* ページの読み上げ。お使いの端末や閲覧ソフトの読み上げの声を使う。声がない端末ではボタンを出さない */
(function () {
  var S = window.speechSynthesis, D = document;
  if (!S || !window.SpeechSynthesisUtterance) return;
  var list = [], at = 0, run = 0, now = null, from = null, lang = 'ja', bar = null, keep = null, cut = 0, dog = 0;
  /* iPhone・iPad。声を指定すると鳴らないことがあるので、言葉の種類だけを伝える */
  var IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
  var W = {
    ja: { name: '読み上げ', stop: '止める', on: 'つづきを読む', end: '終わる', img: '画像。', ng: 'この端末では、読み上げができませんでした。', hint: '音が出ないときは、マナーモード（消音）を切って、音量を上げてください。' },
    en: { name: 'Listen', stop: 'Stop', on: 'Continue', end: 'Close', img: 'Image. ', ng: 'Reading aloud did not work on this device.', hint: 'No sound? Turn off silent mode and turn up the volume.' }
  };
  function shown(e) { return e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }
  /* 見えている文を、段落ごとに集める。ふりがなと飾りは読まない */
  function collect(main) {
    var out = [], last = null;
    function add(block, text) {
      if (last && last.el === block) last.text += text;
      else { last = { el: block, text: text }; out.push(last); }
    }
    (function walk(node, block) {
      for (var n = node.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) { if (n.nodeValue.trim()) add(block, n.nodeValue); continue; }
        if (n.nodeType !== 1) continue;
        var tag = n.tagName.toLowerCase();
        if (/^(script|style|noscript|rt|rp|nav)$/.test(tag) || n.getAttribute('aria-hidden') === 'true') continue;
        if (tag === 'br') { if (last) last.text += ' '; continue; }
        if (!shown(n)) continue;
        if (tag === 'img' || tag === 'svg') {
          var a = n.getAttribute(tag === 'img' ? 'alt' : 'aria-label');
          if (a) { last = null; add(n, W[lang].img + a); last = null; }
          continue;
        }
        var inline = /^(inline|ruby)/.test(getComputedStyle(n).display) && getComputedStyle(n).display !== 'inline-block';
        if (!inline) last = null;
        walk(n, inline ? block : n);
        if (!inline) last = null;
      }
    })(main, main);
    var parts = [];
    out.forEach(function (o) {
      var t = o.text.replace(/\s+/g, ' ').trim();
      (t.match(lang === 'ja' ? /[^。！？]+[。！？]*/g : /[^.!?]+[.!?]*/g) || []).forEach(function (s) {
        if (/[^\s、。・｜|›‹→]/.test(s)) parts.push({ el: o.el, text: s });
      });
    });
    return parts;
  }
  /* 止める命令の直後に読む命令を出すと、iPhone では読み上げが捨てられる。読んでいるときだけ止め、止めた時刻を覚えておく */
  function hush() {
    clearTimeout(dog);
    if (S.speaking || S.pending) { S.cancel(); cut = Date.now(); }
  }
  function voice() {
    var v = S.getVoices().filter(function (x) { return x.lang.toLowerCase().replace('_', '-').indexOf(lang) === 0; });
    return v.filter(function (x) { return x.localService; })[0] || v[0] || null;
  }
  function mark(el) {
    if (now) now.classList.remove('yomi');
    now = el;
    if (!el) return;
    el.classList.add('yomi');
    var r = el.getBoundingClientRect();
    if (r.top < 90 || r.bottom > innerHeight - 110) el.scrollIntoView({ block: r.height > innerHeight * 0.6 ? 'start' : 'center' });
  }
  function button(text, fn) {
    var b = D.createElement('button');
    b.type = 'button'; b.textContent = text; b.addEventListener('click', fn);
    return b;
  }
  function show(items, text, hint) {
    if (!bar) { bar = D.createElement('div'); bar.className = 'yomibar'; bar.setAttribute('role', 'region'); D.body.appendChild(bar); }
    bar.setAttribute('aria-label', W[lang].name);
    bar.textContent = '';
    if (text) { var p = D.createElement('p'); p.setAttribute('role', 'alert'); p.textContent = text; bar.appendChild(p); }
    items.forEach(function (b) { bar.appendChild(b); });
    if (hint) { var q = D.createElement('p'); q.className = 'yomihint'; q.textContent = hint; bar.appendChild(q); }
    D.documentElement.classList.add('yomi-on');
    items[0].focus({ preventScroll: true });
  }
  function close(back) {
    run++; hush(); mark(null);
    if (bar) { bar.remove(); bar = null; }
    D.documentElement.classList.remove('yomi-on');
    if (back && from) from.focus();
  }
  function fail() { run++; hush(); mark(null); show([button(W[lang].end, function () { close(true); })], W[lang].ng); }
  function stop() {
    run++; hush();
    show([button(W[lang].on, play), button(W[lang].end, function () { close(true); })]);
  }
  function next(id, again) {
    if (id !== run) return;
    if (at >= list.length) { close(true); return; }
    var u = keep = new SpeechSynthesisUtterance(list[at].text), v = IOS || again ? null : voice(), begun = false;
    u.lang = lang === 'ja' ? 'ja-JP' : 'en-GB'; u.rate = 0.9;
    if (v) { u.voice = v; u.lang = v.lang; }
    u.onstart = function () { begun = true; clearTimeout(dog); };
    u.onend = function () { if (id === run && keep === u) { clearTimeout(dog); at++; next(id); } };
    u.onerror = function (e) { if (id === run && keep === u && e.error !== 'canceled' && e.error !== 'interrupted') fail(); };
    mark(list[at].el);
    if (S.paused) S.resume();
    S.speak(u);
    /* 始まらないときは、一度だけやり直す。それでもだめなら知らせる */
    clearTimeout(dog);
    dog = setTimeout(function () {
      if (id !== run || begun) return;
      if (again) { fail(); return; }
      keep = null; S.cancel();
      setTimeout(function () { next(id, true); }, 350);
    }, 3000);
  }
  function play() {
    hush();
    var id = ++run, wait = cut + 350 - Date.now();
    if (!IOS && S.getVoices().length && !voice()) { fail(); return; }
    show([button(W[lang].stop, stop)], '', IOS ? W[lang].hint : '');
    if (wait > 0) setTimeout(function () { next(id); }, wait); else next(id);
  }
  S.getVoices(); /* 先に声の一覧を用意させる */
  D.querySelectorAll('[data-yomi]').forEach(function (b) {
    b.hidden = false;
    b.addEventListener('click', function () {
      from = b; lang = b.getAttribute('data-yomi');
      list = collect((b.closest('[data-page]') || D).querySelector('main')); at = 0;
      play();
    });
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && bar) close(true); });
  addEventListener('pagehide', function () { close(false); });
  addEventListener('hashchange', function () { if (bar && D.querySelector('[data-page]')) close(false); });
})();
