const ALLOWED_HOSTS = [
  'api.mir6.com',
  'www.bilibili.com',
  'm.bilibili.com',
  'api.bilibili.com',
  'b23.tv',
];

const ALLOWED_SUFFIXES = ['.bilivideo.com', '.hdslb.com', '.akamaized.net'];

function isAllowed(targetUrl: string) {
  try {
    const u = new URL(targetUrl);
    return (
      ALLOWED_HOSTS.includes(u.hostname) ||
      ALLOWED_SUFFIXES.some((suffix) => u.hostname.endsWith(suffix))
    );
  } catch {
    return false;
  }
}

export const config = {
  runtime: 'edge',
};

export default async function handler(request: Request) {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, Range',
        'Access-Control-Max-Age': '86400',
      },
    });
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const urlObj = new URL(request.url);
  const urlParam = urlObj.searchParams.get('url');
  if (!urlParam) {
    return new Response(JSON.stringify({ error: 'missing url param' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }

  let target = '';
  try {
    target = decodeURIComponent(urlParam);
  } catch {
    return new Response(JSON.stringify({ error: 'invalid url encoding' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }

  if (!isAllowed(target)) {
    return new Response(JSON.stringify({ error: 'target not allowed' }), {
      status: 403,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }

  try {
    const targetUrl = new URL(target);
    const isBiliAsset =
      targetUrl.hostname.endsWith('.bilivideo.com') ||
      targetUrl.hostname.endsWith('.hdslb.com') ||
      targetUrl.hostname.endsWith('.bilibili.com');

    const upstreamHeaders: Record<string, string> = {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
    };

    const range = request.headers.get('Range');
    if (range) {
      upstreamHeaders['Range'] = range;
    }

    if (isBiliAsset) {
      upstreamHeaders['Referer'] = 'https://www.bilibili.com/';
      upstreamHeaders['Origin'] = 'https://www.bilibili.com';
    }

    const upstream = await fetch(target, {
      method: request.method,
      headers: upstreamHeaders,
    });

    const headers = new Headers(upstream.headers);
    headers.set('Access-Control-Allow-Origin', '*');
    headers.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    headers.set(
      'Access-Control-Expose-Headers',
      'Content-Length,Content-Range,Accept-Ranges'
    );
    headers.delete('Content-Security-Policy');

    return new Response(upstream.body, {
      status: upstream.status,
      headers,
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || String(err) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
    });
  }
}
