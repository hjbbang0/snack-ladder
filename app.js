/* 간식사다리 - 친구들과 간식 쏘기 사다리타기 */
(function () {
  'use strict';
  const AV = ['🐶', '🐱', '🐰', '🦊', '🐼', '🐯', '🐸', '🐵', '🐷', '🐻', '🐨', '🦁'];
  const EMOJI_PICK = ['🍙', '🍜', '🍫', '🍦', '🥤', '🍟', '🌭', '🥛', '🍡', '🥪', '🍪', '🍬', '🍩', '🍗', '🧀', '🍓', '🧋', '🥟'];
  // 우리가 고른 인기 간식 후보 (공식 순위가 아니라 자주 사 먹는 것들을 모은 목록이에요. 자유롭게 고쳐 쓰세요)
  const SNACKS = {
    elem: [['🐻', '젤리'], ['🍭', '막대사탕'], ['🍦', '아이스크림'], ['🥛', '딸기우유'], ['🍜', '컵라면'], ['🍟', '감자칩'], ['🌭', '소시지'], ['🍡', '떡꼬치'], ['🥤', '슬러시'], ['🍫', '초코과자'], ['🍞', '캐릭터 빵'], ['🍪', '쿠키']],
    teen: [['🍙', '삼각김밥'], ['🌶️', '매운 컵라면'], ['🍢', '떡볶이'], ['🍗', '닭강정'], ['🧀', '치즈스틱'], ['🌭', '핫도그'], ['🍟', '감자튀김'], ['🥪', '샌드위치'], ['🍓', '탕후루'], ['🧋', '버블티'], ['🍨', '아이스크림'], ['🍫', '초코바'], ['🥤', '콜라'], ['🥟', '만두']],
    adult: [['☕', '아메리카노'], ['🍵', '녹차라테'], ['🧋', '밀크티'], ['🥐', '크루아상'], ['🍰', '조각케이크'], ['🍮', '푸딩'], ['🥯', '베이글'], ['🥗', '샐러드'], ['🍱', '도시락'], ['🍠', '군고구마'], ['🐟', '붕어빵'], ['🥜', '견과류']],
  };
  const TABS = [['elem', '🎒 초등'], ['teen', '🏫 중고등'], ['adult', '☕ 성인'], ['my', '✏️ 직접']];
  const TAB_DESC = { elem: '초등학생들이 좋아하는 간식', teen: '중고등학생들이 좋아하는 간식', adult: '어른들이 좋아하는 간식' };

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LS = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  };
  const rnd = (n) => Math.floor(Math.random() * n);
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const color = (i) => `hsl(${(i * 47 + 8) % 360} 78% 52%)`;

  // ---------- 상태 ----------
  let cfg = Object.assign({ n: 4, names: [], avs: [], slots: [], tab: 'elem' }, LS.get('jjs.cfg', {}));
  let sel = 0;               // 선택된 간식 칸
  let screen = 'setup';
  let game = null;           // {n, players, snacks, rungs, rows, dest, state[], hide}
  let toastTimer;

  function normCfg() {
    cfg.n = Math.min(8, Math.max(2, cfg.n | 0));
    if (!['elem', 'teen', 'adult', 'my'].includes(cfg.tab)) cfg.tab = cfg.tab === 'mid' ? 'teen' : 'elem';
    cfg.names = cfg.names || []; cfg.avs = cfg.avs || []; cfg.slots = cfg.slots || [];
    for (let i = 0; i < 8; i++) {
      if (cfg.avs[i] == null) cfg.avs[i] = AV[i];
      if (cfg.names[i] == null) cfg.names[i] = '';
      if (cfg.slots[i] === undefined) cfg.slots[i] = null;
    }
  }
  const save = () => LS.set('jjs.cfg', cfg);
  function toast(m) {
    const t = $('#toast'); t.textContent = m; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
  }

  // ---------- 사다리 만들기 ----------
  function makeLadder(n) {
    const rows = 12;
    const rungs = Array.from({ length: rows }, () => Array(n - 1).fill(false));
    const free = (r, g) => !rungs[r][g] && !(g > 0 && rungs[r][g - 1]) && !(g < n - 2 && rungs[r][g + 1]);
    for (let r = 0; r < rows; r++) for (let g = 0; g < n - 1; g++) if (free(r, g) && Math.random() < 0.42) rungs[r][g] = true;
    for (let g = 0; g < n - 1; g++) {            // 칸마다 가로줄 2개 이상 보장
      let c = rungs.filter((row) => row[g]).length, tries = 0;
      while (c < 2 && tries++ < 60) { const r = rnd(rows); if (free(r, g)) { rungs[r][g] = true; c++; } }
    }
    return { rows, rungs };
  }
  // 시작 칸 i에서 내려가는 길(점 목록)과 도착 칸
  function trace(i, g, geo) {
    let pos = i; const pts = [[pos, 0]];
    for (let r = 0; r < g.rows; r++) {
      const y = (r + 0.5) / g.rows;
      if (pos < g.rungs[r].length && g.rungs[r][pos]) { pts.push([pos, y]); pos++; pts.push([pos, y]); }
      else if (pos > 0 && g.rungs[r][pos - 1]) { pts.push([pos, y]); pos--; pts.push([pos, y]); }
    }
    pts.push([pos, 1]);
    return { pts, dest: pos };
  }

  // ---------- 설정 화면 ----------
  function setupView() {
    normCfg();
    const n = cfg.n; const filled = cfg.slots.slice(0, n).filter(Boolean).length;
    let h = `<div class="sign"><div class="open">🏪 OPEN 24시</div><h1><span class="lad">🪜</span>간식사다리</h1>
      <div class="tagline">친구들과 사다리 타고 간식 쏘기!</div>
      <div class="mascots"><span>🐶</span><span>🍙</span><span>🐱</span><span>🍦</span><span>🦊</span></div></div>`;
    const ICON_MINUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>';
    const ICON_PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12"/></svg>';
    h += `<section class="card"><h2>👥 몇 명일까?</h2>
      <div class="stepper"><button data-n="-1" aria-label="줄이기" ${n <= 2 ? 'disabled' : ''}>${ICON_MINUS}</button><div class="num"><b>${n}</b><span>명</span></div><button data-n="1" aria-label="늘리기" ${n >= 8 ? 'disabled' : ''}>${ICON_PLUS}</button></div>
      <p class="hint center">2명부터 8명까지<br>👆 그림을 누르면 캐릭터가 바뀌어요</p>`;
    for (let i = 0; i < n; i++) h += `<div class="prow"><button class="av" data-av="${i}">${cfg.avs[i]}</button><input data-name="${i}" maxlength="6" placeholder="친구${i + 1}" value="${esc(cfg.names[i])}" autocomplete="off"></div>`;
    h += `</section>`;

    h += `<section class="card"><h2>🍬 쏠 간식 정하기 <span class="hint">(${filled}/${n})</span></h2>
      <p class="hint">사다리 아래 칸에 놓일 간식이에요. 도착한 친구가 그 간식을 쏴요!</p>
      <div class="slots">`;
    for (let i = 0; i < n; i++) {
      const s = cfg.slots[i];
      h += `<button class="slot ${s ? '' : 'empty'} ${sel === i ? 'sel' : ''}" data-slot="${i}"><span class="e">${s ? s[0] : '➕'}</span><span><span class="no">간식 ${i + 1}</span>${s ? esc(s[1]) : '비어 있어요'}</span></button>`;
    }
    h += `</div><div class="tabs">${TABS.map(([k, t]) => `<button class="tab ${cfg.tab === k ? 'on' : ''}" data-tab="${k}">${t}</button>`).join('')}</div>`;
    if (cfg.tab === 'my') {
      h += `<form id="myForm" class="row"><select id="myEmoji">${EMOJI_PICK.map((e) => `<option>${e}</option>`).join('')}</select><input id="myName" maxlength="10" placeholder="간식 이름" autocomplete="off"><button class="btn small" type="submit" style="box-shadow:none">넣기</button></form>`;
    } else {
      h += `<p class="hint">${TAB_DESC[cfg.tab]}<br>누르면 선택한 칸(${sel + 1}번)에 들어가요</p>
        <div class="chips">${SNACKS[cfg.tab].map(([e, nm], k) => `<button class="chip" data-chip="${k}">${e} ${nm}</button>`).join('')}</div>`;
    }
    h += `<div class="actions"><button class="btn small ghost" data-act="auto">🎲 인기 간식 자동 채우기</button><button class="btn small ghost" data-act="clear">🧹 비우기</button></div></section>`;
    h += `<button class="btn full" data-act="start" style="font-size:22px;padding:15px">🪜 사다리 만들기!</button>
      <div class="foot">JJbros Imagine Studio · 상상하면 현실이 된다</div>`;
    return h;
  }

  // ---------- 게임 화면 ----------
  function startGame() {
    normCfg(); const n = cfg.n;
    const slots = cfg.slots.slice(0, n);
    if (slots.some((s) => !s)) return toast(`간식 ${n}개를 모두 정해주세요 🍬`);
    const lad = makeLadder(n);
    game = {
      n, rows: lad.rows, rungs: lad.rungs, hide: true,
      players: Array.from({ length: n }, (_, i) => ({ name: (cfg.names[i] || '').trim() || `친구${i + 1}`, e: cfg.avs[i] })),
      snacks: slots.map((s) => ({ e: s[0], n: s[1] })),
      state: Array(n).fill('idle'),      // idle | run | done
    };
    game.paths = game.players.map((_, i) => trace(i, game));
    screen = 'game'; render(); window.scrollTo(0, 0);
  }

  function gameView() {
    const g = game; const n = g.n; const cols = `grid-template-columns:repeat(${n},1fr)`;
    let h = `<div class="gtop"><button class="btn small ghost" data-act="back">← 설정</button><h2>🪜 간식사다리</h2><span class="hint hintmini">눌러서 출발!</span></div>`;
    h += `<div class="ctrl"><button class="btn small green" data-act="all">▶ 전부 출발</button><button class="btn small ghost" data-act="reshuffle">🔀 섞기</button><button class="btn small ghost" data-act="hide">${g.hide ? '👀 보이기' : '🙈 가리기'}</button></div>`;
    h += `<div class="board" id="board"><div class="cols" id="top" style="${cols}">${g.players.map((p, i) => `<button class="pcell ${g.state[i]}" data-go="${i}" style="--c:${color(i)}"><span class="face">${p.e}</span><span class="nm">${esc(p.name)}</span></button>`).join('')}</div>
      <svg class="ladder" id="lad"></svg>
      <div class="cols" id="bot" style="${cols}"></div></div>
      <div class="result" id="result"></div>
      <div class="foot">JJbros Imagine Studio · 상상하면 현실이 된다</div>`;
    return h;
  }

  // 가로 폭에 맞춰 사다리 그리기 (이미 끝난 친구들의 길도 같이 그려요)
  let ladW = 0, ladH = 0;
  function drawLadder() {
    const g = game; const svg = $('#lad'); if (!svg) return;
    const W = svg.parentElement.clientWidth - 12; const n = g.n;
    drawBottom();                                   // 아래 칸을 먼저 그려야 남는 높이를 정확히 잴 수 있어요
    const board = $('#board'); svg.style.height = '0px';
    const used = board.getBoundingClientRect().top + window.scrollY + board.offsetHeight + 22;   // 사다리 말고 차지하는 높이
    const H = Math.round(Math.min(560, Math.max(110, window.innerHeight - used)));
    ladH = window.innerHeight;
    ladW = W; const cw = W / n;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('height', H); svg.style.height = H + 'px';
    const X = (c) => (c + 0.5) * cw, Y = (f) => 6 + f * (H - 12);
    let s = '';
    for (let c = 0; c < n; c++) s += `<line x1="${X(c)}" y1="0" x2="${X(c)}" y2="${H}" stroke="#1B2A4E" stroke-width="7" stroke-linecap="round"/><line x1="${X(c) - 1.5}" y1="0" x2="${X(c) - 1.5}" y2="${H}" stroke="#4A5E94" stroke-width="2" stroke-linecap="round"/>`;
    for (let r = 0; r < g.rows; r++) for (let c = 0; c < n - 1; c++) if (g.rungs[r][c]) { const y = Y((r + 0.5) / g.rows); s += `<line x1="${X(c)}" y1="${y}" x2="${X(c + 1)}" y2="${y}" stroke="#F08A24" stroke-width="7" stroke-linecap="round"/><line x1="${X(c)}" y1="${y - 1.5}" x2="${X(c + 1)}" y2="${y - 1.5}" stroke="#FFC074" stroke-width="2" stroke-linecap="round"/>`; }
    g.players.forEach((p, i) => {
      const d = g.paths[i].pts.map(([c, f], k) => `${k ? 'L' : 'M'}${X(c).toFixed(1)} ${Y(f).toFixed(1)}`).join(' ');
      s += `<path id="p${i}" d="${d}" fill="none" stroke="${color(i)}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".92" style="display:${g.state[i] === 'idle' ? 'none' : 'block'}"/>`;
    });
    g.players.forEach((p, i) => { s += `<text id="m${i}" font-size="${Math.round(Math.min(32, Math.max(20, cw * 0.62)))}" text-anchor="middle" dominant-baseline="central" style="display:none">${p.e}</text>`; });
    svg.innerHTML = s;
    g.players.forEach((p, i) => { if (g.state[i] === 'done') { const m = $('#m' + i); const pt = g.paths[i].pts[g.paths[i].pts.length - 1]; m.setAttribute('x', X(pt[0])); m.setAttribute('y', Y(pt[1]) - 14); m.style.display = 'block'; } });
    drawResult();
  }

  function drawBottom() {
    const g = game; const bot = $('#bot'); if (!bot) return;
    const owner = Array(g.n).fill(null); g.players.forEach((p, i) => { if (g.state[i] === 'done') owner[g.paths[i].dest] = i; });
    bot.innerHTML = g.snacks.map((s, c) => {
      const o = owner[c]; const show = !g.hide || o != null;
      return `<div class="scell ${show ? '' : 'hid'} ${o != null && g.popCol === c ? 'pop' : ''}"><div class="tag"><span class="se">${show ? s.e : '🎁'}</span><span class="sn">${show ? esc(s.n) : '???'}</span></div><div class="who">${o != null ? esc(g.players[o].e) + ' ' + esc(g.players[o].name) : ''}</div></div>`;
    }).join('');
  }

  function drawResult() {
    const g = game; const box = $('#result'); if (!box) return;
    const done = g.players.map((p, i) => i).filter((i) => g.state[i] === 'done');
    if (!done.length) { box.innerHTML = ''; return; }
    let h = '';
    if (done.length === g.n) h += `<div class="banner">🎉 모두 도착! 맛있게 쏘기~ 🎉</div>`;
    h += `<section class="card" style="margin-top:6px"><h2>🍬 간식 쏘기 결과</h2>`;
    done.forEach((i) => { const s = g.snacks[g.paths[i].dest]; h += `<div class="res"><span class="b">${g.players[i].e}</span><span class="t">${esc(g.players[i].name)}<small>쏜다! 💸</small></span><span class="b">${s.e}</span><span>${esc(s.n)}</span></div>`; });
    h += `</section>`;
    if (done.length === g.n) h += `<div class="ctrl" style="justify-content:center"><button class="btn small" data-act="copy">📋 결과 복사/공유</button><button class="btn small green" data-act="again">🔁 다시 하기</button></div>`;
    box.innerHTML = h;
  }

  // ---------- 달리기 애니메이션 ----------
  function run(i, done) {
    const g = game; if (!g || g.state[i] !== 'idle') return;
    g.state[i] = 'run';
    const cell = document.querySelector(`[data-go="${i}"]`); if (cell) cell.classList.add('run');
    const path = $('#p' + i), m = $('#m' + i); if (!path || !m) return;
    const len = path.getTotalLength(); path.style.display = 'block'; path.style.strokeDasharray = len; path.style.strokeDashoffset = len; m.style.display = 'block';
    const dur = Math.max(1800, len * 4.2); const t0 = performance.now(); const gg = g;
    (function step(ts) {
      if (game !== gg || !document.body.contains(path)) return;       // 화면이 바뀌면 중단
      const p = Math.min(1, (ts - t0) / dur);
      const q = p;                                                    // 일정한 속도로 내려와요
      const pt = path.getPointAtLength(len * q);
      path.style.strokeDashoffset = len * (1 - q);
      m.setAttribute('x', pt.x); m.setAttribute('y', pt.y - 2 - (Math.sin(q * len / 9) * 3));
      if (p < 1) return requestAnimationFrame(step);
      g.state[i] = 'done'; g.popCol = g.paths[i].dest; render(true); burst(g.snacks[g.paths[i].dest].e); g.popCol = null;
      if (done) done();
    })(t0);
  }
  function runAll() {
    const g = game; let delay = 0;
    g.players.forEach((p, i) => { if (g.state[i] === 'idle') { setTimeout(() => { if (game === g) run(i); }, delay); delay += 550; } });
  }

  function burst(e) {
    for (let k = 0; k < 10; k++) {
      const s = document.createElement('span'); s.className = 'confetti'; s.textContent = k % 3 ? e : '🎉';
      s.style.left = Math.random() * 100 + 'vw'; s.style.animationDelay = (Math.random() * 0.5) + 's'; s.style.fontSize = (20 + Math.random() * 16) + 'px';
      document.body.appendChild(s); setTimeout(() => s.remove(), 3200);
    }
  }

  // ---------- 그리기 ----------
  function render(keep) {
    const app = $('#app'); const y = window.scrollY; document.body.classList.toggle('game', screen === 'game');
    if (screen === 'setup') { app.innerHTML = setupView(); }
    else if (keep && $('#lad')) { // 사다리는 다시 그리지 않고 위아래만 갱신 (애니메이션 유지)
      document.querySelectorAll('.pcell').forEach((c, i) => { c.className = 'pcell ' + game.state[i]; });
      drawBottom(); drawResult();
      game.players.forEach((p, i) => { if (game.state[i] === 'done') { const m = $('#m' + i); if (m) { const pts = game.paths[i].pts; const last = pts[pts.length - 1]; const cw = ladW / game.n; const H = parseFloat($('#lad').style.height); m.setAttribute('x', (last[0] + 0.5) * cw); m.setAttribute('y', 6 + last[1] * (H - 12) - 14); } } });
      return;
    } else { app.innerHTML = gameView(); drawLadder(); }
    window.scrollTo(0, y);
  }

  function resultText() {
    const g = game;
    return '🪜 간식사다리 결과\n' + g.players.map((p, i) => { const s = g.snacks[g.paths[i].dest]; return `${p.e} ${p.name} → ${s.e} ${s.n} 쏜다!`; }).join('\n') + '\n\n#간식사다리 · JJbros Imagine Studio';
  }

  // ---------- 이벤트 ----------
  document.addEventListener('input', (e) => { const i = e.target.dataset && e.target.dataset.name; if (i != null) { cfg.names[+i] = e.target.value; save(); } });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    if (e.target.id === 'myForm') {
      const name = $('#myName').value.trim(); if (!name) return toast('간식 이름을 적어주세요');
      cfg.slots[sel] = [$('#myEmoji').value, name]; save(); sel = nextEmpty(sel); render();
    }
  });
  function nextEmpty(from) { for (let k = 1; k <= cfg.n; k++) { const j = (from + k) % cfg.n; if (!cfg.slots[j]) return j; } return from; }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-n],[data-av],[data-slot],[data-tab],[data-chip],[data-act],[data-go]'); if (!t) return; const d = t.dataset;
    if (d.n) { cfg.n = Math.min(8, Math.max(2, cfg.n + Number(d.n))); sel = Math.min(sel, cfg.n - 1); save(); render(); }
    else if (d.av != null) { const i = +d.av; cfg.avs[i] = AV[(AV.indexOf(cfg.avs[i]) + 1) % AV.length]; save(); render(); }
    else if (d.slot != null) { sel = +d.slot; render(); }
    else if (d.tab) { cfg.tab = d.tab; save(); render(); }
    else if (d.chip != null) { const s = SNACKS[cfg.tab][+d.chip]; cfg.slots[sel] = [s[0], s[1]]; save(); sel = nextEmpty(sel); render(); }
    else if (d.go != null) { run(+d.go); }
    else if (d.act === 'auto') { const pool = shuffle(cfg.tab === 'my' ? SNACKS.elem.concat(SNACKS.teen, SNACKS.adult) : SNACKS[cfg.tab]); const seen = new Set(); const uniq = pool.filter((s) => (seen.has(s[1]) ? false : seen.add(s[1]))); for (let i = 0; i < cfg.n; i++) cfg.slots[i] = uniq[i % uniq.length]; save(); sel = 0; render(); toast('🎲 간식을 골랐어요!'); }
    else if (d.act === 'clear') { for (let i = 0; i < 8; i++) cfg.slots[i] = null; save(); sel = 0; render(); }
    else if (d.act === 'start') startGame();
    else if (d.act === 'back') { screen = 'setup'; game = null; render(); }
    else if (d.act === 'all') runAll();
    else if (d.act === 'reshuffle') { if (game.state.some((s) => s === 'run')) return toast('달리는 중이에요!'); const lad = makeLadder(game.n); Object.assign(game, { rows: lad.rows, rungs: lad.rungs, state: Array(game.n).fill('idle') }); game.paths = game.players.map((_, i) => trace(i, game)); render(); toast('🔀 사다리를 새로 섞었어요'); }
    else if (d.act === 'again') { const lad = makeLadder(game.n); Object.assign(game, { rows: lad.rows, rungs: lad.rungs, state: Array(game.n).fill('idle') }); game.paths = game.players.map((_, i) => trace(i, game)); render(); window.scrollTo(0, 0); }
    else if (d.act === 'hide') { game.hide = !game.hide; render(); }
    else if (d.act === 'copy') {
      const txt = resultText();
      if (navigator.share) navigator.share({ text: txt }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast('📋 복사했어요! 단톡방에 붙여넣기'), () => toast('복사하지 못했어요'));
    }
  });

  let rt;
  window.addEventListener('resize', () => {
    clearTimeout(rt); rt = setTimeout(() => {
      if (screen !== 'game' || !game || game.state.includes('run')) return;
      const svg = $('#lad'); if (svg && (Math.abs(svg.parentElement.clientWidth - 12 - ladW) > 4 || Math.abs(window.innerHeight - ladH) > 40)) drawLadder();
    }, 200);
  });

  // 테스트/디버그용 (화면에는 영향 없음)
  window.__ladder = { makeLadder, trace };
  normCfg(); render();
})();
