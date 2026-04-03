-- Create contacts table
CREATE TABLE IF NOT EXISTS contacts (
  id BIGINT PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create index for searching by email
CREATE INDEX idx_contacts_email ON contacts(email);
CREATE INDEX idx_contacts_created_at ON contacts(created_at DESC);

-- Enable RLS
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;

-- Allow anyone to insert (public can submit contact form)
CREATE POLICY "Allow anyone to insert contact messages"
  ON contacts
  FOR INSERT
  WITH CHECK (true);

-- Allow only authenticated users (admins) to select
CREATE POLICY "Allow authenticated users to view contacts"
  ON contacts
  FOR SELECT
  USING (auth.role() = 'authenticated');

-- Allow only authenticated users (admins) to update
CREATE POLICY "Allow authenticated users to update contacts"
  ON contacts
  FOR UPDATE
  USING (auth.role() = 'authenticated')
  WITH CHECK (auth.role() = 'authenticated');

-- Allow only authenticated users (admins) to delete
CREATE POLICY "Allow authenticated users to delete contacts"
  ON contacts
  FOR DELETE
  USING (auth.role() = 'authenticated');
