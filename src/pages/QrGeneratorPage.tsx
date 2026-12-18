import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QRCodeSVG } from 'qrcode.react';
import { Download, QrCode, Users, BookOpen, Calendar, Clock, LogOut } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import {
  getKegiatanByKategori,
  getAllKegiatan,
  getUsersByRole,
  addKegiatan,
  KegiatanData,
  UserData
} from '@/services/absenPtkService';

const QrGeneratorPage = () => {
  const { toast } = useToast();

  // State untuk form
  const [selectedGuru, setSelectedGuru] = useState<string>('');
  const [selectedKegiatan, setSelectedKegiatan] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<'hadir' | 'izin' | 'sakit' | 'alpha'>('hadir');
  const [qrType, setQrType] = useState<'personal' | 'general' | 'pulang'>('general');

  // State untuk data
  const [guruList, setGuruList] = useState<UserData[]>([]);
  const [kegiatanList, setKegiatanList] = useState<KegiatanData[]>([]);
  const [kegiatanMessage, setKegiatanMessage] = useState<string>('');
  const [isAddingDefaultKegiatan, setIsAddingDefaultKegiatan] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // State untuk QR code
  const [qrData, setQrData] = useState<string>('');
  const [qrGenerated, setQrGenerated] = useState<boolean>(false);

  // Load data awal
  useEffect(() => {
    loadInitialData();
  }, []);

  const loadInitialData = async () => {
    try {
      setIsLoading(true);

      // Load data guru
      const guruData = await getUsersByRole('guru');
      setGuruList(guruData);

      // Load semua kegiatan aktif (tanpa filter kategori)
      const kegiatanData = await getAllKegiatan();
      const activeKegiatan = kegiatanData.filter(k => k.aktif);
      setKegiatanList(activeKegiatan);
      setKegiatanMessage(
        activeKegiatan.length === 0
          ? 'Belum ada kegiatan aktif. Silakan tambah kegiatan di halaman admin atau gunakan tombol Tambahkan Kegiatan Default.'
          : ''
      );

    } catch (error) {
      console.error('Error loading data:', error);
      toast({
        title: 'Error',
        description: 'Gagal memuat data',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };

  const addDefaultKegiatan = async () => {
    try {
      setIsAddingDefaultKegiatan(true);

      // Kegiatan default PTK
      const defaultKegiatan: Array<{ nama: string; kategori: 'tahsin' | 'ptk'; aktif: boolean }> = [
        { nama: 'Tahsin Al-Qur\'an', kategori: 'ptk', aktif: true },
        { nama: 'Dauroh', kategori: 'ptk', aktif: true },
        { nama: 'Piket Sambut Santri', kategori: 'ptk', aktif: true }
      ];

      for (const kegiatan of defaultKegiatan) {
        await addKegiatan(kegiatan);
      }

      toast({
        title: 'Kegiatan Default Ditambahkan',
        description: 'Kegiatan PTK default telah ditambahkan dan siap digunakan untuk generate QR.',
        variant: 'default'
      });

      await loadInitialData();
    } catch (error) {
      console.error('Error adding default kegiatan:', error);
      toast({
        title: 'Error',
        description: 'Gagal menambahkan kegiatan default.',
        variant: 'destructive'
      });
    } finally {
      setIsAddingDefaultKegiatan(false);
    }
  };

  // Generate QR Code
  const generateQrCode = () => {
    if (!selectedKegiatan) {
      toast({
        title: 'Error',
        description: 'Harap pilih kegiatan',
        variant: 'destructive'
      });
      return;
    }

    if (qrType === 'personal' && !selectedGuru) {
      toast({
        title: 'Error',
        description: 'Harap pilih guru untuk QR code personal',
        variant: 'destructive'
      });
      return;
    }

    let qrCodeData: string;

    if (qrType === 'personal') {
      // Format: ABSEN:{userId}:{kegiatanId}:{status}
      qrCodeData = `ABSEN:${selectedGuru}:${selectedKegiatan}:${selectedStatus}`;
    } else if (qrType === 'pulang') {
      // Format: ABSEN_PULANG:{kegiatanId}
      qrCodeData = `ABSEN_PULANG:${selectedKegiatan}`;
    } else {
      // Format: ABSEN_GENERAL:{kegiatanId}:{status}
      qrCodeData = `ABSEN_GENERAL:${selectedKegiatan}:${selectedStatus}`;
    }

    setQrData(qrCodeData);
    setQrGenerated(true);

    toast({
      title: 'QR Code Berhasil Dibuat',
      description: qrType === 'personal'
        ? 'QR code personal siap untuk di-scan'
        : qrType === 'pulang'
        ? 'QR code pulang siap di-scan untuk mencatat jam pulang guru'
        : 'QR code umum siap untuk di-scan oleh semua guru',
      variant: 'default'
    });
  };

  // Download QR Code sebagai PNG
  const downloadQrCode = () => {
    if (!qrGenerated) return;

    const svg = document.getElementById('qr-code-svg');
    if (!svg) return;

    // Convert SVG to canvas
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    img.onload = () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx?.drawImage(img, 0, 0);

      // Download as PNG
      const link = document.createElement('a');
      link.download = `qr-absensi-${selectedGuru}-${selectedKegiatan}.png`;
      link.href = canvas.toDataURL();
      link.click();
    };

    // Convert SVG to data URL
    const svgData = new XMLSerializer().serializeToString(svg);
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    img.src = URL.createObjectURL(svgBlob);
  };

  // Get selected guru details
  const getSelectedGuruDetails = () => {
    return guruList.find(g => g.uid === selectedGuru);
  };

  // Get selected kegiatan details
  const getSelectedKegiatanDetails = () => {
    return kegiatanList.find(k => k.id === selectedKegiatan);
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Generator QR Code Absensi PTK</h1>
        <p className="text-gray-600 mt-2">
          Buat QR code untuk absensi kegiatan Pendidik dan Tenaga Kependidikan (Tahsin, Dauroh, Piket, dll)
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Form Generator */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <QrCode className="h-5 w-5" />
                QR Absensi Kegiatan PTK
              </CardTitle>
              <CardDescription>
                Generate QR code untuk absensi kegiatan Pendidik dan Tenaga Kependidikan
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* Tipe QR Code */}
                <div className="space-y-2">
                  <Label htmlFor="qr-type">Tipe QR Code</Label>
                  <Select value={qrType} onValueChange={(v) => setQrType(v as 'personal' | 'general' | 'pulang')}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih tipe QR code" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="general">
                        <div className="flex flex-col">
                          <span className="font-medium">QR Code Masuk (Umum)</span>
                          <span className="text-sm text-gray-500">Scan untuk mencatat kehadiran semua guru</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="pulang">
                        <div className="flex flex-col">
                          <span className="font-medium">QR Code Pulang</span>
                          <span className="text-sm text-gray-500">Scan untuk mencatat jam pulang guru</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="personal">
                        <div className="flex flex-col">
                          <span className="font-medium">QR Code Personal</span>
                          <span className="text-sm text-gray-500">QR khusus untuk satu guru</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Pilih Guru - hanya tampil untuk QR personal */}
                {qrType === 'personal' && (
                  <div className="space-y-2">
                    <Label htmlFor="guru">Pilih Guru</Label>
                    <Select value={selectedGuru} onValueChange={setSelectedGuru}>
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih guru..." />
                      </SelectTrigger>
                      <SelectContent>
                        {guruList.map((guru) => (
                          <SelectItem key={guru.uid} value={guru.uid}>
                            <div className="flex flex-col">
                              <span className="font-medium">{guru.displayName}</span>
                              <span className="text-sm text-gray-500">{guru.jabatan}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* Pilih Kegiatan */}
                <div className="space-y-2">
                  <Label htmlFor="kegiatan">Pilih Kegiatan</Label>
                  <Select value={selectedKegiatan} onValueChange={setSelectedKegiatan} disabled={kegiatanList.length === 0}>
                    <SelectTrigger>
                      <SelectValue placeholder={kegiatanList.length === 0 ? "Belum ada kegiatan" : "Pilih kegiatan..."} />
                    </SelectTrigger>
                    <SelectContent>
                      {kegiatanList.map((kegiatan) => (
                        <SelectItem key={kegiatan.id} value={kegiatan.id}>
                          {kegiatan.nama}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {kegiatanMessage && (
                    <div className="space-y-2">
                      <p className="text-sm text-rose-600">{kegiatanMessage}</p>
                      <Button
                        onClick={addDefaultKegiatan}
                        disabled={isAddingDefaultKegiatan}
                        variant="outline"
                        size="sm"
                        className="w-full text-xs border-dashed border-rose-300 text-rose-600 hover:bg-rose-50"
                      >
                        {isAddingDefaultKegiatan
                          ? 'Menambahkan...'
                          : '+ Tambahkan Kegiatan Default PTK'}
                      </Button>
                    </div>
                  )}
                </div>

                {/* Status Kehadiran */}
                <div className="space-y-2">
                  <Label htmlFor="status">Status Kehadiran</Label>
                  <Select value={selectedStatus} onValueChange={(v) => setSelectedStatus(v as any)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Pilih status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hadir">Hadir</SelectItem>
                      <SelectItem value="izin">Izin</SelectItem>
                      <SelectItem value="sakit">Sakit</SelectItem>
                      <SelectItem value="alpha">Alpha</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Generate Button */}
                <Button
                  onClick={generateQrCode}
                  disabled={isLoading || !selectedKegiatan || (qrType === 'personal' && !selectedGuru)}
                  className="w-full"
                  size="lg"
                >
                  <QrCode className="h-4 w-4 mr-2" />
                  Generate QR Code {qrType === 'general' ? 'Umum' : 'Personal'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* QR Code Display */}
        <div>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <QrCode className="h-5 w-5" />
                QR Code Absensi
              </CardTitle>
              <CardDescription>
                {qrGenerated ? 'QR code siap untuk di-scan' : 'Generate QR code terlebih dahulu'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                {/* QR Code Display */}
                <div className="flex justify-center">
                  {qrGenerated ? (
                    <div className="p-4 bg-white border rounded-lg">
                      <QRCodeSVG
                        id="qr-code-svg"
                        value={qrData}
                        size={256}
                        level="M"
                        includeMargin={true}
                      />
                    </div>
                  ) : (
                    <div className="w-64 h-64 border-2 border-dashed border-gray-300 rounded-lg flex items-center justify-center text-gray-500">
                      <div className="text-center">
                        <QrCode className="h-12 w-12 mx-auto mb-2" />
                        <p>QR Code akan muncul di sini</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* QR Code Info */}
                {qrGenerated && (
                  <div className="space-y-4">
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <h4 className="font-medium mb-2">Informasi QR Code:</h4>
                      <div className="space-y-2 text-sm">
                        {qrType === 'personal' && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Guru:</span>
                            <span className="font-medium">{getSelectedGuruDetails()?.displayName}</span>
                          </div>
                        )}
                        {qrType === 'general' && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Tipe:</span>
                            <span className="font-medium">QR Code Umum (untuk semua guru)</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span className="text-gray-600">Kegiatan:</span>
                          <span className="font-medium">{getSelectedKegiatanDetails()?.nama}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Status:</span>
                          <span className="font-medium capitalize">{selectedStatus}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Format:</span>
                          <span className="font-medium font-mono text-xs">
                            {qrType === 'personal' ? 'ABSEN:{userId}:{kegiatanId}:{status}' : 'ABSEN_GENERAL:{kegiatanId}:{status}'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-gray-500 bg-blue-50 p-3 rounded-lg">
                      <p><strong>Cara menggunakan:</strong></p>
                      <ol className="list-decimal list-inside mt-1 space-y-1">
                        <li>Buka halaman Absen PTK (/absen-ptk)</li>
                        <li>Klik tombol "Scan QR" di bagian Pilih Guru</li>
                        <li>Arahkan kamera ke QR code ini</li>
                        {qrType === 'general' ? (
                          <li>Semua guru yang hadir dapat scan QR code ini</li>
                        ) : (
                          <li>Hanya guru yang dipilih yang dapat menggunakan QR code ini</li>
                        )}
                        <li>Data akan otomatis terisi sesuai dengan user yang login</li>
                      </ol>
                    </div>

                    {/* Download Button */}
                    <Button
                      onClick={downloadQrCode}
                      variant="outline"
                      className="w-full flex items-center gap-2"
                    >
                      <Download className="h-4 w-4" />
                      Download QR Code (PNG)
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default QrGeneratorPage;