import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Sources live in app/. The build is written to the repo root because GitHub Pages
// publishes main/root: index.html plus copies of app/public (manifest, sw, i18n, icons).
// base './' keeps every URL relative, so a project path or a custom domain both work.
export default defineConfig({
  root: 'app',
  base: './',
  plugins: [viteSingleFile()],
  // Preview host allowlist comes from the environment; never hardcode a VM hostname.
  server: { allowedHosts: process.env.VITE_ALLOWED_HOSTS?.split(',') ?? [] },
  preview: { allowedHosts: process.env.VITE_ALLOWED_HOSTS?.split(',') ?? [] },
  build: { outDir: '..', emptyOutDir: false, target: 'es2019', cssCodeSplit: false, assetsInlineLimit: 100_000_000 },
});
