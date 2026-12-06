import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderInApp } from "@/testing/render";
import { en } from "@/data/locales/en";
import { ru } from "@/data/locales/ru";
import { am } from "@/data/locales/am";
import { CONTACT_EMAIL } from "@/lib/legal";
import { LegalPage } from "./LegalPage";

const languages = [
  ["en", en],
  ["ru", ru],
  ["am", am],
] as const;

describe("LegalPage", () => {
  describe.each(languages)("%s", (language, t) => {
    it.each(["privacy", "terms"] as const)("shows every section of the %s page", (doc) => {
      renderInApp(<LegalPage doc={doc} />, language);
      const title = doc === "privacy" ? t.legal.privacyTitle : t.legal.termsTitle;
      expect(screen.getByRole("heading", { level: 1, name: title })).toBeVisible();
      for (const section of t.legal[doc].sections) {
        expect(screen.getByRole("heading", { level: 2, name: section.heading })).toBeVisible();
      }
    });

    it("turns the contact placeholder into a mailto link, never printing the placeholder", () => {
      const { container } = renderInApp(<LegalPage doc="privacy" />, language);
      const links = within(container).getAllByRole("link", { name: CONTACT_EMAIL });
      for (const link of links) expect(link).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`);
      expect(container.textContent).not.toContain("{email}");
    });
  });

  it("says what the privacy page promises: how to delete, and that this is a coursework project", () => {
    renderInApp(<LegalPage doc="privacy" />);
    expect(screen.getByText(/Delete my account/)).toBeVisible();
    expect(screen.getByText(/coursework/)).toBeVisible();
  });

  it("gives the privacy policy and the terms a contact line in every language", () => {
    for (const [, t] of languages)
      for (const doc of ["privacy", "terms"] as const)
        expect(
          t.legal[doc].sections.some((s) => s.paragraphs.some((p) => p.includes("{email}"))),
        ).toBe(true);
  });
});

describe("what the pages promise about private projects", () => {
  // The API lets an accepted team member read a private project (openapi `getProject`), so the
  // sections that speak of visibility may not say that only the owner can.
  it.each(languages)("%s: the visibility sections name team members' access", (_language, t) => {
    const team = /team|команд|թիմ/i;
    const visibility = [t.legal.privacy.sections[2], t.legal.terms.sections[2]];
    for (const section of visibility) expect(section?.paragraphs.join(" ")).toMatch(team);
  });
});

describe("LinkedIn import promise", () => {
  it.each(languages)("%s: the privacy page says the uploaded ZIP is deleted", (_l, t) => {
    const item = t.legal.privacy.sections[0]?.items?.find((i) => /LinkedIn/.test(i));
    expect(item).toMatch(/ZIP/);
    expect(item).toMatch(/delet|удал|ջնջ/i);
  });
});
