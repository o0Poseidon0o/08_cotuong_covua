import {
  BOARD_COLS,
  BOARD_ROWS,
  boardToPositionKey,
  cloneBoard,
  oppositeSide,
  PIECE_META,
} from './constants';
import {
  applyMoveInPlace,
  getAllLegalMoves,
  isInCheck,
  undoMoveInPlace,
} from './rules';
import { BoardGrid, Difficulty, Move, Piece, PieceType, Side } from './types';

/**
 * Piece-Square Tables (PST) defined from RED's perspective (row 0 = Black back rank, row 9 = Red back rank).
 * For BLACK, row is mirrored via `9 - row`.
 */
const PST: Record<PieceType, number[][]> = {
  soldier: [
    [9, 9, 9, 11, 13, 11, 9, 9, 9],
    [19, 24, 34, 42, 44, 42, 34, 24, 19],
    [19, 24, 32, 37, 37, 37, 32, 24, 19],
    [19, 23, 27, 29, 30, 29, 27, 23, 19],
    [14, 18, 20, 27, 29, 27, 20, 18, 14],
    [7, 0, 13, 0, 16, 0, 13, 0, 7],
    [7, 0, 7, 0, 15, 0, 7, 0, 7],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
  ],
  cannon: [
    [100, 100, 96, 91, 90, 91, 96, 100, 100],
    [98, 98, 96, 92, 89, 92, 96, 98, 98],
    [97, 97, 96, 91, 92, 91, 96, 97, 97],
    [96, 99, 99, 98, 100, 98, 99, 99, 96],
    [96, 96, 96, 96, 100, 96, 96, 96, 96],
    [95, 96, 99, 96, 100, 96, 99, 96, 95],
    [96, 96, 96, 96, 96, 96, 96, 96, 96],
    [97, 96, 100, 99, 105, 99, 100, 96, 97],
    [96, 97, 98, 98, 98, 98, 98, 97, 96],
    [96, 96, 97, 99, 99, 99, 97, 96, 96],
  ].map((row) => row.map((v) => (v - 96) * 4)),
  chariot: [
    [14, 14, 12, 18, 16, 18, 12, 14, 14],
    [16, 20, 18, 24, 26, 24, 18, 20, 16],
    [12, 12, 12, 18, 18, 18, 12, 12, 12],
    [12, 18, 16, 22, 22, 22, 16, 18, 12],
    [12, 14, 12, 18, 18, 18, 12, 14, 12],
    [12, 16, 14, 20, 20, 20, 14, 16, 12],
    [6, 10, 8, 14, 14, 14, 8, 10, 6],
    [4, 8, 6, 14, 12, 14, 6, 8, 4],
    [8, 4, 8, 16, 8, 16, 8, 4, 8],
    [-2, 10, 6, 14, 12, 14, 6, 10, -2],
  ],
  horse: [
    [4, 8, 16, 12, 4, 12, 16, 8, 4],
    [4, 10, 28, 16, 8, 16, 28, 10, 4],
    [12, 14, 16, 20, 18, 20, 16, 14, 12],
    [8, 24, 18, 24, 20, 24, 18, 24, 8],
    [6, 16, 14, 18, 16, 18, 14, 16, 6],
    [4, 12, 16, 14, 12, 14, 16, 12, 4],
    [2, 6, 8, 6, 10, 6, 8, 6, 2],
    [4, 2, 8, 8, 4, 8, 8, 2, 4],
    [0, 2, 4, 4, -2, 4, 4, 2, 0],
    [0, -4, 0, 0, 0, 0, 0, -4, 0],
  ],
  elephant: [
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 12, 0, 0, 0, 12, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [8, 0, 0, 0, 24, 0, 0, 0, 8],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 16, 0, 0, 0, 16, 0, 0],
  ],
  advisor: [
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 16, 0, 16, 0, 0, 0],
    [0, 0, 0, 0, 24, 0, 0, 0, 0],
    [0, 0, 0, 18, 0, 18, 0, 0, 0],
  ],
  general: [
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, -4, -6, -4, 0, 0, 0],
    [0, 0, 0, 2, 4, 2, 0, 0, 0],
    [0, 0, 0, 10, 16, 10, 0, 0, 0],
  ],
};

function evaluateBoard(board: BoardGrid, perspective: Side): number {
  let score = 0;
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      const pstRow = p.side === 'red' ? r : 9 - r;
      const val = PIECE_META[p.type].baseValue + PST[p.type][pstRow][c] * 2;
      if (p.side === perspective) {
        score += val;
      } else {
        score -= val;
      }
    }
  }
  return score;
}

