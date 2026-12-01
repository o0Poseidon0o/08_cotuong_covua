export type Side = 'red' | 'black';

export type PieceType =
  | 'general'
  | 'advisor'
  | 'elephant'
  | 'horse'
  | 'chariot'
  | 'cannon'
  | 'soldier';

export interface Pos {
  row: number; // 0..9 (Black: 0..4, Red: 5..9)
  col: number; // 0..8
}

export interface Piece {
  id: string;
  side: Side;
  type: PieceType;
  row: number;
  col: number;
}

export interface Move {
  pieceId: string;
  pieceType: PieceType;
  side: Side;
  from: Pos;
  to: Pos;
  captured?: Piece;
  cannonScreen?: Pos; // Intervening piece jumped by Cannon on capture
  crossedRiver?: boolean; // First time soldier crosses the river
  givesCheck?: boolean;
  notation: string;
  notationShort: string;
}

export interface BlockedHint {
  blockerPos: Pos;
  blockedTarget: Pos;
  reason: 'horse_leg' | 'elephant_eye';
}

export type GameMode = 'pve' | 'local';
export type Difficulty = 'easy' | 'medium' | 'hard' | 'master';
export type ThemeMode = 'dark' | 'light';
export type CameraPreset = 'tactical' | 'low' | 'topdown';
export type PieceRenderMode = '2.5d' | 'glb';

export type GameStatus =
  | 'playing'
  | 'red_win'
  | 'black_win'
  | 'draw';

export type EndReason =
  | 'checkmate'
  | 'stalemate'
  | 'resign'
  | 'draw_agreement'
  | 'draw_repetition'
  | 'draw_fifty_move'
  | 'draw_insufficient';

export type BoardGrid = (Piece | null)[][];
