/**
 * nfcService.ts
 * Abstraksi untuk membaca kartu NFC via dua mode:
 * 1. Web NFC API  → HP Android + Chrome (tap kartu ke belakang HP)
 * 2. Web HID API  → PC + USB NFC Reader (ACR122U, dll.)
 */

// Type-only aliases for browser APIs not yet in TS DOM lib (Web NFC / Web HID)
type NDEFReader = any;
type HIDDevice = any;
type HIDInputReportEvent = any;

export type NfcMode = 'web-nfc' | 'web-hid' | 'unsupported';

export function isIos(): boolean {
  if (typeof window === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || 
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  return /Android/i.test(navigator.userAgent);
}

// ─── Deteksi Mode ────────────────────────────────────────────────────────────

export function getNfcMode(): NfcMode {
  if (typeof window === 'undefined') return 'unsupported';
  if ('NDEFReader' in window) return 'web-nfc';
  if ('hid' in navigator) return 'web-hid';
  return 'unsupported';
}

export function isNfcSupported(): boolean {
  return getNfcMode() !== 'unsupported';
}

// ─── Format UID ──────────────────────────────────────────────────────────────

/**
 * Format UID dari byte array ke string "XX:XX:XX:XX"
 */
export function formatUidBytes(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map(b => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(':');
}

/**
 * Normalise UID string: uppercase, strip spaces, colon-separated
 * Contoh: "04a32b1c" → "04:A3:2B:1C"
 */
export function normalizeUid(uid: string): string {
  const clean = uid.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  return clean.match(/.{1,2}/g)?.join(':') ?? uid.toUpperCase();
}

/**
 * Menghasilkan seluruh variasi representasi UID NFC (Hex Big-Endian, Hex Little-Endian,
 * Desimal USB Reader, dan Desimal bertitik dua) agar kartu yang didaftarkan lewat
 * USB reader PC dan HP Android selalu cocok 100%.
 */
export function getNfcUidVariants(rawUid?: string | null): string[] {
  if (!rawUid || typeof rawUid !== 'string') return [];
  const raw = rawUid.trim();
  if (!raw) return [];

  const variants = new Set<string>();

  // 1. Raw asli & variasinya
  variants.add(raw);
  variants.add(raw.toUpperCase());
  variants.add(raw.toLowerCase());

  const clean = raw.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  if (!clean) return Array.from(variants);

  variants.add(clean);
  variants.add(clean.toLowerCase());

  // 2. Format bertitik dua standar
  const colonSeparated = clean.match(/.{1,2}/g)?.join(':');
  if (colonSeparated) {
    variants.add(colonSeparated);
    variants.add(colonSeparated.toLowerCase());
  }

  // 3. Kasus A: Jika berupa angka desimal murni 8-10 digit (format umum USB reader RFID/NFC)
  // Contoh: "3106838898" (dari USB reader) atau "31:06:83:88:98" (akibat pemecahan desimal dengan titik dua)
  if (/^\d{8,10}$/.test(clean)) {
    const decNum = parseInt(clean, 10);
    if (!isNaN(decNum) && decNum > 0 && decNum <= 0xFFFFFFFF) {
      // Hex 8 karakter (Big-Endian)
      const hexBE = decNum.toString(16).toUpperCase().padStart(8, '0');
      const hexColonBE = hexBE.match(/.{1,2}/g)?.join(':');
      variants.add(hexBE);
      variants.add(hexBE.toLowerCase());
      if (hexColonBE) {
        variants.add(hexColonBE);
        variants.add(hexColonBE.toLowerCase());
      }

      // Hex Reversed (Little-Endian)
      const bytes = hexBE.match(/.{1,2}/g);
      if (bytes && bytes.length === 4) {
        const hexLE = [...bytes].reverse().join('');
        const hexColonLE = [...bytes].reverse().join(':');
        variants.add(hexLE);
        variants.add(hexLE.toLowerCase());
        variants.add(hexColonLE);
        variants.add(hexColonLE.toLowerCase());

        const decLE = parseInt(hexLE, 16);
        if (!isNaN(decLE)) {
          variants.add(decLE.toString());
          variants.add(decLE.toString().padStart(10, '0'));
          const decColonLE = decLE.toString().padStart(10, '0').match(/.{1,2}/g)?.join(':');
          if (decColonLE) variants.add(decColonLE);
        }
      }
    }
  }

  // 4. Kasus B: Jika berupa 8 karakter HEX (UID kartu 4-byte standar seperti Mifare / NTAG dari HP)
  if (/^[0-9A-F]{8}$/i.test(clean)) {
    // Desimal Big-Endian
    const decBE = parseInt(clean, 16);
    if (!isNaN(decBE)) {
      variants.add(decBE.toString());
      variants.add(decBE.toString().padStart(10, '0'));
      const decColonBE = decBE.toString().padStart(10, '0').match(/.{1,2}/g)?.join(':');
      if (decColonBE) variants.add(decColonBE);
    }

    // Hex Little-Endian
    const bytes = clean.match(/.{1,2}/g);
    if (bytes && bytes.length === 4) {
      const hexLE = [...bytes].reverse().join('');
      const hexColonLE = [...bytes].reverse().join(':');
      variants.add(hexLE);
      variants.add(hexLE.toLowerCase());
      variants.add(hexColonLE);
      variants.add(hexColonLE.toLowerCase());

      const decLE = parseInt(hexLE, 16);
      if (!isNaN(decLE)) {
        variants.add(decLE.toString());
        variants.add(decLE.toString().padStart(10, '0'));
        const decColonLE = decLE.toString().padStart(10, '0').match(/.{1,2}/g)?.join(':');
        if (decColonLE) variants.add(decColonLE);
      }
    }
  }

  // 5. Kasus C: Jika berupa 14 karakter HEX (UID kartu 7-byte seperti NTAG213/NTAG215)
  if (/^[0-9A-F]{14}$/i.test(clean)) {
    const bytes = clean.match(/.{1,2}/g);
    if (bytes && bytes.length === 7) {
      const revHex = [...bytes].reverse().join('');
      const revColon = [...bytes].reverse().join(':');
      variants.add(revHex);
      variants.add(revHex.toLowerCase());
      variants.add(revColon);
      variants.add(revColon.toLowerCase());

      // Beberapa USB reader hanya mengambil 4 byte pertama atau 4 byte terakhir
      const first4 = clean.slice(0, 8);
      const last4 = clean.slice(-8);
      [first4, last4].forEach(subHex => {
        variants.add(subHex);
        const subColon = subHex.match(/.{1,2}/g)?.join(':');
        if (subColon) variants.add(subColon);
        const subDec = parseInt(subHex, 16);
        if (!isNaN(subDec)) {
          variants.add(subDec.toString());
          variants.add(subDec.toString().padStart(10, '0'));
        }
      });
    }
  }

  return Array.from(variants);
}

/**
 * Mencocokkan dua string UID NFC dengan memeriksa seluruh kemungkinan representasi
 * (Hex BE/LE, Desimal USB reader, bertitik dua / tanpa titik dua).
 */
export function matchNfcUids(uidA?: string | null, uidB?: string | null): boolean {
  if (!uidA || !uidB) return false;
  if (uidA.trim().toLowerCase() === uidB.trim().toLowerCase()) return true;

  const variantsA = getNfcUidVariants(uidA);
  const setA = new Set(variantsA.map(v => v.toUpperCase().replace(/[^0-9A-F]/g, '')));

  const variantsB = getNfcUidVariants(uidB);
  for (const b of variantsB) {
    const cleanB = b.toUpperCase().replace(/[^0-9A-F]/g, '');
    if (cleanB && setA.has(cleanB)) return true;
  }

  return false;
}

// ─── Web NFC (NDEFReader) ─────────────────────────────────────────────────────

let ndefReader: NDEFReader | null = null;
let ndefAbortController: AbortController | null = null;

export async function startWebNfcScan(
  onUidRead: (uid: string) => void,
  onError: (err: Error) => void
): Promise<() => void> {
  try {
    ndefReader = new (window as any).NDEFReader();
    ndefAbortController = new AbortController();

    ndefReader.addEventListener('reading', (event: any) => {
      let rawSerial = event.serialNumber || '';

      // Fallback jika HP Android tertentu tidak meneruskan serialNumber langsung
      if (!rawSerial && event.message?.records?.length > 0) {
        for (const record of event.message.records) {
          if (record.id) {
            rawSerial = record.id;
            break;
          }
          if (record.data) {
            try {
              const textDecoder = new TextDecoder();
              const decoded = textDecoder.decode(record.data).trim();
              if (/^[0-9a-fA-F:-]{4,}$/.test(decoded)) {
                rawSerial = decoded;
                break;
              }
            } catch (e) {}
          }
        }
      }

      const uid = rawSerial ? normalizeUid(rawSerial.replace(/:/g, '')) : null;
      if (uid) {
        try {
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate([100, 50, 100]);
          }
        } catch {}
        onUidRead(uid);
      }
    });

    ndefReader.addEventListener('readingerror', () => {
      onError(new Error('Gagal membaca kartu NFC. Pastikan kartu ditempelkan pas di sensor NFC HP dan kartu bertipe standar NDEF / NTAG.'));
    });

    await ndefReader.scan({ signal: ndefAbortController.signal });

    // Return stop function
    return () => {
      ndefAbortController?.abort();
      ndefReader = null;
      ndefAbortController = null;
    };
  } catch (err: any) {
    if (err?.name === 'NotAllowedError') {
      throw new Error('Izin NFC ditolak oleh browser. Buka setelan izin situs di Chrome dan izinkan akses NFC.');
    }
    if (err?.name === 'NotSupportedError') {
      throw new Error('Sensor NFC HP tidak aktif atau tidak didukung. Buka Pengaturan HP ➔ Koneksi / Connected Devices ➔ aktifkan fitur NFC (ON).');
    }
    if (err?.name === 'SecurityError') {
      throw new Error('NFC harus diaktifkan melalui sentuhan tombol langsung pada layar.');
    }
    throw err;
  }
}

// ─── Web HID (USB NFC Reader - ACR122U & Compatible) ─────────────────────────

let hidDevice: HIDDevice | null = null;

/**
 * ACR122U mengirim UID kartu dalam HID report.
 * Format report: [report_id, status, uid_byte1, uid_byte2, ...]
 * UID dimulai dari offset 3 (setelah header 3 byte).
 */
function parseAcr122uReport(data: DataView): string | null {
  // Minimal report length check
  if (data.byteLength < 5) return null;

  // ACR122U: byte 0 = 0x80 (response), check for card UID response
  // Standard PCSC response untuk GET_DATA (UID)
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);

  // Cari pattern khas: respons positif dengan UID
  // Beberapa USB reader mengirim UID langsung dari byte ke-3
  // Panjang UID: 4 bytes (Mifare Classic) atau 7 bytes (NTAG213)
  const uidBytes = bytes.slice(3, bytes.length - 2); // strip header & status word
  if (uidBytes.length < 4) return null;

  return formatUidBytes(uidBytes.slice(0, uidBytes.length));
}

