-- Special forces: paratroopers, mountaineers and the Kommandoeinheit.
-- Adds the three values to the military unit type enum. Postgres adds enum
-- values in place; existing units and rows are untouched.
ALTER TYPE military_unit_type ADD VALUE IF NOT EXISTS 'paratrooper';
ALTER TYPE military_unit_type ADD VALUE IF NOT EXISTS 'mountaineer';
ALTER TYPE military_unit_type ADD VALUE IF NOT EXISTS 'commando';
