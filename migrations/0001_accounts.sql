-- Prompt 27 · Accounts and cloud saves for KERNEL.
-- Minimal data: an opaque user id, the sign-in identities, passkeys, sessions and the save JSON.

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL
);

-- One row per external sign-in (google, apple, email). subject = provider's stable id (email for email).
CREATE TABLE identities (
  provider TEXT NOT NULL,
  subject TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email TEXT,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX identities_user ON identities(user_id);

CREATE TABLE passkeys (
  id TEXT PRIMARY KEY,               -- credential id (base64url)
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL,          -- base64url COSE key
  counter INTEGER NOT NULL DEFAULT 0,
  transports TEXT,                   -- JSON array
  created_at INTEGER NOT NULL
);
CREATE INDEX passkeys_user ON passkeys(user_id);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,       -- sha-256 of the cookie token; the token itself is never stored
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Short-lived state for WebAuthn challenges, OAuth redirects and email links.
CREATE TABLE pending (
  id TEXT PRIMARY KEY,               -- random id (cookie, OAuth state, or hashed email token)
  kind TEXT NOT NULL,                -- passkey-register | passkey-login | oauth | email
  data TEXT NOT NULL,                -- JSON
  expires_at INTEGER NOT NULL
);

CREATE TABLE saves (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data TEXT NOT NULL,                -- the game's Save JSON (merged on the client)
  updated_at INTEGER NOT NULL
);

-- Throttle for email links (per address and per IP).
CREATE TABLE email_sends (
  key TEXT NOT NULL,
  sent_at INTEGER NOT NULL
);
CREATE INDEX email_sends_key ON email_sends(key, sent_at);
