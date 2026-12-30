// Pages Functions only. Bind the session to the production origin, GitHub
// App and immutable IDs so a renamed account/repository cannot take it over.
const ORIGIN = 'https://xuchenxu2004.com';
const STUDIO = ORIGIN + '/studio/';
const CALLBACK = STUDIO + 'api/callback';
const OWNER = 'xuchenxu2004';
const OWNER_ID = 182714139;
const REPO = OWNER + '/MyPersonalBlog';
const REPO_ID = 1145274650;
const FLOW = '__Host-xu-flow';
const SESSION = '__Host-xu-studio';
const encoder = new TextEncoder();
const defaults = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
};

function configured(request, env) {
  return new URL(request.url).origin === ORIGIN &&
    !!env.STUDIO_CLIENT_ID?.trim() && !!env.STUDIO_CLIENT_SECRET?.trim();
}
function json(body, status = 200) {
  return Response.json(body, { status, headers: defaults });
}
function redirect(url) {
  return new Response(null, { status: 303, headers: { ...defaults, Location: url } });
}
function setCookie(response, name, value = '', seconds = 0) {
  // The short-lived state cookie must survive the GET redirect from GitHub.
  const sameSite = name === FLOW ? 'Lax' : 'Strict';
  response.headers.append('Set-Cookie',
    `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=${sameSite}; Max-Age=${seconds}`);
  return response;
}
function base64url(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
function random(length) {
  return crypto.getRandomValues(new Uint8Array(length));
}

// Separate authenticated encryption contexts for login challenges and
// sessions. Rotating the OAuth client secret invalidates both cookies.
async function cookieKey(env, name) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(env.STUDIO_CLIENT_SECRET),
    'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({
    name: 'HKDF', hash: 'SHA-256', salt: encoder.encode(env.STUDIO_CLIENT_ID),
    info: encoder.encode(STUDIO + name),
  }, key, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function seal(response, env, name, data, seconds) {
  const iv = random(12);
  const plaintext = JSON.stringify({ ...data, expires: Date.now() + seconds * 1000 });
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv },
    await cookieKey(env, name), encoder.encode(plaintext));
  const value = base64url(iv) + '.' + base64url(new Uint8Array(ciphertext));
  if (value.length > 3800) throw Error('会话过长。');
  return setCookie(response, name, value, seconds);
}
async function unseal(request, env, name) {
  const prefix = name + '=';
  const cookies = (request.headers.get('cookie') || '').split(';').map(c => c.trim())
    .filter(c => c.startsWith(prefix));
  if (cookies.length !== 1) return null;
  const value = cookies[0].slice(prefix.length);
  if (!/^[\w-]{16}\.[\w-]{22,3783}$/.test(value)) return null;
  try {
    const [iv, ciphertext] = value.split('.').map(part =>
      Uint8Array.from(atob(part.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0)));
    const clear = await crypto.subtle.decrypt({ name: 'AES-GCM', iv },
      await cookieKey(env, name), ciphertext);
    const data = JSON.parse(new TextDecoder().decode(clear));
    return data.expires > Date.now() ? data : null;
  } catch {
    return null;
  }
}

