'use client';

import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { gameRuntime } from '@/lib/gameState';
import {
  getBuildingWindowTexture,
  getCdmxSignTexture,
  getSoulQubitBillboardTexture,
  getSoulQubitGantryTexture,
  getWetAsphaltTextures,
} from '@/lib/textures';

const BUILDING_PAIRS = 10;
const BUILDING_SPACING = 18;
const GANTRY_COUNT = 4;
const GANTRY_SPACING = 46;
const EQUALIZER_PAIRS = 12;
const RAIN_COUNT_MAX = 460;

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  varying vec3 vWorldPos;
  uniform float uEnergy;
  uniform float uTime;

  void main() {
    vec3 dir = normalize(vWorldPos);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 horizon = vec3(0.32, 0.07, 0.52) + vec3(0.14, 0.03, 0.2) * uEnergy;
    vec3 mid = vec3(0.09, 0.02, 0.22);
    vec3 zenith = vec3(0.02, 0.005, 0.06);

    vec3 col = mix(horizon, mid, smoothstep(0.42, 0.66, h));
    col = mix(col, zenith, smoothstep(0.62, 0.96, h));

    // Subtle cyberpunk digital grid in upper sky (compatible with WebGL1/WebGL2 without extensions)
    float gridScale = 16.0;
    float gx = abs(fract(dir.x * gridScale + 0.5) - 0.5);
    float gz = abs(fract(dir.z * gridScale + 0.5) - 0.5);
    float grid = 1.0 - smoothstep(0.0, 0.045, min(gx, gz));
    col += vec3(0.48, 0.14, 0.85) * grid * smoothstep(0.5, 0.88, h) * 0.15;

    // Distant ultraviolet neon moon halo ahead-left
    vec3 moonDir = normalize(vec3(-0.18, 0.34, -0.92));
    float dMoon = max(0.0, dot(dir, moonDir));
    col += vec3(0.75, 0.32, 1.0) * pow(dMoon, 32.0) * 0.55;
    col += vec3(0.95, 0.72, 1.0) * smoothstep(0.9965, 0.9985, dMoon) * 0.85;

    // Subtle horizon magenta smog pulse
    float pulse = 0.85 + 0.15 * sin(uTime * 1.4);
    col += vec3(0.48, 0.08, 0.55) * exp(-abs(dir.y - 0.04) * 14.0) * 0.45 * pulse;

    gl_FragColor = vec4(col, 1.0);
  }
