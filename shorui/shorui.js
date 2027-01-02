/* 書類の写真を送る。写真は縮めて JPEG に作り直す（撮った場所などの情報は、ここで落ちる） */
(function () {
  'use strict';
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbxF6I9M3bgJV2z4TucCpCloSEYOp5ZB5Ll-xHq_FQZAht9Gq5MmGXNgGehbZbETBzfl/exec';
  var D = document, $ = function (i) { return D.getElementById(i); }, MAX = 20, SIDE = 2200, all = [], busy = false, form = D.querySelector('form'), okuru = form.querySelector('[type=submit]');
  var t = (location.hash.match(/^#([0-9a-f]{64})$/) || [])[1], id = newId(), TEL = '書類は、受診の当日にお持ちいただくこともできます。お困りのときは、お電話（050-3645-4567）でご相談ください。';
  function newId() { var a = new Uint8Array(16); crypto.getRandomValues(a); return [].map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function kazu() { $('kazu').textContent = all.length ? '選んだ写真：' + all.length + '枚' : ''; }
  /* 選び直したら、新しい送信としてはじめから送る */
  function kawatta() { if (all.some(function (x) { return x.sent; })) { id = newId(); all.forEach(function (x) { x.sent = false; }); } $('e-oku').textContent = ''; }
  /* 電波が途切れたときは、少し待って3回まで送り直す。同じ写真が2回届いても、受け口で1枚にまとまる */
  async function post(p, tries) {
    p.t = t; p.id = id;
    for (var i = 0; i < tries; i++) {
      if (i) await wait(1500 * i);
      var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 90000), r = null;
      try { r = await (await fetch(ENDPOINT, { method: 'POST', body: JSON.stringify(p), signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' })).json(); } catch (e) { r = null; }
      clearTimeout(timer);
      if (r && (r.ok || (r.code !== 'retry' && r.code !== 'server'))) return r;
    }
    return r || { ok: false, code: 'net' };
  }
  function tojiru(msg, mou) { $('kaku').hidden = true; $('mae').hidden = false; $('mae-t').textContent = msg; $('mae-b').hidden = !mou; }
  var OWARI = 'このリンクでの受け付けは、終わっています。追加で送りたい書類があるときは、LINE・お電話（050-3645-4567）でお知らせください。';
  async function hajime() {
    if (!t || !ENDPOINT) { tojiru('クリニックからお送りしたリンクを、もう一度開いてください。リンクが途中で切れていると、開けないことがあります。' + TEL); return; }
    tojiru('ページを準備しています…');
    var r = await post({ a: 'check' }, 2);
    if (r.ok) { $('mae').hidden = true; $('kaku').hidden = false; return; }
    if (r.code === 'closed') tojiru(OWARI);
    else if (r.code === 'none') tojiru('このリンクは使えませんでした。クリニックからお送りしたリンクを、もう一度開いてください。' + TEL);
    else tojiru('つながりませんでした。電波の良いところで、もう一度お試しください。', true);
  }
  $('mou').onclick = hajime;
  function chijimu(im) {
    return new Promise(function (ok, ng) {
      var s = Math.min(1, SIDE / Math.max(im.naturalWidth, im.naturalHeight)), c = D.createElement('canvas'), x = c.getContext('2d');
      c.width = Math.max(1, Math.round(im.naturalWidth * s)); c.height = Math.max(1, Math.round(im.naturalHeight * s));
      x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height);
      c.toBlob(function (b) { c.width = c.height = 0; if (!b) { ng(new Error('blob')); return; } var f = new FileReader(); f.onload = function () { ok(f.result.split(',')[1]); }; f.onerror = ng; f.readAsDataURL(b); }, 'image/jpeg', 0.85);
    });
  }
  D.querySelectorAll('.toru input').forEach(function (inp) {
    var li = inp.closest('.sho>li'), mado = li.querySelector('.mado'), k = inp.dataset.k;
    function mise() { li.classList.toggle('ari', !!mado.children.length); kazu(); }
    inp.addEventListener('change', function () {
      var say = ''; if (busy) return;
      Array.from(inp.files).forEach(function (file) {
        if (!/^image\//.test(file.type)) { say = '写真だけを選んでください。'; return; }
        if (all.length >= MAX) { say = '写真は、1回に' + MAX + '枚までです。'; return; }
        var it = { k: k, sent: false }, row = D.createElement('li'), im = new Image(), b = D.createElement('button');
        function nozoku() { all.splice(all.indexOf(it), 1); URL.revokeObjectURL(im.src); row.remove(); mise(); }
        it.im = im; im.alt = k + 'の写真'; b.type = 'button'; b.textContent = '取り消す'; b.setAttribute('aria-label', k + 'の写真を取り消す');
        b.addEventListener('click', function () { if (busy) return; kawatta(); nozoku(); inp.focus(); });
        im.onerror = function () { if (all.indexOf(it) < 0) return; nozoku(); $('e-sha').textContent = '開けない写真がありました。撮り直すか、別の写真を選んでください。'; $('e-sha').scrollIntoView({ block: 'center' }); };
        im.src = URL.createObjectURL(file); row.append(im, b); mado.append(row); kawatta(); all.push(it);
      });
      inp.value = ''; mise(); $('e-sha').textContent = say; if (say) $('e-sha').scrollIntoView({ block: 'center' });
    });
  });
  function state(on) { busy = on; okuru.disabled = on; okuru.textContent = on ? '送っています…' : '送る'; form.setAttribute('aria-busy', on); $('na').readOnly = on; if (!on) $('ima').textContent = ''; }
  addEventListener('beforeunload', function (e) { if (busy) e.preventDefault(); });
  form.addEventListener('submit', async function (e) {
    e.preventDefault(); if (busy) return;
    var na = $('na').value.trim(); $('e-na').textContent = na ? '' : 'お名前を入れてください。'; $('na').setAttribute('aria-invalid', !na); $('e-sha').textContent = all.length ? '' : '写真を1枚以上選んでください。';
    if (!na) { $('na').focus(); return; }
    if (!all.length) { $('e-sha').scrollIntoView({ block: 'center' }); return; }
    $('e-oku').textContent = ''; state(true);
    var r = { ok: true };
    for (var i = 0; i < all.length && r.ok; i++) {
      if (all[i].sent) continue;
      $('ima').textContent = all.length + '枚のうち、' + (i + 1) + '枚目を送っています。このまま、画面を閉じずにお待ちください。';
      try { await all[i].im.decode(); var data = await chijimu(all[i].im); } catch (err) { r = { ok: false, code: 'photo' }; break; }
      r = await post({ a: 'photo', n: i + 1, kind: all[i].k, data: data }, 3);
      if (r.ok) all[i].sent = true;
    }
    if (r.ok) { $('ima').textContent = '最後の確かめをしています…'; r = await post({ a: 'done', count: all.length, name: na }, 3); }
    state(false);
    if (r.ok) {
      var n = {}; all.forEach(function (x) { n[x.k] = (n[x.k] || 0) + 1; URL.revokeObjectURL(x.im.src); }); all = []; form.reset(); D.querySelectorAll('.mado').forEach(function (m) { m.textContent = ''; });
      Object.keys(n).forEach(function (k) { var l = D.createElement('li'); l.textContent = k + '：' + n[k] + '枚'; $('uke').append(l); });
      $('kaku').hidden = true; $('owari').hidden = false; scrollTo(0, 0); $('owari').querySelector('h1').focus(); return;
    }
    if (r.code === 'closed' || r.code === 'none') { tojiru(OWARI); scrollTo(0, 0); $('mae').querySelector('h1').focus(); return; }
    if (r.code === 'missing') { id = newId(); all.forEach(function (x) { x.sent = false; }); }
    $('e-oku').textContent = r.code === 'photo' ? (i + 1) + '枚目の写真（' + all[i].k + '）を送れませんでした。取り消して、撮り直した写真を選んでください。'
      : r.code === 'full' ? 'お送りいただける枚数をこえました。残りの書類は、受診の当日にお持ちください。'
      : r.code === 'input' ? '受け付けられない内容がありました。' + TEL
      : '途中で送れなくなりました。電波の良いところで、もう一度「送る」を押してください。届いた写真は、二重にはなりません。';
  });
  hajime();
})();
