const fs = require('fs');

// ─── 1. UPDATE TugasLiburanPage.tsx ─────────────────────────────────────────
const tugasPath = 'D:/DATA/PROJEK/icentre attauhid/src/pages/TugasLiburanPage.tsx';
let tugas = fs.readFileSync(tugasPath, 'utf8');

// 1a. Add TilawahSesi and MurojaahSesi interfaces after existing interfaces
const interfaceInsertAfter = `interface DailyTask {
  sholat: SholatData;
  tilawah: TilawahData;
  murojaah: MurojaahData;
  ziyadah: ZiyadahData;
  membantOrangTua: boolean;
  verifiedByParent: boolean;
  verifiedByGuru: boolean;
  catatan: string;
}`;

const interfaceInsert = `interface DailyTask {
  sholat: SholatData;
  tilawah: TilawahData;
  murojaah: MurojaahData;
  ziyadah: ZiyadahData;
  membantOrangTua: boolean;
  verifiedByParent: boolean;
  verifiedByGuru: boolean;
  catatan: string;
  tilawahSesi?: TilawahSesiItem[];
  murojaahSesi?: MurojaahSesiItem[];
}

interface TilawahSesiItem {
  waktu: string;
  juz: string;
  surat: string;
  awalAyat: string;
  akhirAyat: string;
}

interface MurojaahSesiItem {
  waktu: string;
  juz: string;
  surat: string;
  awalAyat: string;
  akhirAyat: string;
  keterangan: string;
}`;

tugas = tugas.replace(interfaceInsertAfter, interfaceInsert);

// 1b. Add new state after editWaktuSelected
const stateInsertAfter = `  const [editWaktuSelected, setEditWaktuSelected] = useState<string[]>([]);
  const [editMurojaah, setEditMurojaah] = useState<MurojaahData>({ juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '' });`;

const stateInsert = `  const [editWaktuSelected, setEditWaktuSelected] = useState<string[]>([]);
  // Multi-sesi states
  const [editTilawahSesi, setEditTilawahSesi] = useState<TilawahSesiItem[]>([]);
  const [editMurojaahSesi, setEditMurojaahSesi] = useState<MurojaahSesiItem[]>([]);
  const [editMurojaah, setEditMurojaah] = useState<MurojaahData>({ juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '' });`;

tugas = tugas.replace(stateInsertAfter, stateInsert);

// 1c. Update handleOpenEdit to load sesi data
const openEditOld = `    setEditTilawah({ ...dayData.tilawah });
    const waktuArr = dayData.tilawah.waktu
      ? dayData.tilawah.waktu.split(',').map(w => w.trim()).filter(Boolean)
      : [];
    setEditWaktuSelected(waktuArr);
    setEditMurojaah({ juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '', ...dayData.murojaah });`;

const openEditNew = `    setEditTilawah({ ...dayData.tilawah });
    const waktuArr = dayData.tilawah.waktu
      ? dayData.tilawah.waktu.split(',').map(w => w.trim()).filter(Boolean)
      : [];
    setEditWaktuSelected(waktuArr);
    // Load multi-sesi data, or migrate from old single format
    const loadedTilawahSesi: TilawahSesiItem[] = dayData.tilawahSesi
      ? Object.values(dayData.tilawahSesi)
      : (dayData.tilawah?.juz || dayData.tilawah?.surat)
        ? [{ waktu: dayData.tilawah.waktu || '', juz: dayData.tilawah.juz || '', surat: dayData.tilawah.surat || '', awalAyat: dayData.tilawah.awalAyat || '', akhirAyat: dayData.tilawah.akhirAyat || '' }]
        : [];
    setEditTilawahSesi(loadedTilawahSesi);

    const loadedMurojaahSesi: MurojaahSesiItem[] = dayData.murojaahSesi
      ? Object.values(dayData.murojaahSesi)
      : (dayData.murojaah?.juz || dayData.murojaah?.surat)
        ? [{ waktu: '', juz: dayData.murojaah.juz || '', surat: dayData.murojaah.surat || '', awalAyat: dayData.murojaah.awalAyat || '', akhirAyat: dayData.murojaah.akhirAyat || '', keterangan: dayData.murojaah.keterangan || '' }]
        : [];
    setEditMurojaahSesi(loadedMurojaahSesi);
    setEditMurojaah({ juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '', ...dayData.murojaah });`;

tugas = tugas.replace(openEditOld, openEditNew);

// 1d. Update handleSaveDay to save sesi data
const saveOld = `      updates[\`holiday_tasks/\${selectedStudentId}/\${selectedYearMonth}/\${activeEditDay}\`] = {
        sholat: editSholat,
        tilawah: { ...editTilawah, waktu: editWaktuSelected.join(', ') },
        murojaah: editMurojaah,`;

