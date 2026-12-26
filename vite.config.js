import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Serves api/<name>.js under /api/<name> in `vite` and `vite preview`, the way Vercel does,
 * so the RSVP flow works locally without the Vercel CLI. Each route file exports GET and/or POST
 * as (Request) => Response.
 */
function vercelApi() {
  const handle = (load) => async (req, res, next) => {
    const url = new URL(req.url, 'http://localhost');
    const m = url.pathname.match(/^\/api\/([a-z0-9-]+)$/);
    const file = m && path.resolve('api', m[1] + '.js');
    if (!file || !fs.existsSync(file)) return next();
    try {
      const route = await load(file);
      if (typeof route[req.method] !== 'function') {
        res.statusCode = 405;
        return res.end();
      }
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const response = await route[req.method](new Request(url, {
        method: req.method,
        headers: { 'content-type': req.headers['content-type'] || '' },
        body: chunks.length ? Buffer.concat(chunks) : undefined,
      }));
      res.statusCode = response.status;
      response.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch (err) {
      next(err);
    }
  };
  return {
    name: 'vercel-api',
    configureServer(server) {
      server.middlewares.use(handle((file) => server.ssrLoadModule(file)));
    },
    configurePreviewServer(server) {
      server.middlewares.use(handle((file) => import(pathToFileURL(file).href)));
    },
  };
}

export default defineConfig(({ mode }) => {
  // Give the local API the server-side variables from .env.local (Vercel injects them in production).
  for (const [k, v] of Object.entries(loadEnv(mode, process.cwd(), ''))) process.env[k] ??= v;
  return { plugins: [react(), vercelApi()] };
});
