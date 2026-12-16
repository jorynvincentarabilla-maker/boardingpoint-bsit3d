import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listings } from "../server/data.js";

test("two users, owner checks, server restart and CRUD", async () => {
  const folder = await mkdtemp(join(tmpdir(), "bp-test-"));
  const env = {
    ...process.env,
    PORT: "0",
    DATABASE_URL: folder,
    SESSION_SECRET: randomBytes(32).toString("hex"),
  };
  let child, base;
  async function start() {
    child = spawn(process.execPath, ["server.js"], {
      env,
      stdio: ["ignore", "pipe", "inherit"],
    });
    const [message] = await once(child.stdout, "data");
    base = message.toString().trim().split(" ")[1] + "/api";
    child.stdout.resume();
  }
  async function stop() {
    const done = once(child, "exit");
    child.kill();
    await done;
  }
  async function call(method, path, status, body, cookie = "") {
    const response = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, status, method + " " + path);
    return {
      data: status === 204 ? null : await response.json(),
      cookie: response.headers.get("set-cookie")?.split(";")[0],
    };
  }
  try {
    await start();
    const a = { email: "one@example.test", password: "ExampleOnly22!" };
    const b = { ...a, email: "two@example.test" };
    assert.equal((await call("GET", "/auth/me", 200)).data, null);
    await call("POST", "/auth/register", 400, {});
    const owner = await call("POST", "/auth/register", 201, a);
    assert.equal(owner.data.passwordHash, undefined);
    await call("POST", "/auth/register", 409, {
      ...a,
      email: a.email.toUpperCase(),
    });
    const other = await call("POST", "/auth/register", 201, b);
    await call("POST", "/auth/login", 401, {
      ...a,
      password: "wrong-password",
    });
    await call("POST", "/listings", 401, listings[0]);
    await call("POST", "/listings", 400, {}, owner.cookie);
    const room = { ...listings[0], owner: other.data.id };
    const created = await call("POST", "/listings", 201, room, owner.cookie);
    assert.equal(created.data.owner, owner.data.id);
    const path = "/listings/" + created.data.id;
    await call("PUT", path, 403, room, other.cookie);
    await call("DELETE", path, 403, undefined, other.cookie);
    await call("PUT", path, 400, {}, owner.cookie);
    await call("PUT", path, 200, { ...room, monthlyRent: 4100 }, owner.cookie);
    await stop();
    const raw = await readFile(join(folder, "users.db"), "utf8");
    assert.ok(!raw.includes(a.password));
    assert.match(raw, /\$2[aby]\$12\$/);
    await start();
    const restored = await call("GET", path, 200);
    assert.equal(restored.data.monthlyRent, 4100);
    assert.equal(restored.data.owner, owner.data.id);
    assert.equal((await call("GET", "/listings", 200)).data.length, 1);
    await call("DELETE", path, 401, undefined, owner.cookie);
    const login = await call("POST", "/auth/login", 200, a);
    assert.equal(
      (await call("GET", "/auth/me", 200, undefined, login.cookie)).data.email,
      a.email,
    );
    await call("DELETE", path, 204, undefined, login.cookie);
    await call("GET", path, 404);
    await call("POST", "/auth/logout", 204, undefined, login.cookie);
    await call("POST", "/listings", 401, room, login.cookie);
  } finally {
    if (child && child.exitCode === null && !child.killed) await stop();
    await rm(folder, { recursive: true, force: true });
  }
});
