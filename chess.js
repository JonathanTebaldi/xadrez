"use strict";

// ---------- Representação ----------
// Tabuleiro: array de 64 casas, índice = linha*8 + coluna, linha 0 = 8ª fileira.
// Peça: string de 2 letras, cor + tipo, ex.: "wp", "bk". Casa vazia: null.

const GLYPH = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const FILES = "abcdefgh";

const row = i => i >> 3;
const col = i => i & 7;
const sqName = i => FILES[col(i)] + (8 - row(i));
const other = c => (c === "w" ? "b" : "w");

function initialState() {
  const back = ["r", "n", "b", "q", "k", "b", "n", "r"];
  const board = new Array(64).fill(null);
  for (let c = 0; c < 8; c++) {
    board[c] = "b" + back[c];
    board[8 + c] = "bp";
    board[48 + c] = "wp";
    board[56 + c] = "w" + back[c];
  }
  return {
    board,
    turn: "w",
    castle: { wK: true, wQ: true, bK: true, bQ: true },
    ep: -1,
    halfmove: 0,
  };
}

function cloneState(s) {
  return { board: s.board.slice(), turn: s.turn, castle: { ...s.castle }, ep: s.ep, halfmove: s.halfmove };
}

// ---------- Geração de lances ----------
const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

const onBoard = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

function isAttacked(board, sq, by) {
  const r = row(sq), c = col(sq);
  // peões
  const pr = by === "w" ? r + 1 : r - 1;
  for (const dc of [-1, 1]) {
    if (onBoard(pr, c + dc) && board[pr * 8 + c + dc] === by + "p") return true;
  }
  for (const [dr, dc] of KNIGHT) {
    if (onBoard(r + dr, c + dc) && board[(r + dr) * 8 + c + dc] === by + "n") return true;
  }
  for (const [dr, dc] of KING) {
    if (onBoard(r + dr, c + dc) && board[(r + dr) * 8 + c + dc] === by + "k") return true;
  }
  const slide = (dirs, types) => {
    for (const [dr, dc] of dirs) {
      let rr = r + dr, cc = c + dc;
      while (onBoard(rr, cc)) {
        const p = board[rr * 8 + cc];
        if (p) {
          if (p[0] === by && types.includes(p[1])) return true;
          break;
        }
        rr += dr; cc += dc;
      }
    }
    return false;
  };
  return slide(ROOK_DIRS, "rq") || slide(BISHOP_DIRS, "bq");
}

function kingSquare(board, color) {
  return board.indexOf(color + "k");
}

function inCheck(s, color = s.turn) {
  return isAttacked(s.board, kingSquare(s.board, color), other(color));
}

function pseudoMoves(s) {
  const moves = [];
  const { board, turn } = s;
  const add = (from, to, extra = {}) => moves.push({ from, to, piece: board[from], captured: board[to], ...extra });

  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || p[0] !== turn) continue;
    const t = p[1], r = row(i), c = col(i);

    if (t === "p") {
      const dir = turn === "w" ? -1 : 1;
      const startRow = turn === "w" ? 6 : 1;
      const lastRow = turn === "w" ? 0 : 7;
      const pushPawn = (to, extra = {}) => {
        if (row(to) === lastRow) {
          for (const promo of ["q", "r", "b", "n"]) add(i, to, { ...extra, promo });
        } else add(i, to, extra);
      };
      const one = (r + dir) * 8 + c;
      if (onBoard(r + dir, c) && !board[one]) {
        pushPawn(one);
        const two = (r + 2 * dir) * 8 + c;
        if (r === startRow && !board[two]) add(i, two, { double: true });
      }
      for (const dc of [-1, 1]) {
        if (!onBoard(r + dir, c + dc)) continue;
        const to = (r + dir) * 8 + c + dc;
        if (board[to] && board[to][0] !== turn) pushPawn(to);
        else if (to === s.ep) add(i, to, { enPassant: true, captured: other(turn) + "p" });
      }
    } else if (t === "n" || t === "k") {
      for (const [dr, dc] of t === "n" ? KNIGHT : KING) {
        if (!onBoard(r + dr, c + dc)) continue;
        const to = (r + dr) * 8 + c + dc;
        if (!board[to] || board[to][0] !== turn) add(i, to);
      }
      if (t === "k") {
        const home = turn === "w" ? 60 : 4;
        const enemy = other(turn);
        if (i === home && !isAttacked(board, home, enemy)) {
          if (s.castle[turn + "K"] && !board[home + 1] && !board[home + 2] &&
              board[home + 3] === turn + "r" &&
              !isAttacked(board, home + 1, enemy) && !isAttacked(board, home + 2, enemy)) {
            add(i, home + 2, { castle: "K" });
          }
          if (s.castle[turn + "Q"] && !board[home - 1] && !board[home - 2] && !board[home - 3] &&
              board[home - 4] === turn + "r" &&
              !isAttacked(board, home - 1, enemy) && !isAttacked(board, home - 2, enemy)) {
            add(i, home - 2, { castle: "Q" });
          }
        }
      }
    } else {
      const dirs = t === "r" ? ROOK_DIRS : t === "b" ? BISHOP_DIRS : ROOK_DIRS.concat(BISHOP_DIRS);
      for (const [dr, dc] of dirs) {
        let rr = r + dr, cc = c + dc;
        while (onBoard(rr, cc)) {
          const to = rr * 8 + cc;
          if (board[to]) {
            if (board[to][0] !== turn) add(i, to);
            break;
          }
          add(i, to);
          rr += dr; cc += dc;
        }
      }
    }
  }
  return moves;
}

