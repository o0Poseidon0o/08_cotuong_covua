import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ChessVFXEvent } from '../store/chessStore';
import { chessToWorld } from './chessThemeConfig';
import { ChessSide } from '../chess/types';

/**
 * Iconic Harry Potter Wizard's Chess 3D Stone Shatter Debris!
 * Spawns actual tumbling marble / obsidian stone fragments that fly outward and bounce off the chessboard.
 */
const StoneRubbleBurst: React.FC<{
  position: [number, number, number];
  impactAt: number;
  victimSide: ChessSide;
  count?: number;
}> = ({ position, impactAt, victimSide, count = 18 }) => {
  const groupRef = useRef<THREE.Group>(null);

  const chunks = useMemo(() => {
    return Array.from({ length: count }, () => {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 2.8;
      return {
        vx: Math.cos(ang) * spd,
        vy: 2.2 + Math.random() * 3.1,
        vz: Math.sin(ang) * spd,
        rx: (Math.random() - 0.5) * 14,
        ry: (Math.random() - 0.5) * 14,
        rz: (Math.random() - 0.5) * 14,
        scale: 0.08 + Math.random() * 0.11,
        y0: 0.22 + Math.random() * 0.65,
      };
    });
  }, [count]);

  const stoneColor = victimSide === 'white' ? '#dcd2be' : '#2a3040';

  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    const now = performance.now();
    if (now < impactAt) {
      g.visible = false;
      return;
    }
    const elapsed = (now - impactAt) / 1000;
    const dur = 1.15;
    if (elapsed > dur) {
      g.visible = false;
      return;
    }
    g.visible = true;
    const fadeScale = elapsed > 0.72 ? Math.max(0, 1 - (elapsed - 0.72) / (dur - 0.72)) : 1;
    const gravity = 11.5;

    g.children.forEach((child, i) => {
      const c = chunks[i];
      if (!c) return;
      const x = c.vx * elapsed * 0.85;
      const z = c.vz * elapsed * 0.85;
      // Simple single bounce physics off marble tiles
      let y = c.y0 + c.vy * elapsed - 0.5 * gravity * elapsed * elapsed;
      if (y < 0.08) {
        const over = 0.08 - y;
        y = 0.08 + Math.abs(Math.sin(over * 2.2)) * 0.22 * fadeScale;
      }
      child.position.set(x, y, z);
      child.rotation.set(c.rx * elapsed, c.ry * elapsed, c.rz * elapsed);
      child.scale.setScalar(c.scale * fadeScale);
    });
  });

  return (
    <group ref={groupRef} position={position} visible={false}>
      {chunks.map((_, i) => (
        <mesh key={i} castShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial
            color={stoneColor}
            roughness={0.62}
            metalness={victimSide === 'white' ? 0.08 : 0.3}
          />
        </mesh>
      ))}
    </group>
  );
};

