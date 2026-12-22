// Drives the Free play screen (/free-play) in a real browser and checks what a player sees.
//
//   node scripts/free-play-check.mjs <base URL> <CDP endpoint>
//   node scripts/free-play-check.mjs http://localhost:5173 http://127.0.0.1:9222
//
// The base URL is where the app is served (npm run dev, or a preview of a build). The CDP endpoint is a browser
// started with remote debugging. Raw CDP over Node's global WebSocket, no Playwright.
// The script opens its own tabs and closes them. It stubs navigator.requestMIDIAccess and
// navigator.permissions.query before the page loads (Page.addScriptToEvaluateOnNewDocument), then plays notes
// through the stub's MIDI port. Presses on the on-screen keys use dispatchEvent, never CDP mouse input.
// Every await has a timeout, so a hung browser fails the run instead of hanging it.
//
// Checks (docs/free-play/PROJECT-PLAN.md, Row 1):
//   permission "granted"  C4-E4-G4 is named "C" / "C major": 3 lit keys, 3 staff heads
//                         all keys up: the same chord stays shown, dimmed
//                         A2-C4-E4-G4 is "Am7": 1 left + 3 right lit keys
//                         D#4-G4-A#4 is "Eb": flats on the staff
//                         C4-D4-E4: no two staff heads overlap
//                         one pointer press lights one key
//   permission "prompt"   the Connect button shows and requestMIDIAccess is not called until it is pressed
// Prints "ok <check>" or "FAIL <check>: <why>" per check; exits 1 if any failed (or 2 on a setup error).

const [BASE_ARG, CDP_ARG] = process.argv.slice(2);
if (!BASE_ARG || !CDP_ARG) {
  console.error('usage: node scripts/free-play-check.mjs <base URL> <CDP endpoint>');
  process.exit(2);
}
const BASE = BASE_ARG.replace(/\/$/, '');
const CDP = CDP_ARG.replace(/\/$/, '');

const SEND_MS = 10000;
const STEP_MS = 8000;
const RUN_MS = 150000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Reject if `promise` has not settled within `ms`. */
function within(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, no) => {
    timer = setTimeout(() => no(new Error(`timed out after ${ms} ms: ${label}`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// ---------------------------------------------------------------- the page stub
// A fake Web MIDI: one connected input whose onmidimessage the check drives, a request counter, and a permission
// state ("granted" connects on load, "prompt" must wait for the button). Saved data is cleared so the remembered
// device of an earlier run never changes the result.
function stubScript(permission) {
  return `(() => {
    try { localStorage.clear(); } catch (e) {}
    const fp = (window.__fp = { requests: 0 });
    const input = { id: 'stub-in', name: 'Stub keyboard', manufacturer: '', state: 'connected', type: 'input', onmidimessage: null };
    const access = { inputs: new Map([[input.id, input]]), outputs: new Map(), onstatechange: null, sysexEnabled: false };
    Object.defineProperty(navigator, 'requestMIDIAccess', {
      configurable: true,
      value: () => { fp.requests++; return Promise.resolve(access); },
    });
    const realQuery = navigator.permissions && navigator.permissions.query ? navigator.permissions.query.bind(navigator.permissions) : null;
    const perms = navigator.permissions || {};
    Object.defineProperty(perms, 'query', {
      configurable: true,
      value: (desc) => desc && desc.name === 'midi'
        ? Promise.resolve({ state: ${JSON.stringify(permission)}, onchange: null, addEventListener() {}, removeEventListener() {} })
        : (realQuery ? realQuery(desc) : Promise.reject(new Error('no permissions API'))),
    });
    if (!navigator.permissions) Object.defineProperty(navigator, 'permissions', { configurable: true, value: perms });
    // status 0x90 = note on, 0x80 = note off, as a real keyboard sends them.
    fp.on = (midi) => input.onmidimessage && input.onmidimessage({ data: new Uint8Array([0x90, midi, 96]), timeStamp: performance.now() });
    fp.off = (midi) => input.onmidimessage && input.onmidimessage({ data: new Uint8Array([0x80, midi, 0]), timeStamp: performance.now() });
  })();`;
}

// ---------------------------------------------------------------- raw CDP
async function openTab(permission) {
  const res = await within(fetch(CDP + '/json/new?about:blank', { method: 'PUT' }), SEND_MS, 'open a tab');
  const t = await within(res.json(), SEND_MS, 'read the new tab');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await within(new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('could not connect to the tab')); }), SEND_MS, 'connect to the tab');
  let id = 0;
  const pending = new Map();
  const problems = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) {
      pending.get(d.id)(d);
      pending.delete(d.id);
    } else if (d.method === 'Runtime.exceptionThrown') {
      problems.push('exception: ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).split('\n')[0]);
    }
  };
  const send = (method, params = {}) =>
    within(new Promise((ok) => { const i = ++id; pending.set(i, ok); ws.send(JSON.stringify({ id: i, method, params })); }), SEND_MS, method);
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: stubScript(permission) });

  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) {
      throw new Error('page error: ' + String(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text).split('\n')[0]);
    }
    return r.result?.result?.value;
  };
  /** Poll a page expression until it is truthy; throw with `label` on timeout. */
  const waitFor = async (expression, label, ms = STEP_MS) => {
    const end = Date.now() + ms;
    for (;;) {
      if (await ev(expression)) return;
      if (Date.now() > end) throw new Error('timed out waiting for ' + label);
      await sleep(100);
    }
  };
  return {
    ev,
    waitFor,
    problems,
    async goto(path) {
      await send('Page.navigate', { url: BASE + path });
      await waitFor(`document.readyState === 'complete'`, 'the page to load', 15000);
    },
    async close() {
      try { ws.close(); } catch { /* already closed */ }
      await within(fetch(CDP + '/json/close/' + t.id), SEND_MS, 'close the tab').catch(() => {});
    },
  };
}

