import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function startDualMountServer({ publicDir = PUBLIC_DIR, cacheControl = 'no-cache' } = {}) {
  const responses = [];
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/MauDoku') {
      res.writeHead(301, { Location: '/MauDoku/' });
      res.end();
      return;
    }

    let rel = pathname;
    if (rel.startsWith('/MauDoku/')) {
      rel = rel.slice('/MauDoku'.length);
    }
    if (rel === '/') rel = '/index.html';

    const resolved = path.resolve(publicDir, '.' + rel);
    if (!resolved.startsWith(publicDir + path.sep) || !fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      responses.push({ pathname, url: req.url, status: 404 });
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    responses.push({ pathname, url: req.url, status: 200 });
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': cacheControl,
    });
    fs.createReadStream(resolved).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}`,
        responses,
      });
    });
  });
}

async function launchHeadlessEdge(initialUrl) {
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'maudoku-challenger-'));
  const proc = spawn(
    EDGE_PATH,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      '--window-size=430,900',
      initialUrl,
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] }
  );

  const wsUrl = await new Promise((resolve, reject) => {
    let buf = '';
    const deadline = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out waiting for Edge DevTools WebSocket URL: ' + buf));
    }, 15000);

    function onData(chunk) {
      buf += chunk.toString();
      const match = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (match) {
        cleanup();
        resolve(match[1]);
      }
    }

    function cleanup() {
      clearTimeout(deadline);
      proc.stderr.off('data', onData);
      proc.stdout.off('data', onData);
    }

    proc.stderr.on('data', onData);
    proc.stdout.on('data', onData);
  });

  const parsed = new URL(wsUrl);
  const targets = await (await fetch(`http://${parsed.host}/json/list`)).json();
  const pageTarget = targets.find((t) => t.type === 'page') || targets[0];
  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });

  let nextId = 1;
  const pending = new Map();
  const exceptions = [];
  const consoleErrors = [];
  let navigationCount = 0;
  let loadCount = 0;

  ws.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(JSON.stringify(msg.error)));
      else resolve(msg.result);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      exceptions.push(msg.params);
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      consoleErrors.push(msg.params);
    } else if (msg.method === 'Page.frameNavigated' && !msg.params?.frame?.parentId) {
      navigationCount++;
    } else if (msg.method === 'Page.loadEventFired') {
      loadCount++;
    }
  });

  function cdp(method, params = {}) {
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(expression) {
    const res = await cdp('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res.exceptionDetails) {
      throw new Error('Evaluation failed: ' + JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  }

  async function waitForReady() {
    await evaluate(`new Promise((resolve) => {
      if (document.readyState === 'complete' && document.querySelectorAll('#board .cell').length > 0) {
        resolve();
      } else {
        window.addEventListener('load', () => setTimeout(resolve, 50), { once: true });
      }
    })`);
  }

  async function reload(ignoreCache = true) {
    await cdp('Page.reload', { ignoreCache });
    await waitForReady();
  }

  async function close() {
    try {
      ws.close();
    } catch {}
    try {
      proc.kill('SIGKILL');
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch {}
  }

  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Network.enable');
  await waitForReady();

  return {
    cdp,
    evaluate,
    reload,
    waitForReady,
    close,
    exceptions,
    consoleErrors,
    getNavigationCount: () => navigationCount,
    getLoadCount: () => loadCount,
  };
}

test('1. Undo, pointer-drag, Hint, Restart, and collision-healing cat face invariants on 9x9', async () => {
  const { server, baseUrl } = await startDualMountServer();
  const edge = await launchHeadlessEdge(`${baseUrl}/MauDoku/`);
  try {
    // Seed clean 9x9 Master Level 1 with seenHelp: true so modal doesn't cover board
    await edge.evaluate(`(() => {
      localStorage.clear();
      localStorage.setItem('maudoku_state_v1', JSON.stringify({
        difficulty: 'master',
        levelByDiff: { normal: 1, hard: 1, ultra: 1, master: 1 },
        autoX: false,
        seenHelp: true,
      }));
    })()`);
    await edge.reload();

    const result = await edge.evaluate(`(() => {
      const boardEl = document.getElementById('board');

      function tapCell(r, c) {
        const cell = boardEl.querySelector(\`.cell[data-r="\${r}"][data-c="\${c}"]\`);
        const rect = cell.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        boardEl.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: x, clientY: y, button: 0, bubbles: true }));
        boardEl.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: x, clientY: y, button: 0, bubbles: true }));
      }

      function dragCells(coords) {
        const first = boardEl.querySelector(\`.cell[data-r="\${coords[0][0]}"][data-c="\${coords[0][1]}"]\`).getBoundingClientRect();
        boardEl.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, clientX: first.left + first.width / 2, clientY: first.top + first.height / 2, button: 0, bubbles: true }));
        for (let i = 1; i < coords.length; i++) {
          const rect = boardEl.querySelector(\`.cell[data-r="\${coords[i][0]}"][data-c="\${coords[i][1]}"]\`).getBoundingClientRect();
          boardEl.dispatchEvent(new PointerEvent('pointermove', { pointerId: 2, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2, bubbles: true }));
        }
        const last = boardEl.querySelector(\`.cell[data-r="\${coords[coords.length - 1][0]}"][data-c="\${coords[coords.length - 1][1]}"]\`).getBoundingClientRect();
        boardEl.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2, clientX: last.left + last.width / 2, clientY: last.top + last.height / 2, button: 0, bubbles: true }));
      }

      function catSnap() {
        const cells = [...boardEl.querySelectorAll('.cell[data-val="2"]')];
        const faces = cells.map((c) => c.dataset.catFace);
        const svgs = cells.map((c) => c.querySelector('.cell-mark').innerHTML);
        const svgAttrs = cells.map((c) => c.querySelector('svg.mark-cat')?.getAttribute('data-cat-face'));
        return {
          count: cells.length,
          faces,
          uniqueFaces: new Set(faces).size,
          uniqueSvgs: new Set(svgs).size,
          attrsMatch: faces.every((f, idx) => f && f === svgAttrs[idx]),
        };
      }

      const sol = window.MauDokuPuzzle.getLevelPuzzle('master', 1).solution;
      const p1 = [0, sol[0]];
      const p2 = [2, sol[2]];
      const p3 = [4, sol[4]];

      // Place 3 valid cats via tap
      tapCell(p1[0], p1[1]); tapCell(p1[0], p1[1]);
      tapCell(p2[0], p2[1]); tapCell(p2[0], p2[1]);
      tapCell(p3[0], p3[1]); tapCell(p3[0], p3[1]);
      const afterThree = catSnap();

      // Undo 3rd cat (2 -> 1), verify 2 remain with original faces; redo via single tap (1 -> 2)
      document.getElementById('btnUndo').click();
      const afterUndo = catSnap();
      tapCell(p3[0], p3[1]);
      const afterRedo = catSnap();

      // Drag X across 3 empty cells AND across cat at p2
      const emptyInRow2 = [];
      for (let cc = 0; cc < 9 && emptyInRow2.length < 3; cc++) {
        if (cc !== p2[1] && boardEl.querySelector(\`.cell[data-r="2"][data-c="\${cc}"]\`).dataset.val === '0') {
          emptyInRow2.push(cc);
        }
      }
      dragCells([[2, emptyInRow2[0]], [2, emptyInRow2[1]], p2, [2, emptyInRow2[2]]]);
      const draggedXCount = emptyInRow2.filter(
        (c) => boardEl.querySelector(\`.cell[data-r="2"][data-c="\${c}"]\`).dataset.val === '1'
      ).length;
      const catsDuringDrag = catSnap();

      // Undo drag: X marks reverted, all 3 cats preserved
      document.getElementById('btnUndo').click();
      const catsAfterUndoDrag = catSnap();
      const xClearedAfterUndo = emptyInRow2.every(
        (c) => boardEl.querySelector(\`.cell[data-r="2"][data-c="\${c}"]\`).dataset.val === '0'
      );

      // Restart -> Undo restores all 3 cats and their faces
      document.getElementById('btnRestart').click();
      const catsAfterRestart = catSnap();
      document.getElementById('btnUndo').click();
      const catsAfterUndoRestart = catSnap();

      // Simulate corrupted duplicate catFaces state & verify renderBoardState() collision healing
      document.getElementById('btnRestart').click();
      const origPick = window.MauDokuCats.pickUnusedFaceId;
      window.MauDokuCats.pickUnusedFaceId = () => 'cocoa';
      tapCell(p1[0], p1[1]); tapCell(p1[0], p1[1]);
      tapCell(p2[0], p2[1]); tapCell(p2[0], p2[1]);
      const corruptedSnap = catSnap();
      window.MauDokuCats.pickUnusedFaceId = origPick;
      // Trigger renderBoardState() via tapping an empty non-solution cell once (0 -> 1)
      const emptyCol8 = sol[8] === 0 ? 1 : 0;
      tapCell(8, emptyCol8);
      const healedSnap = catSnap();

      // Clear board, enable Auto-X, and solve entire 9x9 puzzle via Hint
      document.getElementById('btnRestart').click();
      document.getElementById('btnAutoX').click();
      for (let i = 0; i < 20; i++) {
        const s = catSnap();
        if (s.count === 9 && boardEl.querySelectorAll('.cell.conflict').length === 0) break;
        document.getElementById('btnHint').click();
      }
      const solvedSnap = catSnap();
      const conflictsAtWin = boardEl.querySelectorAll('.cell.conflict').length;

      return {
        cellCount: boardEl.querySelectorAll('.cell').length,
        afterThree,
        afterUndo,
        afterRedo,
        draggedXCount,
        catsDuringDrag,
        catsAfterUndoDrag,
        xClearedAfterUndo,
        catsAfterRestart,
        catsAfterUndoRestart,
        corruptedSnap,
        healedSnap,
        solvedSnap,
        conflictsAtWin,
      };
    })()`);

    assert.equal(result.cellCount, 81);
    assert.equal(result.afterThree.count, 3);
    assert.equal(result.afterThree.uniqueFaces, 3);
    assert.equal(result.afterThree.uniqueSvgs, 3);
    assert.equal(result.afterThree.attrsMatch, true);

    assert.equal(result.afterUndo.count, 2);
    assert.deepEqual(result.afterUndo.faces, result.afterThree.faces.slice(0, 2));

    assert.equal(result.afterRedo.count, 3);
    assert.equal(result.afterRedo.uniqueFaces, 3);

    assert.equal(result.draggedXCount, 3);
    assert.deepEqual(result.catsDuringDrag.faces, result.afterRedo.faces);
    assert.deepEqual(result.catsAfterUndoDrag.faces, result.afterRedo.faces);
    assert.equal(result.xClearedAfterUndo, true);

    assert.equal(result.catsAfterRestart.count, 0);
    assert.deepEqual(result.catsAfterUndoRestart.faces, result.afterRedo.faces);

    assert.deepEqual(result.corruptedSnap.faces, ['cocoa', 'cocoa']);
    assert.equal(result.healedSnap.count, 2);
    assert.equal(result.healedSnap.uniqueFaces, 2);
    assert.equal(result.healedSnap.uniqueSvgs, 2);
    assert.equal(result.healedSnap.attrsMatch, true);

    assert.equal(result.solvedSnap.count, 9);
    assert.equal(result.solvedSnap.uniqueFaces, 9);
    assert.equal(result.solvedSnap.uniqueSvgs, 9);
    assert.equal(result.solvedSnap.attrsMatch, true);
    assert.equal(result.conflictsAtWin, 0);
    assert.equal(edge.exceptions.length, 0);
  } finally {
    await edge.close();
    server.close();
  }
});

test('2. Legacy mewdoku_state_v1 migration, explicit autoX: false persistence, and corrupted localStorage resilience', async () => {
  const { server, baseUrl } = await startDualMountServer();
  const edge = await launchHeadlessEdge(`${baseUrl}/MauDoku/`);
  try {
    // 2a. Legacy migration forces autoX: true, falls back unknown difficulty, clamps levelByDiff
    await edge.evaluate(`(() => {
      localStorage.clear();
      localStorage.setItem('mewdoku_state_v1', JSON.stringify({
        autoX: false,
        difficulty: 'unknown',
        levelByDiff: { hard: 999, ultra: -5, master: 'bad' },
        sound: false,
        seenHelp: true,
        solved: { 'normal-1': 19 },
      }));
    })()`);
    await edge.reload();

    const migrated = await edge.evaluate(`(() => ({
      stored: JSON.parse(localStorage.getItem('maudoku_state_v1')),
      ariaPressed: document.getElementById('btnAutoX').getAttribute('aria-pressed'),
      activeDiff: document.querySelector('.diff-tab.active')?.dataset.diff,
      levelTitle: document.getElementById('levelTitle').textContent,
    }))()`);

    assert.equal(migrated.stored.autoX, true);
    assert.equal(migrated.ariaPressed, 'true');
    assert.equal(migrated.stored.difficulty, 'normal');
    assert.equal(migrated.activeDiff, 'normal');
    assert.equal(migrated.levelTitle, 'Level 1');
    assert.deepEqual(migrated.stored.levelByDiff, {
      normal: 1,
      hard: 300,
      ultra: 1,
      master: 1,
      grand: 1,
      legend: 1,
      mythic: 1,
      cosmic: 1,
    });
    assert.equal(migrated.stored.sound, false);
    assert.deepEqual(migrated.stored.solved, { 'normal-1': 19 });

    // 2b. Explicit autoX: false in maudoku_state_v1 persists on reload and disables auto-X
    await edge.evaluate(`(() => {
      const s = JSON.parse(localStorage.getItem('maudoku_state_v1'));
      s.autoX = false;
      localStorage.setItem('maudoku_state_v1', JSON.stringify(s));
    })()`);
    await edge.reload();

    const explicitFalse = await edge.evaluate(`(() => {
      const boardEl = document.getElementById('board');
      const s = JSON.parse(localStorage.getItem('maudoku_state_v1'));
      const solCol = window.MauDokuPuzzle.getLevelPuzzle(s.difficulty, s.levelByDiff[s.difficulty]).solution[0];
      const cell = boardEl.querySelector(\`.cell[data-r="0"][data-c="\${solCol}"]\`);
      const rect = cell.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      boardEl.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: x, clientY: y, button: 0, bubbles: true }));
      boardEl.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: x, clientY: y, button: 0, bubbles: true }));
      boardEl.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: x, clientY: y, button: 0, bubbles: true }));
      boardEl.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: x, clientY: y, button: 0, bubbles: true }));
      return {
        autoX: JSON.parse(localStorage.getItem('maudoku_state_v1')).autoX,
        ariaPressed: document.getElementById('btnAutoX').getAttribute('aria-pressed'),
        xMarksPlaced: boardEl.querySelectorAll('.cell[data-val="1"]').length,
        catsPlaced: boardEl.querySelectorAll('.cell[data-val="2"]').length,
      };
    })()`);

    assert.equal(explicitFalse.autoX, false);
    assert.equal(explicitFalse.ariaPressed, 'false');
    assert.equal(explicitFalse.catsPlaced, 1);
    assert.equal(explicitFalse.xMarksPlaced, 0);

    // 2c. Corrupted localStorage JSON / non-object fallback
    await edge.evaluate(`(() => {
      localStorage.clear();
      localStorage.setItem('maudoku_state_v1', '{not valid json');
      localStorage.setItem('mewdoku_state_v1', '["array-not-object"]');
    })()`);
    await edge.reload();

    const recovered = await edge.evaluate(`(() => ({
      stored: JSON.parse(localStorage.getItem('maudoku_state_v1')),
      ariaPressed: document.getElementById('btnAutoX').getAttribute('aria-pressed'),
      cells: document.querySelectorAll('#board .cell').length,
    }))()`);

    assert.equal(recovered.stored.autoX, true);
    assert.equal(recovered.ariaPressed, 'true');
    assert.equal(recovered.stored.difficulty, 'normal');
    assert.equal(recovered.cells, 36);

    // 2d. Prototype property keys ('toString', 'constructor') in localStorage fall back safely
    for (const [storageKey, protoKey] of [
      ['maudoku_state_v1', 'toString'],
      ['mewdoku_state_v1', 'constructor'],
    ]) {
      await edge.evaluate(`(() => {
        localStorage.clear();
        localStorage.setItem(${JSON.stringify(storageKey)}, JSON.stringify({
          difficulty: ${JSON.stringify(protoKey)},
          autoX: false,
          seenHelp: true,
        }));
      })()`);
      await edge.reload();

      const protoRecovered = await edge.evaluate(`(() => ({
        stored: JSON.parse(localStorage.getItem('maudoku_state_v1')),
        activeDiff: document.querySelector('.diff-tab.active')?.dataset.diff,
        cells: document.querySelectorAll('#board .cell').length,
      }))()`);

      assert.equal(protoRecovered.stored.difficulty, 'normal');
      assert.equal(protoRecovered.activeDiff, 'normal');
      assert.equal(protoRecovered.cells, 36);
    }

    assert.equal(edge.exceptions.length, 0);
  } finally {
    await edge.close();
    server.close();
  }
});

test('3. Mobile viewport (320x568 & 375x667) 9x9 board and Levels modal range navigation', async () => {
  const { server, baseUrl } = await startDualMountServer();
  const edge = await launchHeadlessEdge(`${baseUrl}/MauDoku/`);
  try {
    await edge.evaluate(`(() => {
      localStorage.clear();
      localStorage.setItem('maudoku_state_v1', JSON.stringify({
        difficulty: 'master',
        levelByDiff: { normal: 1, hard: 1, ultra: 1, master: 1 },
        autoX: true,
        seenHelp: true,
      }));
    })()`);
    await edge.reload();

    for (const [vw, vh] of [
      [375, 667],
      [320, 568],
    ]) {
      await edge.cdp('Emulation.setDeviceMetricsOverride', {
        width: vw,
        height: vh,
        deviceScaleFactor: 2,
        mobile: true,
      });

      const metrics = await edge.evaluate(`(async () => {
        await new Promise((r) => setTimeout(r, 100));
        const boardRect = document.getElementById('board').getBoundingClientRect();
        const innerW = window.innerWidth;
        const scrollWBoard = document.documentElement.scrollWidth;

        document.getElementById('btnLevels').click();
        await new Promise((r) => setTimeout(r, 100));

        const headerRect = document.querySelector('#modalLevels .modal-header').getBoundingClientRect();
        const rangesEl = document.getElementById('levelsRanges');
        const rangesRect = rangesEl.getBoundingClientRect();
        const gridEl = document.getElementById('levelsGrid');
        const gridRect = gridEl.getBoundingClientRect();
        const tileCount = gridEl.querySelectorAll('.level-tile').length;
        const chipCount = rangesEl.querySelectorAll('.range-chip').length;
        const scrollWModal = document.documentElement.scrollWidth;

        // Click 251-300 range chip and verify tile 251 scrolls into view inside #levelsGrid
        const chip251 = rangesEl.querySelector('.range-chip[data-start="251"]');
        chip251.click();
        await new Promise((r) => setTimeout(r, 700));
        const tile251Rect = gridEl.querySelector('.level-tile[data-level="251"]').getBoundingClientRect();

        // Scroll #levelsGrid to bottom to verify tile 300 is reachable and selectable
        gridEl.scrollTop = gridEl.scrollHeight - gridEl.clientHeight;
        await new Promise((r) => setTimeout(r, 50));
        const tile300 = gridEl.querySelector('.level-tile[data-level="300"]');
        const tile300Rect = tile300.getBoundingClientRect();
        tile300.click();
        await new Promise((r) => setTimeout(r, 50));

        const loadedTitle = document.getElementById('levelTitle').textContent;

        // Reset back to Level 1 for next viewport iteration
        document.getElementById('btnLevels').click();
        await new Promise((r) => setTimeout(r, 50));
        gridEl.querySelector('.level-tile[data-level="1"]').click();

        return {
          innerW,
          scrollWBoard,
          scrollWModal,
          boardRight: boardRect.right,
          boardLeft: boardRect.left,
          headerHeight: headerRect.height,
          rangesHeight: rangesRect.height,
          tileCount,
          chipCount,
          chip251Active: chip251.classList.contains('active'),
          gridScrollTop: gridEl.scrollTop,
          tile251Visible: tile251Rect.top >= gridRect.top - 2 && tile251Rect.bottom <= gridRect.bottom + 2,
          tile300VisibleAtBottom: tile300Rect.top >= gridRect.top - 2 && tile300Rect.bottom <= gridRect.bottom + 2,
          loadedTitle,
        };
      })()`);

      assert.ok(metrics.boardLeft >= 0 && metrics.boardRight <= metrics.innerW, `9x9 board fits inside ${vw}px`);
      assert.ok(metrics.headerHeight > 0, `.modal-header not crushed at ${vw}x${vh}`);
      assert.ok(metrics.rangesHeight > 0, `.levels-ranges not crushed at ${vw}x${vh}`);
      assert.equal(metrics.tileCount, 300);
      assert.equal(metrics.chipCount, 6);
      assert.equal(metrics.chip251Active, true);
      assert.equal(metrics.tile251Visible, true);
      assert.equal(metrics.tile300VisibleAtBottom, true);
      assert.equal(metrics.loadedTitle, 'Level 300');

      assert.ok(metrics.scrollWBoard <= metrics.innerW, `No horizontal overflow at ${vw}x${vh} (got ${metrics.scrollWBoard} > ${metrics.innerW})`);
      assert.ok(metrics.scrollWModal <= metrics.innerW, `No modal horizontal overflow at ${vw}x${vh} (got ${metrics.scrollWModal} > ${metrics.innerW})`);
    }
    assert.equal(edge.exceptions.length, 0);
  } finally {
    await edge.close();
    server.close();
  }
});

test('4. Offline SW caching under /MauDoku/ and build-offline.js $ pattern safety', async () => {
  // 4a. Parse sw.js CACHE_NAME and ASSETS and verify all return HTTP 200 under /MauDoku/
  const swText = fs.readFileSync(path.join(PUBLIC_DIR, 'sw.js'), 'utf8');
  const cacheNameMatch = swText.match(/const CACHE_NAME = '([^']+)';/);
  assert.ok(cacheNameMatch, 'sw.js should define CACHE_NAME');
  const cacheName = cacheNameMatch[1];
  const assetsMatch = swText.match(/const ASSETS = \[([\s\S]*?)\];/);
  assert.ok(assetsMatch, 'sw.js should define ASSETS array');
  const assets = [...assetsMatch[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(assets.length >= 8);

  const { server, baseUrl } = await startDualMountServer();
  const edge = await launchHeadlessEdge(`${baseUrl}/MauDoku/`);
  try {
    for (const asset of assets) {
      const targetUrl = new URL(asset, `${baseUrl}/MauDoku/`).toString();
      const res = await fetch(targetUrl);
      assert.equal(res.status, 200, `Asset ${asset} under /MauDoku/ should return 200`);
    }

    // 4b. Verify SW registration & cache contents under /MauDoku/, then offline reload
    const swInfo = await edge.evaluate(`(async () => {
      const reg = await navigator.serviceWorker.ready;
      const cache = await caches.open(${JSON.stringify(cacheName)});
      const keys = await cache.keys();
      return {
        scope: new URL(reg.scope).pathname,
        cachedPaths: keys.map((r) => new URL(r.url).pathname).sort(),
      };
    })()`);

    assert.equal(swInfo.scope, '/MauDoku/');
    const expectedCached = assets
      .map((a) => new URL(a, `${baseUrl}/MauDoku/`).pathname)
      .sort();
    assert.deepEqual(swInfo.cachedPaths, expectedCached);

    await edge.cdp('Network.emulateNetworkConditions', {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0,
    });
    await edge.cdp('Page.reload', { ignoreCache: false });
    await edge.waitForReady();

    const offlineState = await edge.evaluate(`(() => ({
      title: document.title,
      brand: document.querySelector('.brand-name')?.textContent,
      cells: document.querySelectorAll('#board .cell').length,
    }))()`);

    assert.equal(offlineState.title, 'MauDoku — Cozy Cat Logic Puzzle');
    assert.equal(offlineState.brand, 'MauDoku');
    assert.equal(offlineState.cells, 36);
    assert.equal(edge.exceptions.length, 0);
  } finally {
    await edge.close();
    server.close();
  }

  // 4c. Verify maudoku-offline.html preserves source files verbatim (no $&/$$/$1 corruption)
  const offlineHtml = fs.readFileSync(path.join(ROOT_DIR, 'maudoku-offline.html'), 'utf8');
  for (const filename of ['cats.js', 'puzzle.js', 'app.js']) {
    const content = fs.readFileSync(path.join(PUBLIC_DIR, filename), 'utf8');
    assert.ok(offlineHtml.includes(content), `maudoku-offline.html must include ${filename} verbatim`);
  }

  // 4d. Run build-offline.js in an isolated temp dir with synthetic $& $$ $1 $' $` payloads
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'maudoku-build-dollar-'));
  try {
    const tempPub = path.join(tempRoot, 'public');
    fs.mkdirSync(tempPub, { recursive: true });
    for (const file of fs.readdirSync(PUBLIC_DIR)) {
      const src = path.join(PUBLIC_DIR, file);
      if (fs.statSync(src).isFile()) {
        fs.copyFileSync(src, path.join(tempPub, file));
      }
    }
    fs.copyFileSync(path.join(ROOT_DIR, 'build-offline.js'), path.join(tempRoot, 'build-offline.js'));

    const dollarPayload = `/* dollar probe: $& $$ $1 $' $\` \${test} */`;
    fs.appendFileSync(path.join(tempPub, 'app.js'), `\n${dollarPayload}\n`);
    fs.appendFileSync(path.join(tempPub, 'styles.css'), `\n/* css $& $$ $1 */\n`);

    execFileSync(process.execPath, [path.join(tempRoot, 'build-offline.js')], { cwd: tempRoot });
    const built = fs.readFileSync(path.join(tempRoot, 'maudoku-offline.html'), 'utf8');
    assert.ok(built.includes(dollarPayload), 'build-offline.js must preserve $&/$$/$1/$` patterns in JS');
    assert.ok(built.includes('/* css $& $$ $1 */'), 'build-offline.js must preserve $&/$$/$1 patterns in CSS');
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('5. Mid-puzzle auto-save resumes board state & cat faces across reloads and clears on restart/win', async () => {
  const { server, baseUrl } = await startDualMountServer();
  const edge = await launchHeadlessEdge(`${baseUrl}/`);
  try {
    // Switch to Master (9x9) Level 1 and place 2 hints
    await edge.evaluate(`(() => {
      document.querySelector('[data-close="modalHelp"]')?.click();
      document.querySelector('.diff-tab[data-diff="master"]').click();
      document.getElementById('btnHint').click();
      document.getElementById('btnHint').click();
    })()`);

    const beforeReload = await edge.evaluate(`(() => {
      const cells = [...document.querySelectorAll('#board .cell')];
      return {
        cats: cells.filter((c) => c.dataset.val === '2').map((c) => [c.dataset.r, c.dataset.c, c.dataset.catFace]),
        xCount: cells.filter((c) => c.dataset.val === '1').length,
      };
    })()`);
    assert.equal(beforeReload.cats.length, 2);
    assert.ok(beforeReload.xCount > 0);

    // Reload the page and verify exact board state & cat faces restored
    await edge.reload();
    const afterReload = await edge.evaluate(`(() => {
      const cells = [...document.querySelectorAll('#board .cell')];
      return {
        levelTitle: document.getElementById('levelTitle').textContent,
        cats: cells.filter((c) => c.dataset.val === '2').map((c) => [c.dataset.r, c.dataset.c, c.dataset.catFace]),
        xCount: cells.filter((c) => c.dataset.val === '1').length,
      };
    })()`);
    assert.equal(afterReload.levelTitle, 'Level 1');
    assert.deepEqual(afterReload.cats, beforeReload.cats);
    assert.equal(afterReload.xCount, beforeReload.xCount);

    // Restart clears saved in-progress entry
    await edge.evaluate(`document.getElementById('btnRestart').click()`);
    await edge.reload();
    const afterRestartReload = await edge.evaluate(`(() => ({
      cats: document.querySelectorAll('#board .cell[data-val="2"]').length,
      xCount: document.querySelectorAll('#board .cell[data-val="1"]').length,
    }))()`);
    assert.equal(afterRestartReload.cats, 0);
    assert.equal(afterRestartReload.xCount, 0);
    assert.equal(edge.exceptions.length, 0);
  } finally {
    await edge.close();
    server.close();
  }
});

test('6. 3-lives system, wrong-cat red-X/skull animation, game-over restart, chonky X, and borderless inner cells', async () => {
  const { server, baseUrl } = await startDualMountServer();
  const edge = await launchHeadlessEdge(`${baseUrl}/`);
  try {
    await edge.evaluate(`document.querySelector('[data-close="modalHelp"]')?.click()`);

    // Check initial 3 lives & borderless inner grid lines & chonky X SVG
    const uiCheck = await edge.evaluate(`(() => {
      const boardEl = document.getElementById('board');
      const sol = window.MauDokuPuzzle.getLevelPuzzle('normal', 1).solution;
      const wrongCol0 = sol[0] === 0 ? 1 : 0;
      const cell = boardEl.querySelector(\`.cell[data-r="0"][data-c="\${wrongCol0}"]\`);
      const rect = cell.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      // Single tap -> chonky X
      boardEl.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: x, clientY: y, button: 0, bubbles: true }));
      boardEl.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: x, clientY: y, button: 0, bubbles: true }));

      // Verify borderless rounded-square tiles (no black borders between colors) & light/dark gap space
      const firstCell = boardEl.querySelector('.cell');
      const boundaryCell = boardEl.querySelector('.cell.b-right') || firstCell;
      const themeA = document.documentElement.dataset.theme;
      const bgA = getComputedStyle(boardEl).backgroundColor;
      const boardGap = getComputedStyle(boardEl).gap;
      const cellRadius = getComputedStyle(firstCell).borderRadius;
      const boundaryBorderWidth = getComputedStyle(boundaryCell).borderRightWidth;

      document.getElementById('btnTheme').click();
      const themeB = document.documentElement.dataset.theme;
      const bgB = getComputedStyle(boardEl).backgroundColor;

      return {
        lives: document.getElementById('livesDisplay').dataset.lives,
        hasChonkyXSvg: Boolean(cell.querySelector('svg.mark-x-svg')),
        boundaryBorderWidth,
        cellRadius,
        boardGap,
        themes: { [themeA]: bgA, [themeB]: bgB },
      };
    })()`);

    assert.equal(uiCheck.lives, '3');
    assert.equal(uiCheck.hasChonkyXSvg, true);
    assert.equal(uiCheck.boundaryBorderWidth, '0px');
    assert.notEqual(uiCheck.cellRadius, '0px');
    assert.notEqual(uiCheck.boardGap, '0px');
    assert.equal(uiCheck.themes.light, 'rgb(255, 255, 255)');
    assert.equal(uiCheck.themes.dark, 'rgb(8, 8, 10)');

    // Place 1st wrong cat -> immediate red-X + cat skull animation & lives drops to 2
    const mistake1 = await edge.evaluate(`(() => {
      const boardEl = document.getElementById('board');
      const sol = window.MauDokuPuzzle.getLevelPuzzle('normal', 1).solution;
      const wrongCol0 = sol[0] === 0 ? 1 : 0;
      const cell = boardEl.querySelector(\`.cell[data-r="0"][data-c="\${wrongCol0}"]\`);
      const rect = cell.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      // Cell is already val=1 (X), so 1 tap attempts cat placement
      boardEl.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, clientX: x, clientY: y, button: 0, bubbles: true }));
      boardEl.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2, clientX: x, clientY: y, button: 0, bubbles: true }));
      return {
        lives: document.getElementById('livesDisplay').dataset.lives,
        hasMistakeClass: cell.classList.contains('mistake'),
        hasRedX: Boolean(cell.querySelector('svg.mistake-red-x')),
        hasSkull: Boolean(cell.querySelector('svg.mark-cat-skull')),
      };
    })()`);

    assert.equal(mistake1.lives, '2');
    assert.equal(mistake1.hasMistakeClass, true);
    assert.equal(mistake1.hasRedX, true);
    assert.equal(mistake1.hasSkull, true);

    // Lose 2nd and 3rd lives on two more wrong cells
    await edge.evaluate(`(() => {
      const boardEl = document.getElementById('board');
      const sol = window.MauDokuPuzzle.getLevelPuzzle('normal', 1).solution;
      function tapTwice(r, c) {
        const cell = boardEl.querySelector(\`.cell[data-r="\${r}"][data-c="\${c}"]\`);
        const rect = cell.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        for (let k = 0; k < 2; k++) {
          boardEl.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 10 + r * 2 + k, clientX: x, clientY: y, button: 0, bubbles: true }));
          boardEl.dispatchEvent(new PointerEvent('pointerup', { pointerId: 10 + r * 2 + k, clientX: x, clientY: y, button: 0, bubbles: true }));
        }
      }
      tapTwice(1, sol[1] === 0 ? 1 : 0);
      tapTwice(2, sol[2] === 0 ? 1 : 0);
    })()`);

    // Wait for Game Over modal ("The Kitties ran away!!!")
    const gameOverVisible = await edge.evaluate(`(async () => {
      for (let i = 0; i < 40; i++) {
        const modal = document.getElementById('modalGameOver');
        if (modal && !modal.classList.contains('hidden')) {
          return {
            title: document.getElementById('gameOverTitle').textContent,
            lives: document.getElementById('livesDisplay').dataset.lives,
            hasModalSkull: Boolean(document.querySelector('#gameOverSkull svg.mark-cat-skull')),
          };
        }
        await new Promise((r) => setTimeout(r, 100));
      }
      return null;
    })()`);

    assert.ok(gameOverVisible, 'Game Over modal should appear after 3 lost lives');
    assert.equal(gameOverVisible.title, 'The Kitties ran away!!!');
    assert.equal(gameOverVisible.lives, '0');
    assert.equal(gameOverVisible.hasModalSkull, true);

    // Verify modal stays open until user chooses, then test Restart Level button
    const choiceCheck = await edge.evaluate(`(async () => {
      await new Promise((r) => setTimeout(r, 300));
      const stillOpen = !document.getElementById('modalGameOver').classList.contains('hidden');
      const hasContinueBtn = Boolean(document.getElementById('btnGameOverContinue'));
      document.getElementById('btnGameOverRestart').click();
      return {
        stillOpen,
        hasContinueBtn,
        closedAfterClick: document.getElementById('modalGameOver').classList.contains('hidden'),
        lives: document.getElementById('livesDisplay').dataset.lives,
        marks: document.querySelectorAll('#board .cell[data-val="1"], #board .cell[data-val="2"]').length,
      };
    })()`);

    assert.equal(choiceCheck.stillOpen, true, 'Game Over modal should wait for user choice');
    assert.equal(choiceCheck.hasContinueBtn, false, 'Game Over modal should not have Keep Playing button');
    assert.equal(choiceCheck.closedAfterClick, true);
    assert.equal(choiceCheck.lives, '3');
    assert.equal(choiceCheck.marks, 0);
    assert.equal(edge.exceptions.length, 0);
  } finally {
    await edge.close();
    server.close();
  }
});

test('7. Version sync & ?v= contract across package.json, public/, README.md, and isolated sync-version/build-offline', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
  const ver = pkg.version;
  assert.equal(ver, '1.7.0');

  const indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, 'index.html'), 'utf8');
  const expectedAssets = [
    'icon.svg',
    'apple-touch-icon.png',
    'manifest.json',
    'styles.css',
    'cats.js',
    'puzzle.js',
    'app.js',
  ];
  for (const asset of expectedAssets) {
    const escaped = asset.replace(/\./g, '\\.');
    const matches = [...indexHtml.matchAll(new RegExp(`(?:href|src)="(${escaped}(?:\\?v=[^"]*)?)"`, 'g'))];
    assert.ok(matches.length >= 1, `index.html should reference ${asset}`);
    for (const m of matches) {
      assert.equal(m[1], `${asset}?v=${ver}`, `index.html reference for ${asset} must carry ?v=${ver}`);
    }
  }
  const appVersionMatch = indexHtml.match(/<span class="version-tag" id="appVersion">(v[^<]+)<\/span>/);
  assert.ok(appVersionMatch, 'index.html should contain #appVersion badge');
  assert.equal(appVersionMatch[1], `v${ver}`);

  const stylesCss = fs.readFileSync(path.join(PUBLIC_DIR, 'styles.css'), 'utf8');
  const cssIconMatches = [...stylesCss.matchAll(/url\("(icon\.svg(?:\?v=[^"]*)?)"\)/g)];
  assert.equal(cssIconMatches.length, 1, 'styles.css should contain one icon.svg url(...)');
  assert.equal(cssIconMatches[0][1], `icon.svg?v=${ver}`);

  const swJs = fs.readFileSync(path.join(PUBLIC_DIR, 'sw.js'), 'utf8');
  const swCacheMatch = swJs.match(/const CACHE_NAME = '([^']+)';/);
  assert.ok(swCacheMatch, 'sw.js should define CACHE_NAME');
  assert.equal(swCacheMatch[1], `maudoku-offline-v${ver}`);

  const readme = fs.readFileSync(path.join(ROOT_DIR, 'README.md'), 'utf8');
  assert.match(readme, new RegExp(`\\*\\*Current Version:\\*\\* \`v${ver.replace(/\./g, '\\.')}\``));

  // Isolated temp-dir check of scripts/sync-version.js + build-offline.js with synthetic version 9.9.9
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'maudoku-sync-ver-'));
  try {
    const tempPublic = path.join(tempRoot, 'public');
    const tempScripts = path.join(tempRoot, 'scripts');
    fs.mkdirSync(tempPublic, { recursive: true });
    fs.mkdirSync(tempScripts, { recursive: true });

    for (const file of fs.readdirSync(PUBLIC_DIR)) {
      const src = path.join(PUBLIC_DIR, file);
      if (fs.statSync(src).isFile()) {
        fs.copyFileSync(src, path.join(tempPublic, file));
      }
    }
    fs.copyFileSync(path.join(ROOT_DIR, 'scripts', 'sync-version.js'), path.join(tempScripts, 'sync-version.js'));
    fs.copyFileSync(path.join(ROOT_DIR, 'build-offline.js'), path.join(tempRoot, 'build-offline.js'));
    fs.copyFileSync(path.join(ROOT_DIR, 'README.md'), path.join(tempRoot, 'README.md'));

    const synthPkg = { ...pkg, version: '9.9.9' };
    fs.writeFileSync(path.join(tempRoot, 'package.json'), JSON.stringify(synthPkg, null, 2), 'utf8');

    execFileSync(process.execPath, [path.join(tempScripts, 'sync-version.js')], { cwd: tempRoot });

    const syncedIndex = fs.readFileSync(path.join(tempPublic, 'index.html'), 'utf8');
    const syncedCss = fs.readFileSync(path.join(tempPublic, 'styles.css'), 'utf8');
    const syncedSw = fs.readFileSync(path.join(tempPublic, 'sw.js'), 'utf8');
    const syncedReadme = fs.readFileSync(path.join(tempRoot, 'README.md'), 'utf8');

    assert.ok(!syncedIndex.includes(`?v=${ver}`), 'synced index.html must not retain old ?v=');
    for (const asset of expectedAssets) {
      assert.ok(syncedIndex.includes(`${asset}?v=9.9.9`), `synced index.html missing ${asset}?v=9.9.9`);
    }
    assert.ok(syncedIndex.includes('<span class="version-tag" id="appVersion">v9.9.9</span>'));
    assert.ok(syncedCss.includes('url("icon.svg?v=9.9.9")'));
    assert.ok(syncedSw.includes("const CACHE_NAME = 'maudoku-offline-v9.9.9';"));
    assert.ok(syncedReadme.includes('**Current Version:** `v9.9.9`'));

    execFileSync(process.execPath, [path.join(tempRoot, 'build-offline.js')], { cwd: tempRoot });
    const builtOffline = fs.readFileSync(path.join(tempRoot, 'maudoku-offline.html'), 'utf8');
    assert.ok(builtOffline.includes('<span class="version-tag" id="appVersion">v9.9.9</span>'));
    assert.ok(!/<script\s+src=/i.test(builtOffline));
    assert.ok(!/<link[^>]+rel=["']stylesheet["']/i.test(builtOffline));
    assert.ok(!/manifest\.json/i.test(builtOffline));
    assert.ok(!/icon\.svg/i.test(builtOffline));

    // Verify fail-fast when an expected pattern is missing
    const brokenIndex = syncedIndex.replace('id="appVersion"', 'id="missingAppVersion"');
    fs.writeFileSync(path.join(tempPublic, 'index.html'), brokenIndex, 'utf8');
    assert.throws(
      () => execFileSync(process.execPath, [path.join(tempScripts, 'sync-version.js')], { cwd: tempRoot, stdio: 'pipe' }),
      /Status|Command failed/
    );
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('8. Normal-refresh SW update & ?v= cache-busting under aggressive Cache-Control (Headless Edge)', async () => {
  const tempPublic = fs.mkdtempSync(path.join(os.tmpdir(), 'maudoku-sw-refresh-'));
  for (const file of fs.readdirSync(PUBLIC_DIR)) {
    const src = path.join(PUBLIC_DIR, file);
    if (fs.statSync(src).isFile()) {
      fs.copyFileSync(src, path.join(tempPublic, file));
    }
  }

  const { server, baseUrl } = await startDualMountServer({
    publicDir: tempPublic,
    cacheControl: 'public, max-age=3600',
  });
  const edge = await launchHeadlessEdge(`${baseUrl}/MauDoku/`);

  try {
    // Wait for initial SW activation & controller claim + v1.7.0 cache population
    const initialState = await edge.evaluate(`(async () => {
      const reg = await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        await new Promise((resolve, reject) => {
          const t = setTimeout(() => reject(new Error('Timed out waiting for initial SW controller')), 8000);
          navigator.serviceWorker.addEventListener('controllerchange', () => {
            if (navigator.serviceWorker.controller) {
              clearTimeout(t);
              resolve();
            }
          }, { once: true });
        });
      }
      // Wait for initial cache keys to settle
      for (let i = 0; i < 40; i++) {
        const keys = await caches.keys();
        if (keys.includes('maudoku-offline-v1.7.0')) break;
        await new Promise((r) => setTimeout(r, 50));
      }
      return {
        scope: new URL(reg.scope).pathname,
        hasController: Boolean(navigator.serviceWorker.controller),
        appVersion: document.getElementById('appVersion')?.textContent?.trim(),
        cacheKeys: await caches.keys(),
      };
    })()`);

    assert.equal(initialState.scope, '/MauDoku/');
    assert.equal(initialState.hasController, true);
    assert.equal(initialState.appVersion, 'v1.7.0');
    assert.ok(initialState.cacheKeys.includes('maudoku-offline-v1.7.0'));

    // Mutate temp public/ to v1.8.0 (sw.js CACHE_NAME, index.html ?v= & #appVersion, app.js & styles.css markers)
    const oldSw = fs.readFileSync(path.join(tempPublic, 'sw.js'), 'utf8');
    fs.writeFileSync(
      path.join(tempPublic, 'sw.js'),
      oldSw.replace("const CACHE_NAME = 'maudoku-offline-v1.7.0';", "const CACHE_NAME = 'maudoku-offline-v1.8.0';"),
      'utf8'
    );

    const oldIndex = fs.readFileSync(path.join(tempPublic, 'index.html'), 'utf8');
    fs.writeFileSync(
      path.join(tempPublic, 'index.html'),
      oldIndex.replace(/\?v=1\.7\.0/g, '?v=1.8.0').replace('>v1.7.0<', '>v1.8.0<'),
      'utf8'
    );

    const oldApp = fs.readFileSync(path.join(tempPublic, 'app.js'), 'utf8');
    const updatedApp = oldApp.replace(
      /\n\}\)\(\);\s*$/,
      `\n  window.__MAUDOKU_UPDATE_MARKER__ = 'v1.8.0';\n})();\n`
    );
    assert.notEqual(updatedApp, oldApp, 'app.js marker injection should succeed');
    fs.writeFileSync(path.join(tempPublic, 'app.js'), updatedApp, 'utf8');

    fs.appendFileSync(path.join(tempPublic, 'styles.css'), '\nbody { --maudoku-update-marker: "v1.8.0"; }\n', 'utf8');

    const navBeforeReload = edge.getNavigationCount();
    const loadBeforeReload = edge.getLoadCount();

    // Perform normal refresh (ignoreCache: false)
    await edge.cdp('Page.reload', { ignoreCache: false });

    // Wait for normal refresh load AND controllerchange reload + SW cache switch to settle
    const deadline = Date.now() + 15000;
    let settled = null;
    while (Date.now() < deadline) {
      if (edge.getLoadCount() >= loadBeforeReload + 2) {
        try {
          const probe = await edge.evaluate(`(async () => {
            if (document.readyState !== 'complete') return null;
            if (document.querySelectorAll('#board .cell').length === 0) return null;
            const cacheKeys = await caches.keys();
            const hasNewCache = cacheKeys.includes('maudoku-offline-v1.8.0');
            const hasOldCache = cacheKeys.includes('maudoku-offline-v1.7.0');
            if (!hasNewCache || hasOldCache) return null;
            const cache = await caches.open('maudoku-offline-v1.8.0');
            const reqs = await cache.keys();
            const searchParams = reqs.map((r) => new URL(r.url).search).filter(Boolean);
            return {
              appVersion: document.getElementById('appVersion')?.textContent?.trim(),
              jsMarker: window.__MAUDOKU_UPDATE_MARKER__ || null,
              cssMarker: getComputedStyle(document.body).getPropertyValue('--maudoku-update-marker').trim(),
              cacheKeys,
              duplicateQueryEntries: searchParams,
              cells: document.querySelectorAll('#board .cell').length,
            };
          })()`);
          if (probe && probe.appVersion === 'v1.8.0' && probe.jsMarker === 'v1.8.0') {
            settled = probe;
            break;
          }
        } catch {
          // Ignore transient execution context destruction while controllerchange reload completes
        }
      }
      await new Promise((r) => setTimeout(r, 80));
    }

    assert.ok(settled, 'Normal refresh should activate v1.8.0 SW, delete old cache, and render updated assets');
    assert.equal(settled.appVersion, 'v1.8.0');
    assert.equal(settled.jsMarker, 'v1.8.0');
    assert.equal(settled.cssMarker, '"v1.8.0"');
    assert.deepEqual(settled.cacheKeys, ['maudoku-offline-v1.8.0']);
    assert.deepEqual(settled.duplicateQueryEntries, [], 'SW cache must not store duplicate ?v= entries');
    assert.equal(settled.cells, 36);

    // Confirm no reload loop occurs after settling
    const navAfterUpdate = edge.getNavigationCount();
    await new Promise((r) => setTimeout(r, 500));
    const navAfterSettle = edge.getNavigationCount();
    assert.equal(navAfterSettle, navAfterUpdate, 'No additional reloads should occur after SW update settles');
    assert.ok(
      navAfterSettle - navBeforeReload <= 2,
      `Expected at most 2 navigations (normal refresh + controllerchange reload), got ${navAfterSettle - navBeforeReload}`
    );

    // Subsequent offline normal reload serves v1.8.0 cleanly
    await edge.cdp('Network.emulateNetworkConditions', {
      offline: true,
      latency: 0,
      downloadThroughput: 0,
      uploadThroughput: 0,
    });
    await edge.cdp('Page.reload', { ignoreCache: false });
    await edge.waitForReady();

    const offlineUpdated = await edge.evaluate(`(() => ({
      appVersion: document.getElementById('appVersion')?.textContent?.trim(),
      jsMarker: window.__MAUDOKU_UPDATE_MARKER__ || null,
      cssMarker: getComputedStyle(document.body).getPropertyValue('--maudoku-update-marker').trim(),
      cells: document.querySelectorAll('#board .cell').length,
    }))()`);

    assert.equal(offlineUpdated.appVersion, 'v1.8.0');
    assert.equal(offlineUpdated.jsMarker, 'v1.8.0');
    assert.equal(offlineUpdated.cssMarker, '"v1.8.0"');
    assert.equal(offlineUpdated.cells, 36);

    assert.equal(edge.exceptions.length, 0);
    assert.equal(edge.consoleErrors.length, 0);
  } finally {
    await edge.close();
    server.close();
    fs.rmSync(tempPublic, { recursive: true, force: true });
  }
});
