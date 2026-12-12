// GET /api/alerts: recent RBI and SEBI press releases about fraud, cautions and unregistered
// entities, from their RSS feeds. Shares the link-check rate limit (the limit list is frozen).
import { loadAlerts } from '../_lib/a/alerts.js';
import { apiError, json, logEvent } from '../_lib/http.js';
import { limited } from '../_lib/ratelimit.js';

export async function GET(request: Request): Promise<Response> {
  const t0 = Date.now();
  const limit = limited('intel', request);
  if (limit) return limit;
  try {
    const feed = await loadAlerts();
    logEvent('alerts', {
      status: 200,
      items: feed.items.length,
      failed: feed.failed.length,
      ms: Date.now() - t0,
    });
    return json(feed, {
      headers: { 'cache-control': feed.failed.length ? 'no-store' : 'public, max-age=1800' },
    });
  } catch {
    return apiError(500, 'internal', 'Alerts could not be read');
  }
}
