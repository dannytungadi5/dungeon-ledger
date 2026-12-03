/**
 * tour.js — guided autoplay tour for the demo video. Loaded with the app but
 * runs ONLY when the URL has ?tour=1. Drives the real UI (clicks, form posts)
 * on a fixed timeline with a caption overlay whose text matches the voiceover
 * word for word. Phase timing lives in T below and is tuned to the VO track.
 *
 * Hand-written for the Kiroween demo video (not part of the product UI).
 */

(function () {
  if (!new URLSearchParams(location.search).has('tour')) return;

  // Phase start times (ms). Final values tuned to the VO durations.
  const T = [0, 7100, 20100, 25200, 32600, 43900, 49600, 66700, 82400];
  const END_TAIL = 7000;

  const css = `
    #tour-caption {
      position: fixed; left: 50%; bottom: 4.5%; transform: translateX(-50%);
      max-width: 82%; padding: 0.55em 1em; z-index: 9999;
      background: rgba(10, 7, 9, 0.88); color: #efe6d8;
      border: 1px solid rgba(217, 164, 65, 0.45); border-radius: 0.5rem;
      font-family: system-ui, sans-serif; font-size: 1.35rem; line-height: 1.35;
      text-align: center; pointer-events: none; opacity: 0; transition: opacity 0.3s;
    }
    #tour-card {
      position: fixed; inset: 0; z-index: 9998; display: none;
      flex-direction: column; align-items: center; justify-content: center;
      background: #0d0a0c; color: #efe6d8; text-align: center; padding: 2rem;
    }
    #tour-card h1 { font-family: 'IM Fell English', ui-serif, Georgia, serif;
      font-size: 3.4rem; color: #d9a441; margin: 0.4em 0 0.15em; }
    #tour-card p.sub { font-family: 'IM Fell English', ui-serif, Georgia, serif;
      font-style: italic; font-size: 1.4rem; color: #c2b4a8; margin: 0; }
    #tour-card .mark svg { width: 84px; height: 84px; }
    #tour-card pre {
      text-align: left; background: #1e1820; border: 1px solid #3d3341;
      box-shadow: inset 0 0 0 1px rgba(217,164,65,0.30);
      border-radius: 0.5rem; padding: 1rem 1.25rem; max-width: 880px;
      max-height: 54vh; overflow: hidden; font-size: 0.82rem; line-height: 1.45;
      color: #c2b4a8; white-space: pre-wrap;
    }
    #tour-card pre b { color: #6fbf73; }
    .tour-glow { outline: 3px solid #d9a441 !important; outline-offset: 3px;
      border-radius: 0.5rem; transition: outline 0.3s; }
  `;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const caption = document.createElement('div');
  caption.id = 'tour-caption';
  const card = document.createElement('div');
  card.id = 'tour-card';
  document.body.append(caption, card);

  const say = (text) => { caption.textContent = text; caption.style.opacity = '1'; };
  const hush = () => { caption.style.opacity = '0'; };
  const showCard = (html) => { card.innerHTML = html; card.style.display = 'flex'; };
  const hideCard = () => { card.style.display = 'none'; };
  const glow = (sel) => document.querySelectorAll(sel).forEach(e => e.classList.add('tour-glow'));
  const unglow = () => document.querySelectorAll('.tour-glow').forEach(e => e.classList.remove('tour-glow'));
  const click = (id) => document.getElementById(id)?.click();
  const scrollTop = () => window.scrollTo({ top: 0, behavior: 'instant' });

  const CAPTIONS = [
    "Dungeon Ledger. A real double-entry ledger that happens to be a roguelike.",
    "Every transaction becomes a room in this month's dungeon. Expenses spawn monsters, sized by their amount. Your HP is your remaining budget, straight from the books.",
    "Open any room, and you see the actual postings behind the monster.",
    "Log an expense, and a monster spawns. The hit points come off your budget in real time.",
    "Overspend, and the run dies. Permadeath. No reload. The dungeon claims another runner.",
    "Peaceful Mode disables permadeath, without touching a single number.",
    "Export the books any time. Our own review caught a real bug here: a missing newline silently dropped the last posting, two hundred eighty thousand rupiah. Fixed, and now the export sums to exactly zero. Verified.",
    "Built spec-first with Kiro: steering docs, feature specs, agent hooks, one hundred forty-eight tests and two thousand five hundred fifty property checks, and an MCP server that validates the ledger on demand.",
    "Dungeon Ledger. Survive the month. Balance the books.",
  ];

  // Suppress the browser download toast in the recording.
  const _aClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (this.hasAttribute('download')) return; return _aClick.call(this); };

  function start() {
    // Dismiss the demo banner for clean framing.
    click('dismiss-demo');
    scrollTop();

    // S1 — title card
    showCard(`<div class="mark" id="tour-mark"></div>
      <h1>Dungeon Ledger</h1>
      <p class="sub">A real double-entry ledger that happens to be a roguelike.</p>`);
    import('./ui/art.js').then(art => {
      const m = document.getElementById('tour-mark');
      if (m) m.innerHTML = art.titleMark;
    });
    say(CAPTIONS[0]);

    // S2 — app tour: HUD + map
    at(T[1], () => {
      hideCard(); scrollTop();
      glow('.hud, .dungeon-section');
      say(CAPTIONS[1]);
    });

    // S3 — open a monster room
    at(T[2], () => {
      unglow();
      const rooms = document.querySelectorAll('#dungeon-map .room-monster');
      (rooms[2] || rooms[0])?.click();
      glow('#room-detail, #combat-log');
      setTimeout(() => document.getElementById('room-detail')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 500);
      say(CAPTIONS[2]);
    });

    // S4 — log an expense, monster spawns, HP drops
    at(T[3], () => {
      unglow(); hush();
      const set = (name, val) => {
        const f = document.querySelector(`#tx-form [name=${name}]`);
        if (!f) return;
        f.value = val;
        f.dispatchEvent(new Event('input', { bubbles: true }));
        f.dispatchEvent(new Event('change', { bubbles: true }));
      };
      set('type', 'expense');
      set('amount', '50000');
      set('category', 'Expenses:Food');
      set('memo', 'Nasi padang');
      set('account', 'Assets:Cash');
      glow('.section-form');
      say(CAPTIONS[3]);
      setTimeout(() => {
        const btn = document.querySelector('#tx-form button[type=submit], #tx-form .btn-amber');
        if (btn) btn.click();
        else document.getElementById('tx-form')?.requestSubmit();
        unglow();
        setTimeout(() => { scrollTop(); glow('.hud, #dungeon-map'); }, 900);
      }, 3500);
    });

    // S5 — doomed demo, permadeath
    at(T[4], () => {
      unglow();
      click('btn-load-doomed');
      setTimeout(() => click('dismiss-demo'), 400);
      scrollTop();
      setTimeout(() => glow('#run-state, .hud'), 800);
      say(CAPTIONS[4]);
    });

    // S6 — peaceful mode
    at(T[5], () => {
      unglow();
      click('peaceful-toggle');
      glow('#peaceful-note, .toggle-peaceful');
      say(CAPTIONS[5]);
    });

    // S7 — export CSV + the honest bug story
    at(T[6], () => {
      unglow();
      click('peaceful-toggle'); // toggle back off for a clean final state
      click('btn-load-demo');
      setTimeout(() => click('dismiss-demo'), 400);
      say(CAPTIONS[6]);
      setTimeout(() => {
        const orig = URL.createObjectURL.bind(URL);
        URL.createObjectURL = (blob) => {
          blob.text().then(showCsvCard);
          return orig(blob);
        };
        click('btn-export-csv');
      }, 2500);
    });

    // S8 — Kiro evidence
    at(T[7], () => {
      say(CAPTIONS[7]);
      showCard(`<pre id="tour-evidence"></pre>`);
      fetch('tour-evidence.txt').then(r => r.text()).then(t => {
        const el = document.getElementById('tour-evidence');
        if (el) el.textContent = t;
      }).catch(() => {});
    });

    // S9 — end card
    at(T[8], () => {
      say(CAPTIONS[8]);
      showCard(`<div class="mark" id="tour-mark2"></div>
        <h1>Dungeon Ledger</h1>
        <p class="sub">dungeon-ledger.pages.dev &nbsp;·&nbsp; github.com/dannytungadi5/dungeon-ledger</p>`);
      import('./ui/art.js').then(art => {
        const m = document.getElementById('tour-mark2');
        if (m) m.innerHTML = art.titleMark;
      });
    });

    at(T[8] + END_TAIL - 800, hush);
  }

  function showCsvCard(text) {
    const lines = text.trimEnd().split('\n');
    const head = lines.slice(0, 6).join('\n');
    const tail = lines.slice(-3).join('\n');
    let sum = 0;
    for (const line of lines.slice(1)) {
      const cols = line.split(',');
      sum += Number(cols[cols.length - 1]);
    }
    showCard(`<pre>${head}
… ${lines.length - 3} more rows …
${tail}

rows: ${lines.length - 1} postings · signed amount sum: <b>${sum === 0 ? 'exactly 0' : sum}</b> · trailing newline: <b>${text.endsWith('\n')}</b></pre>`);
  }

  const timers = [];
  function at(t, fn) { timers.push(setTimeout(fn, t)); }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', () => setTimeout(start, 600));
})();
