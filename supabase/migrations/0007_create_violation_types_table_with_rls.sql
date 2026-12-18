-- Create violation_types table
CREATE TABLE public.violation_types (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  points INTEGER DEFAULT 1 NOT NULL,
  is_predefined BOOLEAN DEFAULT FALSE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS (REQUIRED)
ALTER TABLE public.violation_types ENABLE ROW LEVEL SECURITY;

-- Policies for violation_types table
CREATE POLICY "Allow authenticated users to read violation_types" ON public.violation_types
FOR SELECT TO authenticated USING (true);

CREATE POLICY "Allow admin to manage violation_types" ON public.violation_types
FOR ALL TO authenticated USING (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');