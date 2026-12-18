-- Create students table
CREATE TABLE public.students (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  nama TEXT NOT NULL,
  nis TEXT UNIQUE,
  kelas TEXT NOT NULL,
  tingkat TEXT NOT NULL,
  guru_halaqah TEXT,
  dormitory TEXT DEFAULT 'Non Asrama' NOT NULL,
  points INTEGER DEFAULT 0 NOT NULL,
  institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS (REQUIRED)
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

-- Policies for students table
CREATE POLICY "Allow authenticated users to read students" ON public.students
FOR SELECT TO authenticated USING (true); -- Adjust as needed, e.g., based on institution_id or role

CREATE POLICY "Allow admin to insert students" ON public.students
FOR INSERT TO authenticated WITH CHECK (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');

CREATE POLICY "Allow admin to update students" ON public.students
FOR UPDATE TO authenticated USING (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');

CREATE POLICY "Allow admin to delete students" ON public.students
FOR DELETE TO authenticated USING (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');