const saveNew = `      updates[\`holiday_tasks/\${selectedStudentId}/\${selectedYearMonth}/\${activeEditDay}\`] = {
        sholat: editSholat,
        tilawah: { ...editTilawah, waktu: editWaktuSelected.join(', ') },
        tilawahSesi: editTilawahSesi.filter(s => s.juz || s.surat),
        murojaah: editMurojaah,
        murojaahSesi: editMurojaahSesi.filter(s => s.juz || s.surat),`;

tugas = tugas.replace(saveOld, saveNew);

// 1e. Replace Tilawah form section with multi-sesi version
const tilawahFormOld = `            {/* Tilawah Al-Qur'an */}
            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-sm">
              <label className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <span>📚</span> Tilawah Al-Qur'an
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Juz ke-</span>
                  <Select
                    value={editTilawah.juz || '__none__'}
                    onValueChange={handleTilawahJuzChange}
                  >
                    <SelectTrigger className="rounded-xl h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <SelectValue placeholder="Pilih Juz..." />
                    </SelectTrigger>
                    <SelectContent className="max-h-52">
                      <SelectItem value="__none__">— Tidak Tilawah —</SelectItem>
                      {Array.from({ length: 30 }, (_, i) => i + 1).map((juz) => (
                        <SelectItem key={juz} value={juz.toString()}>Juz {juz}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Surat Terakhir</span>
                  <Select
                    value={editTilawah.surat || '__none__'}
                    onValueChange={handleTilawahSuratChange}
                  >
                    <SelectTrigger className="rounded-xl h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <SelectValue placeholder="Pilih Surat..." />
                    </SelectTrigger>
                    <SelectContent className="max-h-52">
                      <SelectItem value="__none__">— Pilih Surat —</SelectItem>
                      {validTilawahSurahs.map((surah) => (
                        <SelectItem key={surah.number} value={surah.name}>
                          {surah.number}. {surah.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Awal Ayat</span>
                  <Select
                    value={editTilawah.awalAyat || '__none__'}
                    onValueChange={(val) => setEditTilawah(prev => ({ ...prev, awalAyat: val === '__none__' ? '' : val }))}
                    disabled={!editTilawah.surat}
                  >
                    <SelectTrigger className="rounded-xl h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <SelectValue placeholder={editTilawah.surat ? "Pilih Ayat..." : "Pilih Surat Dulu"} />
                    </SelectTrigger>
                    <SelectContent className="max-h-52">
                      <SelectItem value="__none__">— Pilih Ayat —</SelectItem>
                      {tilawahVerseOptions.map((v) => (
                        <SelectItem key={v} value={v.toString()}>Ayat {v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Akhir Ayat</span>
                  <Select
                    value={editTilawah.akhirAyat || '__none__'}
                    onValueChange={(val) => setEditTilawah(prev => ({ ...prev, akhirAyat: val === '__none__' ? '' : val }))}
                    disabled={!editTilawah.surat}
                  >
                    <SelectTrigger className="rounded-xl h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <SelectValue placeholder={editTilawah.surat ? "Pilih Ayat..." : "Pilih Surat Dulu"} />
                    </SelectTrigger>
                    <SelectContent className="max-h-52">
                      <SelectItem value="__none__">— Pilih Ayat —</SelectItem>
                      {tilawahVerseOptions.map((v) => (
                        <SelectItem key={v} value={v.toString()}>Ayat {v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">Waktu Tilawah</span>
                  {editWaktuSelected.length > 0 && (
                    <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-100/50 dark:bg-emerald-950/20 px-2 py-0.5 rounded-full">
                      {editWaktuSelected.length} waktu dipilih
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {WAKTU_TILAWAH_LIST.map((waktu) => {
                    const isActive = editWaktuSelected.includes(waktu);
                    return (
                      <button
                        key={waktu}
                        type="button"
                        onClick={() => {
                          setEditWaktuSelected(prev =>
                            isActive ? prev.filter(w => w !== waktu) : [...prev, waktu]
                          );
                        }}
                        className={\`text-left px-3 py-2 rounded-xl text-xs font-semibold border transition-all duration-150 select-none active:scale-[0.97] \${
                          isActive
                            ? 'bg-emerald-600 text-white border-emerald-650 shadow-sm font-bold'
                            : 'bg-white dark:bg-slate-800 text-slate-650 dark:text-slate-405 border-slate-200 dark:border-slate-800 hover:border-emerald-400 hover:bg-emerald-50/10'
                        }\`}
                      >
                        {isActive ? '✓ ' : ''}{waktu}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>`;

