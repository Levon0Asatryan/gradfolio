import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderInApp } from "@/testing/render";
import { en } from "@/data/locales/en";
import { ru } from "@/data/locales/ru";
import { am } from "@/data/locales/am";
import { VerifyEmailPrompt } from "./VerifyEmailPrompt";

describe("verify-email prompt (GF-QA-016)", () => {
  it.each([
    ["en", en],
    ["ru", ru],
    ["am", am],
  ] as const)(
    "names the address, signs in again to continue, and offers sign-out in %s",
    (language, t) => {
      renderInApp(<VerifyEmailPrompt email="ani@example.test" />, language);
      expect(screen.getByRole("heading", { level: 1, name: t.verifyEmail.title })).toBeVisible();
      expect(screen.getByText(/ani@example\.test/)).toBeVisible();
      // A fresh sign-in reads the confirmed address; Auth0's own session makes it one click.
      expect(screen.getByRole("link", { name: t.verifyEmail.continue })).toHaveAttribute(
        "href",
        "/auth/login?returnTo=%2F",
      );
      expect(screen.getByRole("link", { name: t.verifyEmail.signOut })).toHaveAttribute(
        "href",
        "/auth/logout",
      );
    },
  );

  it("does without the address when the session has none", () => {
    renderInApp(<VerifyEmailPrompt email={null} />);
    expect(screen.getByText(en.verifyEmail.bodyNoAddress)).toBeVisible();
  });
});
