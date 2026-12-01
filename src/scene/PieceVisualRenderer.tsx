import React, { Suspense, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { PieceRenderMode, PieceType, Side, ThemeMode } from '../core/types';
import { PIECE_VISUAL_REGISTRY } from './pieceRegistry';

/**
 * Custom 2.5D Sculpted Bronze/Obsidian Relief Shader
 * Combines the high-res transparent cutout with our generated Sobel+Distance Normal Map
 * so lantern light, sunlight, and faction rim light dynamically sculpt the statue in 3D space.
 * Also supports molten ember dissolve when captured and smooth Top-Down fade!
 */
const STATUE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const STATUE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform sampler2D uNormalMap;
  uniform float uSide;        // 0.0 = Red (Imperial Bronze/Gold), 1.0 = Black (Forged Obsidian/Jade)
  uniform float uThemeDark;   // 1.0 = Dark War Tent, 0.0 = Bright Study
  uniform float uSelected;    // 0..1 glow boost when selected
  uniform float uHovered;     // 0..1 subtle hover lift
  uniform float uInCheck;     // 0..1 crimson flash when general is in check
  uniform float uDissolve;    // 0..1 capture disintegration progress
  uniform float uOpacity;     // 0..1 overall opacity (fades smoothly in Top-Down mode)
  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  // Lightweight procedural noise for molten dissolve pattern
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.24) discard;

    // Dissolve cut & glowing molten burn edge when captured
    float burnEdge = 0.0;
    if (uDissolve > 0.001) {
      float n = valueNoise(vUv * 13.0) * 0.65 + valueNoise(vUv * 29.0) * 0.35;
      // Dissolve sweeps slightly faster from top to bottom + noise
      float threshold = uDissolve * 1.25 - (1.0 - vUv.y) * 0.18;
      if (n < threshold) discard;
      burnEdge = 1.0 - smoothstep(threshold, threshold + 0.14, n);
    }

    // Decode tangent-space relief normal map
    vec3 nMap = texture2D(uNormalMap, vUv).xyz * 2.0 - 1.0;
    vec3 N = normalize(vec3(nMap.x * 1.2, nMap.y * 1.2, max(0.35, nMap.z)));

    // Dynamic lights aligned to theme
    vec3 keyDir = normalize(vec3(0.45, 0.68, 0.72));
    vec3 rimDir = normalize(vec3(-0.72, 0.42, 0.45));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);

    float diff = max(dot(N, keyDir), 0.0);
    float rim = pow(1.0 - clamp(N.z, 0.0, 1.0), 2.1);
    vec3 halfVec = normalize(keyDir + viewDir);
    float spec = pow(max(dot(N, halfVec), 0.0), 28.0);

    vec3 baseCol = tex.rgb;
    float luma = dot(baseCol, vec3(0.299, 0.587, 0.114));

    vec3 graded;
    vec3 rimColor;

    if (uSide < 0.5) {
      // RED FACTION: Burnished Imperial Gold-Bronze + Warm Crimson Accents
      vec3 warmBronze = baseCol * vec3(1.16, 1.02, 0.84);
      // Enrich warm highlights
      warmBronze += vec3(0.14, 0.05, 0.01) * smoothstep(0.32, 0.85, luma);
      graded = warmBronze;
      rimColor = vec3(1.0, 0.42, 0.24);
    } else {
      // BLACK FACTION: Forged Obsidian Iron + Icy Jade/Steel Rim Sheen
      vec3 desat = mix(vec3(luma), baseCol, 0.26);
      // Darken midtones into dark gunmetal iron while preserving crisp metallic edges
      vec3 iron = pow(desat, vec3(1.18)) * vec3(0.64, 0.74, 0.84);
      iron += vec3(0.03, 0.12, 0.16) * smoothstep(0.42, 0.9, luma);
      graded = iron;
      rimColor = vec3(0.24, 0.92, 0.85);
    }

    // Theme lighting envelope (Dark War Tent has warm lantern flicker; Light Study is bright & crisp)
    float lanternFlicker = 1.0 + sin(uTime * 5.2 + vWorldPos.x * 1.7) * 0.045;
    float ambient = mix(0.76, 0.52, uThemeDark);
    float keyStrength = mix(0.48, 0.68 * lanternFlicker, uThemeDark);
    float rimStrength = mix(0.28, 0.62, uThemeDark);

    vec3 lit = graded * (ambient + diff * keyStrength);

    // Metallic specular highlight
    vec3 specTint = uSide < 0.5 ? vec3(1.0, 0.86, 0.56) : vec3(0.72, 0.94, 1.0);
    lit += specTint * spec * (uSide < 0.5 ? 0.34 : 0.42);

    // Sculpted silhouette rim light (makes every piece pop dramatically off dark/light boards!)
    float rimDirBoost = max(dot(N, rimDir), 0.0) * 0.5 + 0.5;
    lit += rimColor * rim * rimStrength * rimDirBoost;

    // Selection & Hover feedback
    if (uSelected > 0.01) {
      float pulse = 0.78 + sin(uTime * 6.0) * 0.22;
      lit += vec3(1.0, 0.82, 0.32) * (0.16 + rim * 0.55) * uSelected * pulse;
    } else if (uHovered > 0.01) {
      lit += vec3(1.0, 0.94, 0.78) * 0.12 * uHovered;
    }

    // Check danger crimson pulse
    if (uInCheck > 0.01) {
      float alarm = 0.5 + 0.5 * sin(uTime * 11.0);
      lit = mix(lit, vec3(1.0, 0.18, 0.18), alarm * 0.38 * uInCheck);
    }

    // Molten capture dissolve edge glow
    if (burnEdge > 0.01) {
      vec3 emberCol = uSide < 0.5 ? vec3(1.0, 0.55, 0.15) : vec3(0.28, 1.0, 0.9);
      lit = mix(lit, emberCol * 2.1, burnEdge);
    }

    float finalAlpha = tex.a * uOpacity;
    if (finalAlpha < 0.02) discard;

    gl_FragColor = vec4(lit, finalAlpha);
  }