// ---------------------------------------------------------------- page helpers (strings run in the page)
const NORM = `(s) => s.replace(/\\u266d/g, 'b').replace(/\\u266f/g, '#').trim()`;
const nameText = `(${NORM})(document.querySelector('.chord-label .name')?.textContent || '')`;
const lineText = `(${NORM})(document.querySelector('.fp-name-line')?.textContent || '')`;
const count = (sel) => `document.querySelectorAll(${JSON.stringify(sel)}).length`;
const play = (...midis) => midis.map((m) => `window.__fp.on(${m})`).join(';');
const lift = (...midis) => midis.map((m) => `window.__fp.off(${m})`).join(';');

// ---------------------------------------------------------------- the checks
const results = [];
async function check(name, fn) {
  try {
    await within(fn(), STEP_MS * 3, name);
    results.push({ name, ok: true });
    console.log('ok   ' + name);
  } catch (e) {
    results.push({ name, ok: false });
    console.log('FAIL ' + name + ': ' + e.message);
  }
}
function expect(actual, wanted, what) {
  if (actual !== wanted) throw new Error(`${what}: got ${JSON.stringify(actual)}, wanted ${JSON.stringify(wanted)}`);
}

async function sanity(tab) {
  const bad = await tab.ev(`(() => {
    if (document.querySelector('.gate-root')) return 'the password screen (use a build or server without the gate)';
    if (document.querySelector('vite-error-overlay')) return 'a dev error overlay';
    if (/something went wrong/i.test(document.body.innerText)) return 'an error page';
    return '';
  })()`);
  if (bad) throw new Error('the page shows ' + bad);
}

