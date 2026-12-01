import React, { useMemo, useRef } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { CHESS_THEMES, CHESS_TILE, chessToWorld } from './chessThemeConfig';
import { useChessStore } from '../store/chessStore';
import { FILE_LETTERS } from '../chess/constants';
import { findKing } from '../chess/rules';
import { ThemeMode } from '../core/types';

const GRID_SPAN = 8 * CHESS_TILE; // 9.6
const BOARD_SURFACE_SIZE = GRID_SPAN + 1.04; // 10.64 (includes engraved Gothic coordinate margin)

/**
 * Generates a high-DPI 2048x2048 carved stone Hogwarts Giant Chessboard texture
 * with weathered marble veining, stone mortar seams, and Gothic gilded coordinates (a-h, 1-8).
 */
function createWizardChessBoardTexture(theme: ThemeMode): THREE.CanvasTexture {
  const S = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const pal = CHESS_THEMES[theme];

  // Outer carved border stone
  ctx.fillStyle = pal.frameStoneColor;
  ctx.fillRect(0, 0, S, S);

  const marginFrac = (BOARD_SURFACE_SIZE - GRID_SPAN) / (2 * BOARD_SURFACE_SIZE);
  const pad = S * marginFrac;
  const tilePx = (S - pad * 2) / 8;

  // Double gilded Gothic trim framing the 8x8 stone squares
  ctx.strokeStyle = pal.frameBrassColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(pad - 12, pad - 12, S - pad * 2 + 24, S - pad * 2 + 24);
  ctx.lineWidth = 3;
  ctx.strokeRect(pad - 26, pad - 26, S - pad * 2 + 52, S - pad * 2 + 52);

  // Draw 64 individual carved stone slabs with subtle procedural veining & weathered bevels
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const isLight = (r + c) % 2 === 0;
      const x = pad + c * tilePx;
      const y = pad + r * tilePx;

      const grad = ctx.createLinearGradient(x, y, x + tilePx, y + tilePx);
      if (isLight) {
        grad.addColorStop(0, pal.lightSquareA);
        grad.addColorStop(1, pal.lightSquareB);
      } else {
        grad.addColorStop(0, pal.darkSquareA);
        grad.addColorStop(1, pal.darkSquareB);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, tilePx, tilePx);

      // Subtle marble veins / castle stone texture
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, tilePx, tilePx);
      ctx.clip();
      ctx.globalAlpha = isLight ? 0.11 : 0.09;
      ctx.strokeStyle = isLight ? '#3a342c' : '#96a8cc';
      ctx.lineWidth = 2.2;
      const seed = r * 13 + c * 29;
      for (let v = 0; v < 3; v++) {
        ctx.beginPath();
        const sx = x + ((seed * 37 + v * 73) % 100) * 0.01 * tilePx;
        const sy = y + ((seed * 19 + v * 53) % 100) * 0.01 * tilePx;
        ctx.moveTo(sx - 40, sy);
        ctx.bezierCurveTo(
          sx + 40,
          sy + (v - 1) * 45,
          sx + 90,
          sy - (v - 1) * 35,
          sx + 180,
          sy + 40
        );
        ctx.stroke();
      }
      ctx.restore();

      // Inner chiselled stone bevel highlight & shadow
      ctx.strokeStyle = isLight
        ? 'rgba(255,255,255,0.18)'
        : 'rgba(170,195,255,0.08)';
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 2.5, y + 2.5, tilePx - 5, tilePx - 5);

      // Dark stone mortar seam between tiles
      ctx.strokeStyle = 'rgba(0,0,0,0.42)';
      ctx.lineWidth = 4;
      ctx.strokeRect(x, y, tilePx, tilePx);
    }
  }

  // Engraved Gothic Coordinates (a-h, 1-8) along all 4 sides
  ctx.save();
  ctx.font = '700 44px "Noto Serif", Georgia, serif';
  ctx.fillStyle = pal.coordColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    const cx = pad + (i + 0.5) * tilePx;
    const cy = pad + (i + 0.5) * tilePx;
    const fileLabel = FILE_LETTERS[i].toUpperCase();
    const rankLabel = String(8 - i);
    // Bottom & top files
    ctx.fillText(fileLabel, cx, S - pad * 0.45);
    ctx.fillText(fileLabel, cx, pad * 0.45);
    // Left & right ranks
    ctx.fillText(rankLabel, pad * 0.45, cy);
    ctx.fillText(rankLabel, S - pad * 0.45, cy);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Iconic Harry Potter Floating Enchanted Candles hovering gently around the Great Hall Chessboard!
 */
