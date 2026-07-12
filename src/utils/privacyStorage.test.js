import { describe, expect, it, vi } from "vitest";
import { LEGACY_SENSITIVE_STORAGE_KEYS, purgeLegacySensitiveStorage } from "./privacyStorage.js";

describe("browser privacy storage", () => {
  it("purges the historical profile and document settings caches", () => {
    const removeItem = vi.fn();
    purgeLegacySensitiveStorage({ removeItem });
    expect(removeItem.mock.calls.map(([key]) => key)).toEqual(LEGACY_SENSITIVE_STORAGE_KEYS);
    expect(LEGACY_SENSITIVE_STORAGE_KEYS).toContain("otabill_user");
    expect(LEGACY_SENSITIVE_STORAGE_KEYS).toContain("otabill_document_settings");
  });
});
