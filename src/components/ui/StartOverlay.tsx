'use client';

import React from 'react';
import { Play, Volume2, Smartphone, Monitor, CheckCircle2, Loader2 } from 'lucide-react';

interface StartOverlayProps {
  onStart: () => void;
  visible: boolean;
  modelLoaded: boolean;
}

export function StartOverlay({ onStart, visible, modelLoaded }: StartOverlayProps) {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#070112]/55 backdrop-blur-md">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-purple-500/45 bg-[#0e0320]/85 shadow-[0_0_70px_rgba(168,85,247,0.35)]">
        {/* Top neon accent bar */}
        <div className="h-1 w-full bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-purple-600" />

        <div className="grid grid-cols-1 md:grid-cols-[210px_1fr] gap-5 p-5 sm:p-7">
          {/* Polo Amduscia Reference Card */}
          <div className="flex flex-col items-center justify-center">
            <div className="relative w-44 md:w-full aspect-[3/4] overflow-hidden rounded-xl border border-fuchsia-400/50 shadow-[0_0_28px_rgba(232,121,249,0.28)] bg-black">
              <img
                src="/images/polo-reference.jpg"
                alt="Polo Amduscia 3D Reference"
                className="h-full w-full object-cover object-top"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#090118] via-[#090118]/75 to-transparent px-2.5 py-2">
                <p className="font-display text-[10px] tracking-[0.2em] text-cyan-300 uppercase">
                  Unidad Cyber
                </p>
                <p className="font-display text-xs font-bold tracking-wider text-white">
                  POLO AMDUSCIA
                </p>
              </div>
            </div>
          </div>

          {/* Right Brand & Launch Panel */}
          <div className="flex flex-col justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-purple-400/40 bg-purple-950/60 px-3 py-1 text-[11px] font-semibold tracking-[0.22em] text-fuchsia-300 uppercase">
                <span className="h-2 w-2 rounded-full bg-cyan-400 animate-pulse" />
                CDMX • 2099 // EBM Industrial
              </div>

              <h1 className="mt-3 font-display text-3xl sm:text-4xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-white via-fuchsia-300 to-cyan-300 drop-shadow-[0_0_18px_rgba(168,85,247,0.7)]">
                SOULQUBIT
              </h1>
              <p className="font-display text-xs sm:text-sm tracking-[0.28em] text-purple-200 uppercase">
                BY SAUL ROMERO
              </p>

              <p className="mt-3 text-sm leading-relaxed text-purple-100/80">
                Corre a través de un Paseo de la Reforma cyberpunk inundado de neones
                morados, con el Cyber-Ángel, la Torre Latinoamericana y el láser ocular
                de Polo Amduscia sincronizado con el tema EBM de fondo.
              </p>
            </div>

            {/* Control Hints */}
            <div className="grid grid-cols-2 gap-2.5 text-xs text-purple-100/85">
              <div className="rounded-xl border border-purple-500/25 bg-purple-950/35 p-2.5">
                <div className="flex items-center gap-1.5 font-semibold text-cyan-300 mb-1">
                  <Monitor className="w-3.5 h-3.5" /> PC
                </div>
                <p className="text-[11px] leading-snug text-purple-200/80">
                  <span className="text-white font-semibold">A/D o ←/→</span> carril •{' '}
                  <span className="text-white font-semibold">Espacio</span> saltar •{' '}
                  <span className="text-white font-semibold">Click/F</span> láser •{' '}
                  <span className="text-white font-semibold">C</span> cámara
                </p>
              </div>
              <div className="rounded-xl border border-purple-500/25 bg-purple-950/35 p-2.5">
                <div className="flex items-center gap-1.5 font-semibold text-fuchsia-300 mb-1">
                  <Smartphone className="w-3.5 h-3.5" /> Móvil
                </div>
                <p className="text-[11px] leading-snug text-purple-200/80">
                  Desliza izq/der/arriba o usa los botones táctiles para correr y disparar
                  el <span className="text-white font-semibold">láser ocular</span>.
                </p>
              </div>
            </div>

            {/* Audio Track Pill + CTA */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onStart}
                className="group relative flex-1 inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-cyan-500 px-6 py-3.5 font-display text-sm font-black tracking-[0.18em] text-white uppercase shadow-[0_0_32px_rgba(192,132,252,0.55)] transition hover:scale-[1.02] hover:shadow-[0_0_46px_rgba(232,121,249,0.75)] active:scale-[0.98] cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Iniciar Experiencia
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-purple-300/75">
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-fuchsia-400" />
                Audio: Amduscia Theme MP3
              </span>
              {modelLoaded ? (
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Modelo 3D PBR listo
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-cyan-300/90">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Cargando FBX PBR...
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
