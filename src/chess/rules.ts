import {
  CHESS_PIECE_META,
  CHESS_SIZE,
  cloneChessPosition,
  FILE_LETTERS,
  oppositeChessSide,
  posToAlgebraic,
} from './constants';
import {
  ChessEndReason,
  ChessGrid,
  ChessMove,
  ChessPiece,
  ChessPosition,
  ChessSide,
  ChessStatus,
  PromotionType,
} from './types';
import { Pos } from '../core/types';

export function inChessBounds(r: number, c: number): boolean {
  return r >= 0 && r < CHESS_SIZE && c >= 0 && c < CHESS_SIZE;
}

export function findKing(board: ChessGrid, side: ChessSide): ChessPiece | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.side === side && p.type === 'king') return p;
    }
  }
  return null;
}

/**
 * Checks whether square (row, col) is attacked by `bySide`.
 */
export function isSquareAttacked(
  board: ChessGrid,
  row: number,
  col: number,
  bySide: ChessSide
): boolean {
  // 1) Pawn attacks
  const pawnSrcRow = bySide === 'white' ? row + 1 : row - 1;
  if (inChessBounds(pawnSrcRow, col - 1)) {
    const p = board[pawnSrcRow][col - 1];
    if (p && p.side === bySide && p.type === 'pawn') return true;
  }
  if (inChessBounds(pawnSrcRow, col + 1)) {
    const p = board[pawnSrcRow][col + 1];
    if (p && p.side === bySide && p.type === 'pawn') return true;
  }

  // 2) Knight attacks
  const knightOffsets = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const nr = row + dr;
    const nc = col + dc;
    if (!inChessBounds(nr, nc)) continue;
    const p = board[nr][nc];
    if (p && p.side === bySide && p.type === 'knight') return true;
  }

  // 3) King adjacent attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (!inChessBounds(nr, nc)) continue;
      const p = board[nr][nc];
      if (p && p.side === bySide && p.type === 'king') return true;
    }
  }

  // 4) Orthogonal rays: Rook / Queen
  const ortho = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (const [dr, dc] of ortho) {
    let nr = row + dr;
    let nc = col + dc;
    while (inChessBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.side === bySide && (p.type === 'rook' || p.type === 'queen')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  // 5) Diagonal rays: Bishop / Queen
  const diag = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  for (const [dr, dc] of diag) {
    let nr = row + dr;
    let nc = col + dc;
    while (inChessBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p) {
        if (p.side === bySide && (p.type === 'bishop' || p.type === 'queen')) return true;
        break;
      }
      nr += dr;
      nc += dc;
    }
  }

  return false;
}

export function isChessInCheck(board: ChessGrid, side: ChessSide): boolean {
  const king = findKing(board, side);
  if (!king) return true;
  return isSquareAttacked(board, king.row, king.col, oppositeChessSide(side));
}

