import {
  CHESS_PIECE_META,
  chessPositionToKey,
  cloneChessPosition,
} from './constants';
import {
  applyChessMove,
  getAllLegalChessMoves,
  isChessInCheck,
} from './rules';
import { ChessMove, ChessPieceType, ChessPosition, ChessSide } from './types';
import { Difficulty } from '../core/types';

// Classic Piece-Square Tables (from WHITE's perspective; row 0 = rank 8, row 7 = rank 1)
const CHESS_PST: Record<ChessPieceType, number[][]> = {
  pawn: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [12, 12, 22, 32, 32, 22, 12, 12],
    [6, 6, 12, 27, 27, 12, 6, 6],
    [0, 0, 4, 24, 24, 4, 0, 0],
    [5, -4, -8, 2, 2, -8, -4, 5],
    [5, 10, 10, -20, -20, 10, 10, 5],
    [0, 0, 0, 0, 0, 0, 0, 0],
  ],
  knight: [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 2, 2, 0, -20, -40],
    [-30, 4, 12, 16, 16, 12, 4, -30],
    [-30, 6, 16, 22, 22, 16, 6, -30],
    [-30, 4, 16, 22, 22, 16, 4, -30],
    [-30, 6, 12, 16, 16, 12, 6, -30],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-50, -40, -30, -30, -30, -30, -40, -50],
  ],
  bishop: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 6, 12, 12, 6, 0, -10],
    [-10, 6, 8, 12, 12, 8, 6, -10],
    [-10, 2, 12, 12, 12, 12, 2, -10],
    [-10, 10, 10, 10, 10, 10, 10, -10],
    [-10, 6, 0, 0, 0, 0, 6, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20],
  ],
  rook: [
    [0, 0, 0, 2, 2, 0, 0, 0],
    [6, 12, 12, 12, 12, 12, 12, 6],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [-4, 0, 0, 0, 0, 0, 0, -4],
    [0, 0, 4, 8, 8, 4, 0, 0],
  ],
  queen: [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 6, 6, 6, 6, 0, -10],
    [-5, 0, 6, 8, 8, 6, 0, -5],
    [0, 0, 6, 8, 8, 6, 0, -5],
    [-10, 5, 6, 6, 6, 6, 0, -10],
    [-10, 0, 5, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20],
  ],
  king: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [20, 20, 0, 0, 0, 0, 20, 20],
    [20, 32, 12, 0, 0, 12, 32, 20],
  ],
};

function evaluateChessPosition(pos: ChessPosition, perspective: ChessSide): number {
  let score = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = pos.board[r][c];
      if (!p) continue;
      const pstRow = p.side === 'white' ? r : 7 - r;
      const val = CHESS_PIECE_META[p.type].baseValue + CHESS_PST[p.type][pstRow][c];
      if (p.type === 'bishop') {
        if (p.side === 'white') whiteBishops++;
        else blackBishops++;
      }
      if (p.side === perspective) score += val;
      else score -= val;
    }
  }

  // Bishop pair bonus
  if (whiteBishops >= 2) score += perspective === 'white' ? 35 : -35;
  if (blackBishops >= 2) score += perspective === 'black' ? 35 : -35;

  return score;
}

function moveKey(m: ChessMove): string {
  return `${m.from.row},${m.from.col}-${m.to.row},${m.to.col}${m.promotion ?? ''}`;
}

function orderMove(m: ChessMove, pvKey: string | null): number {
  if (pvKey && moveKey(m) === pvKey) return 1_000_000;
  let s = 0;
  if (m.captured) {
    s +=
      10_000 +
      CHESS_PIECE_META[m.captured.type].baseValue * 10 -
      CHESS_PIECE_META[m.pieceType].baseValue;
  }
  if (m.promotion) s += 8_000 + (m.promotion === 'queen' ? 900 : 200);
  if (m.isCastling) s += 350;
  return s;
}

