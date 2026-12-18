import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Link, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { auth } from '@/firebase-config';
import { useToast } from '@/components/ui/use-toast';
import { Eye, EyeOff, Loader2 } from 'lucide-react'; // Import Loader2
import { upsertUserProfile } from '@/services/userProfileService';
import { verifyStaffClaim, staffApi, type StaffMember } from '@/services/sipaksaApi';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { POSITION_OPTIONS } from '@/config/rolesConfig';

const RegisterPage = () => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedPosition, setSelectedPosition] = useState('');
  const [customPosition, setCustomPosition] = useState(''); // New state for custom position
  const [selectedInstitution, setSelectedInstitution] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const [claimCode, setClaimCode] = useState('');
  const [staffTerverifikasi, setStaffTerverifikasi] = useState<StaffMember | null>(null);
  const [verifying, setVerifying] = useState(false);

  const positions: string[] = POSITION_OPTIONS.filter(p => p !== 'Wali Santri'); // Wali Santri tidak register via form ini
  const institutions: string[] = ['MTA', 'SDITA', 'SMPITA', 'SMAITA'];

  // Email berubah = verifikasi lama tidak berlaku lagi.
  useEffect(() => {
    setStaffTerverifikasi(null);
  }, [email]);

  // Identitas staf diverifikasi SERVER (NIY / nomor HP), bukan dengan mengunduh
  // daftar staf ke browser — halaman ini publik.
  const handleVerifikasi = async () => {
    if (!email.trim() || claimCode.replace(/\D/g, '').length < 6) {
      toast({
        title: 'Data Belum Lengkap',
        description: 'Isi email dan kode pendaftaran (NIY atau nomor HP, minimal 6 digit).',
        variant: 'destructive',
      });
      return;
    }
    setVerifying(true);
    try {
      const claimed = await verifyStaffClaim(email.trim(), claimCode);
      setStaffTerverifikasi(claimed);
      const pos = claimed.position || '';
      if (pos && positions.includes(pos)) {
        setSelectedPosition(pos);
        setCustomPosition('');
      } else if (pos) {
        setSelectedPosition('Lainnya');
        setCustomPosition(pos);
      }
      if (claimed.institution && institutions.includes(claimed.institution)) {
        setSelectedInstitution(claimed.institution);
      }
      if (!fullName.trim()) setFullName(claimed.name || '');
      toast({
        title: 'Verifikasi Berhasil',
        description: `${claimed.name} — ${claimed.position || claimed.role || 'staf'}. Lanjutkan isi password lalu tekan Daftar.`,
      });
    } catch (err: any) {
      setStaffTerverifikasi(null);
      toast({
        title: 'Verifikasi Gagal',
        description: err?.message || 'Kode pendaftaran tidak dikenali. Hubungi admin.',
        variant: 'destructive',
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    if (!staffTerverifikasi) {
      toast({
        title: 'Verifikasi Dahulu',
        description: 'Tekan tombol Verifikasi di atas dan tunggu data staf Anda muncul sebelum mendaftar.',
        variant: 'destructive',
      });
      setLoading(false);
      return;
    }

    if (!fullName) {
      toast({
        title: 'Nama Lengkap Wajib Diisi',
        description: 'Mohon masukkan nama lengkap Anda.',
        variant: 'destructive',
      });
      setLoading(false); // Reset loading on early exit
      return;
    }
    if (password !== confirmPassword) {
      toast({
        title: 'Password Tidak Cocok',
        description: 'Pastikan password dan konfirmasi password sama.',
        variant: 'destructive',
      });
      setLoading(false);
      return;
    }
    if (!selectedPosition) {
      toast({
        title: 'Jabatan Wajib Diisi',
        description: 'Mohon pilih jabatan Anda.',
        variant: 'destructive',
      });
      setLoading(false);
      return;
    }
    if (selectedPosition === 'Lainnya' && !customPosition.trim()) {
      toast({
        title: 'Jabatan Kustom Wajib Diisi',
        description: 'Mohon masukkan jabatan kustom Anda.',
        variant: 'destructive',
      });
      setLoading(false);
      return;
    }
    if (!selectedInstitution) {
      toast({
        title: 'Lembaga Wajib Diisi',
        description: 'Mohon pilih lembaga Anda.',
        variant: 'destructive',
      });
      setLoading(false);
      return;
    }

    const claimed = staffTerverifikasi;
    try {
      const finalPosition = selectedPosition === 'Lainnya' ? customPosition.trim() : selectedPosition;

      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Sumber profil tunggal: Cloudflare D1 (lewat userProfileService).
      const role = claimed.role || 'user';

      if (user) {
        await updateProfile(user, {
          displayName: fullName,
        });

        // Penugasan disalin dari baris authorized_staff yang sudah diverifikasi.
        const preAssignments: Record<string, string> = {};
        if (claimed.assignedClass) preAssignments.assignedClass = claimed.assignedClass;
        if (claimed.assignedLembaga) preAssignments.assignedLembaga = claimed.assignedLembaga;
        if (claimed.assignedHalaqahId) preAssignments.assignedHalaqahId = claimed.assignedHalaqahId;
        if (claimed.assignedHalaqahName) preAssignments.assignedHalaqahName = claimed.assignedHalaqahName;
        if (claimed.assignedDormitory) preAssignments.assignedDormitory = claimed.assignedDormitory;
        if (claimed.dutyLocation) preAssignments.dutyLocation = claimed.dutyLocation;
        if (claimed.position) preAssignments.position = claimed.position;
        if (claimed.institution) preAssignments.institution = claimed.institution;
        if (claimed.gender) preAssignments.gender = claimed.gender;
        preAssignments.role = role;

        await upsertUserProfile(user.uid, {
          uid: user.uid,
          email: user.email,
          displayName: fullName,
          role: preAssignments.role || role,
          position: finalPosition, // Save final position
          phoneNumber: phoneNumber,
          institution: selectedInstitution,
          createdAt: new Date(),
          asramaAccess: [],
          roles: [],
          positions: [],
          permissions: ['view'],
          isActive: true,
          ...preAssignments
        });

        // Tautkan akun baru ke baris kepegawaian supaya role & penugasan orang
        // ini dibaca dari satu identitas. Gagal menaut tidak membatalkan akun.
        try {
          await staffApi.update(claimed.id, { authUid: user.uid });
        } catch (bindErr) {
          console.warn('Gagal menautkan auth_uid staf:', bindErr);
        }
      }

      toast({
        title: 'Pendaftaran berhasil',
        description: `Akun Anda telah dibuat dengan peran '${role}'. Silakan login.`,
        variant: 'success'
      });
      navigate('/login');
    } catch (error: any) {
      console.error("Firebase registration error:", error); // Log the actual Firebase error
      const sudahPunyaAkun = error?.code === 'auth/email-already-in-use';
      toast({
        title: 'Pendaftaran Gagal',
        description: sudahPunyaAkun
          ? 'Email ini sudah punya akun SiPAKSa. Silakan login, atau gunakan tombol reset password bila lupa.'
          : (error.message || 'Terjadi kesalahan. Mungkin password terlalu lemah.'),
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-white to-amber-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex justify-center mb-4">
            <img src="/sipaksa.png" alt="Ponpes IC At Tauhid" className="h-24" />
          </div>
          <CardTitle className="text-2xl">Daftar ke SiPAKSa</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRegister} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="fullName">Nama Lengkap</Label>
              <Input
                id="fullName"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Masukkan nama lengkap"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Masukkan email Anda"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="claimCode">Kode Pendaftaran</Label>
              <div className="space-y-2">
                <Input
                  id="claimCode"
                  type="text"
                  inputMode="numeric"
                  value={claimCode}
                  onChange={(e) => setClaimCode(e.target.value)}
                  placeholder="NIY atau nomor HP"
                />
                <p className="text-xs text-gray-500">
                  NIY atau nomor HP yang terdaftar di data kepegawaian. Tanyakan ke admin bila belum tahu.
                </p>
              </div>
              {staffTerverifikasi ? (
                <p className="text-sm text-green-700">
                  Terverifikasi sebagai <span className="font-medium">{staffTerverifikasi.name}</span>
                  {staffTerverifikasi.position ? ` — ${staffTerverifikasi.position}` : ''}
                </p>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={handleVerifikasi}
                  disabled={verifying}
                >
                  {verifying ? 'Memverifikasi...' : 'Verifikasi'}
                </Button>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Ulangi Password</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang password"
                  required
                />
                 <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-500"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="phoneNumber">No HP</Label>
              <Input
                id="phoneNumber"
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="Masukkan nomor telepon Anda"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="position">Jabatan</Label>
              <Select
                value={selectedPosition}
                onValueChange={(value) => {
                  setSelectedPosition(value);
                  if (value !== 'Lainnya') {
                    setCustomPosition('');
                  }
                }}
                required
              >
                <SelectTrigger id="position">
                  <SelectValue placeholder="Pilih Jabatan" />
                </SelectTrigger>
                <SelectContent>
                  {positions.map(pos => <SelectItem key={pos} value={pos}>{pos}</SelectItem>)}
                </SelectContent>
              </Select>
              {selectedPosition === 'Lainnya' && (
                <Input
                  id="customPosition"
                  type="text"
                  value={customPosition}
                  onChange={(e) => setCustomPosition(e.target.value)}
                  placeholder="Isi jabatan yang sesuai"
                  className="mt-2"
                  required
                />
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="institution">Lembaga</Label>
              <Select
                value={selectedInstitution}
                onValueChange={setSelectedInstitution}
                required
              >
                <SelectTrigger id="institution">
                  <SelectValue placeholder="Pilih Lembaga" />
                </SelectTrigger>
                <SelectContent>
                  {institutions.map(inst => <SelectItem key={inst} value={inst}>{inst}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? 'Memproses...' : 'Daftar'}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex justify-center">
          <p className="text-sm text-gray-600">
            Sudah punya akun?{' '}
            <Link to="/login" className="font-medium text-blue-600 hover:text-blue-500">
              Login disini
            </Link>
          </p>
        </CardFooter>
      </Card>
    </div>
  );
};

export default RegisterPage;