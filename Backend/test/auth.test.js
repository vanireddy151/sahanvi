const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const h = require("./helpers");
const User = require("../src/models/User");

let app;
before(async () => { app = await h.start(); });
after(() => app.stop());

test("registering never grants a role, and needs a verified email before sign-in", async () => {
  const body = { name: "Padma", email: "padma@example.com", phone: "9876543210", password: "password1", accountType: "seller", role: "admin", emailVerified: true };
  assert.equal((await app.call("POST", "/api/auth/register", { body: { ...body, password: "short" } })).status, 400);
  assert.equal((await app.call("POST", "/api/auth/register", { body })).status, 201);
  const user = await User.findOne({ email: body.email });
  assert.deepEqual([user.role, user.emailVerified], ["customer", false]);
  const login = (password) => app.call("POST", "/api/auth/login", { body: { email: body.email, password } });
  assert.equal((await login("password1")).status, 403);
  await User.updateOne({ _id: user._id }, { emailVerified: true });
  assert.equal((await login("wrong")).status, 401);
  assert.equal((await login("password1")).status, 200);
});