const CHESS_OPENING_BOOK: Record<string, string[]> = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['e4', 'd4', 'Nf3', 'c4'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3': ['e5', 'c5', 'e6', 'c6'],
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq d3': ['d5', 'Nf6'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6': ['Nf3', 'Bc4'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -': ['Nc6', 'Nf6'],
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq -': ['Bc4', 'Bb5'],
};

interface ChessSearchCfg {
  maxDepth: number;
  timeBudgetMs: number;
  qDepth: number;
  randomness: number;
  useBook: boolean;
}

const CHESS_DIFF_CFG: Record<Difficulty, ChessSearchCfg> = {
  easy: { maxDepth: 2, timeBudgetMs: 300, qDepth: 0, randomness: 95, useBook: false },
  medium: { maxDepth: 3, timeBudgetMs: 700, qDepth: 2, randomness: 16, useBook: true },
  hard: { maxDepth: 4, timeBudgetMs: 1450, qDepth: 3, randomness: 0, useBook: true },
  master: { maxDepth: 5, timeBudgetMs: 2400, qDepth: 4, randomness: 0, useBook: true },
};

interface TTEntry {
  depth: number;
  score: number;
  flag: 'exact' | 'lower' | 'upper';
  bestMoveKey?: string;
}

export interface ChessAISearchResult {
  move: ChessMove | null;
  score: number;
  depthReached: number;
  nodes: number;
}

export function findBestChessMove(
  inputPos: ChessPosition,
  difficulty: Difficulty
): ChessAISearchResult {
  const pos = cloneChessPosition(inputPos);
  const cfg = CHESS_DIFF_CFG[difficulty];
  const rootMoves = getAllLegalChessMoves(pos, pos.turn, true);

  if (rootMoves.length === 0) {
    return { move: null, score: 0, depthReached: 0, nodes: 0 };
  }
  if (rootMoves.length === 1) {
    return { move: rootMoves[0], score: 0, depthReached: 1, nodes: 1 };
  }

  // Opening Book lookup
  if (cfg.useBook) {
    const key = chessPositionToKey(pos);
    const bookSans = CHESS_OPENING_BOOK[key];
    if (bookSans && bookSans.length > 0) {
      const san = bookSans[Math.floor(Math.random() * bookSans.length)];
      const found = rootMoves.find((m) => m.san.replace(/[+#]/g, '') === san);
      if (found) {
        return { move: found, score: 25, depthReached: 0, nodes: 1 };
      }
    }
  }

  const startTime = Date.now();
  const deadline = startTime + cfg.timeBudgetMs;
  const tt = new Map<string, TTEntry>();
  let nodes = 0;
  let aborted = false;

  const quiescence = (
    curPos: ChessPosition,
    alpha: number,
    beta: number,
    qDepth: number
  ): number => {
    nodes++;
    if ((nodes & 255) === 0 && Date.now() > deadline) {
      aborted = true;
      return 0;
    }

    const standPat = evaluateChessPosition(curPos, curPos.turn);
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    if (qDepth <= 0) return alpha;

    const captures = getAllLegalChessMoves(curPos, curPos.turn, false).filter(
      (m) => m.captured || m.promotion === 'queen'
    );
    captures.sort((a, b) => orderMove(b, null) - orderMove(a, null));

    for (const m of captures) {
      const next = applyChessMove(curPos, m);
      const score = -quiescence(next, -beta, -alpha, qDepth - 1);
      if (aborted) return 0;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  };

  const negamax = (
    curPos: ChessPosition,
    depth: number,
    alpha: number,
    beta: number,
    ply: number
  ): number => {
    nodes++;
    if ((nodes & 255) === 0 && Date.now() > deadline) {
      aborted = true;
      return 0;
    }

    const alphaOrig = alpha;
    const key = chessPositionToKey(curPos);
    const cached = tt.get(key);
    if (cached && cached.depth >= depth) {
      if (cached.flag === 'exact') return cached.score;
      if (cached.flag === 'lower') alpha = Math.max(alpha, cached.score);
      else if (cached.flag === 'upper') beta = Math.min(beta, cached.score);
      if (alpha >= beta) return cached.score;
    }

    const inCheck = isChessInCheck(curPos.board, curPos.turn);
    if (depth === 0) {
      if (inCheck) {
        const evasions = getAllLegalChessMoves(curPos, curPos.turn, false);
        if (evasions.length === 0) return -50000 + ply * 100;
      }
      if (cfg.qDepth > 0) return quiescence(curPos, alpha, beta, cfg.qDepth);
      return evaluateChessPosition(curPos, curPos.turn);
    }

    const moves = getAllLegalChessMoves(curPos, curPos.turn, false);
    if (moves.length === 0) {
      // Checkmate loses; Stalemate is a draw (0)!
      return inCheck ? -50000 + ply * 100 : 0;
    }

    const pvKey = cached?.bestMoveKey ?? null;
    moves.sort((a, b) => orderMove(b, pvKey) - orderMove(a, pvKey));

    let bestScore = -Infinity;
    let bestKey: string | undefined;

    for (const m of moves) {
      const next = applyChessMove(curPos, m);
      const score = -negamax(next, depth - 1, -beta, -alpha, ply + 1);
      if (aborted) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestKey = moveKey(m);
      }
      if (score > alpha) alpha = score;
      if (alpha >= beta) break;
    }

    if (tt.size < 45000) {
      let flag: 'exact' | 'lower' | 'upper' = 'exact';
      if (bestScore <= alphaOrig) flag = 'upper';
      else if (bestScore >= beta) flag = 'lower';
      tt.set(key, { depth, score: bestScore, flag, bestMoveKey: bestKey });
    }

    return bestScore;
  };

  let bestMove = rootMoves[0];
  let bestOverallScore = -Infinity;
  let depthReached = 0;

  for (let depth = 1; depth <= cfg.maxDepth; depth++) {
    aborted = false;
    const prevKey = moveKey(bestMove);
    rootMoves.sort((a, b) => orderMove(b, prevKey) - orderMove(a, prevKey));

    let alpha = -100000;
    const beta = 100000;
    let iterBestMove = rootMoves[0];
    let iterBestScore = -Infinity;
    const scored: { move: ChessMove; score: number }[] = [];

    for (const m of rootMoves) {
      const next = applyChessMove(pos, m);
      const searchAlpha = cfg.randomness > 20 ? -100000 : alpha;
      const score = -negamax(next, depth - 1, -beta, -searchAlpha, 1);
      if (aborted) break;

      scored.push({ move: m, score });
      if (score > iterBestScore) {
        iterBestScore = score;
        iterBestMove = m;
      }
      if (score > alpha) alpha = score;
    }

    if (!aborted) {
      if (cfg.randomness > 0 && Math.abs(iterBestScore) < 30000 && scored.length > 1) {
        const nearBest = scored.filter((e) => e.score >= iterBestScore - cfg.randomness);
        const picked = nearBest[Math.floor(Math.random() * nearBest.length)];
        bestMove = picked.move;
        bestOverallScore = picked.score;
      } else {
        bestMove = iterBestMove;
        bestOverallScore = iterBestScore;
      }
      depthReached = depth;
      if (Math.abs(bestOverallScore) > 40000) break;
    } else {
      break;
    }

    if (Date.now() - startTime > cfg.timeBudgetMs * 0.55) break;
  }

  return {
    move: bestMove,
    score: bestOverallScore,
    depthReached,
    nodes,
  };
}
