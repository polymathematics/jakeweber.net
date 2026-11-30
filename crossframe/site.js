// crossframe site: picks which week's puzzle to show, loads it, and lists the archive.
//   index.html          -> this week's puzzle (the newest one whose week has started)
//   index.html?p=001    -> puzzle 001 (also #p=001, which survives being opened from Finder)
// puzzles/index.js (written by tools/build.mjs) lists every built puzzle and its week.
(() => {
  const $ = (id) => document.getElementById(id);
  // everything else lives next to this script (crossframe/ on jakeweber.net, the project folder locally)
  const base = document.currentScript ? new URL('.', document.currentScript.src).href : '';
  const pad = (n) => String(n).padStart(2, '0');
  const now = new Date();
  const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const all = (window.CROSSFRAMED_INDEX || []).slice()
    .sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999') || a.number - b.number);
  const released = all.filter((p) => p.date && p.date <= today);
  const current = released.at(-1) || null;
  const asked = new URLSearchParams(location.search).get('p') || (location.hash.match(/^#p=(\w+)/) || [])[1];
  const pick = all.find((p) => p.id === asked) || current;

  // switching puzzles by #p=… reloads; other anchors (like #archive) just scroll
  addEventListener('hashchange', () => { if (/^#p=/.test(location.hash) || (asked && !location.hash)) location.reload(); });

  // load the chosen puzzle, then the solver, then fill in the archive around it
  const load = (src, then) => {
    const s = document.createElement('script');
    s.src = src; s.onload = then; s.onerror = then;
    document.body.appendChild(s);
  };
  if (pick) load(`${base}puzzles/${pick.id}.js`, () => load(`${base}portraits/${pick.id}.js`, () => load(`${base}crossframed.js`, decorate)));
  else load(`${base}crossframed.js`, decorate);

  const fmtDate = (iso, withYear = true) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', withYear ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' });
  };
  // this page without ?p= (works from disk too, where ./ would open the folder)
  const home = location.pathname;
  const link = (p) => (p === current ? home : `${home}?p=${encodeURIComponent(p.id)}`);
  const noOf = (p) => 'No. ' + String(p.number).padStart(3, '0');

  // how far the player got, from what crossframed.js saved in this browser
  const progress = (p) => {
    let s = null;
    try { s = JSON.parse(localStorage.getItem('crossframed:' + p.id) || 'null'); } catch (e) {}
    if (!s) return { state: 'new', text: 'Not started' };
    if (s.spotted != null && s.nameUsed) return { state: 'done', text: `Spotted at ${s.spotted}/${p.count}` };
    if (s.done) return { state: 'done', text: 'Solved' };
    const filled = (s.fills || []).flat().filter(Boolean).length;
    return filled ? { state: 'going', text: 'In progress' } : { state: 'new', text: 'Not started' };
  };

  function decorate() {
    if (!pick) return;
    // the dateline: which week this is, and the way to the neighbouring weeks
    const i = released.indexOf(pick);
    const prev = i > 0 ? released[i - 1] : i < 0 && pick.date ? released.filter((p) => p.date < pick.date).at(-1) : null;
    const next = i >= 0 ? released[i + 1] : null;
    const wk = $('dl-week');
    if (wk) wk.textContent = pick.date ? 'Week of ' + fmtDate(pick.date) : 'Unscheduled';
    const nav = $('dl-nav');
    if (nav) {
      nav.innerHTML = '';
      if (prev) nav.append(a(link(prev), '‹ ' + noOf(prev), 'prev'));
      if (released.length > 1 || pick !== current) nav.append(a('#archive', 'Archive', 'arch'));
      if (next) nav.append(a(link(next), noOf(next) + ' ›', 'next'));
    }

    // playing something other than this week's puzzle
    const note = $('notice');
    if (note) {
      let msg = '';
      if (pick !== current && released.includes(pick)) msg = `From the archive: the puzzle for the week of ${fmtDate(pick.date)}.`;
      else if (!released.includes(pick)) msg = pick.date ? `Preview: this puzzle goes live the week of ${fmtDate(pick.date)}.` : 'Preview: this puzzle isn’t scheduled for a week yet.';
      note.hidden = !msg;
      if (msg) {
        note.innerHTML = '';
        note.append(document.createTextNode(msg + ' '));
        if (current) note.append(a(home, 'Play this week’s puzzle ›'));
      }
    }
    renderArchive();
    addEventListener('crossframed:saved', renderArchive);
    addEventListener('storage', renderArchive);
  }

  function renderArchive() {
    const box = $('archive'), list = $('weeks');
    if (!box || !list) return;
    box.hidden = released.length === 0;
    list.innerHTML = '';
    for (const p of released.slice().reverse()) {
      const pr = progress(p);
      const li = document.createElement('li');
      const el = a(link(p));
      if (p === pick) el.setAttribute('aria-current', 'page');
      el.className = 'wk ' + pr.state;
      el.innerHTML = '<span class="pnum"></span><span class="when"></span><span class="t"></span><span class="st"></span>';
      el.querySelector('.pnum').textContent = p.number;
      el.querySelector('.when').textContent = (p === current ? 'This week · ' : 'Week of ') + fmtDate(p.date, p === current ? false : true);
      el.querySelector('.t').textContent = p.title;
      el.querySelector('.st').textContent = (p === pick ? 'Playing now · ' : '') + pr.text;
      li.append(el);
      list.append(li);
    }
  }

  function a(href, text, cls) {
    const el = document.createElement('a');
    el.href = href;
    if (text) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
})();
