type CacheEntry = { value: Buffer; expiresAt: number; size: number };

// Cache uniquement les previews non officielles. Borné en entrées ET en bytes,
// LRU, TTL court ; les clés sont des SHA-256 incluant le tenant, jamais le
// payload contenant les données personnelles.
export class PdfPreviewCache {
  private readonly entries = new Map<string, CacheEntry>();
  private totalBytes = 0;

  constructor(
    private readonly maxEntries: number,
    private readonly maxBytes: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  get(key: string) {
    const entry = this.entries.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= this.now()) {
      this.remove(key, entry);
      return null;
    }
    this.entries.delete(key);
    this.entries.set(key, entry);
    return Buffer.from(entry.value);
  }

  set(key: string, value: Buffer) {
    if (value.length <= 0 || value.length > this.maxBytes || this.maxEntries <= 0) return;
    const previous = this.entries.get(key);
    if (previous) this.remove(key, previous);

    const entry = { value: Buffer.from(value), expiresAt: this.now() + this.ttlMs, size: value.length };
    this.entries.set(key, entry);
    this.totalBytes += entry.size;
    this.sweepExpired();

    while (this.entries.size > this.maxEntries || this.totalBytes > this.maxBytes) {
      const oldestKey = this.entries.keys().next().value as string | undefined;
      if (!oldestKey) break;
      this.remove(oldestKey, this.entries.get(oldestKey)!);
    }
  }

  get size() { return this.entries.size; }
  get bytes() { return this.totalBytes; }

  private sweepExpired() {
    const now = this.now();
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt <= now) this.remove(key, entry);
    }
  }

  private remove(key: string, entry: CacheEntry) {
    if (this.entries.delete(key)) this.totalBytes -= entry.size;
  }
}
