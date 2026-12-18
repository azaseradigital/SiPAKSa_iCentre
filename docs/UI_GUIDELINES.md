# Pedoman UI SiPAKSa iCentre

Dokumen ini adalah acuan untuk menyeragamkan 127 halaman di `src/pages`.
Fondasi yang dipakai: React 18, Tailwind CSS, shadcn/ui, lucide-react.

Tujuan: setiap halaman terasa seperti bagian dari satu aplikasi, bukan kumpulan
halaman yang dibuat terpisah. **Rapikan, bukan rebranding.** Identitas hijau
emerald, latar terang, dan netral slate dipertahankan.

## 1. Prinsip

1. Satu halaman, satu judul, satu aksi utama.
2. Informasi dulu, dekorasi kemudian. Shadow tipis, border jelas, gradient hanya
   untuk identitas (mis. hero landing), bukan untuk kartu data.
3. Padat tetapi lapang: kelipatan 4 px, jarak antar-blok 24 px.
4. Selalu siap gelap-terang. `dark:` bukan tambahan opsional.
5. Umpan balik lewat toast/dialog, bukan `alert()`/`window.confirm()`.
6. Halaman cetak adalah pengecualian dan tidak wajib memakai chrome aplikasi.

## 2. Shell dan lebar halaman

`AdaptiveLayout` memilih `SidebarLayout` (staf) atau `ParentLayout` (wali).
Keduanya sudah memberi padding pada `<main>`.

- Halaman biasa **tidak menambah padding sendiri**. Cukup bungkus isi dengan
  `PageShell`; padding diwarisi dari layout.
- `PageShell` mengatur lebar maksimum dan jarak vertikal:

| `width` | Lebar | Dipakai untuk |
| --- | --- | --- |
| `reading` | 768 px | pedoman, memo baca, dokumentasi |
| `form` | 1024 px | form satu kolom, pengaturan |
| `default` | 1280 px | daftar dan dashboard biasa |
| `wide` | 1440 px | tabel padat, grid statistik |
| `full` | 100% | papan penuh, editor lebar |

- Halaman fullscreen (TV, laporan musyrif) memakai `padded` pada `PageShell`.
- Jangan memakai `min-h-screen`, `h-screen`, atau `container` di dalam layout.
  Satu halaman = satu area scroll.

## 3. Anatomi halaman

```tsx
<PageShell width="default">
  <PageHeader
    icon={Users}
    title="Data Santri"
    description="Satu baris penjelasan konteks halaman."
    meta={<StatusBadge tone="neutral">1.936 santri</StatusBadge>}
    actions={
      <>
        <Button variant="outline" size="sm">Ekspor</Button>
        <Button size="sm"><Plus /> Tambah</Button>
      </>
    }
  />

  <FilterBar search={...} onReset={...}>
    <Select ... />
  </FilterBar>

  <SectionCard title="Daftar santri" description="...">
    <DataTable ... />
  </SectionCard>
</PageShell>
```

Aturan:

- `PageHeader` adalah `h1` halaman. Top bar tetap menampilkan lokasi menu.
- Aksi utama di kanan, maksimal satu tombol `default` (emerald).
- Aksi lain masuk `outline`, `ghost`, atau `ActionMenu`.
- Filter dan pencarian berada di `FilterBar`, bukan di dalam header.
- Tabel/daftar berada di dalam `SectionCard`.

## 4. Token

### Warna

| Peran | Token/kelas | Contoh |
| --- | --- | --- |
| Aksi utama | `primary` | tombol simpan, tautan aktif |
| Netral | `slate` + `muted-foreground` | teks, border, latar |
| Berhasil | `success` | status aktif, nilai tuntas |
| Peringatan | `warning` | data belum lengkap |
| Bahaya | `danger`/`destructive` | hapus, nonaktif |
| Informasi | `info` | catatan netral |

- Jangan menulis hex atau `bg-emerald-600` di halaman baru. Pakai token atau
  komponen (`StatusBadge`, `StatCard`, `Button`).
- Aksen per lembaga (MTA/SMPITA/SMAITA/SDITA) hanya untuk identitas, bukan warna
  aksi. Simpan pemetaannya di satu tempat.
- Teks minimal `text-slate-500` di latar terang dan `text-slate-400` di latar
  gelap. Jangan memakai `text-slate-300` untuk teks penting.

### Tipografi

Font global: **Plus Jakarta Sans**.

| Peran | Kelas |
| --- | --- |
| Judul halaman | `text-xl md:text-2xl font-bold tracking-tight` |
| Judul seksi | `text-base font-semibold` |
| Isi | `text-sm` |
| Meta/label | `text-xs` |
| Angka besar | `text-2xl font-bold tabular-nums` |

- Bobot maksimal `font-bold` (700). Hindari `font-black` di halaman baru.
- Angka statistik dan tabel memakai `tabular-nums`.

### Spasi, radius, bayangan

- Jarak blok: `space-y-6`; di dalam kartu `space-y-3`/`space-y-4`.
- Padding kartu: `p-5 md:p-6`.
- Radius: `rounded-lg` (8-10 px) untuk kontrol, `rounded-xl` (12 px) untuk
  kartu. Hindari `rounded-3xl` di halaman kerja.
- Bayangan: `shadow-sm` untuk kartu, `shadow-md` hanya untuk elemen
  mengambang (dropdown, popover).

## 5. Komponen wajib

Import dari `@/components/layout`.