const tilawahFormNew = `            {/* Tilawah Al-Qur'an - MULTI SESI */}
            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                  <span>📚</span> Tilawah Al-Qur'an
                  {editTilawahSesi.filter(s => s.juz || s.surat).length > 0 && (
                    <span className="ml-1 bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full text-[9px] font-black">
                      {editTilawahSesi.filter(s => s.juz || s.surat).length} sesi
                    </span>
                  )}
                </label>
                <button
                  type="button"
                  onClick={() => setEditTilawahSesi(prev => [...prev, { waktu: '', juz: '', surat: '', awalAyat: '', akhirAyat: '' }])}
                  className="text-[10px] font-bold text-emerald-600 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg transition-colors"
                >
                  + Tambah Sesi
                </button>
              </div>

              {editTilawahSesi.length === 0 && (
                <p className="text-[11px] text-slate-400 italic text-center py-2">Belum ada sesi tilawah. Klik "+ Tambah Sesi"</p>
              )}

              {editTilawahSesi.map((sesi, idx) => {
                const sesiJuzNum = Number(sesi.juz) || null;
                const sesiSurahs = sesiJuzNum ? getSurahsInJuz(sesiJuzNum) : QURAN_SURAH_LIST;
                const sesiSurahInfo = sesiSurahs.find(s => s.name === sesi.surat);
                const sesiVerseRange = (sesiJuzNum && sesiSurahInfo) ? getVerseRangeInJuz(sesiJuzNum, sesiSurahInfo.number) : null;
                const sesiStart = sesiVerseRange ? sesiVerseRange.startVerse : 1;
                const sesiEnd = sesiVerseRange ? sesiVerseRange.endVerse : (sesiSurahInfo ? sesiSurahInfo.verses : 286);
                const sesiAyats = Array.from({ length: sesiEnd - sesiStart + 1 }, (_, i) => sesiStart + i);
                return (
                  <div key={idx} className="border border-emerald-100 dark:border-emerald-900/30 rounded-xl p-3 space-y-2.5 bg-emerald-50/30 dark:bg-emerald-950/10">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black text-emerald-700 dark:text-emerald-400">Sesi {idx + 1}</span>
                      <button type="button" onClick={() => setEditTilawahSesi(prev => prev.filter((_, i) => i !== idx))}
                        className="text-[10px] text-red-400 hover:text-red-600 font-bold px-2 py-0.5 rounded border border-red-100 hover:border-red-300 transition-colors">
                        Hapus
                      </button>
                    </div>
                    {/* Waktu */}
                    <Select value={sesi.waktu || '__none__'} onValueChange={val => setEditTilawahSesi(prev => prev.map((s, i) => i === idx ? { ...s, waktu: val === '__none__' ? '' : val } : s))}>
                      <SelectTrigger className="rounded-xl h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                        <SelectValue placeholder="Pilih Waktu..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-52">
                        <SelectItem value="__none__">— Pilih Waktu —</SelectItem>
                        {WAKTU_TILAWAH_LIST.map(w => <SelectItem key={w} value={w}>{w}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <div className="grid grid-cols-2 gap-2">
                      {/* Juz */}
                      <Select value={sesi.juz || '__none__'} onValueChange={val => setEditTilawahSesi(prev => prev.map((s, i) => i === idx ? { ...s, juz: val === '__none__' ? '' : val, surat: '', awalAyat: '', akhirAyat: '' } : s))}>
                        <SelectTrigger className="rounded-xl h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                          <SelectValue placeholder="Juz..." />
                        </SelectTrigger>
                        <SelectContent className="max-h-52">
                          <SelectItem value="__none__">— Juz —</SelectItem>
                          {Array.from({ length: 30 }, (_, i) => i + 1).map(j => <SelectItem key={j} value={j.toString()}>Juz {j}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      {/* Surat */}
                      <Select value={sesi.surat || '__none__'} onValueChange={val => setEditTilawahSesi(prev => prev.map((s, i) => i === idx ? { ...s, surat: val === '__none__' ? '' : val, awalAyat: '', akhirAyat: '' } : s))}>
                        <SelectTrigger className="rounded-xl h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                          <SelectValue placeholder="Surat..." />
                        </SelectTrigger>
                        <SelectContent className="max-h-52">
                          <SelectItem value="__none__">— Surat —</SelectItem>
                          {sesiSurahs.map(s => <SelectItem key={s.number} value={s.name}>{s.number}. {s.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {/* Awal Ayat */}
                      <Select value={sesi.awalAyat || '__none__'} disabled={!sesi.surat} onValueChange={val => setEditTilawahSesi(prev => prev.map((s, i) => i === idx ? { ...s, awalAyat: val === '__none__' ? '' : val } : s))}>
                        <SelectTrigger className="rounded-xl h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                          <SelectValue placeholder={sesi.surat ? "Awal Ayat" : "Pilih Surat"} />
                        </SelectTrigger>
                        <SelectContent className="max-h-52">
                          <SelectItem value="__none__">— Awal Ayat —</SelectItem>
                          {sesiAyats.map(v => <SelectItem key={v} value={v.toString()}>Ayat {v}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      {/* Akhir Ayat */}
                      <Select value={sesi.akhirAyat || '__none__'} disabled={!sesi.surat} onValueChange={val => setEditTilawahSesi(prev => prev.map((s, i) => i === idx ? { ...s, akhirAyat: val === '__none__' ? '' : val } : s))}>
                        <SelectTrigger className="rounded-xl h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                          <SelectValue placeholder={sesi.surat ? "Akhir Ayat" : "Pilih Surat"} />
                        </SelectTrigger>
                        <SelectContent className="max-h-52">
                          <SelectItem value="__none__">— Akhir Ayat —</SelectItem>
                          {sesiAyats.map(v => <SelectItem key={v} value={v.toString()}>Ayat {v}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                );
              })}
            </div>`;

