import { EndReason, Pos } from '../core/types';

export type ChessSide = 'white' | 'black';

export type ChessPieceType = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn';
export type PromotionType = 'queen' | 'rook' | 'bishop' | 'knight';

export interface ChessPiece {
  id: string;
  side: ChessSide;
  type: ChessPieceType;
  row: number; // 0 = rank 8 (Black), 7 = rank 1 (White)
  col: number; // 0 = file a .. 7 = file h
}

export interface CastlingRights {
  whiteKingSide: boolean;
  whiteQueenSide: boolean;
  blackKingSide: boolean;
  blackQueenSide: boolean;
}

export type ChessGrid = (ChessPiece | null)[][];

export interface ChessPosition {
  board: ChessGrid;
  turn: ChessSide;
  castling: CastlingRights;
  enPassantTarget: Pos | null;
  halfMoveClock: number;
  fullMoveNumber: number;
}

export interface ChessMove {
  pieceId: string;
  pieceType: ChessPieceType;
  side: ChessSide;
  from: Pos;
  to: Pos;
  captured?: ChessPiece;
  capturedPos?: Pos; // Differs from `to` on En Passant!
  promotion?: PromotionType;
  isEnPassant?: boolean;
  isCastling?: 'kingside' | 'queenside';
  castlingRookId?: string;
  castlingRookFrom?: Pos;
  castlingRookTo?: Pos;
  givesCheck?: boolean;
  givesCheckmate?: boolean;
  san: string;
  labelVi: string;
}

export type ChessStatus = 'playing' | 'white_win' | 'black_win' | 'draw';
export type ChessEndReason = EndReason;
