import React, { Suspense, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { ChessPieceType, ChessSide } from '../chess/types';
import { PieceRenderMode, ThemeMode } from '../core/types';
import { CHESS_VISUAL_REGISTRY } from './chessPieceRegistry';

/**
 * Custom 2.5D Hogwarts Carved Stone Relief Shader
 * Transforms the speckled neutral grey stone sculptures cleanly into:
 *  - WHITE: Warm luminous Hogwarts Alabaster / Ivory Marble with golden arcane rim glow
 *  - BLACK: Dramatic forged Obsidian Basalt Stone with cool silvery-violet/emerald edge glint
 * Supports stone-shatter crack dissolve when vanquished & smooth Top-Down fade!
 */
const WIZARD_STATUE_VS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WIZARD_STATUE_FS = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uNormalMap;
  uniform float uSide;        // 0.0 = White (Alabaster Ivory), 1.0 = Black (Obsidian Basalt)
  uniform float uThemeDark;
  uniform float uSelected;
  uniform float uHovered;
  uniform float uInCheck;
  uniform float uDissolve;
  uniform float uOpacity;
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.5);
    return fract(p.x * p.y);
  }

  float stoneNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
      f.y
    );
  }

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.24) discard;

    // Shattering stone crack dissolve when destroyed
    float crackGlow = 0.0;
    if (uDissolve > 0.001) {
      float n = stoneNoise(vUv * 10.0) * 0.6 + stoneNoise(vUv * 26.0) * 0.4;
      float threshold = uDissolve * 1.24 - (1.0 - vUv.y) * 0.16;
      if (n < threshold) discard;
      crackGlow = 1.0 - smoothstep(threshold, threshold + 0.14, n);
    }

    vec3 nMap = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
    vec3 N = normalize(vec3(nMap.x * 1.25, nMap.y * 1.25, max(0.32, nMap.z)));

    vec3 keyDir = normalize(vec3(0.42, 0.7, 0.72));
    vec3 rimDir = normalize(vec3(-0.75, 0.38, 0.44));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);

    float diff = max(dot(N, keyDir), 0.0);
    float rim = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.0);
    vec3 halfVec = normalize(keyDir + viewDir);
    float spec = pow(max(dot(N, halfVec), 0.0), 22.0);

    float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
    // Enhance chisel relief contrast on stone
    float carved = clamp((luma - 0.5) * 1.38 + 0.52, 0.0, 1.0);

    vec3 graded;
    vec3 rimColor;
    vec3 specTint;

    if (uSide < 0.5) {
      // WHITE: Warm Carved Hogwarts Alabaster / Ivory Marble
      graded = vec3(carved) * vec3(1.16, 1.11, 1.01) + vec3(0.05, 0.04, 0.02);
      rimColor = vec3(1.0, 0.82, 0.45);
      specTint = vec3(1.0, 0.95, 0.82);
    } else {
      // BLACK: Forged Dark Obsidian / Basalt Knight Stone with magical blue-silver rim sheen
      float obsidian = pow(carved, 1.72);
      graded = vec3(obsidian) * vec3(0.42, 0.46, 0.58) + vec3(0.02, 0.03, 0.06);
      rimColor = vec3(0.48, 0.68, 1.0);
      specTint = vec3(0.74, 0.84, 1.0);
    }

    float candleFlicker = 1.0 + sin(uTime * 5.8 + vWorldPos.x * 1.5 + vWorldPos.z) * 0.045;
    float ambient = mix(0.72, 0.48, uThemeDark);
    float keyStrength = mix(0.46, 0.68 * candleFlicker, uThemeDark);
    float rimStrength = mix(0.28, 0.72, uThemeDark);

    vec3 lit = graded * (ambient + diff * keyStrength);
    lit += specTint * spec * (uSide < 0.5 ? 0.26 : 0.48);

    float rimBoost = max(dot(N, rimDir), 0.0) * 0.5 + 0.5;
    lit += rimColor * rim * rimStrength * rimBoost;

    if (uSelected > 0.01) {
      float pulse = 0.78 + sin(uTime * 6.0) * 0.22;
      lit += vec3(1.0, 0.84, 0.35) * (0.14 + rim * 0.58) * uSelected * pulse;
    } else if (uHovered > 0.01) {
      lit += vec3(0.95, 0.96, 1.0) * 0.11 * uHovered;
    }

    if (uInCheck > 0.01) {
      float alarm = 0.5 + 0.5 * sin(uTime * 11.0);
      lit = mix(lit, vec3(1.0, 0.18, 0.22), alarm * 0.4 * uInCheck);
    }

    if (crackGlow > 0.01) {
      vec3 magicFracture = uSide < 0.5 ? vec3(1.0, 0.72, 0.24) : vec3(0.55, 0.72, 1.0);
      lit = mix(lit, magicFracture * 2.2, crackGlow);
    }

    float finalAlpha = tex.a * uOpacity;
    if (finalAlpha < 0.02) discard;

    gl_FragColor = vec4(lit, finalAlpha);
  }
