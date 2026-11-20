// Prompt 27 · KERNEL accounts and cloud saves.
// Static assets are served as before; this Worker only answers /api/*.
// Sign-in: passkeys (always on), Google, Apple and email links (each appears once its keys are set).
import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
} from "@simplewebauthn/server";

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  PUBLIC_URL: string;
  RP_ID: string;
  RP_NAME: string;
  FROM_EMAIL: string;
  // Google / Apple (off for now, see the commented OAuth section).
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  APPLE_SERVICES_ID?: string;
  APPLE_TEAM_ID?: string;
  APPLE_KEY_ID?: string;
  APPLE_PRIVATE_KEY?: string;
  RESEND_API_KEY?: string;
  // Turnstile (off for now)
  TURNSTILE_SITEKEY?: string;
  TURNSTILE_SECRET?: string;
}

const SESSION_COOKIE = "kernel_session";
const PENDING_COOKIE = "kernel_pending";
const SESSION_DAYS = 180;
const MAX_SAVE_BYTES = 64 * 1024;
const now = () => Date.now();

// ── small helpers ────────────────────────────────────────────────────────────
const b64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string): Uint8Array<ArrayBuffer> => {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  const out = new Uint8Array(new ArrayBuffer(b.length));
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
};
const randomId = (bytes = 24) => b64url(crypto.getRandomValues(new Uint8Array(bytes)));
const sha256 = async (s: string) => b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))));

function json(data: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(data), { ...init, headers });
}
const error = (status: number, message: string) => json({ error: message }, { status });

