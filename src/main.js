const ROWS = 6;
const COLS = 7;
const HUMAN = 1;
const AI = 2;
const EMPTY = 0;
const STORAGE_KEY = "fourforge-arena-v1";

const state = {
  board: emptyBoard(),
  current: HUMAN,
  mode: "ai",
  difficulty: "pro",
  status: "playing",
  winner: 0,
  winCells: [],
  moveLog: [],
  hintCol: null,
  coach: [],
  roomId: null,
  roomSide: HUMAN,
  online: false,
  socket: null,
  roomPlayers: 0,
  settings: {
    theme: "dark",
    skin: "classic",
    playerName: "Player",
    city: "Almaty",
    pro: false
  },
  stats: {
    games: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    streak: 0,
    xp: 120,
    puzzlesSolved: 0,
    coachScore: 72
  },
  history: [],
  leaderboard: seedLeaderboard(),
  channel: null,
  roomEvents: ["Lobby ready. Run the local server, share a room link, and play through WebSockets."],
  activePuzzle: null,
  lesson: "Center control"
};

load();
initFromUrl();
render();

function emptyBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
}

function seedLeaderboard() {
  return [
    { name: "Aruzhan", city: "Almaty", rating: 1840, wins: 42 },
    { name: "Dias", city: "Astana", rating: 1715, wins: 36 },
    { name: "Miras", city: "Shymkent", rating: 1660, wins: 31 },
    { name: "Dana", city: "Almaty", rating: 1590, wins: 28 }
  ];
}

function load() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return;
  try {
    const saved = JSON.parse(raw);
    Object.assign(state.settings, saved.settings || {});
    Object.assign(state.stats, saved.stats || {});
    state.history = saved.history || [];
    state.leaderboard = saved.leaderboard || state.leaderboard;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({
    settings: state.settings,
    stats: state.stats,
    history: state.history,
    leaderboard: state.leaderboard
  }));
}

function initFromUrl() {
  const params = new URLSearchParams(location.search);
  const room = params.get("room");
  if (room) joinRoom(room);
}

