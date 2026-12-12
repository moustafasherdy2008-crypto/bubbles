/* ===== فقاعات — محرّك اللعبة ===== */
(function () {
  'use strict';

  var COLS = 9;
  var SQ3 = Math.sqrt(3);
  var TWO_PI = Math.PI * 2;

  var P = [
    { key: 'R', base: '#ff5f9e', light: '#ffd7e7', dark: '#b81a5b', rgb: '255,95,158' },
    { key: 'O', base: '#ffa63d', light: '#ffe6c4', dark: '#bf5c12', rgb: '255,166,61' },
    { key: 'Y', base: '#ffd93d', light: '#fff6c9', dark: '#c09400', rgb: '255,217,61' },
    { key: 'G', base: '#8ce05a', light: '#e2ffcd', dark: '#3f8f22', rgb: '140,224,90' },
    { key: 'B', base: '#4dd6f0', light: '#d2f8ff', dark: '#12769c', rgb: '77,214,240' },
    { key: 'P', base: '#b06cff', light: '#ead9ff', dark: '#6526c4', rgb: '176,108,255' }
  ];
  var IDX = { R: 0, O: 1, Y: 2, G: 3, B: 4, P: 5 };

  var canvas = null, ctx = null, hooks = {};
  var W = 0, H = 0, R = 0, rowH = 0, dpr = 1;
  var sprites = [];
  var raf = null, lastT = 0;
  var endTimer = null;

  var G = {
    status: 'idle',          // idle | aim | flying | won | lost | paused
    rows: [], topOff: 0,
    level: null, levelIndex: 0,
    shotsLeft: 0, shotsTotal: 0, shotsTaken: 0, dropEvery: 10,
    score: 0, target: 0,
    cur: 0, next: 0,
    flying: null,
    popping: [], dropping: [], particles: [], floaters: [],
    aimAngle: 0,
    aiming: false,
    dropFlash: 0,
    shake: 0,
    prevStatus: null
  };

  /* ---------- helpers ---------- */
  function offOf(r) { return (G.topOff + r) % 2; }
  function cellCount(off) { return off ? COLS - 1 : COLS; }
  function rowLen(r) { return cellCount(offOf(r)); }

  function cellPos(r, c) {
    var off = offOf(r);
    return { x: R + 2 * R * c + off * R, y: R + r * rowH };
  }
  function launcher() { return { x: W / 2, y: H - Math.max(58, R * 2.6) }; }
  function deathY() { return H - Math.max(112, R * 5.2); }

  function makeRow(off, filler) {
    var n = cellCount(off), row = new Array(n);
    for (var c = 0; c < n; c++) row[c] = filler == null ? null : { color: filler };
    return row;
  }

  function ensureRows(n) {
    while (G.rows.length <= n) G.rows.push(makeRow(offOf(G.rows.length), null));
  }

  function neighbors(r, c) {
    var out = [], off = offOf(r), cand, i, rr, cc;
    if (off === 0) {
      cand = [[r, c - 1], [r, c + 1], [r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]];
    } else {
      cand = [[r, c - 1], [r, c + 1], [r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]];
    }
    for (i = 0; i < cand.length; i++) {
      rr = cand[i][0]; cc = cand[i][1];
      if (rr < 0 || rr >= G.rows.length) continue;
      if (cc < 0 || cc >= G.rows[rr].length) continue;
      out.push([rr, cc]);
    }
    return out;
  }

  function countBubbles() {
    var n = 0;
    for (var r = 0; r < G.rows.length; r++)
      for (var c = 0; c < G.rows[r].length; c++) if (G.rows[r][c]) n++;
    return n;
  }

  function lowestBottom() {
    var maxY = -1;
    for (var r = 0; r < G.rows.length; r++)
      for (var c = 0; c < G.rows[r].length; c++)
        if (G.rows[r][c]) maxY = Math.max(maxY, cellPos(r, c).y + R);
    return maxY;
  }

  function colorsOnBoard() {
    var seen = {}, list = [];
    for (var r = 0; r < G.rows.length; r++)
      for (var c = 0; c < G.rows[r].length; c++) {
        var b = G.rows[r][c];
        if (b && !seen[b.color]) { seen[b.color] = 1; list.push(b.color); }
      }
    return list;
  }

  function pickColor() {
    var list = colorsOnBoard();
    if (!list.length) {
      list = (G.level && G.level.colorIdx && G.level.colorIdx.length) ? G.level.colorIdx : [0, 1, 2];
    }
    return list[Math.floor(Math.random() * list.length)];
  }

  /* ---------- sprites ---------- */
  function buildSprites() {
    sprites = [];
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    var px = Math.max(8, Math.round(R * 2 * dpr));
    for (var i = 0; i < P.length; i++) {
      var cv = document.createElement('canvas');
      cv.width = px; cv.height = px;
      var g = cv.getContext('2d');
      var cr = px / 2;
      var rr = cr * 0.965;
      // glow
      var glow = g.createRadialGradient(cr, cr, rr * 0.55, cr, cr, cr);
      glow.addColorStop(0, 'rgba(' + P[i].rgb + ',0.30)');
      glow.addColorStop(1, 'rgba(' + P[i].rgb + ',0)');
      g.fillStyle = glow;
      g.beginPath(); g.arc(cr, cr, cr, 0, TWO_PI); g.fill();
      // body
      var bg = g.createRadialGradient(cr - rr * 0.34, cr - rr * 0.40, rr * 0.10, cr, cr, rr);
      bg.addColorStop(0, P[i].light);
      bg.addColorStop(0.45, P[i].base);
      bg.addColorStop(1, P[i].dark);
      g.fillStyle = bg;
      g.beginPath(); g.arc(cr, cr, rr, 0, TWO_PI); g.fill();
      // rim light
      g.strokeStyle = 'rgba(255,255,255,0.34)';
      g.lineWidth = Math.max(1, px * 0.012);
      g.beginPath(); g.arc(cr, cr, rr - g.lineWidth * 0.6, 0, TWO_PI); g.stroke();
      // specular
      var sp = g.createRadialGradient(cr - rr * 0.33, cr - rr * 0.42, 0, cr - rr * 0.33, cr - rr * 0.42, rr * 0.40);
      sp.addColorStop(0, 'rgba(255,255,255,0.62)');
      sp.addColorStop(0.45, 'rgba(255,255,255,0.14)');
      sp.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = sp;
      g.beginPath(); g.arc(cr - rr * 0.33, cr - rr * 0.42, rr * 0.40, 0, TWO_PI); g.fill();
      // bottom bounce light
      var bl = g.createRadialGradient(cr + rr * 0.28, cr + rr * 0.46, 0, cr + rr * 0.28, cr + rr * 0.46, rr * 0.42);
      bl.addColorStop(0, 'rgba(255,255,255,0.20)');
      bl.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = bl;
      g.beginPath(); g.arc(cr + rr * 0.28, cr + rr * 0.46, rr * 0.42, 0, TWO_PI); g.fill();
      sprites.push(cv);
    }
  }

  function drawSprite(x, y, radius, color, alpha, scale) {
    var s = sprites[color];
    if (!s) return;
    var sc = scale == null ? 1 : scale;
    var a = alpha == null ? 1 : alpha;
    if (a <= 0.01) return;
    if (a < 1) { ctx.globalAlpha = a; }
    var d = radius * 2 * sc;
    ctx.drawImage(s, x - d / 2, y - d / 2, d, d);
    if (a < 1) { ctx.globalAlpha = 1; }
  }

  /* ---------- layout ---------- */
  function resize() {
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    W = Math.max(200, rect.width);
    H = Math.max(240, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = W / (COLS * 2);
    rowH = R * SQ3;
    buildSprites();
  }

  /* ---------- level ---------- */
  function startLevel(index) {
    var lv = window.LEVELS[index];
    if (!lv) return;
    clearTimeout(endTimer);
    G.level = lv;
    G.levelIndex = index;
    G.rows = [];
    G.topOff = 0;
    var colorIdx = [];
    for (var i = 0; i < lv.grid.length; i++) {
      var row = lv.grid[i];
      var off = i % 2;
      var arr = new Array(row.length);
      for (var c = 0; c < row.length; c++) {
        var ch = row.charAt(c);
        if (ch === '.' || ch === ' ') { arr[c] = null; continue; }
        var ci = IDX[ch];
        if (ci == null) { arr[c] = null; continue; }
        arr[c] = { color: ci };
        if (colorIdx.indexOf(ci) < 0) colorIdx.push(ci);
      }
      G.rows.push(arr);
    }
    lv.colorIdx = colorIdx;
    G.shotsTotal = lv.shots;
    G.shotsLeft = lv.shots;
    G.shotsTaken = 0;
    G.dropEvery = lv.dropEvery || 10;
    G.score = 0;
    G.target = lv.target;
    G.flying = null;
    G.popping = [];
    G.dropping = [];
    G.particles = [];
    G.floaters = [];
    G.aimAngle = 0;
    G.aiming = false;
    G.dropFlash = 0;
    G.shake = 0;
    G.status = 'aim';
    G.cur = pickColor();
    G.next = pickColor();
    pushHud();
    ensureLoop();
  }

  function pushHud() {
    if (hooks.onHud) {
      hooks.onHud({
        level: G.levelIndex + 1,
        levelName: G.level ? G.level.name : '',
        score: G.score,
        target: G.target,
        shotsLeft: G.shotsLeft,
        shotsTotal: G.shotsTotal,
        status: G.status
      });
    }
  }

  /* ---------- shooting ---------- */
  function swap() {
    if (G.status !== 'aim') return;
    var t = G.cur; G.cur = G.next; G.next = t;
    if (window.Sfx) Sfx.swap();
  }

  function shoot() {
    if (G.status !== 'aim' || G.shotsLeft <= 0) return;
    var l = launcher();
    var a = G.aimAngle;
    G.flying = {
      x: l.x, y: l.y,
      dx: Math.sin(a), dy: -Math.cos(a),
      color: G.cur,
      speed: Math.max(1500, H * 2.4),
      trail: []
    };
    G.shotsLeft--;
    G.shotsTaken++;
    G.status = 'flying';
    if (window.Sfx) Sfx.shoot();
    pushHud();
  }

  function collideAt(x, y) {
    var r0 = Math.max(0, Math.round((y - R) / rowH) - 1);
    var r1 = Math.min(G.rows.length - 1, r0 + 2);
    var lim = (2 * R * 0.93) * (2 * R * 0.93);
    for (var r = r0; r <= r1; r++) {
      if (!G.rows[r]) continue;
      for (var c = 0; c < G.rows[r].length; c++) {
        if (!G.rows[r][c]) continue;
        var p = cellPos(r, c);
        var dx = p.x - x, dy = p.y - y;
        if (dx * dx + dy * dy < lim) return { r: r, c: c };
      }
    }
    return null;
  }

  function snapCell(x, y) {
    var approx = Math.round((y - R) / rowH);
    var best = null, bestD = Infinity;
    for (var r = Math.max(0, approx - 2); r <= approx + 2; r++) {
      ensureRows(r);
      var n = G.rows[r].length;
      for (var c = 0; c < n; c++) {
        if (G.rows[r][c]) continue;
        var anchored = (r === 0);
        if (!anchored) {
          var nb = neighbors(r, c);
          for (var k = 0; k < nb.length; k++) {
            if (G.rows[nb[k][0]][nb[k][1]]) { anchored = true; break; }
          }
        }
        if (!anchored) continue;
        var p = cellPos(r, c);
        var d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
        if (d < bestD) { bestD = d; best = [r, c]; }
      }
    }
    if (best) return best;
    // احتياط: أقرب خانة فاضية في الصف الأول
    ensureRows(0);
    for (var c2 = 0; c2 < G.rows[0].length; c2++) {
      if (!G.rows[0][c2]) return [0, c2];
    }
    return [0, 0];
  }

  function landBubble(f) {
    var y = Math.max(R, f.y);
    var cell = snapCell(f.x, y);
    G.flying = null;
    var r = cell[0], c = cell[1];
    ensureRows(r);
    if (G.rows[r][c]) {
      // خانة مشغولة (نادر) — دوّر على أقرب فاضية
      var found = false;
      var nb = neighbors(r, c).concat([[r, c + 1], [r, c - 1]]);
      for (var i = 0; i < nb.length; i++) {
        var rr = nb[i][0], cc = nb[i][1];
        if (rr >= 0 && rr < G.rows.length && cc >= 0 && cc < G.rows[rr].length && !G.rows[rr][cc]) {
          r = rr; c = cc; found = true; break;
        }
      }
      if (!found) { r = 0; c = 0; }
    }
    G.rows[r][c] = { color: f.color, pop: 0, squash: 1 };
    resolveShot(r, c);
  }

  function sameColorGroup(r, c) {
    var color = G.rows[r][c].color;
    var seen = {}, stack = [[r, c]], out = [];
    seen[r + ',' + c] = 1;
    while (stack.length) {
      var p = stack.pop();
      out.push(p);
      var nb = neighbors(p[0], p[1]);
      for (var i = 0; i < nb.length; i++) {
        var k = nb[i][0] + ',' + nb[i][1];
        if (seen[k]) continue;
        var b = G.rows[nb[i][0]][nb[i][1]];
        if (b && b.color === color) { seen[k] = 1; stack.push(nb[i]); }
      }
    }
    return out;
  }

  function findFloating() {
    var seen = {}, stack = [], out = [], r, c, i;
    for (c = 0; c < G.rows[0].length; c++) {
      if (G.rows[0][c] && !seen['0,' + c]) { seen['0,' + c] = 1; stack.push([0, c]); }
    }
    while (stack.length) {
      var p = stack.pop();
      var nb = neighbors(p[0], p[1]);
      for (i = 0; i < nb.length; i++) {
        var k = nb[i][0] + ',' + nb[i][1];
        if (seen[k]) continue;
        if (G.rows[nb[i][0]][nb[i][1]]) { seen[k] = 1; stack.push(nb[i]); }
      }
    }
    for (r = 0; r < G.rows.length; r++) {
      for (c = 0; c < G.rows[r].length; c++) {
        if (G.rows[r][c] && !seen[r + ',' + c]) out.push([r, c]);
      }
    }
    return out;
  }

  function burst(x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TWO_PI;
      var sp = 40 + Math.random() * 190;
      G.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        life: 0.45 + Math.random() * 0.35, t: 0,
        size: R * (0.10 + Math.random() * 0.16),
        color: color
      });
    }
  }

  function resolveShot(r, c) {
    var gained = 0;
    var group = sameColorGroup(r, c);
    if (group.length >= 3) {
      var bonus = (group.length - 3) * 5;
      for (var i = 0; i < group.length; i++) {
        var p = cellPos(group[i][0], group[i][1]);
        var b = G.rows[group[i][0]][group[i][1]];
        G.popping.push({ x: p.x, y: p.y, color: b.color, t: 0, life: 0.34 });
        burst(p.x, p.y, b.color, 5);
        G.rows[group[i][0]][group[i][1]] = null;
      }
      gained += group.length * 10 + bonus;
      if (window.Sfx) Sfx.pop(group.length);
      G.shake = Math.min(6, 2 + group.length * 0.3);
    }

    var floating = findFloating();
    if (floating.length) {
      for (var j = 0; j < floating.length; j++) {
        var pp = cellPos(floating[j][0], floating[j][1]);
        var bb = G.rows[floating[j][0]][floating[j][1]];
        G.dropping.push({
          x: pp.x, y: pp.y, color: bb.color,
          vy: -40 - Math.random() * 60, vx: (Math.random() - 0.5) * 60, t: 0
        });
        G.rows[floating[j][0]][floating[j][1]] = null;
      }
      gained += floating.length * 25;
      if (window.Sfx) Sfx.drop(floating.length);
      G.shake = Math.max(G.shake, Math.min(9, 3 + floating.length * 0.4));
    }

    if (gained > 0) {
      G.score += gained;
      G.floaters.push({
        x: W / 2, y: H * 0.42, text: '+' + gained, t: 0, life: 0.95,
        color: '#ffe98a', size: Math.min(34, 18 + gained / 20)
      });
    }

    // السقف بينزل كل عدد طلقات
    if (G.dropEvery > 0 && G.shotsTaken % G.dropEvery === 0) {
      insertTopRow();
      G.dropFlash = 1;
      if (hooks.onToast) hooks.onToast('السقف نزل!');
    }

    // لو اللون الحالي خلص من اللوحة، بدّله
    var present = colorsOnBoard();
    if (present.length) {
      if (present.indexOf(G.cur) < 0) G.cur = pickColor();
      if (present.indexOf(G.next) < 0) G.next = pickColor();
    }

    G.status = 'aim';
    pushHud();
    clearTimeout(endTimer);
    endTimer = setTimeout(checkEnd, 420);
  }

  function insertTopRow() {
    var newOff = 1 - G.topOff;
    var row = makeRow(newOff, null);
    for (var c = 0; c < row.length; c++) row[c] = { color: pickColor() };
    G.rows.unshift(row);
    G.topOff = newOff;
  }

  function checkEnd() {
    if (G.status === 'won' || G.status === 'lost') return;
    if (countBubbles() === 0) return finish('win', 'clear');
    if (G.score >= G.target) return finish('win', 'target');
    if (lowestBottom() > deathY()) return finish('lose', 'line');
    if (G.shotsLeft <= 0) return finish('lose', 'shots');
  }

  function finish(result, reason) {
    G.status = result === 'win' ? 'won' : 'lost';
    var stars = 0;
    if (result === 'win') {
      var ratio = G.shotsTotal > 0 ? G.shotsLeft / G.shotsTotal : 0;
      stars = ratio >= 0.42 ? 3 : (ratio >= 0.18 ? 2 : 1);
      if (window.Sfx) Sfx.win();
    } else {
      if (window.Sfx) Sfx.lose();
    }
    pushHud();
    if (hooks.onEnd) {
      hooks.onEnd({
        result: result, reason: reason, stars: stars,
        score: G.score, target: G.target,
        shotsLeft: G.shotsLeft, level: G.levelIndex + 1, levelIndex: G.levelIndex
      });
    }
  }

  /* ---------- aim trace ---------- */
  var traceCache = { key: '', res: null };

  function trace() {
    var l = launcher();
    var key = G.aimAngle.toFixed(4) + '|' + G.topOff + '|' + G.rows.length + '|' + W + '|' + H + '|' + countBubbles();
    if (traceCache.key === key && traceCache.res) return traceCache.res;
    var a = G.aimAngle;
    var dx = Math.sin(a), dy = -Math.cos(a);
    var x = l.x + dx * R, y = l.y + dy * R;
    var pts = [{ x: x, y: y }];
    var step = Math.max(3, R * 0.16), bounces = 0, guard = 0;
    var hitCell = null, hitPoint = null;
    while (guard++ < 4000) {
      x += dx * step; y += dy * step;
      if (x < R) { x = R + (R - x); dx = -dx; pts.push({ x: x, y: y }); bounces++; }
      else if (x > W - R) { x = (W - R) - (x - (W - R)); dx = -dx; pts.push({ x: x, y: y }); bounces++; }
      if (y <= R) { hitPoint = { x: x, y: Math.max(R, y) }; break; }
      if (collideAt(x, y)) { hitPoint = { x: x, y: y }; break; }
      if (bounces > 4) { hitPoint = { x: x, y: y }; break; }
    }
    if (hitPoint) {
      pts.push(hitPoint);
      hitCell = snapCell(hitPoint.x, hitPoint.y);
    }
    var res = { pts: pts, cell: hitCell };
    traceCache = { key: key, res: res };
    return res;
  }

  /* ---------- update ---------- */
  function update(dt) {
    if (G.status === 'paused') return;

    if (G.status === 'flying' && G.flying) {
      var f = G.flying;
      var dist = f.speed * dt;
      var steps = Math.max(1, Math.ceil(dist / (R * 0.35)));
      var sd = dist / steps;
      for (var s = 0; s < steps; s++) {
        f.x += f.dx * sd; f.y += f.dy * sd;
        if (f.x < R) { f.x = R + (R - f.x); f.dx = -f.dx; if (window.Sfx) Sfx.bounce(); }
        else if (f.x > W - R) { f.x = (W - R) - (f.x - (W - R)); f.dx = -f.dx; if (window.Sfx) Sfx.bounce(); }
        if (f.y <= R) { f.y = R; landBubble(f); break; }
        if (collideAt(f.x, f.y)) { landBubble(f); break; }
      }
      if (G.flying) {
        f.trail.push({ x: f.x, y: f.y });
        if (f.trail.length > 8) f.trail.shift();
      }
    }

    var i, o;
    for (i = G.popping.length - 1; i >= 0; i--) {
      o = G.popping[i]; o.t += dt;
      if (o.t >= o.life) G.popping.splice(i, 1);
    }
    for (i = G.dropping.length - 1; i >= 0; i--) {
      o = G.dropping[i]; o.t += dt;
      o.vy += 2100 * dt; o.x += o.vx * dt; o.y += o.vy * dt;
      if (o.y > H + R * 2) G.dropping.splice(i, 1);
    }
    for (i = G.particles.length - 1; i >= 0; i--) {
      o = G.particles[i]; o.t += dt;
      o.vy += 900 * dt; o.vx *= 0.99;
      o.x += o.vx * dt; o.y += o.vy * dt;
      if (o.t >= o.life) G.particles.splice(i, 1);
    }
    for (i = G.floaters.length - 1; i >= 0; i--) {
      o = G.floaters[i]; o.t += dt; o.y -= 46 * dt;
      if (o.t >= o.life) G.floaters.splice(i, 1);
    }
    if (G.dropFlash > 0) G.dropFlash = Math.max(0, G.dropFlash - dt * 1.6);
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 22);
  }

  /* ---------- render ---------- */
  function render() {
    if (!ctx) return;
    ctx.clearRect(0, 0, W, H);
    var sh = G.shake;
    if (sh > 0.2) {
      ctx.save();
      ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    }

    drawBackground();
    drawDeathLine();
    drawBubbles();
    drawDropping();
    drawPopping();
    drawParticles();
    if (G.flying) drawFlying();
    if (G.status === 'aim') drawAim();
    drawLauncher();
    drawFloaters();

    if (sh > 0.2) ctx.restore();
  }

  function drawBackground() {
    // هالة لطيفة أعلى اللوحة
    var g = ctx.createLinearGradient(0, 0, 0, H * 0.5);
    g.addColorStop(0, 'rgba(76,120,255,0.10)');
    g.addColorStop(1, 'rgba(76,120,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H * 0.5);

    // شريط السقف
    var flash = G.dropFlash;
    ctx.fillStyle = 'rgba(255,255,255,' + (0.10 + flash * 0.45) + ')';
    ctx.fillRect(0, 0, W, 3);
    if (flash > 0) {
      var cg = ctx.createLinearGradient(0, 0, 0, 90);
      cg.addColorStop(0, 'rgba(255,120,160,' + (0.28 * flash) + ')');
      cg.addColorStop(1, 'rgba(255,120,160,0)');
      ctx.fillStyle = cg;
      ctx.fillRect(0, 0, W, 90);
    }
  }

  function drawDeathLine() {
    var y = deathY();
    var near = lowestBottom() > y - rowH * 2.2;
    var pulse = 0.35 + 0.25 * Math.sin(performance.now() / 260);
    ctx.save();
    ctx.setLineDash([9, 9]);
    ctx.lineWidth = near ? 2 : 1.5;
    ctx.strokeStyle = near ? 'rgba(255,95,158,' + (0.45 + pulse * 0.45) + ')' : 'rgba(255,255,255,0.085)';
    ctx.beginPath();
    ctx.moveTo(0, y); ctx.lineTo(W, y);
    ctx.stroke();
    ctx.restore();
  }

  function drawBubbles() {
    for (var r = 0; r < G.rows.length; r++) {
      var p = null;
      for (var c = 0; c < G.rows[r].length; c++) {
        var b = G.rows[r][c];
        if (!b) continue;
        if (!p) p = cellPos(r, c);
        var pos = (c === 0) ? p : cellPos(r, c);
        drawSprite(pos.x, pos.y, R, b.color, 1, 1);
      }
    }
  }

  function drawDropping() {
    for (var i = 0; i < G.dropping.length; i++) {
      var o = G.dropping[i];
      drawSprite(o.x, o.y, R, o.color, Math.max(0, 1 - o.t * 0.35), 1);
    }
  }

  function drawPopping() {
    for (var i = 0; i < G.popping.length; i++) {
      var o = G.popping[i];
      var k = o.t / o.life;
      drawSprite(o.x, o.y, R, o.color, 1 - k, 1 + k * 0.55);
    }
  }

  function drawParticles() {
    for (var i = 0; i < G.particles.length; i++) {
      var o = G.particles[i];
      var k = 1 - o.t / o.life;
      ctx.globalAlpha = Math.max(0, k);
      ctx.fillStyle = P[o.color].light;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.size * (0.4 + k * 0.8), 0, TWO_PI);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFlying() {
    var f = G.flying;
    for (var i = 0; i < f.trail.length; i++) {
      var t = f.trail[i];
      var k = (i + 1) / f.trail.length;
      drawSprite(t.x, t.y, R * (0.3 + 0.5 * k), f.color, 0.10 + 0.16 * k, 1);
    }
    drawSprite(f.x, f.y, R, f.color, 1, 1);
  }

  function drawAim() {
    var tr = trace();
    var pts = tr.pts;
    if (pts.length < 2) return;
    var i, segs = [], total = 0;
    for (i = 0; i < pts.length - 1; i++) {
      var L = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      segs.push(L); total += L;
    }
    if (total < 4) return;
    var spacing = Math.max(12, R * 0.58);
    var phase = (performance.now() * 0.028) % spacing;
    ctx.save();
    var acc = 0;
    for (i = 0; i < segs.length; i++) {
      var L2 = segs[i];
      if (L2 < 0.01) { continue; }
      var startD = acc, endD = acc + L2;
      var d = Math.ceil((startD - phase) / spacing) * spacing + phase;
      var ux = (pts[i + 1].x - pts[i].x) / L2, uy = (pts[i + 1].y - pts[i].y) / L2;
      while (d <= endD) {
        var t = (d - startD) / L2;
        var fade = 1 - 0.72 * (d / total);
        var rr = Math.max(1.6, R * 0.135 * (0.55 + fade * 0.55));
        ctx.globalAlpha = 0.30 + 0.55 * fade;
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.arc(pts[i].x + ux * L2 * t, pts[i].y + uy * L2 * t, rr, 0, TWO_PI);
        ctx.fill();
        d += spacing;
      }
      acc = endD;
    }
    ctx.globalAlpha = 1;

    if (tr.cell) {
      var cp = cellPos(tr.cell[0], tr.cell[1]);
      var g2 = ctx.createRadialGradient(cp.x, cp.y, 0, cp.x, cp.y, R * 1.05);
      g2.addColorStop(0, 'rgba(' + P[G.cur].rgb + ',0.22)');
      g2.addColorStop(1, 'rgba(' + P[G.cur].rgb + ',0)');
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(cp.x, cp.y, R * 1.05, 0, TWO_PI); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.42)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, R * 0.9, 0, TWO_PI);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function drawLauncher() {
    var l = launcher(), a = G.aimAngle;
    ctx.save();

    // توهج بلون الفقاعة الحالية
    var gg = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, R * 2.9);
    gg.addColorStop(0, 'rgba(' + P[G.cur].rgb + ',0.24)');
    gg.addColorStop(1, 'rgba(' + P[G.cur].rgb + ',0)');
    ctx.fillStyle = gg;
    ctx.beginPath(); ctx.arc(l.x, l.y, R * 2.9, 0, TWO_PI); ctx.fill();

    // أرضية المدفع
    var fg = ctx.createLinearGradient(0, l.y - R * 2.4, 0, H);
    fg.addColorStop(0, 'rgba(120,150,255,0)');
    fg.addColorStop(1, 'rgba(120,150,255,0.09)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, l.y - R * 2.4, W, H - l.y + R * 2.4);

    // قاعدة
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.ellipse(l.x, l.y + R * 0.82, R * 1.72, R * 0.5, 0, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // حلقة المدفع
    ctx.strokeStyle = 'rgba(255,255,255,0.13)';
    ctx.lineWidth = Math.max(4, R * 0.30);
    ctx.beginPath(); ctx.arc(l.x, l.y, R * 1.17, 0, TWO_PI); ctx.stroke();
    ctx.strokeStyle = 'rgba(130,170,255,0.30)';
    ctx.lineWidth = Math.max(1.4, R * 0.07);
    ctx.beginPath(); ctx.arc(l.x, l.y, R * 1.17, 0, TWO_PI); ctx.stroke();

    // سهم الاتجاه
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate(a);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, -R * 1.62);
    ctx.lineTo(-R * 0.22, -R * 1.30);
    ctx.lineTo(R * 0.22, -R * 1.30);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    drawSprite(l.x, l.y, R, G.cur, 1, 1);
    ctx.restore();
    drawSwapChip();
  }

  function swapChipRect() {
    var l = launcher();
    var s = Math.max(76, R * 3.6);
    return { x: 10, y: l.y - s / 2, w: s, h: s, cx: 10 + s / 2, cy: l.y, r: s * 0.26 };
  }

  function drawSwapChip() {
    var c = swapChipRect();
    ctx.save();
    roundRect(c.x, c.y, c.w, c.h, c.r);
    var g = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h);
    g.addColorStop(0, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(255,255,255,0.04)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    drawSprite(c.cx, c.cy - c.h * 0.12, R * 0.74, G.next, 0.97, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(220,232,255,0.62)';
    ctx.font = '600 ' + Math.max(9, R * 0.46) + 'px "Segoe UI",Tahoma,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('بدّل', c.cx, c.cy + c.h * 0.30);
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawFloaters() {
    for (var i = 0; i < G.floaters.length; i++) {
      var o = G.floaters[i];
      var k = o.t / o.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - k * k);
      ctx.fillStyle = o.color;
      ctx.font = '800 ' + o.size + 'px "Segoe UI",Tahoma,sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 8;
      ctx.fillText(o.text, o.x, o.y);
      ctx.restore();
    }
  }

  /* ---------- loop ---------- */
  function frame(ts) {
    raf = requestAnimationFrame(frame);
    if (!lastT) lastT = ts;
    var dt = Math.min(0.05, (ts - lastT) / 1000);
    lastT = ts;
    if (G.status !== 'paused' && G.status !== 'idle') update(dt);
    render();
  }

  function ensureLoop() {
    if (raf == null) {
      lastT = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  /* ---------- input ---------- */
  function localPoint(ev) {
    var rect = canvas.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  }

  function setAimFromPoint(pt) {
    var l = launcher();
    var dx = pt.x - l.x, dy = pt.y - l.y;
    if (dy > -6) dy = -6;
    var a = Math.atan2(dx, -dy);
    var lim = Math.PI / 2 - 0.09;
    if (a > lim) a = lim;
    if (a < -lim) a = -lim;
    G.aimAngle = a;
  }

  var pendingSwap = false, downPt = null;

  function onDown(ev) {
    if (G.status !== 'aim') return;
    var pt = localPoint(ev);
    var c = swapChipRect();
    var d = Math.hypot(pt.x - c.cx, pt.y - c.cy);
    downPt = pt;
    pendingSwap = d < c.w * 0.62;
    G.aiming = true;
    if (!pendingSwap) setAimFromPoint(pt);
    ev.preventDefault();
  }

  function onMove(ev) {
    if (G.status !== 'aim' || !G.aiming) return;
    var pt = localPoint(ev);
    if (pendingSwap && downPt && Math.hypot(pt.x - downPt.x, pt.y - downPt.y) > 14) {
      pendingSwap = false;
      G.aiming = true;
    }
    if (!pendingSwap) setAimFromPoint(pt);
    ev.preventDefault();
  }

  function onUp(ev) {
    if (!G.aiming) return;
    G.aiming = false;
    var pt = localPoint(ev);
    var moved = downPt ? Math.hypot(pt.x - downPt.x, pt.y - downPt.y) : 999;
    if (pendingSwap && moved <= 14) {
      pendingSwap = false;
      swap();
      ev.preventDefault();
      return;
    }
    pendingSwap = false;
    if (G.status === 'aim') {
      setAimFromPoint(pt);
      shoot();
    }
    ev.preventDefault();
  }

  function onCancel() { G.aiming = false; pendingSwap = false; }

  /* ---------- public ---------- */
  window.FaqGame = {
    init: function (canvasEl, h) {
      canvas = canvasEl;
      ctx = canvas.getContext('2d');
      hooks = h || {};
      resize();
      canvas.addEventListener('pointerdown', onDown, { passive: false });
      canvas.addEventListener('pointermove', onMove, { passive: false });
      canvas.addEventListener('pointerup', onUp, { passive: false });
      canvas.addEventListener('pointercancel', onCancel);
      window.addEventListener('resize', function () { resize(); });
      if (window.ResizeObserver) {
        new ResizeObserver(function () { resize(); }).observe(canvas.parentNode);
      }
      ensureLoop();
    },
    start: startLevel,
    pause: function () { if (G.status === 'aim' || G.status === 'flying') { G.prevStatus = G.status; G.status = 'paused'; } },
    resume: function () { if (G.status === 'paused') { G.status = G.prevStatus || 'aim'; lastT = 0; } },
    swap: swap,
    shoot: shoot,
    setAim: function (angle) { G.aimAngle = angle; },
    state: function () {
      var grid = [];
      for (var r = 0; r < G.rows.length; r++) {
        var row = [];
        for (var c = 0; c < G.rows[r].length; c++) {
          var b = G.rows[r][c];
          row.push(b ? P[b.color].key : null);
        }
        grid.push(row);
      }
      return {
        status: G.status, level: G.levelIndex + 1, score: G.score, target: G.target,
        shotsLeft: G.shotsLeft, shotsTotal: G.shotsTotal, shotsTaken: G.shotsTaken,
        dropEvery: G.dropEvery, cur: P[G.cur].key, next: P[G.next].key,
        aimAngle: G.aimAngle, topOff: G.topOff, grid: grid,
        bubbles: countBubbles(), lowest: lowestBottom(), deathY: deathY(),
        W: W, H: H, R: R, rowH: rowH, launcher: launcher(), cellPos: cellPos
      };
    },
    // أدوات للاختبار الآلي فقط
    _debug: {
      setScore: function (v) { G.score = v; pushHud(); },
      clearBoard: function () {
        for (var r = 0; r < G.rows.length; r++)
          for (var c = 0; c < G.rows[r].length; c++) G.rows[r][c] = null;
      },
      killShots: function () { G.shotsLeft = 0; pushHud(); },
      check: function () { checkEnd(); },
      forceDrop: function () { insertTopRow(); },
      setCurrent: function (k) { G.cur = IDX[k]; },
      setGrid: function (grid) {
        G.rows = []; G.topOff = 0;
        for (var i = 0; i < grid.length; i++) {
          var row = grid[i], arr = new Array(row.length);
          for (var c = 0; c < row.length; c++) {
            var ch = row.charAt(c);
            arr[c] = (ch === '.' || ch === ' ') ? null : { color: IDX[ch] };
          }
          G.rows.push(arr);
        }
        pushHud();
      },
      dropping: function () { return G.dropping.length; },
      collide: function (x, y) { return collideAt(x, y); },
      snap: function (x, y) { return snapCell(x, y); },
      setNext: function (k) { G.next = IDX[k]; },
      trace: trace
    }
  };
})();
