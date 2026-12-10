import { describe, expect, it, vi } from 'vitest';
import { dedupeInFlight, TtlCache } from '../lib/cache.js';
import { isSafeExternalImageUrl } from '../lib/gemini.js';

describe('TtlCache & Request Deduplication', () => {
  it('stores, expires, evicts bounded entries, and invalidates by prefix', async () => {
    const cache = new TtlCache<string>(2);
    cache.set('items:a', 'one', 5000);
    cache.set('items:b', 'two', 5000);
    cache.set('stats', 'three', 5000);

    // Max entries = 2, so oldest ('items:a') was evicted
    expect(cache.get('items:a')).toBeUndefined();
    expect(cache.get('items:b')).toBe('two');
    expect(cache.get('stats')).toBe('three');

    cache.invalidatePrefix('items:');
    expect(cache.get('items:b')).toBeUndefined();
    expect(cache.get('stats')).toBe('three');

    cache.set('short', 'val', 10);
    await new Promise((r) => setTimeout(r, 25));
    expect(cache.get('short')).toBeUndefined();
  });

  it('deduplicates concurrent in-flight promises for the same key', async () => {
    const factory = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 15));
      return { ok: true };
    });

    const [r1, r2, r3] = await Promise.all([
      dedupeInFlight('key-1', factory),
      dedupeInFlight('key-1', factory),
      dedupeInFlight('key-1', factory),
    ]);

    expect(factory).toHaveBeenCalledTimes(1);
    expect(r1).toEqual({ ok: true });
    expect(r2).toEqual({ ok: true });
    expect(r3).toEqual({ ok: true });

    // After settling, subsequent call invokes factory again
    await dedupeInFlight('key-1', factory);
    expect(factory).toHaveBeenCalledTimes(2);
  });
});

describe('Image URL SSRF Guard', () => {
  it('allows public HTTPS URLs and blocks loopback/private network URLs', () => {
    expect(isSafeExternalImageUrl(new URL('https://example.supabase.co/storage/v1/item.jpg'))).toBe(true);
    expect(isSafeExternalImageUrl(new URL('http://localhost:4000/secret'))).toBe(false);
    expect(isSafeExternalImageUrl(new URL('http://127.0.0.1/admin'))).toBe(false);
    expect(isSafeExternalImageUrl(new URL('http://169.254.169.254/latest/meta-data'))).toBe(false);
    expect(isSafeExternalImageUrl(new URL('http://10.0.0.1/internal'))).toBe(false);
    expect(isSafeExternalImageUrl(new URL('ftp://example.com/file.png'))).toBe(false);
  });
});
