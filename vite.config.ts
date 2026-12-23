import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** The page 들퍼레 (myaide) carries inside its app: no outside font, relative paths, one script. */
const forMyaide: Plugin = {
  name: 'speakup-for-myaide',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) => html.replace(/\s*<!-- web-only[\s\S]*?<!-- \/web-only -->/g, '').replace('<html ', '<html data-host '),
  },
};

// `npm run build` makes the website; `npm run build:myaide` makes the page for 나의학교.
export default defineConfig(({ mode }) => {
  const myaide = mode === 'myaide';
  return {
    plugins: [react(), ...(myaide ? [forMyaide] : [])],
    base: myaide ? './' : '/',
    publicDir: myaide ? false : 'public',
    build: myaide
      ? { outDir: 'dist-myaide', emptyOutDir: true, rollupOptions: { output: { entryFileNames: 'speakup.js', assetFileNames: 'speakup[extname]', inlineDynamicImports: true } } }
      : {},
    server: { host: '0.0.0.0', port: 5173 },
  };
});
