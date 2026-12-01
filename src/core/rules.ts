import {
  BOARD_COLS,
  BOARD_ROWS,
  cloneBoard,
  getPieceNameVi,
  oppositeSide,
  PIECE_META,
} from './constants';
import { BlockedHint, BoardGrid, Move, Piece, Pos, Side } from './types';

export function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_ROWS && col >= 0 && col < BOARD_COLS;
}

export function inPalace(row: number, col: number, side: Side): boolean {
  if (col < 3 || col > 5) return false;
  return side === 'red' ? row >= 7 && row <= 9 : row >= 0 && row <= 2;
}

export function hasCrossedRiver(row: number, side: Side): boolean {
  return side === 'red' ? row <= 4 : row >= 5;
}

export function findGeneral(board: BoardGrid, side: Side): Piece | null {
  const rStart = side === 'red' ? 7 : 0;
  const rEnd = side === 'red' ? 9 : 2;
  for (let r = rStart; r <= rEnd; r++) {
    for (let c = 3; c <= 5; c++) {
      const p = board[r][c];
      if (p && p.side === side && p.type === 'general') {
        return p;
      }
    }
  }
  return null;
}

/**
 * Flying General rule (Lộ Mặt Tướng):
 * The two generals cannot face each other on the same file with no pieces in between.
 */
export function areGeneralsFacing(board: BoardGrid): boolean {
  const redGen = findGeneral(board, 'red');
  const blackGen = findGeneral(board, 'black');
  if (!redGen || !blackGen) return false;
  if (redGen.col !== blackGen.col) return false;

  const col = redGen.col;
  for (let r = blackGen.row + 1; r < redGen.row; r++) {
    if (board[r][col] !== null) return false;
  }
  return true;
}

/**
 * Fast attack detection for a given side's general.
 * Checks chariots, cannons, horses, soldiers, and flying general directly from the general's square.
 */
export function isInCheck(board: BoardGrid, side: Side): boolean {
  const gen = findGeneral(board, side);
  if (!gen) return true;

  if (areGeneralsFacing(board)) return true;

  const enemy = oppositeSide(side);
  const gr = gen.row;
  const gc = gen.col;

  // 1) Orthogonal rays: Chariot (0 screens) & Cannon (1 screen)
  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of dirs) {
    let r = gr + dr;
    let c = gc + dc;
    let screens = 0;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (screens === 0) {
          if (p.side === enemy && p.type === 'chariot') return true;
          screens = 1;
        } else if (screens === 1) {
          if (p.side === enemy && p.type === 'cannon') return true;
          break;
        }
      }
      r += dr;
      c += dc;
    }
  }

  // 2) Enemy Horse attacking general
  // Horse at (hr, hc) attacks (gr, gc) if its leg square (adjacent orthogonally to horse) is empty.
  const horseChecks: [number, number, number, number][] = [
    [-2, -1, -1, -1],
    [-2, 1, -1, 1],
    [2, -1, 1, -1],
    [2, 1, 1, 1],
    [-1, -2, -1, -1],
    [1, -2, 1, -1],
    [-1, 2, -1, 1],
    [1, 2, 1, 1],
  ];
  for (const [dr, dc, lr, lc] of horseChecks) {
    const hr = gr + dr;
    const hc = gc + dc;
    if (!inBounds(hr, hc)) continue;
    const p = board[hr][hc];
    if (p && p.side === enemy && p.type === 'horse') {
      // Horse's blocking leg is 1 orthogonal step from the horse toward the general
      // which equals (gr + lr, gc + lc)!
      if (board[gr + lr][gc + lc] === null) return true;
    }
  }

  // 3) Enemy Soldier attacking general
  // Red soldiers move UP (row - 1), so if our general is Black, a Red soldier attacks from (gr + 1, gc) or (gr, gc ± 1)
  // Black soldiers move DOWN (row + 1), so if our general is Red, a Black soldier attacks from (gr - 1, gc) or (gr, gc ± 1)
  const forwardSourceRow = side === 'red' ? gr - 1 : gr + 1;
  if (inBounds(forwardSourceRow, gc)) {
    const p = board[forwardSourceRow][gc];
    if (p && p.side === enemy && p.type === 'soldier') return true;
  }
  for (const dc of [-1, 1]) {
    const sc = gc + dc;
    if (inBounds(gr, sc)) {
      const p = board[gr][sc];
      if (p && p.side === enemy && p.type === 'soldier' && hasCrossedRiver(gr, enemy)) {
        return true;
      }
    }
  }

  return false;
}