tugas = tugas.replace(tilawahFormOld, tilawahFormNew);

// 1f. Replace Murojaah form section with multi-sesi version
const murojaahFormOld = `            {/* ── MUROJA'AH ── */}
            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-sm">
              <label className="text-[10px] font-black uppercase tracking-wider text-violet-700 dark:text-violet-400 flex items-center gap-1.5">
                <span>🔁</span> Muroja'ah (Mengulang Hafalan)
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Juz ke-</span>
                  <Select
                    value={editMurojaah.juz || '__none__'}
                    onValueChange={handleMurojaahJuzChange}
                  >
                    <SelectTrigger className="rounded-xl h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <SelectValue placeholder="Pilih Juz..." />
                    </SelectTrigger>
                    <SelectContent className="max-h-52">
                      <SelectItem value="__none__">— Pilih Juz —</SelectItem>
                      {Array.from({ length: 30 }, (_, i) => i + 1).map((juz) => (
                        <SelectItem key={juz} value={juz.toString()}>Juz {juz}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Surat</span>
                  <Select
                    value={editMurojaah.surat || '__none__'}
                    onValueChange={handleMurojaahSuratChange}
                  >
                    <SelectTrigger className="rounded-xl h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <SelectValue placeholder="Pilih Surat..." />
                    </SelectTrigger>
                    <SelectContent className="max-h-52">
                      <SelectItem value="__none__">— Pilih Surat —</SelectItem>
                      {validMurojaahSurahs.map((surah) => (
                        <SelectItem key={surah.number} value={surah.name}>
                          {surah.number}. {surah.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Awal Ayat</span>
                  <Select
                    value={editMurojaah.awalAyat || '__none__'}
                    onValueChange={(val) => setEditMurojaah(prev => ({ ...prev, awalAyat: val === '__none__' ? '' : val }))}
                    disabled={!editMurojaah.surat}
                  >
                    <SelectTrigger className="rounded-xl h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <SelectValue placeholder={editMurojaah.surat ? "Pilih Ayat..." : "Pilih Surat Dulu"} />
                    </SelectTrigger>
                    <SelectContent className="max-h-52">
                      <SelectItem value="__none__">— Pilih Ayat —</SelectItem>
                      {murojaahVerseOptions.map((v) => (
                        <SelectItem key={v} value={v.toString()}>Ayat {v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Akhir Ayat</span>
                  <Select
                    value={editMurojaah.akhirAyat || '__none__'}
                    onValueChange={(val) => setEditMurojaah(prev => ({ ...prev, akhirAyat: val === '__none__' ? '' : val }))}
                    disabled={!editMurojaah.surat}
                  >
                    <SelectTrigger className="rounded-xl h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                      <SelectValue placeholder={editMurojaah.surat ? "Pilih Ayat..." : "Pilih Surat Dulu"} />
                    </SelectTrigger>
                    <SelectContent className="max-h-52">
                      <SelectItem value="__none__">— Pilih Ayat —</SelectItem>
                      {murojaahVerseOptions.map((v) => (
                        <SelectItem key={v} value={v.toString()}>Ayat {v}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block">Keterangan</span>
                <Input
                  placeholder="Keterangan tambahan..."
                  value={editMurojaah.keterangan || ''}
                  onChange={(e) => setEditMurojaah(prev => ({ ...prev, keterangan: e.target.value }))}
                  className="rounded-xl h-9 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
            </div>`;