function render() {
  document.documentElement.dataset.theme = state.settings.theme;
  document.documentElement.dataset.skin = state.settings.skin;
  const app = document.querySelector("#app");
  app.innerHTML = `
    <main class="shell">
      <section class="topbar">
        <div>
          <p class="eyebrow">FourForge Arena</p>
          <h1>Fast duels with an AI coach after every match</h1>
        </div>
        <div class="top-actions">
          <button class="icon-button" data-action="theme" title="Toggle theme">${state.settings.theme === "dark" ? "☀" : "☾"}</button>
          <button class="primary" data-action="pro">${state.settings.pro ? "Pro Active" : "Upgrade Pro"}</button>
        </div>
      </section>

      <section class="feature-strip">
        <article>
          <span>Live</span>
          <strong>${state.roomId ? `Room ${escapeHtml(state.roomId)}` : "Instant lobby"}</strong>
          <small>Shareable duel links with realtime tab sync</small>
        </article>
        <article>
          <span>Coach</span>
          <strong>${state.stats.coachScore}/100</strong>
          <small>Threats, forks, missed blocks, and next lesson</small>
        </article>
        <article>
          <span>Market</span>
          <strong>${state.settings.pro ? "Founder Pro" : "$4.99 Pro"}</strong>
          <small>Premium skins, deeper analysis, city seasons</small>
        </article>
      </section>

      <section class="layout">
        <aside class="panel player-panel">
          <div class="profile">
            <div class="avatar">${initials(state.settings.playerName)}</div>
            <div>
              <label class="label" for="playerName">Player</label>
              <input id="playerName" value="${escapeHtml(state.settings.playerName)}" maxlength="16" />
            </div>
          </div>
          <label class="label" for="city">City leaderboard</label>
          <select id="city">
            ${["Almaty", "Astana", "Shymkent", "Aktobe", "Karaganda"].map(city => `<option ${city === state.settings.city ? "selected" : ""}>${city}</option>`).join("")}
          </select>
          <div class="stats-grid">
            <div><strong>${state.stats.wins}</strong><span>Wins</span></div>
            <div><strong>${state.stats.streak}</strong><span>Streak</span></div>
            <div><strong>${rating()}</strong><span>Rating</span></div>
            <div><strong>${state.stats.xp}</strong><span>XP</span></div>
          </div>
          <div class="coach-meter">
            <div>
              <span>Coach score</span>
              <strong>${state.stats.coachScore}</strong>
            </div>
            <progress max="100" value="${state.stats.coachScore}"></progress>
          </div>
          <div class="mode-stack">
            <button class="${state.mode === "ai" ? "selected" : ""}" data-mode="ai">AI Arena</button>
            <button class="${state.mode === "local" ? "selected" : ""}" data-mode="local">Same Screen</button>
            <button class="${state.mode === "room" ? "selected" : ""}" data-mode="room">Duel Link</button>
          </div>
          <label class="label" for="difficulty">AI difficulty</label>
          <select id="difficulty">
            ${[
              ["rookie", "Rookie"],
              ["sharp", "Sharp"],
              ["pro", "Pro"],
              ["grandmaster", "Grandmaster"]
            ].map(([value, label]) => `<option value="${value}" ${value === state.difficulty ? "selected" : ""}>${label}</option>`).join("")}
          </select>
        </aside>

        <section class="game-zone">
          <div class="match-header">
            <div>
              <p class="label">Current match</p>
              <h2>${statusText()}</h2>
            </div>
            <div class="match-actions">
              <button data-action="hint">Best move</button>
              <button data-action="reset">New game</button>
            </div>
          </div>
          <div class="board-wrap">
            <div class="column-guides">
              ${Array.from({ length: COLS }, (_, col) => `<button class="drop ${state.hintCol === col ? "hint" : ""}" data-col="${col}">${col + 1}</button>`).join("")}
            </div>
            <div class="board" role="grid" aria-label="Connect Four board">
              ${state.board.map((row, r) => row.map((cell, c) => cellMarkup(cell, r, c)).join("")).join("")}
            </div>
          </div>
          <div class="timeline">
            ${state.moveLog.slice(-14).map((move, i) => `<span>${move.player === HUMAN ? "Y" : "R"}${move.col + 1}</span>`).join("") || "<span>No moves yet</span>"}
          </div>
          <div class="arena-tools">
            <button data-action="daily">Daily puzzle</button>
            <button data-action="replay">Replay last</button>
            <button data-action="export">Export PGN</button>
          </div>
        </section>

        <aside class="panel insight-panel">
          <div class="tabs">
            <button class="active">Coach</button>
            <button data-action="room">Room</button>
          </div>
          <div class="coach-list">
            ${coachMarkup()}
          </div>
          <div class="room-card">
            <div class="section-title">
              <h3>Live lobby</h3>
              <span>${state.online ? "Connected" : "Offline-ready"}</span>
            </div>
            ${roomMarkup()}
          </div>
          <div class="shop-card">
            <div class="section-title">
              <h3>Pro shop</h3>
              <span>${state.settings.pro ? "Unlocked" : "Preview"}</span>
            </div>
            ${shopMarkup()}
          </div>
          <div class="puzzle-card">
            <div class="section-title">
              <h3>Daily tactic</h3>
              <span>${state.stats.puzzlesSolved} solved</span>
            </div>
            ${puzzleMarkup()}
          </div>
          <div class="leaderboard">
            <div class="section-title">
              <h3>${escapeHtml(state.settings.city)} leaderboard</h3>
              <span>Local demo</span>
            </div>
            ${leaderboardMarkup()}
          </div>
          <div class="history">
            <div class="section-title">
              <h3>Match history</h3>
              <span>${state.history.length} saved</span>
            </div>
            ${historyMarkup()}
          </div>
        </aside>
      </section>
    </main>
    <div id="toast" class="toast" hidden></div>
  `;
  bindEvents();
}

