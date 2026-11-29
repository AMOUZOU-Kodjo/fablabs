function jsonError(status, code, message) {
  const requestId = globalThis.crypto?.randomUUID?.() || `req-${Date.now()}`;
  return new Response(JSON.stringify({ error: { code, message, requestId } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function onRequest(context) {
  const { request, env } = context;
  const origin = (env.BACKEND_ORIGIN || 'https://fablabs-backend.onrender.com').replace(/\/$/, '');
  if (!origin) {
    return jsonError(503, 'BACKEND_ORIGIN_MISSING', 'Backend origin is not configured');
  }

  const incoming = new URL(request.url);
  const rest = incoming.pathname.replace(/^\/api/, '');
  const targetPath = rest.startsWith('/v1') ? `/api${rest}` : rest;
  const target = new URL(`${origin}${targetPath}${incoming.search}`);

  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('connection');
  headers.delete('transfer-encoding');
  headers.delete('cf-connecting-ip');
  headers.delete('cf-ray');
  headers.set(
    'x-forwarded-for',
    request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '',
  );
  headers.set('x-forwarded-host', incoming.host);
  headers.set('x-forwarded-proto', incoming.protocol.replace(':', ''));

  const method = request.method.toUpperCase();
  const hasBody = !['GET', 'HEAD'].includes(method);

  try {
    const response = await fetch(target, {
      method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: 'manual',
    });
    const responseHeaders = new Headers(response.headers);
    responseHeaders.set('X-Content-Type-Options', 'nosniff');
    responseHeaders.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    return jsonError(502, 'BAD_GATEWAY', error?.message || 'Backend unavailable');
  }
}
