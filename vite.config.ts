import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// The cover headline and body copy use these Latin faces above the fold. Preloading them
// removes the late font request that otherwise waits for the stylesheet to be parsed.
const criticalFonts = [
  /bodoni-moda-latin-wght-normal/,
  /bodoni-moda-latin-wght-italic/,
  /manrope-latin-wght-normal/,
];
function preloadCriticalFonts(): Plugin {
  return {
    name: 'vladdos-preload-critical-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        if (!context.bundle) return html;
        const fonts = Object.keys(context.bundle).filter(
          (file) => file.endsWith('.woff2') && criticalFonts.some((font) => font.test(file)),
        );
        return {
          html,
          tags: fonts.map((file) => ({
            tag: 'link',
            attrs: {
              rel: 'preload',
              as: 'font',
              type: 'font/woff2',
              href: '/' + file,
              crossorigin: '',
            },
            injectTo: 'head' as const,
          })),
        };
      },
    },
  };
}

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), preloadCriticalFonts()],
  // Vercel ships the SSR artifact separately from the function's traced dependencies.
  ssr: { noExternal: true },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': 'http://127.0.0.1:3000', '/health': 'http://127.0.0.1:3000' },
  },
  build: {
    target: 'es2022',
    rolldownOptions: {
      output: { entryFileNames: isSsrBuild ? '[name].mjs' : 'assets/[name]-[hash].mjs' },
    },
  },
}));
