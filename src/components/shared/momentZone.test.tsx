import { act } from "react";
import { render } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/components/i18n/LanguageContext";
import { notification } from "@/components/notifications/fixtures";
import { NotificationItem } from "@/components/notifications/NotificationItem";
import { IncomingRow } from "@/components/teams/InviteLists";
import { ThemeWrapper } from "@/components/theme/ThemeWrapper";
import type { Language } from "@/data/locales/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/lib/notifications/actions", () => ({
  markNotificationReadAction: vi.fn(),
  markAllNotificationsReadAction: vi.fn(),
  respondToInviteAction: vi.fn(),
}));
vi.mock("@/lib/team/actions", () => ({ removeMemberAction: vi.fn() }));

/** UI-18 / QA REL-04: one invitation, one day, on the Teams page and in the bell. */
const CREATED = "2026-12-05T20:34:00.000Z"; // Dec 5 in UTC, 00:34 on Dec 6 in Yerevan

const invite = {
  id: "m1",
  project: { id: "p1", title: "Smart Campus" },
  role: "Designer",
  invitedAt: CREATED,
  invitedBy: { id: "u-owner", name: "Owen" },
};

const both = (language: Language) => (
  <ThemeWrapper initialMode="light">
    <LanguageProvider initialLanguage={language}>
      <ul>
        <IncomingRow invite={invite} onDone={() => {}} />
        <NotificationItem item={notification({ createdAt: CREATED })} onNavigate={() => {}} />
      </ul>
    </LanguageProvider>
  </ThemeWrapper>
);

describe("moments in the viewer's zone", () => {
  const original = process.env.TZ;
  beforeEach(() => {
    process.env.TZ = "Asia/Yerevan";
  });
  afterEach(() => {
    if (original === undefined) delete process.env.TZ;
    else process.env.TZ = original;
  });

  it.each([
    ["en", /Dec 6, 2026/],
    ["ru", /6 дек\. 2026/],
    ["am", /\b6\b/],
  ] as const)("Teams and the notification show the same day in %s", (language, day) => {
    render(both(language));
    const invited = document.querySelector("time")?.textContent ?? "";
    const note = document.querySelector("li:last-child")?.textContent ?? "";
    expect(invited).toMatch(day);
    expect(note).toMatch(day);
    expect(invited).not.toMatch(/\b5\b/);
  });

  it("hydrates server text (UTC) without a mismatch, then shows the viewer's day", async () => {
    const html = renderToString(both("en"));
    expect(html).toContain("Dec 5, 2026"); // the server cannot know the viewer's zone
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.append(container);
    const problems: unknown[] = [];
    await act(async () => {
      hydrateRoot(container, both("en"), { onRecoverableError: (e) => problems.push(e) });
    });
    expect(problems).toEqual([]);
    expect(container.textContent).toContain("Dec 6, 2026");
    expect(container.textContent).not.toContain("Dec 5, 2026");
    container.remove();
  });
});
