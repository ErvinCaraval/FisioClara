import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { crearAutenticacionGoogle } from "../../backend/src/auth/google.js";

const hash = (value) => createHash("sha256").update(value).digest("hex");
const sessionCookie = (tabId, token) => `fisioclara-session-${hash(tabId)}=${token}`;
const stateCookie = (tabId, state) => `fisioclara-oauth-state-${hash(tabId)}=${state}`;

test("Google app sessions are bound to the requesting tab identifier", async () => {
  const token = "session-" + "x".repeat(48);
  const tabId = "a".repeat(32);
  const activeSession = {
    csrfToken: "c".repeat(43),
    userId: 1,
    email: "titular@example.com",
    name: "Titular"
  };
  const auth = crearAutenticacionGoogle({
    authRequired: true,
    secureCookies: false,
    allowedGoogleEmail: "titular@example.com",
    googleClientId: "",
    googleClientSecret: "",
    googleRedirectUri: ""
  }, {
    getAuthSession: async (tokenHash, tabIdHash) =>
      tokenHash === hash(token) && tabIdHash === hash(tabId) ? activeSession : null,
    deleteAuthSession: async () => {}
  });

  const request = (tab) => ({
    headers: {
      cookie: tab ? sessionCookie(tab, token) : `fisioclara-session=${token}`,
      ...(tab ? { "x-fisioclara-tab-id": tab } : {})
    }
  });

  assert.deepEqual(await auth.getSession(request(tabId)), activeSession);
  assert.equal(await auth.getSession(request("b".repeat(32))), null);
  assert.equal(await auth.getSession(request(null)), null);
});

test("different tabs select their own session cookie even when the browser sends both", async () => {
  const tabA = "a".repeat(32);
  const tabB = "b".repeat(32);
  const tokenA = `session-a-${"x".repeat(48)}`;
  const tokenB = `session-b-${"y".repeat(48)}`;
  const sesiones = new Map([
    [`${hash(tokenA)}:${hash(tabA)}`, { userId: 1, email: "a@example.com" }],
    [`${hash(tokenB)}:${hash(tabB)}`, { userId: 2, email: "b@example.com" }]
  ]);
  const auth = crearAutenticacionGoogle({
    authRequired: true,
    secureCookies: false,
    googleClientId: "",
    googleClientSecret: "",
    googleRedirectUri: ""
  }, {
    getAuthSession: async (tokenHash, tabIdHash) => sesiones.get(`${tokenHash}:${tabIdHash}`) || null
  });
  const cookie = `${sessionCookie(tabA, tokenA)}; ${sessionCookie(tabB, tokenB)}`;

  assert.equal((await auth.getSession({
    headers: { cookie, "x-fisioclara-tab-id": tabA }
  })).userId, 1);
  assert.equal((await auth.getSession({
    headers: { cookie, "x-fisioclara-tab-id": tabB }
  })).userId, 2);
  assert.equal(await auth.getSession({
    headers: { cookie: sessionCookie(tabA, tokenA), "x-fisioclara-tab-id": tabB }
  }), null);
});

