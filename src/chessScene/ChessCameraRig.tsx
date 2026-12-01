import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { useChessStore } from '../store/chessStore';
import { chessToWorld } from './chessThemeConfig';

const CHESS_CAM_PRESETS = {
  tactical: new THREE.Vector3(0, 10.4, 9.8),
  low: new THREE.Vector3(0, 6.6, 12.2),
  topdown: new THREE.Vector3(0, 14.8, 0.85),
};

export const ChessCameraRig: React.FC = () => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();

  const cameraPreset = useChessStore((s) => s.cameraPreset);
  const boardFlipped = useChessStore((s) => s.boardFlipped);
  const activeAnim = useChessStore((s) => s.activeAnim);
  const actionCamEnabled = useChessStore((s) => s.actionCamEnabled);
  const cameraShakeAt = useChessStore((s) => s.cameraShakeAt);
  const cameraShakeIntensity = useChessStore((s) => s.cameraShakeIntensity);

  const desiredPos = useRef(new THREE.Vector3(0, 10.4, 9.8));
  const desiredTarget = useRef(new THREE.Vector3(0, 0, 0));
  const isTransitioning = useRef(false);
  const userInteracting = useRef(false);

  useEffect(() => {
    const base = CHESS_CAM_PRESETS[cameraPreset].clone();
    if (boardFlipped) base.z = -base.z;
    desiredPos.current.copy(base);
    desiredTarget.current.set(0, 0, 0);
    isTransitioning.current = true;
  }, [cameraPreset, boardFlipped]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    const now = performance.now();
    const dt = Math.min(delta, 0.05);

    const inCaptureCinema =
      actionCamEnabled &&
      cameraPreset !== 'topdown' &&
      !userInteracting.current &&
      activeAnim &&
      Boolean(activeAnim.move.captured) &&
      now < activeAnim.startedAt + activeAnim.durationMs + 180;

    if (inCaptureCinema && activeAnim) {
      const targetPos = activeAnim.move.capturedPos ?? activeAnim.move.to;
      const [tx, tz] = chessToWorld(targetPos.row, targetPos.col);
      const base = CHESS_CAM_PRESETS[cameraPreset].clone();
      if (boardFlipped) base.z = -base.z;
      const focusTarget = new THREE.Vector3(tx * 0.48, 0.3, tz * 0.48);
      const focusPos = base
        .clone()
        .multiplyScalar(0.84)
        .add(new THREE.Vector3(tx * 0.28, -0.5, tz * 0.28));

      camera.position.lerp(focusPos, 1 - Math.exp(-4.5 * dt));
      controls.target.lerp(focusTarget, 1 - Math.exp(-5.0 * dt));
      isTransitioning.current = true;
    } else if (isTransitioning.current && !userInteracting.current) {
      camera.position.lerp(desiredPos.current, 1 - Math.exp(-5.5 * dt));
      controls.target.lerp(desiredTarget.current, 1 - Math.exp(-6.0 * dt));
      if (
        camera.position.distanceTo(desiredPos.current) < 0.04 &&
        controls.target.distanceTo(desiredTarget.current) < 0.02
      ) {
        isTransitioning.current = false;
      }
    }

    const shakeElapsed = (now - cameraShakeAt) / 1000;
    if (shakeElapsed >= 0 && shakeElapsed < 0.36 && cameraShakeIntensity > 0) {
      const decay = 1 - shakeElapsed / 0.36;
      const amp = cameraShakeIntensity * decay * decay;
      camera.position.x += Math.sin(now * 0.085) * amp;
      camera.position.y += Math.cos(now * 0.115) * amp * 0.6;
    }

    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      minDistance={8.0}
      maxDistance={22.0}
      minPolarAngle={0.05}
      maxPolarAngle={1.16}
      onStart={() => {
        userInteracting.current = true;
        isTransitioning.current = false;
      }}
      onEnd={() => {
        userInteracting.current = false;
      }}
    />
  );
};
