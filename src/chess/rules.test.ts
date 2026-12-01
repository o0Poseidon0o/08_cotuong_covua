import { describe, expect, it } from 'vitest';
import { createInitialChessPosition } from './constants';
import {
  applyChessMove,
  evaluateChessEnd,
  getAllLegalChessMoves,
  getLegalChessMovesForPiece,
  isChessInCheck,
} from './rules';
import { findBestChessMove } from './ai';
import { ChessGrid, ChessPiece, ChessPosition } from './types';

function emptyChessPos(turn: 'white' | 'black' = 'white'): ChessPosition {
  const board: ChessGrid = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => null)
  );
  return {
    board,
    turn,
    castling: {
      whiteKingSide: false,
      whiteQueenSide: false,
      blackKingSide: false,
      blackQueenSide: false,
    },
    enPassantTarget: null,
    halfMoveClock: 0,
    fullMoveNumber: 1,
  };
}

function put(pos: ChessPosition, p: ChessPiece) {
  pos.board[p.row][p.col] = p;
}

describe('Wizard Chess FIDE Rules & AI Engine', () => {
  it('generates exactly 20 opening legal moves for White', () => {
    const pos = createInitialChessPosition();
    const moves = getAllLegalChessMoves(pos, 'white');
    expect(moves.length).toBe(20);
  });

  it('allows kingside and queenside castling when path is clear and safe', () => {
    const pos = emptyChessPos('white');
    pos.castling.whiteKingSide = true;
    pos.castling.whiteQueenSide = true;
    const wk: ChessPiece = { id: 'wk', side: 'white', type: 'king', row: 7, col: 4 };
    put(pos, wk);
    put(pos, { id: 'wr1', side: 'white', type: 'rook', row: 7, col: 0 });
    put(pos, { id: 'wr2', side: 'white', type: 'rook', row: 7, col: 7 });
    put(pos, { id: 'bk', side: 'black', type: 'king', row: 0, col: 4 });

    const kingMoves = getLegalChessMovesForPiece(pos, wk);
    const ks = kingMoves.find((m) => m.isCastling === 'kingside');
    const qs = kingMoves.find((m) => m.isCastling === 'queenside');
    expect(ks).toBeDefined();
    expect(qs).toBeDefined();

    // Executing kingside castle moves BOTH King (to g1) and Rook (to f1)
    const after = applyChessMove(pos, ks!);
    expect(after.board[7][6]?.type).toBe('king');
    expect(after.board[7][5]?.type).toBe('rook');
    expect(after.board[7][7]).toBeNull();
  });

  it('supports En Passant capture cleanly', () => {
    const pos = emptyChessPos('black');
    put(pos, { id: 'wk', side: 'white', type: 'king', row: 7, col: 4 });
    put(pos, { id: 'bk', side: 'black', type: 'king', row: 0, col: 4 });
    put(pos, { id: 'wp', side: 'white', type: 'pawn', row: 3, col: 4 }); // e5
    const bp: ChessPiece = { id: 'bp', side: 'black', type: 'pawn', row: 1, col: 3 }; // d7
    put(pos, bp);

    // Black pushes d7 -> d5
    const bpMoves = getLegalChessMovesForPiece(pos, bp);
    const doublePush = bpMoves.find((m) => m.to.row === 3 && m.to.col === 3)!;
    const afterPush = applyChessMove(pos, doublePush);
    expect(afterPush.enPassantTarget).toEqual({ row: 2, col: 3 });

    const wp = afterPush.board[3][4]!;
    const wpMoves = getLegalChessMovesForPiece(afterPush, wp);
    const ep = wpMoves.find((m) => m.isEnPassant);
    expect(ep).toBeDefined();
    expect(ep?.to).toEqual({ row: 2, col: 3 });

    const afterEp = applyChessMove(afterPush, ep!);
    expect(afterEp.board[3][3]).toBeNull(); // Captured black pawn removed
    expect(afterEp.board[2][3]?.id).toBe('wp');
  });

  it('generates all 4 Pawn Promotion choices and promotes cleanly', () => {
    const pos = emptyChessPos('white');
    put(pos, { id: 'wk', side: 'white', type: 'king', row: 7, col: 4 });
    put(pos, { id: 'bk', side: 'black', type: 'king', row: 0, col: 7 });
    const wp: ChessPiece = { id: 'wp', side: 'white', type: 'pawn', row: 1, col: 0 };
    put(pos, wp);

    const moves = getLegalChessMovesForPiece(pos, wp);
    expect(moves.length).toBe(4);
    expect(moves.map((m) => m.promotion).sort()).toEqual(['bishop', 'knight', 'queen', 'rook']);

    const qMove = moves.find((m) => m.promotion === 'queen')!;
    const after = applyChessMove(pos, qMove);
    expect(after.board[0][0]?.type).toBe('queen');
  });

  it('detects Stalemate as a Draw and Checkmate as a Win', () => {
    // Classic Stalemate: Black King at a8, White King at c7, White Queen at b6
    const stalePos = emptyChessPos('black');
    put(stalePos, { id: 'bk', side: 'black', type: 'king', row: 0, col: 0 });
    put(stalePos, { id: 'wk', side: 'white', type: 'king', row: 1, col: 2 });
    put(stalePos, { id: 'wq', side: 'white', type: 'queen', row: 2, col: 1 });

    expect(isChessInCheck(stalePos.board, 'black')).toBe(false);
    const staleEnd = evaluateChessEnd(stalePos, {}, 'stale');
    expect(staleEnd.status).toBe('draw');
    expect(staleEnd.reason).toBe('stalemate');

    // Back-rank Checkmate: Black King at h8 boxed by pawns, White Rook on a8
    const matePos = emptyChessPos('black');
    put(matePos, { id: 'bk', side: 'black', type: 'king', row: 0, col: 7 });
    put(matePos, { id: 'bp1', side: 'black', type: 'pawn', row: 1, col: 6 });
    put(matePos, { id: 'bp2', side: 'black', type: 'pawn', row: 1, col: 7 });
    put(matePos, { id: 'wr', side: 'white', type: 'rook', row: 0, col: 0 });
    put(matePos, { id: 'wk', side: 'white', type: 'king', row: 7, col: 4 });

    expect(isChessInCheck(matePos.board, 'black')).toBe(true);
    const mateEnd = evaluateChessEnd(matePos, {}, 'mate');
    expect(mateEnd.status).toBe('white_win');
    expect(mateEnd.reason).toBe('checkmate');
  });

  it('Chess AI finds immediate checkmate-in-1', () => {
    const pos = emptyChessPos('white');
    put(pos, { id: 'bk', side: 'black', type: 'king', row: 0, col: 7 });
    put(pos, { id: 'bp1', side: 'black', type: 'pawn', row: 1, col: 6 });
    put(pos, { id: 'bp2', side: 'black', type: 'pawn', row: 1, col: 7 });
    put(pos, { id: 'wr', side: 'white', type: 'rook', row: 4, col: 0 });
    put(pos, { id: 'wk', side: 'white', type: 'king', row: 7, col: 4 });

    const res = findBestChessMove(pos, 'medium');
    expect(res.move).not.toBeNull();
    // Rook to a8 delivers immediate back-rank checkmate!
    expect(res.move?.to).toEqual({ row: 0, col: 0 });
  });
});
