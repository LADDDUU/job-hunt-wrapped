-- Anonymous id used in the swipe deck, so deck cards can't be traced back to the private share link.
ALTER TABLE wraps ADD COLUMN public_id TEXT;
UPDATE wraps SET public_id = substr(md5(random()::text || id), 1, 12) WHERE public_id IS NULL;
ALTER TABLE wraps ALTER COLUMN public_id SET NOT NULL;
CREATE UNIQUE INDEX wraps_public_id_idx ON wraps (public_id);

-- Breakup letter, written on demand by the owner and saved so viewers don't trigger new AI calls.
ALTER TABLE wraps ADD COLUMN letter JSONB;
ALTER TABLE wraps ADD COLUMN letter_count INT NOT NULL DEFAULT 0;

-- Reactions from the swipe deck. One reaction per visitor per card.
CREATE TABLE reactions (
  id          SERIAL PRIMARY KEY,
  public_id   TEXT NOT NULL REFERENCES wraps (public_id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('ghosted', 'felt', 'iconic')),
  voter_hash  TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (public_id, voter_hash)
);
CREATE INDEX reactions_public_id_idx ON reactions (public_id);
