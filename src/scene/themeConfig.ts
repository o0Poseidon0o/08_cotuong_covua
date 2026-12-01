import { ThemeMode } from '../core/types';

export interface SceneTheme {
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
  lanternColor: string;
  lanternIntensity: number;
  tableTopColor: string;
  boardSurfaceBase: string;
  boardLineColor: string;
  boardLineAccent: string;
  boardFrameColor: string;
  boardTrimMetal: string;
  riverDeepColor: string;
  riverShallowColor: string;
  riverTextColor: string;
  particleColor: string;
  particleOpacity: number;
}

export const SCENE_THEMES: Record<ThemeMode, SceneTheme> = {
  dark: {
    bg: '#0c0a10',
    fogColor: '#120e16',
    fogNear: 18,
    fogFar: 42,
    ambientColor: '#2d2434',
    ambientIntensity: 0.72,
    hemiSky: '#63536b',
    hemiGround: '#1b130e',
    hemiIntensity: 0.65,
    keyLightColor: '#ffdcb0',
    keyLightIntensity: 2.3,
    keyLightPos: [6, 13, 8],
    rimLightColor: '#6cb8e6',
    rimLightIntensity: 1.05,
    lanternColor: '#ff8e3c',
    lanternIntensity: 1.55,
    tableTopColor: '#151114',
    boardSurfaceBase: '#231b17',
    boardLineColor: '#c9974c',
    boardLineAccent: '#e8bd6d',
    boardFrameColor: '#17110e',
    boardTrimMetal: '#b5863d',
    riverDeepColor: '#0e2531',
    riverShallowColor: '#1d4d5e',
    riverTextColor: '#d9b26a',
    particleColor: '#ffaa44',
    particleOpacity: 0.62,
  },
  light: {
    bg: '#e5dac7',
    fogColor: '#e2d5bf',
    fogNear: 20,
    fogFar: 46,
    ambientColor: '#fff7e8',
    ambientIntensity: 0.92,
    hemiSky: '#fffaf0',
    hemiGround: '#a88356',
    hemiIntensity: 0.88,
    keyLightColor: '#fff2d8',
    keyLightIntensity: 2.45,
    keyLightPos: [7, 15, 9],
    rimLightColor: '#c7dff2',
    rimLightIntensity: 0.75,
    lanternColor: '#ffd596',
    lanternIntensity: 0.4,
    tableTopColor: '#cdbca4',
    boardSurfaceBase: '#d4b07c',
    boardLineColor: '#3f2414',
    boardLineAccent: '#703d1f',
    boardFrameColor: '#4c2c1a',
    boardTrimMetal: '#b88b3f',
    riverDeepColor: '#3f7682',
    riverShallowColor: '#6ba4ae',
    riverTextColor: '#3e2313',
    particleColor: '#fff3cf',
    particleOpacity: 0.42,
  },
};

export const BOARD_TILE = 1.08;
export const BOARD_COLS_COUNT = 9;
export const BOARD_ROWS_COUNT = 10;

/**
 * Converts logical board coordinates (row 0..9, col 0..8) to 3D world space (X, Z).
 * Red sits at +Z (rows 5..9), Black sits at -Z (rows 0..4).
 */
export function boardToWorld(row: number, col: number): [number, number] {
  const x = (col - 4) * BOARD_TILE;
  const z = (row - 4.5) * BOARD_TILE;
  return [x, z];
}
