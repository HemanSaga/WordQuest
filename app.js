// ============================================================
//  WORD LIST - Common English words for grid generation
// ============================================================

const WORD_LIST = [
  'APPLE', 'BANANA', 'ORANGE', 'GRAPE', 'MELON',
  'HEART', 'BRAIN', 'SMILE', 'LAUGH', 'DANCE',
  'WATER', 'PLANT', 'STONE', 'CLOUD', 'LIGHT',
  'MUSIC', 'PIANO', 'GUITAR', 'SONG', 'SOUND',
  'BOOK', 'PENCIL', 'PAPER', 'WRITE', 'READ',
  'HOUSE', 'DOOR', 'WINDOW', 'ROOM', 'WALL',
  'TREE', 'FLOWER', 'GRASS', 'LEAF', 'WIND',
  'HAPPY', 'SWEET', 'BRAVE', 'SMART', 'KIND',
  'JUMP', 'RUN', 'WALK', 'FLY', 'SWIM',
  'STAR', 'MOON', 'SUN', 'SKY', 'SEA',
];

// ============================================================
//  STATE
// ============================================================

let grid     = [];       // 2-D array of uppercase letters
let N        = 6;        // grid dimension
let running  = false;    // is animation in progress?
let stopFlag = false;    // set to true to cancel mid-search
let stepCount = 0;
let backCount = 0;
let startTime = 0;

// delay table: speed 1–5 → ms between animation frames
const DELAY_MS = { 1: 600, 2: 300, 3: 120, 4: 40, 5: 8 };

// 4 directions: horizontal and vertical only [row-delta, col-delta]
const DIRS = [
  [-1,0],  // up
  [0,1],   // right
  [1,0],   // down
  [0,-1],  // left
];


// ============================================================
//  DOM HELPERS
// ============================================================

const $ = id => document.getElementById(id);

function cellEl(r, c) {
  return document.querySelector(`[data-r="${r}"][data-c="${c}"]`);
}

function setClass(r, c, cls) {
  const el = cellEl(r, c);
  if (!el) return;
  // clear all state classes then apply the new one
  el.classList.remove('visiting','found','failed','start','word-highlight');
  if (cls) el.classList.add(cls);
}

function delay(ms) {
  return new Promise(res => setTimeout(res, ms));
}

function getSpeed() {
  return DELAY_MS[$('speedSlider').value] ?? 120;
}


// ============================================================
//  LOG
// ============================================================

function log(step, action, msg) {
  const body = $('logBody');
  const div  = document.createElement('div');
  div.className = 'log-entry';
  div.innerHTML =
    `<span class="log-step">#${String(step).padStart(3,'0')}</span>` +
    `<span class="log-action-${action}">[${action.toUpperCase()}]</span>` +
    `<span>${msg}</span>`;
  body.appendChild(div);
  body.scrollTop = body.scrollHeight;
}

function clearLog() {
  $('logBody').innerHTML = '';
}


// ============================================================
//  TOAST
// ============================================================

let toastTimer;
function showToast(msg, type = '') {
  const t = $('toast');
  t.textContent = msg;
  t.className   = `toast ${type} show`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = `toast ${type}`; }, 2800);
}


// ============================================================
//  RIPPLE on buttons
// ============================================================

function setupButtonRipple() {
  document.querySelectorAll('.btn').forEach(btn => {
    btn.addEventListener('click', e => {
      const r   = document.createElement('span');
      const rect = btn.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      r.className = 'ripple';
      r.style.cssText =
        `width:${size}px;height:${size}px;` +
        `left:${e.clientX - rect.left - size/2}px;` +
        `top:${e.clientY - rect.top  - size/2}px`;
      btn.appendChild(r);
      setTimeout(() => r.remove(), 600);
    });
  });
}


// ============================================================
//  SPEED SLIDER LABEL
// ============================================================

function setupSpeedSlider() {
  $('speedSlider').addEventListener('input', () => {
    $('speedVal').textContent = $('speedSlider').value + '×';
  });
}


// ============================================================
//  ALGORITHM CHIP UPDATE
// ============================================================

function setupAlgoSelect() {
  $('algoSelect').addEventListener('change', () => {
    const labels = {
      backtrack: 'Backtracking (DFS)',
      brute:     'Brute Force',
      dfs:       'DFS + visited set',
    };
    $('algoChip').textContent = labels[$('algoSelect').value];
  });
}


// ============================================================
//  GRID GENERATION
// ============================================================