const ArcaneSparks: React.FC<{
  position: [number, number, number];
  impactAt: number;
  color: string;
  count?: number;
  speed?: number;
}> = ({ position, impactAt, color, count = 42, speed = 3.2 }) => {
  const ref = useRef<THREE.Points>(null);

  const { vel, initPos } = useMemo(() => {
    const v = new Float32Array(count * 3);
    const p = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.65;
      const sp = speed * (0.4 + Math.random() * 0.8);
      v[i * 3] = Math.cos(th) * Math.sin(ph) * sp;
      v[i * 3 + 1] = Math.cos(ph) * sp + 1.3 + Math.random() * 1.3;
      v[i * 3 + 2] = Math.sin(th) * Math.sin(ph) * sp;

      p[i * 3] = (Math.random() - 0.5) * 0.26;
      p[i * 3 + 1] = 0.3 + Math.random() * 0.5;
      p[i * 3 + 2] = (Math.random() - 0.5) * 0.26;
    }
    return { vel: v, initPos: p };
  }, [count, speed]);

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(initPos), 3));
    return g;
  }, [initPos]);

  useFrame(() => {
    const pts = ref.current;
    if (!pts) return;
    const now = performance.now();
    if (now < impactAt) {
      pts.visible = false;
      return;
    }
    const elapsed = (now - impactAt) / 1000;
    const t = elapsed / 0.95;
    if (t >= 1) {
      pts.visible = false;
      return;
    }
    pts.visible = true;
    const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      arr[i3] = initPos[i3] + vel[i3] * elapsed;
      arr[i3 + 1] = Math.max(0.05, initPos[i3 + 1] + vel[i3 + 1] * elapsed - 2.6 * elapsed * elapsed);
      arr[i3 + 2] = initPos[i3 + 2] + vel[i3 + 2] * elapsed;
    }
    attr.needsUpdate = true;
    const mat = pts.material as THREE.PointsMaterial;
    mat.opacity = (1 - t) * 0.95;
  });

  return (
    <points ref={ref} position={position} geometry={geo} visible={false} renderOrder={8}>
      <pointsMaterial
        color={color}
        size={0.13}
        transparent
        opacity={0.95}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

const ArcaneShockwave: React.FC<{
  position: [number, number, number];
  impactAt: number;
  color: string;
  maxScale?: number;
  delayMs?: number;
}> = ({ position, impactAt, color, maxScale = 2.6, delayMs = 0 }) => {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    const t = (performance.now() - (impactAt + delayMs)) / 560;
    if (t < 0 || t > 1) {
      m.visible = false;
      return;
    }
    m.visible = true;
    const s = 0.35 + (1 - Math.pow(1 - t, 3)) * maxScale;
    m.scale.set(s, s, 1);
    (m.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
  });

  return (
    <mesh
      ref={ref}
      position={[position[0], 0.045, position[2]]}
      rotation={[-Math.PI / 2, 0, 0]}
      visible={false}
      renderOrder={7}
    >
      <ringGeometry args={[0.38, 0.54, 8]} />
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

/**
 * BISHOP SIGNATURE VFX: Crozier Staff Arcane Spell Bolt arcing from Bishop to Target!
 */
const BishopSpellBoltVFX: React.FC<{ event: ChessVFXEvent }> = ({ event }) => {
  const orbRef = useRef<THREE.Group>(null);
  const [fx, fz] = chessToWorld(event.move.from.row, event.move.from.col);
  const targetPos = event.move.capturedPos ?? event.move.to;
  const [tx, tz] = chessToWorld(targetPos.row, targetPos.col);
  const accent = event.move.side === 'white' ? '#ffd166' : '#8b7dff';

  useFrame(() => {
    const orb = orbRef.current;
    if (!orb) return;
    const now = performance.now();
    const dur = Math.max(120, event.impactAt - event.startedAt);
    const t = (now - event.startedAt) / dur;
    if (t < 0 || t > 1) {
      orb.visible = false;
      return;
    }
    orb.visible = true;
    orb.position.set(
      THREE.MathUtils.lerp(fx, tx, t),
      1.1 + Math.sin(t * Math.PI) * 1.4,
      THREE.MathUtils.lerp(fz, tz, t)
    );
    orb.rotation.y += 0.22;
  });

  return (
    <group>
      <group ref={orbRef} visible={false}>
        <mesh>
          <octahedronGeometry args={[0.22, 1]} />
          <meshBasicMaterial color={accent} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.42, 14, 14]} />
          <meshBasicMaterial
            color={accent}
            transparent
            opacity={0.45}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <pointLight color={accent} intensity={4.5} distance={4.5} />
      </group>
      <ArcaneShockwave position={[tx, 0, tz]} impactAt={event.impactAt} color={accent} maxScale={2.9} />
      <ArcaneSparks position={[tx, 0, tz]} impactAt={event.impactAt} color={accent} count={52} speed={3.8} />
      {event.move.captured && (
        <StoneRubbleBurst
          position={[tx, 0, tz]}
          impactAt={event.impactAt}
          victimSide={event.move.captured.side}
        />
      )}
    </group>
  );
};

/**
 * KNIGHT SIGNATURE VFX: Spinning Morningstar Flail Arc Smash!
 */
