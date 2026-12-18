-- Create authorized_staff table
CREATE TABLE public.authorized_staff (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  position TEXT,
  institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS (REQUIRED)
ALTER TABLE public.authorized_staff ENABLE ROW LEVEL SECURITY;

-- Policies for authorized_staff table
CREATE POLICY "Allow admin to manage authorized_staff" ON public.authorized_staff
FOR ALL TO authenticated USING (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');

CREATE POLICY "Allow authenticated users to read authorized_staff" ON public.authorized_staff
FOR SELECT TO authenticated USING (true);