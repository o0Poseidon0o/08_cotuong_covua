import React, { useMemo, useRef } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BOARD_COLS_COUNT,
  BOARD_ROWS_COUNT,
  BOARD_TILE,
  boardToWorld,
  SCENE_THEMES,
} from './themeConfig';
import { useGameStore } from '../store/gameStore';
import { ThemeMode } from '../core/types';
import { findGeneral } from '../core/rules';

const BOARD_WIDTH = (BOARD_COLS_COUNT - 1) * BOARD_TILE + 1.5; // ~10.14
const BOARD_DEPTH = (BOARD_ROWS_COUNT - 1) * BOARD_TILE + 1.5; // ~11.22

/**
 * Generates a crisp 2048x2048 Xiangqi board surface texture with
 * authentic Palace diagonals, Cannon/Soldier star crosshairs, and double frame lines.
 */
function createBoardTexture(theme: ThemeMode): THREE.CanvasTexture {
  const w = 2048;
  const h = Math.round((w * BOARD_DEPTH) / BOARD_WIDTH);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const palette = SCENE_THEMES[theme];

  // Base wood / carved stone fill
  const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.1, w * 0.5, h * 0.5, h * 0.65);
  if (theme === 'dark') {
    bgGrad.addColorStop(0, '#2a201b');
    bgGrad.addColorStop(0.65, '#1e1714');
    bgGrad.addColorStop(1, '#140f0d');
  } else {
    bgGrad.addColorStop(0, '#dfc08e');
    bgGrad.addColorStop(0.7, '#cfa870');
    bgGrad.addColorStop(1, '#ba8f57');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Procedural subtle wood/stone grain striations
  ctx.save();
  ctx.globalAlpha = theme === 'dark' ? 0.08 : 0.09;
  for (let i = 0; i < 420; i++) {
    const y = (i / 420) * h;
    ctx.strokeStyle = i % 2 === 0 ? '#000000' : '#ffffff';
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      w * 0.33,
      y + Math.sin(i * 0.7) * 6,
      w * 0.66,
      y - Math.cos(i * 0.5) * 6,
      w,
      y
    );
    ctx.stroke();
  }
  ctx.restore();

  // Coordinate mapping from logical (row 0..9, col 0..8) to canvas px
  const toPx = (row: number, col: number): [number, number] => {
    const [wx, wz] = boardToWorld(row, col);
    const u = (wx + BOARD_WIDTH / 2) / BOARD_WIDTH;
    const v = (wz + BOARD_DEPTH / 2) / BOARD_DEPTH;
    return [u * w, v * h];
  };

  const [x0, y0] = toPx(0, 0);
  const [x8, y9] = toPx(9, 8);
  const [, y4] = toPx(4, 0);
  const [, y5] = toPx(5, 0);

  // Subtle recessed river bed shading behind the 3D water channel
  const riverGrad = ctx.createLinearGradient(0, y4, 0, y5);
  riverGrad.addColorStop(0, theme === 'dark' ? '#091922' : '#3a6a75');
  riverGrad.addColorStop(0.5, theme === 'dark' ? '#0f2836' : '#538b96');
  riverGrad.addColorStop(1, theme === 'dark' ? '#091922' : '#3a6a75');
  ctx.fillStyle = riverGrad;
  ctx.fillRect(x0, y4, x8 - x0, y5 - y4);

  // Outer double decorative border around grid
  const pad = 34;
  ctx.strokeStyle = palette.boardLineColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(x0 - pad, y0 - pad, x8 - x0 + pad * 2, y9 - y0 + pad * 2);

  ctx.strokeStyle = palette.boardLineAccent;
  ctx.lineWidth = 3;
  ctx.strokeRect(x0 - pad - 12, y0 - pad - 12, x8 - x0 + (pad + 12) * 2, y9 - y0 + (pad + 12) * 2);

  // Subtle engraved palace medallion rings
  const drawPalaceWatermark = (centerRow: number) => {
    const [cx, cy] = toPx(centerRow, 4);
    ctx.save();
    ctx.strokeStyle = palette.boardLineAccent;
    ctx.globalAlpha = theme === 'dark' ? 0.16 : 0.14;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 98, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };
  drawPalaceWatermark(1);
  drawPalaceWatermark(8);

  // Grid lines
  ctx.strokeStyle = palette.boardLineColor;
  ctx.lineCap = 'square';

  // Horizontal lines (10 ranks)
  for (let r = 0; r < 10; r++) {
    const [lx, ly] = toPx(r, 0);
    const [rx, ry] = toPx(r, 8);
    ctx.lineWidth = r === 0 || r === 9 || r === 4 || r === 5 ? 6 : 4;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(rx, ry);
    ctx.stroke();
  }

  // Vertical lines (9 files; inner 7 files stop at the river banks)
  for (let c = 0; c < 9; c++) {
    ctx.lineWidth = c === 0 || c === 8 ? 6 : 4;
    const [tx, ty] = toPx(0, c);
    const [bx, by] = toPx(9, c);
    if (c === 0 || c === 8) {
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(bx, by);
      ctx.stroke();
    } else {
      const [, ryTop] = toPx(4, c);
      const [, ryBot] = toPx(5, c);
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx, ryTop);
      ctx.moveTo(tx, ryBot);
      ctx.lineTo(bx, by);
      ctx.stroke();
    }
  }

  // Palace diagonals
  const drawDiag = (r1: number, c1: number, r2: number, c2: number) => {
    const [ax, ay] = toPx(r1, c1);
    const [bx, by] = toPx(r2, c2);
    ctx.lineWidth = 4;
    ctx.strokeStyle = palette.boardLineColor;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
  };
  drawDiag(0, 3, 2, 5);
  drawDiag(0, 5, 2, 3);
  drawDiag(7, 3, 9, 5);
  drawDiag(7, 5, 9, 3);

  // Authentic Xiangqi star crosshairs (Hoa thị) at Cannon & Soldier positions
  const drawCrosshair = (row: number, col: number) => {
    const [cx, cy] = toPx(row, col);
    const gap = 14;
    const arm = 24;
    ctx.lineWidth = 4;
    ctx.strokeStyle = palette.boardLineAccent;

    const corners: [number, number][] = [];
    if (col > 0) {
      corners.push([-1, -1], [-1, 1]);
    }
    if (col < 8) {
      corners.push([1, -1], [1, 1]);
    }

    for (const [sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(cx + sx * (gap + arm), cy + sy * gap);
      ctx.lineTo(cx + sx * gap, cy + sy * gap);
      ctx.lineTo(cx + sx * gap, cy + sy * (gap + arm));
      ctx.stroke();
    }
  };

  // Cannon marks
  drawCrosshair(2, 1);
  drawCrosshair(2, 7);
  drawCrosshair(7, 1);
  drawCrosshair(7, 7);
  // Soldier marks
  for (const c of [0, 2, 4, 6, 8]) {
    drawCrosshair(3, c);
    drawCrosshair(6, c);
  }

  // River calligraphy: 楚 河  —  漢 界
  const riverMidY = (y4 + y5) / 2;
  ctx.save();
  ctx.font = 'bold 116px "Noto Serif", "KaiTi", "STKaiti", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.riverTextColor;
  ctx.shadowColor = theme === 'dark' ? 'rgba(0,0,0,0.85)' : 'rgba(255,245,220,0.5)';
  ctx.shadowBlur = 12;

  const [c1x] = toPx(4, 1.5);
  const [c2x] = toPx(4, 2.7);
  const [c3x] = toPx(4, 5.3);
  const [c4x] = toPx(4, 6.5);

  ctx.fillText('楚', c1x, riverMidY + 4);
  ctx.fillText('河', c2x, riverMidY + 4);
  ctx.fillText('漢', c3x, riverMidY + 4);
  ctx.fillText('界', c4x, riverMidY + 4);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

const RIVER_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RIVER_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform float uShimmerStrength;
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    float wave1 = sin(uv.x * 28.0 + uTime * 1.45 + sin(uv.y * 12.0 + uTime * 0.9) * 1.5);
    float wave2 = cos(uv.x * 42.0 - uTime * 1.1 + uv.y * 18.0);
    float ripple = (wave1 * 0.55 + wave2 * 0.45) * 0.5 + 0.5;

    // Soft bank fade so river blends organically into the stone/wood banks
    float bankFade = smoothstep(0.0, 0.14, uv.y) * smoothstep(1.0, 0.86, uv.y);
    float sideFade = smoothstep(0.0, 0.04, uv.x) * smoothstep(1.0, 0.96, uv.x);

    vec3 col = mix(uDeepColor, uShallowColor, ripple * 0.72);
    float glint = pow(smoothstep(0.68, 0.99, ripple), 3.0) * uShimmerStrength;
    col += vec3(0.85, 0.92, 0.96) * glint;

    float alpha = 0.34 * bankFade * sideFade;
    gl_FragColor = vec4(col, alpha);
  }