test("Google OAuth rejects invalid state and handles provider cancellation without exchanging a code", async () => {
  let oauthOptions;
  const tabId = "a".repeat(32);
  let tokenExchangeAttempts = 0;
  const oauth = {
    async generateCodeVerifierAsync() {
      return { codeVerifier: "verifier", codeChallenge: "challenge" };
    },
    generateAuthUrl(options) {
      oauthOptions = options;
      return `https://accounts.google.com/o/oauth2/v2/auth?state=${options.state}`;
    },
    async getToken() {
      tokenExchangeAttempts += 1;
      throw new Error("No authorization code should be exchanged");
    }
  };
  const auth = crearAutenticacionGoogle({
    authRequired: true,
    secureCookies: false,
    googleClientId: "google-client-id",
    googleClientSecret: "google-client-secret",
    googleRedirectUri: "https://app.example/api/auth/google/callback"
  }, {}, oauth);
  const makeResponse = () => ({
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end() {}
  });
  const startLogin = async () => {
    const response = makeResponse();
    await auth.handleRequest(
      { method: "GET", headers: {} },
      response,
      new URL(`https://app.example/api/auth/google?tabId=${tabId}`)
    );
    return oauthOptions.state;
  };
  const invalidState = await startLogin();
  const invalidStateResponse = makeResponse();
  await auth.handleRequest(
    { method: "GET", headers: { cookie: stateCookie(tabId, invalidState) } },
    invalidStateResponse,
    new URL("https://app.example/api/auth/google/callback?state=tampered&code=authorization-code")
  );
  assert.equal(invalidStateResponse.headers.Location, "/resumen?auth=error");

  const cancelledState = await startLogin();
  const cancelledResponse = makeResponse();
  await auth.handleRequest(
    { method: "GET", headers: { cookie: stateCookie(tabId, cancelledState) } },
    cancelledResponse,
    new URL(`https://app.example/api/auth/google/callback?state=${cancelledState}&error=access_denied`)
  );
  assert.equal(cancelledResponse.headers.Location, "/resumen?auth=cancelled");
  assert.equal(tokenExchangeAttempts, 0);
});

test("Google sign-in provisions a separate tenant for any verified account", async () => {
  const tabId = "a".repeat(32);
  let oauthOptions;
  const calls = [];
  const oauth = {
    async generateCodeVerifierAsync() {
      return { codeVerifier: "verifier", codeChallenge: "challenge" };
    },
    generateAuthUrl(options) {
      oauthOptions = options;
      return `https://accounts.google.com/o/oauth2/v2/auth?state=${options.state}`;
    },
    async getToken() {
      return { tokens: { id_token: "verified-id-token" } };
    },
    async verifyIdToken() {
      return {
        getPayload: () => ({
          sub: "independent-google-account",
          email: "otra@example.com",
          email_verified: true,
          iss: "https://accounts.google.com",
          nonce: oauthOptions.nonce,
          name: "Otra persona"
        })
      };
    }
  };
  const auth = crearAutenticacionGoogle({
    authRequired: true,
    secureCookies: false,
    googleClientId: "google-client-id",
    googleClientSecret: "google-client-secret",
    googleRedirectUri: "https://app.example/api/auth/google/callback",
    initialAdminEmail: "admin@example.com",
    sessionTtlSeconds: 3600
  }, {
    findOrCreateGoogleUser: async (identity) => {
      calls.push(["user", identity]);
      return { id: 2, email: identity.email, name: identity.name, status: "activo" };
    },
    ensureUserState: async (userId) => calls.push(["tenant", userId]),
    createAuthSession: async (session) => calls.push(["session", session])
  }, oauth);
  const makeResponse = () => ({
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body = "") {
      this.body = body;
    }
  });
  const startResponse = makeResponse();
  await auth.handleRequest(
    { method: "GET", headers: {} },
    startResponse,
    new URL(`https://app.example/api/auth/google?tabId=${tabId}&returnTo=%2F`)
  );
  assert.equal(startResponse.statusCode, 302);
  assert.match(startResponse.headers.Location, /accounts\.google\.com/);
  assert.equal(oauthOptions.prompt, "select_account");
  const state = oauthOptions.state;

  const callbackRequest = {
    method: "GET",
    headers: {
      cookie: stateCookie(tabId, state)
    }
  };
  const callbackResponse = makeResponse();
  await auth.handleRequest(
    callbackRequest,
    callbackResponse,
    new URL(`https://app.example/api/auth/google/callback?state=${state}&code=authorization-code`)
  );

  assert.equal(callbackResponse.statusCode, 303);
  assert.equal(callbackResponse.headers.Location, "/resumen");
  assert.match(callbackResponse.headers["Set-Cookie"][0], new RegExp(`^fisioclara-session-${hash(tabId)}=`));
  assert.match(callbackResponse.headers["Set-Cookie"][1], new RegExp(`^fisioclara-oauth-state-${hash(tabId)}=;`));
  assert.deepEqual(calls.map(([type]) => type), ["user", "tenant", "session"]);
  assert.deepEqual(calls[0][1], {
    googleSub: "independent-google-account",
    email: "otra@example.com",
    name: "Otra persona",
    initialAdminEmail: "admin@example.com"
  });
  assert.equal(calls[1][1], 2);
  assert.equal(calls[2][1].userId, 2);
  assert.equal(calls[2][1].tabIdHash, hash(tabId));
});