function cookies(req: Request) {
  const out: Record<string, string> = {};
  for (const part of (req.headers.get("Cookie") ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
const cookie = (name: string, value: string, maxAge: number, sameSite = "Lax") =>
  `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=${sameSite}; Max-Age=${maxAge}`;

function redirect(location: string, setCookies: string[] = []) {
  const headers = new Headers({ Location: location, "Cache-Control": "no-store" });
  for (const c of setCookies) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
}

// ── users, sessions, pending state ───────────────────────────────────────────
async function newUser(env: Env) {
  const id = randomId(16);
  await env.DB.prepare("INSERT INTO users (id, created_at) VALUES (?, ?)").bind(id, now()).run();
  return id;
}

async function currentUser(env: Env, req: Request): Promise<string | null> {
  const token = cookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const row = await env.DB.prepare("SELECT user_id, expires_at FROM sessions WHERE token_hash = ?")
    .bind(await sha256(token)).first<{ user_id: string; expires_at: number }>();
  if (!row || row.expires_at < now()) return null;
  return row.user_id;
}

async function startSession(env: Env, userId: string, reset = false) {
  const token = randomId(32);
  await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at, reset) VALUES (?, ?, ?, ?)")
    .bind(await sha256(token), userId, now() + SESSION_DAYS * 864e5, reset ? 1 : 0).run();
  return cookie(SESSION_COOKIE, token, SESSION_DAYS * 86400);
}

async function putPending(env: Env, kind: string, data: unknown, ttlMs: number, id = randomId()) {
  await env.DB.prepare("INSERT INTO pending (id, kind, data, expires_at) VALUES (?, ?, ?, ?)")
    .bind(id, kind, JSON.stringify(data), now() + ttlMs).run();
  return id;
}
async function takePending<T>(env: Env, id: string | undefined, kind: string): Promise<T | null> {
  if (!id) return null;
  const row = await env.DB.prepare("DELETE FROM pending WHERE id = ? AND kind = ? RETURNING data, expires_at")
    .bind(id, kind).first<{ data: string; expires_at: number }>();
  if (!row || row.expires_at < now()) return null;
  return JSON.parse(row.data) as T;
}

// ── email + password (like isnomCMS) ─────────────────────────────────────────
// PBKDF2-SHA256 (Web Crypto has no bcrypt): "pbkdf2$<iterations>$<salt>$<hash>".
const PBKDF2_ITERATIONS = 100_000;
async function hashPassword(password: string, salt = crypto.getRandomValues(new Uint8Array(16)), iterations = PBKDF2_ITERATIONS) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return `pbkdf2$${iterations}$${b64url(salt)}$${b64url(new Uint8Array(bits))}`;
}
async function checkPassword(password: string, stored: string | null) {
  if (!stored) return false;
  const [kind, iter, salt, hash] = stored.split("$");
  if (kind !== "pbkdf2") return false;
  const again = (await hashPassword(password, fromB64url(salt), Number(iter))).split("$")[3];
  // constant-time compare
  let diff = again.length ^ hash.length;
  for (let i = 0; i < Math.min(again.length, hash.length); i++) diff |= again.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}
const LOGIN_MAX = 8, LOGIN_WINDOW = 15 * 60e3;
async function tooManyLogins(env: Env, ip: string, email: string) {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE success = 0 AND attempted_at > ? AND (ip = ? OR email = ?)")
    .bind(now() - LOGIN_WINDOW, ip, email).first<{ n: number }>();
  return (row?.n ?? 0) >= LOGIN_MAX;
}
async function recordLogin(env: Env, ip: string, email: string, success: boolean) {
  // Audit: only this email's failures are cleared, so logging into your own account can't reset
  // the counter for guesses against someone else's from the same IP.
  if (success) await env.DB.prepare("DELETE FROM login_attempts WHERE email = ?").bind(email).run();
  else await env.DB.prepare("INSERT INTO login_attempts (ip, email, success, attempted_at) VALUES (?, ?, 0, ?)").bind(ip, email, now()).run();
}
const passwordProblem = (p: string) =>
  p.length < 10 ? "La contraseña debe tener al menos 10 caracteres" : p.length > 200 ? "Contraseña demasiado larga" : null;

// ── Turnstile (captcha, like isnomCMS) ── OFF until the keys exist (prompt 32) ──
// To turn on: 1) create a Turnstile widget for kernel.jeftezmont.me; 2) set TURNSTILE_SITEKEY in
// wrangler.jsonc and run `npx wrangler secret put TURNSTILE_SECRET`; 3) uncomment this function, the
// two calls in register() / login(), the `turnstile` line in providers(), and the widget in
// src/main.ts (search "Turnstile").
//
// async function verifyTurnstile(env: Env, req: Request, token: string | undefined) {
//   if (!env.TURNSTILE_SECRET) return true; // not configured: don't block
//   if (!token) return false;
//   const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
//     method: "POST",
//     body: new URLSearchParams({
//       secret: env.TURNSTILE_SECRET, response: token, remoteip: req.headers.get("CF-Connecting-IP") ?? "",
//     }),
//   });
//   const data = await res.json() as { success?: boolean; hostname?: string };
//   return data.success === true && data.hostname === env.RP_ID;
// }

async function register(env: Env, req: Request) {
  const { email: raw, password = "" } = await req.json() as { email?: string; password?: string };
  const email = (raw ?? "").trim().toLowerCase();
  // Turnstile (off): const { turnstile } = body; if (!await verifyTurnstile(env, req, turnstile)) return error(400, "No pudimos validar el CAPTCHA. Intenta de nuevo.");
  if (!EMAIL_RE.test(email)) return error(400, "Correo no válido");
  const problem = passwordProblem(password);
  if (problem) return error(400, problem);
  const regKey = `reg:${req.headers.get("CF-Connecting-IP") ?? "?"}`;
  const regs = await env.DB.prepare("SELECT COUNT(*) AS n FROM email_sends WHERE key = ? AND sent_at > ?").bind(regKey, now() - 3600e3).first<{ n: number }>();
  if ((regs?.n ?? 0) >= 10) return error(429, "Demasiados registros desde esta red; intenta más tarde");
  await env.DB.prepare("INSERT INTO email_sends (key, sent_at) VALUES (?, ?)").bind(regKey, now()).run();
  const exists = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first();
  if (exists) return error(409, "Ese correo ya tiene cuenta; entra con tu contraseña");
  const id = randomId(16);
  await env.DB.prepare("INSERT INTO users (id, created_at, email, password_hash) VALUES (?, ?, ?, ?)")
    .bind(id, now(), email, await hashPassword(password)).run();
  return json({ ok: true }, { headers: { "Set-Cookie": await startSession(env, id) } });
}

async function login(env: Env, req: Request) {
  const { email: raw, password = "" } = await req.json() as { email?: string; password?: string };
  const email = (raw ?? "").trim().toLowerCase();
  const ip = req.headers.get("CF-Connecting-IP") ?? "?";
  if (await tooManyLogins(env, ip, email)) return error(429, "Demasiados intentos. Intenta de nuevo en unos minutos.");
  // Turnstile (off): if (!await verifyTurnstile(env, req, turnstile)) { await recordLogin(env, ip, email, false); return error(400, "No pudimos validar el CAPTCHA. Intenta de nuevo."); }
  const user = await env.DB.prepare("SELECT id, password_hash FROM users WHERE email = ?").bind(email).first<{ id: string; password_hash: string | null }>();
  // Audit: hash even when the account doesn't exist, so timing doesn't reveal which emails are registered.
  const ok = user ? await checkPassword(password, user.password_hash) : (await hashPassword(password), false);
  await recordLogin(env, ip, email, ok);
  if (!ok || !user) return error(401, "Correo o contraseña incorrectos.");
  return json({ ok: true }, { headers: { "Set-Cookie": await startSession(env, user.id) } });
}

async function setPassword(env: Env, req: Request) {
  const userId = await currentUser(env, req);
  if (!userId) return error(401, "Sin sesión");
  const { password = "", current = "" } = await req.json() as { password?: string; current?: string };
  const problem = passwordProblem(password);
  if (problem) return error(400, problem);
  const user = await env.DB.prepare("SELECT password_hash FROM users WHERE id = ?").bind(userId).first<{ password_hash: string | null }>();
  const tokenHash = await sha256(cookies(req)[SESSION_COOKIE] ?? "");
  const session = await env.DB.prepare("SELECT reset FROM sessions WHERE token_hash = ?").bind(tokenHash).first<{ reset: number }>();
  // Changing a password needs the current one, except right after entering with an email link ("forgot password").
  if (user?.password_hash && !session?.reset && !await checkPassword(current, user.password_hash)) return error(401, "La contraseña actual no coincide");
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET password_hash = ? WHERE id = ?").bind(await hashPassword(password), userId),
    env.DB.prepare("UPDATE sessions SET reset = 0 WHERE token_hash = ?").bind(tokenHash),
    // Audit: every other device is signed out when the password changes.
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").bind(userId, tokenHash),
  ]);
  return json({ ok: true });
}

