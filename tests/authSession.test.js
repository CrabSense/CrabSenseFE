import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import auth from '../src/services/authService.js';
import api, { refreshAccessToken } from '../src/services/api.js';

const session = (role = 'FarmAdministrator') => ({
  accessToken: 'current', refreshToken: 'original', expiresAt: '2030-01-01',
  user: { id: 'admin', role, isActive: true },
});
const success = data => Response.json({ success: true, data });
const denied = () => Response.json({ success: false }, { status: 401 });

beforeEach(() => {
  const map = new Map();
  globalThis.localStorage = {
    getItem: k => map.get(k) ?? null,
    setItem: (k,v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
  };
  auth.clearAuth();
  globalThis.window = { location: { pathname: '/login' } };
  globalThis.fetch = async () => success(session());
});

for (const role of ['FarmAdministrator', 'SystemAdministrator']) {
  test('admin login preserves password and normalizes identifier for ' + role, async () => {
    globalThis.fetch = async (_, opts) => {
      assert.deepEqual(JSON.parse(opts.body), { username: 'admin', password: ' pass ' });
      assert.equal(opts.headers.Authorization, undefined);
      return success(session(role));
    };
    await auth.login(' admin ', ' pass ');
    assert.equal(auth.getStoredUser().role, role);
    assert.equal(localStorage.getItem("accessToken"), null);
    assert.equal(localStorage.getItem("refreshToken"), null);
  });
}

test('blank credentials do not trigger network requests', async () => {
  let hits = 0;
  globalThis.fetch = async () => { hits++; return denied(); };
  await assert.rejects(auth.login('   ', 'password'));
  await assert.rejects(auth.login('admin', '   '));
  assert.equal(hits, 0);
});

test('wrong role, inactive or incomplete login never creates a session', async () => {
  for (const data of [session('FarmStaff'), session('FarmManager'),
    { ...session(), user: { ...session().user, isActive: false } },
    { ...session(), refreshToken: '' }]) {
    globalThis.fetch = async () => success(data);
    await assert.rejects(auth.login('admin', 'password'));
    assert.equal(auth.isAuthenticated(), false);
  }
});

test('refresh arriving after logout cannot restore credentials or clear a new login', async () => {
  for (const switched of [false, true]) {
    globalThis.fetch = async () => success(session());
    await auth.login('admin', 'password');
    let finish;
    globalThis.fetch = () => new Promise(resolve => { finish = resolve; });
    const oldRequest = refreshAccessToken();
    auth.clearAuth();
    if (switched) {
      globalThis.fetch = async () => success({ ...session(), accessToken: 'other', refreshToken: 'another' });
      await auth.login('second','password');
    }
    finish(success({ ...session(), accessToken: 'late' }));
    await assert.rejects(oldRequest);
    assert.equal(auth.getAccessToken(), switched ? 'other' : null);
  }
});

test('no second refresh after retry returns 401', async () => {
  await auth.login('admin','password');
  let refreshes = 0;
  globalThis.fetch = async url => {
    if (!url.endsWith('/auth/refresh')) return denied();
    refreshes++;
    return success({ ...session(), accessToken: 'renewed', refreshToken: 'rotated' });
  };
  await assert.rejects(api('/private'));
  assert.equal(refreshes, 1);
  assert.equal(auth.isAuthenticated(), false);
});

test('failed logout clears local credentials even when offline', async () => {
  await auth.login('admin','password');
  globalThis.fetch = async () => { throw new Error('offline'); };
  await assert.rejects(auth.logout());
  assert.equal(auth.isAuthenticated(), false);
  assert.equal(auth.getStoredUser(), null);
});

test('upload photo uses authenticated multipart and updates the current account', async () => {
  await auth.login('admin', 'password');
  globalThis.fetch = async (url, options) => {
    assert.ok(url.endsWith('/auth/me/avatar'));
    assert.equal(options.headers.Authorization, 'Bearer current');
    assert.equal(options.headers['Content-Type'], undefined);
    assert.equal(options.body.get("file").name, 'portrait.jpg');
    return success({ ...session().user, avatarUrl: '/api/auth/me/avatar?v=1' });
  };
  await auth.uploadAvatar(new File(['photo'], 'portrait.jpg', {type: 'image/jpeg'}));
  assert.equal(auth.getStoredUser().avatarUrl, '/api/auth/me/avatar?v=1');
});

for (const [name, request] of [
  ['read profile', () => auth.getCurrentUser()],
  ['edit profile', () => auth.updateProfile({ fullName: 'old' })],
  ['avatar', () => auth.uploadAvatar(new File(['x'], 'a.jpg'))],
  ['change password', () => auth.changePassword('old', 'new')],
  ['logout', () => auth.logout()],
]) {
  test('late ' + name + ' cannot overwrite a subsequent login', async () => {
    await auth.login('admin', 'password');
    let finish;
    globalThis.fetch = () => new Promise(resolve => { finish = resolve; });
    const pending = request();
    globalThis.fetch = async () => success({ ...session(), accessToken: 'new',
      user: { ...session().user, fullName: 'new session' } });
    await auth.login('admin', 'password');
    finish(success(session().user));
    if (name === 'logout') await pending;
    else await assert.rejects(pending, /Session changed/);
    assert.equal(auth.getStoredUser().fullName, 'new session');
    assert.equal(auth.getAccessToken(), 'new');
  });
}

test('profile response cannot replace the active account', async () => {
  await auth.login('admin', 'password');
  globalThis.fetch = async () => success({ ...session().user, id: 'other' });
  await assert.rejects(auth.getCurrentUser());
  assert.equal(auth.isAuthenticated(), false);
  assert.equal(auth.getStoredUser(), null);
});
