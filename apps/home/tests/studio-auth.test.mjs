import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { handleAuth, requireOwner } from '../studio-server/auth.mjs';

const env = { STUDIO_CLIENT_ID: 'test-app', STUDIO_CLIENT_SECRET: 'test-secret' };
const origin = 'https://xuchenxu2004.com';
const studio = origin + '/studio/';
const api = studio + 'api/';
const token = 'temporary-test-access';
const user = { id: 182714139, login: 'xuchenxu2004' };
const repo = {
  id: 1145274650, full_name: 'xuchenxu2004/MyPersonalBlog',
  owner: user, permissions: { push: true }, archived: false,
};
function request(path, cookie = '', method = 'GET') {
  return new Request(api + path, { method, headers: { cookie, origin } });
}
function mockGitHub(t) {
  const state = { user, repo, calls: [], revoked: false };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    state.calls.push({ url, ...options });
    if (url === 'https://github.com/login/oauth/access_token') {
      return Response.json({ access_token: token, expires_in: 900, refresh_token: 'never-use-this' });
    }
    if (url === 'https://api.github.com/applications/test-app/token') {
      if (state.offline) throw Error('Sensitive API information');
      state.revoked = true;
      return new Response(null, { status: 204 });
    }
    if (state.offline) throw Error('Sensitive API information');
    if (options.headers.Authorization === 'Bearer ' + token && !state.revoked) {
      if (url === 'https://api.github.com/user') return Response.json(state.user);
      if (url === 'https://api.github.com/repos/' + repo.full_name) return Response.json(state.repo);
    }
    return new Response(null, { status: 401 });
  });
  return state;
}
async function start() {
  const response = await handleAuth(request('login?next=https://example.com/'), env, 'login');
  const location = new URL(response.headers.get('location'));
  const flow = response.headers.get('set-cookie');
  assert.equal(response.status, 303);
  assert.equal(location.origin + location.pathname, 'https://github.com/login/oauth/authorize');
  assert.equal(location.searchParams.get('redirect_uri'), api + 'callback');
  assert.equal(location.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(location.searchParams.get('scope'), null);
  assert.match(flow, /^__Host-xu-flow=.+; Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=600$/);
  assert.doesNotMatch(location.href, /test-secret|example\.com/);
  return { cookie: flow.split(';')[0], state: location.searchParams.get('state'),
    challenge: location.searchParams.get('code_challenge') };
}
function finish({ cookie, state }) {
  return handleAuth(request('callback?code=xyz&state=' + state, cookie), env, 'callback');
}
async function active() {
  const flow = await start();
  const result = await finish(flow);
  assert.equal(result.headers.get('location'), studio);
  assert.match(result.headers.get('cache-control'), /no-store/);
  const cookies = result.headers.getSetCookie();
  assert.match(cookies[0], /__Host-xu-flow=;.*Max-Age=0/);
  assert.match(cookies[1], /^__Host-xu-studio=.+; Path=\/; HttpOnly; Secure; SameSite=Strict; Max-Age=900$/);
  assert.doesNotMatch(cookies.join(' '), /temporary-test-access|test-secret|never-use-this/);
  return { cookie: cookies[1].split(';')[0], flow };
}
const rejects = status => error => error instanceof Response && error.status === status;

test('disabled without secrets or on other hosts, content requests fail closed', async t => {
  const github = mockGitHub(t);
  const preview = new Request('https://preview.pages.dev/studio/api/session');
  for (const [req, settings] of [[request('session'), {}], [preview, env]]) {
    const session = await handleAuth(req, settings, 'session');
    assert.deepEqual(await session.json(), { configured: false, authenticated: false });
    await assert.rejects(requireOwner(req, settings), rejects(503));
    assert.equal((await handleAuth(req, settings, 'login')).status, 503);
  }
  assert.equal(await handleAuth(request('publish'), env, 'publish'), null);
  assert.equal((await handleAuth(request('logout'), env, 'logout')).status, 405);
  await assert.rejects(requireOwner(request('publish'), env), rejects(401));
  assert.equal(github.calls.length, 0);
});

test('login binds the OAuth challenge to the browser and rejects expired or mismatched state', async t => {
  const github = mockGitHub(t);
  const flow = await start();
  const other = await start();
  for (const input of [{ cookie: '', state: flow.state }, { ...flow, state: other.state },
    { ...flow, state: flow.state + '&state=' + flow.state }]) {
    const redirect = await finish(input);
    assert.equal(redirect.headers.get('location'), studio + '?auth=failed');
  }
  const future = Date.now() + 601000;
  t.mock.method(Date, 'now', () => future);
  assert.equal((await finish(flow)).headers.get('location'), studio + '?auth=failed');
  assert.equal(github.calls.length, 0);
});

test('PKCE, private session, rotation, expiry and live repository checks', async t => {
  const github = mockGitHub(t);
  const { cookie, flow } = await active();
  const exchange = github.calls[0];
  assert.equal(exchange.method, 'POST');
  assert.equal(exchange.body.get('client_secret'), env.STUDIO_CLIENT_SECRET);
  assert.equal(exchange.body.get('redirect_uri'), api + 'callback');
  const verifier = exchange.body.get('code_verifier');
  assert.equal(createHash('sha256').update(verifier).digest('base64url'), flow.challenge);
  assert.ok(github.calls.every(call => call.redirect === 'error'));
  const req = request('session', cookie);
  const session = await handleAuth(req, env, 'session');
  assert.deepEqual(await session.json(), { authenticated: true, configured: true, login: user.login });
  assert.equal(await requireOwner(req, env), token);
  await assert.rejects(requireOwner(req, { ...env, STUDIO_CLIENT_SECRET: 'changed' }), rejects(401));
  await assert.rejects(requireOwner(request('session', cookie + '; ' + cookie), env), rejects(401));
  await assert.rejects(requireOwner(request('session', cookie.slice(0, -4) + '!!!!'), env), rejects(401));
  github.repo = { ...repo, permissions: { push: false } };
  await assert.rejects(requireOwner(req, env), rejects(403));
  github.offline = true;
  const unavailable = await handleAuth(req, env, 'session');
  assert.equal(unavailable.status, 502);
  assert.doesNotMatch(await unavailable.text(), /Sensitive|temporary-test-access|test-secret/);
  const future = Date.now() + 901000;
  t.mock.method(Date, 'now', () => future);
  await assert.rejects(requireOwner(req, env), rejects(401));
});

test('wrong owner or replacement repository is refused and the new token revoked', async t => {
  const github = mockGitHub(t);
  for (const [account, repository] of [[{ ...user, id: 1 }, repo], [user, { ...repo, id: 1 }],
    [user, { ...repo, archived: true }], [user, { ...repo, permissions: {} }]]) {
    Object.assign(github, { user: account, repo: repository, revoked: false });
    const result = await finish(await start());
    assert.equal(result.headers.get('location'), studio + '?auth=denied');
    assert.doesNotMatch(result.headers.get('set-cookie'), /__Host-xu-studio/);
    assert.ok(github.revoked);
  }
});

test('logout rejects cross-origin requests and revokes only the active token', async t => {
  const github = mockGitHub(t);
  const { cookie } = await active();
  const foreign = new Request(api + 'logout', { method: 'POST', headers: { origin: 'https://example.com', cookie } });
  assert.equal((await handleAuth(foreign, env, 'logout')).status, 403);
  assert.equal(github.revoked, false);
  const result = await handleAuth(request('logout', cookie, 'POST'), env, 'logout');
  assert.deepEqual(await result.json(), { authenticated: false, revoked: true });
  const last = github.calls.at(-1);
  assert.equal(last.method, 'DELETE');
  assert.equal(last.url, 'https://api.github.com/applications/test-app/token');
  assert.deepEqual(JSON.parse(last.body), { access_token: token });
  assert.equal(result.headers.getSetCookie().filter(c => c.endsWith('Max-Age=0')).length, 2);
  await assert.rejects(requireOwner(request('session', cookie), env), rejects(401));
});

test('logout still clears both cookies if GitHub cannot revoke the token', async t => {
  const github = mockGitHub(t);
  const { cookie } = await active();
  github.offline = true;
  const result = await handleAuth(request('logout', cookie, 'POST'), env, 'logout');
  assert.deepEqual(await result.json(), { authenticated: false, revoked: false });
  assert.equal(result.headers.getSetCookie().filter(c => c.endsWith('Max-Age=0')).length, 2);
});

test('private IELTS returns only a selected volume to the authenticated production library', async t => {
  const { onRequest } = await import('../functions/studio/api/[action].js');
  const github = mockGitHub(t);
  const library = 'https://lib.xuchenxu2004.com';
  const login = await handleAuth(request('login?from=ielts&next=https://example.com/'), env, 'login');
  const result = await finish({cookie:login.headers.get('set-cookie').split(';')[0],
    state:new URL(login.headers.get('location')).searchParams.get('state')});
  assert.equal(result.headers.get('location'),library + '/cambridge-ielts#private');
  const cookie = result.headers.getSetCookie().find(s => s.startsWith('__Host-xu-studio=')).split(';')[0];
  const settings = {...env};
  const read = (query = '', session = cookie, origin = library, method = 'GET', action = 'ielts') =>
    onRequest({request:new Request(api + action + query, {method,headers:{cookie:session,origin,
      'Sec-Fetch-Site':'same-site'}}),env:settings,params:{action}});
  assert.equal((await read('?book=4','')).status,401);
  assert.equal((await read('',cookie,'https://example.com')).headers.has('Access-Control-Allow-Origin'),false);
  assert.equal((await read('',cookie,library,'POST')).status,403);
  assert.equal((await read('',cookie,library,'GET','catalog')).status,403);
  assert.equal((await read('?book=22')).status,400);
  assert.equal((await read('?book=4')).status,503);
  assert.deepEqual(await (await read()).json(),{authenticated:true});
  for(let b = 4; b <= 21; b++){
    const guide = [18,19].includes(b);
    const ids = Array.from({length:guide ? 18 : 17}, (_,i) => ('book-'+b+'-item-'+i).padEnd(33,'x'));
    const key = 'IELTS_DRIVE_' + (1 + Math.floor((b-4)/6));
    settings[key] = [settings[key],ids.join('.')].filter(Boolean).join(':');
    const res = await read('?book='+b);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'),library);
    assert.equal(res.headers.get('Access-Control-Allow-Credentials'),'true');
    assert.match(res.headers.get('Cache-Control'),/no-store/);
    assert.deepEqual(await res.json(),{book:String(b),pdf:ids[0],guide:guide?ids[1]:null,parts:ids.slice(-16)});
  }
  github.user = {...user,id:1};
  assert.equal((await read('?book=19')).status,403);
  github.user = user;
  github.revoked = true;
  assert.equal((await read('?book=19')).status,401);
});
