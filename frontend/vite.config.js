import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Catatan: rollup & esbuild memakai versi WebAssembly (lihat "overrides" di package.json)
// karena Smart App Control Windows memblokir file .node/.exe bawaan paket npm.
// Proxy: permintaan /api dan /uploads diteruskan ke backend, sehingga frontend & API satu alamat.
const proxy = {
  '/api': 'http://localhost:5000',
  '/uploads': 'http://localhost:5000',
};

export default defineConfig({
  plugins: [react()],
  server: { host: true, proxy },   // host: true -> bisa dibuka dari HP di Wi-Fi yang sama
  preview: { host: true, proxy },
});