const murojaahFormNew = `            {/* ── MUROJA'AH - MULTI SESI ── */}
            <div className="bg-white dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase tracking-wider text-violet-700 dark:text-violet-400 flex items-center gap-1.5">
                  <span>🔁</span> Muroja'ah (Mengulang Hafalan)
                  {editMurojaahSesi.filter(s => s.juz || s.surat).length > 0 && (
                    <span className="ml-1 bg-violet-100 text-violet-700 px-1.5 py-0.5 rounded-full text-[9px] font-black">
                      {editMurojaahSesi.filter(s => s.juz || s.surat).length} sesi
                    </span>
                  )}
                </label>
                <button
                  type="button"
                  onClick={() => setEditMurojaahSesi(prev => [...prev, { waktu: '', juz: '', surat: '', awalAyat: '', akhirAyat: '', keterangan: '' }])}
                  className="text-[10px] font-bold text-violet-600 border border-violet-300 bg-violet-50 hover:bg-violet-100 px-2.5 py-1 rounded-lg transition-colors"
                >
                  + Tambah Sesi
                </button>
              </div>

              {editMurojaahSesi.length === 0 && (
                <p className="text-[11px] text-slate-400 italic text-center py-2">Belum ada sesi muroja'ah. Klik "+ Tambah Sesi"</p>
              )}

              {editMurojaahSesi.map((sesi, idx) => {
                const sesiJuzNum = Number(sesi.juz) || null;
                const sesiSurahs = sesiJuzNum ? getSurahsInJuz(sesiJuzNum) : QURAN_SURAH_LIST;
                const sesiSurahInfo = sesiSurahs.find(s => s.name === sesi.surat);
                const sesiVerseRange = (sesiJuzNum && sesiSurahInfo) ? getVerseRangeInJuz(sesiJuzNum, sesiSurahInfo.number) : null;
                const sesiStart = sesiVerseRange ? sesiVerseRange.startVerse : 1;
                const sesiEnd = sesiVerseRange ? sesiVerseRange.endVerse : (sesiSurahInfo ? sesiSurahInfo.verses : 286);
                const sesiAyats = Array.from({ length: sesiEnd - sesiStart + 1 }, (_, i) => sesiStart + i);
                return (
                  <div key={idx} className="border border-violet-100 dark:border-violet-900/30 rounded-xl p-3 space-y-2.5 bg-violet-50/30 dark:bg-violet-950/10">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black text-violet-700 dark:text-violet-400">Sesi {idx + 1}</span>
                      <button type="button" onClick={() => setEditMurojaahSesi(prev => prev.filter((_, i) => i !== idx))}
                        className="text-[10px] text-red-400 hover:text-red-600 font-bold px-2 py-0.5 rounded border border-red-100 hover:border-red-300 transition-colors">
                        Hapus
                      </button>
                    </div>
                    {/* Waktu */}
                    <Select value={sesi.waktu || '__none__'} onValueChange={val => setEditMurojaahSesi(prev => prev.map((s, i) => i === idx ? { ...s, waktu: val === '__none__' ? '' : val } : s))}>
                      <SelectTrigger className="rounded-xl h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                        <SelectValue placeholder="Pilih Waktu..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-52">
                        <SelectItem value="__none__">— Pilih Waktu —</SelectItem>
                        {WAKTU_TILAWAH_LIST.map(w => <SelectItem key={w} value={w}>{w}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <div className="grid grid-cols-2 gap-2">
                      <Select value={sesi.juz || '__none__'} onValueChange={val => setEditMurojaahSesi(prev => prev.map((s, i) => i === idx ? { ...s, juz: val === '__none__' ? '' : val, surat: '', awalAyat: '', akhirAyat: '' } : s))}>
                        <SelectTrigger className="rounded-xl h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                          <SelectValue placeholder="Juz..." />
                        </SelectTrigger>
                        <SelectContent className="max-h-52">
                          <SelectItem value="__none__">— Juz —</SelectItem>
                          {Array.from({ length: 30 }, (_, i) => i + 1).map(j => <SelectItem key={j} value={j.toString()}>Juz {j}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Select value={sesi.surat || '__none__'} onValueChange={val => setEditMurojaahSesi(prev => prev.map((s, i) => i === idx ? { ...s, surat: val === '__none__' ? '' : val, awalAyat: '', akhirAyat: '' } : s))}>
                        <SelectTrigger className="rounded-xl h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                          <SelectValue placeholder="Surat..." />
                        </SelectTrigger>
                        <SelectContent className="max-h-52">
                          <SelectItem value="__none__">— Surat —</SelectItem>
                          {sesiSurahs.map(s => <SelectItem key={s.number} value={s.name}>{s.number}. {s.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Select value={sesi.awalAyat || '__none__'} disabled={!sesi.surat} onValueChange={val => setEditMurojaahSesi(prev => prev.map((s, i) => i === idx ? { ...s, awalAyat: val === '__none__' ? '' : val } : s))}>
                        <SelectTrigger className="rounded-xl h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                          <SelectValue placeholder={sesi.surat ? "Awal Ayat" : "Pilih Surat"} />
                        </SelectTrigger>
                        <SelectContent className="max-h-52">
                          <SelectItem value="__none__">— Awal Ayat —</SelectItem>
                          {sesiAyats.map(v => <SelectItem key={v} value={v.toString()}>Ayat {v}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Select value={sesi.akhirAyat || '__none__'} disabled={!sesi.surat} onValueChange={val => setEditMurojaahSesi(prev => prev.map((s, i) => i === idx ? { ...s, akhirAyat: val === '__none__' ? '' : val } : s))}>
                        <SelectTrigger className="rounded-xl h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                          <SelectValue placeholder={sesi.surat ? "Akhir Ayat" : "Pilih Surat"} />
                        </SelectTrigger>
                        <SelectContent className="max-h-52">
                          <SelectItem value="__none__">— Akhir Ayat —</SelectItem>
                          {sesiAyats.map(v => <SelectItem key={v} value={v.toString()}>Ayat {v}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <Input
                      placeholder="Keterangan (misal: Lancar, Perlu diulang...)"
                      value={sesi.keterangan || ''}
                      onChange={e => setEditMurojaahSesi(prev => prev.map((s, i) => i === idx ? { ...s, keterangan: e.target.value } : s))}
                      className="rounded-xl h-8 text-xs border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                );
              })}
            </div>`;

