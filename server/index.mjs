import { createServer as createHttpServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { AuthError, createAuthStore } from './auth-store.mjs';
import { createMISStore, MISStoreError } from './mis-store.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const SESSION_COOKIE = 'mis_session';
const SESSION_MAX_AGE = 7 * 24 * 60 * 60;
const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
};

function cookieValue(request) {
  const cookies = request.headers.cookie?.split(';') ?? [];
  const entry = cookies.find((item) => item.trim().startsWith(`${SESSION_COOKIE}=`));
  return entry ? entry.trim().slice(SESSION_COOKIE.length + 1) : '';
}

function sendJson(response, status, value, extraHeaders = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  response.end(JSON.stringify(value));
}

function sessionCookie(token, secure) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_MAX_AGE}${secure ? '; Secure' : ''}`;
}

function expiredCookie(secure) {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
}

async function readJson(request, maxBytes = 10_000) {
  if (!request.headers['content-type']?.toLowerCase().startsWith('application/json')) {
    throw new AuthError('Send authentication details as JSON.', 415);
  }

  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > maxBytes) throw new AuthError('Request is too large.', 413);
    chunks.push(chunk);
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    return parsed;
  } catch {
    throw new AuthError('Request body must be valid JSON.', 400);
  }
}

async function serveStatic(request, response, pathname) {
  const requestedPath = pathname === '/' ? '/index.html' : pathname;
  const filePath = path.resolve(DIST, `.${decodeURIComponent(requestedPath)}`);
  if (!filePath.startsWith(`${DIST}${path.sep}`) && filePath !== path.join(DIST, 'index.html')) {
    response.writeHead(403).end();
    return;
  }

  let resolvedPath = filePath;
  try {
    if ((await stat(resolvedPath)).isDirectory()) resolvedPath = path.join(resolvedPath, 'index.html');
    const contents = await readFile(resolvedPath);
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[path.extname(resolvedPath)] ?? 'application/octet-stream',
      'Cache-Control': resolvedPath.endsWith('index.html')
        ? 'no-cache'
        : 'public, max-age=31536000, immutable',
      ...(request.method === 'HEAD' ? { 'Content-Length': contents.length } : {}),
    });
    response.end(request.method === 'HEAD' ? undefined : contents);
  } catch {
    if (path.extname(requestedPath)) {
      response.writeHead(404).end();
      return;
    }
    const html = await readFile(path.join(DIST, 'index.html'));
    response.writeHead(200, { 'Content-Type': MIME_TYPES['.html'], 'Cache-Control': 'no-cache' });
    response.end(request.method === 'HEAD' ? undefined : html);
  }
}

export function createAppServer(options = {}) {
  const store = options.store ?? createAuthStore();
  const misStore = options.misStore ?? createMISStore(store.database);
  const production = options.production ?? process.env.NODE_ENV === 'production';
  return createHttpServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
    );

    let pathname;
    try {
      pathname = new URL(request.url, 'http://localhost').pathname;
    } catch {
      sendJson(response, 400, { error: 'Invalid request URL.' });
      return;
    }

    try {
      if (pathname.startsWith('/api/mis/')) {
        const user = store.getSession(cookieValue(request));
        if (!user) throw new AuthError('Sign in to access saved MIS data.', 401);

        if (pathname === '/api/mis/filters' && request.method === 'GET') {
          sendJson(response, 200, misStore.getFilterOptions(user.id));
          return;
        }
        if (pathname === '/api/mis/report' && request.method === 'GET') {
          sendJson(response, 200, misStore.getReport(user.id, Object.fromEntries(new URL(request.url, 'http://localhost').searchParams)));
          return;
        }
        if (pathname === '/api/mis/commission' && request.method === 'GET') {
          const url = new URL(request.url, 'http://localhost');
          sendJson(
            response,
            200,
            misStore.getCommissionReport(
              user.id,
              Object.fromEntries(url.searchParams),
              url.searchParams.get('company') ?? 'ALL'
            )
          );
          return;
        }
        if (pathname === '/api/mis/customers' && request.method === 'GET') {
          const url = new URL(request.url, 'http://localhost');
          sendJson(
            response,
            200,
            misStore.getCustomerReport(
              user.id,
              Object.fromEntries(url.searchParams),
              url.searchParams.get('customerSearch') ?? ''
            )
          );
          return;
        }
        if (pathname === '/api/mis/import' && request.method === 'POST') {
          const payload = await readJson(request, 50 * 1024 * 1024);
          sendJson(response, 201, { summary: misStore.saveImport(user.id, payload) });
          return;
        }
        if (pathname === '/api/mis/imports/latest' && request.method === 'GET') {
          sendJson(response, 200, { summary: misStore.getLatestImport(user.id) });
          return;
        }
        sendJson(response, 404, { error: 'MIS data endpoint not found.' });
        return;
      }

      if (pathname === '/api/auth/session' && request.method === 'GET') {
        sendJson(response, 200, { user: store.getSession(cookieValue(request)) });
        return;
      }

      if (pathname === '/api/auth/login' && request.method === 'POST') {
        const user = await store.authenticate(await readJson(request));
        const token = store.createSession(user.id);
        sendJson(response, 200, { user }, { 'Set-Cookie': sessionCookie(token, production) });
        return;
      }

      if (pathname === '/api/auth/register' && request.method === 'POST') {
        const user = await store.register(await readJson(request));
        const token = store.createSession(user.id);
        sendJson(response, 201, { user }, { 'Set-Cookie': sessionCookie(token, production) });
        return;
      }

      if (pathname === '/api/auth/logout' && request.method === 'POST') {
        store.revokeSession(cookieValue(request));
        sendJson(response, 200, { ok: true }, { 'Set-Cookie': expiredCookie(production) });
        return;
      }

      if (pathname.startsWith('/api/')) {
        sendJson(response, 404, { error: 'API endpoint not found.' });
        return;
      }

      if (request.method !== 'GET' && request.method !== 'HEAD') {
        sendJson(response, 405, { error: 'Method not allowed.' }, { Allow: 'GET, HEAD' });
        return;
      }

      await serveStatic(request, response, pathname);
    } catch (error) {
      if (error instanceof AuthError || error instanceof MISStoreError) {
        sendJson(response, error.status, { error: error.message });
        return;
      }
      console.error('Request failed:', error);
      sendJson(response, 500, { error: 'The request could not be completed.' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const store = createAuthStore();
  const server = createAppServer({ store });
  const port = Number(process.env.PORT ?? 3001);
  if (store.migrationBackupPath) {
    console.log(`Pre-migration SQLite backup saved to ${store.migrationBackupPath}`);
  }
  server.listen(port, '0.0.0.0', () => {
    console.log(`Insurance MIS Portal server listening on http://localhost:${port}`);
  });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      server.close(() => {
        store.close();
        process.exit(0);
      });
    });
  }
}
