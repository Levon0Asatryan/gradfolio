import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderInApp } from "@/testing/render";
import VerifiedBadge from "./Badge";

describe("VerifiedBadge", () => {
  it("names itself in the UI language when no label is given", () => {
    renderInApp(<VerifiedBadge visible />, "am");
    expect(screen.getByLabelText("Հաստատված հաշիվ")).toBeInTheDocument();
    expect(screen.queryByLabelText("Verified account")).not.toBeInTheDocument();
  });

  it("uses the label it is given", () => {
    renderInApp(<VerifiedBadge visible label="Verified" />);
    expect(screen.getByLabelText("Verified")).toBeInTheDocument();
  });

  it("renders nothing when not visible", () => {
    renderInApp(<VerifiedBadge visible={false} />);
    expect(screen.queryByLabelText(/Verified/)).not.toBeInTheDocument();
  });
});
