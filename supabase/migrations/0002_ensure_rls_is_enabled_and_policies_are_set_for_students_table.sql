-- Enable RLS (REQUIRED)
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

-- Policies for students table (re-applying to ensure they are correct)
DROP POLICY IF EXISTS "Allow authenticated users to read students" ON public.students;
CREATE POLICY "Allow authenticated users to read students" ON public.students
FOR SELECT TO authenticated USING (true); -- Adjust as needed, e.g., based on institution_id or role

DROP POLICY IF EXISTS "Allow admin to insert students" ON public.students;
CREATE POLICY "Allow admin to insert students" ON public.students
FOR INSERT TO authenticated WITH CHECK (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');

DROP POLICY IF EXISTS "Allow admin to update students" ON public.students;
CREATE POLICY "Allow admin to update students" ON public.students
FOR UPDATE TO authenticated USING (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');

DROP POLICY IF EXISTS "Allow admin to delete students" ON public.students;
CREATE POLICY "Allow admin to delete students" ON public.students
FOR DELETE TO authenticated USING (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');