import { mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build, defineConfig, type Plugin } from 'vite';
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

/** Copies the app's own icon into dist/icons at build time (SPEC_C_MEDIA.md §7: "do not edit B's
 * public folder" — this only reads it). */
function copyIcon(): Plugin {
  return {
    name: 'extension-copy-icon',
    apply: 'build',
    closeBundle() {
      const outDir = here('./dist/icons');
      mkdirSync(outDir, { recursive: true });
      copyFileSync(here('../web/public/icons/icon-192.png'), `${outDir}/icon-128.png`);
    },
  };
}

/**
 * Content scripts cannot use `import`/`export` (non-module MV3 content script). Building it
 * through the main `rolldownOptions.input` below would let Rolldown move its shared code
 * (`@akshi/engine`, `@akshi/contracts`) into a chunk imported by `import` statements, which a
 * content script cannot load. So content.ts is excluded from the main build and built here
 * instead, as its own single IIFE file with everything inlined, after the main build finishes.
 */
function buildContentScript(): Plugin {
  return {
    name: 'extension-build-content-script',
    apply: 'build',
    async closeBundle() {
      await build({
        configFile: false,
        root: here('.'),
        build: {
          outDir: here('./dist'),
          emptyOutDir: false,
          target: 'es2022',
          lib: {
            entry: here('./src/content.ts'),
            formats: ['iife'],
            name: 'AkshiRakshakContentScript',
            fileName: () => 'content.js',
          },
        },
      });
    },
  };
}

/**
 * Two entries: background (module service worker) and popup. content.ts is built separately
 * above, as a plain IIFE, once the main build (and its chunk graph) is done.
 */
export default defineConfig({
  root: here('.'),
  plugins: [writeManifest(), copyIcon(), buildContentScript()],
  build: {
    outDir: here('./dist'),
    emptyOutDir: true,
    target: 'es2022',
    modulePreload: false,
    rolldownOptions: {
      input: {
        background: here('./src/background.ts'),
        popup: here('./src/popup.html'),
      },
      output: { entryFileNames: '[name].js' },
    },
  },
});
