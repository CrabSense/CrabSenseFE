import assert from "node:assert/strict";

// Register after the general API handler so Playwright intercepts refresh first.
export async function mockWebSession(page, user, token = () => "synthetic") {
  await page.addInitScript(user => localStorage.setItem("user", JSON.stringify(user)), user);
  await page.route("https://api.crabsense.invalid/api/auth/web/refresh", async route => {
    const req = route.request();
    assert.equal(req.method(), "POST");
    assert.equal(req.headers()["x-crabsense-web"], "1");
    assert.deepEqual(req.postDataJSON(), {});
    await route.fulfill({json: {success: true, data: {user, accessToken: token()}}});
  });
}