tugas = tugas.replace(murojaahFormOld, murojaahFormNew);

fs.writeFileSync(tugasPath, tugas);
console.log('TugasLiburanPage.tsx updated successfully');

// ─── 2. UPDATE HolidayTaskHistory.tsx ───────────────────────────────────────
const histPath = 'D:/DATA/PROJEK/icentre attauhid/src/components/HolidayTaskHistory.tsx';
let hist = fs.readFileSync(histPath, 'utf8');

// 2a. Update formatQuranTask to handle sesi items
const fmtOld = `const formatQuranTask = (task: any) => {
  if (!task) return null;
  const parts = [];
  if (task.juz) parts.push(\`Juz \${task.juz}\`);
  if (task.surat) parts.push(\`Surat \${task.surat}\`);
  if (task.awalAyat || task.akhirAyat) {
    const awal = task.awalAyat || '1';
    const akhir = task.akhirAyat || '...';
    parts.push(\`ayat \${awal} - \${akhir}\`);
  }
  return parts.length > 0 ? parts.join(' · ') : null;
};`;

const fmtNew = `const formatQuranTask = (task: any) => {
  if (!task) return null;
  const parts = [];
  if (task.juz) parts.push(\`Juz \${task.juz}\`);
  if (task.surat) parts.push(task.surat);
  if (task.awalAyat || task.akhirAyat) {
    const awal = task.awalAyat || '1';
    const akhir = task.akhirAyat || '...';
    parts.push(\`ayat \${awal} – \${akhir}\`);
  }
  return parts.length > 0 ? parts.join(' · ') : null;
};

const getSesiList = (sesiData: any, fallback: any, type: 'tilawah' | 'murojaah'): any[] => {
  if (sesiData && (Array.isArray(sesiData) ? sesiData.length > 0 : Object.keys(sesiData).length > 0)) {
    return Array.isArray(sesiData) ? sesiData : Object.values(sesiData);
  }
  // Backward compat: convert old single-entry to array
  if (fallback?.juz || fallback?.surat) {
    if (type === 'tilawah') {
      return [{ waktu: fallback.waktu || '', juz: fallback.juz, surat: fallback.surat, awalAyat: fallback.awalAyat, akhirAyat: fallback.akhirAyat }];
    } else {
      return [{ waktu: '', juz: fallback.juz, surat: fallback.surat, awalAyat: fallback.awalAyat, akhirAyat: fallback.akhirAyat, keterangan: fallback.keterangan || '' }];
    }
  }
  return [];
};`;

hist = hist.replace(fmtOld, fmtNew);

