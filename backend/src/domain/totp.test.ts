import assert from "node:assert/strict";
import test from "node:test";
import {
  base32Decode, base32Encode, hashRecoveryCode, isRecoveryCodeShape, matchTotp, newRecoveryCodes, newTotpSecret,
  otpauthUri, totpCode, totpStep,
} from "./totp.js";

// Secret des vecteurs de la RFC 6238 (SHA-1) : « 12345678901234567890 ».
const RFC_SECRET = base32Encode(Buffer.from("12345678901234567890"));

test("SEC-09 TOTP codes match the RFC 6238 test vectors", () => {
  assert.equal(RFC_SECRET, "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
  for (const [seconds, code] of [
    [59, "287082"], [1111111109, "081804"], [1111111111, "050471"], [1234567890, "005924"], [2000000000, "279037"], [20000000000, "353130"],
  ] as const) {
    assert.equal(totpCode(RFC_SECRET, totpStep(seconds * 1000)), code, String(seconds));
  }
});

test("base32 round-trips and tolerates the way people type a key", () => {
  for (const length of [1, 2, 3, 4, 5, 7, 20]) {
    const bytes = Buffer.from(Array.from({ length }, (_, index) => (index * 37 + 11) % 256));
    assert.deepEqual(base32Decode(base32Encode(bytes)), bytes);
  }
  assert.deepEqual(base32Decode("gezd gnbv-gy3t qojq"), base32Decode("GEZDGNBVGY3TQOJQ"));
  assert.throws(() => base32Decode("0189"));
  assert.equal(newTotpSecret().length, 32);
  assert.notEqual(newTotpSecret(), newTotpSecret());
});

test("SEC-09 a code is accepted one step around the clock and never twice", () => {
  const now = 1_800_000_000_000;
  const step = totpStep(now);
  assert.equal(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step), now), step);
  assert.equal(matchTotp(RFC_SECRET, ` ${totpCode(RFC_SECRET, step).slice(0, 3)} ${totpCode(RFC_SECRET, step).slice(3)} `, now), step, "espaces tolérés");
  assert.equal(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step - 1), now), step - 1, "horloge en retard de 30 s");
  assert.equal(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step + 1), now), step + 1, "horloge en avance de 30 s");
  assert.equal(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step - 2), now), null, "trop ancien");
  assert.equal(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step + 2), now), null);
  // Rejeu : le pas déjà accepté, ou un pas plus ancien, ne passe plus.
  assert.equal(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step), now, step), null);
  assert.equal(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step - 1), now, step), null);
  assert.equal(matchTotp(RFC_SECRET, totpCode(RFC_SECRET, step + 1), now, step), step + 1);
  for (const wrong of ["", "12345", "1234567", "abcdef", "12345a"]) assert.equal(matchTotp(RFC_SECRET, wrong, now), null, wrong);
});

test("the authenticator address names the product and the account", () => {
  assert.equal(
    otpauthUri("ABCDEFGH", "admin+test@otabill.ch", "OtaBill administration"),
    "otpauth://totp/OtaBill%20administration:admin%2Btest%40otabill.ch?secret=ABCDEFGH&issuer=OtaBill%20administration&algorithm=SHA1&digits=6&period=30",
  );
});

test("SEC-09 recovery codes are unique, readable and stored as a hash", () => {
  const codes = newRecoveryCodes();
  assert.equal(codes.length, 10);
  assert.equal(new Set(codes).size, 10);
  for (const code of codes) {
    assert.match(code, /^[A-Z2-7]{5}-[A-Z2-7]{5}$/);
    assert.equal(isRecoveryCodeShape(code), true);
  }
  assert.equal(hashRecoveryCode("abcde-fghij"), hashRecoveryCode(" ABCDE FGHIJ "));
  assert.notEqual(hashRecoveryCode("ABCDE-FGHIJ"), hashRecoveryCode("ABCDE-FGHIK"));
  assert.doesNotMatch(hashRecoveryCode("ABCDE-FGHIJ"), /ABCDE/);
  assert.equal(isRecoveryCodeShape("123456"), false);
  assert.equal(isRecoveryCodeShape("ABCDE"), false);
});