function makeMove(s, m) {
  const n = cloneState(s);
  const b = n.board;
  const color = s.turn;
  b[m.to] = m.promo ? color + m.promo : m.piece;
  b[m.from] = null;
  if (m.enPassant) b[m.to + (color === "w" ? 8 : -8)] = null;
  if (m.castle === "K") { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = null; }
  if (m.castle === "Q") { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = null; }

  if (m.piece[1] === "k") { n.castle[color + "K"] = false; n.castle[color + "Q"] = false; }
  const touch = sq => {
    if (sq === 63) n.castle.wK = false;
    if (sq === 56) n.castle.wQ = false;
    if (sq === 7) n.castle.bK = false;
    if (sq === 0) n.castle.bQ = false;
  };
  touch(m.from); touch(m.to);

  n.ep = m.double ? (m.from + m.to) / 2 : -1;
  n.halfmove = m.piece[1] === "p" || m.captured ? 0 : s.halfmove + 1;
  n.turn = other(color);
  return n;
}

function legalMoves(s) {
  return pseudoMoves(s).filter(m => !inCheck(makeMove(s, m), s.turn));
}

function insufficientMaterial(board) {
  const pieces = board.filter(p => p && p[1] !== "k");
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && "bn".includes(pieces[0][1])) return true;
  return false;
}

function positionKey(s) {
  return s.board.map(p => p || "--").join("") + s.turn + JSON.stringify(s.castle) + s.ep;
}

// ---------- Notação algébrica ----------
function toSAN(s, m, legal) {
  let san;
  if (m.castle) san = m.castle === "K" ? "O-O" : "O-O-O";
  else {
    const t = m.piece[1];
    const capture = !!m.captured;
    if (t === "p") {
      san = (capture ? FILES[col(m.from)] + "x" : "") + sqName(m.to);
      if (m.promo) san += "=" + m.promo.toUpperCase();
    } else {
      const twins = legal.filter(o => o !== m && o.piece === m.piece && o.to === m.to && o.from !== m.from);
      let dis = "";
      if (twins.length) {
        const sameFile = twins.some(o => col(o.from) === col(m.from));
        const sameRank = twins.some(o => row(o.from) === row(m.from));
        if (!sameFile) dis = FILES[col(m.from)];
        else if (!sameRank) dis = String(8 - row(m.from));
        else dis = sqName(m.from);
      }
      san = t.toUpperCase() + dis + (capture ? "x" : "") + sqName(m.to);
    }
  }
  const after = makeMove(s, m);
  if (inCheck(after)) san += legalMoves(after).length ? "+" : "#";
  return san;
}

// ---------- IA (minimax com poda alfa-beta) ----------
// Tabelas de posição (perspectiva das brancas, linha 0 = 8ª fileira)
const PST = {
  p: [0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10, 5,5,10,25,25,10,5,5,
      0,0,0,20,20,0,0,0, 5,-5,-10,0,0,-10,-5,5, 5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0],
  n: [-50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40, -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30,
      -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30, -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50],
  b: [-20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10,
      -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10, -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20],
  r: [0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
      -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0],
  q: [-20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10, -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5,
      0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10, -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20],
  k: [-30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
      -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10, 20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20],
};