| Komponen | Kegunaan |
| --- | --- |
| `PageShell` | Lebar + ritme vertikal halaman |
| `PageHeader` | Judul, deskripsi, meta, aksi |
| `SectionCard` | Kartu berjudul untuk konten |
| `StatCard` | Ringkasan angka dengan ikon dan tren |
| `DataTable` | Tabel dengan loading, kosong, pagination |
| `FilterBar` + `SearchInput` | Pencarian dan filter |
| `FormSection` | Kelompok field form |
| `EmptyState` | Data kosong (tenang, tanpa ilustrasi besar) |
| `ErrorState` | Gagal memuat + tombol coba lagi |
| `ConfirmDialog` | Konfirmasi aksi destruktif |
| `useConfirm` | Konfirmasi berbasis promise |
| `StatusBadge` | Status semantik |
| `ActionMenu` | Menu aksi baris tabel |

### Contoh cepat

```tsx
const confirm = useConfirm();

const hapus = async (row: Row) => {
  const ok = await confirm({
    title: `Hapus ${row.nama}?`,
    description: 'Tindakan ini tidak dapat dibatalkan.',
    confirmLabel: 'Hapus',
    tone: 'danger',
  });
  if (!ok) return;
  await api.delete(row.id);
  toast({ title: 'Data dihapus' });
};
```

```tsx
<StatCard
  label="Santri aktif"
  value={1_936}
  icon={Users}
  tone="primary"
  hint="Semua lembaga"
/>
```

## 6. Interaksi

- **Toast** untuk hasil aksi non-destruktif (simpan, salin, ekspor).
- **ConfirmDialog/useConfirm** untuk hapus, nonaktifkan, kirim ke pihak lain,
  atau aksi yang tidak bisa dibatalkan.
- **Dialog** untuk form pendek; **halaman** untuk form panjang.
- Tombol ikon wajib `aria-label` dan `title`.
- Jangan mengandalkan warna saja untuk status; sertakan teks.
- Loading memakai skeleton untuk tabel/kartu, spinner + teks untuk proses
  singkat.
- Empty state: judul singkat, satu kalimat penjelas, aksi bila relevan.
  Jangan mengulang placeholder "Belum ada data" berkali-kali.

## 7. Tabel

- Pakai `DataTable` atau `Table` dari `@/components/ui/table`. Jangan menulis
  `<table>` mentah di halaman non-cetak.
- Header: label `text-xs font-medium uppercase tracking-wide text-muted-foreground`.
- Tinggi baris ≥ 44 px; angka rata kanan; aksi di kolom terakhir.
- Selalu sediakan tiga keadaan: loading (skeleton), kosong, dan ada data.
- Pagination minimal: `25 / 50 / 100` baris; tampilkan "x-y dari n".
- Pencarian: debounce 300 ms, reset ke halaman 1 saat filter berubah.

## 8. Form

- Label di atas field, penanda wajib `*`, pesan error di bawah field.
- Satu tombol primary di akhir; batal memakai `outline`/`ghost`.
- Kelompokkan field dengan `FormSection`.
- Cegah submit ganda (`disabled` saat menyimpan).
- Konfirmasi bila meninggalkan form dengan perubahan belum disimpan.

## 9. Dark mode dan aksesibilitas

- Setiap latar terang wajib punya pasangan `dark:`. Contoh:
  `bg-card`, `text-slate-900 dark:text-slate-50`, `border-slate-200 dark:border-slate-800`.
- Kontras teks minimal WCAG AA (4.5:1).
- Target sentuh ≥ 40 px; gunakan `size="icon"` dengan `h-9 w-9` minimum.
- Fokus terlihat: `focus-visible:ring-2 focus-visible:ring-ring`.
- Hormati `prefers-reduced-motion` untuk animasi besar.

## 10. Pengecualian

Halaman berikut boleh menyimpang karena merupakan dokumen cetak atau kanvas:

- Ijazah, Sertifikat, Raport (Diniyah/Kepribadian/Tahfizh), Bank Soal & panduan,
  Hasil/Arsip Ujian, Memo Form (kop surat), Standar Penilaian.
- Landing, Login, Register, Pilih Lembaga (shell publik).
- Leaderboard TV dan Live Stream (mode tampilan penuh).

Pengecualian hanya untuk area cetak/kanvas. Chrome di sekitarnya (header,
tombol, empty state) tetap mengikuti pedoman ini.

## 11. Checklist migrasi per halaman

1. Bungkus isi dengan `PageShell`; hapus padding/`min-h-screen` halaman.
2. Ganti header buatan sendiri dengan `PageHeader`.
3. Ganti kartu mentah dengan `SectionCard`/`StatCard` bila memungkinkan.
4. Ganti `alert()` dengan toast; `confirm()` dengan `useConfirm()`.
5. Ganti `<table>` mentah dengan `DataTable`/`Table`.
6. Samakan empty/loading/error dengan `EmptyState`/`Skeleton`/`ErrorState`.
7. Lengkapi `dark:` dan `aria-label`.
8. Uji 360 px, 768 px, 1440 px, light + dark.
9. Jalankan `npm run ui:audit` dan pastikan angka file itu turun.

## 12. Perintah

```bash
npm run ui:audit                 # ringkasan 20 file teratas
npm run ui:audit:write           # tulis ulang docs/ui-audit-baseline.md
npm run ui:audit -- --strict     # gagal bila alert/prompt/table mentah tersisa
npx tsc -p tsconfig.app.json --noEmit
```
