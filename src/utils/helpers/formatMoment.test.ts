import { describe, expect, it } from "vitest";
import { formatMoment } from "./formatMoment";

// vitest.config.mts pins TZ=UTC; the zone is passed explicitly where it matters.
describe("formatMoment", () => {
  const iso = "2026-12-05T20:34:00.000Z"; // 00:34 on Dec 6 in Yerevan (UTC+4)

  it("prints the day in the given zone", () => {
    expect(formatMoment(iso, "en", { timeZone: "UTC" })).toBe("Dec 5, 2026");
    expect(formatMoment(iso, "en", { timeZone: "Asia/Yerevan" })).toBe("Dec 6, 2026");
  });

  it("adds the time of day in that zone when asked", () => {
    expect(formatMoment(iso, "en", { timeZone: "Asia/Yerevan", withTime: true })).toMatch(
      /Dec 6, 2026.*12:34\s?AM/,
    );
  });

  it("uses the UI language", () => {
    expect(formatMoment(iso, "ru", { timeZone: "Asia/Yerevan" })).toMatch(/6.*дек.*2026/);
  });

  it.each(["", "not a date"])("returns an empty string for %j", (input) => {
    expect(formatMoment(input, "en")).toBe("");
  });
});
