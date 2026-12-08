/**
 * MauDoku Puzzle Engine
 * Generates guaranteed unique-solution cat-placement logic puzzles (Star Battle / Queens variant).
 *
 * Rules:
 *  - Place exactly 1 cat in each row, each column, and each colored region.
 *  - No two cats may touch orthogonally or diagonally.
 */
(function (root) {
  'use strict';

  const DIFFICULTIES = {
    normal: { id: 'normal', label: 'Normal', size: 6, levels: 30, seedBase: 10000 },
    hard: { id: 'hard', label: 'Hard', size: 7, levels: 300, seedBase: 20000 },
    ultra: { id: 'ultra', label: 'Ultra', size: 8, levels: 300, seedBase: 30000 },
    master: { id: 'master', label: 'Master', size: 9, levels: 300, seedBase: 40000 },
    grand: { id: 'grand', label: 'Grand', size: 10, levels: 300, seedBase: 50000 },
    legend: { id: 'legend', label: 'Legend', size: 11, levels: 300, seedBase: 60000 },
    mythic: { id: 'mythic', label: 'Mythic', size: 12, levels: 300, seedBase: 70000 },
    cosmic: { id: 'cosmic', label: 'Cosmic', size: 13, levels: 300, seedBase: 80000 },
  };

  // Seeded PRNG (Mulberry32)
  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /**
   * Generates a random valid non-attacking placement of N cats on an N x N grid.
   * Returns array `cols` where `cols[row] = col`.
   */
  function generateValidPlacement(n, rng) {
    const cols = new Array(n).fill(-1);
    const usedCol = new Array(n).fill(false);

    function backtrack(row) {
      if (row === n) return true;
      const candidates = [];
      for (let c = 0; c < n; c++) {
        if (usedCol[c]) continue;
        if (row > 0 && Math.abs(c - cols[row - 1]) <= 1) continue;
        candidates.push(c);
      }
      shuffle(candidates, rng);
      for (const c of candidates) {
        cols[row] = c;
        usedCol[c] = true;
        if (backtrack(row + 1)) return true;
        usedCol[c] = false;
        cols[row] = -1;
      }
      return false;
    }

    backtrack(0);
    return cols;
  }

  /**
   * Partitions the N x N grid into N contiguous regions, each containing one cat from `solutionCols`.
   */
  function growRegions(n, solutionCols, rng) {
    const grid = Array.from({ length: n }, () => new Array(n).fill(-1));
    const regionCells = Array.from({ length: n }, () => []);
    const frontiers = Array.from({ length: n }, () => []);

    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];

    // Seed each region with its cat cell
    for (let r = 0; r < n; r++) {
      const c = solutionCols[r];
      grid[r][c] = r;
      regionCells[r].push([r, c]);
    }

    function addNeighborsToFrontier(reg, r, c) {
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < n && nc >= 0 && nc < n && grid[nr][nc] === -1) {
          frontiers[reg].push([nr, nc]);
        }
      }
    }

    for (let r = 0; r < n; r++) {
      addNeighborsToFrontier(r, r, solutionCols[r]);
    }

    let remaining = n * n - n;

    // Assign random target weights to create varied, organic region sizes
    const weights = Array.from({ length: n }, () => 0.4 + rng() * 1.4);

    while (remaining > 0) {
      // Collect regions with valid unassigned frontier cells
      const active = [];
      let totalWeight = 0;
      for (let reg = 0; reg < n; reg++) {
        // Prune already-assigned cells from frontier
        const f = frontiers[reg];
        let writeIdx = 0;
        for (let i = 0; i < f.length; i++) {
          const [fr, fc] = f[i];
          if (grid[fr][fc] === -1) {
            f[writeIdx++] = f[i];
          }
        }
        f.length = writeIdx;
        if (f.length > 0) {
          // Slightly favor smaller regions to avoid extreme 1-cell degeneracy while keeping variety
          const w = weights[reg] / (1 + regionCells[reg].length * 0.25);
          active.push({ reg, w });
          totalWeight += w;
        }
      }

      if (active.length === 0) break;

      let pick = rng() * totalWeight;
      let chosenReg = active[0].reg;
      for (const item of active) {
        pick -= item.w;
        if (pick <= 0) {
          chosenReg = item.reg;
          break;
        }
      }

      const f = frontiers[chosenReg];
      const idx = Math.floor(rng() * f.length);
      const [nr, nc] = f[idx];
      f.splice(idx, 1);

      if (grid[nr][nc] === -1) {
        grid[nr][nc] = chosenReg;
        regionCells[chosenReg].push([nr, nc]);
        addNeighborsToFrontier(chosenReg, nr, nc);
        remaining--;
      }
    }

    return grid;
  }

  /**
   * Exact solver using bitmask MRV (Minimum Remaining Values) over regions.
   * Stops once `maxSolutions` are found.
   * Returns array of solutions, where each solution is an array `cols[row] = col`.
   */
  function solvePuzzle(regions, maxSolutions = 2) {
    const n = regions.length;
    const regR = Array.from({ length: n }, () => []);
    const regC = Array.from({ length: n }, () => []);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const reg = regions[r][c];
        regR[reg].push(r);
        regC[reg].push(c);
      }
    }

    const regLen = regR.map((a) => a.length);
    let rowMask = 0;
    let colMask = 0;
    let regMask = 0;
    const placedColByRow = new Int8Array(n).fill(-1);
    const solutions = [];

    function backtrack(placedCount) {
      if (solutions.length >= maxSolutions) return;
      if (placedCount === n) {
        solutions.push(Array.from(placedColByRow));
        return;
      }

      // MRV: pick unplaced region with fewest valid cells (zero-allocation scan)
      let bestReg = -1;
      let bestCount = 9999;

      for (let reg = 0; reg < n; reg++) {
        if ((regMask & (1 << reg)) !== 0) continue;
        const rs = regR[reg];
        const cs = regC[reg];
        const len = regLen[reg];
        let cnt = 0;
        for (let i = 0; i < len; i++) {
          const r = rs[i];
          if ((rowMask & (1 << r)) !== 0) continue;
          const c = cs[i];
          if ((colMask & (1 << c)) !== 0) continue;
          if (r > 0) {
            const pc = placedColByRow[r - 1];
            if (pc !== -1 && (pc - c <= 1 && c - pc <= 1)) continue;
          }
          if (r < n - 1) {
            const nc = placedColByRow[r + 1];
            if (nc !== -1 && (nc - c <= 1 && c - nc <= 1)) continue;
          }
          cnt++;
          if (cnt >= bestCount) break;
        }
        if (cnt === 0) return; // Dead end
        if (cnt < bestCount) {
          bestCount = cnt;
          bestReg = reg;
          if (bestCount === 1) break;
        }
      }

      regMask |= 1 << bestReg;
      const rs = regR[bestReg];
      const cs = regC[bestReg];
      const len = regLen[bestReg];

      for (let i = 0; i < len; i++) {
        const r = rs[i];
        if ((rowMask & (1 << r)) !== 0) continue;
        const c = cs[i];
        if ((colMask & (1 << c)) !== 0) continue;
        if (r > 0) {
          const pc = placedColByRow[r - 1];
          if (pc !== -1 && (pc - c <= 1 && c - pc <= 1)) continue;
        }
        if (r < n - 1) {
          const nc = placedColByRow[r + 1];
          if (nc !== -1 && (nc - c <= 1 && c - nc <= 1)) continue;
        }

        rowMask |= 1 << r;
        colMask |= 1 << c;
        placedColByRow[r] = c;

        backtrack(placedCount + 1);

        placedColByRow[r] = -1;
        colMask &= ~(1 << c);
        rowMask &= ~(1 << r);

        if (solutions.length >= maxSolutions) break;
      }

      regMask &= ~(1 << bestReg);
    }

    backtrack(0);
    return solutions;
  }

  /**
   * Checks whether all cells of region `targetReg` remain 4-connected
   * if cell `(skipR, skipC)` is removed from it.
   */
  function staysConnectedWithout(regions, targetReg, skipR, skipC) {
    const n = regions.length;
    const cells = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (regions[r][c] === targetReg && !(r === skipR && c === skipC)) {
          cells.push([r, c]);
        }
      }
    }
    if (cells.length === 0) return false;
    if (cells.length === 1) return true;

    const visited = new Set();
    const queue = [cells[0]];
    visited.add(`${cells[0][0]},${cells[0][1]}`);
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
        if (
          nr >= 0 &&
          nr < n &&
          nc >= 0 &&
          nc < n &&
          regions[nr][nc] === targetReg &&
          !(nr === skipR && nc === skipC)
        ) {
          const key = `${nr},${nc}`;
          if (!visited.has(key)) {
            visited.add(key);
            queue.push([nr, nc]);
          }
        }
      }
    }

    return visited.size === cells.length;
  }

  /**
   * Generates a guaranteed unique-solution puzzle for size `n` using `seed`.
   * Uses organic region growth + targeted boundary refinement to eliminate
   * alternate solutions quickly while keeping every region 4-connected.
   */
  function generatePuzzle(n, seed) {
    const rng = createRng(seed);
    const dirs = [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ];
    let attempts = 0;
    const maxAttempts = 200;

    while (attempts < maxAttempts) {
      attempts++;
      const solutionCols = generateValidPlacement(n, rng);
      const regions = growRegions(n, solutionCols, rng);

      // Iteratively eliminate alternate solutions by nudging region boundaries
      const maxRefine = n <= 9 ? 60 : n * 35;
      const maxSingletons = n <= 9 ? 1 : Math.floor(n / 4);
      for (let refine = 0; refine < maxRefine; refine++) {
        const solutions = solvePuzzle(regions, 2);
        if (solutions.length === 1) {
          // Verify region sizes aren't overly trivial (too many 1-cell regions)
          const sizes = new Array(n).fill(0);
          for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
              sizes[regions[r][c]]++;
            }
          }
          const singletons = sizes.filter((s) => s === 1).length;
          if (singletons > maxSingletons && attempts < maxAttempts - 20) {
            break; // Try another board for richer puzzle shapes
          }

          // Permute region color indices randomly for visual variety
          const colorPerm = shuffle(
            Array.from({ length: n }, (_, i) => i),
            rng
          );
          const remapped = regions.map((row) => row.map((reg) => colorPerm[reg]));

          return {
            size: n,
            seed,
            regions: remapped,
            solution: solutions[0], // solution[row] = col
            attempts,
          };
        }

        if (solutions.length < 2) break;

        // Pick the alternate solution that differs from our seeded solution
        const alt =
          solutions[0].every((c, r) => c === solutionCols[r]) ? solutions[1] : solutions[0];

        // Collect candidate cells from `alt` that are NOT in `solutionCols`
        const diffCells = [];
        for (let r = 0; r < n; r++) {
          const c = alt[r];
          if (solutionCols[r] !== c) {
            diffCells.push([r, c]);
          }
        }
        shuffle(diffCells, rng);

        let tweaked = false;
        for (const [r, c] of diffCells) {
          const oldReg = regions[r][c];
          // Find neighboring regions that differ from oldReg
          const neighborRegs = [];
          for (const [dr, dc] of dirs) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
              const nReg = regions[nr][nc];
              if (nReg !== oldReg && !neighborRegs.includes(nReg)) {
                neighborRegs.push(nReg);
              }
            }
          }
          if (neighborRegs.length === 0) continue;
          if (!staysConnectedWithout(regions, oldReg, r, c)) continue;

          shuffle(neighborRegs, rng);
          regions[r][c] = neighborRegs[0];
          tweaked = true;
          break;
        }

        if (!tweaked && n >= 10) {
          // Fallback for larger boards: nudge any non-solution boundary cell belonging to a region in diffCells
          const targetRegs = new Set(diffCells.map(([r, c]) => regions[r][c]));
          const candidates = [];
          for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
              if (solutionCols[r] === c) continue;
              const reg = regions[r][c];
              if (!targetRegs.has(reg)) continue;
              for (const [dr, dc] of dirs) {
                const nr = r + dr;
                const nc = c + dc;
                if (nr >= 0 && nr < n && nc >= 0 && nc < n && regions[nr][nc] !== reg) {
                  candidates.push([r, c, regions[nr][nc]]);
                  break;
                }
              }
            }
          }
          shuffle(candidates, rng);
          for (const [r, c, nReg] of candidates) {
            if (staysConnectedWithout(regions, regions[r][c], r, c)) {
              regions[r][c] = nReg;
              tweaked = true;
              break;
            }
          }
        }

        if (!tweaked) break;
      }
    }

    throw new Error(`Failed to generate unique ${n}x${n} puzzle for seed ${seed}`);
  }

  /**
   * Generates a deterministic numbered level for a given difficulty.
   */
  function getLevelPuzzle(difficultyId, levelNumber) {
    if (!Object.prototype.hasOwnProperty.call(DIFFICULTIES, difficultyId)) {
      throw new Error(`Unknown difficulty: ${difficultyId}`);
    }
    const diff = DIFFICULTIES[difficultyId];
    if (!Number.isInteger(levelNumber) || levelNumber < 1 || levelNumber > diff.levels) {
      throw new RangeError(
        `Invalid level ${levelNumber} for ${difficultyId} (expected 1..${diff.levels})`
      );
    }
    const seed = diff.seedBase + levelNumber * 97 + diff.size * 7919;
    const puzzle = generatePuzzle(diff.size, seed);
    return {
      ...puzzle,
      difficulty: diff.id,
      level: levelNumber,
    };
  }

  /**
   * Validates the current board state (0 = empty, 1 = X, 2 = cat).
   * Returns { conflicts: Set<"r,c">, catCount, isComplete, isSolved }.
   */
  function evaluateBoard(board, regions) {
    const n = regions.length;
    const cats = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (board[r][c] === 2) {
          cats.push([r, c]);
        }
      }
    }

    const conflicts = new Set();

    for (let i = 0; i < cats.length; i++) {
      const [r1, c1] = cats[i];
      const reg1 = regions[r1][c1];
      for (let j = i + 1; j < cats.length; j++) {
        const [r2, c2] = cats[j];
        const reg2 = regions[r2][c2];

        const sameRow = r1 === r2;
        const sameCol = c1 === c2;
        const sameReg = reg1 === reg2;
        const touching = Math.abs(r1 - r2) <= 1 && Math.abs(c1 - c2) <= 1;

        if (sameRow || sameCol || sameReg || touching) {
          conflicts.add(`${r1},${c1}`);
          conflicts.add(`${r2},${c2}`);
        }
      }
    }

    const isComplete = cats.length === n;
    const isSolved = isComplete && conflicts.size === 0;

    return {
      conflicts,
      catCount: cats.length,
      isComplete,
      isSolved,
    };
  }

  /**
   * Computes a helpful hint for the player:
   *  1. If any placed cat is wrong (not in the unique solution), point it out.
   *  2. If any solution cat cell is mistakenly marked with X, point it out.
   *  3. Otherwise, reveal one unplaced cat cell from the unique solution.
   */
  function getHint(board, regions, solution) {
    const n = regions.length;

    // 1. Check for misplaced cats
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (board[r][c] === 2 && solution[r] !== c) {
          return {
            type: 'remove-cat',
            row: r,
            col: c,
            message: 'This cat is in the wrong spot — try removing it!',
          };
        }
      }
    }

    // 2. Check for solution cells marked with X
    for (let r = 0; r < n; r++) {
      const c = solution[r];
      if (board[r][c] === 1) {
        return {
          type: 'place-cat',
          row: r,
          col: c,
          message: 'A cat actually belongs in this cell marked with X!',
        };
      }
    }

    // 3. Find an unplaced cat (prefer smallest remaining region)
    const regSizes = new Array(n).fill(0);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        regSizes[regions[r][c]]++;
      }
    }

    let best = null;
    for (let r = 0; r < n; r++) {
      const c = solution[r];
      if (board[r][c] !== 2) {
        const size = regSizes[regions[r][c]];
        if (!best || size < best.size) {
          best = { row: r, col: c, size };
        }
      }
    }

    if (best) {
      return {
        type: 'place-cat',
        row: best.row,
        col: best.col,
        message: 'Here is a cat placement to help you move forward!',
      };
    }

    return null;
  }

  const api = {
    DIFFICULTIES,
    generatePuzzle,
    getLevelPuzzle,
    solvePuzzle,
    evaluateBoard,
    getHint,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    root.MauDokuPuzzle = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
