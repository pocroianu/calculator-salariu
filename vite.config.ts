import { defineConfig } from 'vite';

const cspMetaPlugin = {
  name: 'inject-csp-meta',
  apply: 'build' as const,
  transformIndexHtml() {
    return [
      {
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content:
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';",
        },
        injectTo: 'head' as const,
      },
    ];
  },
};

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [cspMetaPlugin],
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  base: '/calculator-salariu/',
  optimizeDeps: {
    exclude: ['lucide-preact'],
  },
});
