-- Create chronicle_worlds table (Chronicle fork)
-- One row per simulation seed: serialized world state plus its tick.
CREATE TABLE IF NOT EXISTS chronicle_worlds (
    seed TEXT PRIMARY KEY,
    tick INTEGER NOT NULL,
    state TEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
