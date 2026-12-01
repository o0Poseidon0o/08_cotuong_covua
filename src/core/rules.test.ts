import { describe, expect, it } from 'vitest';
import { BOARD_COLS, BOARD_ROWS, createInitialBoard } from './constants';
import {
  areGeneralsFacing,
  evaluateGameEnd,
  getAllLegalMoves,
  getBlockedHints,
  getLegalMovesForPiece,
  isInCheck,
} from './rules';
import { findBestMove } from './ai';
import { BoardGrid, Piece } from './types';

function emptyBoard(): BoardGrid {
  return Array.from({ length: BOARD_ROWS }, () =>
    Array.from({ length: BOARD_COLS }, () => null)
  );
}

function place(board: BoardGrid, piece: Piece) {
  board[piece.row][piece.col] = piece;
}

describe('Xiangqi Core Rules Engine', () => {
  it('initializes 32 pieces and generates 44 opening legal moves for Red', () => {
    const board = createInitialBoard();
    const redMoves = getAllLegalMoves(board, 'red');
    // Standard Xiangqi opening has exactly 44 legal moves!
    expect(redMoves.length).toBe(44);
  });

  it('enforces Horse leg blocking (Cản Mã) and reports blocking hints', () => {
    const board = emptyBoard();
    place(board, { id: 'rk', side: 'red', type: 'general', row: 9, col: 4 });
    place(board, { id: 'bk', side: 'black', type: 'general', row: 0, col: 3 });
    const horse: Piece = { id: 'rh', side: 'red', type: 'horse', row: 5, col: 4 };
    place(board, horse);
    // Block top leg at (4, 4)
    place(board, { id: 'bp', side: 'black', type: 'soldier', row: 4, col: 4 });

    const moves = getLegalMovesForPiece(board, horse);
    // Normally 8 moves; 2 upper moves blocked -> 6 moves
    expect(moves.length).toBe(6);
    expect(moves.some((m) => m.to.row === 3 && (m.to.col === 3 || m.to.col === 5))).toBe(false);

    const hints = getBlockedHints(board, horse);
    expect(hints.length).toBe(2);
    expect(hints[0].reason).toBe('horse_leg');
    expect(hints[0].blockerPos).toEqual({ row: 4, col: 4 });
  });

  it('enforces Elephant river boundary and eye blocking (Cản Tượng)', () => {
    const board = emptyBoard();
    place(board, { id: 'rk', side: 'red', type: 'general', row: 9, col: 4 });
    place(board, { id: 'bk', side: 'black', type: 'general', row: 0, col: 3 });
    const ele: Piece = { id: 're', side: 'red', type: 'elephant', row: 7, col: 4 };
    place(board, ele);
    // Block upper-right eye at (6, 5)
    place(board, { id: 'rp', side: 'red', type: 'soldier', row: 6, col: 5 });

    const moves = getLegalMovesForPiece(board, ele);
    // (5,2), (9,2), (9,6) valid; (5,6) blocked by eye -> 3 moves
    expect(moves.length).toBe(3);
    expect(moves.some((m) => m.to.row === 5 && m.to.col === 6)).toBe(false);
  });

  it('enforces Flying General rule (Lộ Mặt Tướng)', () => {
    const board = emptyBoard();
    place(board, { id: 'rk', side: 'red', type: 'general', row: 9, col: 4 });
    place(board, { id: 'bk', side: 'black', type: 'general', row: 0, col: 4 });
    const blocker: Piece = { id: 'rr', side: 'red', type: 'chariot', row: 5, col: 4 };
    place(board, blocker);

    expect(areGeneralsFacing(board)).toBe(false);
    const moves = getLegalMovesForPiece(board, blocker);
    // Chariot CANNOT leave col 4 because doing so exposes facing generals!
    expect(moves.every((m) => m.to.col === 4)).toBe(true);
  });

  it('enforces Cannon screen jump on capture and records cannonScreen position', () => {
    const board = emptyBoard();
    place(board, { id: 'rk', side: 'red', type: 'general', row: 9, col: 4 });
    place(board, { id: 'bk', side: 'black', type: 'general', row: 0, col: 3 });
    const cannon: Piece = { id: 'rc', side: 'red', type: 'cannon', row: 7, col: 1 };
    place(board, cannon);
    place(board, { id: 'screen', side: 'red', type: 'soldier', row: 5, col: 1 });
    place(board, { id: 'target', side: 'black', type: 'chariot', row: 2, col: 1 });

    const moves = getLegalMovesForPiece(board, cannon);
    const captureMove = moves.find((m) => m.to.row === 2 && m.to.col === 1);
    expect(captureMove).toBeDefined();
    expect(captureMove?.captured?.id).toBe('target');
    expect(captureMove?.cannonScreen).toEqual({ row: 5, col: 1 });
    // Cannot jump over screen to empty square (3, 1)
    expect(moves.some((m) => m.to.row === 3 && m.to.col === 1)).toBe(false);
  });

  it('detects checkmate accurately', () => {
    const board = emptyBoard();
    place(board, { id: 'bk', side: 'black', type: 'general', row: 0, col: 4 });
    place(board, { id: 'rk', side: 'red', type: 'general', row: 9, col: 4 });
    // Double rook checkmate on rank 0 & rank 1
    place(board, { id: 'rr1', side: 'red', type: 'chariot', row: 0, col: 0 });
    place(board, { id: 'rr2', side: 'red', type: 'chariot', row: 1, col: 8 });

    expect(isInCheck(board, 'black')).toBe(true);
    const end = evaluateGameEnd(board, 'black', 0, {}, 'test');
    expect(end.status).toBe('red_win');
    expect(end.reason).toBe('checkmate');
  });

  it('AI finds an immediate winning capture or mate', () => {
    const board = emptyBoard();
    place(board, { id: 'bk', side: 'black', type: 'general', row: 0, col: 4 });
    place(board, { id: 'rk', side: 'red', type: 'general', row: 9, col: 3 });
    place(board, { id: 'rr1', side: 'red', type: 'chariot', row: 2, col: 0 });
    place(board, { id: 'rr2', side: 'red', type: 'chariot', row: 1, col: 8 });

    const res = findBestMove(board, 'red', 'medium');
    expect(res.move).not.toBeNull();
    // Moving rr1 to (0, 0) delivers immediate mate!
    expect(res.move?.to).toEqual({ row: 0, col: 0 });
  });
});
