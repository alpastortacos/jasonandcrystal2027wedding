import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages serves the site at /<repo-name>/. With a custom domain, set VITE_BASE=/ in the workflow.
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || '/jasonandcrystal2027wedding/',
});
