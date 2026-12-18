/**
 * Import hook: memetakan alias '@/...' ke ./src agar cek berbasis TypeScript
 * bisa dijalankan Node tanpa bundler (esbuild tidak terpasang di lingkungan ini).
 * Dipakai oleh: npm run check:auth-role
 */
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!specifier.startsWith('@/')) return nextResolve(specifier, context);
    const target = path.resolve('src', `${specifier.slice(2)}.ts`);
    return { url: pathToFileURL(target).href, shortCircuit: true };
  },
});
