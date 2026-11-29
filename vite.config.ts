import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// base './' -> works on GitHub Pages project paths, custom domains and plain static hosts.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  // Preview host allowlist comes from the environment; never hardcode a VM hostname.
  server: { allowedHosts: process.env.VITE_ALLOWED_HOSTS?.split(',') ?? [] },
  preview: { allowedHosts: process.env.VITE_ALLOWED_HOSTS?.split(',') ?? [] },
  build: { target: 'es2019', cssCodeSplit: false, assetsInlineLimit: 100_000_000 },
});