function bindEvents() {
  document.querySelectorAll("[data-col]").forEach(btn => btn.addEventListener("click", () => playMove(Number(btn.dataset.col))));
  document.querySelectorAll("[data-action='reset']").forEach(btn => btn.addEventListener("click", requestNewGame));
  document.querySelectorAll("[data-action='hint']").forEach(btn => btn.addEventListener("click", showHint));
  document.querySelectorAll("[data-action='theme']").forEach(btn => btn.addEventListener("click", toggleTheme));
  document.querySelectorAll("[data-action='pro']").forEach(btn => btn.addEventListener("click", showPro));
  document.querySelectorAll("[data-action='room']").forEach(btn => btn.addEventListener("click", createRoom));
  document.querySelectorAll("[data-action='daily']").forEach(btn => btn.addEventListener("click", startDailyPuzzle));
  document.querySelectorAll("[data-action='replay']").forEach(btn => btn.addEventListener("click", replayLastGame));
  document.querySelectorAll("[data-action='export']").forEach(btn => btn.addEventListener("click", exportGame));
  document.querySelectorAll("[data-skin-choice]").forEach(btn => btn.addEventListener("click", () => setSkin(btn.dataset.skinChoice)));
  document.querySelectorAll("[data-mode]").forEach(btn => btn.addEventListener("click", () => setMode(btn.dataset.mode)));
  document.querySelector("#difficulty").addEventListener("change", event => {
    state.difficulty = event.target.value;
    state.coach.unshift(`AI difficulty changed to ${event.target.selectedOptions[0].text}.`);
    render();
  });
  document.querySelector("#playerName").addEventListener("change", event => {
    state.settings.playerName = event.target.value.trim() || "Player";
    save();
    render();
  });
  document.querySelector("#city").addEventListener("change", event => {
    state.settings.city = event.target.value;
    save();
    render();
  });
}

function cellMarkup(cell, r, c) {
  const win = state.winCells.some(([wr, wc]) => wr === r && wc === c);
  const cls = ["cell", cell === HUMAN ? "yellow" : "", cell === AI ? "red" : "", win ? "win" : ""].filter(Boolean).join(" ");
  return `<button class="${cls}" data-col="${c}" aria-label="row ${r + 1} column ${c + 1}"></button>`;
}

function statusText() {
  if (state.status === "won") return `${playerLabel(state.winner)} wins`;
  if (state.status === "draw") return "Draw. Clean board, sharp minds.";
  if (state.mode === "room" && !state.online) return "Connect WebSocket room first";
  if (state.mode === "room") return state.current === state.roomSide ? "Your move in room" : "Waiting for rival";
  return `${playerLabel(state.current)} to move`;
}

function playerLabel(player) {
  if (player === HUMAN) return state.settings.playerName || "Yellow";
  return state.mode === "ai" ? "Forge AI" : "Red";
}

function playMove(col, remote = false) {
  if (state.status !== "playing") return;
  if (state.mode === "room" && !state.online) {
    toast("Start the local server first: npm run dev");
    return;
  }
  if (state.mode === "room" && !remote && state.current !== state.roomSide) {
    toast("Wait for the other side.");
    return;
  }
  const row = dropRow(state.board, col);
  if (row < 0) {
    toast("Column is full.");
    return;
  }
  const player = state.current;
  const before = cloneBoard(state.board);
  const coachBefore = positionInsight(before, player);
  state.board[row][col] = player;
  state.moveLog.push({ player, row, col, before, coachBefore });
  state.hintCol = null;
  if (state.activePuzzle) resolvePuzzleMove(col);
  updateGameStatus(player);
  if (state.mode === "room" && !remote) broadcastMove(col);
  if (state.status === "playing") state.current = other(player);
  if (state.status !== "playing") finishMatch();
  render();
  if (state.mode === "ai" && state.status === "playing" && state.current === AI) {
    setTimeout(aiTurn, 420);
  }
}

function aiTurn() {
  if (state.status !== "playing" || state.current !== AI) return;
  const col = chooseAiMove();
  playMove(col);
}

