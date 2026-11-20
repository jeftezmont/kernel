-- Audit: sessions opened by an email link may set a new password once without the current one.
ALTER TABLE sessions ADD COLUMN reset INTEGER NOT NULL DEFAULT 0;