function generateGrid() {
  if (running) return;

  N    = parseInt($('sizeSelect').value, 10);
  grid = [];

  const userWord = $('wordInput').value.toUpperCase().trim();

  // --- build empty grid with random letters ---
  for (let r = 0; r < N; r++) {
    grid[r] = [];
    for (let c = 0; c < N; c++) {
      grid[r][c] = randomLetter();
    }
  }

  // --- place proper English words in the grid ---
  // First, place 2-3 random English words from word list
  const numWords = Math.min(3, Math.floor(N / 3) + 1);
  const placedWords = [];
  
  for (let w = 0; w < numWords; w++) {
    const randomWord = WORD_LIST[Math.floor(Math.random() * WORD_LIST.length)];
    
    // Only place if word fits in grid
    if (randomWord.length <= N) {
      let placed = false;
      let attempts = 0;
      
      while (!placed && attempts < 10) {
        const isHorizontal = Math.random() > 0.5;
        if (isHorizontal) {
          // Place horizontally
          const row = Math.floor(Math.random() * N);
          const col = Math.floor(Math.random() * (N - randomWord.length + 1));
          let canPlace = true;
          
          // Check if placement conflicts with existing words
          for (let i = 0; i < randomWord.length; i++) {
            if (placedWords.some(pw => pw.r === row && pw.c === col + i)) {
              canPlace = false;
              break;
            }
          }
          
          if (canPlace) {
            for (let i = 0; i < randomWord.length; i++) {
              grid[row][col + i] = randomWord[i];
              placedWords.push({r: row, c: col + i, word: randomWord});
            }
            placed = true;
          }
        } else {
          // Place vertically
          const row = Math.floor(Math.random() * (N - randomWord.length + 1));
          const col = Math.floor(Math.random() * N);
          let canPlace = true;
          
          // Check if placement conflicts with existing words
          for (let i = 0; i < randomWord.length; i++) {
            if (placedWords.some(pw => pw.r === row + i && pw.c === col)) {
              canPlace = false;
              break;
            }
          }
          
          if (canPlace) {
            for (let i = 0; i < randomWord.length; i++) {
              grid[row + i][col] = randomWord[i];
              placedWords.push({r: row + i, c: col, word: randomWord});
            }
            placed = true;
          }
        }
        attempts++;
      }
    }
  }

  // --- also guarantee the user's word is hidden if provided ---
  if (userWord.length > 0 && userWord.length <= N) {
    const isHorizontal = Math.random() > 0.5;
    if (isHorizontal) {
      // Place horizontally
      const row = Math.floor(Math.random() * N);
      const col = Math.floor(Math.random() * (N - userWord.length + 1));
      for (let i = 0; i < userWord.length; i++) {
        grid[row][col + i] = userWord[i];
      }
    } else {
      // Place vertically
      const row = Math.floor(Math.random() * (N - userWord.length + 1));
      const col = Math.floor(Math.random() * N);
      for (let i = 0; i < userWord.length; i++) {
        grid[row + i][col] = userWord[i];
      }
    }
  }

  renderGrid();
  resetStats();
  clearLog();
  log(0, 'done', `${N}×${N} grid generated — word "${userWord}" hidden inside`);
  $('btnSearch').disabled = false;
  showToast('Grid ready — hit Search!', 'success');
}

function randomLetter() {
  return String.fromCharCode(65 + Math.floor(Math.random() * 26));
}


// ============================================================
//  RENDER GRID TO DOM
// ============================================================

function renderGrid() {
  const container = $('gridContainer');
  container.innerHTML = '';

  const sizeClass = N === 8 ? 'size-8' : N === 10 ? 'size-10' : '';

  const gridEl = document.createElement('div');
  gridEl.className = `ws-grid ${sizeClass}`;
  gridEl.style.gridTemplateColumns = `repeat(${N}, auto)`;

  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const cell   = document.createElement('div');
      cell.className = 'cell';
      cell.dataset.r = r;
      cell.dataset.c = c;
      cell.textContent = grid[r][c];
      gridEl.appendChild(cell);
    }
  }

  container.appendChild(gridEl);
  $('statSize').textContent = `${N}×${N}`;
}


// ============================================================
//  RESET
// ============================================================

function resetAll() {
  stopFlag = true;                   // cancel any running search
  setTimeout(() => {
    stopFlag = false;
    running  = false;
    if (grid.length) renderGrid();   // re-render clears cell colours
    resetStats();
    clearLog();
    setStatus('idle', 'idle');
    $('btnSearch').disabled   = (grid.length === 0);
    $('btnGenerate').disabled = false;
    $('btnSearch').disabled   = (grid.length === 0);
  }, 50);
}

