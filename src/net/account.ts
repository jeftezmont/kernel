// Prompt 27 · Account + cloud save on the client.
// Playing never needs an account. Signing in uploads the local progress, merges it with the cloud
// copy (nothing is lost) and keeps it in sync after every save.
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { mergeSaves, onSaveWritten, parseSave, setFragmentBaseline, writeSave, type Save } from "../game/save";

export type Providers = { password?: boolean; passkey: boolean; google: boolean; apple: boolean; email: boolean };
export type Account = {
  id: string;
  identities: { provider: string; email: string | null }[];
  passkeys: number;
  email: string | null;
  hasPassword?: boolean;
  savedAt: number | null;
};
export type AccountState = { user: Account | null; providers: Providers; offline?: boolean; syncing?: boolean; lastSync?: number | null; error?: string };

let state: AccountState = { user: null, providers: { passkey: false, google: false, apple: false, email: false } };
const listeners = new Set<(s: AccountState) => void>();
const emit = () => listeners.forEach((fn) => fn(state));
export const onAccount = (fn: (s: AccountState) => void) => { listeners.add(fn); return () => listeners.delete(fn); };
export const account = () => state;

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    credentials: "same-origin",
    ...init,
    headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...init.headers },
  });
  const data = await res.json().catch(() => ({})) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || `Error ${res.status}`);
  return data;
}

export async function refreshAccount() {
  try {
    const data = await api<{ user: Account | null; providers: Providers }>("/api/me");
    state = { ...state, user: data.user, providers: data.providers, offline: false, error: undefined };
  } catch {
    state = { ...state, offline: true };
  }
  emit();
  return state;
}

// Download the cloud copy, merge with local progress, write the result locally and upload it.
export async function syncNow(progress: Save) {
  if (!state.user) return;
  state = { ...state, syncing: true };
  emit();
  try {
    const remote = await api<{ save: unknown; updatedAt: number | null }>("/api/save");
    const merged = remote.save ? mergeSaves(progress, parseSave(remote.save)) : progress;
    Object.assign(progress, merged);
    setFragmentBaseline(progress.fragments); // the merge itself is neither earning nor spending
    suppress = true;
    writeSave(progress);
    suppress = false;
    const put = await api<{ updatedAt: number }>("/api/save", { method: "PUT", body: JSON.stringify(progress) });
    state = { ...state, syncing: false, lastSync: put.updatedAt, error: undefined };
  } catch (e) {
    state = { ...state, syncing: false, error: (e as Error).message };
  }
  emit();
}

// After a local save, upload it a moment later (debounced) when signed in.
let suppress = false;
let timer: ReturnType<typeof setTimeout> | undefined;
export function startAutoSync() {
  onSaveWritten((save) => {
    if (suppress || !state.user) return;
    clearTimeout(timer);
    // Audit: merge with the cloud copy before uploading, so a stale tab or device can't overwrite
    // newer progress (it used to PUT its local save blindly).
    timer = setTimeout(() => { void syncNow(save); }, 1500);
  });
}

export async function passkeyCreate() {
  const options = await api<Parameters<typeof startRegistration>[0]["optionsJSON"]>("/api/passkey/register/options", { method: "POST", body: "{}" });
  const response = await startRegistration({ optionsJSON: options });
  await api("/api/passkey/register/verify", { method: "POST", body: JSON.stringify(response) });
}

export async function passkeyLogin() {
  const options = await api<Parameters<typeof startAuthentication>[0]["optionsJSON"]>("/api/passkey/login/options", { method: "POST", body: "{}" });
  const response = await startAuthentication({ optionsJSON: options });
  await api("/api/passkey/login/verify", { method: "POST", body: JSON.stringify(response) });
}

// Prompt 28: Google / Apple sign-in are off for now.
// export function oauth(provider: "google" | "apple") {
//   location.href = `/api/oauth/${provider}`;
// }

// Prompt 29: accounts are email + password (like isnomCMS); passkeys are an optional extra.
export async function register(email: string, password: string) {
  await api("/api/register", { method: "POST", body: JSON.stringify({ email, password }) });
}
export async function login(email: string, password: string) {
  await api("/api/login", { method: "POST", body: JSON.stringify({ email, password }) });
}
export async function setPassword(password: string, current = "") {
  await api("/api/password", { method: "POST", body: JSON.stringify({ password, current }) });
}

// The email link opens /?enlace=TOKEN; the game posts the token (scanners that prefetch links can't use it up).
export async function emailLinkVerify(token: string) {
  await api("/api/email/verify", { method: "POST", body: JSON.stringify({ token }) });
}

export async function emailLink(email: string) {
  await api("/api/email/start", { method: "POST", body: JSON.stringify({ email }) });
}

export async function logout() {
  await api("/api/logout", { method: "POST", body: "{}" });
  state = { ...state, user: null, lastSync: null };
  emit();
}

// Reads ?cuenta=ok|error from an OAuth / email redirect and cleans the URL.
export function takeRedirectResult(): { ok: boolean; link?: boolean; token?: string; message?: string } | null {
  const url = new URL(location.href);
  const result = url.searchParams.get("cuenta");
  const token = url.searchParams.get("enlace");
  if (token) {
    url.searchParams.delete("enlace");
    history.replaceState(null, "", url.pathname + url.search + url.hash);
    return { ok: true, link: true, token };
  }
  if (!result) return null;
  const message = url.searchParams.get("motivo") ?? undefined;
  url.searchParams.delete("cuenta");
  url.searchParams.delete("motivo");
  history.replaceState(null, "", url.pathname + url.search + url.hash);
  return { ok: result === "ok" || result === "enlace", link: result === "enlace", message };
}