export function applyChessMove(pos: ChessPosition, move: ChessMove): ChessPosition {
  const next = cloneChessPosition(pos);
  const { board, castling } = next;

  const moving = board[move.from.row][move.from.col];
  if (!moving) return next;

  // Remove captured piece (handles En Passant where capturedPos != to)
  if (move.isEnPassant && move.capturedPos) {
    board[move.capturedPos.row][move.capturedPos.col] = null;
  }

  // Move piece
  board[move.from.row][move.from.col] = null;
  moving.row = move.to.row;
  moving.col = move.to.col;
  if (move.promotion) {
    moving.type = move.promotion;
  }
  board[move.to.row][move.to.col] = moving;

  // Move rook during castling
  if (move.isCastling && move.castlingRookFrom && move.castlingRookTo) {
    const rook = board[move.castlingRookFrom.row][move.castlingRookFrom.col];
    if (rook) {
      board[move.castlingRookFrom.row][move.castlingRookFrom.col] = null;
      rook.row = move.castlingRookTo.row;
      rook.col = move.castlingRookTo.col;
      board[move.castlingRookTo.row][move.castlingRookTo.col] = rook;
    }
  }

  // Update castling rights
  if (move.pieceType === 'king') {
    if (move.side === 'white') {
      castling.whiteKingSide = false;
      castling.whiteQueenSide = false;
    } else {
      castling.blackKingSide = false;
      castling.blackQueenSide = false;
    }
  }
  if (move.from.row === 7 && move.from.col === 7) castling.whiteKingSide = false;
  if (move.from.row === 7 && move.from.col === 0) castling.whiteQueenSide = false;
  if (move.from.row === 0 && move.from.col === 7) castling.blackKingSide = false;
  if (move.from.row === 0 && move.from.col === 0) castling.blackQueenSide = false;
  // Also strip rights if a corner rook is captured
  if (move.to.row === 7 && move.to.col === 7) castling.whiteKingSide = false;
  if (move.to.row === 7 && move.to.col === 0) castling.whiteQueenSide = false;
  if (move.to.row === 0 && move.to.col === 7) castling.blackKingSide = false;
  if (move.to.row === 0 && move.to.col === 0) castling.blackQueenSide = false;

  // En passant target square
  if (move.pieceType === 'pawn' && Math.abs(move.to.row - move.from.row) === 2) {
    next.enPassantTarget = {
      row: (move.from.row + move.to.row) / 2,
      col: move.from.col,
    };
  } else {
    next.enPassantTarget = null;
  }

  // Clocks & turn
  next.halfMoveClock =
    move.pieceType === 'pawn' || move.captured ? 0 : pos.halfMoveClock + 1;
  if (pos.turn === 'black') {
    next.fullMoveNumber = pos.fullMoveNumber + 1;
  }
  next.turn = oppositeChessSide(pos.turn);

  return next;
}

const PROMO_TYPES: PromotionType[] = ['queen', 'rook', 'bishop', 'knight'];

