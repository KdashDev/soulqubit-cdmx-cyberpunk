import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: [
    'three',
    '@react-three/fiber',
    '@react-three/drei',
    '@react-three/postprocessing',
    'postprocessing',
  ],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
