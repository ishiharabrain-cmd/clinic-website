/* 見本。通信はしない。選んだ写真は画面に出すだけ */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); }, MAX = 20, all = [];
  function kazu() { $('kazu').textContent = all.length ? '選んだ写真：' + all.length + '枚' : ''; }
  document.querySelectorAll('.toru input').forEach(function (inp) {
    var li = inp.closest('.sho>li'), mado = li.querySelector('.mado'), k = inp.dataset.k;
    inp.addEventListener('change', function () {
      var over = false;
      Array.from(inp.files).forEach(function (file) {
        if (!/^image\//.test(file.type)) return;
        if (all.length >= MAX) { over = true; return; }
        var it = { k: k }, row = document.createElement('li'), im = new Image(), b = document.createElement('button');
        im.src = URL.createObjectURL(file); im.alt = k + 'の写真'; b.type = 'button'; b.textContent = '取り消す'; b.setAttribute('aria-label', k + 'の写真を取り消す');
        b.addEventListener('click', function () { all.splice(all.indexOf(it), 1); URL.revokeObjectURL(im.src); row.remove(); li.classList.toggle('ari', !!mado.children.length); kazu(); inp.focus(); });
        row.append(im, b); mado.append(row); all.push(it);
      });
      inp.value = ''; li.classList.toggle('ari', !!mado.children.length); kazu();
      $('e-sha').textContent = over ? '写真は、1回に' + MAX + '枚までです。' : '';
    });
  });
  document.querySelector('form').addEventListener('submit', function (e) {
    e.preventDefault();
    var na = $('na').value.trim(); $('e-na').textContent = na ? '' : 'お名前を入れてください。'; $('na').setAttribute('aria-invalid', !na); $('e-sha').textContent = all.length ? '' : '写真を1枚以上選んでください。';
    if (!na) { $('na').focus(); return; }
    if (!all.length) { $('e-sha').scrollIntoView({ block: 'center' }); return; }
    var n = {}; all.forEach(function (x) { n[x.k] = (n[x.k] || 0) + 1; });
    Object.keys(n).forEach(function (k) { var l = document.createElement('li'); l.textContent = k + '：' + n[k] + '枚'; $('uke').append(l); });
    $('kaku').hidden = true; $('owari').hidden = false; scrollTo(0, 0); $('owari').querySelector('h1').focus();
  });
})();