function generatePseudoMovesForPiece(pos: ChessPosition, piece: ChessPiece): ChessMove[] {
  const { board, castling, enPassantTarget } = pos;
  const { row, col, side, type } = piece;
  const enemy = oppositeChessSide(side);
  const out: ChessMove[] = [];

  const pushMove = (
    to: Pos,
    extra: Partial<ChessMove> = {}
  ) => {
    const directTarget = board[to.row][to.col];
    const captured = extra.captured ?? (directTarget ? { ...directTarget } : undefined);
    const capturedPos = extra.capturedPos ?? (captured ? { row: to.row, col: to.col } : undefined);

    const destAlg = posToAlgebraic(to.row, to.col);
    const meta = CHESS_PIECE_META[type];
    let san = '';
    let labelVi = '';

    if (extra.isCastling === 'kingside') {
      san = 'O-O';
      labelVi = 'Nhập thành cánh Vua';
    } else if (extra.isCastling === 'queenside') {
      san = 'O-O-O';
      labelVi = 'Nhập thành cánh Hậu';
    } else {
      const capMark = captured ? 'x' : '';
      if (type === 'pawn') {
        san = captured ? `${FILE_LETTERS[col]}x${destAlg}` : destAlg;
      } else {
        san = `${meta.sanLetter}${capMark}${destAlg}`;
      }
      if (extra.promotion) {
        san += `=${CHESS_PIECE_META[extra.promotion].sanLetter}`;
        labelVi = `Tốt ${destAlg} → ${CHESS_PIECE_META[extra.promotion].nameVi}`;
      } else {
        labelVi = `${meta.nameVi} ${captured ? 'ăn ' : ''}${destAlg}`;
      }
    }

    out.push({
      pieceId: piece.id,
      pieceType: type,
      side,
      from: { row, col },
      to,
      captured,
      capturedPos,
      san,
      labelVi,
      ...extra,
    });
  };

  switch (type) {
    case 'pawn': {
      const dir = side === 'white' ? -1 : 1;
      const startRow = side === 'white' ? 6 : 1;
      const promoRow = side === 'white' ? 0 : 7;

      const oneStep = row + dir;
      if (inChessBounds(oneStep, col) && !board[oneStep][col]) {
        if (oneStep === promoRow) {
          for (const promo of PROMO_TYPES) {
            pushMove({ row: oneStep, col }, { promotion: promo });
          }
        } else {
          pushMove({ row: oneStep, col });
          const twoStep = row + dir * 2;
          if (row === startRow && !board[twoStep][col]) {
            pushMove({ row: twoStep, col });
          }
        }
      }

      // Diagonal captures & En Passant
      for (const dc of [-1, 1]) {
        const nc = col + dc;
        if (!inChessBounds(oneStep, nc)) continue;
        const target = board[oneStep][nc];
        if (target && target.side === enemy) {
          if (oneStep === promoRow) {
            for (const promo of PROMO_TYPES) {
              pushMove({ row: oneStep, col: nc }, { promotion: promo });
            }
          } else {
            pushMove({ row: oneStep, col: nc });
          }
        } else if (
          enPassantTarget &&
          enPassantTarget.row === oneStep &&
          enPassantTarget.col === nc
        ) {
          const epVictim = board[row][nc];
          if (epVictim && epVictim.side === enemy && epVictim.type === 'pawn') {
            pushMove(
              { row: oneStep, col: nc },
              {
                isEnPassant: true,
                captured: { ...epVictim },
                capturedPos: { row, col: nc },
              }
            );
          }
        }
      }
      break;
    }

    case 'knight': {
      const jumps = [
        [-2, -1],
        [-2, 1],
        [-1, -2],
        [-1, 2],
        [1, -2],
        [1, 2],
        [2, -1],
        [2, 1],
      ];
      for (const [dr, dc] of jumps) {
        const nr = row + dr;
        const nc = col + dc;
        if (!inChessBounds(nr, nc)) continue;
        const t = board[nr][nc];
        if (!t || t.side === enemy) pushMove({ row: nr, col: nc });
      }
      break;
    }

    case 'bishop':
    case 'rook':
    case 'queen': {
      const dirs: [number, number][] = [];
      if (type === 'rook' || type === 'queen') {
        dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      }
      if (type === 'bishop' || type === 'queen') {
        dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      }
      for (const [dr, dc] of dirs) {
        let nr = row + dr;
        let nc = col + dc;
        while (inChessBounds(nr, nc)) {
          const t = board[nr][nc];
          if (!t) {
            pushMove({ row: nr, col: nc });
          } else {
            if (t.side === enemy) pushMove({ row: nr, col: nc });
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
      break;
    }

    case 'king': {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = row + dr;
          const nc = col + dc;
          if (!inChessBounds(nr, nc)) continue;
          const t = board[nr][nc];
          if (!t || t.side === enemy) pushMove({ row: nr, col: nc });
        }
      }

      // Castling checks (must not be in check, pass through check, or land in check)
      const homeRow = side === 'white' ? 7 : 0;
      if (row === homeRow && col === 4 && !isSquareAttacked(board, homeRow, 4, enemy)) {
        const canKS = side === 'white' ? castling.whiteKingSide : castling.blackKingSide;
        if (canKS) {
          const rook = board[homeRow][7];
          if (
            rook &&
            rook.side === side &&
            rook.type === 'rook' &&
            !board[homeRow][5] &&
            !board[homeRow][6] &&
            !isSquareAttacked(board, homeRow, 5, enemy) &&
            !isSquareAttacked(board, homeRow, 6, enemy)
          ) {
            pushMove(
              { row: homeRow, col: 6 },
              {
                isCastling: 'kingside',
                castlingRookId: rook.id,
                castlingRookFrom: { row: homeRow, col: 7 },
                castlingRookTo: { row: homeRow, col: 5 },
              }
            );
          }
        }

        const canQS = side === 'white' ? castling.whiteQueenSide : castling.blackQueenSide;
        if (canQS) {
          const rook = board[homeRow][0];
          if (
            rook &&
            rook.side === side &&
            rook.type === 'rook' &&
            !board[homeRow][1] &&
            !board[homeRow][2] &&
            !board[homeRow][3] &&
            !isSquareAttacked(board, homeRow, 3, enemy) &&
            !isSquareAttacked(board, homeRow, 2, enemy)
          ) {
            pushMove(
              { row: homeRow, col: 2 },
              {
                isCastling: 'queenside',
                castlingRookId: rook.id,
                castlingRookFrom: { row: homeRow, col: 0 },
                castlingRookTo: { row: homeRow, col: 3 },
              }
            );
          }
        }
      }
      break;
    }
  }

  return out;
}

export function getLegalChessMovesForPiece(
  pos: ChessPosition,
  piece: ChessPiece,
  annotateCheck = true
): ChessMove[] {
  const pseudo = generatePseudoMovesForPiece(pos, piece);
  const legal: ChessMove[] = [];
  const enemy = oppositeChessSide(piece.side);

  for (const m of pseudo) {
    const nextPos = applyChessMove(pos, m);
    if (!isChessInCheck(nextPos.board, piece.side)) {
      if (annotateCheck) {
        const checksEnemy = isChessInCheck(nextPos.board, enemy);
        m.givesCheck = checksEnemy;
        if (checksEnemy && !m.san.endsWith('+')) {
          m.san += '+';
        }
      }
      legal.push(m);
    }
  }

  return legal;
}

export function getAllLegalChessMoves(
  pos: ChessPosition,
  side: ChessSide = pos.turn,
  annotateCheck = false
): ChessMove[] {
  const out: ChessMove[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = pos.board[r][c];
      if (p && p.side === side) {
        const ms = getLegalChessMovesForPiece(pos, p, annotateCheck);
        for (let i = 0; i < ms.length; i++) out.push(ms[i]);
      }
    }
  }
  return out;
}