// 2b. Replace the kegiatan section in Card view to show per-sesi
const kegiataOld = `                {(hasTilawah || hasMurojaah || hasZiyadah || dayData.catatan) && (
                  <div className="h-[1px] bg-slate-100 dark:bg-slate-800 my-3"></div>
                )}

                {/* Kegiatan */}
                <div className="flex flex-col gap-2">
                  {hasTilawah && (
                    <div className="flex items-start gap-2">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#E6F1FB] text-[#0C447C] border border-[#85B7EB] dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800 shrink-0 mt-0.5">
                        Tilawah
                      </span>
                      <div>
                        <div className="text-xs text-slate-800 dark:text-slate-200 leading-snug">{formatQuranTask(dayData.tilawah)}</div>
                        {dayData.tilawah?.keterangan && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{dayData.tilawah.keterangan}</div>
                        )}
                      </div>
                    </div>
                  )}
                  {hasMurojaah && (
                    <div className="flex items-start gap-2">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#EEEDFE] text-[#3C3489] border border-[#AFA9EC] dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800 shrink-0 mt-0.5">
                        Muroja'ah
                      </span>
                      <div>
                        <div className="text-xs text-slate-800 dark:text-slate-200 leading-snug">{formatQuranTask(dayData.murojaah)}</div>
                        {dayData.murojaah?.keterangan && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{dayData.murojaah.keterangan}</div>
                        )}
                      </div>
                    </div>
                  )}
                  {hasZiyadah && (
                    <div className="flex items-start gap-2">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#EAF3DE] text-[#27500A] border border-[#97C459] dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800 shrink-0 mt-0.5">
                        Ziyadah
                      </span>
                      <div>
                        <div className="text-xs text-slate-800 dark:text-slate-200 leading-snug">{formatQuranTask(dayData.ziyadah)}</div>
                        {dayData.ziyadah?.keterangan && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{dayData.ziyadah.keterangan}</div>
                        )}
                      </div>
                    </div>
                  )}
                  {dayData.catatan && (
                    <div className="text-[11px] bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg border border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 italic mt-1">
                      📝 {dayData.catatan}
                    </div>
                  )}
                </div>`;

const kegiataNew = `                {/* Kegiatan - Per Sesi */}
                {(() => {
                  const tilawahList = getSesiList(dayData.tilawahSesi, dayData.tilawah, 'tilawah');
                  const murojaahList = getSesiList(dayData.murojaahSesi, dayData.murojaah, 'murojaah');
                  const hasZiyadah = !!(dayData.ziyadah?.juz || dayData.ziyadah?.surat);
                  const hasAny = tilawahList.length > 0 || murojaahList.length > 0 || hasZiyadah || dayData.catatan;
                  if (!hasAny) return null;
                  return (
                    <>
                      <div className="h-[1px] bg-slate-100 dark:bg-slate-800 my-3"></div>
                      <div className="flex flex-col gap-2">
                        {/* Tilawah sesi */}
                        {tilawahList.map((sesi: any, i: number) => (
                          <div key={i} className="flex items-start gap-2">
                            <div className="shrink-0 mt-0.5">
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#E6F1FB] text-[#0C447C] border border-[#85B7EB] dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800 block">
                                📚 Tilawah
                              </span>
                              {sesi.waktu && <span className="text-[9px] text-slate-400 dark:text-slate-500 mt-0.5 block">{sesi.waktu}</span>}
                            </div>
                            <div>
                              <div className="text-xs text-slate-800 dark:text-slate-200 leading-snug font-medium">{formatQuranTask(sesi) || '—'}</div>
                            </div>
                          </div>
                        ))}
                        {/* Murojaah sesi */}
                        {murojaahList.map((sesi: any, i: number) => (
                          <div key={i} className="flex items-start gap-2">
                            <div className="shrink-0 mt-0.5">
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#EEEDFE] text-[#3C3489] border border-[#AFA9EC] dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800 block">
                                🔁 Muroja'ah
                              </span>
                              {sesi.waktu && <span className="text-[9px] text-slate-400 dark:text-slate-500 mt-0.5 block">{sesi.waktu}</span>}
                            </div>
                            <div>
                              <div className="text-xs text-slate-800 dark:text-slate-200 leading-snug font-medium">{formatQuranTask(sesi) || '—'}</div>
                              {sesi.keterangan && <div className="text-[10px] text-slate-500 dark:text-slate-400 italic">{sesi.keterangan}</div>}
                            </div>
                          </div>
                        ))}
                        {/* Ziyadah */}
                        {hasZiyadah && (
                          <div className="flex items-start gap-2">
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#EAF3DE] text-[#27500A] border border-[#97C459] dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800 shrink-0 mt-0.5">
                              🌱 Ziyadah
                            </span>
                            <div>
                              <div className="text-xs text-slate-800 dark:text-slate-200 leading-snug font-medium">{formatQuranTask(dayData.ziyadah)}</div>
                              {dayData.ziyadah?.keterangan && <div className="text-[10px] text-slate-500 italic">{dayData.ziyadah.keterangan}</div>}
                            </div>
                          </div>
                        )}
                        {dayData.catatan && (
                          <div className="text-[11px] bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg border border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 italic mt-1">
                            📝 {dayData.catatan}
                          </div>
                        )}
                      </div>
                    </>
                  );
                })()}`;