function evaluate(board) {
  let score = 0;
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p) continue;
    const t = p[1];
    if (p[0] === "w") score += VALUE[t] + PST[t][i];
    else score -= VALUE[t] + PST[t][(7 - row(i)) * 8 + col(i)];
  }
  return score;
}

function orderMoves(moves) {
  return moves.sort((a, b) => {
    const va = (a.captured ? VALUE[a.captured[1]] * 10 - VALUE[a.piece[1]] : 0) + (a.promo ? 800 : 0);
    const vb = (b.captured ? VALUE[b.captured[1]] * 10 - VALUE[b.piece[1]] : 0) + (b.promo ? 800 : 0);
    return vb - va;
  });
}

const MATE = 100000;

function quiesce(s, alpha, beta, depth) {
  const sign = s.turn === "w" ? 1 : -1;
  const stand = sign * evaluate(s.board);
  if (stand >= beta) return beta;
  if (stand > alpha) alpha = stand;
  if (depth <= 0) return alpha;
  const caps = orderMoves(legalMoves(s).filter(m => m.captured || m.promo));
  for (const m of caps) {
    const score = -quiesce(makeMove(s, m), -beta, -alpha, depth - 1);
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function negamax(s, depth, alpha, beta, ply) {
  const moves = legalMoves(s);
  if (!moves.length) return inCheck(s) ? -MATE + ply : 0;
  if (depth === 0) return quiesce(s, alpha, beta, 4);
  for (const m of orderMoves(moves)) {
    const score = -negamax(makeMove(s, m), depth - 1, -beta, -alpha, ply + 1);
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

function bestMove(s, depth) {
  const moves = orderMoves(legalMoves(s));
  let best = [], bestScore = -Infinity;
  for (const m of moves) {
    const score = -negamax(makeMove(s, m), depth - 1, -MATE - 1, -bestScore + 1, 1);
    if (score > bestScore) { bestScore = score; best = [m]; }
    else if (score === bestScore) best.push(m);
  }
  return best[Math.floor(Math.random() * best.length)];
}

// ---------- Interface ----------
const boardEl = document.getElementById("board");
const statusEl = document.getElementById("status");
const historyEl = document.getElementById("history");
const promoEl = document.getElementById("promo");
const modeEl = document.getElementById("mode");
const depthEl = document.getElementById("depth");

let game, stack, sanList, selected, legal, lastMove, flipped, gameOver, thinking, repetitions;

function newGame() {
  game = initialState();
  stack = [];
  sanList = [];
  repetitions = { [positionKey(game)]: 1 };
  selected = -1;
  lastMove = null;
  gameOver = false;
  thinking = false;
  legal = legalMoves(game);
  promoEl.classList.add("hidden");
  render();
  maybeAI();
}

function humanColor() {
  return flipped ? "b" : "w";
}

function isAITurn() {
  return modeEl.value === "ai" && game.turn !== humanColor() && !gameOver;
}

function playMove(m) {
  const san = toSAN(game, m, legal);
  stack.push({ game, lastMove, repetitions: { ...repetitions } });
  game = makeMove(game, m);
  lastMove = m;
  sanList.push(san);
  const key = positionKey(game);
  repetitions[key] = (repetitions[key] || 0) + 1;
  legal = legalMoves(game);
  selected = -1;
  render();
  maybeAI();
}

function maybeAI() {
  if (!isAITurn()) return;
  thinking = true;
  renderStatus();
  setTimeout(() => {
    const m = bestMove(game, Number(depthEl.value));
    thinking = false;
    if (m) playMove(m);
  }, 50);
}

function undo() {
  if (thinking || !stack.length) return;
  const steps = modeEl.value === "ai" && stack.length >= 2 && game.turn === humanColor() ? 2 : 1;
  for (let i = 0; i < steps && stack.length; i++) {
    const prev = stack.pop();
    game = prev.game;
    lastMove = prev.lastMove;
    repetitions = prev.repetitions;
    sanList.pop();
  }
  legal = legalMoves(game);
  selected = -1;
  gameOver = false;
  promoEl.classList.add("hidden");
  render();
  maybeAI();
}

function onSquareClick(i) {
  if (gameOver || thinking || isAITurn()) return;
  const p = game.board[i];
  if (selected >= 0) {
    const options = legal.filter(m => m.from === selected && m.to === i);
    if (options.length) {
      if (options.length > 1) askPromotion(options);
      else playMove(options[0]);
      return;
    }
  }
  selected = p && p[0] === game.turn && selected !== i ? i : -1;
  render();
}

function askPromotion(options) {
  promoEl.innerHTML = "";
  for (const t of ["q", "r", "b", "n"]) {
    const btn = document.createElement("button");
    btn.textContent = GLYPH[t];
    btn.style.color = game.turn === "w" ? "#fff" : "#111";
    btn.style.textShadow = game.turn === "w" ? "0 0 2px #000, 0 0 2px #000" : "none";
    btn.onclick = () => {
      promoEl.classList.add("hidden");
      playMove(options.find(m => m.promo === t));
    };
    promoEl.appendChild(btn);
  }
  promoEl.classList.remove("hidden");
}

function render() {
  boardEl.innerHTML = "";
  const targets = selected >= 0 ? legal.filter(m => m.from === selected) : [];
  const checkSq = inCheck(game) ? kingSquare(game.board, game.turn) : -1;
  for (let k = 0; k < 64; k++) {
    const i = flipped ? 63 - k : k;
    const sq = document.createElement("div");
    sq.className = "sq " + ((row(i) + col(i)) % 2 ? "dark" : "light");
    if (lastMove && (i === lastMove.from || i === lastMove.to)) sq.classList.add("last");
    if (i === selected) sq.classList.add("sel");
    if (i === checkSq) sq.classList.add("check");
    const t = targets.find(m => m.to === i);
    if (t) sq.classList.add(t.captured ? "capture" : "move");
    const p = game.board[i];
    if (p) {
      const span = document.createElement("span");
      span.className = "piece " + p[0];
      span.textContent = GLYPH[p[1]];
      sq.appendChild(span);
    }
    const rk = Math.floor(k / 8), ck = k % 8;
    if (ck === 0) addCoord(sq, "rank", String(8 - row(i)));
    if (rk === 7) addCoord(sq, "file", FILES[col(i)]);
    sq.addEventListener("click", () => onSquareClick(i));
    boardEl.appendChild(sq);
  }
  renderHistory();
  renderCaptured();
  renderStatus();
}

function addCoord(sq, cls, text) {
  const el = document.createElement("span");
  el.className = "coord " + cls;
  el.textContent = text;
  sq.appendChild(el);
}

function renderHistory() {
  historyEl.innerHTML = "";
  for (let i = 0; i < sanList.length; i += 2) {
    const li = document.createElement("li");
    li.innerHTML = `<span>${sanList[i]}</span><span>${sanList[i + 1] || ""}</span>`;
    historyEl.appendChild(li);
  }
  historyEl.scrollTop = historyEl.scrollHeight;
}

function renderCaptured() {
  const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const out = { w: "", b: "" };
  for (const c of ["w", "b"]) {
    for (const t of ["q", "r", "b", "n", "p"]) {
      const left = game.board.filter(p => p === c + t).length;
      out[c] += GLYPH[t].repeat(Math.max(0, start[t] - left));
    }
  }
  document.getElementById("capW").textContent = out.b ? "Brancas capturaram: " + out.b : "";
  document.getElementById("capB").textContent = out.w ? "Pretas capturaram: " + out.w : "";
}

function renderStatus() {
  const name = game.turn === "w" ? "Brancas" : "Pretas";
  let text;
  gameOver = false;
  if (!legal.length) {
    gameOver = true;
    text = inCheck(game) ? `Xeque-mate! ${game.turn === "w" ? "Pretas" : "Brancas"} vencem.` : "Empate por afogamento.";
  } else if (insufficientMaterial(game.board)) {
    gameOver = true; text = "Empate por material insuficiente.";
  } else if (game.halfmove >= 100) {
    gameOver = true; text = "Empate pela regra dos 50 lances.";
  } else if (repetitions[positionKey(game)] >= 3) {
    gameOver = true; text = "Empate por tripla repetição.";
  } else if (thinking) {
    text = "Computador pensando…";
  } else {
    text = `Vez das ${name}` + (inCheck(game) ? " — Xeque!" : "");
  }
  statusEl.textContent = text;
}

document.getElementById("new").onclick = () => { if (!thinking) newGame(); };
document.getElementById("undo").onclick = undo;
document.getElementById("flip").onclick = () => {
  if (thinking) return;
  flipped = !flipped;
  selected = -1;
  render();
  maybeAI();
};
modeEl.onchange = () => { if (!thinking) { render(); maybeAI(); } };

flipped = false;
newGame();
