-- SQL to run in Supabase SQL Editor (https://uckvrvfehcoulkpztypm.supabase.co)
-- Creates the links table for Sink URL shortener

CREATE TABLE IF NOT EXISTS links (
  slug TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  url TEXT,
  comment TEXT,
  expiration BIGINT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for listing links
CREATE INDEX IF NOT EXISTS idx_links_created_at ON links(created_at DESC);

-- Enable Row Level Security (allow all for service role)
ALTER TABLE links ENABLE ROW LEVEL SECURITY;

-- Allow all operations for anon key with service role
CREATE POLICY "Enable all for authenticated" ON links
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Allow anon access (since we're using anon key)
CREATE POLICY "Enable all for anon" ON links
  FOR ALL
  TO anon
  USING (true)
  WITH CHECK (true);