function chooseAiMove() {
  const valid = validMoves(state.board);
  if (state.difficulty === "rookie") return valid[Math.floor(Math.random() * valid.length)];
  const immediate = findWinningMove(state.board, AI);
  if (immediate !== null) return immediate;
  const block = findWinningMove(state.board, HUMAN);
  if (block !== null) return block;
  if (state.difficulty === "sharp") return weightedCenter(valid);
  const depth = state.difficulty === "grandmaster" ? 5 : 4;
  return minimaxRoot(state.board, depth, AI);
}

function showHint() {
  if (state.status !== "playing") return;
  const immediate = findWinningMove(state.board, state.current);
  const block = findWinningMove(state.board, other(state.current));
  state.hintCol = immediate ?? block ?? minimaxRoot(state.board, 4, state.current);
  state.coach.unshift(coachHint(state.hintCol, immediate !== null, block !== null));
  render();
}

function coachHint(col, winning, blocking) {
  if (winning) return `Coach: play column ${col + 1}. It finishes a four-in-a-row immediately.`;
  if (blocking) return `Coach: column ${col + 1} blocks an urgent threat before it becomes a loss.`;
  return `Coach: column ${col + 1} improves center control and creates stronger follow-up lines.`;
}

function updateGameStatus(player) {
  const result = getWinner(state.board, player);
  if (result) {
    state.status = "won";
    state.winner = player;
    state.winCells = result;
    state.coach = analyzeMatch(player);
    return;
  }
  if (validMoves(state.board).length === 0) state.status = "draw";
}

function finishMatch() {
  const won = state.winner === HUMAN;
  const lost = state.winner === AI && state.mode === "ai";
  state.stats.games += 1;
  if (state.status === "draw") state.stats.draws += 1;
  const delta = coachScoreDelta();
  state.stats.coachScore = clamp(state.stats.coachScore + delta, 35, 100);
  if (won) {
    state.stats.wins += 1;
    state.stats.streak += 1;
    state.stats.xp += 45 + Math.max(delta, 0);
  } else if (lost) {
    state.stats.losses += 1;
    state.stats.streak = 0;
    state.stats.xp += 12;
  } else if (state.status === "draw") {
    state.stats.xp += 20;
  }
  state.history.unshift({
    at: new Date().toLocaleString(),
    mode: state.mode,
    difficulty: state.difficulty,
    result: state.status === "draw" ? "Draw" : `${playerLabel(state.winner)} won`,
    moves: state.moveLog.length,
    coachScore: state.stats.coachScore,
    export: gameNotation()
  });
  state.history = state.history.slice(0, 12);
  upsertLeaderboard(won);
  save();
}

function analyzeMatch(winner) {
  const notes = [];
  const last = state.moveLog.at(-1);
  if (last) notes.push(`Finish: column ${last.col + 1} completed the winning line.`);
  const accuracy = moveAccuracy();
  notes.push(`Coach score: ${accuracy}% move quality. Lesson focus: ${state.lesson}.`);
  const missed = state.moveLog.find(move => {
    if (move.player !== HUMAN) return false;
    const threat = findWinningMove(move.before, AI);
    return threat !== null && move.col !== threat;
  });
  if (missed) notes.push(`Coach: on move ${state.moveLog.indexOf(missed) + 1}, column ${findWinningMove(missed.before, AI) + 1} needed attention. That was an open rival threat.`);
  const fork = state.moveLog.find(move => move.player === winner && countThreatsAfter(move.before, move.col, winner) >= 2);
  if (fork) notes.push(`Tactic: column ${fork.col + 1} created a fork, forcing the opponent to defend more than one line.`);
  const weakSide = edgeMoves(HUMAN) > centerMoves(HUMAN);
  if (weakSide) notes.push("Pattern: you spent more moves on the edge than the center. Start from columns 3, 4, or 5 for stronger threats.");
  if (!notes.length) notes.push("Coach: clean game. You kept the center contested and avoided easy vertical threats.");
  return notes.slice(0, 5);
}

function countThreatsAfter(board, col, player) {
  const copy = cloneBoard(board);
  const row = dropRow(copy, col);
  if (row < 0) return 0;
  copy[row][col] = player;
  return validMoves(copy).filter(move => {
    const next = cloneBoard(copy);
    next[dropRow(next, move)][move] = player;
    return Boolean(getWinner(next, player));
  }).length;
}