/**
 * Generic HID input report parser — mencoba berbagai format reader.
 * Beberapa reader mengirim UID sebagai ASCII hex, lainnya sebagai raw bytes.
 */
function parseGenericHidReport(data: DataView): string | null {
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);

  // Coba parse sebagai ASCII hex string (beberapa reader murah)
  const asciiStr = String.fromCharCode(...bytes).replace(/\0/g, '').trim();
  if (/^[0-9A-Fa-f]{8,14}$/.test(asciiStr)) {
    return normalizeUid(asciiStr);
  }

  // Coba byte 1-4 atau 1-7 sebagai raw UID
  const candidate4 = bytes.slice(1, 5);
  if (candidate4.every(b => b !== 0)) {
    return formatUidBytes(candidate4);
  }

  return null;
}

export async function requestHidDevice(): Promise<HIDDevice | null> {
  try {
    const devices = await (navigator as any).hid.requestDevice({
      filters: [
        // ACR122U
        { vendorId: 0x072F, productId: 0x2200 },
        // ACR1251U
        { vendorId: 0x072F, productId: 0x223B },
        // Generic NFC readers — no filter
      ],
    });
    if (devices.length === 0) return null;
    return devices[0];
  } catch {
    return null;
  }
}

export async function startWebHidScan(
  device: HIDDevice,
  onUidRead: (uid: string) => void,
  onError: (err: Error) => void
): Promise<() => void> {
  try {
    if (!device.opened) await device.open();
    hidDevice = device;

    let lastUid = '';
    let lastUidTime = 0;
    const DEBOUNCE_MS = 1500; // Abaikan UID yang sama dalam 1.5 detik

    const inputHandler = (event: HIDInputReportEvent) => {
      const uid =
        parseAcr122uReport(event.data) ??
        parseGenericHidReport(event.data);

      if (!uid) return;

      const now = Date.now();
      if (uid === lastUid && now - lastUidTime < DEBOUNCE_MS) return;

      lastUid = uid;
      lastUidTime = now;
      onUidRead(uid);
    };

    device.addEventListener('inputreport', inputHandler);

    return () => {
      device.removeEventListener('inputreport', inputHandler);
      if (device.opened) device.close().catch(() => {});
      hidDevice = null;
    };
  } catch (err: any) {
    onError(new Error(`Gagal membuka USB reader: ${err?.message ?? 'Unknown error'}`));
    return () => {};
  }
}

// ─── Unified Scanner ─────────────────────────────────────────────────────────

export interface NfcScanOptions {
  onUidRead: (uid: string) => void;
  onError: (err: Error) => void;
  hidDevice?: HIDDevice;
}

/**
 * Mulai scan NFC secara otomatis berdasarkan mode yang tersedia.
 * Returns fungsi stop().
 */
export async function startNfcScan(opts: NfcScanOptions): Promise<() => void> {
  const mode = getNfcMode();

  if (mode === 'web-nfc') {
    return startWebNfcScan(opts.onUidRead, opts.onError);
  }

  if (mode === 'web-hid') {
    const device = opts.hidDevice ?? (await requestHidDevice());
    if (!device) {
      opts.onError(new Error('Tidak ada USB NFC Reader yang dipilih.'));
      return () => {};
    }
    return startWebHidScan(device, opts.onUidRead, opts.onError);
  }

  opts.onError(
    new Error(
      'Browser/perangkat ini tidak mendukung NFC.\n' +
        'Gunakan Chrome di HP Android (Web NFC) atau PC dengan USB NFC Reader (Web HID).'
    )
  );
  return () => {};
}
