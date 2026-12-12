import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { crearAutenticacionGoogle } from "../../backend/src/auth/google.js";

const hash = (value) => createHash("sha256").update(value).digest("hex");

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
      cookie: `fisioclara-session=${token}`,
      ...(tab ? { "x-fisioclara-tab-id": tab } : {})
    }
  });

  assert.deepEqual(await auth.getSession(request(tabId)), activeSession);
  assert.equal(await auth.getSession(request("b".repeat(32))), null);
  assert.equal(await auth.getSession(request(null)), null);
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
    adminGoogleEmail: "titular@example.com",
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
    new URL(`https://app.example/api/auth/google?tabId=${tabId}&returnTo=%2Fagenda`)
  );
  assert.equal(startResponse.statusCode, 302);
  assert.match(startResponse.headers.Location, /accounts\.google\.com/);
  assert.equal(oauthOptions.prompt, "select_account");
  const state = oauthOptions.state;

  const callbackRequest = {
    method: "GET",
    headers: {
      cookie: `fisioclara-oauth-state=${state}`
    }
  };
  const callbackResponse = makeResponse();
  await auth.handleRequest(
    callbackRequest,
    callbackResponse,
    new URL(`https://app.example/api/auth/google/callback?state=${state}&code=authorization-code`)
  );

  assert.equal(callbackResponse.statusCode, 303);
  assert.equal(callbackResponse.headers.Location, "/agenda");
  assert.deepEqual(calls.map(([type]) => type), ["user", "tenant", "session"]);
  assert.deepEqual(calls[0][1], {
    googleSub: "independent-google-account",
    email: "otra@example.com",
    name: "Otra persona",
    bootstrapAdmin: false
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
    adminGoogleEmail: "admin@example.com",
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
    end() {}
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
    { method: "GET", headers: { cookie: `fisioclara-oauth-state=${state}` } },
    callback,
    new URL(`https://app.example/api/auth/google/callback?state=${state}&code=authorization-code`)
  );

  assert.equal(callback.statusCode, 303);
  assert.equal(callback.headers.Location, "/?auth=pending");
  assert.equal(callback.headers["Set-Cookie"].length, 2);
  assert.match(callback.headers["Set-Cookie"][0], /^fisioclara-session=;/);
});

test("Google OAuth can return to the standalone admin portal", async () => {
  const tabId = "r".repeat(32);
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
    adminGoogleEmail: "admin@example.com",
    sessionTtlSeconds: 3600
  }, {
    findOrCreateGoogleUser: async ({ bootstrapAdmin }) => ({
      id: 1,
      email: "admin@example.com",
      name: "Admin",
      status: bootstrapAdmin ? "activo" : "pendiente"
    }),
    ensureUserState: async () => {},
    createAuthSession: async () => {}
  }, oauth);
  const response = () => ({
    writeHead(statusCode, headers) {
      this.statusCode = statusCode;
      this.headers = headers;
    },
    end() {}
  });
  const start = response();
  await auth.handleRequest(
    { method: "GET", headers: {} },
    start,
    new URL(`https://app.example/api/auth/google?tabId=${tabId}&returnTo=%2Fadmin`)
  );
  const state = oauthOptions.state;
  const callback = response();
  await auth.handleRequest(
    { method: "GET", headers: { cookie: `fisioclara-oauth-state=${state}` } },
    callback,
    new URL(`https://app.example/api/auth/google/callback?state=${state}&code=authorization-code`)
  );

  assert.equal(callback.headers.Location, "/admin");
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
      headers: { cookie: `fisioclara-oauth-state=${state}` }
    },
    callbackResponse,
    new URL(`https://app.example/api/auth/google/callback?state=${state}&code=authorization-code`)
  );

  assert.equal(callbackResponse.headers.Location, "/?auth=denied");
  assert.equal(registered, false);
});