function newGame() {
  state.board = emptyBoard();
  state.current = HUMAN;
  state.status = "playing";
  state.winner = 0;
  state.winCells = [];
  state.moveLog = [];
  state.hintCol = null;
  state.activePuzzle = null;
  state.coach = ["New game started. Own the center early; edges are finishers, not foundations."];
  render();
}

function requestNewGame() {
  if (state.mode === "room" && state.online) {
    sendRoomMessage({ type: "reset" });
    state.roomEvents.unshift("You requested a rematch.");
  }
  newGame();
}

function setMode(mode) {
  state.mode = mode;
  if (mode === "room" && !state.roomId) createRoom();
  newGame();
}

function createRoom() {
  const id = state.roomId || Math.random().toString(36).slice(2, 8).toUpperCase();
  joinRoom(id);
  const url = roomUrl(id);
  navigator.clipboard?.writeText(url);
  state.roomEvents.unshift(`WebSocket Duel Link copied for room ${id}.`);
  toast(`Duel link copied: ${id}`);
  history.replaceState(null, "", `?room=${id}`);
  render();
}

function joinRoom(id) {
  state.mode = "room";
  state.roomId = id;
  state.online = false;
  connectSocket(id);
}

function broadcastMove(col) {
  state.roomEvents.unshift(`You played column ${col + 1}.`);
  sendRoomMessage({ type: "move", col });
}

function connectSocket(roomId) {
  if (location.protocol === "file:") {
    state.roomEvents.unshift("WebSocket needs the local server. Run npm run dev and open http://127.0.0.1:4173.");
    toast("Run npm run dev first for WebSocket multiplayer.");
    render();
    return;
  }

  state.socket?.close?.();
  const protocol = location.protocol === "https:" ? "wss" : "ws";
  state.socket = new WebSocket(`${protocol}://${location.host}/ws`);
  const socket = state.socket;
  state.roomEvents.unshift(`Connecting to WebSocket room ${roomId}...`);

  socket.addEventListener("open", () => {
    if (state.socket !== socket) return;
    sendRoomMessage({ type: "join", roomId, name: state.settings.playerName });
  });

  socket.addEventListener("message", event => {
    if (state.socket !== socket) return;
    const data = JSON.parse(event.data);
    if (data.type === "joined") {
      state.online = true;
      state.roomSide = data.side;
      state.roomPlayers = data.players;
      state.roomEvents.unshift(`Connected as ${data.side === HUMAN ? "Yellow" : "Red"} in room ${data.roomId}.`);
      render();
    }
    if (data.type === "peer") {
      state.roomPlayers = data.players;
      state.roomEvents.unshift(data.message);
      render();
    }
    if (data.type === "move") {
      state.roomEvents.unshift(`${data.name || "Rival"} played column ${data.col + 1}.`);
      playMove(data.col, true);
    }
    if (data.type === "reset") {
      state.roomEvents.unshift(`${data.name || "Rival"} requested a rematch.`);
      newGame();
    }
    if (data.type === "error") {
      state.roomEvents.unshift(data.message);
      render();
    }
  });

  socket.addEventListener("close", () => {
    if (state.socket !== socket) return;
    state.online = false;
    state.roomPlayers = 0;
    state.roomEvents.unshift("WebSocket disconnected. Reopen the room or restart the server.");
    render();
  });

  socket.addEventListener("error", () => {
    if (state.socket !== socket) return;
    state.online = false;
    state.roomEvents.unshift("WebSocket connection failed. Make sure npm run dev is running.");
    render();
  });
}

function sendRoomMessage(message) {
  if (!state.socket || state.socket.readyState !== WebSocket.OPEN) {
    state.roomEvents.unshift("WebSocket is not connected yet.");
    render();
    return;
  }
  state.socket.send(JSON.stringify({ ...message, roomId: state.roomId }));
}

function roomUrl(id) {
  if (location.protocol === "file:") return `http://127.0.0.1:4173/?room=${id}`;
  return `${location.origin}${location.pathname}?room=${id}`;
}

function toggleTheme() {
  state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
  save();
  render();
}

