import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import os from 'node:os';
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

const require = createRequire(import.meta.url);
const puzzleApi = require(path.join(PUBLIC_DIR, 'puzzle.js'));
const catsApi = require(path.join(PUBLIC_DIR, 'cats.js'));

function isRegionFourConnected(regions, targetReg) {
  const n = regions.length;
  const cells = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (regions[r][c] === targetReg) cells.push([r, c]);
    }
  }
  if (cells.length === 0) return { count: 0, connected: false };

  const visited = new Set([`${cells[0][0]},${cells[0][1]}`]);
  const queue = [cells[0]];
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  while (queue.length > 0) {
    const [r, c] = queue.shift();
    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < n && nc >= 0 && nc < n && regions[nr][nc] === targetReg) {
        const key = `${nr},${nc}`;
        if (!visited.has(key)) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }
    }
  }

  return { count: cells.length, connected: visited.size === cells.length };
}

test('R4: Static level configuration & boundary validation', () => {
  const { DIFFICULTIES, getLevelPuzzle } = puzzleApi;

  assert.equal(DIFFICULTIES.normal.size, 6);
  assert.equal(DIFFICULTIES.normal.levels, 30);

  assert.equal(DIFFICULTIES.hard.size, 7);
  assert.equal(DIFFICULTIES.hard.levels, 300);

  assert.equal(DIFFICULTIES.ultra.size, 8);
  assert.equal(DIFFICULTIES.ultra.levels, 300);

  assert.equal(DIFFICULTIES.master.size, 9);
  assert.equal(DIFFICULTIES.master.levels, 300);

  const expandedTotal = DIFFICULTIES.hard.levels + DIFFICULTIES.ultra.levels + DIFFICULTIES.master.levels;
  assert.equal(expandedTotal, 900);
  assert.equal(expandedTotal + DIFFICULTIES.normal.levels, 930);

  assert.throws(() => getLevelPuzzle('unknown', 1), Error);
  assert.throws(() => getLevelPuzzle('normal', 0), RangeError);
  assert.throws(() => getLevelPuzzle('normal', 31), RangeError);
  assert.throws(() => getLevelPuzzle('hard', 0), RangeError);
  assert.throws(() => getLevelPuzzle('hard', 301), RangeError);
  assert.throws(() => getLevelPuzzle('ultra', 301), RangeError);
  assert.throws(() => getLevelPuzzle('master', 0), RangeError);
  assert.throws(() => getLevelPuzzle('master', 301), RangeError);
  assert.throws(() => getLevelPuzzle('master', 1.5), RangeError);
  assert.throws(() => getLevelPuzzle('master', '1'), RangeError);
});

test('R4: All 930 static levels generate promptly, have 4-connected regions, unique boards, and unique solutions', () => {
  const { DIFFICULTIES, getLevelPuzzle, solvePuzzle, evaluateBoard } = puzzleApi;
  const startMs = performance.now();
  let totalChecked = 0;

  for (const diff of Object.values(DIFFICULTIES)) {
    const seenBoards = new Set();

    for (let lvl = 1; lvl <= diff.levels; lvl++) {
      const puzzle = getLevelPuzzle(diff.id, lvl);
      assert.equal(puzzle.difficulty, diff.id);
      assert.equal(puzzle.level, lvl);
      assert.equal(puzzle.size, diff.size);
      assert.equal(puzzle.regions.length, diff.size);

      let cellSum = 0;
      for (let reg = 0; reg < diff.size; reg++) {
        const info = isRegionFourConnected(puzzle.regions, reg);
        assert.ok(info.count > 0, `${diff.id} #${lvl}: region ${reg} is empty`);
        assert.ok(info.connected, `${diff.id} #${lvl}: region ${reg} is not 4-connected`);
        cellSum += info.count;
      }
      assert.equal(cellSum, diff.size * diff.size, `${diff.id} #${lvl}: invalid cell sum`);

      const sig = puzzle.regions.map((row) => row.join(',')).join(';');
      assert.ok(!seenBoards.has(sig), `${diff.id} #${lvl}: duplicate board detected`);
      seenBoards.add(sig);

      const solutions = solvePuzzle(puzzle.regions, 2);
      assert.equal(solutions.length, 1, `${diff.id} #${lvl}: expected 1 solution, got ${solutions.length}`);
      assert.deepEqual(puzzle.solution, solutions[0], `${diff.id} #${lvl}: returned solution mismatch`);

      const board = Array.from({ length: diff.size }, () => new Array(diff.size).fill(0));
      for (let r = 0; r < diff.size; r++) {
        board[r][puzzle.solution[r]] = 2;
      }
      const evalRes = evaluateBoard(board, puzzle.regions);
      assert.equal(evalRes.isSolved, true, `${diff.id} #${lvl}: solution did not pass evaluateBoard`);
      totalChecked++;
    }
  }

  const elapsedMs = performance.now() - startMs;
  assert.equal(totalChecked, 2130);
  assert.ok(elapsedMs < 60000, `2130-level generation+solve took too long: ${elapsedMs.toFixed(1)} ms`);
});