interface RawCandidate {
  to: Pos;
  cannonScreen?: Pos;
}

function generatePseudoCandidates(board: BoardGrid, piece: Piece): RawCandidate[] {
  const res: RawCandidate[] = [];
  const { row, col, side, type } = piece;

  const canLand = (r: number, c: number) => {
    if (!inBounds(r, c)) return false;
    const target = board[r][c];
    return !target || target.side !== side;
  };

  switch (type) {
    case 'general': {
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (const [dr, dc] of dirs) {
        const nr = row + dr;
        const nc = col + dc;
        if (inPalace(nr, nc, side) && canLand(nr, nc)) {
          res.push({ to: { row: nr, col: nc } });
        }
      }
      break;
    }

    case 'advisor': {
      const dirs = [
        [-1, -1],
        [-1, 1],
        [1, -1],
        [1, 1],
      ];
      for (const [dr, dc] of dirs) {
        const nr = row + dr;
        const nc = col + dc;
        if (inPalace(nr, nc, side) && canLand(nr, nc)) {
          res.push({ to: { row: nr, col: nc } });
        }
      }
      break;
    }

    case 'elephant': {
      const dirs = [
        [-2, -2],
        [-2, 2],
        [2, -2],
        [2, 2],
      ];
      for (const [dr, dc] of dirs) {
        const nr = row + dr;
        const nc = col + dc;
        if (!inBounds(nr, nc)) continue;
        // Elephant cannot cross river
        if (side === 'red' && nr < 5) continue;
        if (side === 'black' && nr > 4) continue;
        // Elephant eye must be clear
        if (board[row + dr / 2][col + dc / 2] !== null) continue;
        if (canLand(nr, nc)) {
          res.push({ to: { row: nr, col: nc } });
        }
      }
      break;
    }

    case 'horse': {
      const jumps: [number, number, number, number][] = [
        [-2, -1, -1, 0],
        [-2, 1, -1, 0],
        [2, -1, 1, 0],
        [2, 1, 1, 0],
        [-1, -2, 0, -1],
        [1, -2, 0, -1],
        [-1, 2, 0, 1],
        [1, 2, 0, 1],
      ];
      for (const [dr, dc, legR, legC] of jumps) {
        const nr = row + dr;
        const nc = col + dc;
        if (!inBounds(nr, nc)) continue;
        // Horse leg must be clear
        if (board[row + legR][col + legC] !== null) continue;
        if (canLand(nr, nc)) {
          res.push({ to: { row: nr, col: nc } });
        }
      }
      break;
    }

    case 'chariot': {
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (const [dr, dc] of dirs) {
        let nr = row + dr;
        let nc = col + dc;
        while (inBounds(nr, nc)) {
          const target = board[nr][nc];
          if (!target) {
            res.push({ to: { row: nr, col: nc } });
          } else {
            if (target.side !== side) {
              res.push({ to: { row: nr, col: nc } });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case 'cannon': {
      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];
      for (const [dr, dc] of dirs) {
        let nr = row + dr;
        let nc = col + dc;
        let screen: Pos | null = null;
        while (inBounds(nr, nc)) {
          const target = board[nr][nc];
          if (!screen) {
            if (!target) {
              res.push({ to: { row: nr, col: nc } });
            } else {
              screen = { row: nr, col: nc };
            }
          } else if (target) {
            if (target.side !== side) {
              res.push({ to: { row: nr, col: nc }, cannonScreen: screen });
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case 'soldier': {
      const forward = side === 'red' ? -1 : 1;
      if (canLand(row + forward, col)) {
        res.push({ to: { row: row + forward, col } });
      }
      if (hasCrossedRiver(row, side)) {
        if (canLand(row, col - 1)) res.push({ to: { row, col: col - 1 } });
        if (canLand(row, col + 1)) res.push({ to: { row, col: col + 1 } });
      }
      break;
    }
  }

  return res;
}

/**
 * Returns visual hints for Horse legs / Elephant eyes currently blocked by another piece.
 */
export function getBlockedHints(board: BoardGrid, piece: Piece): BlockedHint[] {
  const hints: BlockedHint[] = [];
  const { row, col, side, type } = piece;

  if (type === 'horse') {
    const jumps: [number, number, number, number][] = [
      [-2, -1, -1, 0],
      [-2, 1, -1, 0],
      [2, -1, 1, 0],
      [2, 1, 1, 0],
      [-1, -2, 0, -1],
      [1, -2, 0, -1],
      [-1, 2, 0, 1],
      [1, 2, 0, 1],
    ];
    for (const [dr, dc, legR, legC] of jumps) {
      const nr = row + dr;
      const nc = col + dc;
      if (!inBounds(nr, nc)) continue;
      const lr = row + legR;
      const lc = col + legC;
      if (board[lr][lc] !== null) {
        const dest = board[nr][nc];
        if (!dest || dest.side !== side) {
          hints.push({
            blockerPos: { row: lr, col: lc },
            blockedTarget: { row: nr, col: nc },
            reason: 'horse_leg',
          });
        }
      }
    }
  } else if (type === 'elephant') {
    const dirs = [
      [-2, -2],
      [-2, 2],
      [2, -2],
      [2, 2],
    ];
    for (const [dr, dc] of dirs) {
      const nr = row + dr;
      const nc = col + dc;
      if (!inBounds(nr, nc)) continue;
      if (side === 'red' && nr < 5) continue;
      if (side === 'black' && nr > 4) continue;
      const er = row + dr / 2;
      const ec = col + dc / 2;
      if (board[er][ec] !== null) {
        const dest = board[nr][nc];
        if (!dest || dest.side !== side) {
          hints.push({
            blockerPos: { row: er, col: ec },
            blockedTarget: { row: nr, col: nc },
            reason: 'elephant_eye',
          });
        }
      }
    }
  }

  return hints;
}

/**
 * Traditional Vietnamese Xiangqi notation (e.g. "Pháo 2 bình 5" / "P2-5", "Mã 8 tấn 7" / "M8.7")
 */
export function formatXiangqiNotation(
  board: BoardGrid,
  piece: Piece,
  to: Pos
): { full: string; short: string } {
  const { side, type, row: fr, col: fc } = piece;
  const { row: tr, col: tc } = to;

  // Red numbers files 1..9 from right to left; Black numbers 1..9 from left to right
  const fileNum = (col: number) => (side === 'red' ? 9 - col : col + 1);
  const startFile = fileNum(fc);
  const endFile = fileNum(tc);

  // Check if another friendly piece of the same type shares the same column (Tiền / Hậu)
  let prefixFull = '';
  let prefixShort = '';
  const sameFilePeers: Piece[] = [];
  for (let r = 0; r < BOARD_ROWS; r++) {
    const p = board[r][fc];
    if (p && p.side === side && p.type === type) {
      sameFilePeers.push(p);
    }
  }
  if (sameFilePeers.length >= 2) {
    // Front piece is closer to enemy side
    sameFilePeers.sort((a, b) => (side === 'red' ? a.row - b.row : b.row - a.row));
    const idx = sameFilePeers.findIndex((p) => p.id === piece.id);
    if (sameFilePeers.length === 2) {
      prefixFull = idx === 0 ? 'Tiền ' : 'Hậu ';
      prefixShort = idx === 0 ? '+' : '-';
    } else {
      prefixFull = `${idx + 1} `;
      prefixShort = `${idx + 1}`;
    }
  }

  const nameFull = getPieceNameVi(type, side);
  const nameShort = PIECE_META[type].shortVi;

  const isHorizontal = fr === tr;
  const isAdvancing = side === 'red' ? tr < fr : tr > fr;
  const stepDist = Math.abs(tr - fr);

  const isDiagonalPiece = type === 'horse' || type === 'elephant' || type === 'advisor';
  const targetVal = isHorizontal || isDiagonalPiece ? endFile : stepDist;

  let actionFull = 'bình';
  let actionShort = '-';
  if (!isHorizontal) {
    actionFull = isAdvancing ? 'tấn' : 'thoái';
    actionShort = isAdvancing ? '.' : '/';
  }

  const headFull = prefixFull ? `${prefixFull}${nameFull}` : `${nameFull} ${startFile}`;
  const headShort = prefixShort ? `${prefixShort}${nameShort}` : `${nameShort}${startFile}`;

  return {
    full: `${headFull} ${actionFull} ${targetVal}`,
    short: `${headShort}${actionShort}${targetVal}`,
  };
}

export function applyMoveInPlace(board: BoardGrid, from: Pos, to: Pos): Piece | null {
  const piece = board[from.row][from.col];
  if (!piece) return null;
  const captured = board[to.row][to.col];
  board[from.row][from.col] = null;
  piece.row = to.row;
  piece.col = to.col;
  board[to.row][to.col] = piece;
  return captured;
}

export function undoMoveInPlace(
  board: BoardGrid,
  from: Pos,
  to: Pos,
  captured: Piece | null
): void {
  const piece = board[to.row][to.col];
  if (!piece) return;
  piece.row = from.row;
  piece.col = from.col;
  board[from.row][from.col] = piece;
  board[to.row][to.col] = captured;
}

export function applyMoveImmutable(board: BoardGrid, move: Move): BoardGrid {
  const next = cloneBoard(board);
  applyMoveInPlace(next, move.from, move.to);
  return next;
}

export function getLegalMovesForPiece(board: BoardGrid, piece: Piece): Move[] {
  const candidates = generatePseudoCandidates(board, piece);
  const legal: Move[] = [];
  const enemy = oppositeSide(piece.side);

  for (const cand of candidates) {
    const from: Pos = { row: piece.row, col: piece.col };
    const to = cand.to;
    const target = board[to.row][to.col];
    const capturedSnapshot = target ? { ...target } : undefined;

    // Test move in place for zero-allocation speed
    const cap = applyMoveInPlace(board, from, to);
    const leavesOwnInCheck = isInCheck(board, piece.side);
    const givesCheck = !leavesOwnInCheck && isInCheck(board, enemy);
    undoMoveInPlace(board, from, to, cap);

    if (!leavesOwnInCheck) {
      const { full, short } = formatXiangqiNotation(board, piece, to);
      const crossedRiver =
        piece.type === 'soldier' &&
        !hasCrossedRiver(from.row, piece.side) &&
        hasCrossedRiver(to.row, piece.side);

      legal.push({
        pieceId: piece.id,
        pieceType: piece.type,
        side: piece.side,
        from,
        to,
        captured: capturedSnapshot,
        cannonScreen: cand.cannonScreen,
        crossedRiver,
        givesCheck,
        notation: full,
        notationShort: short,
      });
    }
  }

  return legal;
}

export function getAllLegalMoves(board: BoardGrid, side: Side): Move[] {
  const moves: Move[] = [];
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const p = board[r][c];
      if (p && p.side === side) {
        const pieceMoves = getLegalMovesForPiece(board, p);
        for (let i = 0; i < pieceMoves.length; i++) {
          moves.push(pieceMoves[i]);
        }
      }
    }
  }
  return moves;
}

export function hasInsufficientAttackingMaterial(board: BoardGrid): boolean {
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (
        p.type === 'chariot' ||
        p.type === 'cannon' ||
        p.type === 'horse' ||
        p.type === 'soldier'
      ) {
        return false;
      }
    }
  }
  return true;
}

export function evaluateGameEnd(
  board: BoardGrid,
  sideToMove: Side,
  movesWithoutCapture: number,
  positionCounts: Record<string, number>,
  currentPositionKey: string
): {
  status: 'playing' | 'red_win' | 'black_win' | 'draw';
  reason?:
    | 'checkmate'
    | 'stalemate'
    | 'draw_repetition'
    | 'draw_fifty_move'
    | 'draw_insufficient';
} {
  const legal = getAllLegalMoves(board, sideToMove);
  if (legal.length === 0) {
    // In Xiangqi, BOTH checkmate and stalemate (no legal moves) lose!
    const winner = sideToMove === 'red' ? 'black_win' : 'red_win';
    const inCheck = isInCheck(board, sideToMove);
    return { status: winner, reason: inCheck ? 'checkmate' : 'stalemate' };
  }

  if (hasInsufficientAttackingMaterial(board)) {
    return { status: 'draw', reason: 'draw_insufficient' };
  }

  if (movesWithoutCapture >= 120) {
    return { status: 'draw', reason: 'draw_fifty_move' };
  }

  if ((positionCounts[currentPositionKey] ?? 0) >= 3) {
    return { status: 'draw', reason: 'draw_repetition' };
  }

  return { status: 'playing' };
}
