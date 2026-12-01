import React, { useMemo, useRef, useState } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { ChessPiece, ChessPieceType, ChessSide } from '../chess/types';
import { getChessSymbol } from '../chess/constants';
import { chessToWorld } from './chessThemeConfig';
import { CHESS_VISUAL_REGISTRY } from './chessPieceRegistry';
import { ChessPieceVisualRenderer } from './ChessPieceVisualRenderer';
import {
  ActiveChessAnim,
  DyingChessPiece,
  useChessStore,
} from '../store/chessStore';

const crestCache = new Map<string, THREE.CanvasTexture>();

function getChessCrestTexture(type: ChessPieceType, side: ChessSide): THREE.CanvasTexture {
  const key = `crest_${side}_${type}`;
  const cached = crestCache.get(key);
  if (cached) return cached;

  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const c = S / 2;

  const grad = ctx.createRadialGradient(c, c - 16, 10, c, c, S * 0.5);
  if (side === 'white') {
    grad.addColorStop(0, '#f4ebd9');
    grad.addColorStop(0.7, '#d8cab0');
    grad.addColorStop(1, '#a9997c');
  } else {
    grad.addColorStop(0, '#2a3145');
    grad.addColorStop(0.7, '#181c29');
    grad.addColorStop(1, '#0d1018');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c, c, S * 0.49, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = side === 'white' ? '#b88935' : '#6c8cff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(c, c, S * 0.42, 0, Math.PI * 2);
  ctx.stroke();

  const sym = getChessSymbol(type, side);
  ctx.font = '700 144px "Noto Serif", "Segoe UI Symbol", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = side === 'white' ? '#3d2814' : '#d2e2ff';
  ctx.shadowColor = side === 'white' ? 'rgba(180,120,30,0.35)' : 'rgba(108,140,255,0.65)';
  ctx.shadowBlur = 12;
  ctx.fillText(sym, c, c + 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  crestCache.set(key, tex);
  return tex;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

interface ChessPiece3DProps {
  piece: ChessPiece;
  activeAnim: ActiveChessAnim | null;
  dyingInfo?: DyingChessPiece;
  interactive?: boolean;
}

export const ChessPiece3D: React.FC<ChessPiece3DProps> = ({
  piece,
  activeAnim,
  dyingInfo,
  interactive = true,
}) => {
  const theme = useChessStore((s) => s.theme);
  const renderMode = useChessStore((s) => s.pieceRenderMode);
  const selectedPieceId = useChessStore((s) => s.selectedPieceId);
  const inCheckSide = useChessStore((s) => s.inCheckSide);
  const boardFlipped = useChessStore((s) => s.boardFlipped);
  const selectPieceById = useChessStore((s) => s.selectPieceById);

  const [hovered, setHovered] = useState(false);

  const rootRef = useRef<THREE.Group>(null);
  const billboardRef = useRef<THREE.Group>(null);
  const dissolveRef = useRef(0);
  const opacityRef = useRef(1);

  const cfg = CHESS_VISUAL_REGISTRY[piece.type];
  const crestTex = useMemo(
    () => getChessCrestTexture(piece.type, piece.side),
    [piece.type, piece.side]
  );

  const isSelected = interactive && selectedPieceId === piece.id;
  const isCheckedKing = interactive && piece.type === 'king' && inCheckSide === piece.side;

  const isPrimaryMover = Boolean(activeAnim && activeAnim.move.pieceId === piece.id);
  const isCastlingRook = Boolean(
    activeAnim && activeAnim.move.castlingRookId === piece.id
  );

  const [restX, restZ] = chessToWorld(
    dyingInfo ? dyingInfo.pos.row : piece.row,
    dyingInfo ? dyingInfo.pos.col : piece.col
  );

  const [anchorX, anchorZ] = (() => {
    if (isPrimaryMover && activeAnim) {
      return chessToWorld(activeAnim.move.from.row, activeAnim.move.from.col);
    }
    if (isCastlingRook && activeAnim?.move.castlingRookFrom) {
      return chessToWorld(
        activeAnim.move.castlingRookFrom.row,
        activeAnim.move.castlingRookFrom.col
      );
    }
    return [restX, restZ];
  })();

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

    if (dyingInfo) {
      if (now < dyingInfo.startedAt) {
        dissolveRef.current = 0;
      } else {
        const dt = Math.min(1, (now - dyingInfo.startedAt) / dyingInfo.durationMs);
        dissolveRef.current = dt;

        const [ax, az] = chessToWorld(dyingInfo.fromPos.row, dyingInfo.fromPos.col);
        const dx = restX - ax;
        const dz = restZ - az;
        const len = Math.hypot(dx, dz) || 1;
        const knock = easeOutCubic(dt) * (dyingInfo.attackerType === 'rook' ? 0.62 : 0.36);
        x = restX + (dx / len) * knock;
        z = restZ + (dz / len) * knock;
        y = Math.sin(dt * Math.PI) * 0.28;
        tiltX = (dz / len) * dt * 0.55;
        tiltZ = -(dx / len) * dt * 0.55;
      }
    } else if (isCastlingRook && activeAnim?.move.castlingRookFrom && activeAnim.move.castlingRookTo) {
      // Simultaneous Castling Rook glide!
      const rawT = Math.min(1, Math.max(0, (now - activeAnim.startedAt) / activeAnim.durationMs));
      const [fx, fz] = chessToWorld(
        activeAnim.move.castlingRookFrom.row,
        activeAnim.move.castlingRookFrom.col
      );
      const [tx, tz] = chessToWorld(
        activeAnim.move.castlingRookTo.row,
        activeAnim.move.castlingRookTo.col
      );
      const e = easeInOutQuad(rawT);
      x = THREE.MathUtils.lerp(fx, tx, e);
      z = THREE.MathUtils.lerp(fz, tz, e);
      y = Math.sin(rawT * Math.PI) * 0.65;
    } else if (isPrimaryMover && activeAnim) {
      const { move, startedAt, durationMs, impactRatio } = activeAnim;
      const rawT = Math.min(1, Math.max(0, (now - startedAt) / durationMs));
      const [fx, fz] = chessToWorld(move.from.row, move.from.col);
      const [tx, tz] = chessToWorld(move.to.row, move.to.col);
      const dx = tx - fx;
      const dz = tz - fz;

      if (move.pieceType === 'bishop' && move.captured) {
        // Bishop raises crozier, casts spell beam (0..0.48), then glides serenely onto the shattered tile!
        if (rawT < impactRatio + 0.06) {
          x = fx;
          z = fz;
          y = Math.sin((rawT / (impactRatio + 0.06)) * Math.PI) * 0.34;
        } else {
          const rushT = Math.min(
            1,
            (rawT - (impactRatio + 0.06)) / (1 - (impactRatio + 0.06))
          );
          const e = easeInOutQuad(rushT);
          x = THREE.MathUtils.lerp(fx, tx, e);
          z = THREE.MathUtils.lerp(fz, tz, e);
          y = Math.sin(rushT * Math.PI) * 0.32;
        }
      } else if (move.pieceType === 'knight') {
        // High warhorse leap over pieces + flail smash plunge!
        const e = easeInOutQuad(rawT);
        x = THREE.MathUtils.lerp(fx, tx, e);
        z = THREE.MathUtils.lerp(fz, tz, e);
        y = Math.sin(rawT * Math.PI) * 1.65;
        tiltX = Math.cos(rawT * Math.PI) * -0.24;
      } else if (move.pieceType === 'rook') {
        // Heavy grinding stone tower slide with aggressive charge lean!
        const e = move.captured ? Math.pow(rawT, 1.38) : easeInOutQuad(rawT);
        x = THREE.MathUtils.lerp(fx, tx, e);
        z = THREE.MathUtils.lerp(fz, tz, e);
        y = Math.sin(rawT * Math.PI) * 0.06;
        const len = Math.hypot(dx, dz) || 1;
        const lean = Math.sin(rawT * Math.PI) * (move.captured ? 0.2 : 0.1);
        tiltX = (dz / len) * lean;
        tiltZ = -(dx / len) * lean;
      } else if (move.pieceType === 'queen') {
        // Floating regal glide
        const e = easeInOutQuad(rawT);
        x = THREE.MathUtils.lerp(fx, tx, e);
        z = THREE.MathUtils.lerp(fz, tz, e);
        y = Math.sin(rawT * Math.PI) * 0.52;
      } else {
        // King & Pawn heavy stone march
        const e = easeInOutQuad(rawT);
        x = THREE.MathUtils.lerp(fx, tx, e);
        z = THREE.MathUtils.lerp(fz, tz, e);
        y = Math.sin(rawT * Math.PI) * (move.captured ? 0.42 : 0.22);
        if (rawT > 0.86) {
          scaleY = 1 - Math.sin(((rawT - 0.86) / 0.14) * Math.PI) * 0.08;
        }
      }
    } else {
      const targetY = isSelected
        ? 0.22 + Math.sin(clock.getElapsedTime() * 4.0) * 0.045
        : hovered
        ? 0.07
        : 0;
      y = THREE.MathUtils.lerp(root.position.y, targetY, 0.18);
      dissolveRef.current = 0;
    }

    root.position.set(x, y, z);
    root.rotation.set(tiltX, 0, tiltZ);
    root.scale.set(1, scaleY, 1);

    // Cylindrical Y-billboard toward camera + smooth Top-Down collapse into carved royal crest
    const bb = billboardRef.current;
    if (bb) {
      const dxCam = camera.position.x - x;
      const dzCam = camera.position.z - z;
      bb.rotation.y = Math.atan2(dxCam, dzCam);

      const horizDist = Math.hypot(dxCam, dzCam);
      const polarFromTop = Math.atan2(horizDist, Math.max(0.01, camera.position.y));
      const vis = THREE.MathUtils.smoothstep(polarFromTop, 0.18, 0.46);
      opacityRef.current = vis;
      bb.scale.set(1, Math.max(0.02, vis), 1);
      bb.visible = vis > 0.03;
    }
  });

  const plinthColor = piece.side === 'white' ? '#d4c8b2' : '#252a38';
  const rimGlow = piece.side === 'white' ? '#e8b954' : '#6e8cff';
  const crestYaw = boardFlipped ? Math.PI : 0;

  return (
    <group
      ref={rootRef}
      position={[anchorX, 0, anchorZ]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (!interactive) return;
        e.stopPropagation();
        selectPieceById(piece.id);
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        if (!interactive) return;
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        if (!interactive) return;
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Precision Invisible 3D Cylinder Hitbox */}
      {interactive && (
        <mesh position={[0, 0.62, 0]}>
          <cylinderGeometry args={[cfg.baseRadius * 0.9, cfg.baseRadius, 1.24, 12]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
        </mesh>
      )}

      {/* Ground Contact Shadow */}
      <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[cfg.baseRadius * 1.12, 8]} />
        <meshBasicMaterial
          color="#000000"
          transparent
          opacity={theme === 'dark' ? 0.56 : 0.34}
          depthWrite={false}
        />
      </mesh>

      {/* Authentic 8-Sided Octagonal Wizard's Chess Stone Plinth */}
      <mesh position={[0, 0.056, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[cfg.baseRadius * 0.92, cfg.baseRadius * 1.02, 0.11, 8]} />
        <meshStandardMaterial
          color={plinthColor}
          roughness={piece.side === 'white' ? 0.52 : 0.38}
          metalness={piece.side === 'white' ? 0.12 : 0.35}
        />
      </mesh>

      {/* Glowing Arcane Trim Ring around the Octagonal Plinth */}
      <mesh position={[0, 0.036, 0]} rotation={[Math.PI / 2, 0, Math.PI / 8]}>
        <torusGeometry args={[cfg.baseRadius * 0.99, 0.022, 8, 8]} />
        <meshStandardMaterial
          color={rimGlow}
          emissive={rimGlow}
          emissiveIntensity={isSelected ? 2.2 : 0.95}
          roughness={0.28}
          metalness={0.45}
        />
      </mesh>

      {/* Top Engraved Chess Crest (Crisp in Top-Down mode) */}
      <mesh position={[0, 0.114, 0]} rotation={[-Math.PI / 2, 0, crestYaw]}>
        <circleGeometry args={[cfg.baseRadius * 0.86, 28]} />
        <meshStandardMaterial map={crestTex} roughness={0.45} metalness={0.25} />
      </mesh>

      {/* Upright 2.5D Wizard's Chess Stone Statue (or Future Tripo3D .glb Model) */}
      <group ref={billboardRef} position={[0, 0.04, 0]}>
        <ChessPieceVisualRenderer
          type={piece.type}
          side={piece.side}
          theme={theme}
          renderMode={renderMode}
          selected={isSelected}
          hovered={hovered}
          inCheck={isCheckedKing}
          dissolveRef={dissolveRef}
          opacityRef={opacityRef}
        />
      </group>
    </group>
  );
};
