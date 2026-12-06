import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@/components/i18n/LanguageContext";
import { ThemeWrapper } from "@/components/theme/ThemeWrapper";
import CertificationsList from "./CertificationsList";

const item = {
  id: "c1",
  name: "AWS Cloud Practitioner",
  issuer: "Amazon",
  date: "2025-03",
  credentialUrl: "https://example.com/verify/1",
};

const show = () =>
  render(
    <ThemeWrapper>
      <LanguageProvider>
        <CertificationsList items={[item]} />
      </LanguageProvider>
    </ThemeWrapper>,
  );

describe("CertificationsList", () => {
  // F-5: the link sits inside a sentence, so colour alone cannot mark it (WCAG 1.4.1).
  it("underlines the Verify link so it is not told apart by colour only", () => {
    show();
    const link = screen.getByRole("link", { name: "Verify" });
    expect(link).toHaveAttribute("href", "https://example.com/verify/1");
    expect(getComputedStyle(link).textDecoration).toContain("underline");
  });
});
