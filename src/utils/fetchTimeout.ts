/**
 * Signal timeout yang aman untuk browser/WebView lama.
 * `AbortSignal.timeout` baru tersedia di Chrome 103 / Safari 16.4; browser yang
 * lebih lama melempar TypeError saat properti itu dipanggil sehingga semua
 * fetch yang memakainya gagal total. Helper ini jatuh ke AbortController.
 */
export function timeoutSignal(ms: number): AbortSignal | undefined {
  const AbortSignalRef = typeof AbortSignal !== 'undefined' ? AbortSignal : undefined;
  if (AbortSignalRef && typeof AbortSignalRef.timeout === 'function') {
    return AbortSignalRef.timeout(ms);
  }
  if (typeof AbortController === 'undefined') return undefined;
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}
