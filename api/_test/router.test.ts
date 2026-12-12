import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { GET, POST, ROUTES, routeOf } from '../router.js';

const routesDir = fileURLToPath(new URL('../_routes/', import.meta.url));

function routeFiles(dir: string, prefix = ''): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return routeFiles(full, `${prefix}${name}/`);
    return name.endsWith('.ts') ? [`${prefix}${name.slice(0, -3)}`] : [];
  });
}

describe('api router', () => {
  it('has an entry for every file in api/_routes', () => {
    expect(Object.keys(ROUTES).sort()).toEqual(routeFiles(routesDir).sort());
  });

  it('reads the route from the path, or from the rewrite parameter', () => {
    expect(routeOf(new URL('https://x.test/api/intel/url?url=a'))).toBe('intel/url');
    expect(routeOf(new URL('https://x.test/api/health/'))).toBe('health');
    expect(routeOf(new URL('https://x.test/api/router?__route=case/summary'))).toBe('case/summary');
    expect(routeOf(new URL('https://x.test/api/router'))).toBe('');
  });

  it('serves a route through either form of the URL', async () => {
    for (const u of ['https://x.test/api/health', 'https://x.test/api/router?__route=health']) {
      const res = await GET(new Request(u));
      expect(res.status).toBe(200);
      expect(((await res.json()) as { ok: boolean }).ok).toBe(true);
    }
  });

  it('answers 404 for an unknown route and 405 for a wrong method', async () => {
    const missing = await GET(new Request('https://x.test/api/nope'));
    expect(missing.status).toBe(404);
    const proto = await GET(new Request('https://x.test/api/__proto__'));
    expect(proto.status).toBe(404);
    const wrong = await POST(new Request('https://x.test/api/health', { method: 'POST' }));
    expect(wrong.status).toBe(405);
    expect(wrong.headers.get('allow')).toBe('GET');
  });
});
