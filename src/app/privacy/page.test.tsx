import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderInApp } from "@/testing/render";
import PrivacyPage, { metadata } from "./page";
import TermsPage, { metadata as termsMetadata } from "../terms/page";

describe("legal pages", () => {
  it("serve the privacy policy and the terms with their own title and canonical link", () => {
    expect(metadata.title).toBe("Privacy policy");
    expect(metadata.alternates?.canonical).toBe("/privacy");
    expect(termsMetadata.title).toBe("Terms of use");
    expect(termsMetadata.alternates?.canonical).toBe("/terms");
    renderInApp(<PrivacyPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible();
  });

  it("render the terms page", () => {
    renderInApp(<TermsPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Terms of use" })).toBeVisible();
  });
});
