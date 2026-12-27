import test from "node:test";
import assert from "node:assert/strict";
import {
  GOOGLE_CALENDAR_SCOPES,
  calendarStateCookieName,
  crearSolicitudAutorizacionCalendar,
  cifrarRefreshToken,
  descifrarEstadoCalendar,
  descifrarRefreshToken,
  intercambiarCodigoCalendar
} from "../../backend/src/calendar/google-oauth.js";
import { procesarColaGoogleCalendar } from "../../backend/src/calendar/google-calendar-sync.js";

const config = {
  googleClientId: "client-id",
  googleClientSecret: "a-secure-test-client-secret",
  googleCalendarRedirectUri: "https://app.example.test/api/calendar/google/callback",
  calendarTokenEncryptionKey: Buffer.alloc(32, 7).toString("base64")
};
const tabId = "a".repeat(32);

test("Google Calendar OAuth state is encrypted, bound to a tab, and expires", async () => {
  let authorizationOptions;
  const oauthClientFactory = () => ({
    async generateCodeVerifierAsync() {
      return { codeVerifier: "verifier-value", codeChallenge: "challenge-value" };
    },
    generateAuthUrl(options) {
      authorizationOptions = options;
      return "https://accounts.google.com/o/oauth2/v2/auth";
    }
  });

  const authorization = await crearSolicitudAutorizacionCalendar(
    config,
    { userId: 42, tabId, returnTo: "/agenda" },
    oauthClientFactory
  );
  const payload = descifrarEstadoCalendar(
    authorization.state,
    config.googleClientSecret
  );

  assert.equal(authorization.authorizationUrl, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(payload.userId, 42);
  assert.equal(payload.tabId, tabId);
  assert.equal(payload.returnTo, "/agenda");
  assert.equal(payload.codeVerifier, "verifier-value");
  assert.ok(authorizationOptions.scope.includes(GOOGLE_CALENDAR_SCOPES.at(-1)));
  assert.equal(authorizationOptions.access_type, "offline");
  assert.equal(authorizationOptions.code_challenge_method, "S256");
  assert.equal(descifrarEstadoCalendar(`${authorization.state}x`, config.googleClientSecret), null);
  assert.equal(
    descifrarEstadoCalendar(authorization.state, config.googleClientSecret, payload.expiresAt),
    null
  );
  assert.notEqual(calendarStateCookieName(tabId), calendarStateCookieName("b".repeat(32)));
});

test("refresh tokens are encrypted at rest and reject tampering or a changed key", () => {
  const token = "refresh-token-value-not-for-logs";
  const encrypted = cifrarRefreshToken(token, config.calendarTokenEncryptionKey);
  assert.notEqual(encrypted, token);
  assert.equal(descifrarRefreshToken(encrypted, config.calendarTokenEncryptionKey), token);
  assert.throws(
    () => descifrarRefreshToken(encrypted, Buffer.alloc(32, 8).toString("base64")),
    /No se pudo descifrar/
  );
  assert.throws(
    () => cifrarRefreshToken(token, Buffer.alloc(16, 8).toString("base64")),
    /32 bytes/
  );
});

test("OAuth code exchange validates Google identity, nonce, and requested calendar scope", async () => {
  let request;
  const oauthClientFactory = () => ({
    async getToken(options) {
      request = options;
      return {
        tokens: {
          id_token: "id-token",
          refresh_token: "refresh-token-value",
          scope: GOOGLE_CALENDAR_SCOPES.join(" ")
        }
      };
    },
    async verifyIdToken() {
      return {
        getPayload: () => ({
          sub: "google-subject",
          email: "Clinica@example.test",
          email_verified: true,
          iss: "https://accounts.google.com",
          nonce: "expected-nonce"
        })
      };
    }
  });

  const result = await intercambiarCodigoCalendar(
    config,
    { code: "authorization-code", codeVerifier: "pkce-verifier", nonce: "expected-nonce" },
    oauthClientFactory
  );
  assert.equal(request.codeVerifier, "pkce-verifier");
  assert.equal(result.email, "clinica@example.test");
  assert.equal(result.refreshToken, "refresh-token-value");
});

function crearDbUsuario({
  jobs,
  fetchResult = { ok: true, status: 200, json: async () => ({ id: "0123456789abcdef0123456789abcdef" }) }
}) {
  const calls = { completed: [], failed: [], request: null, requests: [] };
  const dbUsuario = {
    async readGoogleCalendarConnection() {
      return {
        encrypted_refresh_token: cifrarRefreshToken(
          "refresh-token-value",
          config.calendarTokenEncryptionKey
        )
      };
    },
    async claimGoogleCalendarJobs() {
      return jobs;
    },
    async completeGoogleCalendarJob(job) {
      calls.completed.push(job);
      return true;
    },
    async failGoogleCalendarJob(job) {
      calls.failed.push(job);
      return true;
    },
    async readGoogleCalendarStatus() {
      return { pendingCount: 0, failedCount: calls.failed.length };
    }
  };
  const oauthClientFactory = () => ({
    setCredentials() {},
    async getAccessToken() {
      return { token: "access-token" };
    }
  });
  const fetchImpl = async (url, options) => {
    calls.request = { url, ...options, body: JSON.parse(options.body) };
    calls.requests.push(calls.request);
    return typeof fetchResult === "function"
      ? fetchResult(url, options)
      : fetchResult;
  };
  return { dbUsuario, calls, oauthClientFactory, fetchImpl };
}

test("calendar sync includes appointment details in a private event without clinical or contact data", async () => {
  const appointmentId = "appointment-1";
  const eventId = "0123456789abcdef0123456789abcdef";
  const { dbUsuario, calls, oauthClientFactory, fetchImpl } = crearDbUsuario({
    jobs: [{
      appointmentId,
      googleEventId: eventId,
      operation: "upsert",
      payload: {
        date: "2027-01-20",
        start: "09:15",
        end: "10:00",
        status: "confirmada",
        patientName: "Paciente de prueba",
        serviceNames: ["Fisioterapia a domicilio"],
        value: 50000,
        place: "Domicilio"
      },
      generation: 1,
      attemptCount: 1
    }],
    fetchResult: (() => {
      let requests = 0;
      return async () => {
        requests += 1;
        return requests === 1
          ? { ok: false, status: 404 }
          : { ok: true, status: 200, json: async () => ({ id: eventId }) };
      };
    })()
  });

  const result = await procesarColaGoogleCalendar(dbUsuario, config, {
    oauthClientFactory,
    fetchImpl
  });

  assert.equal(result.succeeded, 1);
  assert.equal(calls.requests[0].method, "PATCH");
  assert.equal(calls.requests[1].method, "POST");
  assert.equal(calls.request.body.id, eventId);
  assert.equal(calls.request.body.summary, "Paciente de prueba · Fisioterapia a domicilio");
  assert.match(calls.request.body.description, /Estado en FisioClara: Confirmada/);
  assert.match(calls.request.body.description, /Valor: \$50\.000 COP/);
  assert.match(calls.request.body.description, /Lugar: Domicilio/);
  assert.equal(calls.request.body.visibility, "private");
  assert.equal(calls.request.body.start.timeZone, "America/Bogota");
  assert.equal(calls.request.body.start.dateTime, "2027-01-20T09:15:00");
  assert.equal(calls.request.body.end.dateTime, "2027-01-20T10:00:00");
  assert.equal(JSON.stringify(calls.request.body).includes("Paciente de prueba"), true);
  assert.equal(JSON.stringify(calls.request.body).includes("nota clínica"), false);
  assert.equal(JSON.stringify(calls.request.body).includes("3001234567"), false);
  assert.equal(JSON.stringify(calls.request.body).includes("patient-1"), false);
  assert.equal(calls.completed[0].appointmentId, appointmentId);
  assert.equal(calls.failed.length, 0);
});

test("calendar sync records provider failures for durable retry", async () => {
  const { dbUsuario, calls, oauthClientFactory, fetchImpl } = crearDbUsuario({
    jobs: [{
      appointmentId: "appointment-2",
      googleEventId: "0123456789abcdef0123456789abcdef",
      operation: "upsert",
      payload: { date: "2027-01-20", start: "09:15", end: "10:00", status: "programada" },
      generation: 1,
      attemptCount: 1
    }],
    fetchResult: { ok: false, status: 503 }
  });

  const result = await procesarColaGoogleCalendar(dbUsuario, config, {
    oauthClientFactory,
    fetchImpl
  });

  assert.equal(result.failed, 1);
  assert.equal(calls.completed.length, 0);
  assert.equal(calls.failed[0].appointmentId, "appointment-2");
  assert.equal(calls.failed[0].retryDelaySeconds, 60);
  assert.match(calls.failed[0].message, /HTTP 503/);
});
