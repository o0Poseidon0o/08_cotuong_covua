import { PieceType } from '../core/types';

export interface PieceVisualConfig {
  textureUrl: string;
  normalUrl: string;
  /**
   * Drop your Tripo3D `.glb` file into `public/models/<type>.glb` and set `glbReady: true`
   * (or toggle in the in-game Model Upgrade panel) to upgrade seamlessly to full 360° 3D!
   */
  glbUrl: string;
  glbReady: boolean;
  /** World-space scale of the 2.5D sculpted diorama card */
  statueSize: number;
  /** Vertical offset so the statue's bronze base fuses cleanly into the 3D plinth */
  yOffset: number;
  /** Base radius of the 3D circular bronze/obsidian plinth */
  baseRadius: number;
}

export const PIECE_VISUAL_REGISTRY: Record<PieceType, PieceVisualConfig> = {
  general: {
    textureUrl: '/assets/pieces/general.png',
    normalUrl: '/assets/pieces/general_normal.png',
    glbUrl: '/models/general.glb',
    glbReady: false,
    statueSize: 1.5,
    yOffset: 0.04,
    baseRadius: 0.47,
  },
  chariot: {
    textureUrl: '/assets/pieces/chariot.png',
    normalUrl: '/assets/pieces/chariot_normal.png',
    glbUrl: '/models/chariot.glb',
    glbReady: false,
    statueSize: 1.38,
    yOffset: 0.04,
    baseRadius: 0.45,
  },
  cannon: {
    textureUrl: '/assets/pieces/cannon.png',
    normalUrl: '/assets/pieces/cannon_normal.png',
    glbUrl: '/models/cannon.glb',
    glbReady: false,
    statueSize: 1.36,
    yOffset: 0.04,
    baseRadius: 0.44,
  },
  horse: {
    textureUrl: '/assets/pieces/horse.png',
    normalUrl: '/assets/pieces/horse_normal.png',
    glbUrl: '/models/horse.glb',
    glbReady: false,
    statueSize: 1.44,
    yOffset: 0.04,
    baseRadius: 0.44,
  },
  elephant: {
    textureUrl: '/assets/pieces/elephant.png',
    normalUrl: '/assets/pieces/elephant_normal.png',
    glbUrl: '/models/elephant.glb',
    glbReady: false,
    statueSize: 1.38,
    yOffset: 0.04,
    baseRadius: 0.45,
  },
  advisor: {
    textureUrl: '/assets/pieces/advisor.png',
    normalUrl: '/assets/pieces/advisor_normal.png',
    glbUrl: '/models/advisor.glb',
    glbReady: false,
    statueSize: 1.34,
    yOffset: 0.04,
    baseRadius: 0.43,
  },
  soldier: {
    textureUrl: '/assets/pieces/soldier.png',
    normalUrl: '/assets/pieces/soldier_normal.png',
    glbUrl: '/models/soldier.glb',
    glbReady: false,
    statueSize: 1.24,
    yOffset: 0.04,
    baseRadius: 0.41,
  },
};