// Finds or creates the user for an external identity. When already signed in, links it to that user.
async function userForIdentity(env: Env, provider: string, subject: string, email: string | null, linkTo: string | null) {
  const found = await env.DB.prepare("SELECT user_id FROM identities WHERE provider = ? AND subject = ?")
    .bind(provider, subject).first<{ user_id: string }>();
  if (found) return found.user_id;
  const userId = linkTo ?? await newUser(env);
  await env.DB.prepare("INSERT INTO identities (provider, subject, user_id, email, created_at) VALUES (?, ?, ?, ?, ?)")
    .bind(provider, subject, userId, email, now()).run();
  return userId;
}

function providers(env: Env) {
  return {
    password: true,
    // turnstile: env.TURNSTILE_SITEKEY || null, // Turnstile (off): the client renders the widget with this key
    passkey: true,
    // Prompt 28: Google and Apple are off; see the commented OAuth section below.
    google: false, // !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    apple: false, // !!(env.APPLE_SERVICES_ID && env.APPLE_TEAM_ID && env.APPLE_KEY_ID && env.APPLE_PRIVATE_KEY),
    email: !!env.RESEND_API_KEY,
  };
}

// ── /api/me, logout, save ────────────────────────────────────────────────────
async function me(env: Env, req: Request) {
  const userId = await currentUser(env, req);
  if (!userId) return json({ user: null, providers: providers(env) });
  const ids = await env.DB.prepare("SELECT provider, email FROM identities WHERE user_id = ?").bind(userId).all<{ provider: string; email: string | null }>();
  const keys = await env.DB.prepare("SELECT COUNT(*) AS n FROM passkeys WHERE user_id = ?").bind(userId).first<{ n: number }>();
  const save = await env.DB.prepare("SELECT updated_at FROM saves WHERE user_id = ?").bind(userId).first<{ updated_at: number }>();
  const account = await env.DB.prepare("SELECT email, password_hash FROM users WHERE id = ?").bind(userId).first<{ email: string | null; password_hash: string | null }>();
  return json({
    user: {
      id: userId,
      identities: ids.results,
      passkeys: keys?.n ?? 0,
      email: account?.email ?? ids.results.find((i) => i.email)?.email ?? null,
      hasPassword: !!account?.password_hash,
      savedAt: save?.updated_at ?? null,
    },
    providers: providers(env),
  });
}