function resetStats() {
  stepCount = 0; backCount = 0;
  $('statVisited').textContent = '—';
  $('statBacks').textContent   = '—';
  $('statTime').textContent    = '—';
  setStatus('idle', 'idle');
}

function setStatus(text, type) {
  const b = $('statusBadge');
  b.textContent = text;
  b.className   = `status-badge ${type}`;
}

function setButtons(searching) {
  running = searching;
  $('btnGenerate').disabled = searching;
  $('btnSearch').disabled   = searching;
  $('btnReset').disabled    = false;
}


// ============================================================
//  ENTRY POINT — route to chosen algorithm
// ============================================================

async function startSearch() {
  if (running) return;

  const word = $('wordInput').value.toUpperCase().trim();
  if (!word) { showToast('Enter a word first', 'error'); return; }
  if (!grid.length) { showToast('Generate a grid first', 'error'); return; }

  // reset visual state
  renderGrid();
  clearLog();
  stepCount = 0;
  backCount = 0;
  startTime = performance.now();
  setButtons(true);
  setStatus('running…', 'running');

  const algo = $('algoSelect').value;
  log(0, 'done', `Starting ${algo} search for "${word}"`);

  let found = false;

  if (algo === 'backtrack') found = await searchBacktrack(word);
  else if (algo === 'brute') found = await searchBrute(word);
  else if (algo === 'dfs')   found = await searchDFS(word);

  const elapsed = (performance.now() - startTime).toFixed(1);
  $('statTime').textContent    = elapsed;
  $('statVisited').textContent = stepCount;
  $('statBacks').textContent   = backCount;

  if (!stopFlag) {
    if (found) {
      setStatus('FOUND ✓', 'found');
      log(stepCount, 'done', `"${word}" found in ${elapsed}ms — ${stepCount} cells visited`);
      showToast(`"${word}" found!`, 'success');
    } else {
      setStatus('NOT FOUND', 'notfound');
      log(stepCount, 'back', `"${word}" NOT found — ${stepCount} cells checked`);
      showToast(`"${word}" not found`, 'error');
    }
  }

  setButtons(false);
  stopFlag = false;
}


// ============================================================
//  ALGORITHM 1 — BACKTRACKING (DFS)
//  Classic word-search backtrack: marks a cell as used (#),
//  explores all 8 neighbours, unmarks on return.
// ============================================================

async function searchBacktrack(word) {
  // Save original grid state
  const originalGrid = grid.map(row => [...row]);
  
  for (let r = 0; r < N && !stopFlag; r++) {
    for (let c = 0; c < N && !stopFlag; c++) {
      if (grid[r][c] === word[0]) {
        setClass(r, c, 'start');
        log(++stepCount, 'visit', `Start at (${r},${c}) — char "${word[0]}"`);
        const path = [];
        const found = await btDFS(r, c, word, 0, path);
        if (found) {
          await highlightPath(path);
          // Restore original grid after finding
          grid = originalGrid.map(row => [...row]);
          return true;
        }
        setClass(r, c, null);   // clear start marker
      }
    }
  }
  // Restore original grid
  grid = originalGrid.map(row => [...row]);
  return false;
}

async function btDFS(r, c, word, idx, path) {
  if (stopFlag) return false;

  // bounds + char match guard
  if (r < 0 || r >= N || c < 0 || c >= N) return false;
  if (grid[r][c] !== word[idx]) return false;

  // mark cell as currently visited in the path
  const saved = grid[r][c];
  grid[r][c]  = '#';          // "visited" marker
  path.push([r, c]);

  setClass(r, c, 'visiting');
  await delay(getSpeed());
  $('statVisited').textContent = ++stepCount;

  // base case — full word matched
  if (idx === word.length - 1) {
    setClass(r, c, 'found');
    log(stepCount, 'found', `Matched char "${saved}" at (${r},${c}) — word complete!`);
    return true;
  }

  log(stepCount, 'visit', `At (${r},${c}) matched "${saved}" [${idx+1}/${word.length}]`);

  // recurse into all 8 neighbours
  for (const [dr, dc] of DIRS) {
    if (stopFlag) break;
    const found = await btDFS(r+dr, c+dc, word, idx+1, path);
    if (found) return true;
  }

  // backtrack — unmark and restore
  grid[r][c] = saved;
  path.pop();
  setClass(r, c, 'failed');
  await delay(getSpeed() * 0.6);
  setClass(r, c, null);
  $('statBacks').textContent = ++backCount;
  log(stepCount, 'back', `Backtrack from (${r},${c})`);
  return false;
}