`;

interface BuildingSpec {
  height: number;
  width: number;
  depth: number;
  xOffset: number;
  signIdx: number;
  hasSign: boolean;
  windowSeed: number;
  accent: string;
}

function makeBuildingSpecs(): BuildingSpec[] {
  const accents = ['#a855f7', '#e879f9', '#38bdf8', '#c084fc', '#22d3ee', '#f472b6'];
  const specs: BuildingSpec[] = [];
  for (let i = 0; i < BUILDING_PAIRS * 2; i++) {
    const r = ((i * 73 + 19) % 100) / 100;
    specs.push({
      height: 14 + r * 30 + (i % 3 === 0 ? 10 : 0),
      width: 6.5 + (i % 4) * 1.6,
      depth: 8.5 + (i % 3) * 1.8,
      xOffset: 12.2 + (i % 3) * 1.9,
      signIdx: i % 6,
      hasSign: i % 2 === 0,
      windowSeed: i % 4,
      accent: accents[i % accents.length],
    });
  }
  return specs;
}

export function CyberpunkCDMX() {
  const buildingRefs = useRef<(THREE.Group | null)[]>([]);
  const gantryRefs = useRef<(THREE.Group | null)[]>([]);
  const eqLeftRefs = useRef<(THREE.Mesh | null)[]>([]);
  const eqRightRefs = useRef<(THREE.Mesh | null)[]>([]);
  const metroTrainRef = useRef<THREE.Group>(null);
  const heroBoardGlowRef = useRef<THREE.Mesh>(null);
  const heroBoardGroupRef = useRef<THREE.Group>(null);
  const rainRef = useRef<THREE.InstancedMesh>(null);
  const curbLeftMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const curbRightMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const angelWingLRef = useRef<THREE.Mesh>(null);
  const angelWingRRef = useRef<THREE.Mesh>(null);

  const skyUniforms = useMemo(
    () => ({
      uEnergy: { value: 0.25 },
      uTime: { value: 0 },
    }),
    []
  );

  const buildingSpecs = useMemo(() => makeBuildingSpecs(), []);
  const buildingZ = useRef<number[]>(
    Array.from({ length: BUILDING_PAIRS }, (_, i) => 16 - i * BUILDING_SPACING)
  );
  const gantryZ = useRef<number[]>(
    Array.from({ length: GANTRY_COUNT }, (_, i) => -14 - i * GANTRY_SPACING)
  );

  const asphalt = useMemo(() => getWetAsphaltTextures(), []);
  const billboardTex = useMemo(() => getSoulQubitBillboardTexture(), []);
  const gantryTex = useMemo(() => getSoulQubitGantryTexture(), []);
  const cdmxSigns = useMemo(
    () => Array.from({ length: 6 }, (_, i) => getCdmxSignTexture(i)),
    []
  );
  const windowTexs = useMemo(
    () => Array.from({ length: 4 }, (_, i) => getBuildingWindowTexture(i)),
    []
  );

  const rainData = useMemo(
    () =>
      Array.from({ length: RAIN_COUNT_MAX }, () => ({
        x: (Math.random() - 0.5) * 38,
        y: Math.random() * 24,
        z: -48 + Math.random() * 58,
        speed: 22 + Math.random() * 14,
      })),
    []
  );
  const rainDummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    const speed = gameRuntime.speed;
    const energy = gameRuntime.audio.energy;
    const beat = gameRuntime.audio.beatPulse;

    skyUniforms.uEnergy.value = energy;
    skyUniforms.uTime.value = t;

    // Scroll wet Reforma asphalt texture toward camera
    const scrollDelta = (speed * dt) / 22.5;
    asphalt.map.offset.y += scrollDelta;
    asphalt.roughnessMap.offset.y += scrollDelta;

    // Subtle sidewalk neon curb audio pulse
    if (curbLeftMatRef.current) {
      curbLeftMatRef.current.emissiveIntensity = 2.0 + gameRuntime.audio.bass * 2.2;
    }
    if (curbRightMatRef.current) {
      curbRightMatRef.current.emissiveIntensity = 2.0 + gameRuntime.audio.mid * 2.2;
    }

    // Recycle skyscraper corridor blocks
    for (let i = 0; i < BUILDING_PAIRS; i++) {
      buildingZ.current[i] += speed * dt;
      if (buildingZ.current[i] > 26) {
        buildingZ.current[i] -= BUILDING_PAIRS * BUILDING_SPACING;
      }
      const leftG = buildingRefs.current[i * 2];
      const rightG = buildingRefs.current[i * 2 + 1];
      if (leftG) leftG.position.z = buildingZ.current[i];
      if (rightG) rightG.position.z = buildingZ.current[i];
    }

    // Recycle overhead SOULQUBIT highway gantries
    for (let i = 0; i < GANTRY_COUNT; i++) {
      gantryZ.current[i] += speed * dt;
      if (gantryZ.current[i] > 18) {
        gantryZ.current[i] -= GANTRY_COUNT * GANTRY_SPACING;
      }
      const g = gantryRefs.current[i];
      if (g) g.position.z = gantryZ.current[i];
    }

    // Animate Cyber-Metro train crossing the elevated CDMX viaduct
    if (metroTrainRef.current) {
      const mx = ((t * 9.5 + 34) % 92) - 46;
      metroTrainRef.current.position.x = mx;
    }

    // Breathing glow on Hero SOULQUBIT BY SAUL ROMERO megabillboard
    if (heroBoardGlowRef.current) {
      const mat = heroBoardGlowRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.28 + energy * 0.22 + beat * 0.14;
    }
    if (heroBoardGroupRef.current) {
      heroBoardGroupRef.current.position.y = 16.8 + Math.sin(t * 0.85) * 0.35;
    }

    // Subtle holographic shimmer on Cyber-Ángel wings
    if (angelWingLRef.current && angelWingRRef.current) {
      const flap = Math.sin(t * 1.4) * 0.08;
      angelWingLRef.current.rotation.z = 0.42 + flap;
      angelWingRRef.current.rotation.z = -0.42 - flap;
    }

    // Audio-reactive roadside equalizer towers
    const bins = gameRuntime.audio.bins;
    for (let i = 0; i < EQUALIZER_PAIRS; i++) {
      const val = (bins[(i * 3) % bins.length] || 30) / 255;
      const h = 0.8 + val * 6.4 + beat * 0.7;
      const lBar = eqLeftRefs.current[i];
      const rBar = eqRightRefs.current[i];
      if (lBar) {
        lBar.scale.y = h;
        lBar.position.y = h * 0.5 + 0.18;
      }
      if (rBar) {
        rBar.scale.y = h;
        rBar.position.y = h * 0.5 + 0.18;
      }
    }

    // Update falling neon cyber-rain (reduced count on mobile preset)
    const rainMesh = rainRef.current;
    if (rainMesh) {
      const activeCount = gameRuntime.quality === 'mobile' ? 180 : gameRuntime.quality === 'high' ? 320 : RAIN_COUNT_MAX;
      rainMesh.count = activeCount;
      for (let i = 0; i < activeCount; i++) {
        const drop = rainData[i];
        drop.y -= drop.speed * dt;
        drop.z += speed * 0.55 * dt;
        if (drop.y < 0) {
          drop.y = 22 + Math.random() * 6;
          drop.x = (Math.random() - 0.5) * 38;
        }
        if (drop.z > 12) {
          drop.z = -50;
        }
        rainDummy.position.set(drop.x, drop.y, drop.z);
        rainDummy.rotation.set(0.18, 0, 0.05);
        rainDummy.scale.set(0.022, 0.95, 0.022);
        rainDummy.updateMatrix();
        rainMesh.setMatrixAt(i, rainDummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Custom ultraviolet cyberpunk sky dome */}
      <mesh>
        <sphereGeometry args={[180, 28, 20]} />
        <shaderMaterial
          vertexShader={SKY_VERT}
          fragmentShader={SKY_FRAG}
          uniforms={skyUniforms}
          side={THREE.BackSide}
          depthWrite={false}
        />
      </mesh>

      {/* Wet rain-slicked Paseo de la Reforma highway (receives dynamic character shadow) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, -58]} receiveShadow>
        <planeGeometry args={[13.6, 175]} />
        <meshPhysicalMaterial
          map={asphalt.map}
          roughnessMap={asphalt.roughnessMap}
          roughness={0.22}
          metalness={0.76}
          clearcoat={0.85}
          clearcoatRoughness={0.18}
          envMapIntensity={2.0}
        />
      </mesh>

      {/* Subtle wet-street purple/cyan reflection light strips */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-4.2, 0.008, -58]}>
        <planeGeometry args={[1.6, 175]} />
        <meshBasicMaterial
          color="#a855f7"
          transparent
          opacity={0.1}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4.2, 0.008, -58]}>
        <planeGeometry args={[1.6, 175]} />
        <meshBasicMaterial
          color="#22d3ee"
          transparent
          opacity={0.08}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </mesh>

      {/* Extended ground plane under skyline */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, -58]}>
        <planeGeometry args={[220, 220]} />
        <meshStandardMaterial color="#090312" roughness={0.85} metalness={0.2} />
      </mesh>

      {/* Raised Brutalist Sidewalks + Neon Purple/Cyan Curb Strips */}
      <mesh position={[-8.6, 0.14, -58]}>
        <boxGeometry args={[3.6, 0.28, 175]} />
        <meshStandardMaterial color="#130a22" roughness={0.7} metalness={0.35} />
      </mesh>
      <mesh position={[8.6, 0.14, -58]}>
        <boxGeometry args={[3.6, 0.28, 175]} />
        <meshStandardMaterial color="#130a22" roughness={0.7} metalness={0.35} />
      </mesh>
      <mesh position={[-6.78, 0.26, -58]}>
        <boxGeometry args={[0.14, 0.08, 175]} />
        <meshStandardMaterial
          ref={curbLeftMatRef}
          color="#e879f9"
          emissive="#a855f7"
          emissiveIntensity={2.6}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[6.78, 0.26, -58]}>
        <boxGeometry args={[0.14, 0.08, 175]} />
        <meshStandardMaterial
          ref={curbRightMatRef}
          color="#a5f3fc"
          emissive="#22d3ee"
          emissiveIntensity={2.4}
          toneMapped={false}
        />
      </mesh>

      {/* Audio-Reactive Equalizer Bars lining both sides of the avenue */}
      {Array.from({ length: EQUALIZER_PAIRS }).map((_, i) => {
        const z = -6 - i * 8.5;
        return (
          <React.Fragment key={i}>
            <mesh
              ref={(el) => {
                eqLeftRefs.current[i] = el;
              }}
              position={[-7.55, 1.5, z]}
            >
              <boxGeometry args={[0.32, 1, 0.48]} />
              <meshBasicMaterial
                color={i % 2 === 0 ? '#a855f7' : '#e879f9'}
                toneMapped={false}
              />
            </mesh>
            <mesh
              ref={(el) => {
                eqRightRefs.current[i] = el;
              }}
              position={[7.55, 1.5, z]}
            >
              <boxGeometry args={[0.32, 1, 0.48]} />
              <meshBasicMaterial
                color={i % 2 === 0 ? '#c084fc' : '#22d3ee'}
                toneMapped={false}
              />
            </mesh>
          </React.Fragment>
        );
      })}

      {/* ================= HERO SOULQUBIT BY SAUL ROMERO MEGABILLBOARD ================= */}
      <group ref={heroBoardGroupRef} position={[0, 16.8, -52]}>
        {/* Outer industrial support frame */}
        <mesh position={[0, 0, -0.45]}>
          <boxGeometry args={[24.2, 12.2, 0.6]} />
          <meshStandardMaterial color="#130824" metalness={0.85} roughness={0.35} />
        </mesh>
        {/* Glowing neon purple perimeter bars */}
        <mesh position={[0, 6.2, 0]}>
          <boxGeometry args={[24.5, 0.24, 0.24]} />
          <meshBasicMaterial color="#e879f9" toneMapped={false} />
        </mesh>
        <mesh position={[0, -6.2, 0]}>
          <boxGeometry args={[24.5, 0.24, 0.24]} />
          <meshBasicMaterial color="#22d3ee" toneMapped={false} />
        </mesh>
        <mesh position={[-12.2, 0, 0]}>
          <boxGeometry args={[0.24, 12.5, 0.24]} />
          <meshBasicMaterial color="#a855f7" toneMapped={false} />
        </mesh>
        <mesh position={[12.2, 0, 0]}>
          <boxGeometry args={[0.24, 12.5, 0.24]} />
          <meshBasicMaterial color="#a855f7" toneMapped={false} />
        </mesh>
        {/* Main high-res holographic LED screen */}
        <mesh position={[0, 0, 0.05]}>
          <planeGeometry args={[23.2, 11.6]} />
          <meshBasicMaterial map={billboardTex} toneMapped={false} />
        </mesh>
        {/* Ambient violet halo behind megabillboard */}
        <mesh ref={heroBoardGlowRef} position={[0, 0, -0.9]}>
          <planeGeometry args={[30, 17]} />
          <meshBasicMaterial
            color="#9333ea"
            transparent
            opacity={0.35}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
        {/* Twin steel truss support legs dropping down behind skyscrapers */}
        <mesh position={[-10.2, -10.5, -0.6]}>
          <boxGeometry args={[0.9, 10, 0.9]} />
          <meshStandardMaterial color="#190e2b" metalness={0.8} roughness={0.4} />
        </mesh>
        <mesh position={[10.2, -10.5, -0.6]}>
          <boxGeometry args={[0.9, 10, 0.9]} />
          <meshStandardMaterial color="#190e2b" metalness={0.8} roughness={0.4} />
        </mesh>
      </group>

      {/* ================= SCROLLING OVERHEAD HIGHWAY GANTRIES (SOULQUBIT) ================= */}
      {Array.from({ length: GANTRY_COUNT }).map((_, i) => (
        <group
          key={i}
          ref={(el) => {
            gantryRefs.current[i] = el;
          }}
          position={[0, 0, gantryZ.current[i]]}
        >
          {/* Left & right arch pillars */}
          <mesh position={[-8.2, 4.4, 0]}>
            <boxGeometry args={[0.7, 8.8, 0.7]} />
            <meshStandardMaterial color="#1b102d" metalness={0.82} roughness={0.38} />
          </mesh>
          <mesh position={[8.2, 4.4, 0]}>
            <boxGeometry args={[0.7, 8.8, 0.7]} />
            <meshStandardMaterial color="#1b102d" metalness={0.82} roughness={0.38} />
          </mesh>
          {/* Vertical glowing pillar strips */}
          <mesh position={[-7.8, 4.2, 0.36]}>
            <boxGeometry args={[0.1, 7.8, 0.08]} />
            <meshBasicMaterial color="#a855f7" toneMapped={false} />
          </mesh>
          <mesh position={[7.8, 4.2, 0.36]}>
            <boxGeometry args={[0.1, 7.8, 0.08]} />
            <meshBasicMaterial color="#22d3ee" toneMapped={false} />
          </mesh>
          {/* Overhead crossbar */}
          <mesh position={[0, 8.15, 0]}>
            <boxGeometry args={[17.4, 2.3, 0.65]} />
            <meshStandardMaterial color="#140923" metalness={0.85} roughness={0.32} />
          </mesh>
          {/* Front & back SOULQUBIT LED banners */}
          <mesh position={[0, 8.15, 0.36]}>
            <planeGeometry args={[14.2, 2.1]} />
            <meshBasicMaterial map={gantryTex} toneMapped={false} />
          </mesh>
          <mesh position={[0, 8.15, -0.36]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[14.2, 2.1]} />
            <meshBasicMaterial map={gantryTex} toneMapped={false} />
          </mesh>
        </group>
      ))}

      {/* ================= ICONIC CYBER-ÁNGEL DE LA INDEPENDENCIA (CDMX) ================= */}
      <group position={[-17.5, 0, -68]}>
        {/* Stepped brutalist base pedestal */}
        <mesh position={[0, 1.4, 0]}>
          <boxGeometry args={[7.4, 2.8, 7.4]} />
          <meshStandardMaterial color="#170d26" metalness={0.65} roughness={0.45} />
        </mesh>
        <mesh position={[0, 2.9, 0]}>
          <boxGeometry args={[5.4, 0.3, 5.4]} />
          <meshBasicMaterial color="#a855f7" toneMapped={false} />
        </mesh>
        <mesh position={[0, 4.4, 0]}>
          <boxGeometry args={[4.4, 3.0, 4.4]} />
          <meshStandardMaterial color="#201138" metalness={0.72} roughness={0.36} />
        </mesh>
        {/* Glowing fluted column */}
        <mesh position={[0, 16.5, 0]}>
          <cylinderGeometry args={[1.05, 1.55, 22, 16]} />
          <meshStandardMaterial
            color="#2b1749"
            emissive="#4c1d95"
            emissiveIntensity={0.95}
            metalness={0.6}
            roughness={0.35}
          />
        </mesh>
        {/* Neon column collar rings */}
        {[9, 15, 21, 26.8].map((ry) => (
          <mesh key={ry} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[1.45, 0.12, 8, 24]} />
            <meshBasicMaterial color="#e879f9" toneMapped={false} />
          </mesh>
        ))}
        {/* Winged Victory Holographic Angel Statue */}
        <group position={[0, 29.2, 0]}>
          <mesh position={[0, 0.4, 0]}>
            <cylinderGeometry args={[0.42, 0.62, 3.0, 10]} />
            <meshBasicMaterial color="#f0abfc" toneMapped={false} />
          </mesh>
          <mesh position={[0, 2.25, 0]}>
            <sphereGeometry args={[0.42, 12, 10]} />
            <meshBasicMaterial color="#fde047" toneMapped={false} />
          </mesh>
          {/* Radiant neon wings */}
          <mesh ref={angelWingLRef} position={[-1.4, 1.4, -0.25]} rotation={[0, 0.18, 0.42]}>
            <boxGeometry args={[3.2, 0.72, 0.12]} />
            <meshBasicMaterial
              color="#e879f9"
              transparent
              opacity={0.85}
              toneMapped={false}
            />
          </mesh>
          <mesh ref={angelWingRRef} position={[1.4, 1.4, -0.25]} rotation={[0, -0.18, -0.42]}>
            <boxGeometry args={[3.2, 0.72, 0.12]} />
            <meshBasicMaterial
              color="#e879f9"
              transparent
              opacity={0.85}
              toneMapped={false}
            />
          </mesh>
          {/* Crown laurel halo */}
          <mesh position={[0, 2.8, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.95, 0.08, 8, 20]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
        </group>
      </group>

      {/* ================= TORRE LATINOAMERICANA (CYBER EDITION, CDMX) ================= */}
      <group position={[19.5, 0, -76]}>
        {/* Lower wide Art-Deco base */}
        <mesh position={[0, 10, 0]}>
          <boxGeometry args={[10.5, 20, 9]} />
          <meshStandardMaterial
            map={windowTexs[1]}
            emissive="#4c1d95"
            emissiveMap={windowTexs[1]}
            emissiveIntensity={1.6}
            metalness={0.7}
            roughness={0.3}
          />
        </mesh>
        {/* Mid stepped setback tier */}
        <mesh position={[0, 25, 0]}>
          <boxGeometry args={[7.4, 12, 6.8]} />
          <meshStandardMaterial
            map={windowTexs[2]}
            emissive="#9333ea"
            emissiveMap={windowTexs[2]}
            emissiveIntensity={1.7}
            metalness={0.75}
            roughness={0.28}
          />
        </mesh>
        {/* Upper observation deck tier */}
        <mesh position={[0, 34, 0]}>
          <boxGeometry args={[5.2, 6.5, 4.8]} />
          <meshStandardMaterial color="#1f1037" metalness={0.85} roughness={0.25} />
        </mesh>
        {/* Neon horizontal setback collars */}
        <mesh position={[0, 20.1, 0]}>
          <boxGeometry args={[10.8, 0.45, 9.3]} />
          <meshBasicMaterial color="#a855f7" toneMapped={false} />
        </mesh>
        <mesh position={[0, 31.1, 0]}>
          <boxGeometry args={[7.7, 0.4, 7.1]} />
          <meshBasicMaterial color="#e879f9" toneMapped={false} />
        </mesh>
        <mesh position={[0, 37.3, 0]}>
          <boxGeometry args={[5.5, 0.4, 5.1]} />
          <meshBasicMaterial color="#22d3ee" toneMapped={false} />
        </mesh>
        {/* Iconic tall broadcast antenna spire */}
        <mesh position={[0, 44.5, 0]}>
          <cylinderGeometry args={[0.14, 0.48, 14.5, 8]} />
          <meshStandardMaterial color="#d8b4fe" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, 52.0, 0]}>
          <sphereGeometry args={[0.55, 10, 10]} />
          <meshBasicMaterial color="#e879f9" toneMapped={false} />
        </mesh>
      </group>

      {/* ================= ELEVATED CYBER-METRO / CABLEBÚS VIADUCT ================= */}
      <group position={[0, 10.6, -38]}>
        {/* Elevated concrete-steel track spanning across Reforma */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[92, 0.85, 2.4]} />
          <meshStandardMaterial color="#140924" metalness={0.78} roughness={0.38} />
        </mesh>
        {/* Glowing neon purple rail strips */}
        <mesh position={[0, -0.45, 1.24]}>
          <boxGeometry args={[92, 0.14, 0.08]} />
          <meshBasicMaterial color="#a855f7" toneMapped={false} />
        </mesh>
        <mesh position={[0, 0.48, 1.24]}>
          <boxGeometry args={[92, 0.12, 0.08]} />
          <meshBasicMaterial color="#22d3ee" toneMapped={false} />
        </mesh>
        {/* Sleek gliding Cyber-Metro train */}
        <group ref={metroTrainRef} position={[-12, 1.05, 0]}>
          <mesh>
            <boxGeometry args={[12.5, 1.25, 1.65]} />
            <meshStandardMaterial color="#1d1233" metalness={0.9} roughness={0.22} />
          </mesh>
          {/* Glowing window ribbon */}
          <mesh position={[0, 0.15, 0.85]}>
            <boxGeometry args={[11.2, 0.42, 0.06]} />
            <meshBasicMaterial color="#e879f9" toneMapped={false} />
          </mesh>
          <mesh position={[6.28, -0.1, 0]}>
            <boxGeometry args={[0.12, 0.5, 1.4]} />
            <meshBasicMaterial color="#38bdf8" toneMapped={false} />
          </mesh>
        </group>
      </group>

      {/* ================= ENDLESS CYBERPUNK SKYSCRAPER CORRIDORS ================= */}
      {Array.from({ length: BUILDING_PAIRS }).map((_, i) => {
        const leftSpec = buildingSpecs[i * 2];
        const rightSpec = buildingSpecs[i * 2 + 1];

        return (
          <React.Fragment key={i}>
            {/* Left Building */}
            <group
              ref={(el) => {
                buildingRefs.current[i * 2] = el;
              }}
              position={[-leftSpec.xOffset, 0, buildingZ.current[i]]}
            >
              <mesh position={[0, leftSpec.height / 2, 0]}>
                <boxGeometry args={[leftSpec.width, leftSpec.height, leftSpec.depth]} />
                <meshStandardMaterial
                  map={windowTexs[leftSpec.windowSeed]}
                  emissive="#6d28d9"
                  emissiveMap={windowTexs[leftSpec.windowSeed]}
                  emissiveIntensity={1.25}
                  roughness={0.45}
                  metalness={0.65}
                />
              </mesh>
              {/* Glowing rooftop neon trim */}
              <mesh position={[leftSpec.width / 2 + 0.05, leftSpec.height - 0.5, 0]}>
                <boxGeometry args={[0.18, 0.35, leftSpec.depth]} />
                <meshBasicMaterial color={leftSpec.accent} toneMapped={false} />
              </mesh>
              {/* Vertical CDMX neon sign facing the street */}
              {leftSpec.hasSign && (
                <mesh
                  position={[leftSpec.width / 2 + 0.3, Math.min(11, leftSpec.height * 0.52), 0]}
                  rotation={[0, Math.PI / 2, 0]}
                >
                  <planeGeometry args={[3.4, 7.2]} />
                  <meshBasicMaterial map={cdmxSigns[leftSpec.signIdx]} toneMapped={false} />
                </mesh>
              )}
            </group>

            {/* Right Building */}
            <group
              ref={(el) => {
                buildingRefs.current[i * 2 + 1] = el;
              }}
              position={[rightSpec.xOffset, 0, buildingZ.current[i]]}
            >
              <mesh position={[0, rightSpec.height / 2, 0]}>
                <boxGeometry args={[rightSpec.width, rightSpec.height, rightSpec.depth]} />
                <meshStandardMaterial
                  map={windowTexs[rightSpec.windowSeed]}
                  emissive="#7e22ce"
                  emissiveMap={windowTexs[rightSpec.windowSeed]}
                  emissiveIntensity={1.25}
                  roughness={0.45}
                  metalness={0.65}
                />
              </mesh>
              <mesh position={[-rightSpec.width / 2 - 0.05, rightSpec.height - 0.5, 0]}>
                <boxGeometry args={[0.18, 0.35, rightSpec.depth]} />
                <meshBasicMaterial color={rightSpec.accent} toneMapped={false} />
              </mesh>
              {rightSpec.hasSign && (
                <mesh
                  position={[-rightSpec.width / 2 - 0.3, Math.min(11, rightSpec.height * 0.52), 0]}
                  rotation={[0, -Math.PI / 2, 0]}
                >
                  <planeGeometry args={[3.4, 7.2]} />
                  <meshBasicMaterial map={cdmxSigns[rightSpec.signIdx]} toneMapped={false} />
                </mesh>
              )}
            </group>
          </React.Fragment>
        );
      })}

      {/* ================= FALLING CYBER-RAIN ================= */}
      <instancedMesh ref={rainRef} args={[undefined, undefined, RAIN_COUNT_MAX]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial
          color="#c084fc"
          transparent
          opacity={0.42}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}
