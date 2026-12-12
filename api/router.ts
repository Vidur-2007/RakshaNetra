/**
 * The one deployed Vercel Function: every /api/<route> request lands here (vercel.json rewrite)
 * and is sent to the matching handler in api/_routes/. Vercel's Hobby plan allows at most 12
 * functions per deployment and the API has more routes than that; `_routes` starts with an
 * underscore, so Vercel does not deploy those files as functions of their own.
 *
 * Locally, scripts/dev-api.ts serves the same handlers from api/_routes/ directly.
 */
import { apiError } from './_lib/http.js';
import * as aiAnalyze from './_routes/ai/analyze.js';
import * as aiVision from './_routes/ai/vision.js';
import * as alerts from './_routes/alerts.js';
import * as analyze from './_routes/analyze.js';
import * as ask from './_routes/ask.js';
import * as caseAsk from './_routes/case/ask.js';
import * as caseSummary from './_routes/case/summary.js';
import * as domainAge from './_routes/domain-age.js';
import * as embed from './_routes/embed.js';
import * as expand from './_routes/expand.js';
import * as health from './_routes/health.js';
import * as intelDns from './_routes/intel/dns.js';
import * as intelLookalikes from './_routes/intel/lookalikes.js';
import * as intelUrl from './_routes/intel/url.js';
import * as rehearsal from './_routes/rehearsal.js';
import * as reports from './_routes/reports.js';
import * as transcribe from './_routes/transcribe.js';

type Handler = (request: Request) => Promise<Response>;
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] as const;
type Method = (typeof METHODS)[number];

export const ROUTES: Readonly<Record<string, Partial<Record<Method, Handler>>>> = {
  'ai/analyze': aiAnalyze,
  'ai/vision': aiVision,
  alerts,
  analyze,
  ask,
  'case/ask': caseAsk,
  'case/summary': caseSummary,
  'domain-age': domainAge,
  embed,
  expand,
  health,
  'intel/dns': intelDns,
  'intel/lookalikes': intelLookalikes,
  'intel/url': intelUrl,
  rehearsal,
  reports,
  transcribe,
};

/** Internal query parameter the vercel.json rewrite adds, in case the platform hands us /api/router. */
const ROUTE_PARAM = '__route';

/** Which route a request is for: from its own path, or from the rewrite's parameter. */
export function routeOf(url: URL): string {
  const fromPath = /^\/api\/(.+?)\/?$/.exec(url.pathname)?.[1];
  if (fromPath && fromPath !== 'router') return fromPath;
  return (url.searchParams.get(ROUTE_PARAM) ?? '').replace(/^\/+|\/+$/g, '');
}

async function dispatch(method: Method, request: Request): Promise<Response> {
  const url = new URL(request.url);
  const route = routeOf(url);
  const mod = Object.hasOwn(ROUTES, route) ? ROUTES[route] : undefined;
  if (!mod) return apiError(404, 'bad_request', 'Not found');
  const handler = mod[method];
  if (!handler) {
    const allow = METHODS.filter((m) => mod[m]).join(', ');
    return apiError(405, 'bad_request', `Method ${method} not allowed`, { allow });
  }
  if (!url.searchParams.has(ROUTE_PARAM)) return handler(request);
  // Hide the internal parameter from the handler. Only GET and HEAD read the query string, and
  // they have no body, so rebuilding the request loses nothing.
  url.searchParams.delete(ROUTE_PARAM);
  if (method !== 'GET' && method !== 'HEAD') return handler(request);
  return handler(new Request(url, { method, headers: request.headers }));
}

export const GET = (request: Request): Promise<Response> => dispatch('GET', request);
export const POST = (request: Request): Promise<Response> => dispatch('POST', request);
export const PUT = (request: Request): Promise<Response> => dispatch('PUT', request);
export const PATCH = (request: Request): Promise<Response> => dispatch('PATCH', request);
export const DELETE = (request: Request): Promise<Response> => dispatch('DELETE', request);
export const OPTIONS = (request: Request): Promise<Response> => dispatch('OPTIONS', request);
