import { describe, expect, it } from "vitest";
import { needsEmailVerification } from "./emailVerification";

describe("needsEmailVerification (GF-QA-016)", () => {
  it("holds back an email/password sign-up whose address is not confirmed", () => {
    expect(needsEmailVerification({ sub: "auth0|abc", email_verified: false })).toBe(true);
  });

  it("lets a confirmed address through", () => {
    expect(needsEmailVerification({ sub: "auth0|abc", email_verified: true })).toBe(false);
  });

  it("never holds back a social login, whatever the claim says", () => {
    for (const sub of ["google-oauth2|1", "github|2", "linkedin|3"]) {
      expect(needsEmailVerification({ sub, email_verified: false })).toBe(false);
    }
  });

  it("treats a missing claim as unknown, not as unconfirmed", () => {
    expect(needsEmailVerification({ sub: "auth0|abc" })).toBe(false);
    expect(needsEmailVerification({ sub: "auth0|abc", email_verified: "false" })).toBe(false);
  });
});
