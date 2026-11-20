-- Prompt 29 · Accounts require an email + password (like isnomCMS); passkeys are an optional extra.
ALTER TABLE users ADD COLUMN email TEXT;
ALTER TABLE users ADD COLUMN password_hash TEXT;
CREATE UNIQUE INDEX users_email ON users(email);

-- Lockout like isnomCMS: 8 failed logins per 15 min, per IP or per email.
CREATE TABLE login_attempts (
  ip TEXT NOT NULL,
  email TEXT NOT NULL,
  success INTEGER NOT NULL,
  attempted_at INTEGER NOT NULL
);
CREATE INDEX login_attempts_ip ON login_attempts(ip, attempted_at);
CREATE INDEX login_attempts_email ON login_attempts(email, attempted_at);