// ============================================================
//  ALGORITHM 2 — BRUTE FORCE
//  For each cell that matches word[0], scan all 8 directions
//  as a straight line — no recursion, no visited tracking.
// ============================================================

async function searchBrute(word) {
  for (let r = 0; r < N && !stopFlag; r++) {
    for (let c = 0; c < N && !stopFlag; c++) {
      setClass(r, c, 'visiting');
      await delay(getSpeed() * 0.4);
      $('statVisited').textContent = ++stepCount;

      if (grid[r][c] !== word[0]) {
        setClass(r, c, null);
        continue;
      }

      log(stepCount, 'visit', `Start at (${r},${c}) — char "${word[0]}"`);
      setClass(r, c, 'start');

      for (const [dr, dc] of DIRS) {
        if (stopFlag) break;
        const path = [];
        let match  = true;

        for (let k = 0; k < word.length; k++) {
          const nr = r + dr*k;
          const nc = c + dc*k;
          if (nr < 0 || nr >= N || nc < 0 || nc >= N || grid[nr][nc] !== word[k]) {
            match = false;
            // flash the failing cell
            if (nr >= 0 && nr < N && nc >= 0 && nc < N) {
              setClass(nr, nc, 'failed');
              await delay(getSpeed() * 0.3);
              setClass(nr, nc, null);
              $('statBacks').textContent = ++backCount;
            }
            break;
          }
          path.push([nr, nc]);
          setClass(nr, nc, 'visiting');
          await delay(getSpeed() * 0.5);
          $('statVisited').textContent = ++stepCount;
        }

        if (match) {
          log(stepCount, 'found', `Word found at (${r},${c}) dir (${dr},${dc})`);
          await highlightPath(path);
          return true;
        }

        // clear the path we just checked
        for (const [pr,pc] of path) setClass(pr, pc, null);
      }

      setClass(r, c, null);
    }
  }
  return false;
}


// ============================================================
//  ALGORITHM 3 — DFS WITH VISITED SET
//  DFS from each matching start cell; keeps a Set of visited
//  coords so we never re-enter a cell within one attempt.
// ============================================================

async function searchDFS(word) {
  for (let r = 0; r < N && !stopFlag; r++) {
    for (let c = 0; c < N && !stopFlag; c++) {
      if (grid[r][c] === word[0]) {
        setClass(r, c, 'start');
        log(++stepCount, 'visit', `DFS start at (${r},${c})`);
        const visited = new Set();
        const path    = [];
        const found   = await dfsDFS(r, c, word, 0, visited, path);
        if (found) {
          await highlightPath(path);
          return true;
        }
        setClass(r, c, null);
      }
    }
  }
  return false;
}

async function dfsDFS(r, c, word, idx, visited, path) {
  if (stopFlag) return false;
  if (r < 0 || r >= N || c < 0 || c >= N) return false;

  const key = `${r},${c}`;
  if (visited.has(key)) return false;
  if (grid[r][c] !== word[idx]) return false;

  visited.add(key);
  path.push([r, c]);

  setClass(r, c, 'visiting');
  await delay(getSpeed());
  $('statVisited').textContent = ++stepCount;

  if (idx === word.length - 1) {
    setClass(r, c, 'found');
    log(stepCount, 'found', `Matched "${grid[r][c]}" at (${r},${c}) — done!`);
    return true;
  }

  log(stepCount, 'visit', `At (${r},${c}) → "${grid[r][c]}" [${idx+1}/${word.length}]`);

  for (const [dr, dc] of DIRS) {
    if (stopFlag) break;
    const found = await dfsDFS(r+dr, c+dc, word, idx+1, visited, path);
    if (found) return true;
  }

  // no path from here — mark dead end
  visited.delete(key);
  path.pop();
  setClass(r, c, 'failed');
  await delay(getSpeed() * 0.5);
  setClass(r, c, null);
  $('statBacks').textContent = ++backCount;
  log(stepCount, 'back', `Dead end at (${r},${c}), backtrack`);
  return false;
}


// ============================================================
//  HIGHLIGHT FINAL PATH (green fill on solution cells)
// ============================================================

async function highlightPath(path) {
  for (const [r, c] of path) {
    setClass(r, c, 'word-highlight');
    await delay(40);
  }
}


// ============================================================
//  AUTO-GENERATE on load so the user sees something immediately
// ============================================================

window.addEventListener('DOMContentLoaded', () => {
  setupButtonRipple();
  setupSpeedSlider();
  setupAlgoSelect();
  generateGrid();
});
