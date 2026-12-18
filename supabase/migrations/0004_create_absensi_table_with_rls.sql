-- Create absensi table
CREATE TABLE public.absensi (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  tanggal DATE NOT NULL,
  aktivitas TEXT NOT NULL,
  nama_santri TEXT NOT NULL,
  status TEXT NOT NULL,
  jam_masuk TEXT,
  kelas TEXT,
  tingkat TEXT,
  dormitory TEXT,
  guru_halaqah TEXT,
  institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS (REQUIRED)
ALTER TABLE public.absensi ENABLE ROW LEVEL SECURITY;

-- Policies for absensi table
CREATE POLICY "Allow authenticated users to read absensi" ON public.absensi
FOR SELECT TO authenticated USING (true); -- Adjust as needed

CREATE POLICY "Allow authenticated users to insert absensi" ON public.absensi
FOR INSERT TO authenticated WITH CHECK (true); -- Adjust as needed

CREATE POLICY "Allow admin to update absensi" ON public.absensi
FOR UPDATE TO authenticated USING (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');

CREATE POLICY "Allow admin to delete absensi" ON public.absensi
FOR DELETE TO authenticated USING (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');