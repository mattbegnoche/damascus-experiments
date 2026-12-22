import type { NextConfig } from 'next';

const config: NextConfig = {
  // The workspace packages ship TypeScript source.
  transpilePackages: ['@damascus/next', '@damascus/core', '@damascus/browser'],
};

export default config;
