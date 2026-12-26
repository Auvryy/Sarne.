import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import svelte from '@astrojs/svelte';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  output: 'server',
  adapter: node({
    mode: 'standalone',
  }),
  security: {
    // Origin + per-session CSRF token validation are enforced explicitly in src/middleware.ts
    // so reverse proxies (Caddy/Nginx on Azure VM) work reliably.
    checkOrigin: false,
  },
  integrations: [svelte(), mdx()],
  vite: {
    plugins: [tailwindcss()],
    ssr: {
      external: ['node:sqlite'],
    },
    build: {
      rollupOptions: {
        external: ['node:sqlite'],
      },
    },
  },
});