test("Google sign-in leaves unapproved accounts pending without creating a tenant or session", async () => {
  const tabId = "p".repeat(32);
  let oauthOptions;
  const oauth = {
    async generateCodeVerifierAsync() {
      return { codeVerifier: "verifier", codeChallenge: "challenge" };
    },
    generateAuthUrl(options) {
      oauthOptions = options;
      return `https://accounts.google.com/o/oauth2/v2/auth?state=${options.state}`;
    },
    async getToken() {
      return { tokens: { id_token: "pending-id-token" } };
    },
    async verifyIdToken() {
      return {
        getPayload: () => ({
          sub: "pending-google-account",
          email: "pending@example.com",
          email_verified: true,
          iss: "https://accounts.google.com",
          nonce: oauthOptions.nonce,
          name: "Pending User"
        })
      };
    }
  };
  const auth = crearAutenticacionGoogle({
    authRequired: true,
    secureCookies: false,
    googleClientId: "google-client-id",
    googleClientSecret: "google-client-secret",
    googleRedirectUri: "https://app.example/api/auth/google/callback",
    sessionTtlSeconds: 3600
  }, {
    findOrCreateGoogleUser: async (identity) => ({
      id: 2,
      email: identity.email,
      name: identity.name,
      status: "pendiente"
    }),
    ensureUserState: async () => assert.fail("pending users must not provision tenant schemas"),
    createAuthSession: async () => assert.fail("pending users must not receive sessions")
  }, oauth);
  const response = () => ({
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body = "") {
      this.body = body;
    }
  });
  const start = response();
  await auth.handleRequest(
    { method: "GET", headers: {} },
    start,
    new URL(`https://app.example/api/auth/google?tabId=${tabId}`)
  );
  const state = oauthOptions.state;
  const callback = response();
  await auth.handleRequest(
    { method: "GET", headers: { cookie: stateCookie(tabId, state) } },
    callback,
    new URL(`https://app.example/api/auth/google/callback?state=${state}&code=authorization-code`)
  );

  assert.equal(callback.statusCode, 303);
  assert.equal(callback.headers.Location, "/resumen?auth=pending");
  assert.equal(callback.headers["Set-Cookie"].length, 2);
  assert.match(callback.headers["Set-Cookie"][0], new RegExp(`^fisioclara-session-${hash(tabId)}=;`));
});