function moveOrderScore(m: Move, pvKey: string | null): number {
  const key = `${m.from.row},${m.from.col}-${m.to.row},${m.to.col}`;
  if (pvKey && key === pvKey) return 1_000_000;
  let score = 0;
  if (m.captured) {
    // MVV-LVA: Most Valuable Victim - Least Valuable Attacker
    score += 10_000 + PIECE_META[m.captured.type].baseValue * 10 - PIECE_META[m.pieceType].baseValue;
  }
  if (m.givesCheck) score += 2500;
  if (m.crossedRiver) score += 180;
  // Reward central cannon & developing horses/chariots
  if (m.pieceType === 'cannon' && m.to.col === 4) score += 160;
  if (m.pieceType === 'chariot') score += 90;
  return score;
}

interface TTEntry {
  depth: number;
  score: number;
  flag: 'exact' | 'lower' | 'upper';
  bestMoveKey?: string;
}

// Classic Xiangqi opening responses for snappy, authentic play
const OPENING_BOOK: Record<string, { from: [number, number]; to: [number, number] }[]> = {
  // Initial position (Red's first move): Pháo đầu (P2-5 / P8-5), Phi tượng (T3.5), Tiên nhân chỉ lộ (B7.1)
  'r:rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR': [
    { from: [7, 7], to: [7, 4] },
    { from: [7, 1], to: [7, 4] },
    { from: [9, 6], to: [7, 4] },
    { from: [6, 2], to: [5, 2] },
  ],
  // Black response to Red Right Central Cannon (P2-5): Bình phong mã (M8.7) or Thuận pháo (P8-5)
  'b:rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C2C4/9/RHEAKAEHR': [
    { from: [0, 7], to: [2, 6] },
    { from: [0, 1], to: [2, 2] },
    { from: [2, 7], to: [2, 4] },
  ],
  // Black response to Red Left Central Cannon (P8-5)
  'b:rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/4C2C1/9/RHEAKAEHR': [
    { from: [0, 1], to: [2, 2] },
    { from: [0, 7], to: [2, 6] },
    { from: [2, 1], to: [2, 4] },
  ],
};

export interface SearchConfig {
  maxDepth: number;
  timeBudgetMs: number;
  quiescenceDepth: number;
  randomness: number; // Slight evaluation jitter for Easy level
  useBook: boolean;
}

const DIFFICULTY_CONFIG: Record<Difficulty, SearchConfig> = {
  easy: {
    maxDepth: 2,
    timeBudgetMs: 320,
    quiescenceDepth: 0,
    randomness: 85,
    useBook: false,
  },
  medium: {
    maxDepth: 3,
    timeBudgetMs: 700,
    quiescenceDepth: 2,
    randomness: 14,
    useBook: true,
  },
  hard: {
    maxDepth: 4,
    timeBudgetMs: 1400,
    quiescenceDepth: 3,
    randomness: 0,
    useBook: true,
  },
  master: {
    maxDepth: 5,
    timeBudgetMs: 2400,
    quiescenceDepth: 4,
    randomness: 0,
    useBook: true,
  },
};

export interface AISearchResult {
  move: Move | null;
  score: number;
  depthReached: number;
  nodes: number;
}