const KnightFlailVFX: React.FC<{ event: ChessVFXEvent }> = ({ event }) => {
  const arcRef = useRef<THREE.Mesh>(null);
  const targetPos = event.move.capturedPos ?? event.move.to;
  const [tx, tz] = chessToWorld(targetPos.row, targetPos.col);
  const accent = event.move.side === 'white' ? '#ffcf5c' : '#7ea8ff';

  useFrame(() => {
    const m = arcRef.current;
    if (!m) return;
    const t = (performance.now() - event.impactAt) / 360;
    if (t < 0 || t > 1) {
      m.visible = false;
      return;
    }
    m.visible = true;
    m.rotation.z = -1.2 + t * 3.8;
    const s = 0.75 + Math.sin(t * Math.PI) * 0.85;
    m.scale.set(s, s, s);
    (m.material as THREE.MeshBasicMaterial).opacity = Math.sin(t * Math.PI) * 0.95;
  });

  return (
    <group>
      <mesh
        ref={arcRef}
        position={[tx, 0.85, tz]}
        rotation={[0.5, 0.2, 0]}
        visible={false}
        renderOrder={8}
      >
        <ringGeometry args={[0.58, 0.88, 28, 1, 0, Math.PI * 1.25]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={0.95}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <ArcaneShockwave position={[tx, 0, tz]} impactAt={event.impactAt} color={accent} maxScale={2.5} />
      <ArcaneSparks position={[tx, 0, tz]} impactAt={event.impactAt} color={accent} count={48} speed={3.6} />
      {event.move.captured && (
        <StoneRubbleBurst
          position={[tx, 0, tz]}
          impactAt={event.impactAt}
          victimSide={event.move.captured.side}
          count={22}
        />
      )}
    </group>
  );
};

/**
 * ROYAL / PROMOTION PILLAR VFX: King Greatsword Cleave, Queen Arcane Nova, or Pawn Transfiguration Beam!
 */
const ArcanePillarVFX: React.FC<{ event: ChessVFXEvent }> = ({ event }) => {
  const pillarRef = useRef<THREE.Mesh>(null);
  const targetPos = event.move.capturedPos ?? event.move.to;
  const [tx, tz] = chessToWorld(targetPos.row, targetPos.col);
  const accent = event.move.promotion
    ? '#ffe066'
    : event.move.side === 'white'
    ? '#ffd166'
    : '#7a9dff';

  useFrame(() => {
    const m = pillarRef.current;
    if (!m) return;
    const t = (performance.now() - event.impactAt) / 620;
    if (t < 0 || t > 1) {
      m.visible = false;
      return;
    }
    m.visible = true;
    const rScale = 1 - t * 0.65;
    m.scale.set(rScale, 1, rScale);
    (m.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85;
  });

  return (
    <group>
      <mesh ref={pillarRef} position={[tx, 2.8, tz]} visible={false} renderOrder={8}>
        <cylinderGeometry args={[0.26, 0.48, 5.6, 8, 1, true]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={0.85}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <ArcaneShockwave position={[tx, 0, tz]} impactAt={event.impactAt} color={accent} maxScale={3.0} />
      <ArcaneShockwave
        position={[tx, 0, tz]}
        impactAt={event.impactAt}
        delayMs={100}
        color="#ffffff"
        maxScale={2.0}
      />
      <ArcaneSparks position={[tx, 0, tz]} impactAt={event.impactAt} color={accent} count={54} speed={3.8} />
      {event.move.captured && (
        <StoneRubbleBurst
          position={[tx, 0, tz]}
          impactAt={event.impactAt}
          victimSide={event.move.captured.side}
          count={22}
        />
      )}
    </group>
  );
};

/**
 * ROOK / PAWN HEAVY STONE SMASH VFX
 */
const StoneSmashVFX: React.FC<{ event: ChessVFXEvent }> = ({ event }) => {
  const targetPos = event.move.capturedPos ?? event.move.to;
  const [tx, tz] = chessToWorld(targetPos.row, targetPos.col);
  const isRook = event.move.pieceType === 'rook';
  const accent = event.move.side === 'white' ? '#f5c259' : '#6f95ff';

  return (
    <group>
      <ArcaneShockwave
        position={[tx, 0, tz]}
        impactAt={event.impactAt}
        color={accent}
        maxScale={isRook ? 3.0 : 2.0}
      />
      {isRook && (
        <ArcaneShockwave
          position={[tx, 0, tz]}
          impactAt={event.impactAt}
          delayMs={100}
          color="#ffe399"
          maxScale={2.1}
        />
      )}
      <ArcaneSparks
        position={[tx, 0, tz]}
        impactAt={event.impactAt}
        color={accent}
        count={isRook ? 50 : 32}
        speed={isRook ? 3.8 : 2.8}
      />
      {event.move.captured && (
        <StoneRubbleBurst
          position={[tx, 0, tz]}
          impactAt={event.impactAt}
          victimSide={event.move.captured.side}
          count={isRook ? 24 : 14}
        />
      )}
    </group>
  );
};

export const ChessCaptureVFXLayer: React.FC<{ events: ChessVFXEvent[] }> = ({ events }) => {
  return (
    <group>
      {events.map((ev) => {
        if (ev.move.promotion) return <ArcanePillarVFX key={ev.id} event={ev} />;
        switch (ev.move.pieceType) {
          case 'bishop':
            return <BishopSpellBoltVFX key={ev.id} event={ev} />;
          case 'knight':
            return <KnightFlailVFX key={ev.id} event={ev} />;
          case 'king':
          case 'queen':
            return <ArcanePillarVFX key={ev.id} event={ev} />;
          default:
            return <StoneSmashVFX key={ev.id} event={ev} />;
        }
      })}
    </group>
  );
};