async function grantedRun() {
  const tab = await openTab('granted');
  try {
    await tab.goto('/free-play');
    await tab.waitFor(`!!document.querySelector('.fp-page') || !!document.querySelector('.gate-root') || !!document.querySelector('vite-error-overlay')`, 'the Free play page');
    await sanity(tab);

    await check('granted: connects on load without a click', async () => {
      await tab.waitFor(`/Keyboard connected/.test(document.querySelector('.fp-line')?.textContent || '')`, 'the connected line');
      expect(await tab.ev(`window.__fp.requests`), 1, 'requestMIDIAccess calls');
      expect(await tab.ev(count('.fp-connect')), 0, 'Connect buttons');
    });

    await check('before the first note: empty staff, no lit keys, no name', async () => {
      expect(await tab.ev(count('.fp-staff .sn-head')), 0, 'staff heads');
      expect(await tab.ev(count('.pck-key.is-now')), 0, 'lit keys');
      expect(await tab.ev(nameText), '', 'name');
    });

    await check('C4-E4-G4: "C", "C major", 3 lit keys, 3 staff heads', async () => {
      await tab.ev(play(60, 64, 67));
      await tab.waitFor(`${lineText} === 'C major'`, 'the chord name');
      expect(await tab.ev(nameText), 'C', 'name');
      expect(await tab.ev(count('.pck-key.is-now')), 3, 'lit keys');
      expect(await tab.ev(count('.fp-staff .sn-head')), 3, 'staff heads');
    });

    await check('all keys up: the same chord stays shown, dimmed', async () => {
      await tab.ev(lift(60, 64, 67));
      await tab.waitFor(`!!document.querySelector('.fp-stage.is-dimmed')`, 'the dimmed state');
      expect(await tab.ev(nameText), 'C', 'name');
      expect(await tab.ev(lineText), 'C major', 'plain name');
      expect(await tab.ev(count('.fp-staff .sn-head')), 3, 'staff heads');
      expect(await tab.ev(count('.pck-key.is-now')), 0, 'lit keys');
    });

    await check('A2-C4-E4-G4: "Am7", 1 left + 3 right lit keys', async () => {
      await tab.ev(play(45, 60, 64, 67));
      await tab.waitFor(`${nameText} === 'Am7'`, 'the name Am7');
      expect(await tab.ev(`!document.querySelector('.fp-stage.is-dimmed')`), true, 'not dimmed while held');
      expect(await tab.ev(count('.pck-key.is-now.is-left')), 1, 'left-hand keys');
      expect(await tab.ev(count('.pck-key.is-now.is-right')), 3, 'right-hand keys');
      await tab.ev(lift(45, 60, 64, 67));
    });

    await check('D#4-G4-A#4: "Eb", flats on the staff', async () => {
      await tab.ev(play(63, 67, 70));
      await tab.waitFor(`${nameText} === 'Eb'`, 'the name Eb');
      expect(await tab.ev(count('.fp-staff .sn-acc')), 2, 'signs on the staff');
      expect(await tab.ev(`[...document.querySelectorAll('.fp-staff .sn-acc')].every((e) => e.textContent.trim() === '\\u266d')`), true, 'every sign is a flat');
      await tab.ev(lift(63, 67, 70));
    });

    await check('C4-D4-E4: staff heads do not overlap', async () => {
      await tab.ev(play(60, 62, 64));
      await tab.waitFor(`${count('.fp-staff .sn-head')} === 3`, 'three heads');
      const heads = await tab.ev(`[...document.querySelectorAll('.fp-staff .sn-head')].map((e) => ({ cx: +e.getAttribute('cx'), cy: +e.getAttribute('cy'), rx: +e.getAttribute('rx'), ry: +e.getAttribute('ry') }))`);
      expect(new Set(heads.map((h) => h.cx)).size >= 2, true, 'a head nudged sideways (a dx set)');
      for (let i = 0; i < heads.length; i++) {
        for (let j = i + 1; j < heads.length; j++) {
          const a = heads[i];
          const b = heads[j];
          const over = Math.abs(a.cx - b.cx) < (a.rx + b.rx) * 0.9 && Math.abs(a.cy - b.cy) < (a.ry + b.ry) * 0.9;
          if (over) throw new Error(`heads ${i} and ${j} overlap`);
        }
      }
      await tab.ev(lift(60, 62, 64));
    });

    await check('one pointer press lights one key', async () => {
      const key = `document.querySelector('.fp-keys [aria-label="Play C 4"]')`;
      expect(await tab.ev(`!!${key}`), true, 'the C 4 key exists');
      await tab.ev(`${key}.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 7, pointerType: 'mouse', button: 0 }))`);
      await tab.waitFor(`${count('.pck-key.is-now')} === 1`, 'one lit key');
      await tab.ev(`${key}.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 7, pointerType: 'mouse', button: 0 }))`);
      await tab.waitFor(`${count('.pck-key.is-now')} === 0`, 'the key to come up');
    });

    if (tab.problems.length) throw new Error(tab.problems.join(' | '));
  } finally {
    await tab.close();
  }
}

async function promptRun() {
  const tab = await openTab('prompt');
  try {
    await tab.goto('/free-play');
    await tab.waitFor(`!!document.querySelector('.fp-page') || !!document.querySelector('.gate-root') || !!document.querySelector('vite-error-overlay')`, 'the Free play page');
    await sanity(tab);

    await check('prompt: the Connect button shows and MIDI is not requested', async () => {
      await tab.waitFor(`!!document.querySelector('.fp-connect')`, 'the Connect button');
      await sleep(600);
      expect(await tab.ev(`document.querySelector('.fp-connect').textContent.trim()`), 'Connect keyboard', 'button text');
      expect(await tab.ev(`window.__fp.requests`), 0, 'requestMIDIAccess calls before the click');
    });

    await check('prompt: the button asks for MIDI once and then the keyboard plays', async () => {
      await tab.ev(`document.querySelector('.fp-connect').click()`);
      await tab.waitFor(`window.__fp.requests === 1`, 'one MIDI request');
      await tab.waitFor(`/Keyboard connected/.test(document.querySelector('.fp-line')?.textContent || '')`, 'the connected line');
      await tab.ev(play(60));
      await tab.waitFor(`${count('.pck-key.is-now')} === 1`, 'a lit key');
      await tab.ev(lift(60));
    });

    if (tab.problems.length) throw new Error(tab.problems.join(' | '));
  } finally {
    await tab.close();
  }
}

async function main() {
  for (const [name, run] of [['granted', grantedRun], ['prompt', promptRun]]) {
    try {
      await run();
    } catch (e) {
      results.push({ name: name + ' run', ok: false });
      console.log(`FAIL ${name} run: ${e.message}`);
    }
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`${results.length - failed} of ${results.length} checks passed`);
  return failed ? 1 : 0;
}

within(main(), RUN_MS, 'the whole run').then(
  (code) => process.exit(code),
  (e) => {
    console.error('FAIL ' + e.message);
    process.exit(2);
  },
);
