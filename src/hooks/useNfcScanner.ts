/**
 * useNfcScanner.ts
 * React hook yang membungkus nfcService untuk dipakai di komponen.
 * Mengelola state scanning, UID terakhir, error, dan cleanup otomatis.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  getNfcMode,
  startNfcScan,
  requestHidDevice,
  isIos,
  isAndroid,
  type NfcMode,
} from '@/services/nfcService';

type HIDDevice = any;

export interface UseNfcScannerOptions {
  onUidRead?: (uid: string) => void;
  onError?: (err: Error) => void;
}

export interface UseNfcScannerReturn {
  /** Mode NFC yang terdeteksi di browser ini */
  mode: NfcMode;
  /** Apakah scanner sedang aktif */
  isScanning: boolean;
  /** UID kartu terakhir yang berhasil dibaca */
  lastUid: string | null;
  /** Pesan error jika ada */
  error: string | null;
  /** USB HID device yang terpasang (jika mode web-hid) */
  hidDevice: HIDDevice | null;
  /** Mulai scan NFC */
  startScan: () => Promise<void>;
  /** Hentikan scan NFC */
  stopScan: () => void;
  /** Minta akses USB NFC Reader (hanya web-hid mode) */
  requestDevice: () => Promise<void>;
  /** Alias requestDevice untuk kompatibilitas */
  requestUsbDevice: () => Promise<void>;
  /** Reset error */
  clearError: () => void;
}

export { isIos, isAndroid };

export function useNfcScanner(
  optionsOrCallback?: UseNfcScannerOptions | ((uid: string) => void)
): UseNfcScannerReturn {
  // Support both: useNfcScanner(fn) and useNfcScanner({ onUidRead, onError })
  const options: UseNfcScannerOptions =
    typeof optionsOrCallback === 'function'
      ? { onUidRead: optionsOrCallback }
      : optionsOrCallback ?? {};

  const { onUidRead, onError } = options;
  const onUidReadRef = useRef(onUidRead);
  onUidReadRef.current = onUidRead;

  const [mode] = useState<NfcMode>(() => getNfcMode());
  // Untuk web-nfc (HP Android), scanning dimulai saat user menekan tombol aktifkan
  const [isScanning, setIsScanning] = useState(false);
  const [lastUid, setLastUid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hidDevice, setHidDevice] = useState<HIDDevice | null>(null);

  const stopFnRef = useRef<(() => void) | null>(null);

  // ─── Global Keyboard Wedge Listener for USB RFID/NFC IC Readers ───────────
  // Mendukung semua tipe USB NFC/RFID reader yang bertindak sebagai keyboard emulation
  useEffect(() => {
    let keyBuffer = '';
    let resetTimer: any = null;
    let lastKeyTime = 0;
    let charTimes: number[] = [];

    const processBuffer = () => {
      const clean = keyBuffer.trim();
      keyBuffer = '';
      charTimes = [];
      if (clean.length >= 4) {
        setLastUid(clean);
        onUidReadRef.current?.(clean);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Abaikan tombol modifier murni
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const now = Date.now();
      const delta = lastKeyTime ? now - lastKeyTime : 999;
      lastKeyTime = now;

      const targetEl = e.target as HTMLElement | null;
      const isInput = targetEl?.tagName === 'INPUT' || targetEl?.tagName === 'TEXTAREA';
      const isScanInput = targetEl?.getAttribute('data-nfc-scan') === 'true';

      // Jika user sedang mengetik manual di input text biasa (misal kotak pencarian santri)
      // dengan jeda manusiawi (> 75ms per huruf), jangan bajak ke scanner wedge buffer
      if (isInput && !isScanInput && delta > 75 && keyBuffer.length <= 1) {
        keyBuffer = '';
        charTimes = [];
        return;
      }

      if (e.key === 'Enter' || e.keyCode === 13 || e.which === 13) {
        if (resetTimer) clearTimeout(resetTimer);
        const clean = keyBuffer.trim();
        if (clean.length >= 4) {
          const avgInterval = charTimes.length > 1
            ? (charTimes[charTimes.length - 1] - charTimes[0]) / (charTimes.length - 1)
            : 0;

          // Proses jika bukan di input teks biasa, atau jika input memang scan input, atau burst kecepatan reader (< 70ms)
          if (!isInput || isScanInput || avgInterval < 70) {
            e.preventDefault();
            e.stopPropagation();
            processBuffer();
          }
        }
        keyBuffer = '';
        charTimes = [];
        return;
      }

      // Kumpulkan karakter yang valid untuk UID (alfanumerik, titik dua, dash)
      if (e.key && e.key.length === 1 && /[0-9a-zA-Z:\-_]/.test(e.key)) {
        keyBuffer += e.key;
        charTimes.push(now);

        // Reset timer buffer jika tidak ada karakter baru dalam 400ms
        if (resetTimer) clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
          const avgInterval = charTimes.length > 1
            ? (charTimes[charTimes.length - 1] - charTimes[0]) / (charTimes.length - 1)
            : 999;

          // Beberapa reader tidak mengirim Enter di akhir, proses jika buffer panjangnya >= 6 dan burst cepat
          if (keyBuffer.length >= 6 && (!isInput || isScanInput || avgInterval < 70)) {
            processBuffer();
          } else {
            keyBuffer = '';
            charTimes = [];
          }
        }, 400);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      if (resetTimer) clearTimeout(resetTimer);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, []);

  // Cleanup saat unmount
  useEffect(() => {
    return () => {
      stopFnRef.current?.();
    };
  }, []);

  const stopScan = useCallback(() => {
    stopFnRef.current?.();
    stopFnRef.current = null;
    setIsScanning(false);
  }, []);

  const startScan = useCallback(async () => {
    setError(null);

    try {
      const stop = await startNfcScan({
        hidDevice: hidDevice ?? undefined,
        onUidRead: (uid) => {
          setLastUid(uid);
          onUidReadRef.current?.(uid);
        },
        onError: (err) => {
          // Jangan matikan scanning jika hanya WebHID yang gagal karena keyboard wedge tetap aktif
          if (mode === 'web-hid' && !hidDevice) {
            // Abaikan peringatan popup WebHID jika tidak ada device khusus dipilih
            return;
          }
          setError(err.message);
          onError?.(err);
        },
      });

      stopFnRef.current = stop;
      setIsScanning(true);
    } catch (err: any) {
      setIsScanning(false);
      const e = err instanceof Error ? err : new Error(err?.message ?? 'Terjadi kesalahan saat memulai scan NFC.');
      setError(e.message);
      onError?.(e);
      throw e;
    }
  }, [hidDevice, mode, onError]);

  const requestDevice = useCallback(async () => {
    if (mode !== 'web-hid') return;
    setError(null);
    try {
      const device = await requestHidDevice();
      if (device) {
        setHidDevice(device);
      } else {
        setError('Tidak ada USB NFC Reader yang dipilih. Coba lagi.');
      }
    } catch (err: any) {
      setError(err?.message ?? 'Gagal memilih USB reader.');
    }
  }, [mode]);

  const clearError = useCallback(() => setError(null), []);

  return {
    mode,
    isScanning,
    lastUid,
    error,
    hidDevice,
    startScan,
    stopScan,
    requestDevice,
    requestUsbDevice: requestDevice, // alias untuk HalaqahPage
    clearError,
  };
}
