import React, { useMemo } from 'react';
import * as THREE from 'three';
import { ChessPiece, ChessPieceType, ChessSide } from '../chess/types';
import { getChessSymbol } from '../chess/constants';
import { CHESS_THEMES } from './chessThemeConfig';
import { useChessStore } from '../store/chessStore';

const chessMiniCache = new Map<string, THREE.CanvasTexture>();

function getMiniChessTex(type: ChessPieceType, side: ChessSide): THREE.CanvasTexture {
  const key = `cmini_${side}_${type}`;
  const cached = chessMiniCache.get(key);
  if (cached) return cached;

  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const c = S / 2;

  ctx.fillStyle = side === 'white' ? '#dfd4be' : '#1b2030';
  ctx.beginPath();
  ctx.arc(c, c, 58, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = side === 'white' ? '#b88935' : '#6c8cff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, 50, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = '700 70px "Noto Serif", "Segoe UI Symbol", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = side === 'white' ? '#3a2716' : '#cfe0ff';
  ctx.fillText(getChessSymbol(type, side), c, c + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  chessMiniCache.set(key, tex);
  return tex;
}

const StonePrisonerTray: React.FC<{
  side: ChessSide;
  pieces: ChessPiece[];
  xPos: number;
}> = ({ side, pieces, xPos }) => {
  const theme = useChessStore((s) => s.theme);
  const pal = CHESS_THEMES[theme];

  return (
    <group position={[xPos, -0.22, 0]}>
      <mesh receiveShadow castShadow>
        <boxGeometry args={[1.55, 0.16, 7.6]} />
        <meshStandardMaterial color={pal.frameStoneColor} roughness={0.6} metalness={0.18} />
      </mesh>
      <mesh position={[0, 0.085, 0]}>
        <boxGeometry args={[1.4, 0.02, 7.42]} />
        <meshStandardMaterial
          color={side === 'white' ? '#4a3d2d' : '#182035'}
          roughness={0.7}
        />
      </mesh>

      {pieces.map((p, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const px = (col - 0.5) * 0.64;
        const pz = -3.1 + row * 0.84;
        return (
          <ChessMiniToken key={p.id} type={p.type} side={p.side} position={[px, 0.15, pz]} />
        );
      })}
    </group>
  );
};

const ChessMiniToken: React.FC<{
  type: ChessPieceType;
  side: ChessSide;
  position: [number, number, number];
}> = ({ type, side, position }) => {
  const tex = useMemo(() => getMiniChessTex(type, side), [type, side]);
  return (
    <group position={position}>
      <mesh castShadow>
        <cylinderGeometry args={[0.26, 0.29, 0.1, 8]} />
        <meshStandardMaterial
          color={side === 'white' ? '#d4c7b0' : '#242b3c'}
          roughness={0.45}
          metalness={0.3}
        />
      </mesh>
      <mesh position={[0, 0.052, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.23, 24]} />
        <meshStandardMaterial map={tex} roughness={0.4} metalness={0.25} />
      </mesh>
    </group>
  );
};

export const ChessCapturedTray3D: React.FC = () => {
  const capturedWhite = useChessStore((s) => s.capturedWhite);
  const capturedBlack = useChessStore((s) => s.capturedBlack);

  return (
    <group>
      <StonePrisonerTray side="black" pieces={capturedBlack} xPos={-6.75} />
      <StonePrisonerTray side="white" pieces={capturedWhite} xPos={6.75} />
    </group>
  );
};
