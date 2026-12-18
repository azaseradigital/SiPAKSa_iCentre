import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { LOCATIONS, MAX_DIST, haversine } from '@/utils/monicaShared';
import { AttendanceService } from '@/services/attendanceService';

/**
 * AttendanceGuard runs globally to detect if a staff is within school radius
 * and automatically records attendance even if they forget to open the Absen menu.
 */
export const AttendanceGuard: React.FC = () => {
  const { currentUser, role, position, dutyLocation, institution } = useAuth();
  const { toast } = useToast();
  const [processed, setProcessed] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  useEffect(() => {
    // Only run for Staff, not Admins or Ortu
    const isStaff = role && ['guru', 'guru_tahfidz', 'kesiswaan', 'kepala_sekolah', 'staf', 'wali_kelas'].includes(role);
    const isAdmin = role === 'admin' || role === 'super_admin';
    const isOnAbsenPage = window.location.pathname === '/staff-attendance';
    
    if (!currentUser || isAdmin || !isStaff || processed || isOnAbsenPage) return;

    const runCheck = async () => {
      // Fallback auto-absen hanya aktif sebelum jam 07:15 pagi
      // Setelah itu, guru WAJIB scan QR di halaman Presensi
      const now = new Date();
      const cutoffMinutes = 7 * 60 + 15; // 07:15
      const currentMinutes = now.getHours() * 60 + now.getMinutes();
      if (currentMinutes >= cutoffMinutes) {
        setProcessed(true);
        return;
      }

      if (isChecking) return;
      setIsChecking(true);

      try {
        // 1. Check if already checked in today
        const alreadyDone = await AttendanceService.isAlreadyCheckedIn(currentUser.uid);
        if (alreadyDone) {
          setProcessed(true);
          setIsChecking(false);
          return;
        }

        // 2. Get Current Location
        if (!navigator.geolocation) {
          setIsChecking(false);
          return;
        }

        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const { latitude: lat, longitude: lng } = pos.coords;
            
            // 3. Find closest location or check assigned duty location
            const assignedLoc = LOCATIONS.find(l => l.name === dutyLocation);
            let targetLoc = assignedLoc;
            let distance = assignedLoc ? haversine(lat, lng, assignedLoc.lat, assignedLoc.lng) : 999999;

            // If no assigned location or outside assigned, check if inside ANY valid location
            if (!assignedLoc || distance > MAX_DIST) {
              const inRangeLoc = LOCATIONS.find(loc => haversine(lat, lng, loc.lat, loc.lng) <= MAX_DIST);
              if (inRangeLoc) {
                targetLoc = inRangeLoc;
                distance = haversine(lat, lng, inRangeLoc.lat, inRangeLoc.lng);
              }
            }

            // 4. If in range, perform Auto Absen
            if (targetLoc && distance <= MAX_DIST) {
              console.log(`[AttendanceGuard] Auto-filling attendance at ${targetLoc.name}`);
              
              await AttendanceService.checkIn(currentUser, {
                role: role || 'Staff',
                position: position || 'Pengajar',
                institution: institution || 'Yayasan',
                locationName: targetLoc.name,
                distance: Math.round(distance)
              });

              setProcessed(true);
              toast({
                title: "✅ Absen Otomatis Berhasil",
                description: `Sistem mendeteksi Anda berada di ${targetLoc.name}. Presensi telah dicatat otomatis.`,
                variant: "success"
              });
            }
            setIsChecking(false);
          },
          (err) => {
            console.warn("[AttendanceGuard] Geolocation error:", err.message);
            setIsChecking(false);
          },
          { enableHighAccuracy: true, timeout: 10000 }
        );
      } catch (error) {
        console.error("[AttendanceGuard] Error:", error);
        setIsChecking(false);
      }
    };

    // Check on mount
    runCheck();

    // Re-check every 5 minutes if not yet processed
    const interval = setInterval(runCheck, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [currentUser, role, processed, dutyLocation, position, institution, isChecking, toast]);

  return null; // Invisible component
};