test('R2: Cat face catalog provides >= 13 distinct self-contained SVGs with no static IDs', () => {
  const { CAT_FACES, getCatSvg, pickUnusedFaceId } = catsApi;

  assert.ok(CAT_FACES.length >= 13, `Expected >= 13 cat faces, got ${CAT_FACES.length}`);
  assert.equal(CAT_FACES.length, 14);

  const ids = new Set();
  const svgs = new Set();

  for (const face of CAT_FACES) {
    assert.ok(face.id && typeof face.id === 'string');
    assert.ok(face.name && typeof face.name === 'string');
    assert.ok(!ids.has(face.id), `Duplicate face id: ${face.id}`);
    ids.add(face.id);

    assert.ok(!svgs.has(face.svg), `Duplicate SVG markup for ${face.id}`);
    svgs.add(face.svg);

    assert.match(face.svg, /^<svg\b/);
    assert.ok(face.svg.includes('class="mark-cat"'), `${face.id} missing class="mark-cat"`);
    assert.ok(face.svg.includes(`data-cat-face="${face.id}"`), `${face.id} missing data-cat-face`);
    assert.ok(!/\bid\s*=\s*["']/.test(face.svg), `${face.id} SVG must not contain static id="..." attributes`);
    assert.ok(!/url\(#/.test(face.svg), `${face.id} SVG must not reference url(#...)`);

    assert.equal(getCatSvg(face.id), face.svg);
  }

  assert.equal(getCatSvg('non-existent-face'), CAT_FACES[0].svg);

  // Sequential assignment up to 12 cats produces 12 distinct IDs
  const picked = new Set();
  for (let i = 0; i < CAT_FACES.length; i++) {
    const id = pickUnusedFaceId(picked, i * 3 + 7);
    assert.ok(!picked.has(id), `pickUnusedFaceId returned already-used id ${id}`);
    picked.add(id);
  }
  assert.equal(picked.size, CAT_FACES.length);

  // Overflow beyond catalog size falls back safely without throwing
  const fallbackId = pickUnusedFaceId(picked, 5);
  assert.ok(ids.has(fallbackId));
});

test('R1 & R5: Offline build succeeds, removes mewdoku-offline.html, and passes branding & pages audit', () => {
  const buildOut = execFileSync(process.execPath, [path.join(ROOT, 'build-offline.js')], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.match(buildOut, /MauDoku offline bundle/i);

  const offlinePath = path.join(ROOT, 'maudoku-offline.html');
  const legacyOfflinePath = path.join(ROOT, 'mewdoku-offline.html');

  assert.equal(fs.existsSync(offlinePath), true, 'maudoku-offline.html should exist');
  assert.equal(fs.existsSync(legacyOfflinePath), false, 'mewdoku-offline.html must not exist');
  assert.equal(fs.existsSync(path.join(PUBLIC_DIR, '.nojekyll')), true, 'public/.nojekyll should exist');

  const pagesWorkflowPath = path.join(ROOT, '.github', 'workflows', 'pages.yml');
  assert.equal(fs.existsSync(pagesWorkflowPath), true, '.github/workflows/pages.yml should exist');
  const workflowText = fs.readFileSync(pagesWorkflowPath, 'utf8');
  assert.match(workflowText, /pages:\s*write/);
  assert.match(workflowText, /id-token:\s*write/);
  assert.match(workflowText, /path:\s*['"]?public['"]?/);

  const offlineHtml = fs.readFileSync(offlinePath, 'utf8');
  assert.ok(!/<script\s+src=/i.test(offlineHtml), 'maudoku-offline.html must not have external <script src=...>');
  assert.ok(
    !/<link[^>]+rel=["']stylesheet["']/i.test(offlineHtml),
    'maudoku-offline.html must not have external stylesheet <link>'
  );
  assert.ok(!/manifest\.json/i.test(offlineHtml), 'maudoku-offline.html must not reference manifest.json');
  assert.ok(!/icon\.svg/i.test(offlineHtml), 'maudoku-offline.html must not reference external icon.svg');

  const filesToAudit = [
    ...fs.readdirSync(PUBLIC_DIR).map((name) => path.join(PUBLIC_DIR, name)),
    path.join(ROOT, 'README.md'),
    path.join(ROOT, 'server.js'),
    path.join(ROOT, 'build-offline.js'),
    offlinePath,
  ];

  for (const filePath of filesToAudit) {
    if (!fs.statSync(filePath).isFile()) continue;
    let content = fs.readFileSync(filePath, 'utf8');
    // Only allow explicit legacy storage key migration constant in app.js (and inlined in offline bundle)
    if (path.basename(filePath) === 'app.js' || path.basename(filePath) === 'maudoku-offline.html') {
      content = content.replace(/const LEGACY_STORAGE_KEY = 'mewdoku_state_v1';/g, '');
    }
    assert.ok(
      !/mewdoku/i.test(content),
      `Found leftover Mewdoku reference in ${path.relative(ROOT, filePath)}`
    );
  }
});

// --- Static Server & CDP Helpers for Headless Edge E2E ---

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function startDualPathStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405);
        res.end('Method Not Allowed');
        return;
      }

      let pathname = '/';
      try {
        pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      } catch {
        res.writeHead(400);
        res.end('Bad Request');
        return;
      }

      if (pathname === '/MauDoku') {
        res.writeHead(301, { Location: '/MauDoku/' });
        res.end();
        return;
      }

      if (pathname.startsWith('/MauDoku/')) {
        pathname = pathname.slice('/MauDoku'.length);
      }
      if (pathname === '/') pathname = '/index.html';

      const resolved = path.resolve(PUBLIC_DIR, '.' + pathname);
      if (!resolved.startsWith(PUBLIC_DIR + path.sep) && resolved !== PUBLIC_DIR) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }

      fs.stat(resolved, (err, stats) => {
        if (err || !stats.isFile()) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        const ext = path.extname(resolved).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache',
        });
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        fs.createReadStream(resolved).pipe(res);
      });
    });

    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function waitForDevToolsPort(userDataDir, timeoutMs = 10000) {
  const portFile = path.join(userDataDir, 'DevToolsActivePort');
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const text = await fsp.readFile(portFile, 'utf8');
      const lines = text.trim().split(/\r?\n/);
      const port = Number(lines[0]);
      if (Number.isInteger(port) && port > 0) {
        return port;
      }
    } catch {
      // keep polling until Edge writes DevToolsActivePort
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('Timed out waiting for Edge DevToolsActivePort');
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.readyPromise = new Promise((resolve, reject) => {
      this.ws.addEventListener('open', () => resolve(), { once: true });
      this.ws.addEventListener('error', (err) => reject(err.error || new Error('CDP WebSocket error')), {
        once: true,
      });
    });

    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(typeof event.data === 'string' ? event.data : event.data.toString());
      if (msg.id !== undefined) {
        const entry = this.pending.get(msg.id);
        if (entry) {
          this.pending.delete(msg.id);
          if (msg.error) {
            entry.reject(new Error(`${entry.method}: ${msg.error.message}`));
          } else {
            entry.resolve(msg.result || {});
          }
        }
      } else if (msg.method) {
        const handlers = this.listeners.get(msg.method);
        if (handlers) {
          for (const fn of handlers) fn(msg.params || {});
        }
      }
    });
  }

  async connect() {
    await this.readyPromise;
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(fn);
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject, method });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        `Runtime exception: ${res.exceptionDetails.text || ''} ${
          res.exceptionDetails.exception?.description || ''
        }`
      );
    }
    return res.result ? res.result.value : undefined;
  }

  async clickSelector(selector) {
    const box = await this.evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      el.scrollIntoView({ block: 'center', inline: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
    })()`);
    assert.ok(box && box.w > 0 && box.h > 0, `Element not visible/clickable: ${selector}`);
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: box.x,
      y: box.y,
    });
    await this.send('Input.dispatchMouseEvent', {
      type: 'mousePressed',
      x: box.x,
      y: box.y,
      button: 'left',
      clickCount: 1,
    });
    await this.send('Input.dispatchMouseEvent', {
      type: 'mouseReleased',
      x: box.x,
      y: box.y,
      button: 'left',
      clickCount: 1,
    });
  }

  async waitFor(expression, timeoutMs = 6000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const val = await this.evaluate(expression);
      if (val) return val;
      await new Promise((r) => setTimeout(r, 40));
    }
    throw new Error(`Timed out waiting for condition: ${expression}`);
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function launchEdgePage(initialUrl) {
  assert.equal(fs.existsSync(EDGE_PATH), true, `Microsoft Edge not found at ${EDGE_PATH}`);
  const userDataDir = await fsp.mkdtemp(path.join(os.tmpdir(), 'maudoku-edge-'));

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
    { stdio: 'ignore' }
  );

  const closeAll = async () => {
    try {
      if (!proc.killed) {
        proc.kill('SIGTERM');
        await new Promise((r) => setTimeout(r, 300));
        if (!proc.killed) proc.kill('SIGKILL');
      }
    } catch {
      // ignore
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await fsp.rm(userDataDir, { recursive: true, force: true });
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 150));
      }
    }
  };

  try {
    const port = await waitForDevToolsPort(userDataDir);
    let pageTarget = null;
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      const listRes = await fetch(`http://127.0.0.1:${port}/json/list`);
      const targets = await listRes.json();
      pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
      if (pageTarget) break;
      await new Promise((r) => setTimeout(r, 50));
    }
    assert.ok(pageTarget, 'Failed to find Edge page CDP target');

    const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');

    return {
      cdp,
      cleanup: async () => {
        cdp.close();
        await closeAll();
      },
    };
  } catch (err) {
    await closeAll();
    throw err;
  }
}

