import { defineConfig } from 'vite';

// 相对 base：产物可部署在任意子路径；用 BASE_PATH 覆盖（如构建 /SkyRoam/）。
export default defineConfig({
  base: process.env.BASE_PATH || './',
  server: {
    host: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'],
    environment: 'node',
  },
});
