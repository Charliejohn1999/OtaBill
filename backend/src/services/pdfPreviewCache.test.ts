import assert from "node:assert/strict";
import test from "node:test";
import { PdfPreviewCache } from "./pdfPreviewCache.js";

test("preview cache is tenant-keyed by its caller, LRU-bounded and returns copies", () => {
  let now = 0;
  const cache = new PdfPreviewCache(2, 6, 100, () => now);
  cache.set("tenant-a:one", Buffer.from("aa"));
  cache.set("tenant-b:one", Buffer.from("bb"));
  assert.equal(cache.get("tenant-a:one")?.toString(), "aa");
  cache.set("tenant-a:two", Buffer.from("cc"));
  assert.equal(cache.get("tenant-b:one"), null, "least recently used entry is evicted");
  const copy = cache.get("tenant-a:one")!;
  copy[0] = 0;
  assert.equal(cache.get("tenant-a:one")?.toString(), "aa");

  now = 101;
  assert.equal(cache.get("tenant-a:one"), null);
});

test("preview cache enforces its byte ceiling and skips oversized values", () => {
  const cache = new PdfPreviewCache(10, 4, 1000);
  cache.set("a", Buffer.from("123"));
  cache.set("b", Buffer.from("456"));
  assert.equal(cache.size, 1);
  assert.equal(cache.bytes, 3);
  cache.set("oversized", Buffer.from("12345"));
  assert.equal(cache.get("oversized"), null);
});
