import type { Metadata, Viewport } from 'next';
import { Orbitron, Rajdhani } from 'next/font/google';
import './globals.css';

const orbitron = Orbitron({
  subsets: ['latin'],
  weight: ['500', '700', '800', '900'],
  variable: '--font-orbitron',
  display: 'swap',
});

const rajdhani = Rajdhani({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-rajdhani',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'SOULQUBIT // By Saul Romero — CDMX 2099 EBM 3D',
  description:
    'Experiencia 3D cyberpunk industrial en Ciudad de México con Polo Amduscia, láser ocular reactivo al audio y neones tecnológicos morados. Creado por Saul Romero (SoulQubit).',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#090214',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${orbitron.variable} ${rajdhani.variable}`}
    >
      <body
        suppressHydrationWarning
        className="font-sans bg-[#080114] text-purple-50 antialiased overflow-hidden"
      >
        {children}
      </body>
    </html>
  );
}