async function logout(env: Env, req: Request) {
  const token = cookies(req)[SESSION_COOKIE];
  if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  return json({ ok: true }, { headers: { "Set-Cookie": cookie(SESSION_COOKIE, "", 0) } });
}

async function getSave(env: Env, req: Request) {
  const userId = await currentUser(env, req);
  if (!userId) return error(401, "Sin sesión");
  const row = await env.DB.prepare("SELECT data, updated_at FROM saves WHERE user_id = ?").bind(userId).first<{ data: string; updated_at: number }>();
  return json({ save: row ? JSON.parse(row.data) : null, updatedAt: row?.updated_at ?? null });
}

async function putSave(env: Env, req: Request) {
  const userId = await currentUser(env, req);
  if (!userId) return error(401, "Sin sesión");
  const text = await req.text();
  if (new TextEncoder().encode(text).length > MAX_SAVE_BYTES) return error(413, "Partida demasiado grande");
  let parsed: unknown;
  try { parsed = JSON.parse(text); } catch { return error(400, "JSON inválido"); }
  if (!parsed || typeof parsed !== "object" || (parsed as { version?: unknown }).version !== 1) return error(400, "Formato de partida desconocido");
  const at = now();
  await env.DB.prepare(
    "INSERT INTO saves (user_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at",
  ).bind(userId, JSON.stringify(parsed), at).run();
  return json({ ok: true, updatedAt: at });
}

// ── passkeys ─────────────────────────────────────────────────────────────────
async function passkeyRegisterOptions(env: Env, req: Request) {
  // Prompt 29: accounts are created with email + password; a passkey is added afterwards.
  const userId = await currentUser(env, req);
  if (!userId) return error(401, "Primero crea tu cuenta con correo o entra con ella");
  const handle = userId;
  const existing = userId
    ? (await env.DB.prepare("SELECT id, transports FROM passkeys WHERE user_id = ?").bind(userId).all<{ id: string; transports: string | null }>()).results
    : [];
  const options = await generateRegistrationOptions({
    rpName: env.RP_NAME,
    rpID: env.RP_ID,
    userName: `Jugador KERNEL ${handle.slice(0, 4).toUpperCase()}`,
    userDisplayName: "Jugador KERNEL",
    userID: fromB64url(b64url(new TextEncoder().encode(handle))),
    attestationType: "none",
    excludeCredentials: existing.map((c) => ({ id: c.id, transports: c.transports ? JSON.parse(c.transports) : undefined })),
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
  });
  const pendingId = await putPending(env, "passkey-register", { challenge: options.challenge, userId }, 5 * 60e3);
  return json(options, { headers: { "Set-Cookie": cookie(PENDING_COOKIE, pendingId, 300, "Strict") } });
}

