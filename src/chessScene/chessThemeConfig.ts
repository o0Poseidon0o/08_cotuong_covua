import { ThemeMode } from '../core/types';

export interface ChessSceneTheme {
  bg: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  ambientColor: string;
  ambientIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyLightColor: string;
  keyLightIntensity: number;
  keyLightPos: [number, number, number];
  rimLightColor: string;
  rimLightIntensity: number;
  torchColor: string;
  torchIntensity: number;
  chamberFloorColor: string;
  lightSquareA: string;
  lightSquareB: string;
  darkSquareA: string;
  darkSquareB: string;
  frameStoneColor: string;
  frameBrassColor: string;
  coordColor: string;
  particleColor: string;
  particleOpacity: number;
}

export const CHESS_THEMES: Record<ThemeMode, ChessSceneTheme> = {
  dark: {
    bg: '#080911',
    fogColor: '#0d101c',
    fogNear: 17,
    fogFar: 42,
    ambientColor: '#25293e',
    ambientIntensity: 0.72,
    hemiSky: '#586796',
    hemiGround: '#1a1514',
    hemiIntensity: 0.65,
    keyLightColor: '#ffdfb8',
    keyLightIntensity: 2.25,
    keyLightPos: [6, 13.5, 7.5],
    rimLightColor: '#7a9cff',
    rimLightIntensity: 1.2,
    torchColor: '#ff9d3b',
    torchIntensity: 1.6,
    chamberFloorColor: '#12131c',
    lightSquareA: '#9f9585',
    lightSquareB: '#8a8071',
    darkSquareA: '#232836',
    darkSquareB: '#191d28',
    frameStoneColor: '#171924',
    frameBrassColor: '#c29445',
    coordColor: '#d9b266',
    particleColor: '#ffd26b',
    particleOpacity: 0.66,
  },
  light: {
    bg: '#e4ddd0',
    fogColor: '#dfd6c5',
    fogNear: 20,
    fogFar: 46,
    ambientColor: '#fff8ec',
    ambientIntensity: 0.92,
    hemiSky: '#fffaf0',
    hemiGround: '#9f8b70',
    hemiIntensity: 0.85,
    keyLightColor: '#fff3dc',
    keyLightIntensity: 2.4,
    keyLightPos: [7, 15, 8.5],
    rimLightColor: '#bfd4f2',
    rimLightIntensity: 0.78,
    torchColor: '#ffd485',
    torchIntensity: 0.4,
    chamberFloorColor: '#cbc1b0',
    lightSquareA: '#ebe2d0',
    lightSquareB: '#ddd1bc',
    darkSquareA: '#435057',
    darkSquareB: '#333e45',
    frameStoneColor: '#362e29',
    frameBrassColor: '#bf9140',
    coordColor: '#e8c474',
    particleColor: '#fff5d6',
    particleOpacity: 0.44,
  },
};

export const CHESS_TILE = 1.2;

/**
 * Converts logical Chess coordinates (row 0..7, col 0..7) to 3D world space (X, Z).
 * White sits at +Z (rows 6..7), Black sits at -Z (rows 0..1).
 */
export function chessToWorld(row: number, col: number): [number, number] {
  const x = (col - 3.5) * CHESS_TILE;
  const z = (row - 3.5) * CHESS_TILE;
  return [x, z];
}
