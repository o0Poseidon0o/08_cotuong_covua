import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { VFXEvent } from '../store/gameStore';
import { boardToWorld } from './themeConfig';

/**
 * Radial spark / ember particle burst reusable across all piece captures.
 */
const SparkBurst: React.FC<{
  position: [number, number, number];
  impactAt: number;
  color: string;
  secondaryColor?: string;
  count?: number;
  speed?: number;
  durationMs?: number;
  biasX?: number;
  biasY?: number;
  biasZ?: number;
}> = ({
  position,
  impactAt,
  color,
  secondaryColor = '#fff2c2',
  count = 44,
  speed = 3.2,
  durationMs = 950,
  biasX = 0,
  biasY = 1.2,
  biasZ = 0,
}) => {
  const pointsRef = useRef<THREE.Points>(null);

  const { velocities, initialPositions, colors } = useMemo(() => {
    const vel = new Float32Array(count * 3);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const c1 = new THREE.Color(color);
    const c2 = new THREE.Color(secondaryColor);

    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.65;
      const spd = speed * (0.4 + Math.random() * 0.85);
      vel[i * 3] = Math.cos(theta) * Math.sin(phi) * spd + biasX;
      vel[i * 3 + 1] = Math.cos(phi) * spd + biasY + Math.random() * 1.4;
      vel[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * spd + biasZ;

      pos[i * 3] = (Math.random() - 0.5) * 0.25;
      pos[i * 3 + 1] = 0.25 + Math.random() * 0.4;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 0.25;

      const mixCol = i % 3 === 0 ? c2 : c1;
      col[i * 3] = mixCol.r;
      col[i * 3 + 1] = mixCol.g;
      col[i * 3 + 2] = mixCol.b;
    }
    return { velocities: vel, initialPositions: pos, colors: col };
  }, [count, color, secondaryColor, speed, biasX, biasY, biasZ]);

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(initialPositions), 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }, [initialPositions, colors]);

  useFrame(() => {
    const pts = pointsRef.current;
    if (!pts) return;
    const now = performance.now();
    if (now < impactAt) {
      pts.visible = false;
      return;
    }
    const elapsed = (now - impactAt) / 1000;
    const progress = (now - impactAt) / durationMs;
    if (progress >= 1) {
      pts.visible = false;
      return;
    }
    pts.visible = true;

    const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const gravity = 6.2;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      arr[i3] = initialPositions[i3] + velocities[i3] * elapsed;
      arr[i3 + 1] = Math.max(
        0.04,
        initialPositions[i3 + 1] + velocities[i3 + 1] * elapsed - 0.5 * gravity * elapsed * elapsed
      );
      arr[i3 + 2] = initialPositions[i3 + 2] + velocities[i3 + 2] * elapsed;
    }
    attr.needsUpdate = true;

    const mat = pts.material as THREE.PointsMaterial;
    mat.opacity = (1 - progress) * 0.95;
    mat.size = 0.14 * (1 - progress * 0.5);
  });

  return (
    <points ref={pointsRef} position={position} geometry={geo} visible={false} renderOrder={8}>
      <pointsMaterial
        size={0.14}
        vertexColors
        transparent
        opacity={0.95}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

/**
 * Expanding ground shockwave ring triggered at capture impact.
 */
const ShockwaveRing: React.FC<{
  position: [number, number, number];
  impactAt: number;
  color: string;
  maxScale?: number;
  durationMs?: number;
  delayMs?: number;
}> = ({
  position,
  impactAt,
  color,
  maxScale = 2.6,
  durationMs = 560,
  delayMs = 0,
}) => {
  const meshRef = useRef<THREE.Mesh>(null);

  useFrame(() => {
    const m = meshRef.current;
    if (!m) return;
    const now = performance.now();
    const t = (now - (impactAt + delayMs)) / durationMs;
    if (t < 0 || t > 1) {
      m.visible = false;
      return;
    }
    m.visible = true;
    const eased = 1 - Math.pow(1 - t, 3);
    const s = 0.35 + eased * maxScale;
    m.scale.set(s, s, 1);
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.opacity = (1 - t) * 0.85;
  });

  return (
    <mesh
      ref={meshRef}
      position={[position[0], 0.045, position[2]]}
      rotation={[-Math.PI / 2, 0, 0]}
      visible={false}
      renderOrder={7}
    >
      <ringGeometry args={[0.38, 0.54, 40]} />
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
 * CANNON SIGNATURE VFX: Parabolic flaming catapult boulder arcing over the screen piece
 * + fiery detonation sphere & shockwaves on impact!
 */
const CannonCatapultVFX: React.FC<{ event: VFXEvent }> = ({ event }) => {
  const boulderRef = useRef<THREE.Group>(null);
  const trailRef = useRef<THREE.Mesh>(null);
  const fireballRef = useRef<THREE.Mesh>(null);

  const [fx, fz] = boardToWorld(event.move.from.row, event.move.from.col);
  const [tx, tz] = boardToWorld(event.move.to.row, event.move.to.col);

  useFrame(() => {
    const now = performance.now();
    const flightDuration = Math.max(120, event.impactAt - event.startedAt);
    const flightT = (now - event.startedAt) / flightDuration;

    if (boulderRef.current) {
      if (flightT >= 0 && flightT <= 1) {
        boulderRef.current.visible = true;
        const x = THREE.MathUtils.lerp(fx, tx, flightT);
        const z = THREE.MathUtils.lerp(fz, tz, flightT);
        // High dramatic arc sailing cleanly over the intervening screen piece
        const arcPeak = 3.1;
        const y = 0.72 + Math.sin(flightT * Math.PI) * arcPeak;
        boulderRef.current.position.set(x, y, z);
        boulderRef.current.rotation.x += 0.25;
        boulderRef.current.rotation.z += 0.18;

        if (trailRef.current) {
          const prevT = Math.max(0, flightT - 0.08);
          const px = THREE.MathUtils.lerp(fx, tx, prevT);
          const pz = THREE.MathUtils.lerp(fz, tz, prevT);
          const py = 0.72 + Math.sin(prevT * Math.PI) * arcPeak;
          trailRef.current.position.set(px, py, pz);
          trailRef.current.visible = true;
        }
      } else {
        boulderRef.current.visible = false;
        if (trailRef.current) trailRef.current.visible = false;
      }
    }

    // Fiery detonation flash at impact
    if (fireballRef.current) {
      const boomT = (now - event.impactAt) / 480;
      if (boomT >= 0 && boomT <= 1) {
        fireballRef.current.visible = true;
        const s = 0.4 + Math.sin(boomT * Math.PI * 0.65) * 1.45;
        fireballRef.current.scale.setScalar(s);
        const mat = fireballRef.current.material as THREE.MeshBasicMaterial;
        mat.opacity = (1 - boomT) * 0.85;
      } else {
        fireballRef.current.visible = false;
      }
    }
  });

  return (
    <group>
      {/* Flaming Catapult Boulder */}
      <group ref={boulderRef} visible={false}>
        <mesh>
          <dodecahedronGeometry args={[0.24, 0]} />
          <meshStandardMaterial
            color="#3d2417"
            emissive="#ff4d12"
            emissiveIntensity={2.6}
            roughness={0.7}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.36, 16, 16]} />
          <meshBasicMaterial
            color="#ff8c24"
            transparent
            opacity={0.48}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <pointLight color="#ff7722" intensity={4.5} distance={4.5} />
      </group>

      {/* Trailing Fire Comet Tail */}
      <mesh ref={trailRef} visible={false}>
        <sphereGeometry args={[0.22, 12, 12]} />
        <meshBasicMaterial
          color="#ffaa33"
          transparent
          opacity={0.45}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {/* Explosion Detonation Core */}
      <mesh ref={fireballRef} position={[tx, 0.55, tz]} visible={false} renderOrder={7}>
        <sphereGeometry args={[0.68, 24, 24]} />
        <meshBasicMaterial
          color="#ff6a1a"
          transparent
          opacity={0.85}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <ShockwaveRing position={[tx, 0, tz]} impactAt={event.impactAt} color="#ff5511" maxScale={3.1} />
      <ShockwaveRing
        position={[tx, 0, tz]}
        impactAt={event.impactAt}
        delayMs={90}
        color="#ffcc44"
        maxScale={2.2}
      />
      <SparkBurst
        position={[tx, 0, tz]}
        impactAt={event.impactAt}
        color="#ff621a"
        secondaryColor="#ffe066"
        count={60}
        speed={4.2}
      />
    </group>
  );
};

/**
 * HORSE SIGNATURE VFX: Radiant crescent Guandao blade slash sweeping across target!
 */
const HorseSlashVFX: React.FC<{ event: VFXEvent }> = ({ event }) => {
  const slashRef = useRef<THREE.Mesh>(null);
  const [tx, tz] = boardToWorld(event.move.to.row, event.move.to.col);
  const accent = event.move.side === 'red' ? '#ffaa3b' : '#4df2e3';

  useFrame(() => {
    const m = slashRef.current;
    if (!m) return;
    const t = (performance.now() - event.impactAt) / 360;
    if (t < 0 || t > 1) {
      m.visible = false;
      return;
    }
    m.visible = true;
    m.rotation.z = -0.8 + t * 2.4;
    const s = 0.7 + Math.sin(t * Math.PI) * 0.9;
    m.scale.set(s, s, s);
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.opacity = Math.sin(t * Math.PI) * 0.95;
  });

  return (
    <group>
      <mesh
        ref={slashRef}
        position={[tx, 0.78, tz]}
        rotation={[0.45, 0.3, -0.8]}
        visible={false}
        renderOrder={8}
      >
        <ringGeometry args={[0.62, 0.92, 32, 1, 0, Math.PI * 1.15]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={0.95}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <ShockwaveRing position={[tx, 0, tz]} impactAt={event.impactAt} color={accent} maxScale={2.4} />
      <SparkBurst position={[tx, 0, tz]} impactAt={event.impactAt} color={accent} count={48} speed={3.6} />
    </group>
  );
};

/**
 * ADVISOR SIGNATURE VFX: Rotating mystical octagonal seal rising beneath target!
 */
const AdvisorSealVFX: React.FC<{ event: VFXEvent }> = ({ event }) => {
  const sealRef = useRef<THREE.Mesh>(null);
  const [tx, tz] = boardToWorld(event.move.to.row, event.move.to.col);
  const accent = event.move.side === 'red' ? '#f5b841' : '#3ee6d8';

  useFrame(() => {
    const m = sealRef.current;
    if (!m) return;
    const t = (performance.now() - event.impactAt) / 720;
    if (t < 0 || t > 1) {
      m.visible = false;
      return;
    }
    m.visible = true;
    m.rotation.z = t * Math.PI * 2.4;
    m.position.y = 0.08 + t * 0.95;
    const s = 0.8 + Math.sin(t * Math.PI) * 0.8;
    m.scale.set(s, s, 1);
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.opacity = Math.sin(t * Math.PI) * 0.9;
  });

  return (
    <group>
      <mesh
        ref={sealRef}
        position={[tx, 0.1, tz]}
        rotation={[-Math.PI / 2, 0, 0]}
        visible={false}
        renderOrder={8}
      >
        <ringGeometry args={[0.52, 0.72, 8]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <ShockwaveRing position={[tx, 0, tz]} impactAt={event.impactAt} color={accent} maxScale={2.1} />
      <SparkBurst position={[tx, 0, tz]} impactAt={event.impactAt} color={accent} count={36} speed={2.5} />
    </group>
  );
};

/**
 * GENERAL SIGNATURE VFX: Imperial Heaven Lightning Pillar descending onto target!
 */
const GeneralPillarVFX: React.FC<{ event: VFXEvent }> = ({ event }) => {
  const pillarRef = useRef<THREE.Mesh>(null);
  const [tx, tz] = boardToWorld(event.move.to.row, event.move.to.col);
  const accent = event.move.side === 'red' ? '#ffcf4d' : '#45f5e6';

  useFrame(() => {
    const m = pillarRef.current;
    if (!m) return;
    const t = (performance.now() - event.impactAt) / 560;
    if (t < 0 || t > 1) {
      m.visible = false;
      return;
    }
    m.visible = true;
    const radiusScale = 1 - t * 0.65;
    m.scale.set(radiusScale, 1, radiusScale);
    const mat = m.material as THREE.MeshBasicMaterial;
    mat.opacity = (1 - t) * 0.88;
  });

  return (
    <group>
      <mesh ref={pillarRef} position={[tx, 2.8, tz]} visible={false} renderOrder={8}>
        <cylinderGeometry args={[0.28, 0.45, 5.6, 18, 1, true]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={0.88}
          side={THREE.DoubleSide}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>
      <ShockwaveRing position={[tx, 0, tz]} impactAt={event.impactAt} color={accent} maxScale={3.0} />
      <ShockwaveRing
        position={[tx, 0, tz]}
        impactAt={event.impactAt}
        delayMs={110}
        color="#ffffff"
        maxScale={2.0}
      />
      <SparkBurst position={[tx, 0, tz]} impactAt={event.impactAt} color={accent} count={54} speed={3.8} />
    </group>
  );
};

/**
 * CHARIOT / ELEPHANT / SOLDIER VFX: Directional ramming impact, seismic double rings & sparks!
 */
const ImpactBurstVFX: React.FC<{ event: VFXEvent }> = ({ event }) => {
  const [fx, fz] = boardToWorld(event.move.from.row, event.move.from.col);
  const [tx, tz] = boardToWorld(event.move.to.row, event.move.to.col);
  const dx = tx - fx;
  const dz = tz - fz;
  const len = Math.hypot(dx, dz) || 1;
  const biasX = (dx / len) * 1.4;
  const biasY = 1.3;
  const biasZ = (dz / len) * 1.4;

  const isHeavy = event.move.pieceType === 'chariot' || event.move.pieceType === 'elephant';
  const primary =
    event.move.pieceType === 'elephant'
      ? '#d9a441'
      : event.move.side === 'red'
      ? '#ff6b35'
      : '#38e8d8';

  return (
    <group>
      <ShockwaveRing
        position={[tx, 0, tz]}
        impactAt={event.impactAt}
        color={primary}
        maxScale={isHeavy ? 2.9 : 2.0}
      />
      {isHeavy && (
        <ShockwaveRing
          position={[tx, 0, tz]}
          impactAt={event.impactAt}
          delayMs={100}
          color="#ffe399"
          maxScale={2.1}
        />
      )}
      <SparkBurst
        position={[tx, 0, tz]}
        impactAt={event.impactAt}
        color={primary}
        count={isHeavy ? 52 : 34}
        speed={isHeavy ? 3.8 : 2.9}
        biasX={biasX}
        biasY={biasY}
        biasZ={biasZ}
      />
    </group>
  );
};

export const CaptureVFXLayer: React.FC<{ events: VFXEvent[] }> = ({ events }) => {
  return (
    <group>
      {events.map((ev) => {
        switch (ev.move.pieceType) {
          case 'cannon':
            return <CannonCatapultVFX key={ev.id} event={ev} />;
          case 'horse':
            return <HorseSlashVFX key={ev.id} event={ev} />;
          case 'advisor':
            return <AdvisorSealVFX key={ev.id} event={ev} />;
          case 'general':
            return <GeneralPillarVFX key={ev.id} event={ev} />;
          default:
            return <ImpactBurstVFX key={ev.id} event={ev} />;
        }
      })}
    </group>
  );
};
