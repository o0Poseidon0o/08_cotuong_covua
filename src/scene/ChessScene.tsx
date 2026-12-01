import React, { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../store/gameStore';
import { getAllPieces } from '../core/constants';
import { SCENE_THEMES } from './themeConfig';
import { Board3D } from './Board3D';
import { Piece3D } from './Piece3D';
import { CaptureVFXLayer } from './CaptureVFX';
import { CapturedTray3D } from './CapturedTray3D';
import { CameraRig } from './CameraRig';
import { ThemeMode } from '../core/types';

/**
 * Ambient drifting lantern embers (Dark theme) or sunlit dust motes (Light theme).
 */
const AtmosphericParticles: React.FC<{ theme: ThemeMode }> = ({ theme }) => {
  const ptsRef = useRef<THREE.Points>(null);
  const count = 85;
  const palette = SCENE_THEMES[theme];

  const { positions, speeds } = useMemo(() => {
    const p = new Float32Array(count * 3);
    const s = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * 18;
      p[i * 3 + 1] = 0.4 + Math.random() * 6.5;
      p[i * 3 + 2] = (Math.random() - 0.5) * 18;
      s[i] = 0.25 + Math.random() * 0.55;
    }
    return { positions: p, speeds: s };
  }, []);

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, [positions]);

  useFrame(({ clock }, delta) => {
    const pts = ptsRef.current;
    if (!pts) return;
    const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const t = clock.getElapsedTime();
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      arr[i3 + 1] += speeds[i] * delta * (theme === 'dark' ? 0.55 : 0.22);
      arr[i3] += Math.sin(t * 0.6 + i) * delta * 0.14;
      if (arr[i3 + 1] > 7.2) {
        arr[i3 + 1] = 0.35;
      }
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={ptsRef} geometry={geo}>
      <pointsMaterial
        color={palette.particleColor}
        size={theme === 'dark' ? 0.085 : 0.065}
        transparent
        opacity={palette.particleOpacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

/**
 * Flickering war-tent corner lanterns for Dark Theme (and soft warm bounce in Light Theme).
 */
const ThemeLightingRig: React.FC<{ theme: ThemeMode }> = ({ theme }) => {
  const palette = SCENE_THEMES[theme];
  const lanternLeftRef = useRef<THREE.PointLight>(null);
  const lanternRightRef = useRef<THREE.PointLight>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const flicker1 = 1 + Math.sin(t * 6.3) * 0.09 + Math.sin(t * 14.1) * 0.04;
    const flicker2 = 1 + Math.cos(t * 5.7) * 0.09 + Math.cos(t * 11.9) * 0.04;
    if (lanternLeftRef.current) {
      lanternLeftRef.current.intensity = palette.lanternIntensity * flicker1 * 18;
    }
    if (lanternRightRef.current) {
      lanternRightRef.current.intensity = palette.lanternIntensity * flicker2 * 18;
    }
  });

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <fog attach="fog" args={[palette.fogColor, palette.fogNear, palette.fogFar]} />

      <ambientLight color={palette.ambientColor} intensity={palette.ambientIntensity} />
      <hemisphereLight
        color={palette.hemiSky}
        groundColor={palette.hemiGround}
        intensity={palette.hemiIntensity}
      />

      {/* Primary Key Shadow Light */}
      <directionalLight
        position={palette.keyLightPos}
        color={palette.keyLightColor}
        intensity={palette.keyLightIntensity}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={2}
        shadow-camera-far={34}
        shadow-camera-left={-9.5}
        shadow-camera-right={9.5}
        shadow-camera-top={9.5}
        shadow-camera-bottom={-9.5}
        shadow-bias={-0.0005}
      />

      {/* Cool Counter Rim Light */}
      <directionalLight
        position={[-9, 8, -8]}
        color={palette.rimLightColor}
        intensity={palette.rimLightIntensity}
      />

      {/* Corner Lantern Warm Accents */}
      <pointLight
        ref={lanternLeftRef}
        position={[-7.5, 4.2, 5.2]}
        color={palette.lanternColor}
        distance={22}
        decay={2}
      />
      <pointLight
        ref={lanternRightRef}
        position={[7.5, 4.2, -5.2]}
        color={palette.lanternColor}
        distance={22}
        decay={2}
      />
    </>
  );
};

const SceneContents: React.FC = () => {
  const board = useGameStore((s) => s.board);
  const theme = useGameStore((s) => s.theme);
  const activeAnim = useGameStore((s) => s.activeAnim);
  const dyingPieces = useGameStore((s) => s.dyingPieces);
  const vfxEvents = useGameStore((s) => s.vfxEvents);
  const cleanupExpiredEffects = useGameStore((s) => s.cleanupExpiredEffects);

  const pieces = useMemo(() => getAllPieces(board), [board]);

  const lastCleanup = useRef(0);
  useFrame(() => {
    const now = performance.now();
    if (now - lastCleanup.current > 240) {
      lastCleanup.current = now;
      cleanupExpiredEffects(now);
    }
  });

  return (
    <>
      <ThemeLightingRig theme={theme} />
      <CameraRig />
      <AtmosphericParticles theme={theme} />

      <Board3D />
      <CapturedTray3D />

      <Suspense fallback={null}>
        {/* Live Pieces */}
        {pieces.map((p) => (
          <Piece3D key={p.id} piece={p} activeAnim={activeAnim} interactive />
        ))}

        {/* Vanquished Pieces currently playing Knockback + Molten Dissolve */}
        {dyingPieces.map((d) => (
          <Piece3D
            key={`dying-${d.id}`}
            piece={d.piece}
            activeAnim={null}
            dyingInfo={d}
            interactive={false}
          />
        ))}
      </Suspense>

      {/* Per-Piece Signature Capture VFX */}
      <CaptureVFXLayer events={vfxEvents} />
    </>
  );
};

export const ChessScene: React.FC = () => {
  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [0, 10.6, 9.6], fov: 42, near: 0.1, far: 90 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <SceneContents />
      </Canvas>
    </div>
  );
};
