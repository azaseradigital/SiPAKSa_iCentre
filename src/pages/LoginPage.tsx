import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { signInWithEmailAndPassword, signOut, User } from "firebase/auth";
import { auth } from "@/firebase-config";
import { upsertUserProfile } from "@/services/userProfileService";
import { useToast } from "@/components/ui/use-toast";
import { Eye, EyeOff, HelpCircle, Building2, ChevronRight, ShieldCheck, AlertCircle, X, CheckCircle2, Copy, UserRound } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useLembaga, LembagaType, LEMBAGA_LIST } from "@/contexts/LembagaContext";
import { GoogleAuthService } from "@/services/googleAuthService";
import { loginWaliBySantriId, type WaliAccountChild } from "@/services/accountService";
import { resolveEffectiveRole } from "@/lib/authRole";
import { maskTanggalLahir, tanggalLahirLengkap } from "@/utils/tanggalLahirInput";
import { petunjukIdentitasSantri, petunjukTanggalLahirLogin } from "@/utils/formatLoginSantri";
import { FormatHint } from "@/components/FormatHint";

/**
 * Peran efektif dari profil D1. Akun ganda (guru sekaligus wali santri) memakai
 * role staf sebagai role utama, jadi tujuan login-nya dashboard staf.
 */
const buktiPeran = (email: string | null | undefined, profil: any) => resolveEffectiveRole({
  email,
  role: profil?.role,
  roles: profil?.roles,
  position: profil?.position,
  positions: profil?.positions,
  santriId: profil?.santriId,
  santriIds: profil?.santriIds,
});

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { currentUser, role, refreshProfile } = useAuth();
  const { activeLembaga, setActiveLembaga } = useLembaga();
  const inputRef = useRef<HTMLInputElement>(null);

  const searchParams = new URLSearchParams(location.search);
  const portalParam = searchParams.get('portal');
  const searchLembaga = searchParams.get('lembaga') as LembagaType;

  // Tujuan setelah login, diisi oleh ProtectedRoute (mis. /laporan-musyrif).
  // Hanya path internal yang diterima supaya tidak bisa dipakai sebagai open-redirect.
  const redirectAwal = (() => {
    const target = searchParams.get('redirect') || '';
    return target.startsWith('/') && !target.startsWith('//') ? target : '';
  })();
  const tujuanSetelahLogin = (bawaan: string) => {
    // Jika path tujuan adalah dashboard/portal wali tapi login sebagai staf, abaikan redirect wali
    if (redirectAwal && (redirectAwal.startsWith('/ortu-') || redirectAwal.startsWith('/ppak'))) {
      return bawaan;
    }
    return redirectAwal || bawaan;
  };

  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [waliDob, setWaliDob] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  // Akun keluarga sudah ada tetapi data anak yang diketik bukan pemiliknya:
  // dialog menampilkan ID Santri anak pemilik akun agar wali tak perlu japri admin.
  const [familyAccountChild, setFamilyAccountChild] = useState<WaliAccountChild | null>(null);
  const dobRef = useRef<HTMLInputElement>(null);

  // Google Login & Account Linking States
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [pendingGoogleUser, setPendingGoogleUser] = useState<User | null>(null);

  // Form states for linking student
  const [linkLembaga, setLinkLembaga] = useState<'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA'>('SMPITA');
  const [linkNis, setLinkNis] = useState('');
  const [linkDob, setLinkDob] = useState('');
  const [linkingLoading, setLinkingLoading] = useState(false);
  const [linkError, setLinkError] = useState('');

  // Detect input type to show contextual hint
  // ID Santri format baru memakai titik (mis. 2627.03.0002) — tetap dianggap wali.
  const isNumericInput = /^[0-9][0-9\s\.\-]*$/.test(identity.trim()) && identity.trim().length > 0;
  const isEmailInput = identity.includes("@");
  const inputType: "wali" | "guru" | "unknown" =
    isEmailInput ? "guru" : isNumericInput ? "wali" : "unknown";

  // Wali Santri login MUST NOT show any institution selection.
  // Jika input bertipe guru (memuat '@'), abaikan portalParam=wali agar staf yang membuka dari link umum tetap bisa login sebagai staf.
  // Mode tampilan form. Di portal wali, jalur No. HP/ID Santri + tanggal lahir
  // ditampilkan sejak awal — jangan tampilkan "Email Resmi" yang membingungkan
  // orang tua. Begitu pengguna mengetik '@', mode berganti ke staf otomatis.
  const formMode: "wali" | "guru" =
    inputType === "guru" ? "guru"
      : inputType === "wali" ? "wali"
        : portalParam === "guru" ? "guru"
          : "wali";
  const isWaliPortal = formMode === "wali";
  const targetLembaga = !isWaliPortal && searchLembaga && LEMBAGA_LIST[searchLembaga] 
    ? searchLembaga 
    : (!isWaliPortal && portalParam === 'guru' && activeLembaga !== 'ALL' ? activeLembaga : null);

  // Kunci login yang ditampilkan untuk anak pemilik akun keluarga. ID Santri
  // kanonik (YY.LL.NNN) diutamakan; NIS/NISN hanya cadangan bila kolomnya kosong.
  const idSantriPemilik = String(familyAccountChild?.id_santri || '').trim();
  const kunciPemilikAkun = idSantriPemilik
    || String(familyAccountChild?.nis || familyAccountChild?.nisn || familyAccountChild?.id || '').trim();
  const labelKunciPemilik = idSantriPemilik
    ? 'ID Santri'
    : familyAccountChild?.nis ? 'NIS' : familyAccountChild?.nisn ? 'NISN' : 'ID Santri';

  // Browser WhatsApp / WebView kadang memblokir Clipboard API, jadi sediakan
  // cadangan textarea + execCommand sebelum menyerah.
  const salinTeks = async (teks: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(teks);
      return true;
    } catch {
      try {
        const area = document.createElement('textarea');
        area.value = teks;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const berhasil = document.execCommand('copy');
        document.body.removeChild(area);
        return berhasil;
      } catch {
        return false;
      }
    }
  };

  const salinKunciPemilik = async () => {
    if (!kunciPemilikAkun) return;
    if (await salinTeks(kunciPemilikAkun)) {
      toast({ title: 'ID disalin', description: `${kunciPemilikAkun} siap ditempel di kolom identitas.`, duration: 1800, variant: 'success' });
    } else {
      toast({ title: 'Gagal menyalin', description: 'Salin manual ID yang tertera pada dialog.', variant: 'destructive' });
    }
  };

  const gunakanKunciPemilik = () => {
    if (!kunciPemilikAkun) return;
    setIdentity(kunciPemilikAkun);
    setFamilyAccountChild(null);
    setTimeout(() => dobRef.current?.focus(), 60);
  };

  useEffect(() => {
    if (!isWaliPortal && searchLembaga && LEMBAGA_LIST[searchLembaga]) {
      setActiveLembaga(searchLembaga);
    }
  }, [searchLembaga, isWaliPortal, setActiveLembaga]);

  useEffect(() => {
    if (currentUser) {
      const isStaffRole = !!role && role !== "user" && role !== "guest" && role !== "ortu";
      if (isStaffRole) {
        // Termasuk guru yang sekaligus wali santri: role utamanya staf,
        // jadi tujuannya dashboard staf, bukan dashboard wali.
        navigate(tujuanSetelahLogin("/home"), { replace: true });
      } else if (role === "ortu" || (currentUser.email?.endsWith("@ortu.icentre.id") && !isStaffRole)) {
        // Jika bukan domain khusus @ortu, pastikan email ini bukan staf di direktori D1 sebelum diarahkan ke wali
        if (currentUser.email && !currentUser.email.endsWith("@ortu.icentre.id")) {
          GoogleAuthService.checkIsStaffEmail(currentUser.email).then((staffCheck) => {
            if (staffCheck.isStaff) {
              navigate(tujuanSetelahLogin("/home"), { replace: true });
            } else {
              navigate("/ortu-dashboard", { replace: true });
            }
          }).catch(() => {
            navigate("/ortu-dashboard", { replace: true });
          });
        } else {
          navigate("/ortu-dashboard", { replace: true });
        }
      } else if (!showLinkModal && !pendingGoogleUser && (role === "user" || role === "guest" || !role)) {
        // Role di context belum terisi: periksa profil D1 langsung.
        GoogleAuthService.getUserProfile(currentUser.uid).then(async (p) => {
          let peran = buktiPeran(currentUser.email, p);
          if (!peran.isStaff && currentUser.email) {
            const staffCheck = await GoogleAuthService.checkIsStaffEmail(currentUser.email);
            if (staffCheck.isStaff) {
              peran = resolveEffectiveRole({
                email: currentUser.email,
                role: staffCheck.staffData?.role || p?.role,
                roles: staffCheck.staffData?.role ? [staffCheck.staffData.role] : p?.roles,
                position: staffCheck.staffData?.position || p?.position,
                positions: staffCheck.staffData?.position ? [staffCheck.staffData.position] : p?.positions,
                santriId: p?.santriId,
                santriIds: p?.santriIds,
                directory: { role: staffCheck.staffData?.role, position: staffCheck.staffData?.position },
              });
            }
          }
          if (peran.isStaff) {
            await refreshProfile();
            navigate(tujuanSetelahLogin("/home"), { replace: true });
          } else if (peran.isWali) {
            await refreshProfile();
            navigate("/ortu-dashboard", { replace: true });
          } else {
            setPendingGoogleUser(currentUser);
            setShowLinkModal(true);
          }
        }).catch(() => {
          setPendingGoogleUser(currentUser);
          setShowLinkModal(true);
        });
      }
    }
  }, [currentUser, role, navigate, showLinkModal, pendingGoogleUser, refreshProfile]);

  // Auto-focus on mount
  useEffect(() => {
    setTimeout(() => inputRef.current?.focus(), 100);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const rawIdentity = identity.trim();
    const formattedEmail = rawIdentity.toLowerCase();

    try {
      // ── WALI SANTRI: login dengan No. HP / ID Santri + Tanggal Lahir (tanpa NIK) ──
      if (rawIdentity && !rawIdentity.includes("@")) {
        if (!waliDob) {
          toast({
            title: "Tanggal Lahir Santri Wajib Diisi",
            description: "Tanggal lahir adalah kunci verifikasi agar data santri tidak bisa diklaim pihak luar.",
            variant: "destructive",
          });
          return;
        }
        if (!tanggalLahirLengkap(waliDob)) {
          toast({
            title: "Tanggal Lahir Belum Lengkap",
            description: "Tulis tanggal lahir dengan urutan hari/bulan/tahun, contoh 07/09/2010.",
            variant: "destructive",
          });
          return;
        }
        const result = await loginWaliBySantriId(rawIdentity, waliDob);
        if (!result.success) {
          // Akun keluarga ada tetapi dibuat dari anak lain: tampilkan dialog
          // berisi ID Santri anak pemilik akun (bukan toast generik).
          if (result.code === 'AKUN_KELUARGA_ADA' && result.accountChild) {
            setFamilyAccountChild(result.accountChild);
            return;
          }
          toast({
            title: "Login Wali Gagal",
            description: result.message || "ID Santri atau Tanggal Lahir tidak sesuai.",
            variant: "destructive",
          });
          return;
        }
        toast({
          title: "Login berhasil",
          description: "Selamat datang kembali, Wali Santri!",
          duration: 1500,
          variant: "success",
        });
        await refreshProfile();
        navigate("/ortu-dashboard");
        return;
      }

      // ── STAF/ASATIDZAH (atau email resmi/warisan lengkap): email + kata sandi ──
      const cleanPassword = password.trim();
      const userCred = await signInWithEmailAndPassword(auth, formattedEmail, cleanPassword);
      if (userCred.user) {
        try {
          await upsertUserProfile(userCred.user.uid, {
            email: userCred.user.email,
            lastLogin: new Date().toISOString(),
          });
        } catch (e) {
          console.error("Gagal update lastLogin:", e);
        }
      }
      toast({
        title: "Login berhasil",
        description: "Selamat datang kembali!",
        duration: 1500,
        variant: "success",
      });

      if (formattedEmail.endsWith("@ortu.icentre.id")) {
        await refreshProfile();
        navigate("/ortu-dashboard");
      } else {
        navigate(tujuanSetelahLogin("/home"));
      }
    } catch (error: any) {
      let msg = "Identitas atau kata sandi tidak sesuai. Periksa kembali data Anda.";
      if (inputType === "wali") {
        msg = "Nomor HP atau ID Santri dan Tanggal Lahir tidak dikenali. Lihat contoh format pada kartu santri Anda.";
      } else if (inputType === "guru") {
        msg = "Email atau kata sandi Asatidzah tidak sesuai. Hubungi Admin jika perlu reset.";
      }
      toast({
        title: "Login Gagal",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setLinkError('');
    let user: User;
    try {
      user = await GoogleAuthService.signInWithGoogle();
    } catch (err: any) {
      toast({
        title: "Login Google Dibatalkan",
        description: err?.message || "Login Google belum selesai.",
        variant: "destructive",
      });
      setGoogleLoading(false);
      return;
    }

    try {
      // 1. Cek apakah pengguna adalah staf/asatidzah
      const staffCheck = await GoogleAuthService.checkIsStaffEmail(user.email);
      if (staffCheck.isStaff) {
        toast({
          title: "Login Berhasil",
          description: `Ahlan wa Sahlan, Ustadz/Ustadzah ${staffCheck.staffData?.name || staffCheck.staffData?.displayName || ''}!`,
          variant: "success",
        });
        navigate(tujuanSetelahLogin("/home"));
        return;
      }

      // 2. Akun Google yang sudah pernah lolos verifikasi ID Santri + tanggal
      //    lahir diingat Worker: sesi langsung dipindah ke akun wali keluarga
      //    tanpa membuka dialog verifikasi lagi.
      const pindahWali = await GoogleAuthService.pulihkanAkunWaliGoogle(user);
      if (pindahWali.berhasil && pindahWali.user) {
        const profilWali = await GoogleAuthService.getUserProfile(pindahWali.user.uid);
        const peranWali = buktiPeran(pindahWali.user.email, profilWali);
        setShowLinkModal(false);
        setPendingGoogleUser(null);
        await refreshProfile();
        toast({
          title: "Login Berhasil",
          description: `Selamat datang kembali, ${profilWali?.displayName || 'Wali Santri'}!`,
          variant: "success",
        });
        navigate(peranWali.isStaff ? tujuanSetelahLogin("/home") : "/ortu-dashboard");
        return;
      }

      // 3. Peran efektif dari profil + direktori staf. Akun ganda (guru yang juga
      // punya santri tertaut) tetap dihitung staf sehingga tujuannya dashboard staf.
      const profile = await GoogleAuthService.getUserProfile(user.uid);
      const peran = resolveEffectiveRole({
        email: user.email,
        role: profile?.role,
        roles: profile?.roles,
        position: profile?.position,
        positions: profile?.positions,
        santriId: profile?.santriId,
        santriIds: profile?.santriIds,
        directory: staffCheck.isStaff
          ? { role: staffCheck.staffData?.role, position: staffCheck.staffData?.position }
          : null,
      });
      const isStaffLogin = staffCheck.isStaff || peran.isStaff || peran.role === "viewer";

      if (isStaffLogin) {
        toast({
          title: "Login Berhasil",
          description: `Ahlan wa Sahlan, ${staffCheck.staffData?.name || profile?.displayName || ''}!`,
          variant: "success",
        });
        navigate(tujuanSetelahLogin("/home"));
        return;
      }

      if (peran.isWali) {
        toast({
          title: "Login Berhasil",
          description: `Selamat datang kembali, ${profile?.displayName || 'Wali Santri'}!`,
          variant: "success",
        });
        await refreshProfile();
        navigate("/ortu-dashboard");
        return;
      }

      // 4. Jika belum terhubung ke santri manapun, buka modal verifikasi
      setPendingGoogleUser(user);
      setShowLinkModal(true);
    } catch (err: any) {
      toast({
        title: "Data Akun Belum Terbaca",
        description: err?.message || "Gagal memuat data akun Anda. Silakan coba lagi.",
        variant: "destructive",
      });
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleVerifyAndLinkStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingGoogleUser) return;
    setLinkError('');
    if (!tanggalLahirLengkap(linkDob)) {
      setLinkError("Tanggal lahir belum lengkap. Tulis dengan urutan hari/bulan/tahun, contoh 07/09/2010.");
      return;
    }
    setLinkingLoading(true);

    try {
      const result = await GoogleAuthService.verifyAndLinkStudent(pendingGoogleUser, {
        lembaga: linkLembaga,
        nis: linkNis,
        tanggalLahir: linkDob,
      }, { satukanKeAkunKeluarga: true });

      if (result.success) {
        toast({
          title: "Taut Akun Berhasil!",
          description: result.message,
          variant: "success",
        });
        setPendingGoogleUser(null);
        setShowLinkModal(false);
        // Profil D1 baru saja berubah jadi wali: muat ulang ke context agar
        // guard /ortu-dashboard dan layout wali memakai role terbaru, bukan sisa 'user'.
        await refreshProfile();
        navigate("/ortu-dashboard", { replace: true });
      } else {
        setLinkError(result.message);
      }
    } catch (err: any) {
      setLinkError(err.message || "Gagal menghubungkan data santri.");
    } finally {
      setLinkingLoading(false);
    }
  };

  const handleCancelLink = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      console.warn("SignOut error:", e);
    }
    setPendingGoogleUser(null);
    setShowLinkModal(false);
    setLinkError('');
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "radial-gradient(ellipse at 50% -10%, #1a3a5c 0%, #091422 55%, #040a12 100%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
        padding: "24px 16px",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Lora:ital,wght@0,400..750;1,400..750&display=swap');

        .login-input:-webkit-autofill,
        .login-input:-webkit-autofill:hover,
        .login-input:-webkit-autofill:focus,
        .login-input:-webkit-autofill:active {
          -webkit-box-shadow: 0 0 0 40px #0c1d33 inset !important;
          -webkit-text-fill-color: #e2ddd0 !important;
          transition: background-color 5000s ease-in-out 0s;
        }

        .guide-item {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          padding: 9px 0;
        }
        .guide-item + .guide-item {
          border-top: 1px solid rgba(255,255,255,0.05);
        }
        .guide-badge {
          flex-shrink: 0;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.05em;
          padding: 3px 8px;
          border-radius: 6px;
          margin-top: 1px;
        }
        .guide-text {
          font-size: 12px;
          color: #94a3b8;
          line-height: 1.45;
        }
        .guide-text strong {
          color: #c8c2b4;
          font-weight: 600;
        }

        .input-row {
          display: flex;
          align-items: center;
          gap: 10px;
          background: #0c1d33;
          border-radius: 14px;
          padding: 12px 14px;
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .input-row:focus-within {
          box-shadow: 0 0 0 2.5px rgba(99,179,237,0.3);
        }
        .plain-input {
          flex: 1;
          background: none;
          border: none;
          outline: none;
          color: #e2ddd0;
          font-size: 14.5px;
          font-family: inherit;
        }
        .plain-input::placeholder {
          color: #4a5568;
        }

        .submit-btn {
          width: 100%;
          background: linear-gradient(135deg, #0f6340 0%, #0a4f32 100%);
          color: #fff;
          border: none;
          border-radius: 14px;
          padding: 14px 0;
          font-size: 14.5px;
          font-weight: 800;
          font-family: inherit;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
          box-shadow: 0 8px 24px -6px rgba(15,99,64,0.55);
          transition: transform 0.15s ease, box-shadow 0.15s ease, opacity 0.2s ease;
          letter-spacing: 0.02em;
        }
        .submit-btn:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 12px 28px -6px rgba(15,99,64,0.65);
        }
        .submit-btn:active:not(:disabled) {
          transform: translateY(0);
        }
        .submit-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .google-btn {
          width: 100%;
          background: rgba(255, 255, 255, 0.06);
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: 14px;
          padding: 12px 16px;
          color: #f1f5f9;
          font-size: 14px;
          font-weight: 700;
          font-family: inherit;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          cursor: pointer;
          transition: all 0.2s ease;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.2);
        }
        .google-btn:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.12);
          border-color: rgba(255, 255, 255, 0.3);
          transform: translateY(-1px);
        }
        .google-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .input-hint-chip {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 10.5px;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 100px;
          animation: fadeIn 0.2s ease;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(3px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* ─── Brand Header ─── */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: "50%",
            background: "#fff",
            border: "1.5px solid rgba(212,175,55,0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "0 4px 14px rgba(0,0,0,0.25)",
          }}
        >
          <img
            src="/logo-ict.png"
            alt="Logo iCentre"
            style={{ width: 28, height: 28, objectFit: "contain" }}
            onError={(e) => { (e.target as HTMLImageElement).src = "/logo_loading.png"; }}
          />
        </div>
        <div>
          <div style={{ color: "#D4AF37", fontSize: 10.5, fontWeight: 800, letterSpacing: "0.12em" }}>
            PONPES IC AT-TAUHID BANGKA BELITUNG
          </div>
          <div style={{ color: "#3d5a7a", fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", marginTop: 1 }}>
            SISTEM INFORMASI MANAJEMEN
          </div>
        </div>
      </div>

      {/* ─── Main Login Card ─── */}
      <div
        style={{
          width: "100%",
          maxWidth: 430,
          background: "linear-gradient(160deg, #0f2540 0%, #091c32 100%)",
          borderRadius: 28,
          border: "1px solid rgba(255,255,255,0.07)",
          padding: "32px 26px 28px",
          position: "relative",
          overflow: "hidden",
          boxShadow: "0 30px 70px -15px rgba(0,0,0,0.7)",
        }}
      >
        {/* Subtle Decoration */}
        <div
          style={{
            position: "absolute",
            top: -60,
            right: -60,
            width: 180,
            height: 180,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(15,99,64,0.12) 0%, transparent 70%)",
            pointerEvents: "none",
          }}
        />

        {/* Back nav */}
        <button
          onClick={() => navigate("/")}
          style={{
            background: "none",
            border: "none",
            color: "#4a6280",
            fontSize: 12.5,
            fontWeight: 600,
            cursor: "pointer",
            padding: 0,
            marginBottom: 22,
            display: "flex",
            alignItems: "center",
            gap: 4,
            fontFamily: "inherit",
          }}
        >
          <span style={{ fontSize: 15 }}>‹</span> Kembali ke Beranda
        </button>

        {/* Title block */}
        <div style={{ marginBottom: 26 }}>
          <h1
            style={{
              fontFamily: "'Lora', serif",
              fontSize: 28,
              fontWeight: 700,
              color: "#e8e3d3",
              margin: "0 0 4px",
              lineHeight: 1.2,
            }}
          >
            Assalamualaikum
          </h1>
          <p style={{ color: "#1d7a54", fontSize: 11.5, fontWeight: 700, letterSpacing: "0.15em", margin: 0 }}>
            PORTAL RESMI ICENTRE SMART
          </p>
        </div>

        {targetLembaga && LEMBAGA_LIST[targetLembaga] && (
          <div
            style={{
              marginBottom: 20,
              padding: "10px 14px",
              borderRadius: 14,
              background: "rgba(15, 37, 64, 0.9)",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: "50%",
                  backgroundColor:
                    targetLembaga === "MTA" ? "#0d9488" :
                    targetLembaga === "SDITA" ? "#d97706" :
                    targetLembaga === "SMPITA" ? "#2563eb" :
                    targetLembaga === "SMAITA" ? "#4f46e5" : "#10b981",
                  boxShadow: "0 0 8px currentColor",
                }}
              />
              <div>
                <div style={{ fontSize: 11, color: "#94a3b8", fontWeight: 600, textTransform: "uppercase" }}>Ruang Kerja</div>
                <div style={{ fontSize: 13, color: "#fff", fontWeight: 800 }}>{LEMBAGA_LIST[targetLembaga].shortName}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/select-lembaga")}
              style={{
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "#34d399",
                borderRadius: 8,
                padding: "4px 10px",
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              Ganti
            </button>
          </div>
        )}

        {/* ── Google Sign-In Button (Single Sign-On) ── */}
        <div style={{ marginBottom: 18 }}>
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading || googleLoading}
            className="google-btn"
          >
            {googleLoading ? (
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className="animate-spin inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full" />
                <span>Menghubungkan Akun Google...</span>
              </div>
            ) : (
              <>
                <svg width="18" height="18" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.34 24 12 24z"/>
                  <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.98 0 12s.45 3.82 1.25 5.42l4.03-3.15z"/>
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.34 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"/>
                </svg>
                <span>{isWaliPortal ? 'Lanjutkan dengan Akun Google' : 'Masuk dengan Akun Google'}</span>
              </>
            )}
          </button>

          {isWaliPortal && (
            <div
              style={{
                marginTop: 10,
                padding: "7px 10px",
                borderRadius: "10px",
                background: "rgba(16, 185, 129, 0.08)",
                border: "1px solid rgba(16, 185, 129, 0.18)",
                color: "#a7f3d0",
                fontSize: 10.5,
                lineHeight: 1.45,
                textAlign: "center",
              }}
            >
              Bisa dua cara: login Google lalu verifikasi anak dengan ID Santri + Tanggal Lahir,
              atau langsung isi No. HP / ID Santri + Tanggal Lahir di bawah ini.
            </div>
          )}
        </div>

        {<>
        {/* ── Divider ── */}
        <div style={{ display: "flex", alignItems: "center", marginBottom: 18, gap: 10 }}>
          <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.08)" }} />
          <span style={{ fontSize: 10.5, color: "#475569", fontWeight: 800, letterSpacing: "0.08em" }}>
            ATAU MASUK MANUAL
          </span>
          <div style={{ flex: 1, height: 1, background: "rgba(255,255,255,0.08)" }} />
        </div>

        <form onSubmit={handleSubmit}>
          {/* ── Identity Field ── */}
          <div style={{ marginBottom: 12 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 7,
              }}
            >
              <label style={{ fontSize: 11.5, color: "#64748b", fontWeight: 700, letterSpacing: "0.04em" }}>
                {formMode === "wali" ? "NOMOR HP / ID SANTRI" : "EMAIL RESMI"}
              </label>
              {/* Contextual chip — shows detected mode */}
              {formMode === "wali" && (
                <span
                  className="input-hint-chip"
                  style={{ background: "rgba(5,150,105,0.15)", color: "#34d399", border: "1px solid rgba(52,211,153,0.25)" }}
                >
                  👨‍👩‍👧 Wali Santri
                </span>
              )}
              {formMode === "guru" && (
                <span
                  className="input-hint-chip"
                  style={{ background: "rgba(37,99,235,0.15)", color: "#93c5fd", border: "1px solid rgba(147,197,253,0.25)" }}
                >
                  🎓 Asatidzah / Staf
                </span>
              )}
            </div>

            <div
              className="input-row"
              style={{
                border: formMode === "wali"
                  ? "1px solid rgba(52,211,153,0.25)"
                  : "1px solid rgba(147,197,253,0.25)",
              }}
            >
              <span style={{ fontSize: 16, flexShrink: 0 }}>
                {formMode === "wali" ? "👤" : "💼"}
              </span>
              <input
                ref={inputRef}
                type="text"
                className="plain-input login-input"
                value={identity}
                onChange={(e) => setIdentity(e.target.value)}
                placeholder={formMode === "wali" ? "No. HP (0812…) / ID Santri (26.03.025) / NISN" : "Email Resmi"}
                required
                autoCapitalize="none"
                autoComplete="off"
                autoCorrect="off"
                spellCheck="false"
              />
            </div>
            {formMode === "wali" && (
              <FormatHint petunjuk={petunjukIdentitasSantri(identity)} />
            )}
          </div>

          {/* ── Wali: Tanggal Lahir Santri / Staf: Kata Sandi ── */}
          {formMode === "wali" ? (
            <div style={{ marginBottom: 22 }}>
              <label style={{ fontSize: 11.5, color: "#64748b", fontWeight: 700, letterSpacing: "0.04em", display: "block", marginBottom: 7 }}>
                TANGGAL LAHIR SANTRI
              </label>
              <div
                className="input-row"
                style={{ border: "1px solid rgba(52,211,153,0.25)" }}
              >
                <span style={{ fontSize: 16, flexShrink: 0 }}>🎂</span>
                <input
                  ref={dobRef}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  className="plain-input login-input"
                  value={waliDob}
                  onChange={(e) => setWaliDob(maskTanggalLahir(e.target.value))}
                  placeholder="hh/bb/tttt — contoh: 07/09/2010"
                  maxLength={10}
                  required
                />
              </div>
              <FormatHint petunjuk={petunjukTanggalLahirLogin(waliDob)} />
              <p style={{ fontSize: 10.5, color: "#64748b", margin: "4px 2px 0" }}>
                Kunci verifikasi rahasia agar data santri tidak bisa diklaim pihak luar.
                Akun baru dibuat otomatis setelah data cocok — tanpa NIK.
              </p>
            </div>
          ) : (
          <div style={{ marginBottom: 22 }}>
            <label style={{ fontSize: 11.5, color: "#64748b", fontWeight: 700, letterSpacing: "0.04em", display: "block", marginBottom: 7 }}>
              KATA SANDI
            </label>
            <div
              className="input-row"
              style={{ border: "1px solid rgba(255,255,255,0.07)" }}
            >
              <span style={{ fontSize: 16, flexShrink: 0 }}>🔒</span>
              <input
                type={showPassword ? "text" : "password"}
                className="plain-input login-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{ background: "none", border: "none", color: "#4a5568", cursor: "pointer", padding: 0, display: "flex" }}
              >
                {showPassword ? <Eye size={17} /> : <EyeOff size={17} />}
              </button>
            </div>
          </div>
          )}

          {/* ── Submit ── */}
          <button type="submit" className="submit-btn" disabled={loading}>
            {loading ? (
              <span>Memverifikasi...</span>
            ) : (
              <>
                <span>Masuk ke Sistem</span>
                <span style={{ fontSize: 16 }}>→</span>
              </>
            )}
          </button>
        </form>

        {/* ── Quick Guide Box ── */}
        <div
          style={{
            marginTop: 22,
            background: "rgba(255,255,255,0.03)",
            border: "1px solid rgba(255,255,255,0.06)",
            borderRadius: 14,
            padding: "12px 14px",
          }}
        >
          <p style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.08em", color: "#3d5a7a", margin: "0 0 8px" }}>
            PANDUAN IDENTITAS AKUN
          </p>

          {/* Panduan mengikuti mode form yang sedang tampil; halaman default (tanpa
              portal) tetap menampilkan keduanya agar kedua audiens terbantu. */}
          {(formMode === 'wali' || !portalParam) && (
          <div className="guide-item">
            <span className="guide-badge" style={{ background: "rgba(5,150,105,0.15)", color: "#34d399" }}>
              WALI
            </span>
            <p className="guide-text">
              Cukup <strong>Nomor HP tercatat</strong> atau <strong>ID Santri (NIS)</strong> anak + <strong>Tanggal Lahir</strong>.
              Nomor HP yang dipakai adalah yang terdaftar di sekolah; ID Santri tertera pada kartu santri atau rapor.
              Tidak perlu email; akun wali dibuat otomatis saat verifikasi berhasil.
              {" "}Punya lebih dari satu anak? Cukup hafal <strong>satu</strong> anak saja — saudara satu keluarga otomatis ikut tampil.
            </p>
          </div>
          )}

          {(formMode === 'guru' || !portalParam) && (
          <div className="guide-item">
            <span className="guide-badge" style={{ background: "rgba(37,99,235,0.15)", color: "#93c5fd" }}>
              GURU
            </span>
            <p className="guide-text">
              Masukkan <strong>Email Resmi</strong> yang didaftarkan ke Admin — berlaku untuk seluruh asatidzah &amp; staf
              {" "}<strong>MTA, SDITA, SMPITA, SMAITA</strong>.
            </p>
          </div>
          )}
        </div>
        </>}

        {/* ── Footer Actions ── */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginTop: 18,
          }}
        >
          {!isWaliPortal && <button
            onClick={() => navigate("/forgot-password")}
            style={{
              background: "none",
              border: "none",
              color: "#4a6280",
              fontSize: 12,
              cursor: "pointer",
              fontFamily: "inherit",
              padding: 0,
              textDecoration: "underline",
              textUnderlineOffset: 3,
            }}
          >
            Lupa password?
          </button>}
          <button
            onClick={() => {
              // Bantuan admin via WhatsApp — rute /help tidak pernah ada, jadi
              // tombol ini dulu "tidak aktif". Pesan otomatis memudahkan admin mengenali masalah.
              const pesan = isWaliPortal
                ? "Assalamualaikum, saya wali santri. Saya mengalami kendala login ke portal wali iCentre Smart. Mohon bantuan Admin."
                : "Assalamualaikum, saya asatidzah/staf. Saya mengalami kendala login ke iCentre Smart. Mohon bantuan Admin.";
              window.open(`https://wa.me/6285268680049?text=${encodeURIComponent(pesan)}`, "_blank", "noopener,noreferrer");
            }}
            style={{
              background: "none",
              border: "1px solid rgba(255,255,255,0.07)",
              color: "#4a6280",
              fontSize: 11.5,
              cursor: "pointer",
              fontFamily: "inherit",
              padding: "5px 11px",
              borderRadius: 8,
              display: "flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <HelpCircle size={13} />
            Butuh Bantuan Admin
          </button>
        </div>

      </div>

      {/* ─── Modal Verifikasi Taut Santri (Google Ortu) ─── */}
      {showLinkModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(4, 10, 18, 0.85)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 450,
              background: "#0c1d33",
              border: "1px solid rgba(255, 255, 255, 0.14)",
              borderRadius: 20,
              padding: "24px 22px",
              boxShadow: "0 24px 48px -12px rgba(0, 0, 0, 0.85)",
              position: "relative",
              color: "#e2ddd0",
            }}
          >
            {/* Close / Cancel button */}
            <button
              type="button"
              onClick={handleCancelLink}
              style={{
                position: "absolute",
                top: 16,
                right: 16,
                background: "rgba(255,255,255,0.06)",
                border: "none",
                borderRadius: "50%",
                width: 32,
                height: 32,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#94a3b8",
                cursor: "pointer",
              }}
              title="Batalkan & Keluar"
            >
              <X size={16} />
            </button>

            {/* Header Modal */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: "rgba(16, 185, 129, 0.15)",
                  border: "1px solid rgba(16, 185, 129, 0.3)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 22,
                }}
              >
                👨‍👩‍👧
              </div>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 800, color: "#fff", margin: 0 }}>
                  Tautkan Akun Santri
                </h2>
                <p style={{ fontSize: 12, color: "#94a3b8", margin: "2px 0 0" }}>
                  Verifikasi sekali untuk akses resmi wali santri
                </p>
              </div>
            </div>

            {/* Logged in Email info */}
            <div
              style={{
                background: "rgba(255, 255, 255, 0.04)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderRadius: 10,
                padding: "8px 12px",
                marginBottom: 16,
                fontSize: 12,
                color: "#cbd5e1",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span style={{ color: "#38bdf8", fontWeight: 700 }}>Google:</span>
              <span style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {pendingGoogleUser?.email}
              </span>
            </div>

            {linkError && (
              <div
                style={{
                  background: "rgba(239, 68, 68, 0.15)",
                  border: "1px solid rgba(239, 68, 68, 0.3)",
                  borderRadius: 10,
                  padding: "10px 12px",
                  marginBottom: 16,
                  color: "#fca5a5",
                  fontSize: 12,
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 8,
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>{linkError}</span>
              </div>
            )}

            <form onSubmit={handleVerifyAndLinkStudent}>
              {/* Lembaga */}
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 11.5, color: "#94a3b8", fontWeight: 700, display: "block", marginBottom: 6 }}>
                  PILIH LEMBAGA SANTRI
                </label>
                <select
                  value={linkLembaga}
                  onChange={(e) => setLinkLembaga(e.target.value as any)}
                  style={{
                    width: "100%",
                    background: "#081525",
                    border: "1px solid rgba(255, 255, 255, 0.15)",
                    borderRadius: 10,
                    padding: "10px 12px",
                    color: "#f1f5f9",
                    fontSize: 13,
                    fontFamily: "inherit",
                    outline: "none",
                  }}
                  required
                >
                  <option value="MTA">MTA — Manzhumah Takhoshush Al-Qur'an At-Tauhid</option>
                  <option value="SDITA">SDITA — SD Islam Tahfizh Al-Qur'an At-Tauhid</option>
                  <option value="SMPITA">SMPITA — SMP Islam Tahfizh Al-Qur'an At-Tauhid</option>
                  <option value="SMAITA">SMAITA — SMA Islam Tahfizh Al-Qur'an At-Tauhid</option>
                </select>
              </div>

              {/* NIS Santri */}
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontSize: 11.5, color: "#94a3b8", fontWeight: 700, display: "block", marginBottom: 6 }}>
                  NOMOR INDUK SANTRI (NIS) / ID SANTRI
                </label>
                <input
                  type="text"
                  value={linkNis}
                  onChange={(e) => setLinkNis(e.target.value)}
                  placeholder="Contoh: 26.03.025 atau 2223.03.0029"
                  required
                  style={{
                    width: "100%",
                    background: "#081525",
                    border: "1px solid rgba(255, 255, 255, 0.15)",
                    borderRadius: 10,
                    padding: "10px 12px",
                    color: "#f1f5f9",
                    fontSize: 13.5,
                    fontFamily: "inherit",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
                <FormatHint petunjuk={petunjukIdentitasSantri(linkNis)} style={{ margin: "5px 0 0" }} />
                <p style={{ fontSize: 10.5, color: "#64748b", margin: "4px 0 0" }}>
                  Tertera pada kartu santri, rapor, atau bukti pembayaran pondok.
                </p>
              </div>

              {/* Tanggal Lahir Santri */}
              <div style={{ marginBottom: 20 }}>
                <label style={{ fontSize: 11.5, color: "#94a3b8", fontWeight: 700, display: "block", marginBottom: 6 }}>
                  TANGGAL LAHIR SANTRI
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  value={linkDob}
                  onChange={(e) => setLinkDob(maskTanggalLahir(e.target.value))}
                  placeholder="hh/bb/tttt — contoh: 07/09/2010"
                  maxLength={10}
                  required
                  style={{
                    width: "100%",
                    background: "#081525",
                    border: "1px solid rgba(255, 255, 255, 0.15)",
                    borderRadius: 10,
                    padding: "10px 12px",
                    color: "#f1f5f9",
                    fontSize: 13.5,
                    fontFamily: "inherit",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
                <FormatHint petunjuk={petunjukTanggalLahirLogin(linkDob)} style={{ margin: "5px 0 0" }} />
                <p style={{ fontSize: 10.5, color: "#64748b", margin: "4px 0 0" }}>
                  Urutan hari/bulan/tahun, mis. 07092010 → 07/09/2010 (7 September 2010).
                  Kunci verifikasi rahasia agar data santri tidak bisa diklaim pihak luar.
                </p>
              </div>

              {/* Action Buttons */}
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  type="button"
                  onClick={handleCancelLink}
                  disabled={linkingLoading}
                  style={{
                    flex: 1,
                    background: "rgba(255, 255, 255, 0.08)",
                    border: "1px solid rgba(255, 255, 255, 0.12)",
                    borderRadius: 10,
                    padding: "11px 0",
                    color: "#94a3b8",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  Keluar
                </button>
                <button
                  type="submit"
                  disabled={linkingLoading}
                  style={{
                    flex: 2,
                    background: "linear-gradient(135deg, #0f6340 0%, #0a4f32 100%)",
                    border: "none",
                    borderRadius: 10,
                    padding: "11px 0",
                    color: "#fff",
                    fontSize: 13.5,
                    fontWeight: 800,
                    cursor: "pointer",
                    boxShadow: "0 4px 12px rgba(15, 99, 64, 0.4)",
                  }}
                >
                  {linkingLoading ? "Memverifikasi..." : "Tautkan Santri & Masuk"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── Dialog: Akun Keluarga Sudah Ada (anak pemilik akun) ─── */}
      {familyAccountChild && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-akun-keluarga"
          onClick={() => setFamilyAccountChild(null)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(4, 10, 18, 0.85)",
            backdropFilter: "blur(6px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: 16,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 430,
              background: "#0c1d33",
              border: "1px solid rgba(255, 255, 255, 0.14)",
              borderRadius: 20,
              padding: "24px 22px",
              boxShadow: "0 24px 48px -12px rgba(0, 0, 0, 0.85)",
              position: "relative",
              color: "#e2ddd0",
            }}
          >
            <button
              type="button"
              onClick={() => setFamilyAccountChild(null)}
              aria-label="Tutup"
              style={{
                position: "absolute",
                top: 16,
                right: 16,
                background: "rgba(255,255,255,0.06)",
                border: "none",
                borderRadius: "50%",
                width: 32,
                height: 32,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#94a3b8",
                cursor: "pointer",
              }}
            >
              <X size={16} />
            </button>

            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: "rgba(52, 211, 153, 0.12)",
                  border: "1px solid rgba(52, 211, 153, 0.3)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#34d399",
                }}
              >
                <UserRound size={22} />
              </div>
              <div>
                <h2 id="judul-akun-keluarga" style={{ fontSize: 17, fontWeight: 800, color: "#fff", margin: 0 }}>
                  Akun Wali Sudah Terdaftar
                </h2>
                <p style={{ fontSize: 12, color: "#94a3b8", margin: "2px 0 0" }}>
                  Keluarga Anda sudah punya akun — cukup masuk dengan data anak ini
                </p>
              </div>
            </div>

            <p style={{ fontSize: 12.5, color: "#94a3b8", lineHeight: 1.55, margin: "0 0 14px" }}>
              Akun wali keluarga dibuat dari data anak berikut. Gunakan{" "}
              <strong style={{ color: "#cbd5e1" }}>{labelKunciPemilik} dan tanggal lahirnya</strong>{" "}
              untuk masuk. Saudara kandung otomatis ikut tampil di dashboard.
            </p>

            <div
              style={{
                background: "rgba(212, 175, 55, 0.08)",
                border: "1px solid rgba(212, 175, 55, 0.25)",
                borderRadius: 14,
                padding: "14px 16px",
                marginBottom: 16,
              }}
            >
              <div style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.1em", color: "#b8a26a", marginBottom: 4 }}>
                {labelKunciPemilik.toUpperCase()}
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, color: "#D4AF37", letterSpacing: "0.04em", fontFamily: "ui-monospace, monospace" }}>
                {kunciPemilikAkun || "—"}
              </div>
              {familyAccountChild.nama && (
                <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 6 }}>
                  Nama: <strong>{familyAccountChild.nama}</strong>
                  {familyAccountChild.kelas ? ` · Kelas ${familyAccountChild.kelas}` : ""}
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: 10 }}>
              <button
                type="button"
                onClick={salinKunciPemilik}
                disabled={!kunciPemilikAkun}
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 7,
                  background: "rgba(255, 255, 255, 0.08)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  borderRadius: 10,
                  padding: "11px 0",
                  color: "#e2ddd0",
                  fontSize: 13,
                  fontWeight: 700,
                  fontFamily: "inherit",
                  cursor: kunciPemilikAkun ? "pointer" : "not-allowed",
                  opacity: kunciPemilikAkun ? 1 : 0.6,
                }}
              >
                <Copy size={15} />
                Salin ID
              </button>
              <button
                type="button"
                onClick={gunakanKunciPemilik}
                disabled={!kunciPemilikAkun}
                style={{
                  flex: 2,
                  background: "linear-gradient(135deg, #0f6340 0%, #0a4f32 100%)",
                  border: "none",
                  borderRadius: 10,
                  padding: "11px 0",
                  color: "#fff",
                  fontSize: 13.5,
                  fontWeight: 800,
                  fontFamily: "inherit",
                  cursor: kunciPemilikAkun ? "pointer" : "not-allowed",
                  opacity: kunciPemilikAkun ? 1 : 0.6,
                  boxShadow: "0 4px 12px rgba(15, 99, 64, 0.4)",
                }}
              >
                Gunakan ID ini
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const pesan = `Assalamualaikum, saya wali santri ${familyAccountChild.nama || ''}. Saya mengalami kendala login ke portal wali SiPAKSa. Mohon bantuan Admin SiPAKSa.`;
                window.open(`https://wa.me/6285268680049?text=${encodeURIComponent(pesan)}`, "_blank", "noopener,noreferrer");
              }}
              style={{
                width: "100%",
                marginTop: 12,
                background: "none",
                border: "none",
                color: "#64748b",
                fontSize: 11.5,
                fontWeight: 600,
                fontFamily: "inherit",
                cursor: "pointer",
                textDecoration: "underline",
                textUnderlineOffset: 3,
              }}
            >
              Jika ada kendala Login, Hub Admin SiPAKSa
            </button>
          </div>
        </div>
      )}

      <p style={{ color: "#1e3448", fontSize: 10.5, margin: "20px 0 0", letterSpacing: "0.05em" }}>
        iCentre Smart © Ponpes IC At-Tauhid Bangka Belitung
      </p>
    </div>
  );
}
