import assert from "node:assert/strict";
import { afterEach, before, test } from "node:test";
import type { Role } from "../../../types/common.types";

let store: typeof import("../../store").store;
let persistor: typeof import("../../store").persistor;
let baseApi: typeof import("../baseApi").baseApi;
let authApi: typeof import("../../features/auth/authApi").authApi;
let userApi: typeof import("../../features/user/userApi").userApi;
let login: typeof import("../../features/auth/authSlice").login;
let logout: typeof import("../../features/auth/authSlice").logout;

const tokens = (role: Role = "STUDENT", accessToken = "fresh-access") => ({
  accessToken,
  refreshToken: "test-refresh",
  expiresIn: 900,
  user: { id: `test-${role}`, email: "test@example.com", name: "Test User", role },
});
const response = (data: unknown, status = 200, message = "") =>
  Response.json({ success: status < 400, statusCode: status, message, data }, { status });

before(async () => {
  // Requests are intercepted below; no backend or real credentials are used.
  process.env.NEXT_PUBLIC_BASE_URL ??= "http://127.0.0.1:5059";
  ({ store, persistor } = await import("../../store"));
  ({ baseApi } = await import("../baseApi"));
  ({ authApi } = await import("../../features/auth/authApi"));
  ({ userApi } = await import("../../features/user/userApi"));
  ({ login, logout } = await import("../../features/auth/authSlice"));
});

afterEach(() => {
  store.dispatch(logout());
});

test("server imports use no browser persistence", () => {
  assert.equal(typeof window, "undefined");
  assert.equal(persistor, null);
  assert.equal(store.getState().auth.accessToken, null);
});

for (const role of ["STUDENT", "MENTOR", "ADMIN"] as const) {
  test(`${role} login preserves the wire body and keeps the returned identity`, async (context) => {
    context.mock.method(globalThis, "fetch", async (input: Request) => {
      assert.equal(new URL(input.url).pathname, "/api/v1/auth/login");
      assert.equal(input.credentials, "include");
      assert.deepEqual(await input.json(), { email: "test@example.com", password: "Test123" });
      return response(tokens(role), 200, "Login successful");
    });
    await store
      .dispatch(
        authApi.endpoints.login.initiate({
          email: "test@example.com",
          password: "Test123",
          expectedRole: role,
        }),
      )
      .unwrap();
    assert.equal(store.getState().auth.user?.role, role);
    assert.equal(store.getState().auth.accessToken, "fresh-access");
  });
}

test("a mismatched login role cleans up the cookie and remains signed out", async (context) => {
  const paths: string[] = [];
  context.mock.method(globalThis, "fetch", async (input: Request) => {
    const path = new URL(input.url).pathname;
    paths.push(path);
    if (path.endsWith("/login")) return response(tokens("ADMIN"), 200, "Login successful");
    assert.equal(input.headers.get("authorization"), "Bearer fresh-access");
    return response(null);
  });
  await assert.rejects(
    store
      .dispatch(
        authApi.endpoints.login.initiate({
          email: "test@example.com",
          password: "Test123",
          expectedRole: "STUDENT",
        }),
      )
      .unwrap(),
  );
  assert.deepEqual(paths, ["/api/v1/auth/login", "/api/v1/auth/logout"]);
  assert.equal(store.getState().auth.user, null);
});

test("concurrent protected 401s share one refresh and retry with the new bearer", async (context) => {
  store.dispatch(login(tokens("STUDENT", "expired-access")));
  let refreshes = 0;
  const attempts = new Map<string, number>();
  context.mock.method(globalThis, "fetch", async (input: Request) => {
    const path = new URL(input.url).pathname;
    assert.equal(input.credentials, "include");
    if (path.endsWith("/refresh-token")) {
      refreshes++;
      assert.deepEqual(await input.json(), { refreshToken: "test-refresh" });
      assert.equal(input.headers.has("authorization"), false);
      return response(tokens());
    }
    attempts.set(path, (attempts.get(path) ?? 0) + 1);
    if (input.headers.get("authorization") === "Bearer expired-access")
      return response(null, 401, "Token expired");
    assert.equal(input.headers.get("authorization"), "Bearer fresh-access");
    return response({ id: "test-STUDENT", role: "STUDENT", isActive: true });
  });
  const session = store.dispatch(authApi.endpoints.getSession.initiate());
  const profile = store.dispatch(userApi.endpoints.getOwnProfile.initiate());
  await Promise.all([session.unwrap(), profile.unwrap()]);
  assert.equal(refreshes, 1);
  assert.equal(attempts.get("/api/v1/auth/session"), 2);
  assert.equal(attempts.get("/api/v1/users/profile"), 2);
  assert.equal(store.getState().auth.accessToken, "fresh-access");
  session.unsubscribe();
  profile.unsubscribe();
});

test("logout clears identity and account query caches", async (context) => {
  store.dispatch(login(tokens()));
  context.mock.method(globalThis, "fetch", async (input: Request) => {
    assert.equal(input.headers.get("authorization"), "Bearer fresh-access");
    return response(
      new URL(input.url).pathname.endsWith("/session") ? { id: "test-STUDENT" } : null,
    );
  });
  const session = store.dispatch(authApi.endpoints.getSession.initiate());
  await session.unwrap();
  assert.ok(Object.keys(store.getState().baseApi.queries).length);
  await store.dispatch(authApi.endpoints.logout.initiate()).unwrap();
  assert.equal(store.getState().auth.user, null);
  assert.deepEqual(store.getState().baseApi.queries, {});
  session.unsubscribe();
});

test("late refresh responses cannot restore a signed-out session", async (context) => {
  store.dispatch(login(tokens("STUDENT", "expired-access")));
  let complete: (result: Response) => void = () => {};
  let started: () => void = () => {};
  const requested = new Promise<void>((resolve) => {
    started = resolve;
  });
  context.mock.method(
    globalThis,
    "fetch",
    () =>
      new Promise<Response>((resolve) => {
        complete = resolve;
        started();
      }),
  );
  const operation = store.dispatch(authApi.endpoints.refreshToken.initiate());
  const outcome = operation.unwrap().catch((error: unknown) => error);
  await requested;
  store.dispatch(logout());
  complete(response(tokens()));
  await outcome;
  assert.equal(store.getState().auth.user, null);
  assert.equal(store.getState().auth.accessToken, null);
  assert.deepEqual(store.getState()[baseApi.reducerPath].queries, {});
});
