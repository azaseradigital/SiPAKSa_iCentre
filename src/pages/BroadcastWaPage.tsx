import React, { useState, useMemo } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useStudentData } from "@/hooks/useStudentData";
import { Skeleton } from "@/components/ui/skeleton";
import { MessageCircle, Users, Send, Copy, ChevronLeft, Phone, Filter, Megaphone, RefreshCw, Search } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useConfirm } from "@/components/layout";
import { useNotifications } from "@/contexts/NotificationContext";
import { useAuth } from "@/contexts/AuthContext";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";

const TEMPLATES = [
  {
    id: "libur",
    icon: "🏖️",
    label: "Pengumuman Libur",
    text: "Assalamu'alaikum Wr. Wb.\n\nYth. Bapak/Ibu Wali Santri,\n\nKami informasikan bahwa santri putra-putri Bapak/Ibu akan *LIBUR* pada:\n📅 Tanggal: [ISI TANGGAL]\n📝 Keterangan: [ISI KETERANGAN]\n\nMohon untuk menjemput santri pada:\n🕐 Pukul: [ISI JAM]\n📍 Lokasi: [ISI LOKASI]\n\nTerima kasih atas perhatian Bapak/Ibu.\n\nWassalamu'alaikum Wr. Wb.\n_Tim Attauhid_",
  },
  {
    id: "pengumuman",
    icon: "📣",
    label: "Pengumuman Umum",
    text: "Assalamu'alaikum Wr. Wb.\n\nYth. Bapak/Ibu Wali Santri,\n\nKami sampaikan informasi penting berikut:\n\n[ISI PENGUMUMAN]\n\nUntuk informasi lebih lanjut, silakan hubungi pihak sekolah.\n\nTerima kasih.\nWassalamu'alaikum Wr. Wb.\n_Tim Attauhid_",
  },
  {
    id: "hafalan",
    icon: "📖",
    label: "Laporan Hafalan",
    text: "Assalamu'alaikum Wr. Wb.\n\nYth. Bapak/Ibu Wali Santri,\n\nKami sampaikan laporan perkembangan hafalan santri bulan ini:\n\n📊 Total Hafalan: [ISI TOTAL] Juz\n✅ Setoran Bulan Ini: [ISI SETORAN]\n📝 Catatan Guru: [ISI CATATAN]\n\nMohon dukungan Bapak/Ibu untuk terus memotivasi dan muroja'ah hafalan di rumah.\n\nJazakumullahu Khairan.\nWassalamu'alaikum Wr. Wb.\n_Tim Tahfizh Attauhid_",
  },
  {
    id: "pelanggaran",
    icon: "⚠️",
    label: "Peringatan Pelanggaran",
    text: "Assalamu'alaikum Wr. Wb.\n\nYth. Bapak/Ibu Wali Santri,\n\nKami informasikan bahwa putra/putri Bapak/Ibu telah melakukan pelanggaran tata tertib:\n\n📋 Jenis Pelanggaran: [ISI JENIS]\n📅 Tanggal: [ISI TANGGAL]\n⚡ Poin: [ISI POIN]\n\nKami mohon kerjasama Bapak/Ibu untuk memberikan pembinaan di rumah.\n\nTerima kasih.\nWassalamu'alaikum Wr. Wb.\n_Tim Kesiswaan Attauhid_",
  },
  {
    id: "kegiatan",
    icon: "📅",
    label: "Undangan Kegiatan",
    text: "Assalamu'alaikum Wr. Wb.\n\nYth. Bapak/Ibu Wali Santri,\n\nKami mengundang Bapak/Ibu untuk hadir dalam:\n\n🎉 Kegiatan: [ISI NAMA KEGIATAN]\n📅 Hari/Tanggal: [ISI TANGGAL]\n🕐 Pukul: [ISI JAM]\n📍 Tempat: [ISI TEMPAT]\n👔 Pakaian: [ISI PAKAIAN]\n\nKehadiran Bapak/Ibu sangat kami harapkan.\n\nWassalamu'alaikum Wr. Wb.\n_Panitia Attauhid_",
  },
];

