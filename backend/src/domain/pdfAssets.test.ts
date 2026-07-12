import assert from "node:assert/strict";
import test from "node:test";
import { PdfAssetValidationError, safeLogoDataUri, validateLogoDataUri } from "./pdfAssets.js";

const PNG_1X1 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAAWgmWQ0AAAAASUVORK5CYII=";

test("accepts a bounded embedded PNG logo", () => {
  assert.equal(validateLogoDataUri(PNG_1X1), PNG_1X1);
});

test("rejects remote URLs and script-capable SVG logos", () => {
  assert.throws(() => validateLogoDataUri("http://169.254.169.254/latest/meta-data"), PdfAssetValidationError);
  assert.throws(() => validateLogoDataUri("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="), PdfAssetValidationError);
});

test("rejects a MIME type that does not match the binary signature", () => {
  assert.throws(() => validateLogoDataUri("data:image/png;base64,SGVsbG8="), /correspond pas/);
});

test("rejects image dimensions that could exhaust the PDF renderer", () => {
  const bytes = Buffer.alloc(24);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes);
  bytes.writeUInt32BE(100_000, 16);
  bytes.writeUInt32BE(100_000, 20);
  assert.throws(
    () => validateLogoDataUri(`data:image/png;base64,${bytes.toString("base64")}`),
    /4096 px/,
  );
});

test("historical unsafe logos are omitted from rendering", () => {
  assert.equal(safeLogoDataUri("https://attacker.invalid/logo.png"), null);
  assert.equal(safeLogoDataUri(PNG_1X1), PNG_1X1);
});
