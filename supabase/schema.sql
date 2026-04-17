-- ═══════════════════════════════════════════════════════
-- NawalaGuard Database Schema
-- Run di Supabase SQL Editor: Dashboard → SQL Editor → New Query
-- ═══════════════════════════════════════════════════════

-- Table 1: TrustPositif domains (master blocklist dari KOMINFO)
CREATE TABLE IF NOT EXISTS trustpositif_domains (
  domain TEXT PRIMARY KEY,
  added_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index sudah otomatis dari PRIMARY KEY
-- Tambahan: untuk pattern matching parent domain
CREATE INDEX IF NOT EXISTS idx_trustpositif_domain_pattern
  ON trustpositif_domains USING gin (domain gin_trgm_ops);

-- Enable pg_trgm extension untuk fuzzy search (optional)
CREATE EXTENSION IF NOT EXISTS pg_trgm;


-- Table 2: Metadata database (info sync terakhir)
CREATE TABLE IF NOT EXISTS trustpositif_meta (
  id INT PRIMARY KEY DEFAULT 1,
  last_synced TIMESTAMPTZ,
  total_domains INT,
  source_url TEXT,
  CONSTRAINT single_row CHECK (id = 1)
);

-- Insert initial row
INSERT INTO trustpositif_meta (id, last_synced, total_domains, source_url)
VALUES (1, NULL, 0, 'https://raw.githubusercontent.com/alsyundawy/TrustPositif/main/tlds-valid-domains_v2.txt')
ON CONFLICT (id) DO NOTHING;


-- Table 3: Domain yang dipantau user
CREATE TABLE IF NOT EXISTS user_domains (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain TEXT NOT NULL,
  frequency TEXT NOT NULL DEFAULT '6h',
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'checking',
  last_check TIMESTAMPTZ DEFAULT NOW(),
  total_checks INT DEFAULT 0,
  block_count INT DEFAULT 0,
  blocked_by JSONB DEFAULT '[]',
  clean_ips JSONB DEFAULT '[]',
  added_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(domain)
);

CREATE INDEX IF NOT EXISTS idx_user_domains_status ON user_domains(status);
CREATE INDEX IF NOT EXISTS idx_user_domains_enabled ON user_domains(enabled);


-- Table 4: History pengecekan
CREATE TABLE IF NOT EXISTS check_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain TEXT NOT NULL,
  checked_at TIMESTAMPTZ DEFAULT NOW(),
  status TEXT NOT NULL,
  blocked_isps JSONB DEFAULT '[]',
  response_time INT DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_history_domain ON check_history(domain);
CREATE INDEX IF NOT EXISTS idx_history_checked_at ON check_history(checked_at DESC);


-- ═══════════════════════════════════════════════════════
-- Row Level Security (RLS)
-- ═══════════════════════════════════════════════════════

-- Allow public READ untuk trustpositif_domains (lookup)
ALTER TABLE trustpositif_domains ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can read trustpositif" ON trustpositif_domains;
CREATE POLICY "Public can read trustpositif"
  ON trustpositif_domains FOR SELECT
  USING (true);

-- Meta juga public read
ALTER TABLE trustpositif_meta ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can read meta" ON trustpositif_meta;
CREATE POLICY "Public can read meta"
  ON trustpositif_meta FOR SELECT
  USING (true);

-- user_domains & check_history: untuk sekarang public (nanti bisa ditambah auth)
ALTER TABLE user_domains ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public access user_domains" ON user_domains;
CREATE POLICY "Public access user_domains"
  ON user_domains FOR ALL
  USING (true) WITH CHECK (true);

ALTER TABLE check_history ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public access history" ON check_history;
CREATE POLICY "Public access history"
  ON check_history FOR ALL
  USING (true) WITH CHECK (true);


-- ═══════════════════════════════════════════════════════
-- Helper RPC: cek domain apakah ada di TrustPositif (dengan cek parent)
-- ═══════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION check_nawala(check_domain TEXT)
RETURNS TABLE (
  blocked BOOLEAN,
  matched_domain TEXT
) AS $$
DECLARE
  parts TEXT[];
  candidate TEXT;
  found TEXT;
  i INT;
BEGIN
  check_domain := LOWER(TRIM(check_domain));

  -- Exact match
  SELECT domain INTO found FROM trustpositif_domains WHERE domain = check_domain LIMIT 1;
  IF found IS NOT NULL THEN
    RETURN QUERY SELECT TRUE, found;
    RETURN;
  END IF;

  -- Parent domain match (sub.example.com -> example.com)
  parts := string_to_array(check_domain, '.');
  FOR i IN 2..array_length(parts, 1) - 1 LOOP
    candidate := array_to_string(parts[i:], '.');
    SELECT domain INTO found FROM trustpositif_domains WHERE domain = candidate LIMIT 1;
    IF found IS NOT NULL THEN
      RETURN QUERY SELECT TRUE, found;
      RETURN;
    END IF;
  END LOOP;

  RETURN QUERY SELECT FALSE, NULL::TEXT;
END;
$$ LANGUAGE plpgsql STABLE;
