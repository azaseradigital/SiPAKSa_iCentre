-- Create settings table
CREATE TABLE public.settings (
  id TEXT PRIMARY KEY, -- e.g., 'attendance', 'violationTypesMigration'
  data JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS (REQUIRED)
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- Policies for settings table
CREATE POLICY "Allow admin to manage settings" ON public.settings
FOR ALL TO authenticated USING (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');

CREATE POLICY "Allow authenticated users to read settings" ON public.settings
FOR SELECT TO authenticated USING (true);