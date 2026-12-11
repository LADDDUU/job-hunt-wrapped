-- One row per Wrapped someone creates.
CREATE TABLE wraps (
  id                TEXT PRIMARY KEY,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tone              TEXT NOT NULL CHECK (tone IN ('roast', 'hype')),
  display_name      TEXT,
  target_role       TEXT,
  applications      INT NOT NULL CHECK (applications >= 0),
  heard_back        INT NOT NULL CHECK (heard_back >= 0),
  rejections        INT NOT NULL CHECK (rejections >= 0),
  interviews        INT NOT NULL CHECK (interviews >= 0),
  offers            INT NOT NULL CHECK (offers >= 0),
  ghosted           INT NOT NULL CHECK (ghosted >= 0),
  longest_wait_days INT,
  months_searching  INT,
  extras            JSONB NOT NULL DEFAULT '{}'::jsonb,
  story             JSONB NOT NULL,
  personality       TEXT,
  ai_generated      BOOLEAN NOT NULL DEFAULT TRUE,
  include_in_report BOOLEAN NOT NULL DEFAULT TRUE,
  views             INT NOT NULL DEFAULT 0,
  delete_token_hash TEXT NOT NULL
);

CREATE INDEX wraps_created_at_idx ON wraps (created_at DESC);
CREATE INDEX wraps_report_idx ON wraps (include_in_report);

-- Daily counter of AI calls, so a traffic spike can't burn through credits.
CREATE TABLE ai_usage (
  day   DATE PRIMARY KEY,
  calls INT NOT NULL DEFAULT 0
);
