import { describe, expect, it } from "vitest";
import { otherRecipientNotice } from "./sendRecipient";

describe("otherRecipientNotice (SEC-03)", () => {
  const client = { id: "c1", email: "Jean@Client.test " };

  it("says nothing for the client's own address, whatever its case", () => {
    expect(otherRecipientNotice("jean@client.test", client)).toBeNull();
    expect(otherRecipientNotice(" JEAN@CLIENT.TEST", client)).toBeNull();
  });

  it("says nothing while the field does not hold an address yet", () => {
    expect(otherRecipientNotice("", client)).toBeNull();
    expect(otherRecipientNotice("jean@", client)).toBeNull();
  });

  it("names the address of the client's card when another one is typed", () => {
    expect(otherRecipientNotice("compta@client.test", client)).toBe(
      "Cette adresse n'est pas celle de la fiche du client (Jean@Client.test). Vérifiez-la avant d'envoyer.",
    );
  });

  it("warns when the client has no address on its card", () => {
    expect(otherRecipientNotice("compta@client.test", { id: "c2" })).toBe(
      "Ce client n'a pas d'adresse sur sa fiche. Vérifiez celle-ci avant d'envoyer.",
    );
    expect(otherRecipientNotice("compta@client.test", null)).toMatch(/pas d'adresse sur sa fiche/);
  });
});