test("the one-time admin setup link is validated before OAuth and consumed after verified sign-in", async () => {
  const tabId = "r".repeat(32);
  const setupToken = "s".repeat(43);
  let oauthOptions;
  const calls = [];
  const oauth = {
    async generateCodeVerifierAsync() {
      return { codeVerifier: "verifier", codeChallenge: "challenge" };
    },
    generateAuthUrl(options) {
      oauthOptions = options;
      return `https://accounts.google.com/o/oauth2/v2/auth?state=${options.state}`;
    },
    async getToken() {
      return { tokens: { id_token: "admin-id-token" } };
    },
    async verifyIdToken() {
      return {
        getPayload: () => ({
          sub: "admin-google-sub",
          email: "admin@example.com",
          email_verified: true,
          iss: "https://accounts.google.com",
          nonce: oauthOptions.nonce,
          name: "Admin"
        })
      };
    }
  };
  const auth = crearAutenticacionGoogle({
    authRequired: true,
    secureCookies: false,
    googleClientId: "google-client-id",
    googleClientSecret: "google-client-secret",
    googleRedirectUri: "https://app.example/api/auth/google/callback",
    sessionTtlSeconds: 3600,
    maxBodyBytes: 4096
  }, {
    validateInitialAdminSetupLink: async (tokenHash) => {
      calls.push(["validate", tokenHash]);
      return tokenHash === hash(setupToken);
    },
    findOrCreateGoogleUser: async (identity) => {
      calls.push(["user", identity]);
      return { id: 1, email: "admin@example.com", name: "Admin", status: "activo", role: "admin" };
    },
    ensureUserState: async (userId) => calls.push(["tenant", userId]),
    createAuthSession: async (session) => calls.push(["session", session])
  }, oauth);
  const response = () => ({
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body = "") {
      this.body = body;
    }
  });
  const start = response();
  await auth.handleRequest(
    {
      method: "POST",
      headers: { origin: "https://app.example" },
      async *[Symbol.asyncIterator]() {
        yield Buffer.from(JSON.stringify({
          tabId,
          returnTo: "/admin",
          setupToken
        }));
      }
    },
    start,
    new URL("https://app.example/api/auth/google")
  );
  assert.equal(start.statusCode, 200);
  assert.equal(calls[0][0], "validate");
  assert.equal(JSON.stringify(start.body).includes(setupToken), false);
  const state = oauthOptions.state;
  const callback = response();
  await auth.handleRequest(
    { method: "GET", headers: { cookie: stateCookie(tabId, state) } },
    callback,
    new URL(`https://app.example/api/auth/google/callback?state=${state}&code=authorization-code`)
  );

  assert.deepEqual(calls[1], ["user", {
    googleSub: "admin-google-sub",
    email: "admin@example.com",
    name: "Admin",
    adminSetupTokenHash: hash(setupToken)
  }]);
  assert.equal(callback.headers.Location, "/admin");
  assert.deepEqual(calls.map(([type]) => type), ["validate", "user", "tenant", "session"]);
});

test("admin setup initiation rejects requests from another origin", async () => {
  const auth = crearAutenticacionGoogle({
    authRequired: true,
    secureCookies: true,
    googleClientId: "google-client-id",
    googleClientSecret: "google-client-secret",
    googleRedirectUri: "https://app.example/api/auth/google/callback",
    maxBodyBytes: 4096
  }, {
    validateInitialAdminSetupLink: async () => assert.fail("cross-origin requests must be rejected first")
  }, {});
  const res = {
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end(body = "") {
      this.body = body;
    }
  };
  await auth.handleRequest(
    {
      method: "POST",
      headers: { origin: "https://attacker.example" },
      async *[Symbol.asyncIterator]() {
        yield Buffer.from(JSON.stringify({
          tabId: "t".repeat(32),
          returnTo: "/admin",
          setupToken: "s".repeat(43)
        }));
      }
    },
    res,
    new URL("https://app.example/api/auth/google")
  );

  assert.equal(res.statusCode, 403);
});

