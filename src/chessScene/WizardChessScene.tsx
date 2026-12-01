import React, { Suspense, useMemo, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useChessStore } from '../store/chessStore';
import { getAllChessPieces } from '../chess/constants';
import { CHESS_THEMES } from './chessThemeConfig';
import { ChessBoard3D } from './ChessBoard3D';
import { ChessPiece3D } from './ChessPiece3D';
import { ChessCaptureVFXLayer } from './ChessCaptureVFX';
import { ChessCapturedTray3D } from './ChessCapturedTray3D';
import { ChessCameraRig } from './ChessCameraRig';
import { ThemeMode } from '../core/types';

/**
 * Enchanted floating golden magic sparks in Hogwarts Chamber (Dark) or sunlit dust (Light).
 */
const EnchantedMotes: React.FC<{ theme: ThemeMode }> = ({ theme }) => {
  const ref = useRef<THREE.Points>(null);
  const count = 95;
  const pal = CHESS_THEMES[theme];

  const { positions, speeds } = useMemo(() => {
    const p = new Float32Array(count * 3);
    const s = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      p[i * 3] = (Math.random() - 0.5) * 19;
      p[i * 3 + 1] = 0.5 + Math.random() * 6.8;
      p[i * 3 + 2] = (Math.random() - 0.5) * 19;
      s[i] = 0.22 + Math.random() * 0.5;
    }
    return { positions: p, speeds: s };
  }, []);

  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return g;
  }, [positions]);

  useFrame(({ clock }, delta) => {
    const pts = ref.current;
    if (!pts) return;
    const attr = pts.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const t = clock.getElapsedTime();
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      arr[i3 + 1] += speeds[i] * delta * (theme === 'dark' ? 0.45 : 0.2);
      arr[i3] += Math.sin(t * 0.7 + i) * delta * 0.16;
      if (arr[i3 + 1] > 7.4) arr[i3 + 1] = 0.4;
    }
    attr.needsUpdate = true;
  });

  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial
        color={pal.particleColor}
        size={theme === 'dark' ? 0.085 : 0.065}
        transparent
        opacity={pal.particleOpacity}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
};

const HogwartsLightingRig: React.FC<{ theme: ThemeMode }> = ({ theme }) => {
  const pal = CHESS_THEMES[theme];
  const t1 = useRef<THREE.PointLight>(null);
  const t2 = useRef<THREE.PointLight>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const f1 = 1 + Math.sin(t * 6.5) * 0.09 + Math.sin(t * 14.3) * 0.04;
    const f2 = 1 + Math.cos(t * 5.9) * 0.09 + Math.cos(t * 12.1) * 0.04;
    if (t1.current) t1.current.intensity = pal.torchIntensity * f1 * 18;
    if (t2.current) t2.current.intensity = pal.torchIntensity * f2 * 18;
  });

  return (
    <>
      <color attach="background" args={[pal.bg]} />
      <fog attach="fog" args={[pal.fogColor, pal.fogNear, pal.fogFar]} />

      <ambientLight color={pal.ambientColor} intensity={pal.ambientIntensity} />
      <hemisphereLight
        color={pal.hemiSky}
        groundColor={pal.hemiGround}
        intensity={pal.hemiIntensity}
      />

      <directionalLight
        position={pal.keyLightPos}
        color={pal.keyLightColor}
        intensity={pal.keyLightIntensity}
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

      {/* Cool Enchanted Castle Moonlight Rim */}
      <directionalLight
        position={[-9, 8.5, -8]}
        color={pal.rimLightColor}
        intensity={pal.rimLightIntensity}
      />

      {/* Flickering Great Hall Brazier / Candle Glow */}
      <pointLight
        ref={t1}
        position={[-7.2, 4.4, 5.2]}
        color={pal.torchColor}
        distance={24}
        decay={2}
      />
      <pointLight
        ref={t2}
        position={[7.2, 4.4, -5.2]}
        color={pal.torchColor}
        distance={24}
        decay={2}
      />
    </>
  );
};

const WizardSceneContents: React.FC = () => {
  const position = useChessStore((s) => s.position);
  const theme = useChessStore((s) => s.theme);
  const activeAnim = useChessStore((s) => s.activeAnim);
  const dyingPieces = useChessStore((s) => s.dyingPieces);
  const vfxEvents = useChessStore((s) => s.vfxEvents);
  const cleanupExpiredEffects = useChessStore((s) => s.cleanupExpiredEffects);

  const pieces = useMemo(() => getAllChessPieces(position.board), [position.board]);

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
      <HogwartsLightingRig theme={theme} />
      <ChessCameraRig />
      <EnchantedMotes theme={theme} />

      <ChessBoard3D />
      <ChessCapturedTray3D />

      <Suspense fallback={null}>
        {pieces.map((p) => (
          <ChessPiece3D key={p.id} piece={p} activeAnim={activeAnim} interactive />
        ))}

        {dyingPieces.map((d) => (
          <ChessPiece3D
            key={`cdying-${d.id}`}
            piece={d.piece}
            activeAnim={null}
            dyingInfo={d}
            interactive={false}
          />
        ))}
      </Suspense>

      <ChessCaptureVFXLayer events={vfxEvents} />
    </>
  );
};

export const WizardChessScene: React.FC = () => {
  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows="percentage"
        dpr={[1, 2]}
        camera={{ position: [0, 10.4, 9.8], fov: 42, near: 0.1, far: 90 }}
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <WizardSceneContents />
      </Canvas>
    </div>
  );
};
