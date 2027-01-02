/* 相談フォーム。入力した内容は、送るまでこの画面の中だけにあり、端末にも残さない。
   受け口は Apps Script（コードは非公開の ishihara-workspace/apps/soudan-form）。選択肢の言葉を変えるときは、受け口もそろえる */
(function () {
  /* 受け口のURLと、Turnstile のサイトキー（どちらも公開してよいもの。秘密鍵はここに書かない） */
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycby-JpKfFx0LD0RinMoon86RGotNX1QxHa0n4lKAWxd6c9oAhPVh_7l6vabdAvJ_M_dckw/exec', SITEKEY = '0x4AAAAAAHNucjaG-mI-m7KA';
  var D = document, f = D.querySelector('form'), secs = [].slice.call(D.querySelectorAll('[data-s]')), now = 0, back = false, LAST = 9, KOTOWARI = 11;
  var foot = D.querySelector('.ashi'), next = foot.querySelector('.tsugi'), prog = D.querySelector('.susumi');
  function $(i) { return D.getElementById(i); }
  function els(n) { return [].slice.call(f.querySelectorAll('[name="' + n + '"]')); }
  function val(n) { return els(n).filter(function (e) { return /radio|checkbox/.test(e.type) ? e.checked : e.value.trim(); }).map(function (e) { return e.value.trim(); }); }
  function one(n) { return val(n)[0] || ''; }
  function has(n, v) { return val(n).indexOf(v) >= 0; }
  function num(v) { return v.normalize('NFKC').replace(/[^0-9]/g, ''); }
  function self() { return one('who') === '自分のこと'; }
  function birth() {
    var base = { 西暦: 0, 大正: 1911, 昭和: 1925, 平成: 1988, 令和: 2018 }, max = { 西暦: 9999, 大正: 15, 昭和: 64, 平成: 31, 令和: 99 }, g = one('gengo');
    var y = +num(one('by')), m = +num(one('bm')), d = +num(one('bd'));
    if (!y || !m || !d) return { e: '年・月・日を、数字で入れてください。' };
    var Y = base[g] + y, t = new Date(Y, m - 1, d), n = new Date(), a = n.getFullYear() - Y - (n < new Date(n.getFullYear(), m - 1, d) ? 1 : 0);
    if (y > max[g] || t.getFullYear() !== Y || t.getMonth() !== m - 1 || t.getDate() !== d || a < 0 || a > 120) return { e: '生年月日を、もう一度お確かめください。' };
    return { iso: Y + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2), s: (g === '西暦' ? '' : g) + y + '年' + m + '月' + d + '日（' + a + '歳）' };
  }
  /* 症状がどれもなく、気持ちのご相談だけの方は、次のページ（KOTOWARI）で、今はお受けできないことと、ほかの相談先をご案内する */
  function denwa() { return has('kizuki', 'どれもない') && has('what', '気持ちの落ち込みや不安'); }
  function koto() { return (val('kizuki').length ? [has('kizuki', 'どれもない') ? '脳の症状は特にない' : '脳の症状に心当たりがある'] : []).concat(val('nou'), val('what')); }
  function t(n, m) { return [n, one(n) ? '' : m]; }
  function pick(n, m) { return [n, val(n).length ? '' : m]; }
  var ONE = 'どれか1つを選んでください。', ANY = '1つ以上選んでください。';
  var rule = {
    1: function () { return [pick('who', ONE), pick('hope', ANY + '迷うときは「まず相談したい」を選んでください。')]; },
    2: function () { return [['kizuki', val('kizuki').length || val('nou').length ? '' : ANY + 'ないときは「どれもない」を選んでください。']]; },
    3: function () { return [['what', denwa() ? '今は、このご相談をお受けできません。' : '']]; },
    4: function () { return [t('pname', 'お名前を入れてください。'), t('kana', 'ふりがなを入れてください。'), ['birth', birth().e || '', 'by']]; },
    5: function () { return [pick('area', ONE), one('area') === '仙台市の外' ? t('city', '市町村の名前を入れてください。') : ['city', ''], t('addr', '町名と番地を入れてください。')]; },
    6: function () { var n = num(one('tel')); return [self() ? ['cname', ''] : t('cname', 'お電話に出る方のお名前を入れてください。'), ['tel', !n ? '電話番号を入れてください。' : /^0\d{9,10}$/.test(n) ? '' : '電話番号の数字が足りないか、多いようです。もう一度お確かめください。'], pick('time', ANY), pick('reply', ANY), ['mail', !has('reply', 'メール') ? '' : !one('mail') ? 'メールアドレスを入れてください。' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(one('mail').normalize('NFKC')) ? '' : 'メールアドレスを、もう一度お確かめください。']]; },
    7: function () { return [pick('past', ONE + '迷うときは「わからない」を選んでください。')]; },
    8: function () { return [pick('intro', ONE), one('intro') === 'いる' ? t('iname', 'ご紹介者のお名前を入れてください。') : ['iname', '']]; },
    9: function () { return [pick('ok', '上の説明を読んで、「読みました。同意します」を押してください。')]; }
  };
  function check(n, quiet, only) {
    var first = null;
    (rule[n] ? rule[n]() : []).forEach(function (r) {
      if (only && !$('e-' + r[0]).textContent) return;
      var e = els(r[2] || r[0])[0];
      if (!quiet) { $('e-' + r[0]).textContent = r[1]; if (!/radio|checkbox/.test(e.type)) { if (r[1]) e.setAttribute('aria-invalid', 'true'); else e.removeAttribute('aria-invalid'); } }
      if (r[1] && !first) first = e;
    });
    return first;
  }
  function sum() {
    var J = function (n) { return val(n).join('、'); }, box = $('matome'); box.textContent = '';
    [[1, 'どなたのご相談', [['どなたのこと', J('who')], ['ご希望', J('hope')]]],
     [2, '気になる症状', [['', val('kizuki').concat(val('nou')).map(function (v) { return v === '脳の症状があるか分からない' ? '症状があるかどうか分からない' : v; }).join('、')]]],
     [3, 'くわしいこと', [['ほかにお困りのこと', J('what')], ['症状や、心配なこと', one('memo')]]],
     [4, '診察を受ける方', [['お名前', one('pname') + '（' + one('kana') + '）'], ['生年月日', birth().s]]],
     [5, 'ご住所', [['', (one('area') === '仙台市の外' ? one('city') : '仙台市' + one('area')) + ' ' + one('addr')]]],
     [6, 'ご連絡先', [['お電話に出る方', self() ? 'ご本人' : one('cname') + (one('rel') ? '（' + one('rel') + '）' : '')], ['電話番号', one('tel')], ['お電話しやすい時間', J('time')], ['返信の方法', J('reply')], ...(has('reply', 'メール') ? [['メールアドレス', one('mail')]] : [])].concat(has('hope', '外来を受診したい') ? [['外来のご希望の曜日', J('day')]] : [], has('hope', '家に来てほしい') ? [['訪問がむずかしい曜日', J('ngday')]] : [])],
     [7, 'これまでの病院とお薬', [['今回の症状での受診・診断', one('past') + (one('past') === 'ある' && one('hosp') ? '（' + one('hosp') + '）' : '')], ...(one('past') === 'ある' ? [['診断された病名', one('dx')]] : []), ['ほかに通っている病院', one('other')], ['飲んでいるお薬', one('drug')], ['アレルギー', one('alle')], ['かかりつけ医', one('kakari')]]],
     [8, 'ご紹介者と介護保険', [['ご紹介者', one('intro') === 'いる' ? one('iname') : 'いない'], ['介護保険の認定', one('kaigo')], ['ケアマネジャー', one('cm')], ['地域包括支援センター', one('hokatsu')]]]
    ].forEach(function (g) {
      var d = D.createElement('div'), h = D.createElement('h2'), b = D.createElement('button'), l = D.createElement('dl'), w = D.createElement('div');
      w.className = 'midashi'; h.textContent = g[1]; b.type = 'button'; b.className = 'nao'; b.textContent = '直す'; b.setAttribute('aria-label', g[1] + 'を直す'); b.onclick = function () { back = true; go(g[0]); };
      g[2].forEach(function (r) { var x = D.createElement('dt'), y = D.createElement('dd'); x.textContent = r[0] || g[1]; if (!r[0]) x.className = 'yomu'; y.textContent = r[1] || '（記入なし）'; l.append(x, y); });
      w.append(h, b); d.append(w, l); box.appendChild(d);
    });
  }
  function draw(n, quiet) {
    D.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); /* 読み上げ中なら止める */
    now = n; if (n === LAST) { back = false; sum(); }
    secs.forEach(function (s) { s.hidden = +s.dataset.s !== n; });
    foot.hidden = n < 1 || n > LAST; prog.hidden = foot.hidden; hints();
    next.textContent = n === LAST ? 'この内容で送る' : back ? '確認の画面へ' : '次へ';
    if (!prog.hidden) { $('ima').textContent = n < LAST ? '質問 ' + n + '（全部で8つ）' : '最後の確認'; prog.querySelector('i').style.width = n / LAST * 100 + '%'; }
    say(''); $('hito').hidden = n !== LAST; if (n === LAST) human();
    if (!quiet) { scrollTo(0, 0); secs[n].querySelector('h1').focus({ preventScroll: true }); }
  }
  /* スマホの「戻る」でも、1つ前の質問に戻れるようにする */
  function go(n) { location.hash = 's' + n; }
  function clear() { f.reset(); D.querySelectorAll('.err').forEach(function (e) { e.textContent = ''; }); D.querySelectorAll('[aria-invalid]').forEach(function (e) { e.removeAttribute('aria-invalid'); }); hints(); }
  addEventListener('hashchange', function () {
    var n = Math.min(KOTOWARI, parseInt(location.hash.slice(2), 10) || 0), no = n === KOTOWARI;
    if (done) { if (n !== LAST + 1) location.replace('#s' + (LAST + 1)); return; }
    if (no && !denwa()) { location.replace('#s' + Math.min(now, 3)); return; }
    if ((n > LAST && !no) || busy) { location.replace('#s' + now); return; } /* 送らずに完了の画面へは行けない */
    for (var i = 1; i < (no ? 3 : n); i++) if (check(i, true)) { location.replace('#s' + i); return; }
    draw(n);
  });
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    if (now === 3 && denwa()) { go(KOTOWARI); return; }
    var bad = check(now); if (bad) { bad.focus(); return; }
    if (now === LAST) { send(); return; }
    go(back ? LAST : now + 1);
  });
  /* ---------- 送る ---------- */
  var opened = Date.now(), id = newId(), token = '', again = false, ask = false, widget = null, busy = false, done = false;
  function newId() { var a = new Uint8Array(16); crypto.getRandomValues(a); return [].map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  var TEL = 'お手数ですが、お電話（050-3645-4567）でご相談ください。';
  var SAY = {
    box: '「この内容で送る」の上にある、「私はロボットではありません」の四角を押してください。そのあと、もう一度「この内容で送る」を押してください。',
    robot: '人が送っているかどうかの確認ができませんでした。少し待ってから、もう一度「この内容で送る」を押してください。うまくいかないときは、お電話（050-3645-4567）でご相談ください。',
    retry: '今、混み合っています。少し待ってから、もう一度「この内容で送る」を押してください。',
    link: 'ホームページのアドレス（URL）が入っていると送れません。アドレスを消してから、もう一度お送りください。',
    input: '受け付けられない内容がありました。入力した内容を、もう一度お確かめください。うまくいかないときは、お電話（050-3645-4567）でご相談ください。',
    busy: '今、フォームの受付が混み合っています。' + TEL,
    server: '受け付けができませんでした。' + TEL,
    net: '届いたかどうかを確かめられませんでした。電波の良いところで、もう一度「この内容で送る」を押してください。2回押しても、二重には届きません。'
  };
  function say(code) { $('e-send').textContent = code ? SAY[code] || SAY.server : ''; }
  /* 人かどうかの確認。最後の確認の画面で初めて読み込む */
  function human() {
    if (widget !== null) { if (again) { again = false; window.turnstile.reset(widget); } return; } /* 確認の途中ではやり直さない */
    if (window.turnstile) { put(); return; }
    if (D.getElementById('ts')) return;
    var s = D.createElement('script'); s.id = 'ts'; s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.onload = put; s.onerror = function () { s.remove(); }; D.head.appendChild(s);
  }
  function put() {
    widget = window.turnstile.render('#hito', { sitekey: SITEKEY, action: 'soudan', language: 'ja', size: 'flexible', appearance: 'interaction-only',
      callback: function (t) { token = t; ask = false; say(''); }, 'before-interactive-callback': function () { ask = true; }, 'expired-callback': function () { token = ''; again = true; human(); }, 'error-callback': function () { token = ''; again = true; return true; } });
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function state(on) { busy = on; next.disabled = on; D.querySelector('.modoru').disabled = on; next.textContent = on ? '送っています…' : 'この内容で送る'; }
  async function send() {
    if (busy || done) return;
    say(''); state(true);
    for (var i = 0; i < 40 && !token && !ask; i++) { human(); await wait(500); }
    if (!token) { state(false); say(ask ? 'box' : 'robot'); return; }
    var p = { id: id, token: token, sec: Math.round((Date.now() - opened) / 1000), website: one('website'), birth: birth().iso };
    ['who', 'memo', 'pname', 'kana', 'area', 'addr', 'tel', 'past', 'other', 'drug', 'alle', 'kakari', 'intro', 'kaigo', 'cm', 'hokatsu', 'ok'].forEach(function (n) { p[n] = one(n); });
    ['hope', 'time', 'reply'].forEach(function (n) { p[n] = val(n); }); p.what = koto(); p.kizuki = val('kizuki');
    /* 画面に出ていない欄は送らない */
    p.day = has('hope', '外来を受診したい') ? val('day') : []; p.ngday = has('hope', '家に来てほしい') ? val('ngday') : []; p.mail = has('reply', 'メール') ? one('mail') : ''; p.cname = self() ? '' : one('cname'); p.rel = self() ? '' : one('rel'); p.city = one('area') === '仙台市の外' ? one('city') : ''; p.hosp = one('past') === 'ある' ? one('hosp') : ''; p.dx = one('past') === 'ある' ? one('dx') : ''; p.iname = one('intro') === 'いる' ? one('iname') : '';
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 45000), r = null;
    try { r = await (await fetch(ENDPOINT, { method: 'POST', body: JSON.stringify(p), signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })).json(); } catch (e) { r = null; }
    clearTimeout(timer); token = ''; again = true; state(false); /* 確認のしるしは1回きり */
    if (r && r.ok && r.no) { done = true; $('no').textContent = r.no; clear(); draw(LAST + 1); history.replaceState(null, '', '#s' + (LAST + 1)); return; }
    say(r ? r.code : 'net'); human();
  }
  D.querySelector('.modoru').onclick = function () { go(back ? LAST : now - 1); };
  D.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { go(+b.dataset.go); }; });
  function note(id, list) { var k = $(id), s = list.filter(Boolean); if (k.textContent === s.join('')) return; k.textContent = ''; s.forEach(function (x) { var p = D.createElement('span'); p.textContent = x; k.appendChild(p); }); }
  function hints() {
    var me = self(), nz = $('nozo'), home = has('hope', '家に来てほしい'), out = one('area') === '仙台市の外';
    nz.hidden = me; if (me) nz.querySelector('input').checked = false; /* ご自分の相談のときは出さない */
    $('k-cname').hidden = me; $('k-rel').hidden = me; $('k-city').hidden = !out; $('k-hosp').hidden = $('k-dx').hidden = one('past') !== 'ある'; $('k-kuwa').hidden = denwa();
    note('s-kizuki', [(has('kizuki', '手足に力が入りにくい、まひがある') || has('kizuki', '飲み込みにくい、むせる、ろれつが回らない')) && '急に始まったときは、このフォームで待たずに、すぐに救急車（119番）を呼んでください。']); $('g-day').hidden = !has('hope', '外来を受診したい'); $('g-ngday').hidden = !home; $('k-mail').hidden = !has('reply', 'メール'); $('k-iname').hidden = one('intro') !== 'いる';
    note('s-hope', [home && '訪問診療は、ご自宅で暮らし続けたい方が対象です。すでに主治医がいる方と、施設に入所している方は、原則としてお受けしていません。迷うときは、そのままお進みください。']);
    note('s-what', [has('what', '本人が受診を望んでいない') && 'ご本人が望んでいないときも、まずはご家族や支援している方からご相談ください。']);
    note('s-area', [out && home && '訪問診療は、仙台市の外では、仙塩地区の一部に、ご紹介のある方に限って伺っています。']);
    note('s-past', [one('past') === 'ある' && '精神科や脳神経内科などにかかった方は、受診のときに紹介状が必要です。今、手元になくても、お申し込みいただけます。']);
  }
  f.addEventListener('change', function (e) {
    var nashi = { kizuki: 'どれもない', nou: 'どれもない', day: 'どの曜日でもよい', ngday: '特にない' }[e.target.name], g = e.target.name === 'nou' || e.target.name === 'kizuki' ? els('kizuki').concat(els('nou')) : els(e.target.name);
    if (nashi && e.target.checked) g.forEach(function (x) { if (x !== e.target && (e.target.value === nashi || x.value === nashi)) x.checked = false; }); /* 「ない」は、ほかと同時に選べない */
    hints(); check(now, false, true); if (denwa()) $('e-what').textContent = ''; }); /* 案内が出ているときは、赤い注意を出さない */
  addEventListener('beforeunload', function (e) { if (now > 0 && now <= LAST && (one('who') || one('pname'))) e.preventDefault(); });
  if (location.hash && location.hash !== '#s0') history.replaceState(null, '', '#s0');
  draw(0, true);
})();