hist = hist.replace(kegiataOld, kegiataNew);

// 2c. Update hasTilawah/hasMurojaah checks in Card view
hist = hist.replace(
  `const hasTilawah = !!(dayData.tilawah?.juz || dayData.tilawah?.surat);
            const hasMurojaah = !!(dayData.murojaah?.juz || dayData.murojaah?.surat);
            const hasZiyadah = !!(dayData.ziyadah?.juz || dayData.ziyadah?.surat);`,
  `const _tilawahList = getSesiList(dayData.tilawahSesi, dayData.tilawah, 'tilawah');
            const _murojaahList = getSesiList(dayData.murojaahSesi, dayData.murojaah, 'murojaah');
            const hasTilawah = _tilawahList.length > 0;
            const hasMurojaah = _murojaahList.length > 0;
            const hasZiyadah = !!(dayData.ziyadah?.juz || dayData.ziyadah?.surat);`
);

// 2d. Update table view tilawah cell to show multiple sessions
hist = hist.replace(
  `                      {dayData.tilawah?.juz || dayData.tilawah?.surat ? (
                        <>
                          <div className="inline-block text-[10px] px-1.5 py-0.5 rounded bg-[#E6F1FB] text-[#0C447C] dark:bg-blue-900/30 dark:text-blue-300 mb-1 leading-tight">
                            {formatQuranTask(dayData.tilawah)?.replace('Juz ', 'J').replace('Surat ', '')}
                          </div>
                          {dayData.tilawah?.keterangan && <div className="text-[9px] text-slate-500 line-clamp-1">{dayData.tilawah.keterangan}</div>}
                        </>
                      ) : <span className="text-slate-300 dark:text-slate-600">-</span>}`,
  `{(() => {
                          const tList = getSesiList(dayData.tilawahSesi, dayData.tilawah, 'tilawah');
                          if (tList.length === 0) return <span className="text-slate-300 dark:text-slate-600">-</span>;
                          return <>{tList.map((s: any, i: number) => (
                            <div key={i} className="mb-1">
                              <div className="inline-block text-[10px] px-1.5 py-0.5 rounded bg-[#E6F1FB] text-[#0C447C] dark:bg-blue-900/30 dark:text-blue-300 leading-tight">
                                {s.waktu ? <span className="font-semibold">{s.waktu}: </span> : null}{formatQuranTask(s)?.replace('Juz ', 'J')}
                              </div>
                            </div>
                          ))}</>;
                        })()}`
);

// 2e. Update table view murojaah cell
hist = hist.replace(
  `                      {dayData.murojaah?.juz || dayData.murojaah?.surat ? (
                        <>
                          <div className="inline-block text-[10px] px-1.5 py-0.5 rounded bg-[#EEEDFE] text-[#3C3489] dark:bg-indigo-900/30 dark:text-indigo-300 mb-1 leading-tight">
                            {formatQuranTask(dayData.murojaah)?.replace('Juz ', 'J').replace('Surat ', '')}
                          </div>
                          {dayData.murojaah?.keterangan && <div className="text-[9px] text-slate-500 line-clamp-1">{dayData.murojaah.keterangan}</div>}
                        </>
                      ) : <span className="text-slate-300 dark:text-slate-600">-</span>}`,
  `{(() => {
                          const mList = getSesiList(dayData.murojaahSesi, dayData.murojaah, 'murojaah');
                          if (mList.length === 0) return <span className="text-slate-300 dark:text-slate-600">-</span>;
                          return <>{mList.map((s: any, i: number) => (
                            <div key={i} className="mb-1">
                              <div className="inline-block text-[10px] px-1.5 py-0.5 rounded bg-[#EEEDFE] text-[#3C3489] dark:bg-indigo-900/30 dark:text-indigo-300 leading-tight">
                                {s.waktu ? <span className="font-semibold">{s.waktu}: </span> : null}{formatQuranTask(s)?.replace('Juz ', 'J')}
                              </div>
                              {s.keterangan && <div className="text-[9px] text-slate-500">{s.keterangan}</div>}
                            </div>
                          ))}</>;
                        })()}`
);

fs.writeFileSync(histPath, hist);
console.log('HolidayTaskHistory.tsx updated successfully');
console.log('Done!');
