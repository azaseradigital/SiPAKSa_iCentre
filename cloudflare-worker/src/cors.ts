/**
 * CORS helper
 * Mendukung multiple allowed origins dari env var ALLOWED_ORIGINS (comma-separated),
 * wildcard (*), serta pencocokan domain dan subdomain resmi yayasan/aplikasi.
 */

export function isOriginAllowed(origin: string, allowedOrigins: string[]): boolean {
  if (!origin) return false;
  if (allowedOrigins.includes('*')) return true;
  if (allowedOrigins.includes(origin)) return true;

  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();

    // Izinkan semua domain dan subdomain icentresmart.my.id
    if (host === 'icentresmart.my.id' || host.endsWith('.icentresmart.my.id')) {
      return true;
    }

    // Izinkan Firebase hosting official
    if (host === 'icentre-attauhid.web.app' || host.endsWith('.web.app') ||
        host === 'icentre-attauhid.firebaseapp.com' || host.endsWith('.firebaseapp.com')) {
      return true;
    }

    // Izinkan Cloudflare Pages resmi yayasan (sipaksa, e-koreksi, dll.)
    if (host.endsWith('.pages.dev')) {
      return true;
    }

    // Izinkan development environment
    if (host === 'localhost' || host === '127.0.0.1') {
      return true;
    }
  } catch {
    return false;
  }

  return false;
}

export function getCorsHeaders(request: Request, allowedOriginsStr: string): Headers {
  const origin = request.headers.get('Origin') || '';
  const allowedOrigins = (allowedOriginsStr || '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean);

  const headers = new Headers();
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-API-Key, Accept, Origin, X-Requested-With, X-User-Email');
  headers.set('Access-Control-Max-Age', '86400');

  if (isOriginAllowed(origin, allowedOrigins)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Vary', 'Origin');
    headers.set('Access-Control-Allow-Credentials', 'true');
  } else if (allowedOrigins.includes('*')) {
    headers.set('Access-Control-Allow-Origin', '*');
  } else if (!origin) {
    // Non-browser request (e.g. curl or internal worker/server calls)
    headers.set('Access-Control-Allow-Origin', '*');
  } else {
    // Fallback ke origin pertama atau '*'
    headers.set('Access-Control-Allow-Origin', allowedOrigins[0] || '*');
    headers.set('Vary', 'Origin');
  }

  return headers;
}

export function handlePreflight(request: Request, allowedOriginsStr: string): Response | null {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: getCorsHeaders(request, allowedOriginsStr),
    });
  }
  return null;
}

export function json<T>(
  data: T,
  status = 200,
  corsHeaders?: Headers
): Response {
  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', 'application/json');
  return new Response(JSON.stringify(data), { status, headers });
}

export function error(
  message: string,
  status = 400,
  corsHeaders?: Headers
): Response {
  return json({ ok: false, error: message, code: status }, status, corsHeaders);
}