async function passkeyRegisterVerify(env: Env, req: Request) {
  const pending = await takePending<{ challenge: string; userId: string | null }>(env, cookies(req)[PENDING_COOKIE], "passkey-register");
  if (!pending) return error(400, "El reto expiró; inténtalo de nuevo");
  const body = await req.json();
  let result;
  try {
    result = await verifyRegistrationResponse({
      response: body as Parameters<typeof verifyRegistrationResponse>[0]["response"],
      expectedChallenge: pending.challenge,
      expectedOrigin: env.PUBLIC_URL,
      expectedRPID: env.RP_ID,
      requireUserVerification: false,
    });
  } catch (e) {
    return error(400, "No se pudo verificar la passkey");
  }
  if (!result.verified || !result.registrationInfo) return error(400, "Passkey no verificada");
  const { credential } = result.registrationInfo;
  const userId = pending.userId ?? await newUser(env);
  await env.DB.prepare("INSERT INTO passkeys (id, user_id, public_key, counter, transports, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(credential.id, userId, b64url(credential.publicKey), credential.counter, JSON.stringify(credential.transports ?? []), now()).run();
  const headers = new Headers();
  headers.append("Set-Cookie", cookie(PENDING_COOKIE, "", 0, "Strict"));
  if (!pending.userId) headers.append("Set-Cookie", await startSession(env, userId));
  return json({ ok: true }, { headers });
}

async function passkeyLoginOptions(env: Env) {
  const options = await generateAuthenticationOptions({ rpID: env.RP_ID, userVerification: "required" });
  const pendingId = await putPending(env, "passkey-login", { challenge: options.challenge }, 5 * 60e3);
  return json(options, { headers: { "Set-Cookie": cookie(PENDING_COOKIE, pendingId, 300, "Strict") } });
}

async function passkeyLoginVerify(env: Env, req: Request) {
  const pending = await takePending<{ challenge: string }>(env, cookies(req)[PENDING_COOKIE], "passkey-login");
  if (!pending) return error(400, "El reto expiró; inténtalo de nuevo");
  const body = await req.json() as { id?: string };
  const row = await env.DB.prepare("SELECT id, user_id, public_key, counter, transports FROM passkeys WHERE id = ?")
    .bind(body.id ?? "").first<{ id: string; user_id: string; public_key: string; counter: number; transports: string | null }>();
  if (!row) return error(404, "Esa passkey no está registrada en KERNEL");
  let result;
  try {
    result = await verifyAuthenticationResponse({
      response: body as Parameters<typeof verifyAuthenticationResponse>[0]["response"],
      expectedChallenge: pending.challenge,
      expectedOrigin: env.PUBLIC_URL,
      expectedRPID: env.RP_ID,
      credential: { id: row.id, publicKey: fromB64url(row.public_key), counter: row.counter, transports: row.transports ? JSON.parse(row.transports) : undefined },
      requireUserVerification: true,
    });
  } catch {
    return error(400, "No se pudo verificar la passkey");
  }
  if (!result.verified) return error(400, "Passkey no verificada");
  await env.DB.prepare("UPDATE passkeys SET counter = ? WHERE id = ?").bind(result.authenticationInfo.newCounter, row.id).run();
  const headers = new Headers();
  headers.append("Set-Cookie", cookie(PENDING_COOKIE, "", 0, "Strict"));
  headers.append("Set-Cookie", await startSession(env, row.user_id));
  return json({ ok: true }, { headers });
}

// Prompt 28: Google and Apple sign-in are switched off for now (extra setup and permissions).
// The code is kept, commented out, to turn back on later.
// // ── OAuth (Google, Apple) ────────────────────────────────────────────────────
// type OAuthState = { provider: "google" | "apple"; verifier: string; linkTo: string | null };

// async function pkce() {
//   const verifier = randomId(32);
//   const challenge = b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
//   return { verifier, challenge };
// }

// const decodeJwt = (token: string) => JSON.parse(new TextDecoder().decode(fromB64url(token.split(".")[1]))) as Record<string, unknown>;

// async function oauthStart(env: Env, req: Request, provider: "google" | "apple") {
//   if (!providers(env)[provider]) return error(404, "Proveedor no configurado");
//   const { verifier, challenge } = await pkce();
//   const state = await putPending(env, "oauth", { provider, verifier, linkTo: await currentUser(env, req) } satisfies OAuthState, 10 * 60e3);
//   const redirectUri = `${env.PUBLIC_URL}/api/oauth/${provider}/callback`;
//   if (provider === "google") {
//     const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
//     url.search = new URLSearchParams({
//       client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri, response_type: "code", scope: "openid email",
//       state, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account",
//     }).toString();
//     return redirect(url.toString());
//   }
//   const url = new URL("https://appleid.apple.com/auth/authorize");
//   url.search = new URLSearchParams({
//     client_id: env.APPLE_SERVICES_ID, redirect_uri: redirectUri, response_type: "code", response_mode: "form_post",
//     scope: "email", state,
//   }).toString();
//   return redirect(url.toString());
// }

// async function appleClientSecret(env: Env) {
//   const pem = (env.APPLE_PRIVATE_KEY ?? "").replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
//   const key = await crypto.subtle.importKey("pkcs8", Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)),
//     { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
//   const enc = (o: unknown) => b64url(new TextEncoder().encode(JSON.stringify(o)));
//   const iat = Math.floor(now() / 1000);
//   const body = `${enc({ alg: "ES256", kid: env.APPLE_KEY_ID })}.${enc({ iss: env.APPLE_TEAM_ID, iat, exp: iat + 300, aud: "https://appleid.apple.com", sub: env.APPLE_SERVICES_ID })}`;
//   const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(body)));
//   return `${body}.${b64url(sig)}`;
// }

// async function oauthCallback(env: Env, req: Request, provider: "google" | "apple") {
//   const fail = (why: string) => redirect(`/?cuenta=error&motivo=${encodeURIComponent(why)}`);
//   let code: string | null = null, state: string | null = null;
//   if (req.method === "POST") {
//     const form = await req.formData();
//     code = form.get("code") as string | null;
//     state = form.get("state") as string | null;
//   } else {
//     const url = new URL(req.url);
//     code = url.searchParams.get("code");
//     state = url.searchParams.get("state");
//   }
//   const pending = await takePending<OAuthState>(env, state ?? undefined, "oauth");
//   if (!pending || pending.provider !== provider || !code) return fail("El inicio de sesión expiró");
//   const redirectUri = `${env.PUBLIC_URL}/api/oauth/${provider}/callback`;
//   const params: Record<string, string> = provider === "google"
//     ? { client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET ?? "", code, grant_type: "authorization_code", redirect_uri: redirectUri, code_verifier: pending.verifier }
//     : { client_id: env.APPLE_SERVICES_ID, client_secret: await appleClientSecret(env), code, grant_type: "authorization_code", redirect_uri: redirectUri };
//   const tokenUrl = provider === "google" ? "https://oauth2.googleapis.com/token" : "https://appleid.apple.com/auth/token";
//   const res = await fetch(tokenUrl, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params) });
//   if (!res.ok) return fail("El proveedor rechazó el inicio de sesión");
//   const tokens = await res.json() as { id_token?: string };
//   if (!tokens.id_token) return fail("Respuesta sin identidad");
//   // The id_token came straight from the provider over TLS, so its claims can be trusted here.
//   const claims = decodeJwt(tokens.id_token);
//   const expectedAud = provider === "google" ? env.GOOGLE_CLIENT_ID : env.APPLE_SERVICES_ID;
//   if (claims.aud !== expectedAud || typeof claims.sub !== "string") return fail("Identidad no válida");
//   const email = typeof claims.email === "string" ? claims.email : null;
//   const userId = await userForIdentity(env, provider, claims.sub, email, pending.linkTo);
//   const session = pending.linkTo ? [] : [await startSession(env, userId)];
//   // Apple posts cross-site, so a Lax cookie set here is fine for the following top-level redirect.
//   return redirect("/?cuenta=ok", session);
// }

// ── email links (Resend) ─────────────────────────────────────────────────────
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

async function emailStart(env: Env, req: Request) {
  if (!providers(env).email) return error(404, "Correo no configurado");
  const { email: raw } = await req.json() as { email?: string };
  const email = (raw ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return error(400, "Correo no válido");
  const ip = req.headers.get("CF-Connecting-IP") ?? "?";
  const hour = now() - 3600e3;
  for (const key of [`e:${email}`, `ip:${ip}`]) {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM email_sends WHERE key = ? AND sent_at > ?").bind(key, hour).first<{ n: number }>();
    if ((n?.n ?? 0) >= 5) return error(429, "Demasiados intentos; espera un rato");
  }
  await env.DB.batch([
    env.DB.prepare("INSERT INTO email_sends (key, sent_at) VALUES (?, ?)").bind(`e:${email}`, now()),
    env.DB.prepare("INSERT INTO email_sends (key, sent_at) VALUES (?, ?)").bind(`ip:${ip}`, now()),
  ]);
  const user = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>();
  // Same answer (and same throttling) whether or not the address has an account.
  if (!user) return json({ ok: true });
  const token = randomId(32);
  await putPending(env, "email", { userId: user.id }, 15 * 60e3, await sha256(token));
  // The link opens the game, which POSTs the token: mail scanners that prefetch links can't burn it.
  const link = `${env.PUBLIC_URL}/?enlace=${token}`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.FROM_EMAIL, to: [email], subject: "Tu enlace para entrar a KERNEL",
      text: `Entra a KERNEL con este enlace (vale 15 minutos):\n\n${link}\n\nSi no lo pediste, ignora este correo.`,
      html: `<div style="font-family:ui-monospace,Menlo,monospace;background:#05070b;color:#e6ebf2;padding:28px"><p style="font-size:20px;font-weight:700;letter-spacing:.1em;color:#00f0ff">KERNEL</p><p>Entra con este enlace. Vale 15 minutos.</p><p><a href="${link}" style="display:inline-block;background:#00f0ff;color:#05070b;padding:12px 18px;text-decoration:none;font-weight:700">Entrar a KERNEL</a></p><p style="color:#7f8aa0;font-size:12px">Si no lo pediste, ignora este correo.</p></div>`,
    }),
  });
  if (!res.ok) return error(502, "No se pudo enviar el correo");
  return json({ ok: true });
}