function showPro() {
  state.settings.pro = true;
  state.settings.skin = "pro";
  state.coach.unshift(state.settings.skin === "pro"
    ? "Founder Pro unlocked: premium skin, coach score, replay export, and monetization surface are ready for Stripe."
    : "Classic skin restored.");
  save();
  render();
}

function setSkin(skin) {
  if (skin !== "classic" && !state.settings.pro) {
    toast("Unlock Pro to use premium skins.");
    return;
  }
  state.settings.skin = skin;
  save();
  render();
}

function toast(message) {
  const el = document.querySelector("#toast");
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  setTimeout(() => { el.hidden = true; }, 2200);
}

function coachMarkup() {
  const notes = state.coach.length ? state.coach : [
    "Coach: take the center column when possible.",
    "Coach: watch for three-in-a-row threats with an empty landing cell.",
    "Coach: a fork is stronger than a single threat."
  ];
  return notes.slice(0, 5).map(note => `<article>${escapeHtml(note)}</article>`).join("");
}

function leaderboardMarkup() {
  const player = { name: state.settings.playerName, city: state.settings.city, rating: rating(), wins: state.stats.wins };
  const rows = [...state.leaderboard, player]
    .filter(row => row.city === state.settings.city)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 5);
  return rows.map((row, index) => `
    <div class="rank">
      <strong>#${index + 1}</strong>
      <span>${escapeHtml(row.name)}</span>
      <b>${row.rating}</b>
    </div>
  `).join("");
}

function historyMarkup() {
  if (!state.history.length) return `<p class="empty">No completed games yet.</p>`;
  return state.history.slice(0, 5).map(item => `
    <div class="history-row">
      <span>${escapeHtml(item.result)}</span>
      <small>${item.moves} moves · ${escapeHtml(item.difficulty)} · ${item.coachScore || state.stats.coachScore}</small>
    </div>
  `).join("");
}

function roomMarkup() {
  const url = state.roomId ? roomUrl(state.roomId) : "Create a room to copy a link";
  const events = state.roomEvents.slice(0, 3).map(event => `<li>${escapeHtml(event)}</li>`).join("");
  return `
    <div class="room-code">${state.roomId ? escapeHtml(state.roomId) : "NO ROOM"}</div>
    <div class="socket-badge ${state.online ? "on" : "off"}">
      <span>${state.online ? "WebSocket online" : "WebSocket offline"}</span>
      <strong>${state.roomPlayers}/2 players</strong>
    </div>
    <p class="empty">${escapeHtml(url)}</p>
    <ul class="event-list">${events}</ul>
  `;
}

function shopMarkup() {
  const skins = [
    ["classic", "Classic", "Free"],
    ["pro", "Neon Pro", "$4.99"],
    ["midnight", "Midnight", "$4.99"]
  ];
  return `
    <div class="price-card">
      <strong>${state.settings.pro ? "Founder Pro enabled" : "Pro pass: $4.99"}</strong>
      <span>Premium skins, deeper coach reports, exports, and seasonal city badges.</span>
    </div>
    <div class="skin-grid">
      ${skins.map(([id, label, price]) => `
        <button class="${state.settings.skin === id ? "selected" : ""}" data-skin-choice="${id}">
          <span class="swatch ${id}"></span>
          <span>${label}</span>
          <small>${price}</small>
        </button>
      `).join("")}
    </div>
  `;
}

function puzzleMarkup() {
  if (!state.activePuzzle) {
    return `
      <p class="empty">One tactical position per day. Solve it to gain XP and improve your coach score.</p>
      <button class="wide" data-action="daily">Start puzzle</button>
    `;
  }
  return `
    <p>${escapeHtml(state.activePuzzle.prompt)}</p>
    <p class="empty">Find the winning or saving column. Wrong tries stay as learning notes.</p>
  `;
}

function startDailyPuzzle() {
  state.mode = "local";
  state.board = puzzleBoard();
  state.current = HUMAN;
  state.status = "playing";
  state.winner = 0;
  state.winCells = [];
  state.moveLog = [];
  state.hintCol = null;
  state.activePuzzle = {
    answer: 3,
    prompt: "Daily tactic: Yellow to move. Create an immediate vertical win in the center."
  };
  state.coach = ["Puzzle loaded: look for the move that wins now, not the move that only looks active."];
  render();
}