`;

const ChuRiverWater: React.FC<{ theme: ThemeMode }> = ({ theme }) => {
  const matRef = useRef<THREE.ShaderMaterial>(null);
  const palette = SCENE_THEMES[theme];

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color(palette.riverDeepColor) },
      uShallowColor: { value: new THREE.Color(palette.riverShallowColor) },
      uShimmerStrength: { value: theme === 'dark' ? 0.34 : 0.45 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useFrame((_, delta) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime.value += delta;
    matRef.current.uniforms.uDeepColor.value.set(palette.riverDeepColor);
    matRef.current.uniforms.uShallowColor.value.set(palette.riverShallowColor);
    matRef.current.uniforms.uShimmerStrength.value = theme === 'dark' ? 0.34 : 0.45;
  });

  const riverW = (BOARD_COLS_COUNT - 1) * BOARD_TILE - 0.04;
  const riverD = BOARD_TILE - 0.06;

  return (
    <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
      <planeGeometry args={[riverW, riverD, 1, 1]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={RIVER_VERTEX_SHADER}
        fragmentShader={RIVER_FRAGMENT_SHADER}
        uniforms={uniforms}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
};

const PulsingRing: React.FC<{
  position: [number, number, number];
  innerRadius: number;
  outerRadius: number;
  color: string;
  speed?: number;
  baseOpacity?: number;
}> = ({ position, innerRadius, outerRadius, color, speed = 3.2, baseOpacity = 0.8 }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!meshRef.current) return;
    const t = clock.getElapsedTime() * speed;
    const s = 1 + Math.sin(t) * 0.07;
    meshRef.current.scale.set(s, s, 1);
    const mat = meshRef.current.material as THREE.MeshBasicMaterial;
    mat.opacity = baseOpacity * (0.72 + Math.sin(t) * 0.28);
  });

  return (
    <mesh ref={meshRef} position={position} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
      <ringGeometry args={[innerRadius, outerRadius, 36]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={baseOpacity}
        side={THREE.DoubleSide}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
};

export const Board3D: React.FC = () => {
  const theme = useGameStore((s) => s.theme);
  const board = useGameStore((s) => s.board);
  const selectedPieceId = useGameStore((s) => s.selectedPieceId);
  const legalMovesForSelected = useGameStore((s) => s.legalMovesForSelected);
  const blockedHints = useGameStore((s) => s.blockedHints);
  const lastMove = useGameStore((s) => s.lastMove);
  const hintMove = useGameStore((s) => s.hintMove);
  const inCheckSide = useGameStore((s) => s.inCheckSide);
  const selectSquare = useGameStore((s) => s.selectSquare);

  const palette = SCENE_THEMES[theme];
  const boardTex = useMemo(() => createBoardTexture(theme), [theme]);

  // Locate selected piece position & threatened general position
  const selectedPos = useMemo(() => {
    if (!selectedPieceId) return null;
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c]?.id === selectedPieceId) return { row: r, col: c };
      }
    }
    return null;
  }, [board, selectedPieceId]);

  const checkedGeneral = useMemo(() => {
    if (!inCheckSide) return null;
    return findGeneral(board, inCheckSide);
  }, [board, inCheckSide]);

  const handleBoardClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const { x, z } = e.point;
    const col = Math.round(x / BOARD_TILE + 4);
    const row = Math.round(z / BOARD_TILE + 4.5);
    if (row >= 0 && row < 10 && col >= 0 && col < 9) {
      selectSquare(row, col);
    }
  };

  const frameThick = 0.42;
  const frameHeight = 0.48;
  const outerW = BOARD_WIDTH + frameThick * 2;
  const outerD = BOARD_DEPTH + frameThick * 2;

  return (
    <group>
      {/* Vast table surface beneath the battlefield board */}
      <mesh position={[0, -0.45, 0]} receiveShadow>
        <boxGeometry args={[46, 0.3, 46]} />
        <meshStandardMaterial
          color={palette.tableTopColor}
          roughness={theme === 'dark' ? 0.85 : 0.72}
          metalness={0.08}
        />
      </mesh>

      {/* Main Board Slab */}
      <mesh
        position={[0, -0.18, 0]}
        receiveShadow
        castShadow
        onClick={handleBoardClick}
      >
        <boxGeometry args={[BOARD_WIDTH, 0.36, BOARD_DEPTH]} />
        <meshStandardMaterial
          color={palette.boardSurfaceBase}
          roughness={theme === 'dark' ? 0.62 : 0.5}
          metalness={theme === 'dark' ? 0.14 : 0.06}
        />
      </mesh>

      {/* High-DPI Engraved Board Top Plane */}
      <mesh
        position={[0, 0.004, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        onClick={handleBoardClick}
      >
        <planeGeometry args={[BOARD_WIDTH, BOARD_DEPTH]} />
        <meshStandardMaterial
          map={boardTex}
          roughness={theme === 'dark' ? 0.52 : 0.46}
          metalness={theme === 'dark' ? 0.16 : 0.08}
        />
      </mesh>

      {/* Live 3D Animated Chu River – Han Border Water */}
      <ChuRiverWater theme={theme} />

      {/* Sculpted Raised Timber/Stone Outer Frame */}
      <group>
        {/* Top & Bottom frame rails */}
        <mesh position={[0, -0.09, -(BOARD_DEPTH + frameThick) / 2]} castShadow receiveShadow>
          <boxGeometry args={[outerW, frameHeight, frameThick]} />
          <meshStandardMaterial color={palette.boardFrameColor} roughness={0.44} metalness={0.18} />
        </mesh>
        <mesh position={[0, -0.09, (BOARD_DEPTH + frameThick) / 2]} castShadow receiveShadow>
          <boxGeometry args={[outerW, frameHeight, frameThick]} />
          <meshStandardMaterial color={palette.boardFrameColor} roughness={0.44} metalness={0.18} />
        </mesh>
        {/* Left & Right frame rails */}
        <mesh position={[-(BOARD_WIDTH + frameThick) / 2, -0.09, 0]} castShadow receiveShadow>
          <boxGeometry args={[frameThick, frameHeight, BOARD_DEPTH]} />
          <meshStandardMaterial color={palette.boardFrameColor} roughness={0.44} metalness={0.18} />
        </mesh>
        <mesh position={[(BOARD_WIDTH + frameThick) / 2, -0.09, 0]} castShadow receiveShadow>
          <boxGeometry args={[frameThick, frameHeight, BOARD_DEPTH]} />
          <meshStandardMaterial color={palette.boardFrameColor} roughness={0.44} metalness={0.18} />
        </mesh>

        {/* Metallic Antique Bronze Corner Brackets */}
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
            position={[sx * (outerW / 2 - 0.16), 0.16, sz * (outerD / 2 - 0.16)]}
          >
            <mesh castShadow>
              <boxGeometry args={[0.56, 0.06, 0.56]} />
              <meshStandardMaterial
                color={palette.boardTrimMetal}
                roughness={0.32}
                metalness={0.82}
              />
            </mesh>
            {/* Corner decorative bronze stud */}
            <mesh position={[0, 0.05, 0]}>
              <sphereGeometry args={[0.09, 14, 14]} />
              <meshStandardMaterial
                color="#e5bd6e"
                roughness={0.25}
                metalness={0.88}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Last Move Highlight Markers */}
      {lastMove && (
        <group>
          {(() => {
            const [fx, fz] = boardToWorld(lastMove.from.row, lastMove.from.col);
            const [tx, tz] = boardToWorld(lastMove.to.row, lastMove.to.col);
            return (
              <>
                <mesh position={[fx, 0.014, fz]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
                  <ringGeometry args={[0.24, 0.34, 32]} />
                  <meshBasicMaterial
                    color="#e6a938"
                    transparent
                    opacity={0.42}
                    depthWrite={false}
                  />
                </mesh>
                <mesh position={[tx, 0.014, tz]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
                  <ringGeometry args={[0.42, 0.5, 32]} />
                  <meshBasicMaterial
                    color="#f2ba49"
                    transparent
                    opacity={0.56}
                    depthWrite={false}
                  />
                </mesh>
              </>
            );
          })()}
        </group>
      )}

      {/* AI Hint Move Highlight */}
      {hintMove && (
        <group>
          {(() => {
            const [fx, fz] = boardToWorld(hintMove.from.row, hintMove.from.col);
            const [tx, tz] = boardToWorld(hintMove.to.row, hintMove.to.col);
            return (
              <>
                <PulsingRing
                  position={[fx, 0.022, fz]}
                  innerRadius={0.44}
                  outerRadius={0.55}
                  color="#3ef0c1"
                  speed={4.5}
                />
                <PulsingRing
                  position={[tx, 0.022, tz]}
                  innerRadius={0.22}
                  outerRadius={0.46}
                  color="#3ef0c1"
                  speed={4.5}
                />
              </>
            );
          })()}
        </group>
      )}

      {/* Selected Piece Glowing Aura */}
      {selectedPos && (
        <PulsingRing
          position={[
            boardToWorld(selectedPos.row, selectedPos.col)[0],
            0.02,
            boardToWorld(selectedPos.row, selectedPos.col)[1],
          ]}
          innerRadius={0.45}
          outerRadius={0.57}
          color="#ffd166"
          speed={4.2}
          baseOpacity={0.95}
        />
      )}

      {/* Checked General Crimson Alarm Ring */}
      {checkedGeneral && (
        <PulsingRing
          position={[
            boardToWorld(checkedGeneral.row, checkedGeneral.col)[0],
            0.024,
            boardToWorld(checkedGeneral.row, checkedGeneral.col)[1],
          ]}
          innerRadius={0.46}
          outerRadius={0.62}
          color="#ff2e3b"
          speed={6.5}
          baseOpacity={0.96}
        />
      )}

      {/* Legal Move Indicators (Empty squares vs Capture targets) */}
      {legalMovesForSelected.map((m) => {
        const [x, z] = boardToWorld(m.to.row, m.to.col);
        const isCapture = Boolean(m.captured);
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
            {/* Generous invisible click disc covering the entire intersection */}
            <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.48, 20]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
            </mesh>
            {isCapture ? (
              <>
                <PulsingRing
                  position={[0, 0.006, 0]}
                  innerRadius={0.43}
                  outerRadius={0.56}
                  color="#ff3b47"
                  speed={5.5}
                  baseOpacity={0.95}
                />
                {/* Vertical crimson targeting pillar subtle glow */}
                <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <circleGeometry args={[0.42, 32]} />
                  <meshBasicMaterial
                    color="#ff2233"
                    transparent
                    opacity={0.22}
                    depthWrite={false}
                  />
                </mesh>
              </>
            ) : (
              <>
                <mesh position={[0, 0.05, 0]}>
                  <sphereGeometry args={[0.13, 18, 18]} />
                  <meshStandardMaterial
                    color={theme === 'dark' ? '#63f0c8' : '#1b8a6b'}
                    emissive={theme === 'dark' ? '#29d4a6' : '#127056'}
                    emissiveIntensity={0.85}
                    roughness={0.2}
                    metalness={0.3}
                  />
                </mesh>
                <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.19, 0.25, 24]} />
                  <meshBasicMaterial
                    color={theme === 'dark' ? '#63f0c8' : '#168767'}
                    transparent
                    opacity={0.72}
                    depthWrite={false}
                  />
                </mesh>
              </>
            )}
          </group>
        );
      })}

      {/* Blocked Horse Leg / Elephant Eye Visual Indicators */}
      {blockedHints.map((hint, idx) => {
        const [bx, bz] = boardToWorld(hint.blockerPos.row, hint.blockerPos.col);
        return (
          <group key={`blk-${idx}`} position={[bx, 0.026, bz]}>
            <mesh rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
              <ringGeometry args={[0.42, 0.49, 4]} />
              <meshBasicMaterial
                color="#ff6b35"
                transparent
                opacity={0.62}
                depthWrite={false}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
};
