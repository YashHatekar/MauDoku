(function () {
  'use strict';

  const P = window.MauDokuPuzzle;
  const C = window.MauDokuCats;
  const STORAGE_KEY = 'maudoku_state_v1';
  const LEGACY_STORAGE_KEY = 'mewdoku_state_v1';
  const PROGRESS_STORAGE_KEY = 'maudoku_progress_v1';

  // DOM elements
  const boardEl = document.getElementById('board');
  const catTrayEl = document.getElementById('catTray');
  const levelTitleEl = document.getElementById('levelTitle');
  const catCounterEl = document.getElementById('catCounter');
  const timerEl = document.getElementById('timerDisplay');
  const toastEl = document.getElementById('toast');
  const btnAutoX = document.getElementById('btnAutoX');
  const btnTheme = document.getElementById('btnTheme');
  const iconMoon = document.getElementById('iconMoon');
  const iconSun = document.getElementById('iconSun');
  const btnSound = document.getElementById('btnSound');
  const iconSoundOn = document.getElementById('iconSoundOn');
  const iconSoundOff = document.getElementById('iconSoundOff');
  const btnHelp = document.getElementById('btnHelp');
  const btnLevels = document.getElementById('btnLevels');
  const levelBadge = document.getElementById('levelBadge');
  const btnUndo = document.getElementById('btnUndo');
  const btnHint = document.getElementById('btnHint');
  const btnRestart = document.getElementById('btnRestart');
  const btnRandom = document.getElementById('btnRandom');
  const diffTabs = document.querySelectorAll('.diff-tab');

  const modalLevels = document.getElementById('modalLevels');
  const levelsModalTitle = document.getElementById('levelsModalTitle');
  const levelsProgress = document.getElementById('levelsProgress');
  const levelsRanges = document.getElementById('levelsRanges');
  const levelsGrid = document.getElementById('levelsGrid');

  const modalHelp = document.getElementById('modalHelp');
  const modalGameOver = document.getElementById('modalGameOver');
  const gameOverSkull = document.getElementById('gameOverSkull');
  const btnGameOverRestart = document.getElementById('btnGameOverRestart');
  const modalWin = document.getElementById('modalWin');
  const winSubtitle = document.getElementById('winSubtitle');
  const btnNextLevel = document.getElementById('btnNextLevel');
  const btnWinRandom = document.getElementById('btnWinRandom');
  const confettiCanvas = document.getElementById('confettiCanvas');
  const livesDisplayEl = document.getElementById('livesDisplay');

  // Persistent state
  function buildDefaultLevelByDiff() {
    return {
      normal: 1,
      hard: 1,
      ultra: 1,
      master: 1,
      grand: 1,
      legend: 1,
      mythic: 1,
      cosmic: 1,
    };
  }

  function sanitizeSavedState(rawObj, forceAutoX) {
    const obj = rawObj && typeof rawObj === 'object' && !Array.isArray(rawObj) ? rawObj : {};
    const difficulty =
      typeof obj.difficulty === 'string' &&
      Object.prototype.hasOwnProperty.call(P.DIFFICULTIES, obj.difficulty)
        ? obj.difficulty
        : 'normal';
    const levelByDiff = buildDefaultLevelByDiff();
    const rawLevels =
      obj.levelByDiff && typeof obj.levelByDiff === 'object' && !Array.isArray(obj.levelByDiff)
        ? obj.levelByDiff
        : {};

    for (const diffId of Object.keys(P.DIFFICULTIES)) {
      const maxLvl = P.DIFFICULTIES[diffId].levels;
      const val = Number(rawLevels[diffId]);
      if (Number.isFinite(val)) {
        const intVal = Math.floor(val);
        levelByDiff[diffId] = Math.min(maxLvl, Math.max(1, intVal));
      } else {
        levelByDiff[diffId] = 1;
      }
    }

    const solved =
      obj.solved && typeof obj.solved === 'object' && !Array.isArray(obj.solved)
        ? obj.solved
        : {};

    const theme = obj.theme === 'dark' || obj.theme === 'light' ? obj.theme : null;

    return {
      difficulty,
      levelByDiff,
      solved,
      sound: typeof obj.sound === 'boolean' ? obj.sound : true,
      autoX: forceAutoX ? true : typeof obj.autoX === 'boolean' ? obj.autoX : true,
      theme,
      seenHelp: typeof obj.seenHelp === 'boolean' ? obj.seenHelp : false,
    };
  }

  function loadSaved() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return sanitizeSavedState(parsed, false);
        }
      }
    } catch (_) {}

    try {
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const parsedLegacy = JSON.parse(legacyRaw);
        if (parsedLegacy && typeof parsedLegacy === 'object' && !Array.isArray(parsedLegacy)) {
          return sanitizeSavedState(parsedLegacy, true);
        }
      }
    } catch (_) {}

    return sanitizeSavedState(null, true);
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch (_) {}
  }

  function loadProgressStore() {
    try {
      const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return {
            inProgress:
              parsed.inProgress && typeof parsed.inProgress === 'object' && !Array.isArray(parsed.inProgress)
                ? parsed.inProgress
                : {},
            activeRandom:
              parsed.activeRandom && typeof parsed.activeRandom === 'object' && !Array.isArray(parsed.activeRandom)
                ? parsed.activeRandom
                : null,
          };
        }
      }
    } catch (_) {}
    return { inProgress: {}, activeRandom: null };
  }

  function saveProgressStore() {
    try {
      localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progressStore));
    } catch (_) {}
  }

  const saved = loadSaved();
  const progressStore = loadProgressStore();

  // Active game state
  const MAX_LIVES = 3;
  let currentPuzzle = null; // { size, regions, solution, difficulty, level, isRandom }
  let board = []; // 0 = empty, 1 = X, 2 = cat
  let catFaces = []; // string | null matching board[r][c] === 2
  let undoStack = [];
  let lives = MAX_LIVES;
  let elapsedSec = 0;
  let timerHandle = null;
  let timerRunning = false;
  let hasWon = false;
  let isGameOver = false;
  let toastTimer = null;
  let mistakeTimers = new Set();
  let gameOverTimer = null;

  // Pointer drag state for smooth touch/mouse X-painting
  let pointerState = {
    active: false,
    pointerId: null,
    startCell: null,
    movedAcrossCells: false,
    dragMode: null, // 1 = paint X, 0 = erase X
    visited: new Set(),
    snapshotBeforeDrag: null,
  };

  // --- Synthesized Web Audio (zero external assets) ---
  let audioCtx = null;
  function getAudioCtx() {
    if (!saved.sound) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', gainVal = 0.08, delay = 0) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function sfxMarkX() {
    playTone(520, 0.06, 'triangle', 0.05);
  }

  function sfxPlaceCat() {
    playTone(587, 0.09, 'sine', 0.08, 0);
    playTone(784, 0.12, 'sine', 0.08, 0.05);
  }

  function sfxClear() {
    playTone(360, 0.06, 'sine', 0.04);
  }

  function sfxConflict() {
    playTone(210, 0.14, 'sawtooth', 0.04);
  }

  function sfxWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => playTone(f, 0.24, 'sine', 0.09, i * 0.09));
  }

  // --- Haptic / Vibration Feedback (Android Vibration API + iOS 17.4+ switch Taptic fallback) ---
  let iosHapticLabel = null;
  function pulseIosHaptic() {
    try {
      if (!iosHapticLabel) {
        const label = document.createElement('label');
        label.setAttribute('aria-hidden', 'true');
        label.style.cssText =
          'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;top:-10px;left:-10px;';
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.setAttribute('switch', '');
        label.appendChild(input);
        document.body.appendChild(label);
        iosHapticLabel = label;
      }
      iosHapticLabel.click();
    } catch (_) {}
  }

  function triggerHaptic(kind) {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        if (kind === 'win') {
          navigator.vibrate([35, 55, 35, 55, 95]);
        } else if (kind === 'cat') {
          navigator.vibrate(18);
        }
        return;
      }
      // Fallback for iOS 17.4+ Safari Taptic Engine
      if (kind === 'cat' || kind === 'win') {
        pulseIosHaptic();
      }
    } catch (_) {}
  }

  // --- Formatting & Toast ---
  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function showToast(msg, duration = 2600) {
    toastEl.textContent = msg;
    toastEl.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('visible');
    }, duration);
  }

  // --- Timer ---
  function stopTimer() {
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
    timerRunning = false;
  }

  function startTimer() {
    if (timerRunning || hasWon) return;
    timerRunning = true;
    timerHandle = setInterval(() => {
      if (!document.hidden && !hasWon) {
        elapsedSec++;
        timerEl.textContent = formatTime(elapsedSec);
        if (elapsedSec % 5 === 0) {
          persistCurrentProgress();
        }
      }
    }, 1000);
  }

  function resetTimer() {
    stopTimer();
    elapsedSec = 0;
    timerEl.textContent = '00:00';
  }

  // --- Board Helpers ---
  function cloneGrid(g) {
    return g.map((row) => row.slice());
  }

  function makeSnapshot() {
    return {
      board: cloneGrid(board),
      catFaces: cloneGrid(catFaces),
    };
  }

  function restoreSnapshot(snap) {
    if (!snap) return;
    board = cloneGrid(snap.board);
    if (snap.catFaces) {
      catFaces = cloneGrid(snap.catFaces);
    } else {
      const n = currentPuzzle.size;
      catFaces = Array.from({ length: n }, () => new Array(n).fill(null));
    }
  }

  function collectUsedFaces(excludeR = -1, excludeC = -1, extraUsed = null) {
    const used = new Set(extraUsed || []);
    const n = currentPuzzle.size;
    for (let rr = 0; rr < n; rr++) {
      for (let cc = 0; cc < n; cc++) {
        if (rr === excludeR && cc === excludeC) continue;
        if (board[rr][cc] === 2 && catFaces[rr][cc]) {
          used.add(catFaces[rr][cc]);
        }
      }
    }
    return used;
  }

  function assignCatFace(r, c, extraUsed = null) {
    const n = currentPuzzle.size;
    const used = collectUsedFaces(r, c, extraUsed);
    const seedHint = ((currentPuzzle.seed || 0) + r * n + c) >>> 0;
    catFaces[r][c] = C.pickUnusedFaceId(used, seedHint);
  }

  function pushUndo(snapshot) {
    undoStack.push(snapshot);
    if (undoStack.length > 200) undoStack.shift();
    btnUndo.disabled = undoStack.length === 0;
  }

  function applyAutoX(r, c) {
    const n = currentPuzzle.size;
    const reg = currentPuzzle.regions[r][c];
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === r && j === c) continue;
        if (board[i][j] !== 0) continue;
        const sameRow = i === r;
        const sameCol = j === c;
        const sameReg = currentPuzzle.regions[i][j] === reg;
        const touching = Math.abs(i - r) <= 1 && Math.abs(j - c) <= 1;
        if (sameRow || sameCol || sameReg || touching) {
          board[i][j] = 1;
        }
      }
    }
  }

  // --- Mid-Puzzle Auto-Save ---
  const MAX_SAVED_IN_PROGRESS = 20;

  function getCurrentProgressKey() {
    if (!currentPuzzle || currentPuzzle.isRandom) return null;
    return `${currentPuzzle.difficulty}-${currentPuzzle.level}`;
  }

  function hasAnyBoardMarks(b) {
    return b.some((row) => row.some((v) => v !== 0));
  }

  function isValidSavedGrid(grid, n, checkFn) {
    if (!Array.isArray(grid) || grid.length !== n) return false;
    for (let r = 0; r < n; r++) {
      if (!Array.isArray(grid[r]) || grid[r].length !== n) return false;
      for (let c = 0; c < n; c++) {
        if (!checkFn(grid[r][c])) return false;
      }
    }
    return true;
  }

  function pruneInProgress() {
    const keys = Object.keys(progressStore.inProgress);
    if (keys.length <= MAX_SAVED_IN_PROGRESS) return;
    keys.sort(
      (a, b) =>
        (progressStore.inProgress[a]?.updatedAt || 0) - (progressStore.inProgress[b]?.updatedAt || 0)
    );
    while (keys.length > MAX_SAVED_IN_PROGRESS) {
      const oldest = keys.shift();
      delete progressStore.inProgress[oldest];
    }
  }

  function renderLives(popIndex = -1) {
    if (!livesDisplayEl) return;
    livesDisplayEl.dataset.lives = String(lives);
    livesDisplayEl.setAttribute(
      'aria-label',
      `${lives} ${lives === 1 ? 'life' : 'lives'} remaining`
    );
    const hearts = livesDisplayEl.querySelectorAll('.heart');
    hearts.forEach((h, i) => {
      const isLost = i >= lives;
      h.classList.toggle('lost', isLost);
      h.classList.remove('heart-pop');
      if (i === popIndex) {
        void h.offsetWidth;
        h.classList.add('heart-pop');
      }
    });
  }

  function clearPendingAnimations() {
    for (const t of mistakeTimers) clearTimeout(t);
    mistakeTimers.clear();
    if (gameOverTimer) {
      clearTimeout(gameOverTimer);
      gameOverTimer = null;
    }
    const mistakeCells = boardEl.querySelectorAll('.cell.mistake');
    mistakeCells.forEach((cell) => {
      cell.classList.remove('mistake');
      delete cell.dataset.val;
    });
  }

  function persistCurrentProgress() {
    if (!currentPuzzle) return;

    if (currentPuzzle.isRandom) {
      if (hasWon || isGameOver || (!hasAnyBoardMarks(board) && lives === MAX_LIVES)) {
        if (progressStore.activeRandom !== null) {
          progressStore.activeRandom = null;
          saveProgressStore();
        }
      } else {
        progressStore.activeRandom = {
          difficulty: currentPuzzle.difficulty,
          seed: currentPuzzle.seed,
          board: cloneGrid(board),
          catFaces: cloneGrid(catFaces),
          elapsedSec,
          lives,
          updatedAt: Date.now(),
        };
        saveProgressStore();
      }
      return;
    }

    const key = getCurrentProgressKey();
    if (!key) return;

    if (hasWon || isGameOver || (!hasAnyBoardMarks(board) && lives === MAX_LIVES)) {
      if (Object.prototype.hasOwnProperty.call(progressStore.inProgress, key)) {
        delete progressStore.inProgress[key];
        saveProgressStore();
      }
    } else {
      progressStore.inProgress[key] = {
        board: cloneGrid(board),
        catFaces: cloneGrid(catFaces),
        elapsedSec,
        lives,
        updatedAt: Date.now(),
      };
      pruneInProgress();
      saveProgressStore();
    }
  }

  function restoreInProgressEntry(entry, n) {
    if (!entry || typeof entry !== 'object') return false;
    const validBoard = isValidSavedGrid(entry.board, n, (v) => v === 0 || v === 1 || v === 2);
    const savedLives = Number(entry.lives);
    const hasCustomLives = Number.isFinite(savedLives) && savedLives >= 1 && savedLives < MAX_LIVES;
    if (!validBoard || (!hasAnyBoardMarks(entry.board) && !hasCustomLives)) return false;

    board = cloneGrid(entry.board);
    if (isValidSavedGrid(entry.catFaces, n, (v) => v === null || typeof v === 'string')) {
      catFaces = cloneGrid(entry.catFaces);
    } else {
      catFaces = Array.from({ length: n }, () => new Array(n).fill(null));
    }

    if (Number.isFinite(savedLives) && savedLives >= 1 && savedLives <= MAX_LIVES) {
      lives = Math.floor(savedLives);
    }

    const sec = Number(entry.elapsedSec);
    if (Number.isFinite(sec) && sec > 0) {
      elapsedSec = Math.floor(sec);
      timerEl.textContent = formatTime(elapsedSec);
    }
    return true;
  }

  // --- Load Puzzle ---
  function loadLevel(diffId, levelNum) {
    saved.difficulty = diffId;
    saved.levelByDiff[diffId] = levelNum;
    saveState();
    if (progressStore.activeRandom !== null) {
      progressStore.activeRandom = null;
      saveProgressStore();
    }

    currentPuzzle = {
      ...P.getLevelPuzzle(diffId, levelNum),
      isRandom: false,
    };
    const key = `${diffId}-${levelNum}`;
    const savedEntry = Object.prototype.hasOwnProperty.call(progressStore.inProgress, key)
      ? progressStore.inProgress[key]
      : null;
    initBoardForCurrentPuzzle(savedEntry);
  }

  function loadRandomPuzzle(diffId, resumeEntry = null) {
    const diff = P.DIFFICULTIES[diffId] || P.DIFFICULTIES.normal;
    const seed =
      resumeEntry && Number.isFinite(Number(resumeEntry.seed))
        ? Number(resumeEntry.seed) >>> 0
        : (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0;
    saved.difficulty = diff.id;
    saveState();
    if (!resumeEntry && progressStore.activeRandom !== null) {
      progressStore.activeRandom = null;
      saveProgressStore();
    }
    currentPuzzle = {
      ...P.generatePuzzle(diff.size, seed),
      difficulty: diff.id,
      level: null,
      isRandom: true,
    };
    initBoardForCurrentPuzzle(resumeEntry);
    if (!resumeEntry) {
      showToast('Fresh random puzzle generated!');
    }
  }

  function initBoardForCurrentPuzzle(resumeEntry = null) {
    clearPendingAnimations();
    closeModal(modalGameOver);
    const n = currentPuzzle.size;
    board = Array.from({ length: n }, () => new Array(n).fill(0));
    catFaces = Array.from({ length: n }, () => new Array(n).fill(null));
    undoStack = [];
    lives = MAX_LIVES;
    hasWon = false;
    isGameOver = false;
    btnUndo.disabled = true;
    resetTimer();

    // Update difficulty tabs
    diffTabs.forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.diff === currentPuzzle.difficulty);
    });

    // Update level label
    if (currentPuzzle.isRandom) {
      levelTitleEl.textContent = 'Random';
    } else {
      levelTitleEl.textContent = `Level ${currentPuzzle.level}`;
    }

    const restored = resumeEntry ? restoreInProgressEntry(resumeEntry, n) : false;
    renderLives();

    buildBoardDOM();
    renderBoardState();

    if (restored && !hasWon) {
      showToast('Resumed saved puzzle', 1800);
    }
  }

  function buildBoardDOM() {
    const n = currentPuzzle.size;
    const regions = currentPuzzle.regions;
    boardEl.dataset.size = String(n);
    boardEl.style.gridTemplateColumns = `repeat(${n}, minmax(0, 1fr))`;
    boardEl.style.gridTemplateRows = `repeat(${n}, minmax(0, 1fr))`;
    boardEl.innerHTML = '';

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.dataset.r = r;
        cell.dataset.c = c;
        cell.dataset.reg = regions[r][c];
        cell.setAttribute('role', 'gridcell');

        // Region boundary borders
        if (r > 0 && regions[r - 1][c] !== regions[r][c]) cell.classList.add('b-top');
        if (r < n - 1 && regions[r + 1][c] !== regions[r][c]) cell.classList.add('b-bottom');
        if (c > 0 && regions[r][c - 1] !== regions[r][c]) cell.classList.add('b-left');
        if (c < n - 1 && regions[r][c + 1] !== regions[r][c]) cell.classList.add('b-right');

        const markWrap = document.createElement('div');
        markWrap.className = 'cell-mark';
        cell.appendChild(markWrap);
        boardEl.appendChild(cell);
      }
    }
  }

  function renderCatTray() {
    if (!catTrayEl || !currentPuzzle) return;
    const n = currentPuzzle.size;
    catTrayEl.dataset.size = String(n);

    // Map region -> placed cat faceId (if solved)
    const solvedByReg = new Map();
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (board[r][c] === 2) {
          const reg = currentPuzzle.regions[r][c];
          if (!solvedByReg.has(reg)) {
            solvedByReg.set(reg, catFaces[r][c]);
          }
        }
      }
    }

    // Solved cats first, then remaining colored region silhouettes (matching reference UI)
    const solvedHtml = [];
    const remainingHtml = [];
    for (let reg = 0; reg < n; reg++) {
      if (solvedByReg.has(reg)) {
        const faceId = solvedByReg.get(reg);
        solvedHtml.push(
          `<span class="tray-slot solved" data-reg="${reg}" title="Region solved">` +
            `${C.getCatSvg(faceId)}` +
            `<span class="tray-badge" style="background: var(--reg-${reg})"></span>` +
          `</span>`
        );
      } else {
        remainingHtml.push(
          `<span class="tray-slot" data-reg="${reg}" title="Cat remaining">` +
            `${C.getRegionSilhouetteSvg(reg)}` +
          `</span>`
        );
      }
    }

    catTrayEl.innerHTML = solvedHtml.join('') + remainingHtml.join('');
  }

  function renderBoardState() {
    const n = currentPuzzle.size;
    // Sync and heal catFaces invariant before rendering DOM
    const seenFaces = new Set();
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (board[r][c] !== 2) {
          catFaces[r][c] = null;
        } else {
          const curFace = catFaces[r][c];
          if (!curFace || seenFaces.has(curFace)) {
            assignCatFace(r, c, seenFaces);
          }
          seenFaces.add(catFaces[r][c]);
        }
      }
    }

    const evalRes = P.evaluateBoard(board, currentPuzzle.regions);

    catCounterEl.textContent = `${evalRes.catCount} / ${n}`;

    const cells = boardEl.children;
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      if (cell.classList.contains('mistake')) continue;
      const r = Number(cell.dataset.r);
      const c = Number(cell.dataset.c);
      const val = board[r][c];
      const faceId = val === 2 ? catFaces[r][c] : null;
      const markWrap = cell.firstElementChild;

      if (cell.dataset.val !== String(val) || (val === 2 && cell.dataset.catFace !== faceId)) {
        cell.dataset.val = String(val);
        if (val === 0) {
          delete cell.dataset.catFace;
          markWrap.innerHTML = '';
        } else if (val === 1) {
          delete cell.dataset.catFace;
          markWrap.innerHTML = `<span class="mark-x">${C.CHONKY_X_SVG}</span>`;
        } else if (val === 2) {
          cell.dataset.catFace = faceId;
          markWrap.innerHTML = C.getCatSvg(faceId);
        }
      }

      const isConflict = evalRes.conflicts.has(`${r},${c}`);
      cell.classList.toggle('conflict', isConflict);
    }

    renderCatTray();

    if (evalRes.isSolved && !hasWon) {
      handleWin();
    } else {
      persistCurrentProgress();
    }

    return evalRes;
  }

  // --- Win Flow ---
  function handleWin() {
    hasWon = true;
    stopTimer();
    sfxWin();
    triggerHaptic('win');
    launchConfetti();

    const diffLabel = P.DIFFICULTIES[currentPuzzle.difficulty].label;
    if (!currentPuzzle.isRandom) {
      const key = `${currentPuzzle.difficulty}-${currentPuzzle.level}`;
      if (Object.prototype.hasOwnProperty.call(progressStore.inProgress, key)) {
        delete progressStore.inProgress[key];
        saveProgressStore();
      }
      const prevBest = saved.solved[key];
      if (prevBest === undefined || elapsedSec < prevBest) {
        saved.solved[key] = elapsedSec;
        saveState();
      }
      winSubtitle.textContent = `${diffLabel} Level ${currentPuzzle.level} solved in ${formatTime(elapsedSec)}`;
      btnNextLevel.classList.remove('hidden');
    } else {
      if (progressStore.activeRandom !== null) {
        progressStore.activeRandom = null;
        saveProgressStore();
      }
      winSubtitle.textContent = `${diffLabel} random puzzle solved in ${formatTime(elapsedSec)}`;
      btnNextLevel.classList.add('hidden');
    }

    setTimeout(() => {
      openModal(modalWin);
    }, 450);
  }

  // --- Mistake & Game Over Flow ---
  function restartCurrentLevelFresh() {
    clearPendingAnimations();
    closeModal(modalGameOver);
    const key = getCurrentProgressKey();
    if (key && Object.prototype.hasOwnProperty.call(progressStore.inProgress, key)) {
      delete progressStore.inProgress[key];
      saveProgressStore();
    } else if (currentPuzzle && currentPuzzle.isRandom && progressStore.activeRandom !== null) {
      progressStore.activeRandom = null;
      saveProgressStore();
    }
    initBoardForCurrentPuzzle(null);
  }

  function handleGameOver() {
    isGameOver = true;
    stopTimer();
    if (gameOverSkull) {
      gameOverSkull.innerHTML = C.SKULL_CAT_SVG;
    }
    persistCurrentProgress();
    openModal(modalGameOver);
  }

  function triggerWrongCatPlacement(r, c) {
    const n = currentPuzzle.size;
    const idx = r * n + c;
    const cellEl = boardEl.children[idx];
    if (!cellEl || cellEl.classList.contains('mistake')) return;

    const prevLives = lives;
    lives = Math.max(0, lives - 1);
    renderLives(lives);
    sfxConflict();

    const used = collectUsedFaces(r, c);
    const seedHint = ((currentPuzzle.seed || 0) + r * n + c) >>> 0;
    const wrongFaceId = C.pickUnusedFaceId(used, seedHint);

    cellEl.classList.add('mistake');
    cellEl.dataset.val = 'mistake';
    const markWrap = cellEl.firstElementChild;
    markWrap.innerHTML =
      `<div class="mistake-wrap">` +
      `${C.getCatSvg(wrongFaceId)}` +
      `${C.RED_X_OVERLAY_SVG}` +
      `${C.SKULL_CAT_SVG}` +
      `</div>`;

    const justLostLastLife = prevLives > 0 && lives === 0;
    if (lives > 0) {
      showToast(`Wrong spot! ${lives} ${lives === 1 ? 'life' : 'lives'} left`, 2200);
    } else if (justLostLastLife) {
      isGameOver = true;
      stopTimer();
      showToast('The Kitties ran away!!!', 2400);
    } else {
      showToast('Wrong spot! Try another cell', 1800);
    }

    const t = setTimeout(() => {
      mistakeTimers.delete(t);
      if (!cellEl.isConnected) return;
      cellEl.classList.remove('mistake');
      delete cellEl.dataset.val;
      board[r][c] = 1;
      catFaces[r][c] = null;
      renderBoardState();
      if (justLostLastLife) {
        handleGameOver();
      }
    }, 900);
    mistakeTimers.add(t);
  }

  // --- Pointer / Touch Interaction ---
  function getCellFromPoint(clientX, clientY) {
    const el = document.elementFromPoint(clientX, clientY);
    if (!el) return null;
    const cell = el.closest('.cell');
    if (!cell || !boardEl.contains(cell)) return null;
    return { r: Number(cell.dataset.r), c: Number(cell.dataset.c), el: cell };
  }

  boardEl.addEventListener('pointerdown', (e) => {
    if (hasWon || isGameOver) return;
    if (e.button !== undefined && e.button !== 0) return;

    const hit = getCellFromPoint(e.clientX, e.clientY);
    if (!hit || hit.el.classList.contains('mistake')) return;

    e.preventDefault();
    startTimer();

    const startVal = board[hit.r][hit.c];
    pointerState = {
      active: true,
      pointerId: e.pointerId,
      startCell: hit,
      movedAcrossCells: false,
      dragMode: startVal === 1 ? 0 : startVal === 0 ? 1 : null,
      visited: new Set([`${hit.r},${hit.c}`]),
      snapshotBeforeDrag: makeSnapshot(),
    };

    if (boardEl.setPointerCapture) {
      try {
        boardEl.setPointerCapture(e.pointerId);
      } catch (_) {}
    }
  });

  boardEl.addEventListener('pointermove', (e) => {
    if (!pointerState.active || e.pointerId !== pointerState.pointerId) return;
    if (pointerState.dragMode === null) return;

    const hit = getCellFromPoint(e.clientX, e.clientY);
    if (!hit) return;

    const key = `${hit.r},${hit.c}`;
    if (pointerState.visited.has(key)) return;

    // First time entering a second cell -> commit start cell to dragMode too
    if (!pointerState.movedAcrossCells) {
      pointerState.movedAcrossCells = true;
      const sr = pointerState.startCell.r;
      const sc = pointerState.startCell.c;
      if (
        (pointerState.dragMode === 1 && board[sr][sc] === 0) ||
        (pointerState.dragMode === 0 && board[sr][sc] === 1)
      ) {
        board[sr][sc] = pointerState.dragMode;
      }
    }

    pointerState.visited.add(key);
    const curVal = board[hit.r][hit.c];
    if (pointerState.dragMode === 1 && curVal === 0) {
      board[hit.r][hit.c] = 1;
      sfxMarkX();
      renderBoardState();
    } else if (pointerState.dragMode === 0 && curVal === 1) {
      board[hit.r][hit.c] = 0;
      sfxClear();
      renderBoardState();
    }
  });

  function endPointer(e) {
    if (!pointerState.active || e.pointerId !== pointerState.pointerId) return;
    const ps = pointerState;
    pointerState.active = false;

    if (ps.movedAcrossCells) {
      pushUndo(ps.snapshotBeforeDrag);
      renderBoardState();
      return;
    }

    // Single tap cycle: 0 (empty) -> 1 (X) -> 2 (cat) -> 0 (empty)
    const { r, c } = ps.startCell;
    const prev = board[r][c];
    const next = (prev + 1) % 3;

    if (next === 2 && currentPuzzle.solution[r] !== c) {
      triggerWrongCatPlacement(r, c);
      return;
    }

    pushUndo(ps.snapshotBeforeDrag);
    board[r][c] = next;

    if (next === 2) {
      assignCatFace(r, c);
      if (saved.autoX) {
        applyAutoX(r, c);
      }
    } else {
      catFaces[r][c] = null;
    }

    const evalRes = renderBoardState();
    if (next === 1) {
      sfxMarkX();
    } else if (next === 2) {
      if (evalRes.conflicts.has(`${r},${c}`)) {
        sfxConflict();
      } else {
        sfxPlaceCat();
        if (!evalRes.isSolved) {
          triggerHaptic('cat');
        }
      }
    } else {
      sfxClear();
    }
  }

  boardEl.addEventListener('pointerup', endPointer);
  boardEl.addEventListener('pointercancel', endPointer);

  // --- Controls ---
  btnUndo.addEventListener('click', () => {
    if (undoStack.length === 0 || hasWon) return;
    restoreSnapshot(undoStack.pop());
    btnUndo.disabled = undoStack.length === 0;
    sfxClear();
    renderBoardState();
  });

  btnRestart.addEventListener('click', () => {
    const hasAnyMark = board.some((row) => row.some((v) => v !== 0));
    if (!hasAnyMark && lives === MAX_LIVES && mistakeTimers.size === 0) return;
    clearPendingAnimations();
    closeModal(modalGameOver);
    pushUndo(makeSnapshot());
    const n = currentPuzzle.size;
    board = Array.from({ length: n }, () => new Array(n).fill(0));
    catFaces = Array.from({ length: n }, () => new Array(n).fill(null));
    lives = MAX_LIVES;
    hasWon = false;
    isGameOver = false;
    renderLives();
    sfxClear();
    renderBoardState();
    showToast('Board cleared');
  });

  if (btnGameOverRestart) {
    btnGameOverRestart.addEventListener('click', () => {
      restartCurrentLevelFresh();
    });
  }

  btnHint.addEventListener('click', () => {
    if (hasWon) return;
    startTimer();
    const hint = P.getHint(board, currentPuzzle.regions, currentPuzzle.solution);
    if (!hint) return;

    pushUndo(makeSnapshot());
    const action = hint.action || hint.type;
    if (action === 'remove-cat') {
      board[hint.row][hint.col] = 1;
      catFaces[hint.row][hint.col] = null;
      sfxClear();
    } else if (action === 'place-cat') {
      board[hint.row][hint.col] = 2;
      assignCatFace(hint.row, hint.col);
      if (saved.autoX) applyAutoX(hint.row, hint.col);
      sfxPlaceCat();
    }

    renderBoardState();
    showToast(hint.message, 3000);

    // Flash the hinted cell
    const idx = hint.row * currentPuzzle.size + hint.col;
    const cellEl = boardEl.children[idx];
    if (cellEl) {
      cellEl.classList.remove('hint-flash');
      void cellEl.offsetWidth;
      cellEl.classList.add('hint-flash');
      setTimeout(() => cellEl.classList.remove('hint-flash'), 1900);
    }
  });

  btnRandom.addEventListener('click', () => {
    loadRandomPuzzle(currentPuzzle.difficulty);
  });

  diffTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const diffId = tab.dataset.diff;
      if (diffId === currentPuzzle.difficulty && !currentPuzzle.isRandom) return;
      const lvl = saved.levelByDiff[diffId] || 1;
      loadLevel(diffId, lvl);
    });
  });

  // Auto-X, Theme & Sound toggles
  function getEffectiveTheme() {
    if (saved.theme === 'dark' || saved.theme === 'light') return saved.theme;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  }

  function applyTheme() {
    const mode = getEffectiveTheme();
    document.documentElement.dataset.theme = mode;
    if (iconMoon && iconSun) {
      iconMoon.classList.toggle('hidden', mode === 'dark');
      iconSun.classList.toggle('hidden', mode !== 'dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', mode === 'dark' ? '#111014' : '#F5F0EB');
    }
  }

  function syncHeaderToggles() {
    btnAutoX.setAttribute('aria-pressed', String(saved.autoX));
    iconSoundOn.classList.toggle('hidden', !saved.sound);
    iconSoundOff.classList.toggle('hidden', saved.sound);
    applyTheme();
  }

  if (btnTheme) {
    btnTheme.addEventListener('click', () => {
      saved.theme = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
      if (saved.sound) sfxMarkX();
    });
  }

  btnAutoX.addEventListener('click', () => {
    saved.autoX = !saved.autoX;
    saveState();
    syncHeaderToggles();
    showToast(saved.autoX ? 'Auto-X enabled' : 'Auto-X disabled', 1600);
  });

  btnSound.addEventListener('click', () => {
    saved.sound = !saved.sound;
    saveState();
    syncHeaderToggles();
    if (saved.sound) sfxMarkX();
  });

  // --- Modals ---
  function openModal(el) {
    el.classList.remove('hidden');
  }

  function closeModal(el) {
    el.classList.add('hidden');
  }

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.close);
      if (target) closeModal(target);
    });
  });

  [modalLevels, modalHelp, modalWin].forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(backdrop);
    });
  });

  function openLevelsModal() {
    const diff = P.DIFFICULTIES[currentPuzzle.difficulty];
    levelsModalTitle.textContent = `${diff.label} Levels (${diff.size}×${diff.size})`;
    levelsGrid.innerHTML = '';
    levelsRanges.innerHTML = '';

    const activeLvl =
      !currentPuzzle.isRandom && currentPuzzle.level
        ? currentPuzzle.level
        : saved.levelByDiff[diff.id] || 1;

    if (diff.levels > 50) {
      levelsRanges.classList.remove('hidden');
      const chunkSize = 50;
      for (let start = 1; start <= diff.levels; start += chunkSize) {
        const end = Math.min(diff.levels, start + chunkSize - 1);
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'range-chip';
        chip.dataset.start = String(start);
        chip.dataset.end = String(end);
        chip.textContent = `${start}–${end}`;
        if (activeLvl >= start && activeLvl <= end) {
          chip.classList.add('active');
        }
        chip.addEventListener('click', () => {
          levelsRanges.querySelectorAll('.range-chip').forEach((c) => {
            c.classList.toggle('active', c === chip);
          });
          const targetTile = levelsGrid.querySelector(`.level-tile[data-level="${start}"]`);
          if (targetTile) {
            targetTile.scrollIntoView({ block: 'start', behavior: 'smooth' });
          }
        });
        levelsRanges.appendChild(chip);
      }
    } else {
      levelsRanges.classList.add('hidden');
    }

    let solvedCount = 0;
    for (let lvl = 1; lvl <= diff.levels; lvl++) {
      const key = `${diff.id}-${lvl}`;
      const bestTime = saved.solved[key];
      const isSolved = bestTime !== undefined;
      if (isSolved) solvedCount++;

      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'level-tile';
      tile.dataset.level = String(lvl);
      if (isSolved) tile.classList.add('solved');
      if (!currentPuzzle.isRandom && currentPuzzle.level === lvl) {
        tile.classList.add('current');
      }

      tile.innerHTML = `
        <span>${lvl}</span>
        ${isSolved ? `<span class="tile-time">${formatTime(bestTime)}</span>` : ''}
      `;

      tile.addEventListener('click', () => {
        closeModal(modalLevels);
        loadLevel(diff.id, lvl);
      });

      levelsGrid.appendChild(tile);
    }

    levelsProgress.textContent = `${solvedCount} of ${diff.levels} levels completed`;
    openModal(modalLevels);

    const currentTile = levelsGrid.querySelector('.level-tile.current');
    if (currentTile) {
      currentTile.scrollIntoView({ block: 'center' });
    }
  }

  btnLevels.addEventListener('click', openLevelsModal);
  levelBadge.addEventListener('click', openLevelsModal);
  btnHelp.addEventListener('click', () => openModal(modalHelp));

  btnNextLevel.addEventListener('click', () => {
    closeModal(modalWin);
    const diff = P.DIFFICULTIES[currentPuzzle.difficulty];
    const nextLvl = currentPuzzle.level < diff.levels ? currentPuzzle.level + 1 : 1;
    loadLevel(diff.id, nextLvl);
  });

  btnWinRandom.addEventListener('click', () => {
    closeModal(modalWin);
    loadRandomPuzzle(currentPuzzle.difficulty);
  });

  // --- Confetti ---
  function launchConfetti() {
    const ctx = confettiCanvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    confettiCanvas.width = window.innerWidth * dpr;
    confettiCanvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#E07A5F', '#F2CC8F', '#81B29A', '#A8DADC', '#CDB4DB', '#FFAFCC'];
    const pieces = Array.from({ length: 70 }, () => ({
      x: Math.random() * window.innerWidth,
      y: -20 - Math.random() * 120,
      w: 6 + Math.random() * 6,
      h: 4 + Math.random() * 5,
      vx: (Math.random() - 0.5) * 3.5,
      vy: 2.5 + Math.random() * 4.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    let frame = 0;
    function tick() {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      let alive = false;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        p.rot += p.vrot;
        if (p.y < window.innerHeight + 30) alive = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      frame++;
      if (alive && frame < 150) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    }
    requestAnimationFrame(tick);
  }

  // Flush elapsed timer & board state when iOS/browser hides the tab
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && hasAnyBoardMarks(board) && !hasWon) {
      persistCurrentProgress();
    }
  });

  // --- Boot ---
  syncHeaderToggles();
  if (
    progressStore.activeRandom &&
    typeof progressStore.activeRandom.difficulty === 'string' &&
    Object.prototype.hasOwnProperty.call(P.DIFFICULTIES, progressStore.activeRandom.difficulty)
  ) {
    loadRandomPuzzle(progressStore.activeRandom.difficulty, progressStore.activeRandom);
  } else {
    const initialDiff = saved.difficulty || 'normal';
    const initialLvl = (saved.levelByDiff && saved.levelByDiff[initialDiff]) || 1;
    loadLevel(initialDiff, initialLvl);
  }

  if (!saved.seenHelp) {
    saved.seenHelp = true;
    saveState();
    openModal(modalHelp);
  }

  // Register Service Worker for offline PWA playback + automatic freshness checks
  if (
    'serviceWorker' in navigator &&
    (location.protocol === 'https:' ||
      location.hostname === 'localhost' ||
      location.hostname === '127.0.0.1')
  ) {
    let hadController = Boolean(navigator.serviceWorker.controller);
    let reloadingForUpdate = false;

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) {
        hadController = true;
        return;
      }
      if (!reloadingForUpdate) {
        reloadingForUpdate = true;
        window.location.reload();
      }
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          reg.update().catch(() => {});
          document.addEventListener('visibilitychange', () => {
            if (!document.hidden) {
              reg.update().catch(() => {});
            }
          });
        })
        .catch(() => {});
    });
  }
})();