test("Google sign-in does not register identities with an unverified email", async () => {
  const tabId = "z".repeat(32);
  let oauthOptions;
  let registered = false;
  const oauth = {
    async generateCodeVerifierAsync() {
      return { codeVerifier: "verifier", codeChallenge: "challenge" };
    },
    generateAuthUrl(options) {
      oauthOptions = options;
      return `https://accounts.google.com/o/oauth2/v2/auth?state=${options.state}`;
    },
    async getToken() {
      return { tokens: { id_token: "unverified-id-token" } };
    },
    async verifyIdToken() {
      return {
        getPayload: () => ({
          sub: "unverified-google-account",
          email: "unverified@example.com",
          email_verified: false,
          iss: "https://accounts.google.com",
          nonce: oauthOptions.nonce
        })
      };
    }
  };
  const auth = crearAutenticacionGoogle({
    authRequired: true,
    secureCookies: false,
    googleClientId: "google-client-id",
    googleClientSecret: "google-client-secret",
    googleRedirectUri: "https://app.example/api/auth/google/callback",
    sessionTtlSeconds: 3600
  }, {
    findOrCreateGoogleUser: async () => {
      registered = true;
    }
  }, oauth);
  const makeResponse = () => ({
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end() {}
  });
  const startResponse = makeResponse();
  await auth.handleRequest(
    { method: "GET", headers: {} },
    startResponse,
    new URL(`https://app.example/api/auth/google?tabId=${tabId}`)
  );
  const state = oauthOptions.state;
  const callbackResponse = makeResponse();
  await auth.handleRequest(
    {
      method: "GET",
      headers: { cookie: stateCookie(tabId, state) }
    },
    callbackResponse,
    new URL(`https://app.example/api/auth/google/callback?state=${state}&code=authorization-code`)
  );

  assert.equal(callbackResponse.headers.Location, "/resumen?auth=denied");
  assert.equal(registered, false);
});

test("Google OAuth state works across separate serverless instances using encrypted stateless state", async () => {
  const tabId = "s".repeat(32);
  let oauthOptions;
  let sessionCreated = null;
  const oauth = {
    async generateCodeVerifierAsync() {
      return { codeVerifier: "serverless-pkce-verifier", codeChallenge: "challenge" };
    },
    generateAuthUrl(options) {
      oauthOptions = options;
      return `https://accounts.google.com/o/oauth2/v2/auth?state=${options.state}`;
    },
    async getToken({ codeVerifier }) {
      assert.equal(codeVerifier, "serverless-pkce-verifier");
      return { tokens: { id_token: "id-token" } };
    },
    async verifyIdToken() {
      return {
        getPayload: () => ({
          sub: "serverless-user",
          email: "serverless@example.com",
          email_verified: true,
          iss: "https://accounts.google.com",
          nonce: oauthOptions.nonce,
          name: "Serverless User"
        })
      };
    }
  };
  const sharedConfig = {
    authRequired: true,
    secureCookies: false,
    googleClientId: "google-client-id",
    googleClientSecret: "google-client-secret",
    googleRedirectUri: "https://app.example/api/auth/google/callback",
    sessionTtlSeconds: 3600
  };
  const dbStub = {
    findOrCreateGoogleUser: async (identity) => ({
      id: 3,
      email: identity.email,
      name: identity.name,
      status: "activo"
    }),
    ensureUserState: async () => {},
    createAuthSession: async (session) => {
      sessionCreated = session;
    }
  };
  const makeResponse = () => ({
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end() {}
  });

  const authInstanceA = crearAutenticacionGoogle(sharedConfig, dbStub, oauth);
  const startResponse = makeResponse();
  await authInstanceA.handleRequest(
    { method: "GET", headers: {} },
    startResponse,
    new URL(`https://app.example/api/auth/google?tabId=${tabId}&returnTo=%2Fdinero`)
  );

  const authInstanceB = crearAutenticacionGoogle(sharedConfig, dbStub, oauth);
  const callbackResponse = makeResponse();
  await authInstanceB.handleRequest(
    {
      method: "GET",
      headers: { cookie: stateCookie(tabId, oauthOptions.state) }
    },
    callbackResponse,
    new URL(`https://app.example/api/auth/google/callback?state=${oauthOptions.state}&code=code-123`)
  );

  assert.equal(callbackResponse.statusCode, 303);
  assert.equal(callbackResponse.headers.Location, "/dinero");
  assert.equal(sessionCreated.userId, 3);
  assert.equal(sessionCreated.tabIdHash, hash(tabId));
});