function toWaNumber(phone: string): string {
  let num = String(phone).trim().replace(/[\s\-\(\)\+]/g, "");
  if (num.startsWith("62")) return num;
  if (num.startsWith("0")) return "62" + num.slice(1);
  return "62" + num;
}

type Recipient = { nama: string; namaAyah?: string; namaIbu?: string; hpOrtu: string; kelas: string; tingkat: string; waNum: string };

export default function BroadcastWaPage() {
  const { students, loading, institutions, dormitoryOptions } = useStudentData({ includeInactive: false });
  const { toast } = useToast();
  const confirm = useConfirm();
  const { notifyAdmins } = useNotifications();
  const { displayName, currentUser } = useAuth();

  const [selectedInst, setSelectedInst] = useState("all");
  const [selectedKelas, setSelectedKelas] = useState("all");
  const [selectedAsrama, setSelectedAsrama] = useState("all");
  const [message, setMessage] = useState(TEMPLATES[0].text);
  const [selectedTemplate, setSelectedTemplate] = useState("libur");
  const [sendIndex, setSendIndex] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const availableKelas = useMemo(() => {
    const filtered = selectedInst === "all" ? students : students.filter(s => (s.tingkat || "") === selectedInst);
    return [...new Set(filtered.map(s => s.kelas).filter(Boolean))].sort() as string[];
  }, [students, selectedInst]);

  const recipients = useMemo<Recipient[]>(() => {
    let filtered = students.filter(s => s.hpOrtu && s.status !== "Lulus" && s.status !== "Non-Aktif");
    if (selectedInst !== "all") filtered = filtered.filter(s => (s.tingkat || "") === selectedInst);
    if (selectedKelas !== "all") filtered = filtered.filter(s => s.kelas === selectedKelas);
    if (selectedAsrama !== "all") filtered = filtered.filter(s => (s.dormitory || "Non Asrama") === selectedAsrama);
    
    if (searchQuery.trim() !== "") {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(s => 
        (s.nama || "").toLowerCase().includes(q) || 
        (s.nis || "").toLowerCase().includes(q) ||
        (s.hpOrtu || "").includes(q)
      );
    }

    const seen = new Set<string>();
    const result: Recipient[] = [];
    for (const s of filtered) {
      const numbers = s.hpOrtu!.split(/[\/,\;]/).map(n => n.trim()).filter(Boolean);
      for (const num of numbers) {
        const waNum = toWaNumber(num);
        if (waNum && waNum.length >= 9 && !seen.has(waNum)) {
          seen.add(waNum);
          result.push({ 
            nama: s.nama || "", 
            namaAyah: s.namaAyah, 
            namaIbu: s.namaIbu, 
            hpOrtu: num, 
            kelas: s.kelas || "", 
            tingkat: s.tingkat || "", 
            waNum 
          });
        }
      }
    }
    return result.sort((a, b) => a.nama.localeCompare(b.nama));
  }, [students, selectedInst, selectedKelas, selectedAsrama, searchQuery]);

  const handleSelectTemplate = (id: string) => {
    const tmpl = TEMPLATES.find(t => t.id === id);
    if (tmpl) { setSelectedTemplate(id); setMessage(tmpl.text); }
  };

  const handleOpenWa = (r: Recipient) => {
    window.open(`https://wa.me/${r.waNum}?text=${encodeURIComponent(message)}`, "_blank");
  };

  const handleSendAll = async () => {
    if (recipients.length === 0) return;
    const lanjut = await confirm({
      title: `Buka ${recipients.length} tab WhatsApp berurutan?`,
      description: 'Pastikan pop-up diizinkan di browser.',
      confirmLabel: 'Lanjutkan',
      tone: 'primary',
    });
    if (!lanjut) return;
    for (let i = 0; i < recipients.length; i++) {
      setSendIndex(i);
      window.open(`https://wa.me/${recipients[i].waNum}?text=${encodeURIComponent(message)}`, "_blank");
      await new Promise(r => setTimeout(r, 800));
    }
    setSendIndex(null);
    toast({ title: `✅ Selesai! ${recipients.length} WA dibuka.`, variant: "success" });
    const sender = displayName || currentUser?.email || 'Admin';
    await notifyAdmins(
      `Broadcast WA: ${recipients.length} penerima oleh ${sender}`,
      'info',
      '/broadcast-wa'
    );
  };

  const handleCopyNumbers = () => {
    navigator.clipboard.writeText(recipients.map(r => r.waNum).join("\n"));
    toast({ title: `📋 ${recipients.length} nomor disalin`, variant: "success" });
  };

  const handleCopyAll = () => {
    const text = recipients.map((r, i) => `${i + 1}. ${r.nama} (${r.kelas} ${r.tingkat}) - ${r.hpOrtu}`).join("\n");
    navigator.clipboard.writeText(text);
    toast({ title: `📋 Daftar ${recipients.length} penerima disalin`, variant: "success" });
  };

  if (loading) return <div className="p-8"><Skeleton className="h-96 w-full rounded-3xl" /></div>;

  return (
    <div className="w-full px-4 md:px-6 py-4 md:py-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button onClick={() => window.history.back()} className="w-10 h-10 rounded-full bg-slate-200/50 text-slate-600 flex items-center justify-center hover:bg-slate-300 transition-all shrink-0">
          <ChevronLeft size={20} />
        </button>
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-emerald-800 flex items-center gap-2">
            <MessageCircle className="w-7 h-7 text-emerald-600" /> Broadcast WA Wali Santri
          </h1>
          <p className="text-gray-500 text-sm mt-0.5">Kirim pesan WhatsApp ke wali santri berdasarkan filter</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* LEFT */}
        <div className="lg:col-span-3 space-y-5">
          {/* Filter */}
          <Card className="rounded-2xl shadow-sm border-none bg-white/90">
            <CardHeader className="pb-2 pt-5 px-5">
              <div className="flex items-center gap-2 font-bold text-slate-700 text-sm">
                <Filter className="w-4 h-4" /> Filter Penerima
              </div>
            </CardHeader>
            <CardContent className="px-5 pb-5">
              <div className="flex flex-wrap gap-3 items-center w-full">
                <Select value={selectedInst} onValueChange={v => { setSelectedInst(v); setSelectedKelas("all"); }}>
                  <SelectTrigger className="h-9 w-36 bg-slate-50 rounded-lg text-xs flex-shrink-0">
                    <SelectValue placeholder="Semua Lembaga" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Semua Lembaga</SelectItem>
                    {institutions.map(i => <SelectItem key={i} value={i}>{i}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={selectedKelas} onValueChange={setSelectedKelas}>
                  <SelectTrigger className="h-9 w-32 bg-slate-50 rounded-lg text-xs flex-shrink-0">
                    <SelectValue placeholder="Semua Kelas" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Semua Kelas</SelectItem>
                    {availableKelas.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Select value={selectedAsrama} onValueChange={setSelectedAsrama}>
                  <SelectTrigger className="h-9 w-36 bg-slate-50 rounded-lg text-xs flex-shrink-0">
                    <SelectValue placeholder="Semua Asrama" />
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="all">Semua Asrama</SelectItem>
                    {dormitoryOptions.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                  </SelectContent>
                </Select>

                <div className="relative flex-1 min-w-[200px]">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder="Cari nama santri..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="h-9 rounded-lg text-xs bg-slate-50 border-slate-200 pl-9 pr-3 focus-visible:ring-emerald-500"
                  />
                </div>

                <Badge className="h-9 px-3 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-sm shrink-0">
                  <Users className="w-3.5 h-3.5 mr-1.5" />{recipients.length} Penerima
                </Badge>
              </div>
            </CardContent>
          </Card>

          {/* Template + Pesan */}
          <Card className="rounded-2xl shadow-sm border-none bg-white/90">
            <CardHeader className="pb-2 pt-5 px-5">
              <div className="flex items-center gap-2 font-bold text-slate-700 text-sm">
                <Megaphone className="w-4 h-4" /> Template &amp; Isi Pesan
              </div>
            </CardHeader>
            <CardContent className="px-5 pb-5 space-y-4">
              <div className="flex flex-wrap gap-2">
                {TEMPLATES.map(t => (
                  <button key={t.id} onClick={() => handleSelectTemplate(t.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${selectedTemplate === t.id ? "bg-emerald-600 text-white border-emerald-600 shadow-sm" : "bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-300 hover:text-emerald-700"}`}>
                    {t.icon} {t.label}
                  </button>
                ))}
              </div>
              <Textarea value={message} onChange={e => setMessage(e.target.value)} rows={14}
                className="font-mono text-sm resize-none rounded-xl border-slate-200 focus:border-emerald-400 bg-slate-50"
                placeholder="Tulis pesan di sini..." />
              <p className="text-xs text-slate-400">{message.length} karakter • Ganti teks [ISI ...] sebelum mengirim</p>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT */}
        <div className="lg:col-span-2 space-y-4">
          {/* Action */}
          <Card className="rounded-2xl shadow-sm border-none bg-white/90">
            <CardContent className="p-5 space-y-3">
              <h3 className="font-bold text-slate-700 flex items-center gap-2 text-sm"><Send className="w-4 h-4" /> Kirim Pesan</h3>
              <Button onClick={handleSendAll} disabled={recipients.length === 0 || sendIndex !== null}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold h-11 rounded-xl shadow-md">
                {sendIndex !== null ? (
                  <><RefreshCw className="w-4 h-4 mr-2 animate-spin" /> Membuka {sendIndex + 1}/{recipients.length}...</>
                ) : (
                  <><MessageCircle className="w-4 h-4 mr-2" /> Buka Semua WA ({recipients.length})</>
                )}
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={handleCopyNumbers} disabled={recipients.length === 0} className="h-9 rounded-xl text-xs font-semibold border-slate-200">
                  <Copy className="w-3.5 h-3.5 mr-1.5" /> Salin Nomor
                </Button>
                <Button variant="outline" onClick={handleCopyAll} disabled={recipients.length === 0} className="h-9 rounded-xl text-xs font-semibold border-slate-200">
                  <Copy className="w-3.5 h-3.5 mr-1.5" /> Salin Daftar
                </Button>
              </div>
              {recipients.length === 0 && <p className="text-xs text-slate-400 text-center py-1">Tidak ada penerima dengan nomor HP</p>}
            </CardContent>
          </Card>

          {/* Daftar Penerima */}
          <Card className="rounded-2xl shadow-sm border-none bg-white/90">
            <CardHeader className="pb-2 pt-5 px-5">
              <div className="flex items-center justify-between">
                <div className="font-bold text-slate-700 flex items-center gap-2 text-sm"><Phone className="w-4 h-4" /> Daftar Penerima</div>
                <Badge className="bg-emerald-100 text-emerald-700 text-xs border-0">{recipients.length} nomor unik</Badge>
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <ScrollArea className="h-[420px] pr-2">
                <div className="space-y-1.5">
                  {recipients.length === 0 ? (
                    <div className="text-center py-12 text-slate-400">
                      <Users className="w-10 h-10 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">Tidak ada penerima</p>
                      <p className="text-xs mt-1">Pastikan santri memiliki nomor HP Ortu</p>
                    </div>
                  ) : recipients.map((r, i) => (
                    <div key={r.waNum} className={`flex items-center justify-between p-2.5 rounded-xl transition-all ${sendIndex === i ? "bg-emerald-100 border border-emerald-300" : "bg-slate-50 hover:bg-slate-100"}`}>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-800 truncate">{r.nama}</p>
                        <p className="text-[10px] text-slate-500">{r.kelas} {r.tingkat} • {r.hpOrtu}</p>
                      </div>
                      <button onClick={() => handleOpenWa(r)} title={`Chat WA: ${r.hpOrtu}`}
                        className="ml-2 w-8 h-8 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shrink-0 transition-colors shadow-sm">
                        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-white" xmlns="http://www.w3.org/2000/svg">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
