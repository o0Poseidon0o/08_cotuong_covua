import React, { useMemo } from 'react';
import * as THREE from 'three';
import { Piece, PieceType, Side } from '../core/types';
import { getPieceChar } from '../core/constants';
import { SCENE_THEMES } from './themeConfig';
import { useGameStore } from '../store/gameStore';

const miniTokenCache = new Map<string, THREE.CanvasTexture>();

function getMiniTokenTex(type: PieceType, side: Side): THREE.CanvasTexture {
  const key = `mini_${side}_${type}`;
  const cached = miniTokenCache.get(key);
  if (cached) return cached;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.fillStyle = side === 'red' ? '#3d1510' : '#112029';
  ctx.beginPath();
  ctx.arc(c, c, 60, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = side === 'red' ? '#d9a441' : '#3ed1c4';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(c, c, 52, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = 'bold 64px "Noto Serif", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = side === 'red' ? '#ff6959' : '#7ef2e7';
  ctx.fillText(getPieceChar(type, side), c, c + 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  miniTokenCache.set(key, tex);
  return tex;
}

const SingleTray: React.FC<{
  side: Side;
  pieces: Piece[];
  xPos: number;
}> = ({ side, pieces, xPos }) => {
  const theme = useGameStore((s) => s.theme);
  const palette = SCENE_THEMES[theme];

  return (
    <group position={[xPos, -0.22, 0]}>
      {/* Wooden/Stone Tray Base */}
      <mesh receiveShadow castShadow>
        <boxGeometry args={[1.55, 0.16, 7.6]} />
        <meshStandardMaterial color={palette.boardFrameColor} roughness={0.5} metalness={0.2} />
      </mesh>
      {/* Tray Rim Accent */}
      <mesh position={[0, 0.085, 0]}>
        <boxGeometry args={[1.42, 0.02, 7.45]} />
        <meshStandardMaterial
          color={side === 'red' ? '#66241d' : '#162b33'}
          roughness={0.65}
        />
      </mesh>

      {/* Captured Piece Tokens neatly arranged in 2 columns */}
      {pieces.map((p, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const px = (col - 0.5) * 0.64;
        const pz = -3.1 + row * 0.84;
        return <CapturedToken key={p.id} type={p.type} side={p.side} position={[px, 0.15, pz]} />;
      })}
    </group>
  );
};

const CapturedToken: React.FC<{
  type: PieceType;
  side: Side;
  position: [number, number, number];
}> = ({ type, side, position }) => {
  const tex = useMemo(() => getMiniTokenTex(type, side), [type, side]);
  return (
    <group position={position}>
      <mesh castShadow>
        <cylinderGeometry args={[0.27, 0.29, 0.1, 24]} />
        <meshStandardMaterial
          color={side === 'red' ? '#8c5d27' : '#263440'}
          roughness={0.35}
          metalness={0.75}
        />
      </mesh>
      <mesh position={[0, 0.052, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.24, 24]} />
        <meshStandardMaterial map={tex} roughness={0.4} metalness={0.35} />
      </mesh>
    </group>
  );
};

export const CapturedTray3D: React.FC = () => {
  const capturedRed = useGameStore((s) => s.capturedRed);
  const capturedBlack = useGameStore((s) => s.capturedBlack);

  return (
    <group>
      {/* Left tray: Captured Black pieces (Trophies of Red) */}
      <SingleTray side="black" pieces={capturedBlack} xPos={-6.45} />
      {/* Right tray: Captured Red pieces (Trophies of Black) */}
      <SingleTray side="red" pieces={capturedRed} xPos={6.45} />
    </group>
  );
};