function puzzleBoard() {
  return [
    [0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 1, 0, 0, 0],
    [0, 0, 2, 1, 0, 0, 0],
    [2, 1, 2, 1, 2, 0, 0]
  ];
}

function resolvePuzzleMove(col) {
  if (!state.activePuzzle) return;
  if (col === state.activePuzzle.answer) {
    state.stats.puzzlesSolved += 1;
    state.stats.xp += 20;
    state.stats.coachScore = clamp(state.stats.coachScore + 3, 35, 100);
    state.coach.unshift("Puzzle solved: you found the forcing move. That is the kind of pattern Pro Coach tracks.");
    state.activePuzzle = null;
    save();
  } else {
    state.coach.unshift(`Puzzle note: column ${col + 1} is playable, but it does not cash in the immediate tactic.`);
  }
}

function replayLastGame() {
  const last = state.history[0];
  if (!last?.export) {
    toast("Finish a match first to replay it.");
    return;
  }
  state.coach = [
    `Replay loaded: ${last.result}, ${last.moves} moves.`,
    `Move list: ${last.export}`,
    "Production path: this becomes a visual replay timeline with shareable clips."
  ];
  render();
}

function exportGame() {
  const notation = gameNotation();
  if (!notation) {
    toast("No moves to export yet.");
    return;
  }
  navigator.clipboard?.writeText(notation);
  state.coach.unshift(`Export copied: ${notation}`);
  render();
}

function gameNotation() {
  return state.moveLog.map((move, index) => `${index + 1}.${move.player === HUMAN ? "Y" : "R"}${move.col + 1}`).join(" ");
}

function positionInsight(board, player) {
  const win = findWinningMove(board, player);
  const block = findWinningMove(board, other(player));
  const forks = validMoves(board).filter(col => countThreatsAfter(board, col, player) >= 2);
  return { win, block, forks };
}

function moveAccuracy() {
  if (!state.moveLog.length) return 100;
  let points = 0;
  let total = 0;
  for (const move of state.moveLog.filter(item => item.player === HUMAN)) {
    total += 1;
    if (move.coachBefore?.win === move.col) points += 1;
    else if (move.coachBefore?.block === move.col) points += 0.9;
    else if (move.coachBefore?.forks?.includes(move.col)) points += 0.82;
    else if ([2, 3, 4].includes(move.col)) points += 0.68;
    else points += 0.45;
  }
  return total ? Math.round((points / total) * 100) : 100;
}

function coachScoreDelta() {
  const accuracy = moveAccuracy();
  if (accuracy >= 86) {
    state.lesson = "Converting advantage";
    return 5;
  }
  if (accuracy >= 70) {
    state.lesson = "Building forks";
    return 2;
  }
  state.lesson = "Blocking urgent threats";
  return -4;
}

function centerMoves(player) {
  return state.moveLog.filter(move => move.player === player && [2, 3, 4].includes(move.col)).length;
}

function edgeMoves(player) {
  return state.moveLog.filter(move => move.player === player && [0, 1, 5, 6].includes(move.col)).length;
}

function upsertLeaderboard(won) {
  if (!won) return;
  const existing = state.leaderboard.find(row => row.name === state.settings.playerName && row.city === state.settings.city);
  if (existing) {
    existing.rating = rating();
    existing.wins = state.stats.wins;
  } else {
    state.leaderboard.push({ name: state.settings.playerName, city: state.settings.city, rating: rating(), wins: state.stats.wins });
  }
}

