import { describe, expect, it } from 'vitest';

declare global {
  interface ImportMeta {
    /** Vite's glob, typed here because this package does not depend on vite/client */
    glob(pattern: string, opts: { eager: true; query: '?raw'; import: 'default' }): object;
  }
}

const files = Object.entries(
  import.meta.glob('../src/**/*.ts', { eager: true, query: '?raw', import: 'default' }) as Record<
    string,
    string
  >,
);

/** code only: comments may name anything */
const sources = files.map(([file, s]): [string, string] => [
  file,
  s.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ''),
]);

describe('package boundaries (docs/SPEC_A_AGENTS.md §3.1)', () => {
  it('finds the sources', () => {
    expect(sources.length).toBeGreaterThan(8);
  });

  it('only graph.ts imports LangGraph, and graph.ts is only imported dynamically', () => {
    const importing = (re: RegExp) => sources.filter(([, s]) => re.test(s)).map(([file]) => file);
    expect(importing(/from '@langchain\//)).toEqual(['../src/graph.ts']);
    expect(importing(/from '\.\/graph'/)).toEqual([]);
    expect(importing(/import\('\.\/graph'\)/)).toEqual(['../src/index.ts']);
  });

  it('uses no DOM and no network', () => {
    for (const [file, code] of sources) {
      expect(code, file).not.toMatch(
        /\b(?:document|window|navigator|localStorage|fetch|XMLHttpRequest)\s*[.(]/,
      );
    }
  });
});
