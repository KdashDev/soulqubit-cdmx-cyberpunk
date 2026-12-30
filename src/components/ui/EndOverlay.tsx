'use client';

import React from 'react';
import { Home, RotateCcw, Trophy, Crosshair, Route, Flame } from 'lucide-react';

interface EndOverlayProps {
  visible: boolean;
  stats: {
    distance: number;
    score: number;
    dronesDestroyed: number;
    maxCombo: number;
  };
  onReplay: () => void;
  onMenu: () => void;
}

export function EndOverlay({ visible, stats, onReplay, onMenu }: EndOverlayProps) {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#060110]/72 backdrop-blur-md">
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl border border-fuchsia-500/50 bg-[#0f0322]/92 shadow-[0_0_80px_rgba(168,85,247,0.45)]">
        <div className="h-1 w-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-cyan-400" />

        <div className="p-6 sm:p-7 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-fuchsia-400/40 bg-fuchsia-950/50 px-3 py-1 text-[11px] font-display font-bold tracking-[0.22em] text-fuchsia-300 uppercase">
            SoulQubit • By Saul Romero
          </div>

          <h2 className="mt-3 font-display text-2xl sm:text-3xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-white via-fuchsia-300 to-cyan-300">
            SESIÓN FINALIZADA
          </h2>
          <p className="mt-1 text-xs sm:text-sm tracking-[0.18em] text-purple-300/80 uppercase">
            Paseo de la Reforma • CDMX 2099
          </p>

          {/* Summary Stats Grid */}
          <div className="mt-5 grid grid-cols-2 gap-3 text-left">
            <div className="rounded-xl border border-purple-500/35 bg-purple-950/40 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-purple-300 uppercase">
                <Route className="w-3.5 h-3.5 text-cyan-400" /> Distancia
              </div>
              <p className="mt-1 font-display text-2xl font-black text-white tabular-nums">
                {Math.floor(stats.distance)}m
              </p>
            </div>

            <div className="rounded-xl border border-purple-500/35 bg-purple-950/40 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-purple-300 uppercase">
                <Trophy className="w-3.5 h-3.5 text-fuchsia-400" /> Puntaje
              </div>
              <p className="mt-1 font-display text-2xl font-black text-fuchsia-200 tabular-nums">
                {stats.score.toLocaleString()}
              </p>
            </div>

            <div className="rounded-xl border border-purple-500/35 bg-purple-950/40 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-purple-300 uppercase">
                <Crosshair className="w-3.5 h-3.5 text-cyan-300" /> Drones
              </div>
              <p className="mt-1 font-display text-2xl font-black text-cyan-200 tabular-nums">
                {stats.dronesDestroyed}
              </p>
            </div>

            <div className="rounded-xl border border-purple-500/35 bg-purple-950/40 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-purple-300 uppercase">
                <Flame className="w-3.5 h-3.5 text-rose-400" /> Combo Máx
              </div>
              <p className="mt-1 font-display text-2xl font-black text-white tabular-nums">
                x{stats.maxCombo}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={onReplay}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-cyan-500 px-5 py-3.5 font-display text-xs sm:text-sm font-black tracking-[0.16em] text-white uppercase shadow-[0_0_28px_rgba(192,132,252,0.5)] transition hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Volver a Jugar
            </button>
            <button
              type="button"
              onClick={onMenu}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-purple-400/45 bg-purple-950/60 px-5 py-3.5 font-display text-xs sm:text-sm font-bold tracking-[0.16em] text-purple-100 uppercase transition hover:bg-purple-900/70 active:scale-[0.98] cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Menú Principal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
