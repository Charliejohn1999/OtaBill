import { describe, expect, it } from "vitest";
import {
  auditActionIsAlert, auditActionLabel, cleanSecondFactorCode, groupSecret, isCompleteSecondFactorCode, recoveryCodesFile,
} from "./adminAudit";

describe("journal et second facteur de l'administration (SEC-09)", () => {
  it("nomme chaque action en clair et garde une action inconnue lisible", () => {
    expect(auditActionLabel("user.suspend")).toBe("Compte suspendu");
    expect(auditActionLabel("second_factor.locked")).toBe("Saisie fermée après cinq codes erronés");
    expect(auditActionLabel("autre.chose")).toBe("autre.chose");
    expect(auditActionLabel(null)).toBe("Action inconnue");
  });

  it("signale ce qui demande un regard", () => {
    expect(auditActionIsAlert("second_factor.failed")).toBe(true);
    expect(auditActionIsAlert("second_factor.removed")).toBe(true);
    expect(auditActionIsAlert("second_factor.verified")).toBe(false);
    expect(auditActionIsAlert("user.view")).toBe(false);
  });

  it("présente la clé par groupes de quatre", () => {
    expect(groupSecret("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")).toBe("GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ");
    expect(groupSecret("")).toBe("");
  });

  it("accepte un code tapé avec des espaces et un code de secours en minuscules", () => {
    expect(cleanSecondFactorCode(" 482 913 ")).toBe("482913");
    expect(cleanSecondFactorCode("abcde-fghij")).toBe("ABCDE-FGHIJ");
    expect(isCompleteSecondFactorCode("482 913", false)).toBe(true);
    expect(isCompleteSecondFactorCode("48291", false)).toBe(false);
    expect(isCompleteSecondFactorCode("abcde-fghij", true)).toBe(true);
    expect(isCompleteSecondFactorCode("abcde", true)).toBe(false);
  });

  it("prépare un fichier de codes de secours lisible", () => {
    const text = recoveryCodesFile(["AAAAA-BBBBB", "CCCCC-DDDDD"], "chef@otabill.ch", "15 déc. 2026");
    expect(text).toContain("Compte : chef@otabill.ch");
    expect(text).toContain("AAAAA-BBBBB\nCCCCC-DDDDD\n");
  });
});