const FloatingCandles: React.FC<{ visible: boolean }> = ({ visible }) => {
  const groupRef = useRef<THREE.Group>(null);

  const candles = useMemo(
    () => [
      { pos: [-6.4, 3.1, -4.6] as [number, number, number], h: 0.72, phase: 0.2 },
      { pos: [-6.9, 4.0, -1.5] as [number, number, number], h: 0.58, phase: 1.4 },
      { pos: [-6.6, 3.3, 2.2] as [number, number, number], h: 0.68, phase: 2.5 },
      { pos: [-6.1, 3.7, 5.1] as [number, number, number], h: 0.54, phase: 3.7 },
      { pos: [6.4, 3.4, -4.8] as [number, number, number], h: 0.66, phase: 0.8 },
      { pos: [6.9, 4.1, -1.2] as [number, number, number], h: 0.6, phase: 2.1 },
      { pos: [6.5, 3.2, 2.4] as [number, number, number], h: 0.74, phase: 4.2 },
      { pos: [6.2, 3.8, 5.2] as [number, number, number], h: 0.56, phase: 5.1 },
      { pos: [-3.2, 4.3, -6.5] as [number, number, number], h: 0.62, phase: 1.9 },
      { pos: [3.2, 4.1, -6.4] as [number, number, number], h: 0.7, phase: 3.3 },
    ],
    []
  );

  useFrame(({ clock }) => {
    if (!groupRef.current || !visible) return;
    const t = clock.getElapsedTime();
    groupRef.current.children.forEach((child, idx) => {
      const c = candles[idx];
      if (!c) return;
      child.position.y = c.pos[1] + Math.sin(t * 1.15 + c.phase) * 0.22;
      const flame = child.children[1];
      if (flame) {
        const s = 0.92 + Math.sin(t * 11.0 + c.phase * 3) * 0.14;
        flame.scale.set(s, s * 1.25, s);
      }
    });
  });

  if (!visible) return null;

  return (
    <group ref={groupRef}>
      {candles.map((c, idx) => (
        <group key={idx} position={c.pos}>
          {/* Ivory Wax Candle */}
          <mesh>
            <cylinderGeometry args={[0.06, 0.068, c.h, 12]} />
            <meshStandardMaterial color="#f5eedc" roughness={0.6} />
          </mesh>
          {/* Enchanted Teardrop Flame */}
          <mesh position={[0, c.h / 2 + 0.1, 0]}>
            <coneGeometry args={[0.055, 0.2, 10]} />
            <meshBasicMaterial color="#ffcf5c" />
          </mesh>
          {/* Soft Candle Glow Halo */}
          <mesh position={[0, c.h / 2 + 0.12, 0]}>
            <sphereGeometry args={[0.17, 12, 12]} />
            <meshBasicMaterial
              color="#ff9b30"
              transparent
              opacity={0.3}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
};

const ArcaneRing: React.FC<{
  position: [number, number, number];
  innerRadius: number;
  outerRadius: number;
  color: string;
  speed?: number;
  segments?: number;
}> = ({ position, innerRadius, outerRadius, color, speed = 3.5, segments = 32 }) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime() * speed;
    const s = 1 + Math.sin(t) * 0.06;
    ref.current.scale.set(s, s, 1);
    ref.current.rotation.z = t * 0.18;
    const mat = ref.current.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.72 + Math.sin(t) * 0.24;
  });

  return (
    <mesh ref={ref} position={position} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
      <ringGeometry args={[innerRadius, outerRadius, segments]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={0.85}
        side={THREE.DoubleSide}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
};

export const ChessBoard3D: React.FC = () => {
  const theme = useChessStore((s) => s.theme);
  const position = useChessStore((s) => s.position);
  const selectedPieceId = useChessStore((s) => s.selectedPieceId);
  const legalMovesForSelected = useChessStore((s) => s.legalMovesForSelected);
  const lastMove = useChessStore((s) => s.lastMove);
  const hintMove = useChessStore((s) => s.hintMove);
  const inCheckSide = useChessStore((s) => s.inCheckSide);
  const selectSquare = useChessStore((s) => s.selectSquare);

  const pal = CHESS_THEMES[theme];
  const boardTex = useMemo(() => createWizardChessBoardTexture(theme), [theme]);

  // Deduplicate promotion moves sharing the same target square when rendering floor highlights
  const uniqueTargetMoves = useMemo(() => {
    const map = new Map<string, (typeof legalMovesForSelected)[number]>();
    for (const m of legalMovesForSelected) {
      const key = `${m.to.row}-${m.to.col}`;
      if (!map.has(key)) map.set(key, m);
    }
    return Array.from(map.values());
  }, [legalMovesForSelected]);

  const selectedPos = useMemo(() => {
    if (!selectedPieceId) return null;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (position.board[r][c]?.id === selectedPieceId) return { row: r, col: c };
      }
    }
    return null;
  }, [position.board, selectedPieceId]);

  const checkedKing = useMemo(() => {
    if (!inCheckSide) return null;
    return findKing(position.board, inCheckSide);
  }, [position.board, inCheckSide]);

  const handleBoardClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const { x, z } = e.point;
    const col = Math.floor(x / CHESS_TILE + 4);
    const row = Math.floor(z / CHESS_TILE + 4);
    if (row >= 0 && row < 8 && col >= 0 && col < 8) {
      selectSquare(row, col);
    }
  };

  const frameThick = 0.48;
  const outerSpan = BOARD_SURFACE_SIZE + frameThick * 2;

  return (
    <group>
      {/* Stone Chamber Floor */}
      <mesh position={[0, -0.46, 0]} receiveShadow>
        <boxGeometry args={[48, 0.3, 48]} />
        <meshStandardMaterial
          color={pal.chamberFloorColor}
          roughness={0.85}
          metalness={0.08}
        />
      </mesh>

      {/* Main Carved Stone Board Slab */}
      <mesh position={[0, -0.18, 0]} receiveShadow castShadow onClick={handleBoardClick}>
        <boxGeometry args={[BOARD_SURFACE_SIZE, 0.36, BOARD_SURFACE_SIZE]} />
        <meshStandardMaterial color={pal.frameStoneColor} roughness={0.68} metalness={0.12} />
      </mesh>

      {/* High-DPI 8x8 Marble/Obsidian Surface */}
      <mesh
        position={[0, 0.005, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onClick={handleBoardClick}
      >
        <planeGeometry args={[BOARD_SURFACE_SIZE, BOARD_SURFACE_SIZE]} />
        <meshStandardMaterial
          map={boardTex}
          roughness={theme === 'dark' ? 0.54 : 0.45}
          metalness={theme === 'dark' ? 0.14 : 0.08}
        />
      </mesh>

      {/* Gothic Raised Stone Outer Frame & Corner Braziers */}
      <group>
        <mesh position={[0, -0.08, -(BOARD_SURFACE_SIZE + frameThick) / 2]} castShadow receiveShadow>
          <boxGeometry args={[outerSpan, 0.52, frameThick]} />
          <meshStandardMaterial color={pal.frameStoneColor} roughness={0.55} metalness={0.18} />
        </mesh>
        <mesh position={[0, -0.08, (BOARD_SURFACE_SIZE + frameThick) / 2]} castShadow receiveShadow>
          <boxGeometry args={[outerSpan, 0.52, frameThick]} />
          <meshStandardMaterial color={pal.frameStoneColor} roughness={0.55} metalness={0.18} />
        </mesh>
        <mesh position={[-(BOARD_SURFACE_SIZE + frameThick) / 2, -0.08, 0]} castShadow receiveShadow>
          <boxGeometry args={[frameThick, 0.52, BOARD_SURFACE_SIZE]} />
          <meshStandardMaterial color={pal.frameStoneColor} roughness={0.55} metalness={0.18} />
        </mesh>
        <mesh position={[(BOARD_SURFACE_SIZE + frameThick) / 2, -0.08, 0]} castShadow receiveShadow>
          <boxGeometry args={[frameThick, 0.52, BOARD_SURFACE_SIZE]} />
          <meshStandardMaterial color={pal.frameStoneColor} roughness={0.55} metalness={0.18} />
        </mesh>

        {/* 4 Corner Stone Brazier Torches */}
        {(
          [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1],
          ] as [number, number][]
        ).map(([sx, sz], i) => (
          <group
            key={i}
            position={[sx * (outerSpan / 2 - 0.12), 0.22, sz * (outerSpan / 2 - 0.12)]}
          >
            {/* Octagonal stone brazier bowl */}
            <mesh castShadow>
              <cylinderGeometry args={[0.34, 0.24, 0.22, 8]} />
              <meshStandardMaterial
                color={pal.frameBrassColor}
                roughness={0.35}
                metalness={0.82}
              />
            </mesh>
            {/* Glowing Magical Brazier Fire Orb */}
            <mesh position={[0, 0.2, 0]}>
              <octahedronGeometry args={[0.16, 1]} />
              <meshBasicMaterial color={theme === 'dark' ? '#ff9d3b' : '#ffe399'} />
            </mesh>
            {theme === 'dark' && (
              <mesh position={[0, 0.22, 0]}>
                <sphereGeometry args={[0.34, 14, 14]} />
                <meshBasicMaterial
                  color="#ff7a1f"
                  transparent
                  opacity={0.28}
                  depthWrite={false}
                  blending={THREE.AdditiveBlending}
                />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* Enchanted Floating Hogwarts Candles (Dark Great Hall mode) */}
      <FloatingCandles visible={theme === 'dark'} />

      {/* Last Move Highlight Tiles */}
      {lastMove && (
        <group>
          {[lastMove.from, lastMove.to].map((pos, idx) => {
            const [x, z] = chessToWorld(pos.row, pos.col);
            return (
              <mesh
                key={idx}
                position={[x, 0.012, z]}
                rotation={[-Math.PI / 2, 0, 0]}
                renderOrder={2}
              >
                <planeGeometry args={[CHESS_TILE * 0.94, CHESS_TILE * 0.94]} />
                <meshBasicMaterial
                  color="#f0b441"
                  transparent
                  opacity={idx === 1 ? 0.26 : 0.16}
                  depthWrite={false}
                />
              </mesh>
            );
          })}
        </group>
      )}

      {/* AI Hint Move Highlight */}
      {hintMove && (
        <group>
          {(() => {
            const [fx, fz] = chessToWorld(hintMove.from.row, hintMove.from.col);
            const [tx, tz] = chessToWorld(hintMove.to.row, hintMove.to.col);
            return (
              <>
                <ArcaneRing
                  position={[fx, 0.022, fz]}
                  innerRadius={0.44}
                  outerRadius={0.56}
                  color="#3ef0c1"
                  speed={4.5}
                  segments={8}
                />
                <ArcaneRing
                  position={[tx, 0.022, tz]}
                  innerRadius={0.26}
                  outerRadius={0.52}
                  color="#3ef0c1"
                  speed={4.5}
                  segments={8}
                />
              </>
            );
          })()}
        </group>
      )}

      {/* Selected Piece Arcane Octagonal Halo */}
      {selectedPos && (
        <ArcaneRing
          position={[
            chessToWorld(selectedPos.row, selectedPos.col)[0],
            0.022,
            chessToWorld(selectedPos.row, selectedPos.col)[1],
          ]}
          innerRadius={0.46}
          outerRadius={0.58}
          color="#ffd166"
          speed={4.0}
          segments={8}
        />
      )}

      {/* Checked King Danger Flare */}
      {checkedKing && (
        <ArcaneRing
          position={[
            chessToWorld(checkedKing.row, checkedKing.col)[0],
            0.026,
            chessToWorld(checkedKing.row, checkedKing.col)[1],
          ]}
          innerRadius={0.46}
          outerRadius={0.64}
          color="#ff2e3b"
          speed={6.5}
          segments={8}
        />
      )}

      {/* Legal Move Target Indicators */}
      {uniqueTargetMoves.map((m) => {
        const [x, z] = chessToWorld(m.to.row, m.to.col);
        const isCapture = Boolean(m.captured);
        const isSpecial = Boolean(m.isCastling || m.isEnPassant || m.promotion);
        return (
          <group
            key={`${m.to.row}-${m.to.col}`}
            position={[x, 0.02, z]}
            onClick={(e) => {
              e.stopPropagation();
              selectSquare(m.to.row, m.to.col);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              document.body.style.cursor = 'pointer';
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto';
            }}
          >
            {/* Generous invisible click tile hitbox */}
            <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[CHESS_TILE * 0.94, CHESS_TILE * 0.94]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
            </mesh>

            {isCapture ? (
              <>
                <ArcaneRing
                  position={[0, 0.008, 0]}
                  innerRadius={0.44}
                  outerRadius={0.57}
                  color="#ff3b47"
                  speed={5.5}
                  segments={8}
                />
                <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[CHESS_TILE * 0.9, CHESS_TILE * 0.9]} />
                  <meshBasicMaterial
                    color="#ff2233"
                    transparent
                    opacity={0.22}
                    depthWrite={false}
                  />
                </mesh>
              </>
            ) : isSpecial ? (
              <ArcaneRing
                position={[0, 0.008, 0]}
                innerRadius={0.24}
                outerRadius={0.46}
                color="#b388ff"
                speed={4.2}
                segments={8}
              />
            ) : (
              <>
                <mesh position={[0, 0.06, 0]}>
                  <octahedronGeometry args={[0.14, 0]} />
                  <meshStandardMaterial
                    color={theme === 'dark' ? '#72f5d0' : '#1b8a6b'}
                    emissive={theme === 'dark' ? '#2ad9ac' : '#127056'}
                    emissiveIntensity={0.9}
                    roughness={0.2}
                    metalness={0.35}
                  />
                </mesh>
                <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.21, 0.28, 8]} />
                  <meshBasicMaterial
                    color={theme === 'dark' ? '#72f5d0' : '#168767'}
                    transparent
                    opacity={0.75}
                    depthWrite={false}
                  />
                </mesh>
              </>
            )}
          </group>
        );
      })}
    </group>
  );
};