function github(url, init = {}) {
  return fetch(url, {
    ...init, redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { 'User-Agent': 'xu-studio', Accept: 'application/json', ...init.headers },
  });
}
async function githubRead(token, path) {
  const response = await github('https://api.github.com' + path, {
    headers: { Authorization: 'Bearer ' + token },
  });
  if (response.status === 401) throw json({ error: '请重新登录。' }, 401);
  if (response.status === 404 || response.status === 403) throw json({ error: '没有发布权限。' }, 403);
  if (!response.ok) throw Error('GitHub 暂时不可用。');
  return response.json();
}
async function checkOwner(token) {
  const user = await githubRead(token, '/user');
  if (user.id === OWNER_ID && user.login === OWNER) {
    const repo = await githubRead(token, '/repos/' + REPO);
    if (repo.id === REPO_ID && repo.full_name === REPO && repo.owner?.id === OWNER_ID &&
        repo.permissions?.push === true && repo.archived === false && repo.disabled !== true) return;
  }
  throw json({ error: '仅限站长本人，且须有仓库写权限。' }, 403);
}
async function revoke(env, token) {
  // Revoke only this session's token, never the user's whole app grant.
  try {
    const client = env.STUDIO_CLIENT_ID;
    const response = await github('https://api.github.com/applications/' + encodeURIComponent(client) + '/token', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Basic ' + btoa(client + ':' + env.STUDIO_CLIENT_SECRET),
      },
      body: JSON.stringify({ access_token: token }),
    });
    return response.status === 204;
  } catch {
    return false;
  }
}
async function login(env, ielts) {
  const state = base64url(random(32));
  const verifier = base64url(random(32));
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(verifier));
  const query = new URLSearchParams({
    client_id: env.STUDIO_CLIENT_ID, redirect_uri: CALLBACK, login: OWNER, state,
    code_challenge: base64url(new Uint8Array(digest)), code_challenge_method: 'S256',
  });
  return seal(redirect('https://github.com/login/oauth/authorize?' + query),
    env, FLOW, { state, verifier, ielts }, 600);
}
async function callback(request, env) {
  const params = new URL(request.url).searchParams;
  const flow = await unseal(request, env, FLOW);
  const failure = reason => setCookie(redirect(STUDIO + '?auth=' + reason), FLOW);
  const code = params.get('code');
  if (!flow || params.has('error') || !code || code.length > 512 ||
      params.getAll('code').length !== 1 || params.getAll('state').length !== 1 ||
      flow.state !== params.get('state')) return failure('failed');
  let token;
  try {
    const response = await github('https://github.com/login/oauth/access_token', {
      method: 'POST',
      body: new URLSearchParams({
        client_id: env.STUDIO_CLIENT_ID, client_secret: env.STUDIO_CLIENT_SECRET,
        redirect_uri: CALLBACK, code, code_verifier: flow.verifier,
      }),
    });
    if (!response.ok) return failure('failed');
    const data = await response.json();
    if (data.error || typeof data.access_token !== 'string' || !data.access_token) return failure('failed');
    token = data.access_token;
    await checkOwner(token);
    const seconds = Math.min(data.expires_in ?? 28800, 28800);
    if (!Number.isSafeInteger(seconds) || seconds < 1) throw Error('无效的令牌有效期。');
    // Only allow the fixed reader destination recorded before GitHub login.
    const destination = flow.ielts === true ? 'https://lib.xuchenxu2004.com/cambridge-ielts#private' : STUDIO;
    return await seal(setCookie(redirect(destination), FLOW), env, SESSION, { token }, seconds);
  } catch (error) {
    if (token) await revoke(env, token);
    return failure(error instanceof Response && error.status === 403 ? 'denied' : 'failed');
  }
}

export async function requireOwner(request, env) {
  if (!configured(request, env)) throw json({ error: '站长登录尚未启用。' }, 503);
  const session = await unseal(request, env, SESSION);
  if (!session?.token) throw json({ error: '请先登录发布台。' }, 401);
  try {
    await checkOwner(session.token);
    return session.token;
  } catch (error) {
    if (error instanceof Response) throw error;
    throw json({ error: '暂时无法确认 GitHub 权限，请稍后重试。' }, 502);
  }
}

export async function handleAuth(request, env, action) {
  if (!['session', 'login', 'callback', 'logout'].includes(action)) return null;
  if (request.method !== (action === 'logout' ? 'POST' : 'GET')) {
    return json({ error: '请求方法不支持。' }, 405);
  }
  const enabled = configured(request, env);
  if (action === 'logout') {
    if (request.headers.get('Origin') !== ORIGIN) return json({ error: '仅允许本站操作。' }, 403);
    const session = enabled && await unseal(request, env, SESSION);
    const revoked = !session?.token || await revoke(env, session.token);
    return setCookie(setCookie(json({ authenticated: false, revoked }), SESSION), FLOW);
  }
  if (action === 'session') {
    if (!enabled) return json({ configured: false, authenticated: false });
    try {
      await requireOwner(request, env);
      return json({ configured: true, authenticated: true, login: OWNER });
    } catch (error) {
      if (error.status === 502) return error;
      return setCookie(json({ configured: true, authenticated: false }), SESSION);
    }
  }
  if (!enabled) return json({ error: '站长登录尚未启用。' }, 503);
  return action === 'login' ? login(env, new URL(request.url).searchParams.get('from') === 'ielts') : callback(request, env);
}
