import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('HTTPS login, refresh and logout use credentialed requests without JS refresh token', async () => {
  const server = await createServer({
    configFile: false, envDir: false, server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    define: { 'import.meta.env': JSON.stringify({ VITE_API_BASE_URL: 'https://api.example.org/api', VITE_APP_ENV: 'production' }) },
  });
  try {
    const storage = new Map();
    globalThis.localStorage = {
      getItem: key => storage.get(key) ?? null, setItem: (k,v) => storage.set(k,v),
      removeItem: key => storage.delete(key)
    };
    globalThis.window = { location: {pathname: '/login'} };
    const calls = [];
    globalThis.fetch = async (url, options) => {
      calls.push(url.split('/').at(-1));
      assert.ok(url.startsWith('https://api.example.org/api/auth/web/'));
      assert.equal(options.credentials, 'include');
      assert.equal(options.headers['X-CrabSense-Web'], '1');
      assert.ok(!options.body?.includes('refreshToken'));
      return Response.json({ success: true, data: { accessToken: 'session-' + calls.length,
        user: { id: '1', role: 'FarmAdministrator' } } });
    };
    const {default: auth} = await server.ssrLoadModule('/src/services/authService.js');
    await auth.login('admin','demo');
    await auth.restore();
    assert.equal(auth.getAccessToken(), 'session-2');
    assert.deepEqual([...storage.keys()], ['user']);
    await auth.logout();
    assert.equal(auth.getAccessToken(), null);
    assert.deepEqual(calls, ['login','refresh','logout']);
  } finally { await server.close(); }
});

test('only compatibility uses the pre-upgrade route on 404, never on 403', async () => {
  const server = await createServer({
    configFile: false, envDir: false, server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
    define: { 'import.meta.env': JSON.stringify({ VITE_API_BASE_URL: 'https://api.example.org/api' }) },
  });
  try {
    const {default: auth} = await server.ssrLoadModule('/src/services/authService.js');
    let status = 403;
    let nativeCalls = 0;
    const store = new Map();
    globalThis.localStorage = {setItem: (k,v) => store.set(k,v), getItem: k => store.get(k), removeItem: k => store.delete(k)};
    globalThis.fetch = async url => {
      if (url.endsWith('/web/login')) return Response.json({}, {status});
      nativeCalls++;
      return Response.json({success: true, data: {accessToken:'access',refreshToken:'refresh',
        user:{id:'a', role:'SystemAdministrator'}}});
    };
    await assert.rejects(auth.login('admin','demo'));
    assert.equal(nativeCalls,0);
    status = 404;
    await auth.login('admin','demo');
    assert.equal(nativeCalls,1);
    assert.deepEqual([...store.keys()],['user']);
  } finally {await server.close();}
});