export function findBestMove(
  inputBoard: BoardGrid,
  side: Side,
  difficulty: Difficulty
): AISearchResult {
  const board = cloneBoard(inputBoard);
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const rootMoves = getAllLegalMoves(board, side);

  if (rootMoves.length === 0) {
    return { move: null, score: -99999, depthReached: 0, nodes: 0 };
  }
  if (rootMoves.length === 1) {
    return { move: rootMoves[0], score: 0, depthReached: 1, nodes: 1 };
  }

  // Opening Book lookup
  if (cfg.useBook) {
    const posKey = boardToPositionKey(board, side);
    const bookChoices = OPENING_BOOK[posKey];
    if (bookChoices && bookChoices.length > 0) {
      const choice = bookChoices[Math.floor(Math.random() * bookChoices.length)];
      const match = rootMoves.find(
        (m) =>
          m.from.row === choice.from[0] &&
          m.from.col === choice.from[1] &&
          m.to.row === choice.to[0] &&
          m.to.col === choice.to[1]
      );
      if (match) {
        return { move: match, score: 20, depthReached: 0, nodes: 1 };
      }
    }
  }

  const startTime = Date.now();
  const deadline = startTime + cfg.timeBudgetMs;
  const tt = new Map<string, TTEntry>();
  let nodes = 0;
  let aborted = false;

  const quiescence = (
    alpha: number,
    beta: number,
    curSide: Side,
    qDepth: number
  ): number => {
    nodes++;
    if ((nodes & 255) === 0 && Date.now() > deadline) {
      aborted = true;
      return 0;
    }

    const standPat = evaluateBoard(board, curSide);
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    if (qDepth <= 0) return alpha;

    const moves = getAllLegalMoves(board, curSide).filter((m) => m.captured);
    moves.sort((a, b) => moveOrderScore(b, null) - moveOrderScore(a, null));

    for (const m of moves) {
      const cap = applyMoveInPlace(board, m.from, m.to);
      const score = -quiescence(-beta, -alpha, oppositeSide(curSide), qDepth - 1);
      undoMoveInPlace(board, m.from, m.to, cap);

      if (aborted) return 0;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }

    return alpha;
  };

  const negamax = (
    depth: number,
    alpha: number,
    beta: number,
    curSide: Side,
    ply: number
  ): number => {
    nodes++;
    if ((nodes & 255) === 0 && Date.now() > deadline) {
      aborted = true;
      return 0;
    }

    const alphaOrig = alpha;
    const key = boardToPositionKey(board, curSide);
    const cached = tt.get(key);
    if (cached && cached.depth >= depth) {
      if (cached.flag === 'exact') return cached.score;
      if (cached.flag === 'lower') alpha = Math.max(alpha, cached.score);
      else if (cached.flag === 'upper') beta = Math.min(beta, cached.score);
      if (alpha >= beta) return cached.score;
    }

    if (depth === 0) {
      if (isInCheck(board, curSide)) {
        const evasions = getAllLegalMoves(board, curSide);
        if (evasions.length === 0) {
          return -50000 + ply * 100;
        }
      }
      if (cfg.quiescenceDepth > 0) {
        return quiescence(alpha, beta, curSide, cfg.quiescenceDepth);
      }
      return evaluateBoard(board, curSide);
    }

    const moves = getAllLegalMoves(board, curSide);
    if (moves.length === 0) {
      // Loss for side to move; prefer faster checkmate / slower defeat
      return -50000 + ply * 100;
    }

    const pvKey = cached?.bestMoveKey ?? null;
    moves.sort((a, b) => moveOrderScore(b, pvKey) - moveOrderScore(a, pvKey));

    let bestScore = -Infinity;
    let bestKey: string | undefined;

    for (const m of moves) {
      const cap: Piece | null = applyMoveInPlace(board, m.from, m.to);
      // Small check extension at shallow depths if in check
      const ext = depth === 1 && m.givesCheck && ply < 6 ? 1 : 0;
      const score = -negamax(
        depth - 1 + ext,
        -beta,
        -alpha,
        oppositeSide(curSide),
        ply + 1
      );
      undoMoveInPlace(board, m.from, m.to, cap);

      if (aborted) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestKey = `${m.from.row},${m.from.col}-${m.to.row},${m.to.col}`;
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }

    if (tt.size < 40000) {
      let flag: 'exact' | 'lower' | 'upper' = 'exact';
      if (bestScore <= alphaOrig) flag = 'upper';
      else if (bestScore >= beta) flag = 'lower';
      tt.set(key, { depth, score: bestScore, flag, bestMoveKey: bestKey });
    }

    return bestScore;
  };

  // Iterative Deepening
  let bestMove: Move = rootMoves[0];
  let bestOverallScore = -Infinity;
  let depthReached = 0;

  for (let depth = 1; depth <= cfg.maxDepth; depth++) {
    aborted = false;
    const prevKey = `${bestMove.from.row},${bestMove.from.col}-${bestMove.to.row},${bestMove.to.col}`;
    rootMoves.sort((a, b) => moveOrderScore(b, prevKey) - moveOrderScore(a, prevKey));

    let alpha = -100000;
    const beta = 100000;
    let iterBestMove = rootMoves[0];
    let iterBestScore = -Infinity;
    const scoredMoves: { move: Move; score: number }[] = [];

    for (const m of rootMoves) {
      const cap = applyMoveInPlace(board, m.from, m.to);
      // For Easy difficulty (randomness > 20), search with wide window so we can fairly sample near-top moves
      const searchAlpha = cfg.randomness > 20 ? -100000 : alpha;
      const score = -negamax(depth - 1, -beta, -searchAlpha, oppositeSide(side), 1);
      undoMoveInPlace(board, m.from, m.to, cap);

      if (aborted) break;

      scoredMoves.push({ move: m, score });

      if (score > iterBestScore) {
        iterBestScore = score;
        iterBestMove = m;
      }
      if (score > alpha) {
        alpha = score;
      }
    }

    if (!aborted) {
      // Only add slight controlled human-like variety on Easy/Medium when NOT in a forced mate
      if (cfg.randomness > 0 && Math.abs(iterBestScore) < 30000 && scoredMoves.length > 1) {
        const nearBest = scoredMoves.filter(
          (entry) => entry.score >= iterBestScore - cfg.randomness
        );
        const picked = nearBest[Math.floor(Math.random() * nearBest.length)];
        bestMove = picked.move;
        bestOverallScore = picked.score;
      } else {
        bestMove = iterBestMove;
        bestOverallScore = iterBestScore;
      }
      depthReached = depth;
      // If forced mate found, stop early!
      if (Math.abs(bestOverallScore) > 40000) break;
    } else {
      break;
    }

    if (Date.now() - startTime > cfg.timeBudgetMs * 0.55) {
      break;
    }
  }

  return {
    move: bestMove,
    score: bestOverallScore,
    depthReached,
    nodes,
  };
}
