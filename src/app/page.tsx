'use client';

import dynamic from 'next/dynamic';

const CyberExperience = dynamic(() => import('@/components/CyberExperience'), {
  ssr: false,
  loading: () => (
    <div className="flex h-dvh w-screen flex-col items-center justify-center bg-[#080114] text-purple-100">
      <div className="h-12 w-12 rounded-full border-2 border-purple-500/30 border-t-fuchsia-400 animate-spin" />
      <p className="mt-4 font-display text-sm font-bold tracking-[0.26em] text-fuchsia-300 uppercase">
        Cargando CDMX • 2099
      </p>
      <p className="mt-1 font-display text-[11px] tracking-[0.22em] text-cyan-300/80 uppercase">
        SoulQubit by Saul Romero
      </p>
    </div>
  ),
});

export default function HomePage() {
  return <CyberExperience />;
}
