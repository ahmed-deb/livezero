// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import mdx from '@astrojs/mdx';
import tailwindcss from '@tailwindcss/vite';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  // GitHub Pages: https://ahmed-deb.github.io/livezero/
  // If you later use your own domain (or a repo named ahmed-deb.github.io), set base: '/'.
  site: 'https://ahmed-deb.github.io',
  base: '/livezero',
  trailingSlash: 'ignore',
  integrations: [react(), mdx()],
  vite: {
    plugins: [tailwindcss()],
  },
});