`;

interface PieceVisualProps {
  type: PieceType;
  side: Side;
  theme: ThemeMode;
  renderMode: PieceRenderMode;
  selected: boolean;
  hovered: boolean;
  inCheck: boolean;
  dissolveRef: React.MutableRefObject<number>;
  opacityRef: React.MutableRefObject<number>;
}

const Statue25DVisual: React.FC<Omit<PieceVisualProps, 'renderMode'>> = ({
  type,
  side,
  theme,
  selected,
  hovered,
  inCheck,
  dissolveRef,
  opacityRef,
}) => {
  const cfg = PIECE_VISUAL_REGISTRY[type];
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
      uSide: { value: side === 'red' ? 0 : 1 },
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
    m.uniforms.uSide.value = side === 'red' ? 0 : 1;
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
        vertexShader={STATUE_VERTEX_SHADER}
        fragmentShader={STATUE_FRAGMENT_SHADER}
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
 * Future-ready Tripo3D `.glb` Loader Component
 * Automatically applies Red/Black bronze vs obsidian material grading when `.glb` files are dropped in `public/models/`.
 */
const GltfStatueVisual: React.FC<{ type: PieceType; side: Side }> = ({ type, side }) => {
  const cfg = PIECE_VISUAL_REGISTRY[type];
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
            mat.color.multiply(new THREE.Color('#6b7b8f'));
            mat.metalness = Math.min(1, (mat.metalness ?? 0.5) + 0.25);
          } else {
            mat.color.multiply(new THREE.Color('#ffdca8'));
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
      rotation={[0, side === 'red' ? Math.PI : 0, 0]}
    />
  );
};

class ModelErrorBoundary extends React.Component<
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

export const PieceVisualRenderer: React.FC<PieceVisualProps> = (props) => {
  const cfg = PIECE_VISUAL_REGISTRY[props.type];
  const useGlb = props.renderMode === 'glb' && cfg.glbReady;

  const fallback25D = (
    <Statue25DVisual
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

  if (!useGlb) {
    return fallback25D;
  }

  return (
    <ModelErrorBoundary fallback={fallback25D}>
      <Suspense fallback={fallback25D}>
        <GltfStatueVisual type={props.type} side={props.side} />
      </Suspense>
    </ModelErrorBoundary>
  );
};
