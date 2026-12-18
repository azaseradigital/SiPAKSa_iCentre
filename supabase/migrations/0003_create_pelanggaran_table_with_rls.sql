-- Create pelanggaran table
CREATE TABLE public.pelanggaran (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  tanggal TIMESTAMP WITH TIME ZONE NOT NULL,
  nama_santri TEXT NOT NULL,
  kelas TEXT,
  tingkat TEXT,
  jenis_pelanggaran TEXT NOT NULL,
  keterangan TEXT,
  points_added INTEGER DEFAULT 0 NOT NULL,
  pencatat_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  pencatat_nama TEXT,
  institution_id UUID REFERENCES public.institutions(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS (REQUIRED)
ALTER TABLE public.pelanggaran ENABLE ROW LEVEL SECURITY;

-- Policies for pelanggaran table
CREATE POLICY "Allow authenticated users to read pelanggaran" ON public.pelanggaran
FOR SELECT TO authenticated USING (true); -- Adjust as needed, e.g., based on institution_id or role

CREATE POLICY "Allow authenticated users to insert pelanggaran" ON public.pelanggaran
FOR INSERT TO authenticated WITH CHECK (auth.uid() = pencatat_id OR auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');

CREATE POLICY "Allow admin to update pelanggaran" ON public.pelanggaran
FOR UPDATE TO authenticated USING (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');

CREATE POLICY "Allow admin to delete pelanggaran" ON public.pelanggaran
FOR DELETE TO authenticated USING (auth.role() = 'admin' OR (auth.jwt() -> 'user_metadata'::text) ->> 'role'::text = 'admin');