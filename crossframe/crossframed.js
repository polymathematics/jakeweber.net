// crossframe solver: one puzzle (see tools/build.mjs for the format).
// Each answer you solve brings the photo further into focus. Guess who or what it is whenever you think you know.
(() => {
  const X = window.Crossframed;
  const $ = (id) => document.getElementById(id);
  const P = (window.CROSSFRAMED_PUZZLES || []).at(-1);
  if (!P) { document.querySelector('.page').innerHTML = '<p style="padding:60px;text-align:center;font:italic 18px Georgia">No puzzle loaded.</p>'; return; }

  const [H, W] = P.size;
  const KEY = 'crossframed:' + P.id;
  const no = String(P.number).padStart(3, '0');
  // neighbours in the list are far apart in hue, so crossing answers rarely look alike
  const COLORS = ['--c-green', '--c-red', '--c-blue', '--c-gold', '--c-forest', '--c-orange', '--c-sky', '--c-silver'];
  const css = getComputedStyle(document.documentElement);
  const SHIM_STEP = 90, SHIM_LEN = 950;
  document.title = `crossframe No. ${no}: ${P.title}`;

  // ---- words, cells ----
  const words = X.numberWords(P.words);
  const cellWords = {};
  words.forEach((w, i) => {
    w.color = css.getPropertyValue(COLORS[i % COLORS.length]).trim();
    w.cells.forEach(([r, c]) => { (cellWords[r + ',' + c] ||= {})[w.dir] = w; });
  });
  const n = words.length;
  const isCell = (r, c) => !!cellWords[r + ',' + c];

  // ---- state ----
  const empty = () => Array.from({ length: H }, () => Array(W).fill(''));
  let fills = empty(), elapsed = 0, done = false, sel = { r: 0, c: 0 }, dir = 'A';
  // spotted: how many answers were in when the solver named the person (null = not yet)
  let spotted = null, spottedAt = 0, nameUsed = '', wrong = [], reveal = null;
  const solved = new Set();
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    // a save from before the grid was edited no longer fits it: start fresh
    const fits = s && Array.isArray(s.fills) && s.fills.length === H && s.fills.every((row) => row.length === W) && (!s.rev || !P.rev || s.rev === P.rev);
    if (fits) ({ fills, elapsed = 0, done = false, spotted = null, spottedAt = 0, nameUsed = '', wrong = [] } = s);
  } catch (e) {}
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ rev: P.rev, fills, elapsed, done, spotted, spottedAt, nameUsed, wrong }));
      $('saved').textContent = 'Progress saved in this browser.';
      dispatchEvent(new Event('crossframed:saved'));
    } catch (e) { $('saved').textContent = 'This browser is not saving progress (private window?).'; }
  };
  const letters = (w) => w.cells.map(([r, c]) => fills[r][c]).join('');
  const isSolved = (w) => { const s = letters(w); return s.length === w.len && X.answerHash(P.id, w.id, s) === w.hash; };
  const solvedCell = (r, c) => { const cw = cellWords[r + ',' + c]; return (cw.A && solved.has(cw.A.id)) || (cw.D && solved.has(cw.D.id)); };
  words.forEach((w) => isSolved(w) && solved.add(w.id));
  // the reveal is sealed: it opens with a correct name, or with the finished grid
  const openWithName = (name) => { const hit = P.names.find((x) => x.hash === X.nameHash(P.id, name)); return hit ? X.unseal(hit.box, X.nameKey(P.id, name)) : null; };
  const openWithGrid = () => X.unseal(P.gridBox, X.gridKey(P.id, [...words].sort((a, b) => a.id.localeCompare(b.id)).map(letters)));
  if (nameUsed) reveal = openWithName(nameUsed);
  if (!reveal && done) reveal = openWithGrid();

  // ---- page text ----
  $('pnum').textContent = P.number;
  $('ptitle').textContent = P.title;
  $('pby').textContent = 'by ' + P.author;
  $('pnote').textContent = P.note;
  $('dl-no').textContent = 'No. ' + no;
  $('kicker').textContent = 'Photo No. ' + no;
  const img = $('portrait');
  // ---- the locked photo (see core.js): a stage image per number of answers solved, the sharp one with the reveal ----
  const PH = (window.CROSSFRAMED_PHOTOS || {})[P.id];
  const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  let shown = null, shownUrl = '';
  const showBytes = (bytes, tag) => {
    const url = URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }));
    img.src = url;
    if (shownUrl) URL.revokeObjectURL(shownUrl);
    shownUrl = url; shown = tag;
  };
  const showPhoto = () => {
    if (!PH) { if (!img.getAttribute('src') && P.portrait) img.src = P.portrait; return; }  // a puzzle built before the lock
    if (reveal && reveal.photoKey) { if (shown !== 'full') showBytes(X.xorBytes(fromB64(PH.full), reveal.photoKey), 'full'); return; }
    const k = Math.min(solved.size, PH.stages.length - 1);
    if (shown === k) return;
    if (k === 0) return showBytes(fromB64(PH.stages[0]), 0);
    // the solved answers themselves are the key to this stage
    const sk = X.stageKey(P.id, words.filter((w) => solved.has(w.id)).map((w) => [w.id, letters(w)]));
    const box = PH.boxes[X.boxId(sk)], key = box && X.unseal(box, sk);
    if (typeof key === 'string') showBytes(X.xorBytes(fromB64(PH.stages[k]), key), k);
  };
  $('frame').style.setProperty('--fx', P.focus[0] + '%');
  $('frame').style.setProperty('--fy', P.focus[1] + '%');
  const zoom = P.zoom || 1;

  // ---- grid + clue lists ----
  const grid = $('grid');
  grid.style.gridTemplateColumns = `repeat(${W}, 1fr)`;
  const nums = {};
  words.forEach((w) => (nums[w.row + ',' + w.col] = w.num));
  const cellEls = {};
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const el = document.createElement('div');
    const k = r + ',' + c;
    if (!isCell(r, c)) { el.className = 'void'; grid.appendChild(el); continue; }
    el.className = 'cell';
    el.setAttribute('role', 'gridcell');
    const cw = cellWords[k];
    if (nums[k]) el.insertAdjacentHTML('beforeend', `<span class="num">${nums[k]}</span>`);
    el.insertAdjacentHTML('beforeend', '<span class="ltr"></span><span class="bar-a"></span><span class="bar-d"></span>');
    if (cw.A) el.style.setProperty('--ca', cw.A.color);
    if (cw.D) el.style.setProperty('--cd', cw.D.color);
    el.addEventListener('animationend', (e) => { if (e.target.classList.contains('ltr')) el.classList.remove('shim'); });
    el.addEventListener('mousedown', (e) => {
      e.preventDefault();
      skipped = [];
      if (sel.r === r && sel.c === c) toggleDir(); else { sel = { r, c }; if (!cw[dir]) dir = dir === 'A' ? 'D' : 'A'; }
      focusKb(); render(); lookAtCell();
    });
    cellEls[k] = el;
    grid.appendChild(el);
  }
  for (const d of ['A', 'D']) {
    const ol = $('list-' + d);
    words.filter((w) => w.dir === d).forEach((w) => {
      const li = document.createElement('li');
      li.id = 'clue-' + w.id;
      li.style.setProperty('--wc', w.color);
      li.innerHTML = '<span class="n"></span><span class="t"></span><span class="ans"></span><span class="fact"></span>';
      li.querySelector('.n').textContent = w.num;
      li.querySelector('.t').textContent = w.clue;
      li.addEventListener('click', () => { selectWord(w); focusKb(); render(); lookAtCell(); });
      ol.appendChild(li);
    });
  }
  $('meter').innerHTML = words.map((w) => `<i style="--mc:${w.color}"></i>`).join('');

  // ---- navigation (as in crosslink, but squares can sit apart on plain paper) ----
  const kb = $('kb');
  const focusKb = () => kb.focus({ preventScroll: true });
  const curWord = () => cellWords[sel.r + ',' + sel.c][dir];
  const toggleDir = () => { const o = dir === 'A' ? 'D' : 'A'; if (cellWords[sel.r + ',' + sel.c][o]) dir = o; };
  const selectWord = (w) => {
    dir = w.dir;
    const gap = w.cells.findIndex(([r, c]) => !fills[r][c]);
    const [r, c] = gap >= 0 ? w.cells[gap] : w.cells[0];
    sel = { r, c };
    // squares jumped over to reach the first empty one, in case the solver types the word from the top
    skipped = gap > 0 ? w.cells.slice(0, gap) : [];
  };
  const step = (dr, dc) => {
    let r = sel.r + dr, c = sel.c + dc;
    while (r >= 0 && c >= 0 && r < H && c < W) { if (isCell(r, c)) { sel = { r, c }; return; } r += dr; c += dc; }
  };
  const nextWord = (delta) => { const i = words.indexOf(curWord()); selectWord(words[(i + delta + n) % n]); };
  const nextInDir = (delta) => { const list = words.filter((w) => w.dir === dir), i = list.indexOf(curWord()); selectWord(list[(i + delta + list.length) % list.length]); };
  const moveVert = (dr) => { step(dr, 0); if (!cellWords[sel.r + ',' + sel.c][dir]) dir = dir === 'A' ? 'D' : 'A'; };
  // on a crossing square going down, the first press turns across; otherwise it moves a square, like ↑ ↓
  const moveHoriz = (dc) => {
    if (dir === 'D' && cellWords[sel.r + ',' + sel.c].A) { dir = 'A'; return; }
    step(0, dc);
    if (!cellWords[sel.r + ',' + sel.c][dir]) dir = dir === 'A' ? 'D' : 'A';
  };

  // Filled squares the cursor just jumped over (crosslink's trick). If the solver types those same letters
  // next, they're typing the whole word out, so the letters confirm the filled squares instead.
  let skipped = [];
  const echo = ([r, c]) => { const el = cellEls[r + ',' + c]; el.classList.remove('echo'); void el.offsetWidth; el.classList.add('echo'); };
  const type = (ch) => {
    if (done) return;
    if (skipped.length) {
      const [r, c] = skipped[0];
      if (fills[r][c] === ch) { echo(skipped.shift()); render(); return; }
      skipped = [];
    }
    const w = curWord();
    if (!solvedCell(sel.r, sel.c)) fills[sel.r][sel.c] = ch;
    const i = w.cells.findIndex(([r, c]) => r === sel.r && c === sel.c);
    const rest = w.cells.slice(i + 1);
    const gap = rest.findIndex(([r, c]) => !fills[r][c]);
    const nxt = gap >= 0 ? rest[gap] : rest[0];
    skipped = gap > 0 ? rest.slice(0, gap) : [];
    if (nxt) sel = { r: nxt[0], c: nxt[1] };
    afterChange();
  };
  const back = () => {
    if (done) return;
    if (fills[sel.r][sel.c] && !solvedCell(sel.r, sel.c)) fills[sel.r][sel.c] = '';
    else {
      const w = curWord(), i = w.cells.findIndex(([r, c]) => r === sel.r && c === sel.c);
      const prev = w.cells.slice(0, i).reverse().find(([r, c]) => !solvedCell(r, c));
      if (prev) { sel = { r: prev[0], c: prev[1] }; fills[prev[0]][prev[1]] = ''; }
    }
    afterChange();
  };
  kb.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (/^[a-z]$/i.test(k)) { e.preventDefault(); type(k.toUpperCase()); lookAtCell(); return; }
    skipped = [];
    if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); back(); }
    else if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); moveHoriz(k === 'ArrowLeft' ? -1 : 1); render(); }
    else if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); moveVert(k === 'ArrowUp' ? -1 : 1); render(); }
    else if (k === 'Tab') { e.preventDefault(); nextWord(e.shiftKey ? -1 : 1); render(); }
    else if (k === ' ') { e.preventDefault(); nextInDir(e.shiftKey ? -1 : 1); render(); }
    lookAtCell();
  });
  kb.addEventListener('input', () => {
    const v = kb.value.replace(/[^a-z]/gi, '');
    kb.value = '';
    for (const ch of v) type(ch.toUpperCase());
    lookAtCell();
  });

  // ---- solving ----
  let toastT;
  const toast = (color, bold, rest) => {
    const t = $('toast');
    t.style.setProperty('--wc', color);
    t.innerHTML = '<span class="sq"></span><b></b><span></span>';
    t.querySelector('b').textContent = bold;
    t.querySelector('span:last-child').textContent = rest;
    t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2800);
  };
  const shimmerWord = (w) => {
    const settle = w.len * SHIM_STEP + SHIM_LEN * .6;
    w.cells.forEach(([r, c], i) => {
      const el = cellEls[r + ',' + c];
      el.style.setProperty('--d', i * SHIM_STEP + 'ms');
      el.style.setProperty('--bd', settle + 'ms');
      el.style.setProperty('--lc', w.color);
      el.classList.remove('shim'); void el.offsetWidth; el.classList.add('shim');
    });
    return settle;
  };
  const flashPhoto = () => { const f = $('frame'); f.classList.remove('flashing'); void f.offsetWidth; f.classList.add('flashing'); };
  const nudge = (...els) => els.forEach((el) => { el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge'); });
  let say = null; // a one-off line for the cartoon, until the next change

  const afterChange = () => {
    const before = new Set(solved);
    words.forEach((w) => (isSolved(w) ? solved.add(w.id) : solved.delete(w.id)));
    const fresh = words.filter((w) => solved.has(w.id) && !before.has(w.id));
    say = null;
    if (fresh.length && !done) {
      const settle = Math.max(...fresh.map(shimmerWord));
      setTimeout(() => { flashPhoto(); render(); }, settle * .5);
      glanceAtPhoto(settle * .5);
      const w = fresh[0];
      if (solved.size < n) setTimeout(() => toast(w.color, letters(w), reveal ? 'is in.' : `is in. The photo sharpens (${solved.size}/${n}).`), settle);
      say = solved.size < n ? stageLine() : null;
      if (solved.size === n) {
        done = true;
        reveal = reveal || openWithGrid();
        setTimeout(() => { flashPhoto(); openSheet('grid'); }, settle + 500);
      }
    }
    save(); render();
  };

  // ---- guessing ----
  $('guess').addEventListener('submit', (e) => {
    e.preventDefault();
    const raw = $('guess-in').value, norm = X.normName(raw);
    if (!norm) return;
    const r = openWithName(raw);
    if (r) {
      reveal = r; spotted = solved.size; spottedAt = elapsed; nameUsed = raw;
      flashPhoto(); glanceAtPhoto(0);
      say = null;
      save(); render();
      setTimeout(() => openSheet('spotted'), 1500);
    } else {
      if (!wrong.includes(norm)) wrong.push(norm);
      say = `${raw.trim()}? No, that's not it. ${solved.size < n ? 'Another answer might help.' : ''}`;
      $('guess-in').select();
      nudge($('guess'), $('assist'));
      save(); render();
    }
  });

  // ---- the cartoon cast: one character per visit ----
  const castIds = ['cast-gramps', 'cast-mrs', 'cast-kid', 'cast-girl'];
  const castId = castIds[Math.floor(Math.random() * castIds.length)];
  document.querySelectorAll('.gramps').forEach((svg) => svg.toggleAttribute('hidden', svg.id !== castId));
  // what they say as the face comes into view, by how many answers are in
  const STAGES = [
    "Something in the fog. Any idea what?",
    "Hmm. Is that... a person? A place? A thing?",
    "Wait, I think I can make out a shape.",
    "I've seen that somewhere before...",
    "Ooh, it's on the tip of my tongue!",
    "Oh come on, you must know what that is by now!",
  ];
  function stageLine() { return STAGES[Math.min(Math.round(solved.size / n * (STAGES.length - 1)), STAGES.length - 1)]; }
  const bubbleLine = () => {
    if (say) return say;
    if (done && reveal) return spotted != null ? `You spotted ${reveal.name} early, and finished the grid too. Show-off.` : `It was ${reveal.name} all along! Read the clues again now.`;
    if (reveal) return `${reveal.name}! I knew that. Want to finish the grid anyway?`;
    return stageLine();
  };

  // eyes follow the cursor, watch the square being typed in, and glance at the photo when it changes
  let lookAt = null, lookQueued = false, glanceT;
  const look = () => {
    const svg = $(castId), m = svg && svg.getScreenCTM();
    if (!m) return;
    let tx, ty;
    if (lookAt) ({ x: tx, y: ty } = lookAt);
    else { const b = $('bubble').getBoundingClientRect(); tx = b.left + b.width / 2; ty = b.top; }
    svg.querySelectorAll('.pupil').forEach((p) => {
      const bx = +p.dataset.x, by = +p.dataset.y, max = +p.dataset.max;
      const vx = tx - (m.a * bx + m.e), vy = ty - (m.d * by + m.f), d = Math.hypot(vx, vy) || 1;
      const k = (max * Math.min(1, d / 120)) / d;
      p.setAttribute('transform', `translate(${(vx * k).toFixed(2)} ${(vy * k).toFixed(2)})`);
    });
  };
  const queueLook = () => { if (lookQueued) return; lookQueued = true; requestAnimationFrame(() => { lookQueued = false; look(); }); };
  let glancing = false;
  const glanceAtPhoto = (delay) => {
    clearTimeout(glanceT);
    glanceT = setTimeout(() => {
      const r = $('frame').getBoundingClientRect();
      lookAt = { x: r.left + r.width / 2, y: r.top + r.height * .35 }; glancing = true; queueLook();
      glanceT = setTimeout(() => { glancing = false; lookAtCell(); }, 1800);
    }, delay);
  };
  const lookAtCell = () => {
    if (glancing) return;
    const el = cellEls[sel.r + ',' + sel.c];
    if (!el) return;
    const r = el.getBoundingClientRect();
    lookAt = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    queueLook();
  };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !glancing) { lookAt = { x: e.clientX, y: e.clientY }; queueLook(); } });
  document.documentElement.addEventListener('mouseleave', () => { lookAt = null; queueLook(); });
  addEventListener('scroll', queueLook, { passive: true });
  addEventListener('resize', queueLook);
  $('bubble-btn').addEventListener('click', () => { $('guess-in').focus(); glanceAtPhoto(0); });

  // ---- render ----
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const renderPhoto = () => {
    const k = solved.size, open = !!reveal, f = $('frame');
    showPhoto();
    const left = open ? 0 : (n - k) / n;
    // eases in steeply, so the first few answers already give a hint of the subject
    const fade = Math.pow(left, 1.6);
    f.style.setProperty('--blur', (open ? 0 : 34 * fade).toFixed(1) + 'px');
    // starts close in on the subject and pulls back to the framing the puzzle asks for
    f.style.setProperty('--zoom', (zoom * (1 + .25 * left)).toFixed(3));
    f.style.setProperty('--gray', open ? 0 : (.6 * left).toFixed(2));
    f.style.setProperty('--bright', open ? 1 : (1 + .15 * left).toFixed(3));
    f.style.setProperty('--contrast', open ? 1.05 : (1.05 - .15 * left).toFixed(3));
    f.style.setProperty('--veil', open ? 0 : (.15 + .7 * fade).toFixed(2));
    const ripple = document.getElementById('liquid-amt');
    if (ripple) ripple.setAttribute('scale', open ? 0 : (36 * fade).toFixed(1));
    $('lens').textContent = open ? 'In focus' : `Focus ${k}/${n}`;
    $('photo').classList.toggle('revealed', open);
    if (open) {
      $('who').textContent = reveal.name;
      $('who-line').textContent = reveal.line;
      $('credit').textContent = reveal.credit;
      const a = $('who-link'), url = /^https?:\/\//i.test(reveal.link || '') ? reveal.link : '';
      a.hidden = !url;
      if (url) { a.href = url; a.textContent = (reveal.linkText || 'Read more') + ' \u2197'; }
      img.alt = 'Photo of ' + reveal.name;
    } else {
      $('who').textContent = 'What\'s in the frame?';
      $('who-line').textContent = 'Every answer is a clue to the same person, place or thing.';
      $('credit').textContent = '';
      $('who-link').hidden = true;
    }
    $('meter').querySelectorAll('i').forEach((el, i) => el.classList.toggle('on', solved.has(words[i].id)));
    // guess box, or the record of the guess
    const g = $('guess');
    g.hidden = open;
    let sp = document.querySelector('.spotted');
    if (open && !sp) { sp = document.createElement('p'); sp.className = 'spotted'; g.after(sp); }
    if (sp) {
      sp.hidden = !open;
      sp.innerHTML = spotted != null
        ? `<span class="stamp">${spotted}/${n}</span><span>Spotted after ${spotted} of ${n} answers${wrong.length ? `, with ${wrong.length} wrong guess${wrong.length > 1 ? 'es' : ''}` : ''}.</span>`
        : `<span class="stamp">${n}/${n}</span><span>Revealed by finishing the grid.</span>`;
    }
    $('guess-note').innerHTML = wrong.length ? 'Not it: ' + wrong.map((w) => `<span class="x"></span>`).join(', ') : '';
    $('guess-note').querySelectorAll('.x').forEach((el, i) => (el.textContent = wrong[i]));
  };
  const render = () => {
    const w = curWord();
    const inW = new Set(w.cells.map(([r, c]) => r + ',' + c));
    for (const k in cellEls) {
      const el = cellEls[k], [r, c] = k.split(',').map(Number), cw = cellWords[k];
      const sa = !!(cw.A && solved.has(cw.A.id)), sd = !!(cw.D && solved.has(cw.D.id));
      el.querySelector('.ltr').textContent = fills[r][c];
      el.classList.toggle('sel', r === sel.r && c === sel.c);
      el.classList.toggle('inword', inW.has(k));
      el.classList.toggle('sa', sa);
      el.classList.toggle('sd', sd);
      el.classList.toggle('solved', sa || sd);
      if (!el.classList.contains('shim') && (sa || sd)) el.style.setProperty('--lc', (sa ? cw.A : cw.D).color);
    }
    $('cb-tag').textContent = w.num + w.dir;
    $('cb-tag').parentElement.style.setProperty('--wc', solved.has(w.id) ? w.color : '');
    $('cb-txt').textContent = w.clue;
    const cross = cellWords[sel.r + ',' + sel.c][dir === 'A' ? 'D' : 'A'];
    words.forEach((x) => {
      const li = $('clue-' + x.id);
      li.classList.toggle('cur', x === w);
      li.classList.toggle('cross', x === cross);
      li.querySelector('.ans').textContent = solved.has(x.id) ? letters(x) : '';
      // once you know what it is, each solved answer explains itself
      li.querySelector('.fact').textContent = reveal && solved.has(x.id) ? reveal.facts[x.id] || '' : '';
    });
    $('focus').textContent = reveal ? 'Found' : `${solved.size}/${n}`;
    $('time').textContent = fmt(elapsed);
    $('bubble-say').textContent = bubbleLine();
    $('bubble-btn').hidden = !!reveal;
    $('bubble-btn').textContent = 'I think I know!';
    $('mode-cap').textContent = reveal
      ? (done ? 'Puzzle complete.' : `${n - solved.size} answer${n - solved.size === 1 ? '' : 's'} left in the grid.`)
      : 'Each answer sharpens the photo. Guess early for a better score.';
    renderPhoto();
    queueLook();
  };

  // ---- sheet ----
  const shareText = () => {
    const bar = spotted != null ? '🟦'.repeat(spotted) + '⬜'.repeat(n - spotted) : '⬛'.repeat(n);
    const line = spotted != null ? `Spotted after ${spotted}/${n} answers` : `Needed all ${n} answers`;
    // the page's public address, when it has one (the exported page does)
    const home = document.querySelector('link[rel="canonical"]')?.href;
    return `crossframe No. ${no}\n${bar}\n${line}${wrong.length ? ` · ${wrong.length}✗` : ''}${done ? ` · ${fmt(elapsed)}` : ''}${home ? '\n' + home : ''}`;
  };
  const openSheet = (why) => {
    if (!reveal) return;
    $('sheet-h').textContent = `It's ${reveal.name}!`;
    $('sheet-p').textContent = why === 'spotted'
      ? `You named it after ${spotted} of ${n} answers${spotted <= n / 2 ? '. Sharp eyes.' : '.'} The rest of the grid is still there if you want it, and each answer you fill in now comes with its story.`
      : spotted != null
        ? `Grid finished in ${fmt(elapsed)}. You'd already spotted it after ${spotted} of ${n} answers.`
        : `Grid finished in ${fmt(elapsed)}. It took every answer to bring it into focus. Each clue now says how it connects.`;
    $('sheet-close').textContent = why === 'spotted' && !done ? 'Finish the grid' : 'Back to the puzzle';
    $('sheet').classList.add('open');
    stamps(why === 'spotted' ? 'SPOTTED' : 'SOLVED');
  };
  const closeSheet = () => $('sheet').classList.remove('open');
  $('sheet-close').addEventListener('click', () => { closeSheet(); focusKb(); });
  $('sheet-share').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(shareText()); toast(css.getPropertyValue('--c-blue'), 'Copied', 'your result to the clipboard.'); }
    catch (e) { toast(css.getPropertyValue('--c-orange'), 'Couldn’t copy', shareText().replace(/\n/g, ' ')); }
  });

  // falling Kid Pix stamps, straight from crosslink
  function stamps(word) {
    const cv = $('confetti'), ctx = cv.getContext('2d');
    const cols = ['--c-orange', '--c-red', '--c-gold', '--c-green', '--c-blue', '--c-sky', '--page'].map((v) => css.getPropertyValue(v).trim());
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bits = Array.from({ length: 44 }, (_, i) => ({
      x: Math.random() * cv.width, ty: 10 + Math.random() * (cv.height - 20), y: still ? 0 : -40 - Math.random() * 260,
      vy: 4 + Math.random() * 6, rot: Math.random() * 6, vr: (Math.random() - .5) * .2,
      s: 12 + Math.random() * 18, kind: i % 4, col: cols[i % cols.length],
    }));
    if (still) bits.forEach((b) => (b.y = b.ty));
    const star = (s) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, rr = i % 2 ? s * .45 : s; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); };
    const splat = (s) => { ctx.beginPath(); for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7, rr = s * (i % 2 ? .55 : .9 + ((i * 7) % 3) * .12); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke(); };
    const squig = (s) => { ctx.beginPath(); ctx.moveTo(-s, 0); for (let i = 0; i <= 8; i++) ctx.lineTo(-s + i * s / 4, i % 2 ? -s / 3 : s / 3); ctx.lineWidth = 5; ctx.strokeStyle = ctx.fillStyle; ctx.stroke(); };
    const check = (s) => { ctx.fillRect(-s / 2, -s / 2, s, s); ctx.strokeRect(-s / 2, -s / 2, s, s); ctx.fillStyle = '#0b0b0b'; ctx.fillRect(-s / 2, -s / 2, s / 2, s / 2); ctx.fillRect(0, 0, s / 2, s / 2); };
    const draw = () => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      bits.forEach((b) => {
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot);
        ctx.fillStyle = b.col; ctx.strokeStyle = '#0b0b0b'; ctx.lineWidth = 2.5; ctx.lineJoin = 'round';
        [star, splat, squig, check][b.kind](b.s);
        ctx.restore();
        if (b.y < b.ty) { b.y = Math.min(b.ty, b.y + b.vy); b.rot += b.vr; }
      });
      ctx.font = '900 64px Doto, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 8; ctx.strokeStyle = '#0b0b0b'; ctx.strokeText(word, cv.width / 2, cv.height / 2);
      ctx.fillStyle = '#ffffff'; ctx.fillText(word, cv.width / 2, cv.height / 2);
      if (bits.some((b) => b.y < b.ty)) requestAnimationFrame(draw);
    };
    draw();
  }

  // ---- timer ----
  setInterval(() => {
    if (done || document.hidden) return;
    elapsed++; $('time').textContent = fmt(elapsed);
    if (elapsed % 5 === 0) save();
  }, 1000);

  // ---- start over (two clicks, as in crosslink) ----
  let resetArmed;
  $('reset').addEventListener('click', () => {
    if (!resetArmed) {
      $('reset').textContent = 'Click again to clear everything';
      resetArmed = setTimeout(() => { resetArmed = null; $('reset').textContent = 'Start over'; }, 4000);
      return;
    }
    clearTimeout(resetArmed); resetArmed = null; $('reset').textContent = 'Start over';
    fills = empty(); elapsed = 0; done = false; spotted = null; spottedAt = 0; nameUsed = ''; wrong = []; reveal = null; say = null;
    solved.clear(); closeSheet(); $('guess-in').value = '';
    selectWord(words[0]); save(); render(); focusKb();
  });

  selectWord(words[0]);
  render();
  focusKb();
})();