async function runFullE2ESuiteAtUrl(baseUrl, expectServiceWorker) {
  const { cdp, cleanup } = await launchEdgePage('about:blank');

  const httpErrors = [];
  const consoleErrors = [];
  const pageErrors = [];

  cdp.on('Network.responseReceived', (params) => {
    const status = params.response?.status;
    const url = params.response?.url || '';
    if (status >= 400 && !url.endsWith('/favicon.ico')) {
      httpErrors.push(`${status} ${url}`);
    }
  });
  cdp.on('Network.loadingFailed', (params) => {
    if (!params.canceled) {
      httpErrors.push(`FAILED ${params.type}: ${params.errorText}`);
    }
  });
  cdp.on('Runtime.consoleAPICalled', (params) => {
    if (params.type === 'error') {
      const text = (params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
      consoleErrors.push(text);
    }
  });
  cdp.on('Runtime.exceptionThrown', (params) => {
    const desc = params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || 'Uncaught error';
    pageErrors.push(desc);
  });

  try {
    await cdp.send('Page.navigate', { url: baseUrl });
    await cdp.waitFor('document.readyState === "complete" && document.querySelectorAll("#board .cell").length === 36');

    // Clear storage and reload to test true fresh-session boot
    await cdp.evaluate('localStorage.clear()');
    await cdp.send('Page.reload', { ignoreCache: true });
    await cdp.waitFor('document.readyState === "complete" && document.querySelectorAll("#board .cell").length === 36');

    // Branding check
    const brandInfo = await cdp.evaluate(`({
      title: document.title,
      brand: document.querySelector('.brand-name')?.textContent?.trim(),
      autoXPressed: document.getElementById('btnAutoX')?.getAttribute('aria-pressed'),
      helpVisible: !document.getElementById('modalHelp')?.classList.contains('hidden')
    })`);
    assert.match(brandInfo.title, /MauDoku/);
    assert.ok(!/Mewdoku/i.test(brandInfo.title));
    assert.equal(brandInfo.brand, 'MauDoku');
    assert.equal(brandInfo.autoXPressed, 'true', 'Auto-X must initialize aria-pressed="true"');

    if (brandInfo.helpVisible) {
      await cdp.clickSelector('[data-close="modalHelp"]');
      await cdp.waitFor('document.getElementById("modalHelp").classList.contains("hidden")');
    }

    if (expectServiceWorker) {
      // Verify manifest.json returns 200
      const manifestStatus = await cdp.evaluate(`fetch('manifest.json').then(async (r) => ({ status: r.status, json: await r.json() }))`);
      assert.equal(manifestStatus.status, 200);
      assert.equal(manifestStatus.json.short_name, 'MauDoku');

      // Wait for Service Worker registration & readiness
      const swInfo = await cdp.waitFor(`(async () => {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg) return null;
        await navigator.serviceWorker.ready;
        return {
          scope: reg.scope,
          hasActive: Boolean(reg.active || reg.installing || reg.waiting)
        };
      })()`, 8000);
      assert.ok(swInfo && swInfo.hasActive, 'Service Worker must register cleanly');
      assert.ok(swInfo.scope.startsWith(baseUrl.replace(/index\.html$/, '')), `Unexpected SW scope: ${swInfo.scope}`);
    }

    // Tap a valid solution cell (row 0, sol[0]) twice -> places cat and Auto-X marks row/col/region/8-neighbors with X
    const sol0 = await cdp.evaluate(`window.MauDokuPuzzle.getLevelPuzzle('normal', 1).solution[0]`);
    const solSelector = `#board .cell[data-r="0"][data-c="${sol0}"]`;
    await cdp.clickSelector(solSelector);
    await cdp.waitFor(`document.querySelector('${solSelector}').dataset.val === "1"`);
    await cdp.clickSelector(solSelector);
    await cdp.waitFor(`document.querySelector('${solSelector}').dataset.val === "2"`);

    const autoXCheck = await cdp.evaluate(`(() => {
      const cells = Array.from(document.querySelectorAll('#board .cell'));
      const solCol = ${sol0};
      const origin = cells.find((el) => Number(el.dataset.r) === 0 && Number(el.dataset.c) === solCol);
      const originReg = origin.dataset.reg;
      const expectedX = [];
      const actualX = [];
      for (const el of cells) {
        const r = Number(el.dataset.r);
        const c = Number(el.dataset.c);
        if (r === 0 && c === solCol) continue;
        const shouldBeX =
          r === 0 ||
          c === solCol ||
          el.dataset.reg === originReg ||
          (Math.abs(r) <= 1 && Math.abs(c - solCol) <= 1);
        if (shouldBeX) expectedX.push(r + ',' + c);
        if (el.dataset.val === '1') actualX.push(r + ',' + c);
      }
      return {
        expectedX,
        actualX,
        hasCatSvg: Boolean(origin.querySelector('svg.mark-cat'))
      };
    })()`);
    assert.equal(autoXCheck.hasCatSvg, true);
    assert.ok(autoXCheck.expectedX.length > 0);
    assert.deepEqual(autoXCheck.actualX, autoXCheck.expectedX, 'Auto-X must mark row/col/region/adjacent cells');

    // Verify Levels modal counts and range chips across all 4 difficulties
    const expectedDifficulties = [
      { id: 'normal', levels: 30, size: 6, expectRanges: false },
      { id: 'hard', levels: 300, size: 7, expectRanges: true },
      { id: 'ultra', levels: 300, size: 8, expectRanges: true },
      { id: 'master', levels: 300, size: 9, expectRanges: true },
    ];

    for (const d of expectedDifficulties) {
      await cdp.clickSelector(`.diff-tab[data-diff="${d.id}"]`);
      await cdp.waitFor(`document.querySelectorAll('#board .cell').length === ${d.size * d.size}`);

      await cdp.clickSelector('#btnLevels');
      await cdp.waitFor('!document.getElementById("modalLevels").classList.contains("hidden")');

      const modalInfo = await cdp.evaluate(`({
        tileCount: document.querySelectorAll('#levelsGrid .level-tile').length,
        rangesHidden: document.getElementById('levelsRanges').classList.contains('hidden'),
        chipTexts: Array.from(document.querySelectorAll('#levelsRanges .range-chip')).map((c) => c.textContent.trim())
      })`);
      assert.equal(modalInfo.tileCount, d.levels, `${d.id} levels modal tile count`);
      assert.equal(modalInfo.rangesHidden, !d.expectRanges, `${d.id} ranges visibility`);
      if (d.expectRanges) {
        assert.deepEqual(modalInfo.chipTexts, ['1–50', '51–100', '101–150', '151–200', '201–250', '251–300']);
      }

      if (d.id === 'master') {
        await cdp.clickSelector('#levelsRanges .range-chip[data-start="251"]');
        await cdp.clickSelector('#levelsGrid .level-tile[data-level="300"]');
        await cdp.waitFor('document.getElementById("modalLevels").classList.contains("hidden")');
        const levelText = await cdp.evaluate('document.getElementById("levelTitle").textContent.trim()');
        assert.equal(levelText, 'Level 300');
      } else {
        await cdp.clickSelector('[data-close="modalLevels"]');
        await cdp.waitFor('document.getElementById("modalLevels").classList.contains("hidden")');
      }
    }

    // Verify populated 6x6, 7x7, 8x8, 9x9 boards render distinct cat faces (zero duplicate face IDs or SVG markups)
    for (const d of expectedDifficulties) {
      await cdp.clickSelector(`.diff-tab[data-diff="${d.id}"]`);
      await cdp.waitFor(`document.querySelectorAll('#board .cell').length === ${d.size * d.size}`);
      await cdp.clickSelector('#btnRestart');
      await cdp.waitFor('document.querySelectorAll(\'#board .cell[data-val="2"]\').length === 0');

      for (let step = 0; step < d.size; step++) {
        await cdp.clickSelector('#btnHint');
        await cdp.waitFor(`document.querySelectorAll('#board .cell[data-val="2"]').length === ${step + 1}`);
      }

      const catStats = await cdp.evaluate(`(() => {
        const catCells = Array.from(document.querySelectorAll('#board .cell[data-val="2"]'));
        const faceIds = catCells.map((el) => el.dataset.catFace || '');
        const svgs = catCells.map((el) => el.querySelector('svg.mark-cat')?.outerHTML || '');
        return { count: catCells.length, faceIds, svgs };
      })()`);

      assert.equal(catStats.count, d.size, `${d.id} board should have ${d.size} cats`);
      assert.equal(new Set(catStats.faceIds).size, d.size, `${d.id} board has duplicate data-cat-face IDs`);
      assert.ok(catStats.faceIds.every((id) => id.length > 0), `${d.id} board missing data-cat-face`);
      assert.equal(new Set(catStats.svgs).size, d.size, `${d.id} board has duplicate <svg class="mark-cat"> markup`);

      // Wait briefly if win modal opens, then close it so tabs remain clickable
      await new Promise((r) => setTimeout(r, 500));
      const winVisible = await cdp.evaluate('!document.getElementById("modalWin").classList.contains("hidden")');
      if (winVisible) {
        await cdp.clickSelector('#btnWinRandom');
        await cdp.waitFor('document.getElementById("modalWin").classList.contains("hidden")');
      }
    }

    assert.deepEqual(httpErrors, [], `HTTP errors detected at ${baseUrl}: ${httpErrors.join('; ')}`);
    assert.deepEqual(consoleErrors, [], `console.error detected at ${baseUrl}: ${consoleErrors.join('; ')}`);
    assert.deepEqual(pageErrors, [], `Uncaught pageerror detected at ${baseUrl}: ${pageErrors.join('; ')}`);
  } finally {
    await cleanup();
  }
}

test('R1-R5: Headless Microsoft Edge E2E passes at root /', async () => {
  const { server, port } = await startDualPathStaticServer();
  try {
    await runFullE2ESuiteAtUrl(`http://127.0.0.1:${port}/`, true);
  } finally {
    await new Promise((r) => server.close(() => r()));
  }
});

test('R1-R5: Headless Microsoft Edge E2E passes under /MauDoku/ subpath', async () => {
  const { server, port } = await startDualPathStaticServer();
  try {
    await runFullE2ESuiteAtUrl(`http://127.0.0.1:${port}/MauDoku/`, true);
  } finally {
    await new Promise((r) => server.close(() => r()));
  }
});

test('R1-R3: Offline single-file maudoku-offline.html boots cleanly via file:// in Headless Edge', async () => {
  const offlineUrl = pathToFileURL(path.join(ROOT, 'maudoku-offline.html')).href;
  const { cdp, cleanup } = await launchEdgePage('about:blank');

  const consoleErrors = [];
  const pageErrors = [];
  cdp.on('Runtime.consoleAPICalled', (params) => {
    if (params.type === 'error') {
      const text = (params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
      consoleErrors.push(text);
    }
  });
  cdp.on('Runtime.exceptionThrown', (params) => {
    const desc = params.exceptionDetails?.exception?.description || params.exceptionDetails?.text || 'Uncaught error';
    pageErrors.push(desc);
  });

  try {
    await cdp.send('Page.navigate', { url: offlineUrl });
    await cdp.waitFor('document.readyState === "complete" && document.querySelectorAll("#board .cell").length === 36');

    const info = await cdp.evaluate(`({
      title: document.title,
      brand: document.querySelector('.brand-name')?.textContent?.trim(),
      autoXPressed: document.getElementById('btnAutoX')?.getAttribute('aria-pressed'),
      helpVisible: !document.getElementById('modalHelp')?.classList.contains('hidden')
    })`);
    assert.match(info.title, /MauDoku/);
    assert.equal(info.brand, 'MauDoku');
    assert.equal(info.autoXPressed, 'true');

    if (info.helpVisible) {
      await cdp.clickSelector('[data-close="modalHelp"]');
      await cdp.waitFor('document.getElementById("modalHelp").classList.contains("hidden")');
    }

    await cdp.clickSelector('#btnHint');
    await cdp.waitFor('document.querySelectorAll(\'#board .cell[data-val="2"]\').length === 1');
    const hasCat = await cdp.evaluate('Boolean(document.querySelector(\'#board .cell[data-val="2"] svg.mark-cat\'))');
    assert.equal(hasCat, true);

    assert.deepEqual(consoleErrors, [], `Offline console.error: ${consoleErrors.join('; ')}`);
    assert.deepEqual(pageErrors, [], `Offline pageerror: ${pageErrors.join('; ')}`);
  } finally {
    await cleanup();
  }
});
