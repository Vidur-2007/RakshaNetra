import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { manifest } from './manifest';

const here = (rel: string) =>
  fileURLToPath(new URL(rel, import.meta.url)).replace(/^[a-z]:/, (d) => d.toUpperCase());

function writeManifest(): Plugin {
  return {
    name: 'extension-manifest',
    apply: 'build',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.json',
        source: `${JSON.stringify(manifest(), null, 2)}\n`,
      });
    },
  };
}

/**
 * Three entries: background (module service worker), popup, and content.
 * Laptop C: a content script cannot use `import`. As soon as content.ts shares code with another
 * entry, Rolldown moves it to a chunk, so build content.ts separately as an IIFE by then (for
 * example a nested `build()` with `configFile: false` in a plugin's closeBundle).
 */
export default defineConfig({
  root: here('.'),
  plugins: [writeManifest()],
  build: {
    outDir: here('./dist'),
    emptyOutDir: true,
    target: 'es2022',
    modulePreload: false,
    rolldownOptions: {
      input: {
        background: here('./src/background.ts'),
        content: here('./src/content.ts'),
        popup: here('./src/popup.html'),
      },
      output: { entryFileNames: '[name].js' },
    },
  },
});
