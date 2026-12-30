'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  LogOut,
  Pause,
  Play,
  Settings2,
  Volume2,
  VolumeX,
  Zap,
  Crosshair,
} from 'lucide-react';
import { audioEngine } from '@/lib/audioEngine';
import {
  CameraMode,
  cycleCameraMode,
  cycleQuality,
  fireLaserPulse,
  gameRuntime,
  moveLane,
  setLaserSustained,
  subscribeHud,
  toggleAutoLaser,
  triggerJump,
} from '@/lib/gameState';

const CAMERA_LABELS: Record<CameraMode, string> = {
  chase: 'CHASE',
  hero: 'ROSTRO',
  side: 'PERFIL',
  orbit: 'ÓRBITA',
};

function SpectrumCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let rafId = 0;
    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);
          const barCount = 18;
          const gap = 2;
          const bw = (w - gap * (barCount - 1)) / barCount;
          const bins = gameRuntime.audio.bins;
          for (let i = 0; i < barCount; i++) {
            const raw = bins[Math.floor((i / barCount) * 44)] || 18;
            const norm = Math.max(0.12, raw / 255);
            const bh = norm * (h - 2);
            const x = i * (bw + gap);
            const grad = ctx.createLinearGradient(0, h, 0, h - bh);
            grad.addColorStop(0, '#9333ea');
            grad.addColorStop(0.55, '#e879f9');
            grad.addColorStop(1, '#38bdf8');
            ctx.fillStyle = grad;
            ctx.fillRect(x, h - bh, bw, bh);
          }
        }
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={92}
      height={24}
      className="hidden sm:block rounded opacity-95"
      aria-label="Espectro de audio en vivo"
    />
  );
}

