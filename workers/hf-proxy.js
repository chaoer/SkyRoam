/**
 * SkyRoam 3DGS CORS proxy for Cloudflare Workers.
 *
 * Browsers cannot `fetch` hf-mirror.com directly (it does not send CORS
 * headers). This Worker fetches allow-listed Hugging Face files server-side,
 * trying hf-mirror.com first and huggingface.co second, and returns them with
 * the CORS/Range headers the viewer needs.
 *
 * Deploy with `npx wrangler deploy` or paste into the Cloudflare dashboard.
 * See workers/README.md.
 */

// 允许代理的 HF 仓库（org/repo）。`org/*` 表示整个组织。
// 也可用环境变量 ALLOWED_REPOS 覆盖，逗号分隔，例如：
//   ALLOWED_REPOS = "FUNESWORLD/3dgs-cultural-heritage,SkyRoam/assets"
const DEFAULT_ALLOWED_REPOS = ['FUNESWORLD/3dgs-cultural-heritage'];
const ALLOWED_EXTENSIONS = new Set(['sog', 'spz', 'ply', 'splat', 'ksplat']);

const parseAllowedRepos = (env) => {
  const raw = String(env?.ALLOWED_REPOS || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return raw.length ? raw : DEFAULT_ALLOWED_REPOS;
};

const repoMatches = (repo, pattern) =>
  pattern.endsWith('/*') ? repo.startsWith(pattern.slice(0, -1)) : repo === pattern;

const isAllowedTarget = (target, repos) => {
  try {
    const url = new URL(target);
    if (url.origin !== 'https://huggingface.co') return false;

    // datasets: /datasets/<org>/<repo>/resolve/<rev>/...
    // models:   /<org>/<repo>/resolve/<rev>/...
    const match = /^\/(?:datasets\/)?([^/]+\/[^/]+)\/resolve\/[^/]+\//.exec(url.pathname);
    if (!match) return false;

    const base = url.pathname.split('/').pop() || '';
    const ext = base.includes('.') ? base.split('.').pop().toLowerCase() : '';
    if (!ALLOWED_EXTENSIONS.has(ext)) return false;

    return repos.some((pattern) => repoMatches(match[1], pattern));
  } catch {
    return false;
  }
};

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range, If-Range, If-None-Match',
  'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length, ETag',
  'Access-Control-Max-Age': '86400',
};

const withCors = (headers) => {
  const out = new Headers(headers);
  for (const [name, value] of Object.entries(CORS)) out.set(name, value);
  return out;
};

// 每 IP 每分钟 120 次：一次 84MB 场景约 12 个 Range 请求，约可加载 9 次。
// 这是 Worker isolate 内的 best-effort 限流；需要硬限流可启用下面的
// Cloudflare Rate Limiting binding（见 wrangler.toml）或 WAF 限流规则。
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 120;
const buckets = new Map();

const rateKey = (request) => request.headers.get('CF-Connecting-IP') || 'unknown';

const allowInMemory = (ip) => {
  const now = Date.now();
  const bucket = buckets.get(ip);
  if (!bucket || now - bucket.start >= RATE_WINDOW_MS) {
    buckets.set(ip, { start: now, count: 1 });
    if (buckets.size > 10_000) {
      for (const [key, value] of buckets) {
        if (now - value.start >= RATE_WINDOW_MS) buckets.delete(key);
      }
    }
    return true;
  }
  if (bucket.count >= RATE_MAX) return false;
  bucket.count += 1;
  return true;
};

const tooMany = () =>
  new Response('too many requests', {
    status: 429,
    headers: { ...CORS, 'Retry-After': '60' },
  });

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('method not allowed', { status: 405, headers: CORS });
    }

    const ip = rateKey(request);
    if (env?.RATE_LIMITER?.limit) {
      try {
        const { success } = await env.RATE_LIMITER.limit({ key: ip });
        if (!success) return tooMany();
      } catch {
        if (!allowInMemory(ip)) return tooMany();
      }
    } else if (!allowInMemory(ip)) {
      return tooMany();
    }

    const target = new URL(request.url).searchParams.get('url');
    if (!target) {
      return new Response('missing url', { status: 400, headers: CORS });
    }
    // Keep this an allow-list, not an open proxy.
    if (!isAllowedTarget(target, parseAllowedRepos(env))) {
      return new Response('forbidden', { status: 403, headers: CORS });
    }

    const mirrorUrl = target.replace('https://huggingface.co/', 'https://hf-mirror.com/');
    const upstreams = [mirrorUrl, target];

    const upstreamHeaders = new Headers();
    for (const name of ['range', 'if-range', 'if-none-match']) {
      const value = request.headers.get(name);
      if (value) upstreamHeaders.set(name, value);
    }

    for (const upstream of upstreams) {
      try {
        const response = await fetch(upstream, {
          method: request.method,
          headers: upstreamHeaders,
          redirect: 'follow',
        });
        if (response.status === 200 || response.status === 206) {
          return new Response(request.method === 'HEAD' ? null : response.body, {
            status: response.status,
            headers: withCors(response.headers),
          });
        }
      } catch {
        /* try the next upstream */
      }
    }

    return new Response('upstream unavailable', { status: 502, headers: CORS });
  },
};