export function hasInsufficientChessMaterial(board: ChessGrid): boolean {
  const minors: { side: ChessSide; type: 'bishop' | 'knight'; squareColor: number }[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.type === 'king') continue;
      if (p.type === 'pawn' || p.type === 'rook' || p.type === 'queen') return false;
      minors.push({ side: p.side, type: p.type, squareColor: (r + c) % 2 });
    }
  }
  if (minors.length <= 1) return true; // K vs K, K+B vs K, K+N vs K
  if (
    minors.length === 2 &&
    minors[0].type === 'bishop' &&
    minors[1].type === 'bishop' &&
    minors[0].squareColor === minors[1].squareColor
  ) {
    return true; // Same-colored bishops
  }
  return false;
}

export function evaluateChessEnd(
  pos: ChessPosition,
  positionCounts: Record<string, number>,
  posKey: string
): { status: ChessStatus; reason?: ChessEndReason } {
  const legal = getAllLegalChessMoves(pos, pos.turn, false);
  if (legal.length === 0) {
    if (isChessInCheck(pos.board, pos.turn)) {
      return {
        status: pos.turn === 'white' ? 'black_win' : 'white_win',
        reason: 'checkmate',
      };
    }
    // In Chess, Stalemate (Hòa Pat) is a DRAW!
    return { status: 'draw', reason: 'stalemate' };
  }

  if (hasInsufficientChessMaterial(pos.board)) {
    return { status: 'draw', reason: 'draw_insufficient' };
  }
  if (pos.halfMoveClock >= 100) {
    return { status: 'draw', reason: 'draw_fifty_move' };
  }
  if ((positionCounts[posKey] ?? 0) >= 3) {
    return { status: 'draw', reason: 'draw_repetition' };
  }

  return { status: 'playing' };
}
