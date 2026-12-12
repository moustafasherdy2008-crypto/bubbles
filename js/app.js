/* ===== فقاعات — واجهة التطبيق ===== */
(function () {
  'use strict';

  var TOTAL = (window.LEVELS || []).length;
  var KEY = 'bubbles.progress.v1';

  var store = {
    stars: {},
    sound: true,
    last: 1
  };

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      var d = JSON.parse(raw);
      if (d && typeof d === 'object') {
        store.stars = d.stars && typeof d.stars === 'object' ? d.stars : {};
        store.sound = d.sound !== false;
        store.last = typeof d.last === 'number' ? d.last : 1;
      }
    } catch (e) { /* تجاهل */ }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* تجاهل */ }
  }

  function starsFor(i) { return store.stars[i] || 0; }
  function totalStars() {
    var t = 0;
    for (var i = 1; i <= TOTAL; i++) t += starsFor(i);
    return t;
  }
  function clearedCount() {
    var t = 0;
    for (var i = 1; i <= TOTAL; i++) if (starsFor(i) > 0) t++;
    return t;
  }
  function isUnlocked(i) { return i === 1 || starsFor(i - 1) > 0; }
  function nextLevelToPlay() {
    for (var i = 1; i <= TOTAL; i++) if (!starsFor(i)) return i;
    return TOTAL;
  }

  /* ---------- عناصر ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var el = {
    splash: $('splash'), splashLogo: $('splashLogo'), splashFallback: $('splashFallback'),
    app: $('app'),
    home: $('screen-home'), game: $('screen-game'),
    brandLogo: $('brandLogo'), brandFallback: $('brandFallback'),
    statStars: $('statStars'), statDone: $('statDone'),
    btnPlay: $('btnPlay'), playSub: $('playSub'), mapProgress: $('mapProgress'),
    levelMap: $('levelMap'),
    btnSoundHome: $('btnSoundHome'),
    hudLevel: $('hudLevel'), hudScore: $('hudScore'), hudTarget: $('hudTarget'),
    hudBar: $('hudBar'), hudShots: $('hudShots'), hudShotsBox: null,
    btnPause: $('btnPause'), canvas: $('canvas'),
    ovPause: $('overlay-pause'), ovWin: $('overlay-win'), ovLose: $('overlay-lose'),
    winStars: $('winStars'), winScore: $('winScore'), winShots: $('winShots'),
    winTitle: $('winTitle'), winNext: $('winNext'),
    loseScore: $('loseScore'), loseTarget: $('loseTarget'), loseTitle: $('loseTitle')
  };

  var STAR_PATH = 'M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.5l6.6-.9z';
  var LOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a5 5 0 0 0-5 5v3H5.5A1.5 1.5 0 0 0 4 11.5v8A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 18.5 10H17V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3H9z"/></svg>';

  function starSvg(on) {
    return '<svg class="' + (on ? 'on' : '') + '" viewBox="0 0 24 24"><path d="' + STAR_PATH + '"/></svg>';
  }

  /* ---------- splash ---------- */
  function logoBroken() {
    el.splashLogo.style.display = 'none';
    el.splashFallback.hidden = false;
    el.brandLogo.style.display = 'none';
    el.brandFallback.hidden = false;
  }
  if (el.splashLogo) {
    el.splashLogo.addEventListener('error', logoBroken);
    el.brandLogo.addEventListener('error', logoBroken);
    if (el.splashLogo.complete && el.splashLogo.naturalWidth === 0) logoBroken();
  }

  function endSplash() {
    if (!el.splash || el.splash.classList.contains('is-out')) return;
    el.splash.classList.add('is-out');
    el.app.hidden = false;
    setTimeout(function () { if (el.splash && el.splash.parentNode) el.splash.parentNode.removeChild(el.splash); }, 520);
  }

  /* ---------- sound ---------- */
  function applySound() {
    if (window.Sfx) Sfx.setMuted(!store.sound);
    [el.btnSoundHome].forEach(function (b) {
      if (!b) return;
      b.classList.toggle('is-muted', !store.sound);
      b.setAttribute('aria-pressed', store.sound ? 'true' : 'false');
      b.setAttribute('aria-label', store.sound ? 'الصوت مفتوح' : 'الصوت مقفول');
    });
    var ps = document.querySelector('#overlay-pause .btn-sound');
    if (ps) ps.textContent = store.sound ? 'الصوت: مفتوح' : 'الصوت: مقفول';
  }
  function toggleSound() {
    store.sound = !store.sound;
    save();
    applySound();
    if (store.sound && window.Sfx) { Sfx.unlock(); Sfx.ui(); }
  }

  /* ---------- screens ---------- */
  function show(screen) {
    el.home.classList.toggle('is-active', screen === 'home');
    el.game.classList.toggle('is-active', screen === 'game');
  }
  function hideOverlays() {
    [el.ovPause, el.ovWin, el.ovLose].forEach(function (o) { o.hidden = true; });
  }

  /* ---------- home ---------- */
  function renderHome() {
    el.statStars.textContent = totalStars();
    el.statDone.textContent = clearedCount();
    el.mapProgress.textContent = clearedCount() + ' / ' + TOTAL;
    var nl = nextLevelToPlay();
    el.playSub.textContent = 'المستوى ' + nl + ' · ' + (window.LEVELS[nl - 1] ? window.LEVELS[nl - 1].name : '');

    var html = '';
    for (var i = 1; i <= TOTAL; i++) {
      var s = starsFor(i);
      var unlocked = isUnlocked(i);
      var cls = 'lvl';
      if (!unlocked) cls += ' is-locked';
      else if (s > 0) cls += ' is-done';
      if (unlocked && i === nl) cls += ' is-current';
      var starsHtml = '<span class="lvl-stars">';
      if (unlocked) {
        for (var k = 0; k < 3; k++) starsHtml += starSvg(k < s);
      } else {
        starsHtml += '<svg class="lock" viewBox="0 0 24 24"><path d="M12 2a5 5 0 0 0-5 5v3H5.5A1.5 1.5 0 0 0 4 11.5v8A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 18.5 10H17V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3H9z"/></svg>';
      }
      starsHtml += '</span>';
      html += '<button type="button" class="' + cls + '" data-level="' + i + '"' +
        (unlocked ? '' : ' disabled') + ' aria-label="المستوى ' + i + (s ? '، ' + s + ' نجوم' : '') + '">' +
        '<span class="lvl-num">' + i + '</span>' + starsHtml +
        '</button>';
    }
    el.levelMap.innerHTML = html;
  }

  /* ---------- game ---------- */
  var current = 1;
  var lastEnd = null;

  function updateHud(d) {
    el.hudLevel.textContent = 'المستوى ' + d.level + ' · ' + d.levelName;
    el.hudScore.textContent = d.score;
    el.hudTarget.textContent = d.target;
    el.hudShots.textContent = d.shotsLeft;
    var pct = Math.max(0, Math.min(100, (d.score / Math.max(1, d.target)) * 100));
    el.hudBar.style.width = pct + '%';
    var box = el.hudShots.parentNode;
    box.classList.toggle('is-low', d.shotsLeft <= Math.max(3, Math.round(d.shotsTotal * 0.2)));
  }

  function toast(text) {
    var t = document.createElement('div');
    t.className = 'toast';
    t.textContent = text;
    el.game.appendChild(t);
    setTimeout(function () { t.classList.add('is-out'); }, 900);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 1500);
  }

  function startLevel(i) {
    current = i;
    hideOverlays();
    show('game');
    renderHome();
    // انتظر فريم عشان الكانفس ياخد مقاسه
    requestAnimationFrame(function () {
      FaqGame.start(i - 1);
    });
  }

  function goHome() {
    hideOverlays();
    show('home');
    renderHome();
  }

  function onEnd(res) {
    lastEnd = res;
    if (res.result === 'win') {
      var prev = starsFor(res.level);
      if (res.stars > prev) store.stars[res.level] = res.stars;
      else if (!prev) store.stars[res.level] = res.stars;
      store.last = Math.min(TOTAL, res.level + 1);
      save();
      renderHome();

      el.winStars.innerHTML = '';
      for (var k = 0; k < 3; k++) {
        var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'star' + (k < res.stars ? ' on' : ''));
        svg.setAttribute('viewBox', '0 0 24 24');
        var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        p.setAttribute('d', STAR_PATH);
        svg.appendChild(p);
        el.winStars.appendChild(svg);
      }
      el.winScore.textContent = res.score;
      el.winShots.textContent = res.shotsLeft;
      el.winTitle.textContent = res.level >= TOTAL ? 'خلصت كل المستويات!' : 'المستوى ' + res.level + ' خلص';
      el.winNext.textContent = res.level >= TOTAL ? 'الرئيسية' : 'المستوى التالي';
      el.winNext.setAttribute('data-act', res.level >= TOTAL ? 'home' : 'next');
      setTimeout(function () { el.ovWin.hidden = false; }, 260);
    } else {
      el.loseScore.textContent = res.score;
      el.loseTarget.textContent = res.target;
      el.loseTitle.textContent = res.reason === 'line' ? 'الفقاعات وصلت لتحت' : 'خلصت الطلقات';
      setTimeout(function () { el.ovLose.hidden = false; }, 320);
    }
  }

  function bindActions() {
    document.addEventListener('click', function (ev) {
      var act = ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (act) {
        var a = act.getAttribute('data-act');
        if (window.Sfx) Sfx.unlock();
        if (a === 'resume') { el.ovPause.hidden = true; FaqGame.resume(); }
        else if (a === 'restart') { startLevel(current); }
        else if (a === 'home') { goHome(); }
        else if (a === 'replay') { startLevel(current); }
        else if (a === 'next') { startLevel(Math.min(TOTAL, current + 1)); }
        else if (a === 'sound') { toggleSound(); }
        if (a !== 'sound' && window.Sfx) Sfx.ui();
        return;
      }
      var lvlBtn = ev.target.closest ? ev.target.closest('.lvl') : null;
      if (lvlBtn && !lvlBtn.disabled) {
        if (window.Sfx) { Sfx.unlock(); Sfx.ui(); }
        startLevel(parseInt(lvlBtn.getAttribute('data-level'), 10));
      }
    }, false);

    el.btnPlay.addEventListener('click', function () {
      if (window.Sfx) { Sfx.unlock(); Sfx.ui(); }
      startLevel(nextLevelToPlay());
    });

    el.btnSoundHome.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (window.Sfx) Sfx.unlock();
      toggleSound();
    });

    el.btnPause.addEventListener('click', function () {
      if (window.Sfx) Sfx.ui();
      FaqGame.pause();
      el.ovPause.hidden = false;
    });
  }

  /* ---------- boot ---------- */
  function boot() {
    load();
    show('home');
    renderHome();
    applySound();
    bindActions();

    FaqGame.init(el.canvas, {
      onHud: updateHud,
      onEnd: onEnd,
      onToast: toast
    });

    // سبلاش 2.5 ثانية
    setTimeout(endSplash, 2500);

    // أول لمسة تفتح الصوت
    document.addEventListener('pointerdown', function once() {
      if (window.Sfx) Sfx.unlock();
      document.removeEventListener('pointerdown', once);
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () { /* بدون نت في أول زيارة */ });
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
