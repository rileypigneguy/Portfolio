-- One row for each step of a visit. The key keeps a repeated step from counting twice.
CREATE TABLE steps (
  visit TEXT NOT NULL,   -- random id, lapses after 30 minutes
  step TEXT NOT NULL,    -- page, try, finish, start or sent
  detail TEXT NOT NULL,  -- which page or demo
  source TEXT NOT NULL,  -- the ?from= tag of the email batch, or empty
  at INTEGER NOT NULL,   -- milliseconds, UTC
  PRIMARY KEY (visit, step, detail)
) WITHOUT ROWID;
CREATE INDEX steps_at ON steps (at);
