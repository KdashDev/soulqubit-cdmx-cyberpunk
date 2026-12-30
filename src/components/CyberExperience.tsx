'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { audioEngine } from '@/lib/audioEngine';
import {
  endRun,
  gameRuntime,
  resetGameState,
  setQuality,
  subscribeHud,
} from '@/lib/gameState';
import { PoloCharacter } from './three/PoloCharacter';
import { OcularLaser } from './three/OcularLaser';
import { CyberDrones } from './three/CyberDrones';
import { CyberpunkCDMX } from './three/CyberpunkCDMX';
import { SceneRig } from './three/SceneRig';
import { CyberHUD } from './ui/CyberHUD';
import { StartOverlay } from './ui/StartOverlay';
import { EndOverlay } from './ui/EndOverlay';

class WebGLErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Error al inicializar WebGL 3D' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-dvh w-screen flex-col items-center justify-center bg-[#080114] p-6 text-center text-purple-100">
          <h2 className="font-display text-2xl font-black text-fuchsia-400">
            SOULQUBIT // 3D NO DISPONIBLE
          </h2>
          <p className="mt-2 max-w-md text-sm text-purple-200/80">
            Tu dispositivo o navegador no pudo iniciar el motor gráfico WebGL 3D.{' '}
            {this.state.message}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

function CharacterLoadingBeacon() {
  return (
    <group position={[0, 1.0, 0]}>
      <mesh>
        <octahedronGeometry args={[0.38, 0]} />
        <meshBasicMaterial color="#e879f9" wireframe toneMapped={false} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.65, 24]} />
        <meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function CyberExperience() {
  const [started, setStarted] = useState(false);
  const [ended, setEnded] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(gameRuntime.modelLoaded);
  const [endStats, setEndStats] = useState({
    distance: 0,
    score: 0,
    dronesDestroyed: 0,
    maxCombo: 1,
  });
  const [dpr, setDpr] = useState<[number, number]>([1, 1.75]);

  useEffect(() => {
    // Auto-select mobile quality preset only on actual mobile-sized viewports (not touchscreen Windows laptops)
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    if (isMobile) {
      setQuality('mobile');
      setDpr([1, 1.35]);
    } else {
      setQuality('high');
      setDpr([1, 1.75]);
    }

    return subscribeHud(() => {
      if (gameRuntime.quality === 'mobile') setDpr([1, 1.3]);
      else if (gameRuntime.quality === 'high') setDpr([1, 1.75]);
      else setDpr([1, 2]);
      setModelLoaded(gameRuntime.modelLoaded);
    });
  }, []);

  const handleStart = useCallback(async () => {
    resetGameState();
    gameRuntime.started = true;
    setEnded(false);
    setStarted(true);
    await audioEngine.unlockAndPlay();
  }, []);

  const handleEndGame = useCallback(() => {
    setEndStats({
      distance: gameRuntime.distance,
      score: gameRuntime.score,
      dronesDestroyed: gameRuntime.dronesDestroyed,
      maxCombo: gameRuntime.maxCombo,
    });
    endRun();
    audioEngine.stopAndReset();
    setStarted(false);
    setEnded(true);
  }, []);

  const handleReplay = useCallback(async () => {
    resetGameState();
    gameRuntime.started = true;
    setEnded(false);
    setStarted(true);
    await audioEngine.unlockAndPlay();
  }, []);

  const handleReturnToMenu = useCallback(() => {
    resetGameState();
    audioEngine.stopAndReset();
    setEnded(false);
    setStarted(false);
  }, []);

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#080114]">
      <WebGLErrorBoundary>
        <Canvas
          shadows
          dpr={dpr}
          camera={{ position: [0.42, 2.45, 4.2], fov: 52, near: 0.1, far: 260 }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.15,
          }}
        >
          <SceneRig />
          <CyberpunkCDMX />
          <Suspense fallback={<CharacterLoadingBeacon />}>
            <PoloCharacter />
          </Suspense>
          <OcularLaser />
          <CyberDrones />
        </Canvas>
      </WebGLErrorBoundary>

      <StartOverlay visible={!started && !ended} onStart={handleStart} modelLoaded={modelLoaded} />
      <EndOverlay
        visible={ended}
        stats={endStats}
        onReplay={handleReplay}
        onMenu={handleReturnToMenu}
      />
      <CyberHUD started={started} onEndGame={handleEndGame} />
    </div>
  );
}
