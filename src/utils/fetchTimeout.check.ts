/**
 * Cek: timeoutSignal tetap berfungsi di browser lama tanpa AbortSignal.timeout.
 * Jalankan: npm run check:timeout-fetch
 */
import { timeoutSignal } from './fetchTimeout.ts';

let failures = 0;
const cek = (label: string, actual: unknown, expected: unknown) => {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    failures++;
    console.error(`FAIL  ${label}\n      harapan: ${e}\n      hasil   : ${a}`);
  } else {
    console.log(`ok    ${label}`);
  }
};

async function main() {
  const asliTimeout = AbortSignal.timeout;

  let dipanggil = 0;
  (AbortSignal as any).timeout = (ms: number) => {
    dipanggil++;
    return asliTimeout.call(AbortSignal, ms);
  };
  cek('memakai AbortSignal.timeout bila tersedia', timeoutSignal(1000) instanceof AbortSignal, true);
  cek('AbortSignal.timeout dipanggil sekali', dipanggil, 1);

  (AbortSignal as any).timeout = undefined;
  const fallback = timeoutSignal(30);
  cek('fallback tetap mengembalikan AbortSignal', fallback instanceof AbortSignal, true);
  cek('belum abort sebelum tenggat', fallback?.aborted, false);
  await new Promise((r) => setTimeout(r, 80));
  cek('abort setelah tenggat', fallback?.aborted, true);

  const asliController = globalThis.AbortController;
  (globalThis as any).AbortController = undefined;
  let hasil: unknown = 'belum-dipanggil';
  try {
    hasil = timeoutSignal(30);
  } catch {
    hasil = 'melempar';
  }
  cek('tanpa AbortController mengembalikan undefined tanpa melempar', hasil, undefined);
  globalThis.AbortController = asliController;

  (AbortSignal as any).timeout = asliTimeout;

  if (failures > 0) {
    console.error(`\n${failures} cek gagal.`);
    process.exit(1);
  }
  console.log('\nSemua cek timeout fetch lulus.');
}

main();