function rating() {
  return 1200 + state.stats.wins * 28 + state.stats.streak * 12 - state.stats.losses * 9;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function dropRow(board, col) {
  for (let r = ROWS - 1; r >= 0; r--) if (board[r][col] === EMPTY) return r;
  return -1;
}

function validMoves(board) {
  return Array.from({ length: COLS }, (_, col) => col).filter(col => board[0][col] === EMPTY);
}

function other(player) {
  return player === HUMAN ? AI : HUMAN;
}

function cloneBoard(board) {
  return board.map(row => [...row]);
}

function getWinner(board, player) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r][c] !== player) continue;
      for (const [dr, dc] of dirs) {
        const cells = [[r, c]];
        for (let i = 1; i < 4; i++) {
          const nr = r + dr * i;
          const nc = c + dc * i;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS || board[nr][nc] !== player) break;
          cells.push([nr, nc]);
        }
        if (cells.length === 4) return cells;
      }
    }
  }
  return null;
}

function findWinningMove(board, player) {
  for (const col of validMoves(board)) {
    const copy = cloneBoard(board);
    copy[dropRow(copy, col)][col] = player;
    if (getWinner(copy, player)) return col;
  }
  return null;
}

function weightedCenter(valid) {
  return [...valid].sort((a, b) => Math.abs(3 - a) - Math.abs(3 - b))[0];
}

function minimaxRoot(board, depth, player) {
  let bestScore = -Infinity;
  let bestCol = weightedCenter(validMoves(board));
  for (const col of validMoves(board)) {
    const copy = cloneBoard(board);
    copy[dropRow(copy, col)][col] = player;
    const score = minimax(copy, depth - 1, false, -Infinity, Infinity, player);
    if (score > bestScore) {
      bestScore = score;
      bestCol = col;
    }
  }
  return bestCol;
}

function minimax(board, depth, maximizing, alpha, beta, player) {
  const opponent = other(player);
  if (getWinner(board, player)) return 100000 + depth;
  if (getWinner(board, opponent)) return -100000 - depth;
  if (depth === 0 || validMoves(board).length === 0) return evaluate(board, player);
  const turn = maximizing ? player : opponent;
  if (maximizing) {
    let value = -Infinity;
    for (const col of validMoves(board)) {
      const copy = cloneBoard(board);
      copy[dropRow(copy, col)][col] = turn;
      value = Math.max(value, minimax(copy, depth - 1, false, alpha, beta, player));
      alpha = Math.max(alpha, value);
      if (alpha >= beta) break;
    }
    return value;
  }
  let value = Infinity;
  for (const col of validMoves(board)) {
    const copy = cloneBoard(board);
    copy[dropRow(copy, col)][col] = turn;
    value = Math.min(value, minimax(copy, depth - 1, true, alpha, beta, player));
    beta = Math.min(beta, value);
    if (alpha >= beta) break;
  }
  return value;
}

function evaluate(board, player) {
  let score = 0;
  const center = board.map(row => row[3]).filter(cell => cell === player).length;
  score += center * 8;
  const lines = collectWindows(board);
  for (const line of lines) score += scoreWindow(line, player);
  return score;
}

function collectWindows(board) {
  const windows = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS - 3; c++) windows.push([board[r][c], board[r][c + 1], board[r][c + 2], board[r][c + 3]]);
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS - 3; r++) windows.push([board[r][c], board[r + 1][c], board[r + 2][c], board[r + 3][c]]);
  for (let r = 0; r < ROWS - 3; r++) for (let c = 0; c < COLS - 3; c++) windows.push([board[r][c], board[r + 1][c + 1], board[r + 2][c + 2], board[r + 3][c + 3]]);
  for (let r = 3; r < ROWS; r++) for (let c = 0; c < COLS - 3; c++) windows.push([board[r][c], board[r - 1][c + 1], board[r - 2][c + 2], board[r - 3][c + 3]]);
  return windows;
}

function scoreWindow(line, player) {
  const own = line.filter(x => x === player).length;
  const opp = line.filter(x => x === other(player)).length;
  const empty = line.filter(x => x === EMPTY).length;
  if (own === 4) return 10000;
  if (own === 3 && empty === 1) return 80;
  if (own === 2 && empty === 2) return 14;
  if (opp === 3 && empty === 1) return -95;
  if (opp === 2 && empty === 2) return -12;
  return 0;
}

function initials(name) {
  return escapeHtml((name || "P").slice(0, 2).toUpperCase());
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[char]));
}