`;

interface ChessVisualProps {
  type: ChessPieceType;
  side: ChessSide;
  theme: ThemeMode;
  renderMode: PieceRenderMode;
  selected: boolean;
  hovered: boolean;
  inCheck: boolean;
  dissolveRef: React.MutableRefObject<number>;
  opacityRef: React.MutableRefObject<number>;
}

const WizardStatue25D: React.FC<Omit<ChessVisualProps, 'renderMode'>> = ({
  type,
  side,
  theme,
  selected,
  hovered,
  inCheck,
  dissolveRef,
  opacityRef,
}) => {
  const cfg = CHESS_VISUAL_REGISTRY[type];
  const [colorMap, normalMap] = useLoader(THREE.TextureLoader, [
    cfg.textureUrl,
    cfg.normalUrl,
  ]);

  useMemo(() => {
    colorMap.colorSpace = THREE.SRGBColorSpace;
    colorMap.anisotropy = 8;
    normalMap.anisotropy = 4;
  }, [colorMap, normalMap]);

  const matRef = useRef<THREE.ShaderMaterial>(null);

  const uniforms = useMemo(
    () => ({
      uMap: { value: colorMap },
      uNormalMap: { value: normalMap },
      uSide: { value: side === 'white' ? 0 : 1 },
      uThemeDark: { value: theme === 'dark' ? 1 : 0 },
      uSelected: { value: 0 },
      uHovered: { value: 0 },
      uInCheck: { value: 0 },
      uDissolve: { value: 0 },
      uOpacity: { value: 1 },
      uTime: { value: 0 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colorMap, normalMap]
  );

  useFrame(({ clock }) => {
    const m = matRef.current;
    if (!m) return;
    m.uniforms.uSide.value = side === 'white' ? 0 : 1;
    m.uniforms.uThemeDark.value = theme === 'dark' ? 1 : 0;
    m.uniforms.uSelected.value = THREE.MathUtils.lerp(
      m.uniforms.uSelected.value,
      selected ? 1 : 0,
      0.2
    );
    m.uniforms.uHovered.value = THREE.MathUtils.lerp(
      m.uniforms.uHovered.value,
      hovered ? 1 : 0,
      0.22
    );
    m.uniforms.uInCheck.value = inCheck ? 1 : 0;
    m.uniforms.uDissolve.value = dissolveRef.current;
    m.uniforms.uOpacity.value = opacityRef.current;
    m.uniforms.uTime.value = clock.getElapsedTime();
  });

  const size = cfg.statueSize;

  return (
    <mesh
      position={[0, cfg.yOffset + size * 0.5, 0]}
      renderOrder={4}
      raycast={() => null}
    >
      <planeGeometry args={[size, size]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={WIZARD_STATUE_VS}
        fragmentShader={WIZARD_STATUE_FS}
        uniforms={uniforms}
        transparent
        side={THREE.DoubleSide}
        depthWrite={true}
        alphaTest={0.24}
      />
    </mesh>
  );
};

/**
 * Future-ready Tripo3D `.glb` Loader for Wizard's Chess stone models
 */
const GltfChessVisual: React.FC<{ type: ChessPieceType; side: ChessSide }> = ({
  type,
  side,
}) => {
  const cfg = CHESS_VISUAL_REGISTRY[type];
  const { scene } = useGLTF(cfg.glbUrl);

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.material && 'color' in mesh.material) {
          const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
          if (side === 'black') {
            mat.color.multiply(new THREE.Color('#343c4f'));
            mat.roughness = Math.max(0.25, (mat.roughness ?? 0.6) - 0.15);
            mat.metalness = 0.35;
          } else {
            mat.color.multiply(new THREE.Color('#f5ecda'));
            mat.roughness = 0.52;
          }
          mesh.material = mat;
        }
      }
    });
    return copy;
  }, [scene, side]);

  return (
    <primitive
      object={cloned}
      position={[0, cfg.yOffset, 0]}
      scale={cfg.statueSize * 0.62}
      rotation={[0, side === 'white' ? Math.PI : 0, 0]}
    />
  );
};

class ChessModelBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: React.ReactNode; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

export const ChessPieceVisualRenderer: React.FC<ChessVisualProps> = (props) => {
  const cfg = CHESS_VISUAL_REGISTRY[props.type];
  const useGlb = props.renderMode === 'glb' && cfg.glbReady;

  const fallback25D = (
    <WizardStatue25D
      type={props.type}
      side={props.side}
      theme={props.theme}
      selected={props.selected}
      hovered={props.hovered}
      inCheck={props.inCheck}
      dissolveRef={props.dissolveRef}
      opacityRef={props.opacityRef}
    />
  );

  if (!useGlb) return fallback25D;

  return (
    <ChessModelBoundary fallback={fallback25D}>
      <Suspense fallback={fallback25D}>
        <GltfChessVisual type={props.type} side={props.side} />
      </Suspense>
    </ChessModelBoundary>
  );
};