export function CyberHUD({
  started,
  onEndGame,
}: {
  started: boolean;
  onEndGame: () => void;
}) {
  const [snap, setSnap] = useState({
    cameraMode: gameRuntime.cameraMode,
    quality: gameRuntime.quality,
    autoLaser: gameRuntime.autoLaser,
    isPlaying: gameRuntime.audio.isPlaying,
    muted: gameRuntime.audio.muted,
    score: gameRuntime.score,
    combo: gameRuntime.combo,
    dronesDestroyed: gameRuntime.dronesDestroyed,
    distance: gameRuntime.distance,
    laserActive: gameRuntime.laser.active,
  });

  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);

  useEffect(() => {
    const sync = () => {
      setSnap({
        cameraMode: gameRuntime.cameraMode,
        quality: gameRuntime.quality,
        autoLaser: gameRuntime.autoLaser,
        isPlaying: gameRuntime.audio.isPlaying,
        muted: gameRuntime.audio.muted,
        score: gameRuntime.score,
        combo: gameRuntime.combo,
        dronesDestroyed: gameRuntime.dronesDestroyed,
        distance: gameRuntime.distance,
        laserActive: gameRuntime.laser.active,
      });
    };
    const unsub = subscribeHud(sync);
    const id = window.setInterval(sync, 180);
    return () => {
      unsub();
      window.clearInterval(id);
    };
  }, []);

  // PC Keyboard controls
  useEffect(() => {
    if (!started) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat && ['Space', 'ArrowUp', 'KeyW', 'KeyC', 'KeyM'].includes(e.code)) return;
      switch (e.code) {
        case 'ArrowLeft':
        case 'KeyA':
          if (moveLane(-1)) audioEngine.playLaneSfx();
          break;
        case 'ArrowRight':
        case 'KeyD':
          if (moveLane(1)) audioEngine.playLaneSfx();
          break;
        case 'ArrowUp':
        case 'KeyW':
        case 'Space':
          e.preventDefault();
          if (triggerJump()) audioEngine.playJumpSfx();
          break;
        case 'KeyF':
        case 'KeyE':
          setLaserSustained(true);
          break;
        case 'KeyC':
          cycleCameraMode();
          break;
        case 'KeyM':
          audioEngine.toggleMute();
          break;
        case 'Escape':
          onEndGame();
          break;
        default:
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyF' || e.code === 'KeyE') {
        setLaserSustained(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [started, onEndGame]);

  // Full-viewport pointer/touch interaction layer behind buttons
  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    gameRuntime.pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    gameRuntime.pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    gameRuntime.pointerNDC.active = e.pointerType === 'mouse';
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!started) return;
    const t = e.touches[0];
    if (!t) return;
    touchStartRef.current = { x: t.clientX, y: t.clientY, t: performance.now() };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!started || !touchStartRef.current) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    const dt = performance.now() - touchStartRef.current.t;
    touchStartRef.current = null;

    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
      if (moveLane(dx > 0 ? 1 : -1)) audioEngine.playLaneSfx();
    } else if (dy < -42) {
      if (triggerJump()) audioEngine.playJumpSfx();
    } else if (dt < 260 && Math.abs(dx) < 16 && Math.abs(dy) < 16) {
      fireLaserPulse(0.5);
    }
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!started || e.pointerType !== 'mouse') return;
    handlePointerMove(e);
    setLaserSustained(true);
  };

  const handleCanvasPointerUp = () => {
    setLaserSustained(false);
  };

  if (!started) return null;

  return (
    <>
      {/* Gesture & Aim Layer (under HUD buttons) */}
      <div
        className="fixed inset-0 z-10 touch-none select-none cursor-crosshair"
        onPointerMove={handlePointerMove}
        onPointerDown={handleCanvasPointerDown}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        onPointerLeave={() => {
          gameRuntime.pointerNDC.active = false;
          setLaserSustained(false);
        }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        aria-label="Área de control 3D"
      />

      {/* Top HUD Bar */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        {/* Brand + Live Score */}
        <div className="pointer-events-auto flex flex-col gap-1.5 rounded-xl border border-purple-500/35 bg-[#0c021c]/70 px-3 py-2 backdrop-blur-md shadow-[0_0_24px_rgba(168,85,247,0.22)]">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-fuchsia-400 animate-pulse" />
            <span className="font-display text-xs sm:text-sm font-black tracking-[0.16em] text-transparent bg-clip-text bg-gradient-to-r from-white via-fuchsia-300 to-cyan-300">
              SOULQUBIT
            </span>
            <span className="hidden sm:inline font-display text-[10px] tracking-[0.2em] text-purple-300/90">
              BY SAUL ROMERO
            </span>
          </div>
          <div className="flex items-center gap-3 text-[11px] font-semibold tracking-wider text-purple-200/90 tabular-nums">
            <span>
              <span className="text-purple-400">DIST</span> {Math.floor(snap.distance)}m
            </span>
            <span>
              <span className="text-fuchsia-400">PTS</span> {snap.score.toLocaleString()}
            </span>
            {snap.combo > 1 && (
              <span className="text-cyan-300 font-black">x{snap.combo}</span>
            )}
          </div>
        </div>

        {/* Right Controls: Audio Visualizer, Play/Mute, Camera, Auto-Laser, Quality */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-purple-500/35 bg-[#0c021c]/70 px-2.5 py-1.5 backdrop-blur-md">
            <SpectrumCanvas />
            <button
              type="button"
              onClick={() => audioEngine.togglePlay()}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-600/30 text-fuchsia-200 hover:bg-purple-500/50 transition cursor-pointer"
              title={snap.isPlaying ? 'Pausar música' : 'Reproducir música'}
              aria-label={snap.isPlaying ? 'Pausar música' : 'Reproducir música'}
            >
              {snap.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => audioEngine.toggleMute()}
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-600/30 text-cyan-200 hover:bg-purple-500/50 transition cursor-pointer"
              title={snap.muted ? 'Activar sonido' : 'Silenciar'}
              aria-label={snap.muted ? 'Activar sonido' : 'Silenciar'}
            >
              {snap.muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="button"
            onClick={cycleCameraMode}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-[#0c021c]/70 px-3 text-[11px] font-display font-bold tracking-wider text-cyan-200 backdrop-blur-md hover:bg-cyan-500/20 transition cursor-pointer"
            title="Cambiar ángulo de cámara (C)"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">{CAMERA_LABELS[snap.cameraMode]}</span>
          </button>

          <button
            type="button"
            onClick={toggleAutoLaser}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-display font-bold tracking-wider backdrop-blur-md transition cursor-pointer ${
              snap.autoLaser
                ? 'border-fuchsia-400/60 bg-fuchsia-600/25 text-fuchsia-200 shadow-[0_0_16px_rgba(232,121,249,0.3)]'
                : 'border-purple-500/35 bg-[#0c021c]/70 text-purple-300'
            }`}
            title="Auto-Láser ocular en drones cercanos"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span className="hidden md:inline">AUTO</span>
          </button>

          <button
            type="button"
            onClick={cycleQuality}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-purple-500/35 bg-[#0c021c]/70 px-2.5 text-[11px] font-display font-bold tracking-wider text-purple-200 uppercase backdrop-blur-md hover:bg-purple-500/25 transition cursor-pointer"
            title="Calidad gráfica"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{snap.quality}</span>
          </button>

          <button
            type="button"
            onClick={onEndGame}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-400/55 bg-rose-950/65 px-3 text-[11px] font-display font-black tracking-wider text-rose-200 uppercase backdrop-blur-md shadow-[0_0_16px_rgba(244,63,94,0.28)] hover:bg-rose-700/60 hover:text-white active:scale-95 transition cursor-pointer"
            title="Salir o terminar sesión (Esc)"
            aria-label="Salir o terminar sesión"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Salir</span>
          </button>
        </div>
      </div>

      {/* Bottom Controls (Always ergonomic on mobile, sleek & accessible on PC) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between p-3 sm:p-5 pb-[max(0.9rem,env(safe-area-inset-bottom))]">
        {/* Left Movement Cluster */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (moveLane(-1)) audioEngine.playLaneSfx();
            }}
            className="flex h-12 w-12 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-purple-400/45 bg-[#0e0322]/75 text-purple-100 backdrop-blur-md active:scale-95 active:bg-purple-600/40 touch-none cursor-pointer"
            aria-label="Mover a la izquierda"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (triggerJump()) audioEngine.playJumpSfx();
            }}
            className="flex h-12 w-12 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-cyan-400/45 bg-[#0e0322]/75 text-cyan-200 backdrop-blur-md active:scale-95 active:bg-cyan-500/35 touch-none cursor-pointer"
            aria-label="Saltar"
          >
            <ChevronUp className="w-6 h-6" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              if (moveLane(1)) audioEngine.playLaneSfx();
            }}
            className="flex h-12 w-12 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-purple-400/45 bg-[#0e0322]/75 text-purple-100 backdrop-blur-md active:scale-95 active:bg-purple-600/40 touch-none cursor-pointer"
            aria-label="Mover a la derecha"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        </div>

        {/* Center mini hint on desktop */}
        <div className="hidden lg:flex items-center gap-2 rounded-full border border-purple-500/25 bg-[#0c021c]/60 px-4 py-1.5 text-[11px] tracking-widest text-purple-200/75 uppercase backdrop-blur-sm">
          <span>A/D Carril</span>
          <span className="text-purple-500">•</span>
          <span>Espacio Saltar</span>
          <span className="text-purple-500">•</span>
          <span>Click / F Láser Ocular</span>
          <span className="text-purple-500">•</span>
          <span>C Cámara</span>
        </div>

        {/* Right Ocular Laser Trigger Button */}
        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            fireLaserPulse(0.55);
            setLaserSustained(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            setLaserSustained(false);
          }}
          onPointerLeave={() => setLaserSustained(false)}
          onPointerCancel={() => setLaserSustained(false)}
          className={`pointer-events-auto inline-flex h-14 sm:h-12 items-center gap-2 rounded-2xl border px-5 font-display text-xs sm:text-sm font-black tracking-[0.14em] uppercase backdrop-blur-md transition active:scale-95 touch-none cursor-pointer ${
            snap.laserActive
              ? 'border-cyan-300 bg-gradient-to-r from-cyan-500 via-blue-500 to-fuchsia-500 text-white shadow-[0_0_40px_rgba(56,189,248,0.85)]'
              : 'border-fuchsia-400/65 bg-gradient-to-r from-purple-700/85 via-fuchsia-600/85 to-cyan-600/80 text-white shadow-[0_0_26px_rgba(192,132,252,0.5)] hover:shadow-[0_0_36px_rgba(232,121,249,0.75)]'
          }`}
        >
          <Zap className="w-4 h-4 fill-white" />
          Láser Ocular
        </button>
      </div>
    </>
  );
}
