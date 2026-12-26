// The sign-in lock for a private tool in the bklmn suite (Vercel Routing Middleware, runs before every file).
// Copied from lock/middleware.js in the hub's repo: change it there, then copy it to every private tool.
// Only ID and OPEN differ between tools.
//
// People sign in once, on the hub (binary.bklmn.xyz). That sets a cookie shared with the tools' subdomains, and
// this asks the hub whether the cookie is good. No password is kept here. If the hub can't be reached, it stays shut.
const ID = 'bucketbattle'; // the tool is at https://<ID>.binary.bklmn.xyz
const OPEN = []; // exact paths that never need a sign-in
// Bucket Battle only (not in the hub's copy): the public web game. On these hosts the game opens for anyone,
// but the studio (/studio/) stays behind the sign-in. The private address above keeps the lock on everything.
const PUBLIC_HOSTS = ['play.bucketbattle.app'];
const isPublic = (url) => PUBLIC_HOSTS.includes(url.hostname) && !/^\/+studio(\/|$)/.test(url.pathname);

const HUB = 'https://binary.bklmn.xyz';
const COOKIE = 'binary_guest';
const REMEMBER = 5 * 60 * 1000; // how long a good cookie is trusted before asking the hub again
const good = new Map();

async function signedIn(req) {
  const cookie = (req.headers.get('cookie') || '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${COOKIE}=`));
  if (!cookie) return false;
  if (good.get(cookie) > Date.now()) return true;
  good.delete(cookie);
  try {
    const r = await fetch(`${HUB}/api/guest`, { headers: { cookie }, redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (r.status !== 204) return false;
  } catch {
    return false;
  }
  good.set(cookie, Date.now() + REMEMBER);
  return true;
}

export default async function middleware(req) {
  const url = new URL(req.url);
  // Preview deployments sit behind Vercel's own sign-in instead (Deployment Protection), since the cookie can't reach them.
  if (process.env.VERCEL_ENV === 'preview' || isPublic(url) || OPEN.includes(url.pathname) || (await signedIn(req))) {
    return new Response(null, { headers: { 'x-middleware-next': '1' } });
  }
  const headers = { 'cache-control': 'no-store' };
  if (!(req.headers.get('accept') || '').includes('text/html')) return new Response('Sign in first', { status: 401, headers });
  const back = new URL(url.pathname.replace(/^\/+/, '/') + url.search, `https://${ID}.binary.bklmn.xyz`);
  back.searchParams.delete('in'); // the hub adds this when it frames a tool
  const signIn = `${HUB}/?next=${encodeURIComponent(back.href)}`;
  // Framed by the hub: a link that leaves the frame, so the sign-in page doesn't open inside it.
  if (req.headers.get('sec-fetch-dest') === 'iframe') {
    const page = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Sign in</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;font:500 16px system-ui,sans-serif"><a href="${signIn}" target="_top" style="color:inherit">Sign in to open this</a></body></html>`;
    return new Response(page, { status: 401, headers: { ...headers, 'content-type': 'text/html; charset=utf-8' } });
  }
  return new Response(null, { status: 302, headers: { ...headers, location: signIn } });
}
