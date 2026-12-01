import React, { useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { Piece, PieceType, Side } from '../core/types';
import { getPieceChar } from '../core/constants';
import { hasCrossedRiver } from '../core/rules';
import { boardToWorld } from './themeConfig';
import { PIECE_VISUAL_REGISTRY } from './pieceRegistry';
import { PieceVisualRenderer } from './PieceVisualRenderer';
import { ActiveMoveAnim, DyingPiece, useGameStore } from '../store/gameStore';

// Cached procedural top medallion textures so Top-Down view & plinths look ultra-sharp
const medallionCache = new Map<string, THREE.CanvasTexture>();

function getMedallionTexture(type: PieceType, side: Side): THREE.CanvasTexture {
  const key = `${side}_${type}`;
  const existing = medallionCache.get(key);
  if (existing) return existing;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  // Radial bronze/obsidian coin base
  const grad = ctx.createRadialGradient(cx, cy - 18, 12, cx, cy, size * 0.5);
  if (side === 'red') {
    grad.addColorStop(0, '#5a2219');
    grad.addColorStop(0.68, '#36130f');
    grad.addColorStop(1, '#1f0b08');
  } else {
    grad.addColorStop(0, '#182b33');
    grad.addColorStop(0.68, '#0f1c24');
    grad.addColorStop(1, '#081016');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  // Outer carved gold / jade rings
  ctx.strokeStyle = side === 'red' ? '#e5b254' : '#4fd1c5';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = side === 'red' ? 'rgba(255, 210, 125, 0.55)' : 'rgba(130, 235, 225, 0.45)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.37, 0, Math.PI * 2);
  ctx.stroke();

  // Official Chinese Calligraphy Character
  const char = getPieceChar(type, side);
  ctx.font = '900 132px "Noto Serif", "KaiTi", "STKaiti", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = side === 'red' ? '#ff6454' : '#79f2e6';
  ctx.shadowColor = side === 'red' ? 'rgba(255, 72, 48, 0.6)' : 'rgba(56, 224, 210, 0.55)';
  ctx.shadowBlur = 14;
  ctx.fillText(char, cx, cy + 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  medallionCache.set(key, tex);
  return tex;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

interface Piece3DProps {
  piece: Piece;
  activeAnim: ActiveMoveAnim | null;
  dyingInfo?: DyingPiece;
  interactive?: boolean;
}

export const Piece3D: React.FC<Piece3DProps> = ({
  piece,
  activeAnim,
  dyingInfo,
  interactive = true,
}) => {
  const theme = useGameStore((s) => s.theme);
  const renderMode = useGameStore((s) => s.pieceRenderMode);
  const selectedPieceId = useGameStore((s) => s.selectedPieceId);
  const inCheckSide = useGameStore((s) => s.inCheckSide);
  const selectPieceById = useGameStore((s) => s.selectPieceById);
  const boardFlipped = useGameStore((s) => s.boardFlipped);

  const [hovered, setHovered] = useState(false);

  const rootRef = useRef<THREE.Group>(null);
  const statueBillboardRef = useRef<THREE.Group>(null);
  const dissolveRef = useRef(0);
  const opacityRef = useRef(1);

  const cfg = PIECE_VISUAL_REGISTRY[piece.type];
  const medallionTex = useMemo(
    () => getMedallionTexture(piece.type, piece.side),
    [piece.type, piece.side]
  );

  const isSelected = interactive && selectedPieceId === piece.id;
  const isCheckedGeneral =
    interactive && piece.type === 'general' && inCheckSide === piece.side;
  const isCrossedSoldier =
    piece.type === 'soldier' && hasCrossedRiver(piece.row, piece.side);

  const isMoving = Boolean(activeAnim && activeAnim.move.pieceId === piece.id);

  // Initial world position (avoid 1-frame jump to destination while move animation starts)
  const [restX, restZ] = boardToWorld(piece.row, piece.col);
  const [anchorX, anchorZ] =
    isMoving && activeAnim
      ? boardToWorld(activeAnim.move.from.row, activeAnim.move.from.col)
      : [restX, restZ];

  useFrame(({ camera, clock }) => {
    const root = rootRef.current;
    if (!root) return;

    const now = performance.now();
    let x = restX;
    let y = 0;
    let z = restZ;
    let tiltX = 0;
    let tiltZ = 0;
    let scaleY = 1;

    // 1) Dying / Captured animation (recoil + molten dissolve)
    if (dyingInfo) {
      if (now < dyingInfo.startedAt) {
        // Still standing before projectile / attacker impacts!
        dissolveRef.current = 0;
      } else {
        const dt = Math.min(1, (now - dyingInfo.startedAt) / dyingInfo.durationMs);
        dissolveRef.current = dt;

        // Direction away from attacker for satisfying physical knockback
        const [ax, az] = boardToWorld(dyingInfo.fromPos.row, dyingInfo.fromPos.col);
        const dx = restX - ax;
        const dz = restZ - az;
        const len = Math.hypot(dx, dz) || 1;
        const knock = easeOutCubic(dt) * (dyingInfo.attackerType === 'chariot' ? 0.55 : 0.34);
        x = restX + (dx / len) * knock;
        z = restZ + (dz / len) * knock;
        y = Math.sin(dt * Math.PI) * 0.32;
        tiltX = (dz / len) * dt * 0.45;
        tiltZ = -(dx / len) * dt * 0.45;
      }
    } else if (isMoving && activeAnim) {
      // 2) Piece-specific 3D Movement Choreography
      const { move, startedAt, durationMs, impactRatio } = activeAnim;
      const rawT = Math.min(1, Math.max(0, (now - startedAt) / durationMs));
      const [fx, fz] = boardToWorld(move.from.row, move.from.col);
      const [tx, tz] = boardToWorld(move.to.row, move.to.col);
      const dx = tx - fx;
      const dz = tz - fz;

      if (move.pieceType === 'cannon' && move.captured) {
        // Cannon holds position while catapult fires (0..0.55), recoils on launch, then rolls in (0.58..1.0)!
        if (rawT < 0.22) {
          const recoil = Math.sin((rawT / 0.22) * Math.PI) * 0.14;
          const len = Math.hypot(dx, dz) || 1;
          x = fx - (dx / len) * recoil;
          z = fz - (dz / len) * recoil;
          scaleY = 1 - recoil * 0.35;
        } else if (rawT < impactRatio + 0.06) {
          x = fx;
          z = fz;
        } else {
          const rushT = Math.min(1, (rawT - (impactRatio + 0.06)) / (1 - (impactRatio + 0.06)));
          const e = easeInOutQuad(rushT);
          x = THREE.MathUtils.lerp(fx, tx, e);
          z = THREE.MathUtils.lerp(fz, tz, e);
          y = Math.sin(rushT * Math.PI) * 0.22;
        }
      } else if (move.pieceType === 'horse') {
        // High warhorse L-leap with curved bend + rearing tilt
        const e = easeInOutQuad(rawT);
        // Subtle bend toward the orthogonal leg at mid-air
        const legX = Math.abs(move.to.col - move.from.col) === 2 ? Math.sign(dx) * 0.35 : 0;
        const legZ = Math.abs(move.to.row - move.from.row) === 2 ? Math.sign(dz) * 0.35 : 0;
        const midCurve = Math.sin(rawT * Math.PI);
        x = THREE.MathUtils.lerp(fx, tx, e) + legX * midCurve * 0.42;
        z = THREE.MathUtils.lerp(fz, tz, e) + legZ * midCurve * 0.42;
        y = Math.sin(rawT * Math.PI) * 1.42;
        // Lean up while ascending, plunge slightly on impact
        tiltX = Math.cos(rawT * Math.PI) * -0.22;
      } else if (move.pieceType === 'chariot') {
        // Fast accelerating ramming charge!
        const e = move.captured ? Math.pow(rawT, 1.35) : easeInOutQuad(rawT);
        x = THREE.MathUtils.lerp(fx, tx, e);
        z = THREE.MathUtils.lerp(fz, tz, e);
        y = Math.sin(rawT * Math.PI) * 0.08;
        const len = Math.hypot(dx, dz) || 1;
        const chargeLean = Math.sin(rawT * Math.PI) * (move.captured ? 0.22 : 0.12);
        tiltX = (dz / len) * chargeLean;
        tiltZ = -(dx / len) * chargeLean;
      } else if (move.pieceType === 'elephant') {
        // Weighty war-elephant stride & seismic stomp drop
        const e = easeInOutQuad(rawT);
        x = THREE.MathUtils.lerp(fx, tx, e);
        z = THREE.MathUtils.lerp(fz, tz, e);
        y = Math.pow(Math.sin(rawT * Math.PI), 0.72) * 0.85;
        if (rawT > 0.85) {
          // Ground impact squash
          scaleY = 1 - Math.sin(((rawT - 0.85) / 0.15) * Math.PI) * 0.12;
        }
      } else {
        // General, Advisor, Soldier: clean crisp tactile arc
        const e = easeInOutQuad(rawT);
        x = THREE.MathUtils.lerp(fx, tx, e);
        z = THREE.MathUtils.lerp(fz, tz, e);
        y = Math.sin(rawT * Math.PI) * (move.captured ? 0.46 : 0.28);
      }
    } else {
      // 3) Idle / Selected / Hovered subtle physical lift
      const targetY = isSelected ? 0.22 + Math.sin(clock.getElapsedTime() * 4.2) * 0.04 : hovered ? 0.07 : 0;
      y = THREE.MathUtils.lerp(root.position.y, targetY, 0.18);
      dissolveRef.current = 0;
    }

    root.position.set(x, y, z);
    root.rotation.set(tiltX, 0, tiltZ);
    root.scale.set(1, scaleY, 1);

    // 4) Cylindrical Y-billboard toward camera + smooth morph into Top-Down engraved medallion!
    const billboard = statueBillboardRef.current;
    if (billboard) {
      const dxCam = camera.position.x - x;
      const dzCam = camera.position.z - z;
      billboard.rotation.y = Math.atan2(dxCam, dzCam);

      // Compute camera elevation angle from vertical (0 = straight Top-Down, PI/2 = side view)
      const horizDist = Math.hypot(dxCam, dzCam);
      const polarFromTop = Math.atan2(horizDist, Math.max(0.01, camera.position.y));
      // Smoothly shrink & fade upright 2.5D statue when viewing almost straight down!
      const statueVis = THREE.MathUtils.smoothstep(polarFromTop, 0.18, 0.46);
      opacityRef.current = statueVis;
      billboard.scale.set(1, Math.max(0.02, statueVis), 1);
      billboard.visible = statueVis > 0.03;
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    selectPieceById(piece.id);
  };

  const handlePointerOver = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    setHovered(true);
    document.body.style.cursor = 'pointer';
  };

  const handlePointerOut = () => {
    if (!interactive) return;
    setHovered(false);
    document.body.style.cursor = 'auto';
  };

  const plinthMetalColor = piece.side === 'red' ? '#9e6b30' : '#2a3542';
  const rimGlowColor = piece.side === 'red' ? '#e8453c' : '#2ad4c5';
  const medallionYaw = boardFlipped ? Math.PI : 0;

  return (
    <group
      ref={rootRef}
      position={[anchorX, 0, anchorZ]}
      onClick={handleClick}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
    >
      {/* Precision Invisible 3D Cylinder Hitbox so transparent statue corners never steal clicks */}
      {interactive && (
        <mesh position={[0, 0.52, 0]}>
          <cylinderGeometry args={[cfg.baseRadius * 0.92, cfg.baseRadius, 1.04, 16]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      )}
      {/* Ground Contact Shadow */}
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[cfg.baseRadius * 1.06, 28]} />
        <meshBasicMaterial
          color="#000000"
          transparent
          opacity={theme === 'dark' ? 0.52 : 0.34}
          depthWrite={false}
        />
      </mesh>

      {/* 3D Sculpted Circular Bronze / Obsidian Pedestal (Đế Đồng 3D) */}
      <mesh position={[0, 0.052, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[cfg.baseRadius * 0.94, cfg.baseRadius, 0.1, 32]} />
        <meshStandardMaterial
          color={plinthMetalColor}
          roughness={0.34}
          metalness={0.78}
        />
      </mesh>

      {/* Glowing Faction Team Ring around the Pedestal Base */}
      <mesh position={[0, 0.038, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[cfg.baseRadius * 0.98, 0.022, 10, 36]} />
        <meshStandardMaterial
          color={rimGlowColor}
          emissive={rimGlowColor}
          emissiveIntensity={isSelected ? 2.1 : isCrossedSoldier ? 1.55 : 0.9}
          roughness={0.25}
          metalness={0.4}
        />
      </mesh>

      {/* Top Engraved Calligraphy Medallion (Crisp in Top-Down view & visible beneath statue) */}
      <mesh
        position={[0, 0.104, 0]}
        rotation={[-Math.PI / 2, 0, medallionYaw]}
      >
        <circleGeometry args={[cfg.baseRadius * 0.89, 32]} />
        <meshStandardMaterial
          map={medallionTex}
          roughness={0.4}
          metalness={0.45}
        />
      </mesh>

      {/* Veteran River-Crossed Soldier Golden Halo */}
      {isCrossedSoldier && !dyingInfo && (
        <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[cfg.baseRadius * 1.02, cfg.baseRadius * 1.12, 32]} />
          <meshBasicMaterial
            color="#f5c451"
            transparent
            opacity={0.75}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      )}

      {/* Upright 2.5D Sculpted Statue (or Tripo3D .glb Model via Modular Renderer) */}
      <group ref={statueBillboardRef} position={[0, 0.04, 0]}>
        <PieceVisualRenderer
          type={piece.type}
          side={piece.side}
          theme={theme}
          renderMode={renderMode}
          selected={isSelected}
          hovered={hovered}
          inCheck={isCheckedGeneral}
          dissolveRef={dissolveRef}
          opacityRef={opacityRef}
        />
      </group>
    </group>
  );
};
