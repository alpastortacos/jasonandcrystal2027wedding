import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vercel serves the site at the domain root. The legacy GitHub Pages workflow sets VITE_BASE=/jasonandcrystal2027wedding/.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || '/',
});
