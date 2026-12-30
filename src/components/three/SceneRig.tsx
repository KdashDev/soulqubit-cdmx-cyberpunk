'use client';

import React, { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import {
  Bloom,
  ChromaticAberration,
  EffectComposer,
  Vignette,
} from '@react-three/postprocessing';
import { BlendFunction } from 'postprocessing';
import { audioEngine } from '@/lib/audioEngine';
import { gameRuntime, subscribeHud } from '@/lib/gameState';

export function SceneRig() {
  const { camera } = useThree();
  const rimLightRef = useRef<THREE.SpotLight>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const desiredPos = useMemo(() => new THREE.Vector3(0.4, 2.75, 6.4), []);
  const desiredLook = useMemo(() => new THREE.Vector3(0, 1.85, -18), []);
  const smoothLook = useMemo(() => new THREE.Vector3(0, 1.85, -18), []);
  const chromaOffset = useMemo(() => new THREE.Vector2(0.001, 0.001), []);

  const [quality, setQualityState] = useState(gameRuntime.quality);

  React.useEffect(() => {
    return subscribeHud(() => {
      if (quality !== gameRuntime.quality) {
        setQualityState(gameRuntime.quality);
      }
    });
  }, [quality]);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;

    // Sample audio spectrum & beat pulse once per frame
    audioEngine.sample(dt, t);

    // Decay combo timer & screen shake
    if (gameRuntime.comboTimer > 0) {
      gameRuntime.comboTimer -= dt;
      if (gameRuntime.comboTimer <= 0) gameRuntime.combo = 1;
    }
    gameRuntime.screenShake = Math.max(0, gameRuntime.screenShake - dt * 1.4);
    const shakeX = (Math.random() - 0.5) * gameRuntime.screenShake * 0.45;
    const shakeY = (Math.random() - 0.5) * gameRuntime.screenShake * 0.35;

    const px = gameRuntime.playerX;
    const py = gameRuntime.playerY;
    const mode = gameRuntime.cameraMode;

    if (mode === 'chase') {
      // Closer heroic third-person framing: Polo fills ~45-50% height + CDMX skyline & SOULQUBIT billboard above
      desiredPos.set(px * 0.72 + 0.42, 2.45 + py * 0.35, 4.2);
      desiredLook.set(px * 0.38, 2.35 + py * 0.25, -24);
    } else if (mode === 'hero') {
      // Front-3/4 portrait shot showcasing Polo's chrome mask, mohawk, chrome left arm & ocular laser
      desiredPos.set(px + 1.65, 2.15 + py * 0.4, -2.75);
      desiredLook.set(px, 1.85 + py * 0.45, 0.05);
    } else if (mode === 'side') {
      // Side profile showcasing full spiked mohawk silhouette & Mixamo sprint biomechanics
      desiredPos.set(px + 4.3, 1.9 + py * 0.3, -0.5);
      desiredLook.set(px, 1.55 + py * 0.45, -1.2);
    } else {
      // Smooth slow cinematic orbit around Polo
      const a = t * 0.42;
      desiredPos.set(px + Math.sin(a) * 4.4, 2.35 + py * 0.35, Math.cos(a) * 4.4);
      desiredLook.set(px, 1.55 + py * 0.4, 0);
    }

    camera.position.lerp(desiredPos, Math.min(1, dt * 5.8));
    camera.position.x += shakeX;
    camera.position.y += shakeY;

    smoothLook.lerp(desiredLook, Math.min(1, dt * 7.5));
    camera.lookAt(smoothLook);

    // Subtle speed/beat FOV kick
    if (camera instanceof THREE.PerspectiveCamera) {
      const targetFov = mode === 'chase' ? 52 + gameRuntime.audio.bass * 3.0 : 45;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
        camera.updateProjectionMatrix();
      }
    }

    // Track Polo with vibrant neon rim light so chrome arm & mask sparkle
    if (rimLightRef.current) {
      rimLightRef.current.position.set(px - 3.2, 4.5 + py, 3.2);
      rimLightRef.current.target.position.set(px, 1.2 + py, 0);
      rimLightRef.current.target.updateMatrixWorld();
      rimLightRef.current.intensity = 18 + gameRuntime.audio.beatPulse * 10;
    }

    if (keyLightRef.current) {
      keyLightRef.current.position.set(px + 4.5, 9.5, 6.5);
      keyLightRef.current.target.position.set(px, 1.0, -0.5);
      keyLightRef.current.target.updateMatrixWorld();
    }

    // Subtle beat-driven chromatic aberration kick
    const c = 0.0008 + (gameRuntime.laser.active ? 0.0022 : 0) + gameRuntime.audio.beatPulse * 0.0012;
    chromaOffset.set(c, c * 0.65);
  });

  return (
    <>
      <color attach="background" args={['#080114']} />
      <fogExp2 attach="fog" args={['#14042b', 0.0125]} />

      {/* Procedural neon Lightformer environment for crisp brushed-chrome reflections on Polo */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={3.5}
          color="#c084fc"
          position={[-8, 5, 4]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[16, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={3.0}
          color="#38bdf8"
          position={[8, 4, 2]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[14, 5, 1]}
        />
        <Lightformer
          form="ring"
          intensity={4.2}
          color="#e879f9"
          position={[0, 10, -8]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={12}
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#7e22ce"
          position={[0, -2, 8]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={[18, 12, 1]}
        />
      </Environment>

      {/* Core cyberpunk lighting tuned for realistic PBR metallic/leather/skin contrast */}
      <ambientLight color="#431c75" intensity={0.78} />
      <hemisphereLight args={['#e9d5ff', '#16052c', 1.0]} />

      {/* Crisp front-side key light casting dynamic shadow on wet Reforma asphalt */}
      <directionalLight
        ref={keyLightRef}
        position={[4.5, 9.5, 6.5]}
        color="#e0f2fe"
        intensity={2.4}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-camera-near={1}
        shadow-camera-far={28}
        shadow-bias={-0.0004}
      />
      {/* Back purple backlight highlighting mohawk & chrome shoulders */}
      <directionalLight position={[-4, 6, -12]} color="#e879f9" intensity={2.4} />

      {/* Tracking magenta-purple rim spotlight on Polo */}
      <spotLight
        ref={rimLightRef}
        position={[-3, 4.5, 3]}
        color="#a855f7"
        intensity={20}
        angle={0.75}
        penumbra={0.8}
        distance={18}
        decay={1.4}
      />

      {/* Post-processing: crisp selective bloom + subtle chromatic aberration + vignette */}
      {quality === 'mobile' ? (
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            luminanceThreshold={0.9}
            intensity={0.72}
            radius={0.55}
          />
          <Vignette eskil={false} offset={0.24} darkness={0.55} />
        </EffectComposer>
      ) : (
        <EffectComposer multisampling={0}>
          <Bloom
            mipmapBlur
            luminanceThreshold={0.84}
            intensity={quality === 'ultra' ? 0.92 : 0.78}
            radius={0.62}
          />
          <ChromaticAberration
            blendFunction={BlendFunction.NORMAL}
            offset={chromaOffset}
            radialModulation={false}
            modulationOffset={0.15}
          />
          <Vignette eskil={false} offset={0.2} darkness={0.56} />
        </EffectComposer>
      )}
    </>
  );
}
