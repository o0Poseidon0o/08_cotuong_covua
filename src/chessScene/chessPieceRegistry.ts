import { ChessPieceType } from '../chess/types';

export interface ChessVisualConfig {
  textureUrl: string;
  normalUrl: string;
  /**
   * Drop your Tripo3D `.glb` file into `public/models/chess/<type>.glb`
   * and set `glbReady: true` to upgrade seamlessly to full 360° 3D Wizard's Chess statues!
   */
  glbUrl: string;
  glbReady: boolean;
  statueSize: number;
  yOffset: number;
  baseRadius: number;
}

export const CHESS_VISUAL_REGISTRY: Record<ChessPieceType, ChessVisualConfig> = {
  king: {
    textureUrl: '/assets/chess/king.png',
    normalUrl: '/assets/chess/king_normal.png',
    glbUrl: '/models/chess/king.glb',
    glbReady: false,
    statueSize: 1.88,
    yOffset: 0.05,
    baseRadius: 0.46,
  },
  queen: {
    textureUrl: '/assets/chess/queen.png',
    normalUrl: '/assets/chess/queen_normal.png',
    glbUrl: '/models/chess/queen.glb',
    glbReady: false,
    statueSize: 1.78,
    yOffset: 0.05,
    baseRadius: 0.45,
  },
  bishop: {
    textureUrl: '/assets/chess/bishop.png',
    normalUrl: '/assets/chess/bishop_normal.png',
    glbUrl: '/models/chess/bishop.glb',
    glbReady: false,
    statueSize: 1.68,
    yOffset: 0.05,
    baseRadius: 0.44,
  },
  rook: {
    textureUrl: '/assets/chess/rook.png',
    normalUrl: '/assets/chess/rook_normal.png',
    glbUrl: '/models/chess/rook.glb',
    glbReady: false,
    statueSize: 1.62,
    yOffset: 0.05,
    baseRadius: 0.44,
  },
  knight: {
    textureUrl: '/assets/chess/knight.png',
    normalUrl: '/assets/chess/knight_normal.png',
    glbUrl: '/models/chess/knight.glb',
    glbReady: false,
    statueSize: 1.56,
    yOffset: 0.05,
    baseRadius: 0.44,
  },
  pawn: {
    textureUrl: '/assets/chess/pawn.png',
    normalUrl: '/assets/chess/pawn_normal.png',
    glbUrl: '/models/chess/pawn.glb',
    glbReady: false,
    statueSize: 1.18,
    yOffset: 0.05,
    baseRadius: 0.39,
  },
};