async function emailVerify(env: Env, req: Request) {
  const { token = "" } = await req.json() as { token?: string };
  const pending = await takePending<{ userId: string }>(env, token ? await sha256(token) : undefined, "email");
  if (!pending) return error(400, "El enlace expiró o ya se usó");
  // Signed in by link: this session may set a new password once without the current one.
  return json({ ok: true }, { headers: { "Set-Cookie": await startSession(env, pending.userId, true) } });
}

// ── router ───────────────────────────────────────────────────────────────────
async function api(req: Request, env: Env, path: string): Promise<Response> {
  const m = req.method;
  // State-changing JSON calls must come from our own pages.
  if (m === "POST" || m === "PUT") {
    const origin = req.headers.get("Origin");
    if (origin && origin !== env.PUBLIC_URL && !/^http:\/\/localhost(:\d+)?$/.test(origin)) return error(403, "Origen no permitido");
  }
  if (path === "/api/me" && m === "GET") return me(env, req);
  if (path === "/api/register" && m === "POST") return register(env, req);
  if (path === "/api/login" && m === "POST") return login(env, req);
  if (path === "/api/password" && m === "POST") return setPassword(env, req);
  if (path === "/api/logout" && m === "POST") return logout(env, req);
  if (path === "/api/save" && m === "GET") return getSave(env, req);
  if (path === "/api/save" && m === "PUT") return putSave(env, req);
  if (path === "/api/passkey/register/options" && m === "POST") return passkeyRegisterOptions(env, req);
  if (path === "/api/passkey/register/verify" && m === "POST") return passkeyRegisterVerify(env, req);
  if (path === "/api/passkey/login/options" && m === "POST") return passkeyLoginOptions(env);
  if (path === "/api/passkey/login/verify" && m === "POST") return passkeyLoginVerify(env, req);
  // Prompt 28: Google / Apple routes off.
  // if (path === "/api/oauth/google" && m === "GET") return oauthStart(env, req, "google");
  // if (path === "/api/oauth/apple" && m === "GET") return oauthStart(env, req, "apple");
  // if (path === "/api/oauth/google/callback" && m === "GET") return oauthCallback(env, req, "google");
  // if (path === "/api/oauth/apple/callback" && m === "POST") return oauthCallback(env, req, "apple");
  if (path === "/api/email/start" && m === "POST") return emailStart(env, req);
  if (path === "/api/email/verify" && m === "POST") return emailVerify(env, req);
  return error(404, "No encontrado");
}

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    try {
      const res = await api(req, env, url.pathname);
      // Housekeeping: drop expired sessions and pending rows now and then.
      if (Math.random() < 0.02) ctx.waitUntil(env.DB.batch([
        env.DB.prepare("DELETE FROM pending WHERE expires_at < ?").bind(now()),
        env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now()),
        env.DB.prepare("DELETE FROM email_sends WHERE sent_at < ?").bind(now() - 864e5),
        env.DB.prepare("DELETE FROM login_attempts WHERE attempted_at < ?").bind(now() - LOGIN_WINDOW),
      ]));
      return res;
    } catch (e) {
      if (e instanceof SyntaxError || e instanceof URIError) return error(400, "Petición no válida");
      console.error(e);
      return error(500, "Error del servidor");
    }
  },
} satisfies ExportedHandler<Env>;
